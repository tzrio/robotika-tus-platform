import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PortalShell } from "@/components/navigation/portal-shell";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { roleOrder } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/types";

export const metadata: Metadata = {
  title: { default: "Portal", template: "%s · RMS · Robotika TUS" },
  robots: { index: false, follow: false },
};

export default async function PortalLayout({ children }: LayoutProps<"/portal">) {
  const session = await getVerifiedServerSession();
  if (!session) {
    redirect("/login");
  }

  const canAccessPortal = await checkServerPermission("dashboard.read");
  if (!canAccessPortal) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
        <div className="max-w-md rounded-lg border border-line bg-surface p-6 text-center shadow-sm">
          <h1 className="font-display text-lg font-extrabold text-ink">Access Restricted</h1>
          <p className="mt-2 text-sm text-muted">
            Your account is authenticated, but you do not currently have an active RMS role with portal access.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md border border-line px-4 py-2 text-xs font-bold text-ink hover:bg-canvas"
          >
            Return to Public Website
          </Link>
        </div>
      </div>
    );
  }

  const [canReadSettings, supabase] = await Promise.all([
    checkServerPermission("settings.read"),
    createSupabaseServerClient(),
  ]);

  let roleLabel = "Authenticated User";
  let primaryRoleKey: RoleKey = "anggota";
  let currentPeriodName: string | null = null;

  try {
    const [rolesRes, periodRes] = await Promise.all([
      supabase
        .from("user_roles")
        .select("roles(key, name)")
        .eq("user_id", session.userId)
        .is("revoked_at", null),
      supabase
        .from("organization_periods")
        .select("name")
        .eq("is_current", true)
        .maybeSingle(),
    ]);

    const roleRows = ((rolesRes.data ?? []) as Array<{
      roles: { key: string; name: string } | { key: string; name: string }[] | null;
    }>)
      .map((row) => (Array.isArray(row.roles) ? row.roles[0] : row.roles))
      .filter((r): r is { key: string; name: string } => Boolean(r));

    const roleNames = roleRows.map((r) => r.name).filter(Boolean);
    if (roleNames.length > 0) {
      roleLabel = Array.from(new Set(roleNames)).join(" · ");
    }

    const roleKeys = new Set(roleRows.map((r) => r.key));
    const highestRole = roleOrder.find((rk) => roleKeys.has(rk));
    if (highestRole) {
      primaryRoleKey = highestRole;
    }

    currentPeriodName = periodRes.data?.name ?? null;
  } catch {
    // Keep safe defaults if metadata lookup fails
  }

  return (
    <PortalShell
      sessionUser={{
        fullName: session.fullName ?? session.email ?? "RMS User",
        email: session.email ?? "",
        roleLabel,
        primaryRoleKey,
        canReadSettings,
      }}
      currentPeriodName={currentPeriodName}
    >
      {children}
    </PortalShell>
  );
}
