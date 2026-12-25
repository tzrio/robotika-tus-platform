import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const checkServerPermissionMock = vi.fn();
vi.mock("@/lib/supabase/auth", () => ({
  checkServerPermission: (...args: unknown[]) => checkServerPermissionMock(...args),
}));

const fromMock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: (...args: unknown[]) => fromMock(...args),
  })),
}));

const publicFromMock = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: (...args: unknown[]) => publicFromMock(...args),
  })),
}));

vi.mock("@/lib/supabase/env", () => ({
  getPublicSupabaseEnv: () => ({ url: "https://example.supabase.co", publishableKey: "sb_publishable_test" }),
}));

import {
  fetchApplicantDetail,
  fetchDashboardSummary,
  fetchDivisionDetail,
  fetchEventDetail,
  fetchKnowledgeDetail,
  fetchLetterDetail,
  fetchMemberDetail,
  fetchProjectDetail,
  fetchTaskDetail,
} from "./repositories/dashboard-and-details";
import {
  fetchPublicAchievementBySlug,
  fetchPublicDivisionBySlug,
  fetchPublicEventBySlug,
  fetchPublicNewsBySlug,
} from "./repositories/public-cms";

function makeChain(result: { data?: unknown; error?: unknown }) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    limit: () => chain,
    maybeSingle: () => Promise.resolve(result),
    then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
  };
  return chain;
}

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Phase 4C Wave 7 — Complete Live Data Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces fail-closed permission checks on Dashboard and all 8 RMS detail fetchers", async () => {
    checkServerPermissionMock.mockResolvedValue(false);

    expect(await fetchDashboardSummary()).toEqual({ status: "forbidden" });
    expect(await fetchMemberDetail(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(await fetchDivisionDetail(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(await fetchEventDetail(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(await fetchTaskDetail(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(await fetchLetterDetail(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(await fetchApplicantDetail(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(await fetchProjectDetail(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(await fetchKnowledgeDetail(VALID_UUID)).toEqual({ status: "forbidden" });
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("deduplicates Dashboard counters and handles partial RLS scope without mock fallback", async () => {
    checkServerPermissionMock.mockResolvedValue(true);
    fromMock
      .mockReturnValueOnce(makeChain({ data: [{ id: "p1", name: "2026/2027", is_current: true }], error: null }))
      .mockReturnValueOnce(makeChain({ data: [{ id: "m1", status: "active" }, { id: "m1", status: "active" }], error: null }))
      .mockReturnValueOnce(makeChain({ data: null, error: { message: "RLS denied" } }))
      .mockReturnValueOnce(makeChain({ data: [{ id: "t1", status: "in_progress" }, { id: "t2", status: "completed" }], error: null }))
      .mockReturnValueOnce(makeChain({ data: [{ id: "pr1", status: "active" }], error: null }));

    const res = await fetchDashboardSummary();
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data.currentPeriodName).toBe("2026/2027");
      expect(res.data.membersActive).toBe(1);
      expect(res.data.eventsUpcoming).toBeNull();
      expect(res.data.tasksOpen).toBe(1);
      expect(res.data.projectsActive).toBe(1);
      expect(res.data.partialScopeNotice).toBe(true);
    }
  });

  it("returns distinct not_found vs error states for RMS detail pages", async () => {
    checkServerPermissionMock.mockResolvedValue(true);

    // Invalid UUID -> not_found without querying DB
    expect(await fetchMemberDetail("not-a-uuid")).toEqual({ status: "not_found" });
    expect(fromMock).not.toHaveBeenCalled();

    // Missing row -> not_found
    fromMock.mockReturnValueOnce(makeChain({ data: null, error: null }));
    expect(await fetchDivisionDetail(VALID_UUID)).toEqual({ status: "not_found" });

    // DB error -> sanitized error (no mock fallback)
    fromMock.mockReturnValueOnce(makeChain({ data: null, error: { message: "pg_catalog error" } }));
    expect(await fetchProjectDetail(VALID_UUID)).toEqual({
      status: "error",
      message: "Unable to load project details.",
    });
  });

  it("resolves public detail slugs from public_* security-barrier views without mock fallback", async () => {
    publicFromMock
      .mockReturnValueOnce(makeChain({ data: { id: "d1", slug: "software", name: "Software" }, error: null }))
      .mockReturnValueOnce(makeChain({ data: null, error: null }))
      .mockReturnValueOnce(makeChain({ data: null, error: { message: "db down" } }))
      .mockReturnValueOnce(makeChain({ data: null, error: null }));

    const div = await fetchPublicDivisionBySlug("software");
    expect(div.status).toBe("ok");
    if (div.status === "ok") expect(div.data?.name).toBe("Software");

    expect(await fetchPublicEventBySlug("missing")).toEqual({ status: "ok", data: null });
    expect(await fetchPublicNewsBySlug("broken")).toEqual({
      status: "error",
      message: "Unable to load news article.",
    });
    expect(await fetchPublicAchievementBySlug("missing")).toEqual({ status: "ok", data: null });

    expect(publicFromMock.mock.calls.map((c) => c[0])).toEqual([
      "public_divisions",
      "public_events",
      "public_news",
      "public_achievements",
    ]);
  });

  it("guarantees zero production pages in src/app/portal or src/app/(public) import legacy mock repositories", () => {
    const collectPages = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...collectPages(full));
        else if (entry.name === "page.tsx") out.push(full);
      }
      return out;
    };

    const pages = [
      ...collectPages(path.join(process.cwd(), "src/app/portal")),
      ...collectPages(path.join(process.cwd(), "src/app/(public)")),
    ];

    const offenders = pages.filter((p) =>
      /features\/[^/]+\/repository/.test(fs.readFileSync(p, "utf8"))
    );
    expect(offenders).toEqual([]);
  });
});
