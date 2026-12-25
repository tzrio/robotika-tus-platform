# Phase 4B.4.4.1 — Transactional RPC: `public.rpc_issue_letter(uuid)` Report

**Date:** 2026-12-24  
**Project:** `robotika-tus-platform`  
**Mode:** LOCAL IMPLEMENTATION ONLY (no remote SQL executed, no `db push`, no Git commit/push)

---

## 1. Actual Schema Inspected (Migrations `0003`, `0005`, `0007`, `0008`)

- **`public.letters`** (`0005`): `id uuid PK`, `period_id uuid NOT NULL FK -> organization_periods(id)`, `direction` (`outgoing|incoming`), `category_code text NOT NULL FK -> letter_categories(code)`, `subject`, `recipient`, `sender`, `body`, `status` (`draft|pending_approval|approved|rejected|issued|archived|void`), `signature_status`, `issued_number text UNIQUE`, `issued_year integer`, `sequence_no integer`, `created_by uuid NOT NULL FK -> profiles(id)`, `UNIQUE (issued_year, category_code, sequence_no)`.
- **`public.letter_categories`** (`0005`): `code text PK`, `numeric_code text NOT NULL UNIQUE`, `name text NOT NULL`.
- **`public.letter_sequences`** (`0005`): `PRIMARY KEY (year, category_code)`, `year integer CHECK (2020..2100)`, `category_code FK -> letter_categories(code)`, `last_number integer NOT NULL DEFAULT 0 CHECK (last_number >= 0)`.
- **`public.organization_periods`** (`0003`): `id uuid PK`, `status` (`planned|active|archived`), `is_current boolean`.
- **`public.organization_settings`** (`0003`): `key text PK`, `value jsonb NOT NULL` (optional `letter_number_format` string override).
- **`public.audit_logs`** (`0007`): `id uuid PK`, `actor_id uuid FK -> profiles(id)`, `action text`, `entity_type text`, `entity_id uuid`, `before_data jsonb`, `after_data jsonb`, `created_at timestamptz`.
- **Immutability Trigger** (`0008`): `trg_letters_protect_issued` (`public.protect_issued_letter_fields()`) blocks mutation of `issued_number`, `issued_year`, `sequence_no`, `subject`, `recipient`, `sender`, `body`, `category_code`, and `direction` once `OLD.status IN ('issued', 'archived', 'void')`.

---

## 2. RPC Specification

- **File:** `supabase/migrations/202612240010_rpc_issue_letter.sql`
- **Signature:** `public.rpc_issue_letter(p_letter_id uuid) RETURNS public.letters`
- **Security Mode:** `SECURITY DEFINER`, `SET search_path = pg_catalog, pg_temp`, all objects fully qualified (`auth.uid()`, `public.auth_has_permission`, `public.letters`, `public.letter_sequences`, `public.letter_categories`, `public.organization_periods`, `public.organization_settings`, `public.audit_logs`).
- **Justification for `SECURITY DEFINER`:** `authenticated` has `DENY` on `letter_sequences` writes, `DENY` on direct `audit_logs` inserts, and `letters_update` blocks direct `issued_number` writes.

---

## 3. Authorization Design

1. Rejects `p_letter_id IS NULL` (`ERRCODE 22023`).
2. Resolves `v_actor_id := auth.uid()` inside the function; rejects `NULL` (`ERRCODE 42501`). Never accepts caller-supplied actor identity.
3. Enforces `public.auth_has_permission('letters.issue')`; rejects unauthorized callers (`ERRCODE 42501`).
4. Does not accept caller-supplied `issued_number`, `issued_year`, or `sequence_no`.

---

## 4. Numbering, Concurrency & Idempotency Strategy

- **Row Locking:** `SELECT * INTO v_letter FROM public.letters WHERE id = p_letter_id FOR UPDATE;` serializes concurrent calls against the same letter.
- **Idempotent Retry:** If `v_letter.status = 'issued' AND v_letter.issued_number IS NOT NULL`, returns `v_letter` immediately without incrementing `letter_sequences` or writing a duplicate audit row. No new schema column was added.
- **Draft-Only Enforcement:** Non-issued letters must have `status = 'draft'` and `issued_number IS NULL` (plus non-blank `subject`, `recipient`, `sender`, `body`, valid `category_code`, and non-archived `period_id`).
- **Atomic Sequence Allocation:**
  ```sql
  INSERT INTO public.letter_sequences (year, category_code, last_number)
  VALUES (v_year, v_letter.category_code, 1)
  ON CONFLICT (year, category_code)
  DO UPDATE SET last_number = public.letter_sequences.last_number + 1
  RETURNING last_number INTO v_seq;
  ```
  - Uses `Asia/Jakarta` year for annual reset.
  - Serializes concurrent allocations per `(year, category_code)` at the database level (never `MAX + 1`).
  - Enforced by `UNIQUE (issued_year, category_code, sequence_no)` and `issued_number UNIQUE`.
