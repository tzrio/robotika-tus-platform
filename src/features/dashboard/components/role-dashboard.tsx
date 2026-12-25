"use client";

import { Skeleton } from "@/components/ui/feedback";
import { PermissionRestricted } from "@/components/shared/states";
import type { DashboardData } from "@/features/dashboard/repository";
import {
  BendaharaDashboard,
  KetuaDashboard,
  SekretarisDashboard,
  WakilKetuaDashboard,
} from "@/features/dashboard/components/management-dashboards";
import {
  ApplicantDashboard,
  KoordinatorDashboard,
  MemberDashboard,
} from "@/features/dashboard/components/member-dashboards";
import { useMockSession } from "@/lib/auth/mock-session";
import { can } from "@/lib/rbac/permissions";

/**
 * Chooses the dashboard layout for the (mock) role.
 * Phase 4: the server decides which dashboard/data a user gets from their real roles.
 */
export function RoleDashboard({ data }: { data: DashboardData }) {
  const { role } = useMockSession();

  if (!can(role, "dashboard.read")) return <PermissionRestricted />;

  switch (role) {
    case "super_admin":
    case "ketua":
      return <KetuaDashboard data={data} />;
    case "wakil_ketua":
      return <WakilKetuaDashboard data={data} />;
    case "sekretaris":
      return <SekretarisDashboard data={data} />;
    case "bendahara":
      return <BendaharaDashboard data={data} />;
    case "koordinator_divisi":
      return <KoordinatorDashboard data={data} />;
    case "pengurus":
    case "anggota":
      return <MemberDashboard data={data} role={role} />;
    case "applicant":
      return <ApplicantDashboard data={data} />;
    default:
      return <Skeleton className="h-40 w-full" />;
  }
}
