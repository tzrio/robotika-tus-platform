import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";

/**
 * Next.js 16 native Proxy for SSR Supabase session cookie refresh on /portal/*.
 * - Strictly limited to `/portal/:path*` (never runs on public CMS pages or `/api/public/*`).
 * - Cookie refresh layer ONLY: does NOT replace `getVerifiedServerSession()`, `profiles.is_active`,
 *   `checkServerPermission()`, or PostgreSQL RLS.
 * - Fails safe with `NextResponse.next()` when public Supabase env is not configured.
 */
export async function proxy(request: NextRequest) {
  let env: { url: string; publishableKey: string };
  try {
    env = getPublicSupabaseEnv();
  } catch {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  try {
    const supabase = createServerClient(env.url, env.publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    });

    await supabase.auth.getUser();
  } catch {
    // Fail safe: PortalLayout & repositories still enforce getVerifiedServerSession() + RLS.
  }

  return response;
}

export const config = {
  matcher: ["/portal/:path*"],
};