- **Configurable Format:** Reads `letter_number_format` from `public.organization_settings` if set to a non-empty JSON string; falls back to `'{seq}/{code}/{num}/ROBOTIKA-TUS/{year}'`.

---

## 5. Transaction & Audit Behavior

- Sequence allocation, `UPDATE public.letters` (`status = 'issued'`), and `INSERT INTO public.audit_logs` (`action = 'letters.issued'`) execute inside a single PostgreSQL transaction.
- If audit log insertion fails, the entire transaction (including sequence increment and letter update) rolls back atomically.
- Once committed as `issued`, `trg_letters_protect_issued` prevents subsequent mutation of all issuance and content fields.

---

## 6. Function Privilege Matrix

| Function | `PUBLIC` | `anon` | `authenticated` | `service_role` |
|---|---|---|---|---|
| `public.rpc_issue_letter(uuid)` | **REVOKED** | **REVOKED** | **GRANTED** | **REVOKED** |

---

## 7. Tests & Quality Gate Results

- **Static Verification (`src/lib/supabase/rpc-issue-letter.test.ts` — 8 tests):** Verifies single function definition, `SECURITY DEFINER`, `SET search_path = pg_catalog, pg_temp`, `auth.uid()` + `letters.issue`, `FOR UPDATE`, draft-only + idempotent retry, category/period checks, atomic `ON CONFLICT DO UPDATE` (no `MAX`), atomic `audit_logs` insert, `PUBLIC`/`anon`/`service_role` revocations, `authenticated` grant, and zero destructive DDL.
- **Prepared Runtime Integration Tests (`supabase/tests/rpc_issue_letter_integration.sql`):** Prepared for unauthenticated rejection, unauthorized rejection, draft issuance + idempotent retry + immutability, and 2-session concurrent issuance. **NOT YET EXECUTED** (local-only phase).

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **PASS** (0 errors) |
| ESLint | `npx eslint .` | **PASS** (0 errors) |
| Unit & Static Tests | `npx vitest run` | **PASS** (17/17 files, 44/44 tests) |
| Production Build | `npx next build` | **PASS** (41/41 static routes) |

---

## 8. Remaining Risks & Open Decisions

1. **Runtime PostgreSQL tests not yet executed:** Concurrency and live RLS/trigger interaction must be verified after staging deployment using `supabase/tests/rpc_issue_letter_integration.sql`.
2. **Approval workflow alignment (V-01):** Currently enforces draft-only issuance (`status = 'draft'`). Once `letters_approve` policy (V-01) is added and if Sekretaris/Ketua require `approved`-before-`issued`, the eligibility check can be updated in a dedicated migration.
3. **Letter number format:** Uses configurable `organization_settings['letter_number_format']` with placeholder default until Sekretaris confirms the official 2027 format.

---

## 9. Independent Security & Business-Logic Revision Findings

