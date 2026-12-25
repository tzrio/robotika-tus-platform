import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const sqlPath = path.resolve(
  import.meta.dirname,
  "../../../supabase/migrations/202612240008_rls_rbac_security.sql",
);
const sql = fs.readFileSync(sqlPath, "utf8");

const all40Tables = [
  "profiles", "roles", "permissions", "role_permissions", "user_roles",
  "organization_periods", "divisions", "members", "org_positions", "member_periods", "organization_settings",
  "events", "event_participants", "event_documentation", "attendance_records", "programs", "tasks", "task_submissions",
  "files", "documents", "letter_categories", "letter_sequences", "letters", "letter_approvals",
  "budgets", "financial_transactions", "inventory_items", "inventory_loans",
  "recruitment_batches", "recruitment_applicants",
  "projects", "project_members", "project_milestones", "knowledge_articles", "knowledge_revisions",
  "news_articles", "achievements", "contact_inquiries", "notifications", "audit_logs",
];

describe("Phase 4B.4.1 / 4B.4.1.2 RLS & RBAC SQL static validation", () => {
  it("covers all 40 physical tables with explicit CREATE POLICY statements", () => {
    expect(all40Tables).toHaveLength(40);
    for (const table of all40Tables) {
      expect(sql).toMatch(new RegExp(`CREATE POLICY .+ ON public\\.${table}\\b`));
    }
  });

  it("defines all 3 SECURITY DEFINER helpers and trigger function with fixed search_path and REVOKE FROM PUBLIC", () => {
    for (const fn of ["auth_member_id()", "auth_division_id()", "auth_has_permission(text)"]) {
      expect(sql).toContain(`REVOKE ALL ON FUNCTION public.${fn} FROM PUBLIC;`);
      expect(sql).toContain(`GRANT EXECUTE ON FUNCTION public.${fn} TO authenticated;`);
    }
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.protect_issued_letter_fields() FROM PUBLIC;");
    expect(sql.match(/SET search_path = pg_catalog, public/g)?.length).toBe(4);
  });

  it("contains zero USING (true), zero anon base-table grants, zero destructive SQL, and restricts profiles UPDATE columns", () => {
    expect(sql).not.toMatch(/USING\s*\(\s*true\s*\)/i);
    expect(sql).not.toMatch(/GRANT .+ TO anon\b/i);
    expect(sql).not.toMatch(/\b(DROP TABLE|DROP SCHEMA|TRUNCATE)\b/i);
    expect(sql).toContain("GRANT UPDATE (full_name, phone, study_program, avatar_path) ON public.profiles TO authenticated;");
  });

  it("enforces R-01..R-05 remediations (issued letter lock, finance approval split, recruitment/member/attendance division scope, restricted document visibility)", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.protect_issued_letter_fields()");
    expect(sql).toContain("CREATE POLICY fin_tx_update_pending ON public.financial_transactions");
    expect(sql).toContain("CREATE POLICY fin_tx_approve ON public.financial_transactions");
    expect(sql).toContain("AND transferred_member_id IS NULL");
    expect(sql).toContain("documents.read_restricted");
  });
});
