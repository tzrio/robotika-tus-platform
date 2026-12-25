import type { RoleKey } from "@/types";

/**
 * Permission keys follow `module.action`.
 * This is the FRONTEND copy used for UI gating only. Real enforcement is in
 * the database (RLS) and server code in Phase 4 — see docs/RBAC_DESIGN.md.
 */
export const permissions = [
  "dashboard.read",
  "members.read",
  "divisions.read",
  "structure.read",
  "events.read",
  "attendance.read",
  "tasks.read",
  "documents.read",
  "letters.read",
  "finance.read",
  "inventory.read",
  "recruitment.read",
  "recruitment.apply",
  "projects.read",
  "knowledge.read",
  "analytics.read",
  "settings.read",
] as const;

export type Permission = (typeof permissions)[number];

export const roleLabels: Record<RoleKey, string> = {
  super_admin: "Super Admin",
  ketua: "Ketua",
  wakil_ketua: "Wakil Ketua",
  sekretaris: "Sekretaris",
  bendahara: "Bendahara",
  koordinator_divisi: "Koordinator Divisi",
  pengurus: "Pengurus",
  anggota: "Anggota",
  applicant: "Applicant",
};

export const roleOrder: RoleKey[] = [
  "super_admin",
  "ketua",
  "wakil_ketua",
  "sekretaris",
  "bendahara",
  "koordinator_divisi",
  "pengurus",
  "anggota",
  "applicant",
];

const memberBase: Permission[] = [
  "dashboard.read",
  "members.read",
  "divisions.read",
  "structure.read",
  "events.read",
  "attendance.read",
  "tasks.read",
  "documents.read",
  "inventory.read",
  "projects.read",
  "knowledge.read",
];

const leadershipBase: Permission[] = [...memberBase, "recruitment.read", "analytics.read"];

/** Starting proposal; mirrors docs/RBAC_DESIGN.md §4 and must be confirmed by the organization. */
export const rolePermissions: Record<RoleKey, readonly Permission[]> = {
  super_admin: permissions.filter((p) => p !== "recruitment.apply"),
  ketua: [...leadershipBase, "letters.read", "finance.read"],
  wakil_ketua: [...leadershipBase, "letters.read", "finance.read"],
  sekretaris: [...leadershipBase, "letters.read"],
  bendahara: [...memberBase, "finance.read", "analytics.read"],
  koordinator_divisi: [...memberBase, "recruitment.read", "analytics.read"],
  pengurus: [...memberBase, "recruitment.read"],
  anggota: memberBase,
  applicant: ["dashboard.read", "divisions.read", "events.read", "recruitment.apply"],
};

export function can(role: RoleKey, permission: Permission): boolean {
  return rolePermissions[role].includes(permission);
}
