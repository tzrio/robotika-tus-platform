-- ============================================================================
-- Migration 0015: RBAC Officer-Member Pairing (Option B) & Recruitment Schedule
-- Phase 4C — Wave 1 Finalization (Local Implementation Only)
--
-- Scope:
--   A. Enforce Option B: Officer roles (ketua, wakil_ketua, sekretaris,
--      bendahara, koordinator_divisi, pengurus) REQUIRE an active `anggota`
--      role for the same user in the same `period_id`.
--      - Cannot grant officer role without active `anggota` in same period.
--      - Cannot revoke/delete `anggota` while an active officer role exists
--        in the same period.
--      - Enforced in `rpc_grant_user_role`, `rpc_revoke_user_role`, and
--        defense-in-depth trigger `trg_user_roles_enforce_officer_pairing`.
--   B. Add `opens_at timestamptz` and `closes_at timestamptz` to
--      `public.recruitment_batches` (nullable for existing rows; no fabricated
--      dates), enforce `opens_at < closes_at`, expose in
--      `public.public_recruitment_batches`, and enforce server-clock window
--      `opens_at <= now() AND now() < closes_at` in `rpc_public_register_applicant`.
--   C. Does NOT modify migrations 0001–0014.
-- ============================================================================

-- Ensure INSERT on user_roles also acquires the statement-level advisory lock
-- BEFORE row locks (matching UPDATE/DELETE from Migration 0012; prevents
-- concurrent pairing races and AB/BA deadlocks on direct service_role DML).
DROP TRIGGER IF EXISTS trg_user_roles_acquire_rbac_lock_insert ON public.user_roles;
CREATE TRIGGER trg_user_roles_acquire_rbac_lock_insert
  BEFORE INSERT ON public.user_roles
  FOR EACH STATEMENT EXECUTE FUNCTION public.acquire_rbac_advisory_lock();

-- ----------------------------------------------------------------------------
-- A1. Defense-in-Depth Trigger for Officer <-> Anggota Pairing on user_roles
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_officer_member_pairing()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_role_key text;
BEGIN
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.revoked_at IS NULL) THEN
    SELECT key INTO v_role_key FROM public.roles WHERE id = NEW.role_id;
    IF v_role_key IN ('ketua', 'wakil_ketua', 'sekretaris', 'bendahara', 'koordinator_divisi', 'pengurus') THEN
      IF NEW.period_id IS NULL OR NOT EXISTS (
        SELECT 1
          FROM public.user_roles ur
          JOIN public.roles r ON r.id = ur.role_id
         WHERE ur.user_id = NEW.user_id
           AND r.key = 'anggota'
           AND ur.revoked_at IS NULL
           AND ur.period_id = NEW.period_id
      ) THEN
        RAISE EXCEPTION 'Officer roles require an active anggota role in the same management period.'
          USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  IF (TG_OP = 'DELETE' AND OLD.revoked_at IS NULL)
     OR (
       TG_OP = 'UPDATE'
       AND OLD.revoked_at IS NULL
       AND (
         NEW.revoked_at IS NOT NULL
         OR NEW.user_id IS DISTINCT FROM OLD.user_id
         OR NEW.role_id IS DISTINCT FROM OLD.role_id
         OR NEW.period_id IS DISTINCT FROM OLD.period_id
       )
     ) THEN
    SELECT key INTO v_role_key FROM public.roles WHERE id = OLD.role_id;
    IF v_role_key = 'anggota' THEN
      IF EXISTS (
        SELECT 1
          FROM public.user_roles ur
          JOIN public.roles r ON r.id = ur.role_id
         WHERE ur.user_id = OLD.user_id
           AND r.key IN ('ketua', 'wakil_ketua', 'sekretaris', 'bendahara', 'koordinator_divisi', 'pengurus')
           AND ur.revoked_at IS NULL
           AND ur.period_id = OLD.period_id
      ) THEN
        RAISE EXCEPTION 'Cannot revoke, reassign, or delete anggota role while an active officer role exists in the same period.'
          USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_officer_member_pairing()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_user_roles_enforce_officer_pairing ON public.user_roles;
CREATE TRIGGER trg_user_roles_enforce_officer_pairing
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_officer_member_pairing();