| # | Finding | Resolution Applied | Status |
|---|---|---|---|
| 1 | **NULL validation gap** (`btrim(NULL) = ''` evaluates to `NULL`, not `TRUE`) | Updated check to `v_letter.<field> IS NULL OR pg_catalog.btrim(v_letter.<field>) = ''` for all 4 fields (`subject`, `recipient`, `sender`, `body`). | **FIXED** |
| 2 | **Approval workflow conflict** | **RESOLVED** per explicit business decision: `rpc_issue_letter` now requires `status = 'approved'` (rejecting `draft`, `pending_approval`, `rejected`, `archived`, `void`). Added Migration `0011` (`202612240011_letters_approve_policy.sql`) implementing `letters_approve` policy (`letters.approve` permission) + `trg_letters_protect_approval` trigger (content immutability during approval + atomic `audit_logs` insert). `letters.approve` is already defined in `FINAL_RBAC_MATRIX.md` and Migration `0008` (`letter_approvals_insert`). Self-approval restriction remains an open policy decision. | **RESOLVED** |
| 3 | **Letter direction** (`incoming` letters could consume outgoing sequence) | Added explicit `IF v_letter.direction IS DISTINCT FROM 'outgoing' THEN RAISE EXCEPTION ...`. | **FIXED** |
| 4 | **Unofficial letter number format fallback** | Removed hardcoded `ROBOTIKA-TUS/{year}` fallback; RPC now **fails closed** if `organization_settings['letter_number_format']` is missing or blank, validated **before** sequence allocation. | **FIXED** |
| 5 | **Privilege hardening** | Preserved `SECURITY DEFINER`, `SET search_path = pg_catalog, pg_temp`, schema-qualified references, `auth.uid()`, `letters.issue`, `REVOKE PUBLIC, anon, service_role`, `GRANT EXECUTE authenticated`. | **VERIFIED** |
| 6 | **Atomicity** | All validations (including `letter_number_format` lookup) run **before** `INSERT INTO public.letter_sequences ... ON CONFLICT DO UPDATE`. Any failure in update or `audit_logs` rolls back the sequence increment atomically. | **VERIFIED** |
| 7 | **Test coverage** | Expanded `src/lib/supabase/rpc-issue-letter.test.ts` (9 static tests) and `supabase/tests/rpc_issue_letter_integration.sql` (9 runtime scenarios including NULL, whitespace, direction, workflow status, missing format, idempotent retry, audit rollback, concurrency, unauthorized caller, immutability). | **FIXED** |

---

## 10. Independent Security Remediation Summary & Deployment Verdict

### Remediation Changes Applied
1. **Migration `0010` — Number Format Validation:** Enforces required `{seq}` and `{year}` placeholders in `organization_settings['letter_number_format']` **before** sequence allocation, and validates formatted `issued_number` is non-empty and `<= 120` characters.
2. **Migration `0011` — Full Approval Field Protection:** Protects all non-status columns of `public.letters` (including `signature_status` and `created_at`) during `pending_approval` → `approved`/`rejected`.
3. **Migration `0011` — `letters_update` / `letters_approve` Policy Interaction:** `trg_letters_protect_approval` blocks silent edits while `status = 'pending_approval'`, requires explicit withdrawal (`pending_approval` → `draft`) with `letters.update` and mandatory `audit_logs` (`letters.withdrawn`), and blocks direct edits to `approved` letters.
4. **Migration `0011` — Approval Records Integrity:** `trg_letter_approvals_enforce_authority` locks the parent letter (`FOR UPDATE`) and rejects duplicate/contradictory decisions per approval cycle; `trg_letter_approvals_sync_status` atomically syncs `letters.status = NEW.decision` on `letter_approvals` INSERT.
5. **Executable PostgreSQL Integration Tests:** Converted `supabase/tests/rpc_issue_letter_integration.sql` into executable `BEGIN; DO $$ ... $$; ROLLBACK;` PostgreSQL assertions listing Migrations `0001`–`0011` (plus 2-session concurrency instructions).

### Tests Not Yet Executed Against Live PostgreSQL
- `supabase/tests/rpc_issue_letter_integration.sql` (including 2-session concurrency) has **NOT** been executed against a live PostgreSQL instance (local-only phase; no remote DB execution permitted).

### Deployment Readiness Verdict
**Verdict:** **`BLOCKED FOR STAGING DEPLOYMENT (PENDING RUNTIME INTEGRATION & CONCURRENCY VERIFICATION)`**

1. **Static Verification:** PASS (Migrations `0010` & `0011` verified for single-source-of-truth `letter_approvals` INSERT with `decision_xid xid8`, whole-row `to_jsonb` field protection, unspoofable `approved -> issued` provenance via `letter_sequences.last_issued_xid = pg_current_xact_id()`, zero custom GUCs, `letter_approvals` immutability trigger, withdrawal audit, and fail-closed `{seq}`/`{year}` number format).
2. **Unit Tests:** PASS (17/17 files, 48/48 Vitest tests).
3. **PostgreSQL Integration Test:** **NOT EXECUTED** (local-only constraint; `supabase/tests/rpc_issue_letter_integration.sql` ready for disposable PostgreSQL 15+ execution).
4. **Concurrency Test:** **NOT EXECUTED** (requires 2 parallel PostgreSQL sessions).
5. **Deployment Readiness:** **BLOCKED** until full SQL review and runtime PostgreSQL integration + concurrency tests pass.
