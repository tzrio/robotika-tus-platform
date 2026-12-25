import "server-only";

import { createSupabaseServerClient } from "./server";
import { getPublicSupabaseEnv } from "./env";

function hasPublicSupabaseEnv(): boolean {
  try {
    getPublicSupabaseEnv();
    return true;
  } catch {
    return false;
  }
}

export interface VerifiedServerSession {
  userId: string;
  email: string | null;
  fullName: string | null;
  isActive: boolean;
}

/**
 * Verifies the authenticated Supabase user on the server using `auth.getUser()`
 * (validates JWT against Supabase Auth rather than trusting cookie payload alone).
 * Returns null if Supabase public env is unconfigured, unauthenticated, or inactive.
 */
export async function getVerifiedServerSession(): Promise<VerifiedServerSession | null> {
  if (!hasPublicSupabaseEnv()) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("full_name, is_active")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (profileError || !profile || profile.is_active !== true) {
      return null;
    }

    return {
      userId: authData.user.id,
      email: authData.user.email ?? null,
      fullName: profile.full_name ?? null,
      isActive: true,
    };
  } catch {
    return null;
  }
}

/**
 * Server-side permission check backed directly by PostgreSQL `public.auth_has_permission(text)`.
 * Fails closed (returns false) on any error, unauthenticated session, or missing config.
 */
export async function checkServerPermission(permissionKey: string): Promise<boolean> {
  if (!permissionKey || !hasPublicSupabaseEnv()) {
    return false;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return false;
    }

    const { data, error } = await supabase.rpc("auth_has_permission", {
      p_key: permissionKey,
    });

    if (error) {
      return false;
    }

    return data === true;
  } catch {
    return false;
  }
}
