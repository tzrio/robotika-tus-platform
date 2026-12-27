import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mockSignOut = vi.fn();
const mockGetUser = vi.fn();
let capturedCookieAdapter: {
  getAll: () => unknown[];
  setAll: (cookies: Array<{ name: string; value: string; options?: Record<string, unknown> }>) => void;
} | null = null;

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { signOut: () => mockSignOut() },
  })),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn((_url: string, _key: string, opts: { cookies: typeof capturedCookieAdapter }) => {
    capturedCookieAdapter = opts.cookies;
    return {
      auth: {
        getUser: () => mockGetUser(),
      },
    };
  }),
}));

import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { config as proxyConfig, proxy } from "@/proxy";

describe("Auth Hardening — Logout CSRF Protection", () => {
  const origSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  afterEach(() => {
    vi.clearAllMocks();
    if (origSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = origSiteUrl;
  });

  it("allows logout from valid Production origin", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://robotika-tus-platform.vercel.app";
    mockSignOut.mockResolvedValueOnce({ error: null });

    const req = new Request("https://robotika-tus-platform.vercel.app/api/auth/logout", {
      method: "POST",
      headers: { origin: "https://robotika-tus-platform.vercel.app" },
    });
    const res = await logoutPost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it("allows logout from valid Localhost origin", async () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    mockSignOut.mockResolvedValueOnce({ error: null });

    const req = new Request("http://127.0.0.1:3000/api/auth/logout", {
      method: "POST",
      headers: { origin: "http://127.0.0.1:3000" },
    });
    const res = await logoutPost(req);
    expect(res.status).toBe(200);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it("allows logout when Origin header is absent (consistent with isAllowedOrigin)", async () => {
    mockSignOut.mockResolvedValueOnce({ error: null });

    const req = new Request("https://robotika-tus-platform.vercel.app/api/auth/logout", {
      method: "POST",
    });
    const res = await logoutPost(req);
    expect(res.status).toBe(200);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it("rejects cross-site origin with HTTP 403, Cache-Control: no-store, and never calls signOut()", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://robotika-tus-platform.vercel.app";

    const req = new Request("https://robotika-tus-platform.vercel.app/api/auth/logout", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    const res = await logoutPost(req);
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it("returns HTTP 500 with Cache-Control: no-store when supabase.auth.signOut() returns an error", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://robotika-tus-platform.vercel.app";
    mockSignOut.mockResolvedValueOnce({ error: { message: "Sign-out failed" } });

    const req = new Request("https://robotika-tus-platform.vercel.app/api/auth/logout", {
      method: "POST",
      headers: { origin: "https://robotika-tus-platform.vercel.app" },
    });
    const res = await logoutPost(req);
    expect(res.status).toBe(500);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: "Unable to sign out." });
  });
});

describe("Auth Hardening — Next.js 16 SSR Session Refresh Proxy", () => {
  const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const origKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  afterEach(() => {
    vi.clearAllMocks();
    capturedCookieAdapter = null;
    if (origUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;
    if (origKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = origKey;
  });

  it("restricts proxy matcher strictly to /portal/:path*", () => {
    expect(proxyConfig.matcher).toEqual(["/portal/:path*"]);
  });

  it("fails safe with NextResponse.next() when Supabase public env is unavailable", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    const req = new NextRequest("https://robotika-tus-platform.vercel.app/portal");
    const res = await proxy(req);
    expect(res.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("propagates refreshed auth cookies from Supabase to NextResponse", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";

    mockGetUser.mockImplementationOnce(async () => {
      capturedCookieAdapter?.setAll([
        { name: "sb-access-token", value: "refreshed-token", options: { httpOnly: true, path: "/" } },
      ]);
      return { data: { user: { id: "user-1" } }, error: null };
    });

    const req = new NextRequest("https://robotika-tus-platform.vercel.app/portal/members");
    const res = await proxy(req);
    expect(mockGetUser).toHaveBeenCalledTimes(1);
    expect(req.cookies.get("sb-access-token")?.value).toBe("refreshed-token");
    expect(res.cookies.get("sb-access-token")?.value).toBe("refreshed-token");
  });

  it("fails safe with NextResponse.next() when supabase.auth.getUser() throws without bypassing authorization", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    mockGetUser.mockRejectedValueOnce(new Error("Upstream auth timeout"));

    const req = new NextRequest("https://robotika-tus-platform.vercel.app/portal/settings");
    const res = await proxy(req);
    expect(mockGetUser).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("preserves PortalLayout session verification and permission enforcement without bypass", () => {
    const portalLayoutSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/portal/layout.tsx"),
      "utf8"
    );
    expect(portalLayoutSrc).toContain("getVerifiedServerSession()");
    expect(portalLayoutSrc).toContain('checkServerPermission("dashboard.read")');

    const proxySrc = fs.readFileSync(path.resolve(process.cwd(), "src/proxy.ts"), "utf8");
    expect(proxySrc).not.toContain("createSupabaseAdminClient");
    expect(proxySrc).not.toContain("SUPABASE_SECRET_KEY");
  });

  it("excludes MockSessionProvider and mock persona fallback from Production portal shell and UserMenu", () => {
    const shellSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/navigation/portal-shell.tsx"),
      "utf8"
    );
    expect(shellSrc).toContain("if (mockRoleSwitcherEnabled)");
    expect(shellSrc).not.toContain("Mock data · simulated role");

    const userMenuSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/navigation/user-menu.tsx"),
      "utf8"
    );
    expect(userMenuSrc).toContain("Session unavailable");
    expect(userMenuSrc).not.toContain("persona.name");

    const mockSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/lib/auth/mock-session.tsx"),
      "utf8"
    );
    expect(mockSrc).toContain('process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ENABLE_MOCK_ROLE_SWITCHER === "true"');
  });
});