-- ----------------------------------------------------------------------------
-- B1. Recruitment Batch Scheduling Columns & Constraint
-- ----------------------------------------------------------------------------
ALTER TABLE public.recruitment_batches
  ADD COLUMN IF NOT EXISTS opens_at timestamptz,
  ADD COLUMN IF NOT EXISTS closes_at timestamptz;

ALTER TABLE public.recruitment_batches
  DROP CONSTRAINT IF EXISTS chk_recruitment_batches_schedule;

ALTER TABLE public.recruitment_batches
  ADD CONSTRAINT chk_recruitment_batches_schedule
  CHECK (
    (opens_at IS NULL AND closes_at IS NULL)
    OR (opens_at IS NOT NULL AND closes_at IS NOT NULL AND opens_at < closes_at)
  );

-- Update public_recruitment_batches view (append new columns at the end for CREATE OR REPLACE VIEW)
CREATE OR REPLACE VIEW public.public_recruitment_batches WITH (security_barrier = true) AS
SELECT id, period_id, name, status, created_at, opens_at, closes_at
  FROM public.recruitment_batches
 WHERE status IN ('announced_not_open', 'open');

GRANT SELECT ON public.public_recruitment_batches TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- B2. Harden rpc_public_register_applicant with Server-Clock Window &
--     Ambiguous Open-Batch Fail-Closed Check
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_public_register_applicant(
  p_batch_id                  uuid,
  p_full_name                 text,
  p_nim                       text,
  p_email                     text,
  p_phone                     text,
  p_study_program             text,
  p_intake_year               integer,
  p_preferred_division_id     uuid,
  p_second_choice_division_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_id         uuid;
  v_open_count integer;
  v_now        timestamptz := pg_catalog.now();
BEGIN
  IF p_batch_id IS NULL OR p_preferred_division_id IS NULL
     OR p_full_name IS NULL OR pg_catalog.btrim(p_full_name) = ''
     OR p_nim IS NULL OR pg_catalog.btrim(p_nim) = ''
     OR p_email IS NULL OR pg_catalog.btrim(p_email) = ''
     OR p_phone IS NULL OR pg_catalog.btrim(p_phone) = ''
     OR p_study_program IS NULL OR pg_catalog.btrim(p_study_program) = ''
     OR p_intake_year IS NULL OR p_intake_year NOT BETWEEN 2015 AND 2100 THEN
    RAISE EXCEPTION 'Invalid applicant registration payload.' USING ERRCODE = '22023';
  END IF;

  IF p_second_choice_division_id IS NOT NULL
     AND p_second_choice_division_id = p_preferred_division_id THEN
    RAISE EXCEPTION 'Second choice division must differ from preferred division.' USING ERRCODE = '22023';
  END IF;

  -- Fail closed if more than one recruitment batch is marked open
  SELECT pg_catalog.count(*) INTO v_open_count
    FROM public.recruitment_batches
   WHERE status = 'open';

  IF v_open_count > 1 THEN
    RAISE EXCEPTION 'Ambiguous recruitment configuration: multiple open batches.' USING ERRCODE = '22023';
  END IF;

  -- Enforce server-clock window with FOR SHARE lock against concurrent batch close
  PERFORM 1
    FROM public.recruitment_batches
   WHERE id = p_batch_id
     AND status = 'open'
     AND opens_at IS NOT NULL
     AND closes_at IS NOT NULL
     AND opens_at <= v_now
     AND v_now < closes_at
     FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recruitment batch is not currently open for registration.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.recruitment_applicants (
    batch_id, profile_id, full_name, nim, email, phone,
    study_program, intake_year, preferred_division_id, second_choice_division_id,
    stage, decision
  )
  VALUES (
    p_batch_id,
    NULL,
    pg_catalog.btrim(p_full_name),
    pg_catalog.btrim(p_nim),
    pg_catalog.lower(pg_catalog.btrim(p_email)),
    pg_catalog.btrim(p_phone),
    pg_catalog.btrim(p_study_program),
    p_intake_year,
    p_preferred_division_id,
    p_second_choice_division_id,
    'registered',
    NULL
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_public_register_applicant(uuid, text, text, text, text, text, integer, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_public_register_applicant(uuid, text, text, text, text, text, integer, uuid, uuid)
  TO service_role;
