# Phase 4B.4.1.1 — Independent RLS/RBAC Migration Security Review

**Date:** 2026-12-24  
**Project:** `robotika-tus-platform` (`/home/ros2class/robotika-tus-platform`)  
**Audited File:** `supabase/migrations/202612240008_rls_rbac_security.sql`  
**Mode:** Strictly read-only independent audit (0 existing files edited, 0 SQL executed)

---

## 1. Deployment Readiness Verdict

**Verdict:** **`HOLD — FIX 2 HIGH FINDINGS BEFORE REMOTE PUSH`**

The 3 `SECURITY DEFINER` helpers, column-level `profiles` UPDATE restriction, `user_roles` anti-escalation, `audit_logs` read-only protection, and 40-table policy coverage are structurally solid. However, **2 HIGH** business-rule bypasses (`letters_update` and `fin_tx_insert`/`fin_tx_update`) and **3 MEDIUM** division/visibility scoping gaps should be patched in Migration 08 before pushing to `robotika-tus-staging`.

---

## 2. Findings Summary (0 CRITICAL · 2 HIGH · 3 MEDIUM · 1 LOW)

| ID | Severity | SQL Reference | Concrete Attack / Failure Scenario | Required Correction |
|---|---|---|---|---|
| R-01 | **HIGH** | `202612240008` L354–356 (`letters_update`) | User with `letters.update` can modify `body`, `subject`, or `issued_number` of an already-`issued` letter, or forge `issued_number` without calling `rpc_issue_letter`. | Split/tighten `letters_update` so `draft`/`pending_approval` rows require `issued_number IS NULL`, and add a trigger blocking content/`issued_number` changes once `OLD.status = 'issued'` (allowing only `status` → `archived`/`void`). |
| R-02 | **HIGH** | `202612240008` L380–384 (`fin_tx_insert`, `fin_tx_update`) | User with `finance.create` or `finance.update` can insert or update a transaction directly to `status = 'approved'` without holding `finance.approve`, inflating/deflating the IDR balance. | Require `status = 'pending' AND approved_by IS NULL` on `fin_tx_insert` (unless `finance.approve`), and require `finance.approve` in `fin_tx_update` `WITH CHECK` whenever `status IN ('approved', 'rejected')`. |
| R-03 | **MEDIUM** | `202612240008` L423–425 (`rec_applicants_update`) | `koordinator_divisi` with `recruitment.update` can edit applicants in another division or directly set `transferred_member_id` outside `rpc_transfer_applicant`. | Scope `rec_applicants_update` to `preferred_division_id = public.auth_division_id() OR public.auth_has_permission('settings.update')` and enforce `transferred_member_id IS NULL` on direct `UPDATE`. |
| R-04 | **MEDIUM** | `202612240008` L194, L273–277 (`members_update`, `attendance_insert`/`update`) | `koordinator_divisi` is not restricted to their own division when updating `members` or recording `attendance_records`, contradicting `FINAL_RBAC_MATRIX.md` (`RW (div)`). | Add division-scope checks (or `settings.update` / org-wide admin permission override) on `members_update` and `attendance_insert`/`update`. |
| R-05 | **MEDIUM** | `202612240008` L321–326 (`documents_select`) | `OR public.auth_has_permission('documents.read')` grants access to `visibility = 'restricted'` and other-division `visibility = 'division'` documents for any role holding `documents.read` (including `anggota`). | Gate `visibility = 'restricted'` behind a dedicated permission (e.g. `documents.read_restricted` or `settings.read`) rather than general `documents.read`. |
| R-06 | **LOW** | `src/lib/supabase/rls-migration.test.ts` | The 31 Vitest tests include 3 static SQL text/regex assertions; they do **not** execute PostgreSQL RLS under real JWT claims. | Add live PostgreSQL RLS integration tests (`SET LOCAL role authenticated; SET LOCAL request.jwt.claims = ...`) against staging/local Postgres after deployment. |

---

## 3. Verification of Passing Areas

- **40 / 40 Table Policy Matrix:** Every physical table has explicit policies; zero `USING (true)` on internal tables; zero `anon` base-table grants.
- **`SECURITY DEFINER` Helpers (`auth_member_id`, `auth_division_id`, `auth_has_permission`):** Fixed `SET search_path = pg_catalog, public`, fully qualified `public.*` references, `REVOKE ALL FROM PUBLIC`, `GRANT EXECUTE TO authenticated`, inactive profile (`is_active = false`) and unauthenticated (`auth.uid() IS NULL`) safe, non-recursive, and historical-period roles automatically excluded via `op.is_current = true`.
- **Privilege & Column Restrictions:** `profiles` `UPDATE` is restricted to `(full_name, phone, study_program, avatar_path)`; `user_roles` mutations restricted to `settings.update`; `audit_logs` is `SELECT`-only for `audit.read`.
- **Public Views Compatibility:** Revoking base-table grants from `anon` is fully compatible with the 7 `public_*` views planned for Phase 4B.4.2 (`security_invoker = false`, owned by `postgres`, `WITH (security_barrier = true)`, `GRANT SELECT TO anon, authenticated`).

*(Stopped here as instructed — 0 existing files modified.)*
