-- ============================================================================
-- Migration 0009: PostgreSQL Function Privilege Cleanup & Hardening
-- Phase 4B.4.3 — Local Implementation Only
--
-- Purpose:
--   Remediate Supabase's default `pg_default_acl` function grants in schema
--   `public` (which automatically grant EXECUTE to `anon`, `authenticated`,
--   and `service_role` on newly created functions).
--
-- Scope:
--   - Applies ONLY to the 6 project-owned functions in schema `public`.
--   - Does NOT modify function bodies, owners, search_path, table schemas,
--     RLS policies, or migrations 0001–0008.
--   - Does NOT modify Supabase-managed event trigger `ensure_rls` or its
--     function `public.rls_auto_enable()` (audited as KEEP AS IS in 4B.3.3).
--   - Idempotent: safe to re-run without side effects.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Trigger Functions (3 functions)
--    Trigger functions return `trigger` and are invoked internally by
--    PostgreSQL during DML operations; callers (including `service_role`) do
--    NOT require EXECUTE privilege on trigger functions. Revoking PUBLIC,
--    anon, authenticated, and service_role prevents unnecessary exposure in
--    PostgREST / RPC catalogs.
-- ----------------------------------------------------------------------------

-- 1a. public.set_updated_at() (Migration 0001, SECURITY INVOKER)
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated, service_role;

-- 1b. public.prevent_approved_tx_mutation() (Migration 0005, SECURITY INVOKER)
REVOKE ALL ON FUNCTION public.prevent_approved_tx_mutation() FROM PUBLIC, anon, authenticated, service_role;

-- 1c. public.protect_issued_letter_fields() (Migration 0008, SECURITY INVOKER)
REVOKE ALL ON FUNCTION public.protect_issued_letter_fields() FROM PUBLIC, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. RLS Authorization Helper Functions (3 functions)
--    These SECURITY DEFINER helpers (owned by `postgres`, fixed
--    `search_path = pg_catalog, public`) are evaluated inside RLS policies
--    for `authenticated` users. Revoke PUBLIC and anon; preserve EXECUTE
--    strictly for `authenticated` and `service_role` (plus `postgres` owner).
-- ----------------------------------------------------------------------------

-- 2a. public.auth_member_id() (Migration 0008, STABLE SECURITY DEFINER)
REVOKE ALL ON FUNCTION public.auth_member_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_member_id() TO authenticated, service_role;

-- 2b. public.auth_division_id() (Migration 0008, STABLE SECURITY DEFINER)
REVOKE ALL ON FUNCTION public.auth_division_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_division_id() TO authenticated, service_role;

-- 2c. public.auth_has_permission(text) (Migration 0008, STABLE SECURITY DEFINER)
REVOKE ALL ON FUNCTION public.auth_has_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_has_permission(text) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. Notes on Future & Supabase-Managed Functions
--    - `public.rls_auto_enable()` is Supabase-managed (`ensure_rls` event
--      trigger) and is intentionally NOT modified here.
--    - Future transactional RPCs (e.g., `rpc_public_register_applicant`,
--      `rpc_public_submit_contact`, `rpc_issue_letter`, `rpc_borrow_item`,
--      `rpc_return_item`, `rpc_transfer_applicant`, `rpc_activate_period`)
--      are not yet deployed; when created in Phase 4B.4.4+, each must
--      explicitly revoke `PUBLIC, anon` (and `authenticated` for
--      `service_role`-only RPCs) in its own migration.
-- ----------------------------------------------------------------------------
