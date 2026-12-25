# Phase 4B.4.3 — PostgreSQL Function Privilege Cleanup Report

**Date:** 2026-12-24  
**Project:** `robotika-tus-platform`  
**Mode:** LOCAL IMPLEMENTATION ONLY (no remote SQL executed, no `db push`, no Git commit/push)

---

## 1. Complete `public` Schema Function Inventory

| # | Function Signature | Source | Owner | Security Mode | `search_path` | Classification | Intended Callers |
|---|---|---|---|---|---|---|---|
| 1 | `public.set_updated_at()` | Migration `0001` | `postgres` | `SECURITY INVOKER` | `pg_catalog, public` | Trigger function (`RETURNS trigger`) | PostgreSQL trigger engine only |
| 2 | `public.prevent_approved_tx_mutation()` | Migration `0005` | `postgres` | `SECURITY INVOKER` | `pg_catalog, public` | Trigger function (`RETURNS trigger`) | PostgreSQL trigger engine only |
| 3 | `public.protect_issued_letter_fields()` | Migration `0008` | `postgres` | `SECURITY INVOKER` | `pg_catalog, public` | Trigger function (`RETURNS trigger`) | PostgreSQL trigger engine only |
| 4 | `public.auth_member_id()` | Migration `0008` | `postgres` | `STABLE SECURITY DEFINER` | `pg_catalog, public` | RLS authorization helper (`RETURNS uuid`) | RLS policies (`authenticated`), `service_role`, `postgres` |
| 5 | `public.auth_division_id()` | Migration `0008` | `postgres` | `STABLE SECURITY DEFINER` | `pg_catalog, public` | RLS authorization helper (`RETURNS uuid`) | RLS policies (`authenticated`), `service_role`, `postgres` |
| 6 | `public.auth_has_permission(text)` | Migration `0008` | `postgres` | `STABLE SECURITY DEFINER` | `pg_catalog, public` | RLS authorization helper (`RETURNS boolean`) | RLS policies (`authenticated`), `service_role`, `postgres` |
| 7 | `public.rls_auto_enable()` | Supabase-managed (`ensure_rls` event trigger) | Supabase-managed | `SECURITY DEFINER` | Fixed (Supabase-managed) | Event trigger (`RETURNS event_trigger`) | PostgreSQL DDL event trigger engine (**untouched — KEEP AS IS**) |

*Note: Transactional RPCs (`rpc_public_register_applicant`, `rpc_public_submit_contact`, `rpc_issue_letter`, `rpc_borrow_item`, `rpc_return_item`, `rpc_transfer_applicant`, `rpc_activate_period`) are not yet created in the database. They are scheduled for a subsequent migration and will explicitly revoke `PUBLIC, anon` (and `authenticated` for `service_role`-only RPCs).*

---

## 2. Before / After Privilege Matrix

| Function Signature | Before (`PUBLIC` / `anon` / `authenticated` / `service_role`) | After Migration `0009` (`PUBLIC` / `anon` / `authenticated` / `service_role`) |
|---|---|---|
| `public.set_updated_at()` | `NO` / `YES`* / `YES`* / `YES`* | `NO` / **`NO`** / **`NO`** / **`NO`** |
| `public.prevent_approved_tx_mutation()` | `NO` / `YES`* / `YES`* / `YES`* | `NO` / **`NO`** / **`NO`** / **`NO`** |
| `public.protect_issued_letter_fields()` | `NO` / `YES`* / `YES`* / `YES`* | `NO` / **`NO`** / **`NO`** / **`NO`** |
| `public.auth_member_id()` | `NO` / `YES`* / `YES` / `YES` | `NO` / **`NO`** / `YES` / `YES` |
| `public.auth_division_id()` | `NO` / `YES`* / `YES` / `YES` | `NO` / **`NO`** / `YES` / `YES` |
| `public.auth_has_permission(text)` | `NO` / `YES`* / `YES` / `YES` | `NO` / **`NO`** / `YES` / `YES` |
| `public.rls_auto_enable()` | Supabase-managed (unchanged) | Supabase-managed (**unchanged**) |

