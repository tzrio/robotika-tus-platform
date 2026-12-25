import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION_10_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/202612240010_rpc_issue_letter.sql"
);
const MIGRATION_11_PATH = path.resolve(
  process.cwd(),
  "supabase/migrations/202612240011_letters_approve_policy.sql"
);

describe("Migration 0010 — public.rpc_issue_letter(uuid) (Static Verification)", () => {
  const sql = fs.readFileSync(MIGRATION_10_PATH, "utf-8");

  it("defines only public.rpc_issue_letter(uuid) with SECURITY DEFINER and fixed search_path", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.rpc_issue_letter(p_letter_id uuid)");
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("SET search_path = pg_catalog, pg_temp");
    const fnMatches = sql.match(/CREATE\s+OR\s+REPLACE\s+FUNCTION/gi) ?? [];
    expect(fnMatches.length).toBe(1);
  });

  it("enforces authenticated identity and exact letters.issue RBAC permission", () => {
    expect(sql).toContain("v_actor_id := auth.uid();");
    expect(sql).toContain("IF v_actor_id IS NULL THEN");
    expect(sql).toContain("IF NOT public.auth_has_permission('letters.issue') THEN");
  });

  it("locks target letter FOR UPDATE, enforces approved-only & outgoing, and handles idempotent retry", () => {
    expect(sql).toMatch(/FROM public\.letters[\s\S]*FOR UPDATE;/);
    expect(sql).toContain("IF v_letter.status = 'issued' AND v_letter.issued_number IS NOT NULL THEN");
    expect(sql).toContain("IF v_letter.status IS DISTINCT FROM 'approved' OR v_letter.issued_number IS NOT NULL THEN");
    expect(sql).toContain("IF v_letter.direction IS DISTINCT FROM 'outgoing' THEN");
  });

  it("rejects NULL and whitespace-only values for subject, recipient, sender, and body", () => {
    for (const field of ["subject", "recipient", "sender", "body"]) {
      expect(sql).toContain(`v_letter.${field} IS NULL OR pg_catalog.btrim(v_letter.${field}) = ''`);
    }
  });

  it("fails closed when letter_number_format is unconfigured or missing {seq}/{year} BEFORE sequence allocation", () => {
    const configIdx = sql.indexOf("WHERE key = 'letter_number_format'");
    const seqIdx = sql.indexOf("INSERT INTO public.letter_sequences");
    expect(configIdx).toBeGreaterThan(-1);
    expect(seqIdx).toBeGreaterThan(configIdx);
    expect(sql).toContain("IF v_pattern IS NULL THEN");
    expect(sql).toContain("pg_catalog.strpos(v_pattern, '{seq}') = 0");
    expect(sql).toContain("pg_catalog.strpos(v_pattern, '{year}') = 0");
    expect(sql).toContain("pg_catalog.char_length(v_issued_number) > 120");
    expect(sql).not.toContain("ROBOTIKA-TUS/{year}");
  });

  it("allocates sequence atomically via ON CONFLICT DO UPDATE with xid8 provenance (never MAX + 1)", () => {
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS last_issued_letter_id uuid,");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS last_issued_xid xid8;");
    expect(sql).toContain("INSERT INTO public.letter_sequences (");
    expect(sql).toContain("ON CONFLICT (year, category_code)");
    expect(sql).toContain("last_number           = public.letter_sequences.last_number + 1");
    expect(sql).toContain("pg_catalog.pg_current_xact_id()");
    expect(sql).not.toMatch(/MAX\s*\(/i);
  });

  it("records mandatory audit log entry in the same transaction", () => {
    expect(sql).toContain("INSERT INTO public.audit_logs");
    expect(sql).toContain("'letters.issued'");
    expect(sql).toContain("v_actor_id");
  });

  it("revokes PUBLIC, anon, and service_role and grants EXECUTE only to authenticated", () => {
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.rpc_issue_letter(uuid) FROM PUBLIC, anon, service_role;"
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.rpc_issue_letter(uuid) TO authenticated;"
    );
    expect(sql).not.toMatch(/GRANT\s+EXECUTE\s+ON\s+FUNCTION.*TO\s+(anon|PUBLIC|service_role)/i);
  });

  it("performs no destructive DDL", () => {
    expect(sql).not.toMatch(/\b(DROP\s+TABLE|DROP\s+COLUMN|CREATE\s+TABLE|TRUNCATE)\b/i);
  });
});

