import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION_09_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/202612240009_function_privilege_cleanup.sql"
);

const TRIGGER_FUNCTIONS = [
  "public.set_updated_at()",
  "public.prevent_approved_tx_mutation()",
  "public.protect_issued_letter_fields()",
];

const RLS_HELPER_FUNCTIONS = [
  "public.auth_member_id()",
  "public.auth_division_id()",
  "public.auth_has_permission(text)",
];

describe("Migration 0009 — Function Privilege Cleanup (Static Verification)", () => {
  const sql = fs.readFileSync(MIGRATION_09_PATH, "utf-8");

  it("revokes PUBLIC, anon, authenticated, and service_role on all 3 trigger functions", () => {
    for (const fn of TRIGGER_FUNCTIONS) {
      expect(sql).toContain(
        `REVOKE ALL ON FUNCTION ${fn} FROM PUBLIC, anon, authenticated, service_role;`
      );
      expect(sql).not.toContain(`GRANT EXECUTE ON FUNCTION ${fn} TO authenticated`);
      expect(sql).not.toContain(`GRANT EXECUTE ON FUNCTION ${fn} TO service_role`);
      expect(sql).not.toContain(`GRANT EXECUTE ON FUNCTION ${fn} TO anon`);
    }
  });

  it("revokes PUBLIC and anon and preserves EXECUTE for authenticated and service_role on all 3 RLS helper functions", () => {
    for (const fn of RLS_HELPER_FUNCTIONS) {
      expect(sql).toContain(`REVOKE ALL ON FUNCTION ${fn} FROM PUBLIC, anon;`);
      expect(sql).toContain(
        `GRANT EXECUTE ON FUNCTION ${fn} TO authenticated, service_role;`
      );
      expect(sql).not.toContain(`GRANT EXECUTE ON FUNCTION ${fn} TO anon`);
    }
  });

  it("never grants EXECUTE to anon or PUBLIC, and never uses broad GRANT ALL", () => {
    expect(sql).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION.*TO\s+(anon|PUBLIC)/i);
    expect(sql).not.toMatch(/GRANT\s+ALL\s+ON\s+(ALL\s+)?FUNCTION/i);
  });

  it("does not alter Supabase-managed rls_auto_enable() or perform destructive DDL", () => {
    expect(sql).not.toMatch(/(REVOKE|GRANT|ALTER|DROP|CREATE).*rls_auto_enable/i);
    expect(sql).not.toMatch(/\b(DROP\s+TABLE|DROP\s+FUNCTION|TRUNCATE|CREATE\s+OR\s+REPLACE\s+FUNCTION|ALTER\s+TABLE)\b/i);
  });
});
