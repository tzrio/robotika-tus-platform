import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { POST as contactPost } from "@/app/api/public/contact/route";
import { POST as recruitmentPost } from "@/app/api/public/recruitment/route";
import { isAllowedOrigin } from "@/lib/security/origin";

describe("Phase 4C Wave 1 — Auth, Portal Guard & Public API Security", () => {
  it("guards /portal/layout.tsx server-side with getVerifiedServerSession() and checkServerPermission('dashboard.read')", () => {
    const layoutSql = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/portal/layout.tsx"),
      "utf-8"
    );
    expect(layoutSql).toContain("getVerifiedServerSession()");
    expect(layoutSql).toContain('checkServerPermission("dashboard.read")');
    expect(layoutSql).toContain('redirect("/login")');
    expect(layoutSql).toContain("Access Restricted");
  });

  it("connects /login to Supabase Auth signInWithPassword and never imports admin.ts", () => {
    const loginSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/(auth)/login/page.tsx"),
      "utf-8"
    );
    expect(loginSrc).toContain("createSupabaseBrowserClient");
    expect(loginSrc).toContain("signInWithPassword");
    expect(loginSrc).not.toContain("@/lib/supabase/admin");
    expect(loginSrc).not.toContain("SUPABASE_SECRET_KEY");
  });

  it("provides server-side logout route handler at /api/auth/logout with no-store", () => {
    const logoutSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/auth/logout/route.ts"),
      "utf-8"
    );
    expect(logoutSrc).toContain("createSupabaseServerClient");
    expect(logoutSrc).toContain("supabase.auth.signOut()");
    expect(logoutSrc).toContain('"Cache-Control": "no-store"');
  });

  it("connects public forms to /api/public/* without placeholder batchId or admin.ts imports", () => {
    const contactSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/public/components/contact-form.tsx"),
      "utf-8"
    );
    const recruitmentSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/public/components/recruitment-registration-form.tsx"),
      "utf-8"
    );
    const recruitmentApiSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/api/public/recruitment/route.ts"),
      "utf-8"
    );
    expect(contactSrc).toContain('fetch("/api/public/contact"');
    expect(recruitmentSrc).toContain('fetch("/api/public/recruitment"');
    expect(recruitmentSrc).not.toContain("00000000-0000-0000-0000-000000000000");
    expect(recruitmentApiSrc).toContain('.from("public_recruitment_batches")');
    expect(recruitmentApiSrc).toContain('.eq("status", "open")');
    expect(recruitmentApiSrc).toContain("openBatches.length > 1");
    expect(recruitmentApiSrc).toContain('.from("public_divisions")');
    expect(contactSrc).not.toContain("@/lib/supabase/admin");
    expect(recruitmentSrc).not.toContain("@/lib/supabase/admin");
  });

  it("rejects invalid payloads on POST /api/public/contact with HTTP 400", async () => {
    const req = new Request("http://localhost/api/public/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.41" },
      body: JSON.stringify({ fullName: "A", email: "not-an-email", topic: "general", message: "short" }),
    });
    const res = await contactPost(req);
    expect(res.status).toBe(400);
  });

  it("rejects invalid payloads on POST /api/public/recruitment with HTTP 400", async () => {
    const req = new Request("http://localhost/api/public/recruitment", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.42" },
      body: JSON.stringify({ fullName: "", nim: "1" }),
    });
    const res = await recruitmentPost(req);
    expect(res.status).toBe(400);
  });

  it("validates Origin for same-origin, cross-origin, empty origin, and spoofed host", () => {
    expect(isAllowedOrigin(new Request("http://localhost:3000/api/public/contact"))).toBe(true);
    expect(
      isAllowedOrigin(
        new Request("http://localhost:3000/api/public/contact", {
          headers: { origin: "http://localhost:3000" },
        })
      )
    ).toBe(true);
    expect(
      isAllowedOrigin(
        new Request("http://localhost:3000/api/public/contact", {
          headers: { origin: "https://evil.example.com", host: "evil.example.com" },
        })
      )
    ).toBe(false);
  });

  it("rejects cross-origin POST (403) and honeypot (400) before DB/RPC on both public endpoints", async () => {
    const crossOriginContact = new Request("http://localhost/api/public/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin: "https://evil.example.com" },
      body: JSON.stringify({ fullName: "Test User", email: "a@b.com", topic: "general", message: "Hello robotics team!" }),
    });
    expect((await contactPost(crossOriginContact)).status).toBe(403);

    const crossOriginRecruit = new Request("http://localhost/api/public/recruitment", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin: "https://evil.example.com" },
      body: JSON.stringify({ fullName: "Test User" }),
    });
    expect((await recruitmentPost(crossOriginRecruit)).status).toBe(403);

    const honeypotContact = new Request("http://localhost/api/public/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.43" },
      body: JSON.stringify({ fullName: "Bot", email: "b@b.com", topic: "general", message: "Spam message here", website: "http://spam.tld" }),
    });
    expect((await contactPost(honeypotContact)).status).toBe(400);

    const honeypotRecruit = new Request("http://localhost/api/public/recruitment", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.44" },
      body: JSON.stringify({
        fullName: "Bot User",
        nim: "1102269999",
        email: "bot@test.local",
        phone: "08123456789",
        studyProgram: "TI",
        intakeYear: 2026,
        preferredDivisionId: "11111111-1111-1111-1111-111111111111",
        website: "http://spam.tld",
      }),
    });
    expect((await recruitmentPost(honeypotRecruit)).status).toBe(400);
  });
});
