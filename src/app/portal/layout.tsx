import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PortalShell } from "@/components/navigation/portal-shell";
import { checkServerPermission, getVerifiedServerSession } from "@/lib/supabase/auth";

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

  return <PortalShell>{children}</PortalShell>;
}
