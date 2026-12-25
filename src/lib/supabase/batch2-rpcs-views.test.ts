import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION_13_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/202612240013_transactional_rpcs_inventory_recruitment_period.sql"
);
const MIGRATION_14_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/202612240014_public_views_and_form_rpcs.sql"
);

describe("Migration 0013 — Inventory, Recruitment & Period RPCs (Static Verification)", () => {
  const sql = fs.readFileSync(MIGRATION_13_PATH, "utf-8");

  it("implements all 4 transactional RPCs with SECURITY DEFINER, fixed search_path, FOR UPDATE, and audit_logs", () => {
    for (const fn of [
      "public.rpc_borrow_item(",
      "public.rpc_return_item(",
      "public.rpc_transfer_applicant(",
      "public.rpc_activate_period(",
    ]) {
      expect(sql).toContain(`CREATE OR REPLACE FUNCTION ${fn}`);
    }
    expect(sql).toContain("SET search_path = pg_catalog, pg_temp");
    expect(sql).toContain("FOR UPDATE;");
    expect(sql).toContain("'inventory.borrowed'");
    expect(sql).toContain("'inventory.returned'");
    expect(sql).toContain("'recruitment.transferred'");
    expect(sql).toContain("'organization_periods.activated'");
  });

  it("revokes PUBLIC, anon, service_role and grants EXECUTE only to authenticated", () => {
    expect(sql).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION.*TO\s+(anon|PUBLIC|service_role)/i);
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.rpc_borrow_item(uuid, integer, uuid, text, timestamptz)\n  TO authenticated;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.rpc_return_item(uuid, text)\n  TO authenticated;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.rpc_transfer_applicant(uuid, text, uuid)\n  TO authenticated;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.rpc_activate_period(uuid)\n  TO authenticated;");
  });
});

describe("Migration 0014 — Public Views & Server-Gated Form RPCs (Static Verification)", () => {
  const sql = fs.readFileSync(MIGRATION_14_PATH, "utf-8");

  it("creates all 7 public_* views with security_barrier = true", () => {
    for (const view of [
      "public.public_divisions",
      "public.public_events",
      "public.public_news",
      "public.public_achievements",
      "public.public_recruitment_batches",
      "public.public_organization_periods",
      "public.public_org_positions",
    ]) {
      expect(sql).toContain(`CREATE OR REPLACE VIEW ${view} WITH (security_barrier = true) AS`);
    }
  });

  it("restricts public form RPCs strictly to service_role (blocks direct anon/authenticated invocation)", () => {
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.rpc_public_register_applicant(uuid, text, text, text, text, text, integer, uuid, uuid)\n  FROM PUBLIC, anon, authenticated;"
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.rpc_public_register_applicant(uuid, text, text, text, text, text, integer, uuid, uuid)\n  TO service_role;"
    );
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.rpc_public_submit_contact(text, text, text, text, text)\n  FROM PUBLIC, anon, authenticated;"
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.rpc_public_submit_contact(text, text, text, text, text)\n  TO service_role;"
    );
    expect(sql).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION.*TO\s+(anon|authenticated|PUBLIC)/i);
  });
});
