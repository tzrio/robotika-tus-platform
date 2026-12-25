import * as portal from "@/data/mock/portal";
import { mockDivisions } from "@/data/mock/divisions";

/**
 * Dashboard data access. Today this reads mock data; in Phase 4 each function
 * is re-implemented against Postgres (as the signed-in user, so RLS applies)
 * with the same return types. UI components must only import from here.
 */
export type DashboardData = typeof portal & { divisionCount: number; activeMembers: number; registeredMembers: number };

export async function getDashboardData(): Promise<DashboardData> {
  const activeMembers = portal.divisionProgress.reduce((sum, d) => sum + d.members, 0);
  return {
    ...portal,
    divisionCount: mockDivisions.length,
    activeMembers,
    registeredMembers: activeMembers + 4,
  };
}