*\*`YES` before Migration `0009` was caused by Supabase's `pg_default_acl` (`ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role`), which grants explicit `EXECUTE` directly to `anon` and `authenticated` on every newly created function in `public`, bypassing `REVOKE ALL ... FROM PUBLIC`.*

---

## 3. Exact Grants & Revocations Implemented

File created: `supabase/migrations/202612240009_function_privilege_cleanup.sql`

```sql
-- Trigger functions (not callable as RPCs; PostgreSQL fires triggers without caller EXECUTE)
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.prevent_approved_tx_mutation() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.protect_issued_letter_fields() FROM PUBLIC, anon, authenticated, service_role;

-- RLS authorization helpers (required by RLS policies for authenticated & service_role; blocked for anon)
REVOKE ALL ON FUNCTION public.auth_member_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_member_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.auth_division_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_division_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.auth_has_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_has_permission(text) TO authenticated, service_role;
```

### Revision Note (Phase 4B.4.3.1)
- Updated all three trigger function `REVOKE` statements to also revoke `service_role` (since Supabase's `pg_default_acl` grants `EXECUTE` to `service_role` by default, and PostgreSQL fires triggers without requiring caller `EXECUTE`).
- Explicitly preserved `authenticated, service_role` `EXECUTE` grants on all three RLS helper functions.

- **Idempotency:** All `REVOKE` and `GRANT` statements are idempotent.
- **No collateral changes:** Zero modifications to migrations `0001`–`0008`, function bodies, owners, `search_path`, table schemas, RLS policies, or `public.rls_auto_enable()`.

---

## 4. Supabase Default Privilege Considerations

- Supabase's default `pg_default_acl` in `public` grants `EXECUTE` to `anon`, `authenticated`, and `service_role` on any newly created function.
- Rather than altering global Supabase default privileges (which could interfere with Supabase-managed extensions or tooling), every project migration that defines a `public` function MUST explicitly issue `REVOKE ALL ON FUNCTION <sig> FROM PUBLIC, anon[, authenticated];` followed by minimal `GRANT EXECUTE` statements.
- This pattern is enforced by static unit tests and will be applied to all future RPC migrations.

---

## 5. Verification & Test Results

Static test suite added: `src/lib/supabase/function-privileges.test.ts` (4 tests covering trigger revocations, RLS helper grants/revocations, absence of `anon`/`PUBLIC`/broad `GRANT ALL`, and non-modification of `rls_auto_enable()` / destructive DDL).

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **PASS** (0 errors) |
| ESLint | `npx eslint .` | **PASS** (0 errors) |
| Unit & Static Tests | `npx vitest run` | **PASS** (16/16 files, 36/36 tests) |
| Production Build | `npx next build` | **PASS** (41/41 static routes) |

---

## 6. Remaining Risks & Limitations

1. **Not yet deployed to staging:** Migration `0009` is local-only until explicitly approved for `npx supabase@latest db push --remote`.
2. **Future RPCs:** Any new function created in `public` in Phase 4B.4.4+ will again inherit Supabase's `pg_default_acl` unless explicitly revoked in the same migration.
3. **Runtime verification pending deployment:** Post-deployment `has_function_privilege` catalog checks on `robotika-tus-staging` should be run after Migration `0009` is pushed.

---

## 7. Deployment Readiness Verdict

**Verdict:** **`READY FOR STAGING DEPLOYMENT (PENDING EXPLICIT APPROVAL)`**

- Clean, minimal, idempotent privilege-only migration.
- All 6 project-owned functions hardened; Supabase-managed `rls_auto_enable()` untouched.
- All local quality gates (`tsc`, `eslint`, `vitest`, `next build`) pass with zero regressions.
