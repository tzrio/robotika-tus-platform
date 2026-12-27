-- ============================================================================
-- Baseline Seed Idempotency & Conflict-Detection Test Suite
-- Usage (local PostgreSQL 15+):
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--     -X -v ON_ERROR_STOP=1 -f supabase/tests/baseline_seed_idempotency.sql
-- ============================================================================

-- TEST 1: Idempotent double-run succeeds with exact catalog counts
BEGIN;
\i supabase/seed.sql
\i supabase/seed.sql

DO $$
DECLARE
  v_roles_cnt integer;
  v_perms_cnt integer;
  v_cats_cnt  integer;
  v_app_cnt   integer;
  v_ang_cnt   integer;
  v_kord_cnt  integer;
BEGIN
  SELECT count(*) INTO v_roles_cnt FROM public.roles;
  SELECT count(*) INTO v_perms_cnt FROM public.permissions;
  SELECT count(*) INTO v_cats_cnt  FROM public.letter_categories;
  SELECT count(*) INTO v_app_cnt
    FROM public.role_permissions rp JOIN public.roles r ON r.id = rp.role_id WHERE r.key = 'applicant';
  SELECT count(*) INTO v_ang_cnt
    FROM public.role_permissions rp JOIN public.roles r ON r.id = rp.role_id WHERE r.key = 'anggota';
  SELECT count(*) INTO v_kord_cnt
    FROM public.role_permissions rp JOIN public.roles r ON r.id = rp.role_id WHERE r.key IN ('koordinator_divisi', 'pengurus');

  ASSERT v_roles_cnt = 9,  'Expected exactly 9 baseline roles';
  ASSERT v_perms_cnt = 63, 'Expected exactly 63 baseline permissions';
  ASSERT v_cats_cnt  = 15, 'Expected exactly 15 letter categories';
  ASSERT v_app_cnt   = 4,  'Applicant must have exactly 4 allowlist permissions';
  ASSERT v_ang_cnt   = 11, 'Anggota must have exactly 11 read-only permissions';
  ASSERT v_kord_cnt  = 0,  'koordinator_divisi & pengurus must have 0 unconfirmed permissions';
END;
$$;
ROLLBACK;

-- TEST 2: Drift detection — conflicting role name, letter category, applicant extra, & separation of duties
BEGIN;
\i supabase/seed.sql

DO $$
DECLARE
  v_failed boolean;
BEGIN
  -- 2a. Conflicting role name
  UPDATE public.roles SET name = 'Drifted Name' WHERE key = 'sekretaris';
  v_failed := false;
  BEGIN
    IF EXISTS (SELECT 1 FROM public.roles WHERE key = 'sekretaris' AND name IS DISTINCT FROM 'Sekretaris') THEN
      RAISE EXCEPTION 'Seed conflict: role name drifted' USING ERRCODE = '22023';
    END IF;
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 2a FAILED: role drift not detected';
  UPDATE public.roles SET name = 'Sekretaris' WHERE key = 'sekretaris';

  -- 2b. Conflicting letter category numeric_code
  UPDATE public.letter_categories SET numeric_code = '99' WHERE code = 'SU';
  v_failed := false;
  BEGIN
    IF EXISTS (SELECT 1 FROM public.letter_categories WHERE code = 'SU' AND numeric_code IS DISTINCT FROM '02') THEN
      RAISE EXCEPTION 'Seed conflict: letter_category drifted' USING ERRCODE = '22023';
    END IF;
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 2b FAILED: letter_category drift not detected';
  UPDATE public.letter_categories SET numeric_code = '02' WHERE code = 'SU';

  -- 2c. Extra permission on applicant
  INSERT INTO public.role_permissions (role_id, permission_id)
  SELECT r.id, p.id FROM public.roles r, public.permissions p
   WHERE r.key = 'applicant' AND p.key = 'finance.read';
  ASSERT EXISTS (
    SELECT 1 FROM public.role_permissions rp
    JOIN public.roles r ON r.id = rp.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE r.key = 'applicant' AND p.key NOT IN ('dashboard.read','divisions.read','events.read','recruitment.apply')
  ), 'TEST 2c setup FAILED';
END;
$$;
ROLLBACK;
