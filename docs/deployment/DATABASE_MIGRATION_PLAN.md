# Database Migration Plan — Staging (`rohiseexfybcweltctks`)

## 1. Current State
- **Already Applied on Staging:** `202612240001` through `202612240014` (`40` physical tables, RLS enabled, `7` public views, transactional RPCs).
- **Pending Local Migrations (Verified on Local PostgreSQL):**
  1. `202612240015_rbac_pairing_and_recruitment_schedule.sql` — Option B officer-`anggota` pairing, `opens_at`/`closes_at` recruitment schedule enforcement, `FOR SHARE` batch lock, `BEFORE INSERT` advisory lock.
  2. `202612240016_rms_mutation_audit_triggers.sql` — Atomic `audit_logs` triggers (`public.log_rms_table_mutation()`) on `events`, `attendance_records`, `tasks`, `projects`, `knowledge_articles`.
- **Baseline Seed (Not Yet Applied on Staging):** `supabase/seed.sql` (idempotent, fail-fast drift validation: `9` roles, `63` permissions, `6` letter categories, confirmed mappings only).

## 2. Execution Sequence (Requires Explicit Approval)
1. **Verify Linked Project:**
   ```bash
   npx supabase@latest status
   ```
   Confirm `Project: robotika-tus-staging (rohiseexfybcweltctks)`.
2. **Dry Run (Mandatory):**
   ```bash
   npx supabase@latest db push --dry-run --remote
   ```
   Abort immediately if anything other than `0015` and `0016` is listed.
3. **Apply Migrations:**
   ```bash
   npx supabase@latest db push --remote
   ```
4. **Apply Baseline Seed (Staging SQL Editor or `psql`):**
   Execute `supabase/seed.sql` inside a transaction and confirm zero drift errors.
5. **Post-Migration Verification:**
   - Confirm `40` public tables with `rowsecurity = true`.
   - Confirm `log_rms_table_mutation()` has `EXECUTE` revoked from `PUBLIC`, `anon`, `authenticated`, `service_role`.
   - Confirm `organization_settings` does not contain placeholder `letter_number_format` until officially approved.
