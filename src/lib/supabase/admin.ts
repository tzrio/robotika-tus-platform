import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv, getSupabaseSecretKey } from "./env";

/**
 * Server-only privileged Supabase client using SUPABASE_SECRET_KEY.
 *
 * STRICT SECURITY RULES:
 * - Never import in Client Components (enforced via `server-only`).
 * - Never use as the default database client for standard user CRUD.
 * - Reserved strictly for explicitly authorized server-side operations
 *   (e.g. verified applicant email invites, rate-limited public form RPCs).
 */
export function createSupabaseAdminClient() {
  const { url } = getPublicSupabaseEnv();
  const secretKey = getSupabaseSecretKey();

  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
