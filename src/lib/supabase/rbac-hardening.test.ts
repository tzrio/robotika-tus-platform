import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION_12_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/202612240012_rbac_hardening.sql"
);

describe("Migration 0012 — RBAC Hardening (Static Security Verification)", () => {
  const sql = fs.readFileSync(MIGRATION_12_PATH, "utf-8");

  it("declares count_other_active_super_admins() as VOLATILE SECURITY DEFINER and revokes all caller EXECUTE", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.count_other_active_super_admins(p_exclude_user_id uuid)");
    expect(sql).toMatch(/count_other_active_super_admins[\s\S]*?VOLATILE[\s\S]*?SECURITY DEFINER/);
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.count_other_active_super_admins(uuid)\n  FROM PUBLIC, anon, authenticated, service_role;"
    );
  });

  it("makes auth_division_id() fail-closed with zero user_roles fallback and strict non-NULL check", () => {
    const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.auth_division_id()");
    const end = sql.indexOf("CREATE OR REPLACE FUNCTION public.auth_has_permission");
    const fnBody = sql.slice(start, end);
    expect(fnBody).toContain("pg_catalog.count(*) > 0");
    expect(fnBody).toContain("pg_catalog.bool_and(mp.division_id IS NOT NULL)");
    expect(fnBody).toContain("pg_catalog.count(DISTINCT mp.division_id) = 1");
    expect(fnBody).not.toContain("user_roles");
    expect(fnBody).not.toMatch(/ORDER\s+BY/i);
  });

  it("enforces applicant allowlist, active auth user, and strict ur.period_id = op.id in auth_has_permission()", () => {
    const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.auth_has_permission(p_key text)");
    const end = sql.indexOf("-- 4. Lock Down Direct DML");
    const fnBody = sql.slice(start, end);
    expect(fnBody).toContain("WHEN NOT public.is_active_auth_user(auth.uid()) THEN false");
    expect(fnBody).toContain("p_key IN ('dashboard.read', 'divisions.read', 'events.read', 'recruitment.apply')");
    expect(fnBody).toContain("AND ur.period_id = op.id");
    expect(fnBody).toContain("AND (ur.division_id IS NULL OR ur.division_id = mp.division_id)");
    expect(fnBody).not.toContain("ur.period_id IS NULL OR ur.period_id = op.id");
  });

  it("locks down direct authenticated DML on public.user_roles and drops legacy DML policies", () => {
    expect(sql).toContain("REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM authenticated;");
    expect(sql).toContain("DROP POLICY IF EXISTS user_roles_insert ON public.user_roles;");
    expect(sql).toContain("DROP POLICY IF EXISTS user_roles_update ON public.user_roles;");
    expect(sql).toContain("DROP POLICY IF EXISTS user_roles_delete ON public.user_roles;");
  });

  it("uses statement-level BEFORE triggers for deadlock-free advisory lock ordering", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.acquire_rbac_advisory_lock()");
    expect(sql).toContain("BEFORE UPDATE OR DELETE ON public.user_roles\n  FOR EACH STATEMENT EXECUTE FUNCTION public.acquire_rbac_advisory_lock();");
    expect(sql).toContain("BEFORE UPDATE OR DELETE ON public.profiles\n  FOR EACH STATEMENT EXECUTE FUNCTION public.acquire_rbac_advisory_lock();");
    expect(sql).toContain("BEFORE UPDATE OR DELETE ON public.user_roles\n  FOR EACH ROW EXECUTE FUNCTION public.protect_last_super_admin_on_user_roles();");
    expect(sql).toContain("BEFORE UPDATE OR DELETE ON public.profiles\n  FOR EACH ROW EXECUTE FUNCTION public.protect_last_super_admin_on_profiles();");
  });

  it("serializes all rpc_grant_user_role and rpc_revoke_user_role calls with advisory lock and atomic audit_logs", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.rpc_grant_user_role(");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.rpc_revoke_user_role(p_user_role_id uuid)");
    expect(sql).toContain("'user_roles.granted'");
    expect(sql).toContain("'user_roles.revoked'");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.rpc_grant_user_role(uuid, text, uuid, uuid)\n  FROM PUBLIC, anon, service_role;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.rpc_grant_user_role(uuid, text, uuid, uuid)\n  TO authenticated;");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.rpc_revoke_user_role(uuid)\n  FROM PUBLIC, anon, service_role;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.rpc_revoke_user_role(uuid)\n  TO authenticated;");
    expect(sql).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION.*TO\s+(anon|PUBLIC)/i);
  });
});
