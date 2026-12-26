import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

const checkServerPermissionMock = vi.fn();
const getVerifiedServerSessionMock = vi.fn();
vi.mock("@/lib/supabase/auth", () => ({
  checkServerPermission: (...args: unknown[]) => checkServerPermissionMock(...args),
  getVerifiedServerSession: (...args: unknown[]) => getVerifiedServerSessionMock(...args),
}));

const upsertMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: () => ({ upsert: (...args: unknown[]) => upsertMock(...args) }),
  })),
}));

import { updateOrganizationSettingAction } from "@/app/portal/settings/actions";
import { checkDistributedRateLimit, getClientIp, resetRateLimitStore } from "@/lib/security/rate-limit";

const IDLE = { status: "idle" as const, message: "" };

describe("Phase 4H — Organization CMS, RBAC 0017 & Distributed Rate Limiter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitStore();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  it("enforces settings.update permission and strict server-side validation on CMS settings", async () => {
    getVerifiedServerSessionMock.mockResolvedValue({ userId: "u1", email: "a@b.c", fullName: "A", isActive: true });
    checkServerPermissionMock.mockResolvedValue(false);

    const deniedFd = new FormData();
    deniedFd.set("key", "organization_code");
    deniedFd.set("value", "RBK-TUS");
    expect((await updateOrganizationSettingAction(IDLE, deniedFd)).status).toBe("error");
    expect(upsertMock).not.toHaveBeenCalled();

    checkServerPermissionMock.mockResolvedValue(true);

    // Unsupported key
    const badKey = new FormData();
    badKey.set("key", "arbitrary_secret_key");
    badKey.set("value", "123");
    expect((await updateOrganizationSettingAction(IDLE, badKey)).status).toBe("error");

    // Invalid letter_number_format missing {seq}
    const badFmt = new FormData();
    badFmt.set("key", "letter_number_format");
    badFmt.set("value", "RBK-TUS/{year}");
    expect((await updateOrganizationSettingAction(IDLE, badFmt)).message).toContain("{seq}");

    // Unknown placeholder rejected
    const unknownPh = new FormData();
    unknownPh.set("key", "letter_number_format");
    unknownPh.set("value", "{code}.{seq}/{unknown}/{year}");
    expect((await updateOrganizationSettingAction(IDLE, unknownPh)).message).toContain("unsupported placeholder");

    // Invalid timezone rejected
    const badTz = new FormData();
    badTz.set("key", "timezone");
    badTz.set("value", "Mars/Olympus");
    expect((await updateOrganizationSettingAction(IDLE, badTz)).status).toBe("error");

    // Unauthorized approver position & duplicate rejected
    const badApprover = new FormData();
    badApprover.set("key", "letter_approver_position_codes");
    badApprover.set("value", "CHAIR, SEC_1");
    expect((await updateOrganizationSettingAction(IDLE, badApprover)).message).toContain("Only Chairperson");

    const dupApprover = new FormData();
    dupApprover.set("key", "letter_approver_position_codes");
    dupApprover.set("value", "CHAIR, CHAIR");
    expect((await updateOrganizationSettingAction(IDLE, dupApprover)).status).toBe("error");

    // String "false" for pptxAllowed rejected (no truthy coercion) & invalid extension rejected
    const strBoolDoc = new FormData();
    strBoolDoc.set("key", "document_upload_config");
    strBoolDoc.set("value", JSON.stringify({ allowedFormats: ["pdf"], maxSizeMb: 50, pptxAllowed: "false" }));
    expect((await updateOrganizationSettingAction(IDLE, strBoolDoc)).message).toContain("strict boolean");

    const badExtDoc = new FormData();
    badExtDoc.set("key", "document_upload_config");
    badExtDoc.set("value", JSON.stringify({ allowedFormats: ["exe"], maxSizeMb: 50, pptxAllowed: false }));
    expect((await updateOrganizationSettingAction(IDLE, badExtDoc)).message).toContain("unsupported file extension");

    const pptxDisallowed = new FormData();
    pptxDisallowed.set("key", "document_upload_config");
    pptxDisallowed.set("value", JSON.stringify({ allowedFormats: ["pdf", "pptx"], maxSizeMb: 50, pptxAllowed: false }));
    expect((await updateOrganizationSettingAction(IDLE, pptxDisallowed)).message).toContain("pptxAllowed is false");

    // Valid letter_number_format with dynamic {org}
    upsertMock.mockResolvedValue({ error: null });
    const okFmt = new FormData();
    okFmt.set("key", "letter_number_format");
    okFmt.set("value", "{code}.{seq}/{org}/{month}/{year}");
    const okRes = await updateOrganizationSettingAction(IDLE, okFmt);
    expect(okRes.status).toBe("ok");
    expect(revalidatePathMock).toHaveBeenCalledWith("/portal/settings");
  });

  it("handles Upstash Redis PTTL, fails closed when Upstash is unavailable, and validates client IP", async () => {
    const mem = await checkDistributedRateLimit("contact:1.2.3.4", 2, 60_000);
    expect(mem.allowed).toBe(true);
    expect(mem.backend).toBe("memory");

    process.env.UPSTASH_REDIS_REST_URL = "https://redis.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token_test";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ result: 1 }, { result: 1 }, { result: 42_000 }],
      } as Response)
      .mockRejectedValueOnce(new Error("Upstash network down"));

    const redisRes = await checkDistributedRateLimit("contact:1.2.3.4", 5, 60_000);
    expect(redisRes.allowed).toBe(true);
    expect(redisRes.backend).toBe("upstash_redis");
    expect(redisRes.remaining).toBe(4);

    // Upstash unavailable fails closed by default
    const failClosedRes = await checkDistributedRateLimit("contact:1.2.3.4", 5, 60_000);
    expect(failClosedRes.allowed).toBe(false);
    expect(failClosedRes.backend).toBe("redis_unavailable");

    // Upstash HTTP 200 with per-command error -> treated as redis_unavailable
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ result: 1 }, { error: "ERR syntax error" }, { result: 40_000 }],
    } as Response);
    expect((await checkDistributedRateLimit("contact:1.2.3.4", 5, 60_000)).backend).toBe("redis_unavailable");

    // Upstash malformed JSON (non-array) -> treated as redis_unavailable
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ unexpected: true }),
    } as Response);
    expect((await checkDistributedRateLimit("contact:1.2.3.4", 5, 60_000)).backend).toBe("redis_unavailable");

    // Upstash invalid INCR / PTTL types -> treated as redis_unavailable
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ result: "not-a-number" }, { result: 1 }, { result: -1 }],
    } as Response);
    expect((await checkDistributedRateLimit("contact:1.2.3.4", 5, 60_000)).backend).toBe("redis_unavailable");
    fetchSpy.mockRestore();

    // IP extraction prioritizes trusted Vercel header when VERCEL=1, ignores untrusted XFF by default, validates IPv6
    delete process.env.TRUST_PROXY_HEADERS;
    process.env.VERCEL = "1";
    const reqTrusted = new Request("https://example.com", {
      headers: { "x-vercel-forwarded-for": "203.0.113.10", "x-forwarded-for": "198.51.100.99" },
    });
    expect(getClientIp(reqTrusted)).toBe("203.0.113.10");

    const reqUntrustedXff = new Request("https://example.com", {
      headers: { "x-forwarded-for": "198.51.100.99" },
    });
    expect(getClientIp(reqUntrustedXff)).toBe("unknown");

    const reqIpv6 = new Request("https://example.com", {
      headers: { "x-vercel-forwarded-for": "2001:db8::1" },
    });
    expect(getClientIp(reqIpv6)).toBe("2001:db8::1");

    const reqMalformed = new Request("https://example.com", {
      headers: { "x-vercel-forwarded-for": "999.999.999.999" },
    });
    expect(getClientIp(reqMalformed)).toBe("unknown");
    delete process.env.VERCEL;
  });

  it("verifies Migration 0017 & 0018 enforce dynamic timezone, approver guard, and 15 letter categories", () => {
    const sql17 = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/202612240017_phase4h_org_config_rbac_letters.sql"),
      "utf8"
    );
    const sql18 = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/202612240018_phase4h_hardening_timezone_approver.sql"),
      "utf8"
    );
    expect(sql17).toContain("('SPeng', '15', 'Surat Pengantar')");
    expect(sql18).toContain("pg_catalog.pg_timezone_names");
    expect(sql18).toContain("AT TIME ZONE v_timezone");
    expect(sql18).toContain("enforce_org_settings_integrity");
    expect(sql18).toContain("('CHAIR', 'VICE_CHAIR')");
  });
});