describe("Migration 0011 — Letter Approval Authority, Policy & Audit (Static Verification)", () => {
  const sql = fs.readFileSync(MIGRATION_11_PATH, "utf-8");

  it("defines auth_is_active_letter_approver() with active period + org_positions check and fail-closed config", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.auth_is_active_letter_approver(p_period_id uuid)");
    expect(sql).toContain("SET search_path = pg_catalog, pg_temp");
    expect(sql).toContain("WHERE key = 'letter_approver_position_codes'");
    expect(sql).toContain("op.is_current = true");
    expect(sql).toContain("mp.status = 'active'");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.auth_is_active_letter_approver(uuid)\n  FROM PUBLIC, anon, service_role;");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.auth_is_active_letter_approver(uuid)\n  TO authenticated;");
  });

  it("enforces single-source-of-truth approval via letter_approvals INSERT + native xid8 (zero custom GUC or timestamp reliance)", () => {
    expect(sql).not.toContain("CREATE POLICY letters_approve ON public.letters");
    expect(sql).not.toContain("robotika.approval_sync_active");
    expect(sql).not.toContain("set_config");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS decision_xid xid8;");
    expect(sql).toContain("NEW.decided_at   := pg_catalog.now();");
    expect(sql).toContain("NEW.decision_xid := pg_catalog.pg_current_xact_id();");
    expect(sql).toContain("pg_catalog.pg_trigger_depth() < 2");
    expect(sql).toContain("AND la.decision_xid = pg_catalog.pg_current_xact_id()");
    expect(sql).not.toContain("la.decided_at  = pg_catalog.now()");
    expect(sql).toContain("Direct status transition to approved/rejected is forbidden; insert into letter_approvals instead.");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.prevent_letter_approval_mutation()");
    expect(sql).toContain("BEFORE UPDATE OR DELETE ON public.letter_approvals");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.prevent_letter_approval_mutation()\n  FROM PUBLIC, anon, authenticated, service_role;"
    );
  });

  it("enforces whole-row protection, withdrawal audit, approved->issued provenance, and atomic status sync", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.protect_letter_approval_transition()");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.enforce_letter_approval_authority()");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.sync_letter_status_from_approval()");
    expect(sql).toContain("pg_catalog.to_jsonb(NEW) - 'status' - 'updated_at'");
    expect(sql).toContain("pg_catalog.to_jsonb(NEW) - 'status' - 'signature_status' - 'updated_at'");
    expect(sql).toContain("Archived and void letters are completely immutable.");
    expect(sql).toContain("ls.last_issued_letter_id = OLD.id");
    expect(sql).toContain("ls.last_issued_xid       = pg_catalog.pg_current_xact_id()");
    expect(sql).toContain("Direct transition from approved to issued is forbidden; use rpc_issue_letter().");
    expect(sql).toContain("'letters.approved'");
    expect(sql).toContain("'letters.rejected'");
    expect(sql).toContain("'letters.withdrawn'");
    expect(sql).toContain("Pending approval letters cannot be edited; withdraw to draft first.");
    expect(sql).toContain("Approval records may only be created for pending_approval letters.");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.protect_letter_approval_transition()\n  FROM PUBLIC, anon, authenticated, service_role;"
    );
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.enforce_letter_approval_authority()\n  FROM PUBLIC, anon, authenticated, service_role;"
    );
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.sync_letter_status_from_approval()\n  FROM PUBLIC, anon, authenticated, service_role;"
    );
  });
});
