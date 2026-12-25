import "server-only";

import { getPublicSupabaseEnv } from "./env";
import { createSupabaseServerClient } from "./server";

export type AuthReachabilityStatus = "auth_endpoint_reachable" | "configuration_error" | "connection_error";

export interface AuthReachabilityResult {
  status: AuthReachabilityStatus;
}

/**
 * Minimal server-side Supabase Auth endpoint reachability check.
 * - Verifies env configuration and server client initialization.
 * - Pings the public `/auth/v1/health` endpoint only.
 * - Does NOT verify PostgreSQL database connectivity, schema readiness, or RLS authorization.
 */
export async function checkSupabaseAuthReachability(): Promise<AuthReachabilityResult> {
  let url: string;
  let publishableKey: string;

  try {
    const env = getPublicSupabaseEnv();
    url = env.url;
    publishableKey = env.publishableKey;
    await createSupabaseServerClient();
  } catch {
    return { status: "configuration_error" };
  }

  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/auth/v1/health`, {
      method: "GET",
      headers: { apikey: publishableKey },
      cache: "no-store",
    });
    return { status: res.ok ? "auth_endpoint_reachable" : "connection_error" };
  } catch {
    return { status: "connection_error" };
  }
}
