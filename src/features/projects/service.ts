import type { ProjectMilestone } from "@/types";

/** Derive overall project progress from its milestones (returns 0 if no milestones). */
export function computeProjectProgress(milestones: ProjectMilestone[]): number {
  if (milestones.length === 0) return 0;
  const total = milestones.reduce((sum, m) => sum + (m.status === "completed" ? 100 : m.progress), 0);
  return Math.round(total / milestones.length);
}
