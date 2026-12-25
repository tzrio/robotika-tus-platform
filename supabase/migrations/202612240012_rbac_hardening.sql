-- ============================================================================
-- Migration 0012: RBAC Hardening — Helper Functions, user_roles Lockdown,
--                 Role Management RPCs & Last super_admin Protection
-- Phase 4B.4.5 — Local Implementation Only
--
-- Scope:
--   1. Harden `auth_member_id()`, `auth_division_id()`, and
--      `auth_has_permission(text)` with active auth.users, active profile,
--      active membership/period enforcement, explicit `applicant` allowlist,
--      and removal of `user_roles.division_id` fallback.
--   2. Revoke direct `INSERT`, `UPDATE`, `DELETE` on `public.user_roles` from
--      `authenticated` and drop legacy `settings.update` DML policies.
--   3. Provide `rpc_grant_user_role(...)` and `rpc_revoke_user_role(...)`
--      (super_admin-only, no self-change, historical revoke via `revoked_at`,
--      atomic `audit_logs`).
--   4. Enforce race-safe last-`super_admin` protection using a consistent
--      transaction-level advisory lock across `user_roles` and `profiles`
--      (without exempting `service_role`).
--   5. Does NOT modify migrations 0001–0011 or seed new roles/permissions.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Internal Helper: Active Auth User Check (not banned, not soft-deleted)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_auth_user(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM auth.users u
     WHERE u.id = p_user_id
       AND u.deleted_at IS NULL
       AND (u.banned_until IS NULL OR u.banned_until <= pg_catalog.now())
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_auth_user(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Internal Helper: Count Other Active super_admin Accounts
--    Declared VOLATILE (not STABLE) so PostgreSQL acquires a fresh MVCC
--    snapshot AFTER `pg_advisory_xact_lock()` returns under READ COMMITTED.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.count_other_active_super_admins(p_exclude_user_id uuid)
RETURNS bigint
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT pg_catalog.count(DISTINCT ur.user_id)
    FROM public.user_roles ur
    JOIN public.roles r      ON r.id  = ur.role_id
    JOIN public.profiles pr  ON pr.id = ur.user_id
    JOIN auth.users u        ON u.id  = ur.user_id
   WHERE r.key = 'super_admin'
     AND ur.revoked_at IS NULL
     AND ur.period_id IS NULL
     AND ur.division_id IS NULL
     AND pr.is_active = true
     AND u.deleted_at IS NULL
     AND (u.banned_until IS NULL OR u.banned_until <= pg_catalog.now())
     AND ur.user_id IS DISTINCT FROM p_exclude_user_id;
$$;

REVOKE ALL ON FUNCTION public.count_other_active_super_admins(uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. Hardened RLS Helper Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.auth_member_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT m.id
    FROM public.members m
    JOIN public.profiles p ON p.id = m.profile_id
   WHERE m.profile_id = auth.uid()
     AND p.is_active = true
     AND m.status = 'active'
     AND public.is_active_auth_user(m.profile_id)
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.auth_member_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_member_id() TO authenticated, service_role;

-- Removed legacy `user_roles.division_id` fallback and ORDER BY/LIMIT guessing.
-- Fail-closed: returns division_id ONLY when >= 1 active member_period exists
-- in the active current period, ALL matching rows have non-NULL division_id,
-- and there is exactly 1 distinct division_id; otherwise NULL.
CREATE OR REPLACE FUNCTION public.auth_division_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT CASE
           WHEN pg_catalog.count(*) > 0
            AND pg_catalog.bool_and(mp.division_id IS NOT NULL)
            AND pg_catalog.count(DISTINCT mp.division_id) = 1
           THEN (pg_catalog.array_agg(DISTINCT mp.division_id))[1]
           ELSE NULL
         END
    FROM public.member_periods mp
    JOIN public.members m              ON m.id  = mp.member_id
    JOIN public.profiles p             ON p.id  = m.profile_id
    JOIN public.organization_periods op ON op.id = mp.period_id
   WHERE m.profile_id = auth.uid()
     AND p.is_active = true
     AND m.status = 'active'
     AND mp.status = 'active'
     AND op.is_current = true
     AND op.status = 'active'
     AND public.is_active_auth_user(m.profile_id);
$$;

REVOKE ALL ON FUNCTION public.auth_division_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_division_id() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.auth_has_permission(p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL OR p_key IS NULL THEN false
    WHEN NOT public.is_active_auth_user(auth.uid()) THEN false
    ELSE (
      -- 1. Active super_admin (global, no members record required)
      EXISTS (
        SELECT 1
          FROM public.user_roles ur
          JOIN public.profiles pr ON pr.id = ur.user_id
          JOIN public.roles r     ON r.id  = ur.role_id
         WHERE ur.user_id = auth.uid()
           AND pr.is_active = true
           AND ur.revoked_at IS NULL
           AND ur.period_id IS NULL
           AND ur.division_id IS NULL
           AND r.key = 'super_admin'
      )
      -- 2. Active global applicant (explicit hardcoded allowlist; ignores role_permissions)
      OR (
        p_key IN ('dashboard.read', 'divisions.read', 'events.read', 'recruitment.apply')
        AND EXISTS (
          SELECT 1
            FROM public.user_roles ur
            JOIN public.profiles pr ON pr.id = ur.user_id
            JOIN public.roles r     ON r.id  = ur.role_id
           WHERE ur.user_id = auth.uid()
             AND pr.is_active = true
             AND ur.revoked_at IS NULL
             AND ur.period_id IS NULL
             AND ur.division_id IS NULL
             AND r.key = 'applicant'
        )
      )
      -- 3. All other roles: require active profile, active member, active
      --    member_period (matching period_id and division_id when scoped),
      --    and active current organization_period
      OR EXISTS (
        SELECT 1
          FROM public.user_roles ur
          JOIN public.profiles pr            ON pr.id = ur.user_id
          JOIN public.roles r                ON r.id  = ur.role_id
          JOIN public.role_permissions rp    ON rp.role_id = r.id
          JOIN public.permissions perm       ON perm.id = rp.permission_id
          JOIN public.members m              ON m.profile_id = ur.user_id
          JOIN public.member_periods mp      ON mp.member_id = m.id
          JOIN public.organization_periods op ON op.id = mp.period_id
         WHERE ur.user_id = auth.uid()
           AND pr.is_active = true
           AND ur.revoked_at IS NULL
           AND r.key NOT IN ('super_admin', 'applicant')
           AND perm.key = p_key
           AND m.status = 'active'
           AND mp.status = 'active'
           AND op.is_current = true
           AND op.status = 'active'
           AND ur.period_id = op.id
           AND (ur.division_id IS NULL OR ur.division_id = mp.division_id)
      )
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.auth_has_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_has_permission(text) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4. Lock Down Direct DML on public.user_roles for authenticated
-- ----------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM authenticated;

DROP POLICY IF EXISTS user_roles_insert ON public.user_roles;
DROP POLICY IF EXISTS user_roles_update ON public.user_roles;
DROP POLICY IF EXISTS user_roles_delete ON public.user_roles;

-- ----------------------------------------------------------------------------
-- 5. Deadlock-Free Lock Ordering & Last super_admin Protection Triggers
--    Statement-level BEFORE triggers acquire `robotika.last_super_admin_guard`
--    BEFORE PostgreSQL acquires any row locks on `user_roles` or `profiles`,
--    guaranteeing identical lock order (advisory_lock -> row_lock) across all
--    RPCs and direct `service_role` DML.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.acquire_rbac_advisory_lock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('robotika.last_super_admin_guard', 0)
  );
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.acquire_rbac_advisory_lock()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_user_roles_acquire_rbac_lock ON public.user_roles;
CREATE TRIGGER trg_user_roles_acquire_rbac_lock
  BEFORE UPDATE OR DELETE ON public.user_roles
  FOR EACH STATEMENT EXECUTE FUNCTION public.acquire_rbac_advisory_lock();

DROP TRIGGER IF EXISTS trg_profiles_acquire_rbac_lock ON public.profiles;
CREATE TRIGGER trg_profiles_acquire_rbac_lock
  BEFORE UPDATE OR DELETE ON public.profiles
  FOR EACH STATEMENT EXECUTE FUNCTION public.acquire_rbac_advisory_lock();
CREATE OR REPLACE FUNCTION public.protect_last_super_admin_on_user_roles()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_role_key text;
BEGIN
  SELECT key INTO v_role_key FROM public.roles WHERE id = OLD.role_id;

  IF v_role_key = 'super_admin' AND OLD.revoked_at IS NULL THEN
    IF TG_OP = 'DELETE'
       OR NEW.revoked_at IS NOT NULL
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.role_id IS DISTINCT FROM OLD.role_id
       OR NEW.period_id IS NOT NULL
       OR NEW.division_id IS NOT NULL THEN
      PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('robotika.last_super_admin_guard', 0)
      );

      IF public.count_other_active_super_admins(OLD.user_id) = 0 THEN
        RAISE EXCEPTION 'Cannot revoke, modify, or delete the last active super_admin.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_last_super_admin_on_user_roles()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_user_roles_protect_last_super_admin ON public.user_roles;
CREATE TRIGGER trg_user_roles_protect_last_super_admin
  BEFORE UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.protect_last_super_admin_on_user_roles();

CREATE OR REPLACE FUNCTION public.protect_last_super_admin_on_profiles()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF OLD.is_active = true AND (TG_OP = 'DELETE' OR NEW.is_active = false) THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('robotika.last_super_admin_guard', 0)
    );

    IF EXISTS (
      SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
       WHERE ur.user_id = OLD.id
         AND r.key = 'super_admin'
         AND ur.revoked_at IS NULL
         AND ur.period_id IS NULL
         AND ur.division_id IS NULL
    ) AND public.count_other_active_super_admins(OLD.id) = 0 THEN
      RAISE EXCEPTION 'Cannot deactivate or delete the profile of the last active super_admin.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_last_super_admin_on_profiles()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_profiles_protect_last_super_admin ON public.profiles;
CREATE TRIGGER trg_profiles_protect_last_super_admin
  BEFORE UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_last_super_admin_on_profiles();

-- NOTE on `auth.users` (Known Limitation):
-- 1. `DELETE FROM auth.users` cascades to `DELETE FROM public.profiles`, which
--    IS blocked by `trg_profiles_protect_last_super_admin` for the last active
--    `super_admin`.
-- 2. `UPDATE auth.users` (`banned_until`, `deleted_at`) is NOT protected at the
--    database trigger layer because `auth.users` is owned by Supabase-managed
--    `supabase_auth_admin` (attaching a trigger fails on hosted Supabase and
--    risks interfering with GoTrue migrations). Any future admin ban/soft-delete
--    workflow MUST enforce a server-side last-super_admin check before mutating
--    `auth.users`.

-- ----------------------------------------------------------------------------
-- 6. Role Management RPCs (super_admin-only, No Self-Change, Atomic Audit)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_grant_user_role(
  p_target_user_id uuid,
  p_role_key       text,
  p_period_id      uuid DEFAULT NULL,
  p_division_id    uuid DEFAULT NULL
)
RETURNS public.user_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id  uuid;
  v_role_id   uuid;
  v_inserted  public.user_roles%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  -- Acquire advisory lock FIRST for ALL role mutations (serializes against
  -- concurrent super_admin revokes & guarantees deadlock-free lock ordering)
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('robotika.last_super_admin_guard', 0)
  );

  -- Validate actor AFTER acquiring advisory lock (eliminates stale-auth race)
  IF NOT public.is_active_auth_user(v_actor_id)
     OR NOT EXISTS (
       SELECT 1
         FROM public.user_roles ur
         JOIN public.profiles pr ON pr.id = ur.user_id
         JOIN public.roles r     ON r.id  = ur.role_id
        WHERE ur.user_id = v_actor_id
          AND pr.is_active = true
          AND ur.revoked_at IS NULL
          AND ur.period_id IS NULL
          AND ur.division_id IS NULL
          AND r.key = 'super_admin'
     ) THEN
    RAISE EXCEPTION 'Only an active super_admin may grant roles.' USING ERRCODE = '42501';
  END IF;

  IF p_target_user_id IS NULL OR p_role_key IS NULL OR pg_catalog.btrim(p_role_key) = '' THEN
    RAISE EXCEPTION 'Target user and role key are required.' USING ERRCODE = '22023';
  END IF;

  IF p_target_user_id = v_actor_id THEN
    RAISE EXCEPTION 'Actors cannot modify their own roles.' USING ERRCODE = '42501';
  END IF;

  -- Verify target has active Auth account and active profile
  IF NOT public.is_active_auth_user(p_target_user_id)
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_target_user_id AND is_active = true) THEN
    RAISE EXCEPTION 'Target user must have an active Auth account and active profile.' USING ERRCODE = '22023';
  END IF;

  -- Resolve role_id
  SELECT id INTO v_role_id FROM public.roles WHERE key = p_role_key;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown role key.' USING ERRCODE = '22023';
  END IF;

  -- Enforce role-specific scope rules
  IF p_role_key = 'super_admin' THEN
    IF p_period_id IS NOT NULL OR p_division_id IS NOT NULL THEN
      RAISE EXCEPTION 'super_admin must be global (period_id and division_id must be NULL).' USING ERRCODE = '22023';
    END IF;
  ELSIF p_role_key = 'applicant' THEN
    IF p_period_id IS NOT NULL OR p_division_id IS NOT NULL THEN
      RAISE EXCEPTION 'applicant role must have NULL period_id and division_id.' USING ERRCODE = '22023';
    END IF;
  ELSE
    -- Member roles require valid active membership in active current period
    IF p_period_id IS NULL THEN
      RAISE EXCEPTION 'Member roles require an active period_id.' USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (
      SELECT 1
        FROM public.members m
        JOIN public.member_periods mp      ON mp.member_id = m.id
        JOIN public.organization_periods op ON op.id = mp.period_id
       WHERE m.profile_id = p_target_user_id
         AND m.status = 'active'
         AND mp.status = 'active'
         AND mp.period_id = p_period_id
         AND op.is_current = true
         AND op.status = 'active'
         AND (p_division_id IS NULL OR mp.division_id = p_division_id)
    ) THEN
      RAISE EXCEPTION 'Target user does not have an active matching member_period in the current active period.'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Prevent duplicate active assignment
  IF EXISTS (
    SELECT 1
      FROM public.user_roles
     WHERE user_id = p_target_user_id
       AND role_id = v_role_id
       AND revoked_at IS NULL
       AND period_id IS NOT DISTINCT FROM p_period_id
  ) THEN
    RAISE EXCEPTION 'Active role assignment already exists for this user and scope.' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.user_roles (
    user_id, role_id, period_id, division_id, granted_by, granted_at
  )
  VALUES (
    p_target_user_id, v_role_id, p_period_id, p_division_id, v_actor_id, pg_catalog.now()
  )
  RETURNING * INTO v_inserted;

  INSERT INTO public.audit_logs (
    actor_id, action, entity_type, entity_id, before_data, after_data
  )
  VALUES (
    v_actor_id,
    'user_roles.granted',
    'user_roles',
    v_inserted.id,
    NULL,
    pg_catalog.jsonb_build_object(
      'user_id', v_inserted.user_id,
      'role_key', p_role_key,
      'period_id', v_inserted.period_id,
      'division_id', v_inserted.division_id
    )
  );

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_grant_user_role(uuid, text, uuid, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_grant_user_role(uuid, text, uuid, uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.rpc_revoke_user_role(p_user_role_id uuid)
RETURNS public.user_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_ur       public.user_roles%ROWTYPE;
  v_updated  public.user_roles%ROWTYPE;
  v_role_key text;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF p_user_role_id IS NULL THEN
    RAISE EXCEPTION 'user_role_id is required.' USING ERRCODE = '22023';
  END IF;

  -- Acquire advisory lock FIRST for ALL role revocations (before actor check
  -- and before FOR UPDATE row lock; eliminates stale-auth race & deadlocks)
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('robotika.last_super_admin_guard', 0)
  );

  -- Validate actor AFTER acquiring advisory lock
  IF NOT public.is_active_auth_user(v_actor_id)
     OR NOT EXISTS (
       SELECT 1
         FROM public.user_roles ur
         JOIN public.profiles pr ON pr.id = ur.user_id
         JOIN public.roles r     ON r.id  = ur.role_id
        WHERE ur.user_id = v_actor_id
          AND pr.is_active = true
          AND ur.revoked_at IS NULL
          AND ur.period_id IS NULL
          AND ur.division_id IS NULL
          AND r.key = 'super_admin'
     ) THEN
    RAISE EXCEPTION 'Only an active super_admin may revoke roles.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ur FROM public.user_roles WHERE id = p_user_role_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Role assignment not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_ur.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'Role assignment is already revoked.' USING ERRCODE = '22023';
  END IF;

  IF v_ur.user_id = v_actor_id THEN
    RAISE EXCEPTION 'Actors cannot revoke their own roles.' USING ERRCODE = '42501';
  END IF;

  SELECT key INTO v_role_key FROM public.roles WHERE id = v_ur.role_id;

  IF v_role_key = 'super_admin' AND public.count_other_active_super_admins(v_ur.user_id) = 0 THEN
    RAISE EXCEPTION 'Cannot revoke the last active super_admin.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.user_roles
     SET revoked_at = pg_catalog.now()
   WHERE id = v_ur.id
   RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (
    actor_id, action, entity_type, entity_id, before_data, after_data
  )
  VALUES (
    v_actor_id,
    'user_roles.revoked',
    'user_roles',
    v_updated.id,
    pg_catalog.jsonb_build_object(
      'user_id', v_ur.user_id,
      'role_key', v_role_key,
      'revoked_at', v_ur.revoked_at
    ),
    pg_catalog.jsonb_build_object(
      'user_id', v_updated.user_id,
      'role_key', v_role_key,
      'revoked_at', v_updated.revoked_at
    )
  );

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_revoke_user_role(uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_revoke_user_role(uuid)
  TO authenticated;
