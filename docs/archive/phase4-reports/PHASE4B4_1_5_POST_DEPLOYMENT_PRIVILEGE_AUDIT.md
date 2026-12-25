# Phase 4B.4.1.5 — Post-Deployment Privilege Verification Audit

**Date:** 2026-12-24  
**Target:** `robotika-tus-staging` (`rohiseexfybcweltctks`)  
**Mode:** Strictly read-only SQL catalog audit (`npx supabase@latest db query --remote --read-only`)

---

## 1. Exact Read-Only Catalog Results

| Metric | Observed Result on Staging | Status |
|---|---|---|
| `profiles_auth_effective_update_cols` (`has_column_privilege`) | **`avatar_path,full_name,phone,study_program`** | **PASS** (anomaly resolved) |
| `profiles_anon_effective_select_cols` | `null` (0 columns) | **PASS** |
| `anon_effective_table_access_count` (all 40 `public` tables) | **`0`** | **PASS** |
| `public_views_count` | **`0`** (scheduled for Phase 4B.4.2) | **Expected** |
| Helper & Trigger Functions (`owner`, `secdef`, `search_path`) | All 4 owned by `postgres`, `search_path=pg_catalog, public`, 3 helpers `SECURITY DEFINER`, trigger `SECURITY INVOKER` | **PASS** |
| `anon` `EXECUTE` on `auth_member_id`, `auth_division_id`, `auth_has_permission`, `protect_issued_letter_fields` | **`anon_exec: true`** (inherited via Supabase `pg_default_acl` on `public` functions) | **FINDING (LOW)** |

---

## 2. Anomaly Resolution & Security Findings

1. **Resolved — `profiles_auth_update_cols = null`:**
   - The earlier `null` result came from `information_schema.column_privileges` filtering by `current_user` (`cli_login_postgres`) rather than `postgres`.
   - Authoritative `has_column_privilege('authenticated', 'public.profiles', col, 'UPDATE')` confirms `authenticated` can `UPDATE` **only** `avatar_path`, `full_name`, `phone`, and `study_program` (cannot modify `email`, `nim`, or `is_active`).
2. **Finding (LOW) — Supabase Default Function Privileges Granted `EXECUTE` to `anon`:**
   - Supabase's default `ALTER DEFAULT PRIVILEGES ... GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role` automatically grants `EXECUTE` directly to `anon` on newly created functions in `public`.
   - Therefore, `REVOKE ALL ON FUNCTION ... FROM PUBLIC` alone does **not** remove the explicit `anon` grant.
   - **Security Impact:** **Low / No Data Leak** — all 3 helpers safely return `NULL`/`false` when `auth.uid() IS NULL`, and `protect_issued_letter_fields()` returns `trigger` (cannot be called via SQL/PostgREST).
   - **Required Cleanup (Phase 4B.4.2):** Explicitly execute `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon;` on all internal helpers & trigger functions, and `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated;` on `service_role`-only public-form RPCs.

---

## 3. Deployment Security Verdict

**Verdict:** **`PASS (WITH LOW PRIVILEGE HYGIENE FOLLOW-UP IN PHASE 4B.4.2)`**

- Zero `anon` table or column access across all 40 tables.
- Column-level `profiles` UPDATE restriction verified live on staging.
- All 3 `SECURITY DEFINER` helpers verified with `owner = postgres` and `search_path = pg_catalog, public`.

*(Stopped here as instructed — 0 mutations, 0 file edits, 0 Git operations.)*
