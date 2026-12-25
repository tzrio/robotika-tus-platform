"use client";

import Link from "next/link";
import { Construction } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionRestricted } from "@/components/shared/states";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import type { PortalNavItem } from "@/components/navigation/portal-nav";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";

/** Honest placeholder for portal modules scheduled for Phase 3. Respects the (mock) role gate. */
export function ModulePlaceholder({
  item,
}: {
  item: Pick<PortalNavItem, "label" | "summary" | "planned" | "permission">;
}) {
  const { role } = useMockSession();

  if (!can(role, item.permission)) {
    return (
      <>
        <PageHeader title={item.label} />
        <PermissionRestricted />
      </>
    );
  }

  return (
    <>
      <PageHeader title={item.label} description={item.summary} eyebrow="Module" />
      <Alert tone="info" title="Not built yet">
        This module is scheduled for Phase 3 (RMS frontend on mock data). Nothing here is functional yet.
      </Alert>
      <div className="max-w-2xl rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center gap-2 font-display text-sm font-bold">
          <Construction className="size-4 text-signal-600" /> Planned features
        </div>
        <ul className="mt-3 space-y-1.5 text-[13px]">
          {item.planned.map((p) => (
            <li key={p} className="flex gap-2">
              <span aria-hidden className="mt-2 size-1 shrink-0 bg-signal-600" />
              {p}
            </li>
          ))}
        </ul>
        <Button asChild variant="outline" size="sm" className="mt-5">
          <Link href="/portal">Back to dashboard</Link>
        </Button>
      </div>
    </>
  );
}
