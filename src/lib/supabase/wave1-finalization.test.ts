import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION_15_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/202612240015_rbac_pairing_and_recruitment_schedule.sql"
);

describe("Migration 0015 — RBAC Officer-Member Pairing & Recruitment Schedule (Static Verification)", () => {
  const sql = fs.readFileSync(MIGRATION_15_PATH, "utf-8");

  it("enforces Option B officer-member pairing trigger on public.user_roles", () => {
    expect(sql).toContain("CREATE TRIGGER trg_user_roles_acquire_rbac_lock_insert");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.enforce_officer_member_pairing()");
    expect(sql).toContain("'ketua', 'wakil_ketua', 'sekretaris', 'bendahara', 'koordinator_divisi', 'pengurus'");
    expect(sql).toContain("Officer roles require an active anggota role in the same management period.");
    expect(sql).toContain("Cannot revoke, reassign, or delete anggota role while an active officer role exists in the same period.");
    expect(sql).toContain("FOR SHARE;");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.enforce_officer_member_pairing()\n  FROM PUBLIC, anon, authenticated, service_role;"
    );
  });

  it("adds opens_at and closes_at with CHECK (opens_at < closes_at) and enforces server-clock window in RPC", () => {
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS opens_at timestamptz");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS closes_at timestamptz");
    expect(sql).toContain("opens_at < closes_at");
    expect(sql).toContain("AND opens_at <= v_now");
    expect(sql).toContain("AND v_now < closes_at");
    expect(sql).toContain("IF v_open_count > 1 THEN");
  });
});
