-- ============================================================================
-- Executable PostgreSQL Integration Test Suite
-- Target: Migration 0015 (RBAC Officer-Member Pairing & Recruitment Schedule)
-- Usage:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--     -X -v ON_ERROR_STOP=1 -f supabase/tests/wave1_finalization_integration.sql
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_r_super   uuid;
  v_r_ang     uuid;
  v_r_ketua   uuid;
  v_u_sa      uuid := gen_random_uuid();
  v_u_mem     uuid := gen_random_uuid();
  v_p1        uuid := gen_random_uuid();
  v_p2        uuid := gen_random_uuid();
  v_div1      uuid := gen_random_uuid();
  v_div2      uuid := gen_random_uuid();
  v_m_id      uuid := gen_random_uuid();
  v_ur_ang    public.user_roles%ROWTYPE;
  v_ur_ketua  public.user_roles%ROWTYPE;
  v_b1        uuid := gen_random_uuid();
  v_b2        uuid := gen_random_uuid();
  v_app_id    uuid;
  v_failed    boolean;
BEGIN
  -- Seed roles, users, profiles, periods, divisions, member
  INSERT INTO public.roles (key, name) VALUES
    ('super_admin', 'Super Admin'),
    ('anggota', 'Anggota'),
    ('ketua', 'Ketua')
  ON CONFLICT (key) DO NOTHING;

  SELECT id INTO v_r_super FROM public.roles WHERE key = 'super_admin';
  SELECT id INTO v_r_ang   FROM public.roles WHERE key = 'anggota';
  SELECT id INTO v_r_ketua FROM public.roles WHERE key = 'ketua';

  INSERT INTO auth.users (id, email, aud, role, created_at, updated_at) VALUES
    (v_u_sa,  'w1f-sa@test.local',  'authenticated', 'authenticated', now(), now()),
    (v_u_mem, 'w1f-mem@test.local', 'authenticated', 'authenticated', now(), now());

  INSERT INTO public.profiles (id, email, full_name, is_active) VALUES
    (v_u_sa,  'w1f-sa@test.local',  'W1F SA',  true),
    (v_u_mem, 'w1f-mem@test.local', 'W1F Mem', true);

  INSERT INTO public.user_roles (user_id, role_id) VALUES (v_u_sa, v_r_super);

  UPDATE public.organization_periods SET is_current = false WHERE is_current = true;
  INSERT INTO public.organization_periods (id, name, starts_on, ends_on, status, is_current) VALUES
    (v_p1, 'W1F-2027-' || left(v_p1::text, 6), '2027-01-01', '2027-12-31', 'active', true),
    (v_p2, 'W1F-2028-' || left(v_p2::text, 6), '2028-01-01', '2028-12-31', 'planned', false);

  INSERT INTO public.divisions (id, slug, code, name, is_active) VALUES
    (v_div1, 'w1f-d1-' || left(v_div1::text, 6), 'W1A-' || left(v_div1::text, 4), 'Div 1', true),
    (v_div2, 'w1f-d2-' || left(v_div2::text, 6), 'W1B-' || left(v_div2::text, 4), 'Div 2', true);

  INSERT INTO public.members (id, profile_id, member_no, joined_period_id, status)
  VALUES (v_m_id, v_u_mem, 'W1F-M-' || left(v_m_id::text, 8), v_p1, 'active');

  INSERT INTO public.member_periods (member_id, period_id, division_id, status)
  VALUES (v_m_id, v_p1, v_div1, 'active');

  -- === A. RBAC PAIRING TESTS ===
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_sa, 'role', 'authenticated')::text, true);

  -- A1: Grant ketua WITHOUT anggota -> REJECTED
  v_failed := false;
  BEGIN
    PERFORM public.rpc_grant_user_role(v_u_mem, 'ketua', v_p1, NULL);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'A1 FAILED: ketua without anggota must be rejected';

  -- A2: Grant anggota succeeds, then grant ketua in same period succeeds
  SELECT * INTO v_ur_ang   FROM public.rpc_grant_user_role(v_u_mem, 'anggota', v_p1, v_div1);
  SELECT * INTO v_ur_ketua FROM public.rpc_grant_user_role(v_u_mem, 'ketua', v_p1, NULL);
  ASSERT v_ur_ang.id IS NOT NULL AND v_ur_ketua.id IS NOT NULL, 'A2 FAILED';

  -- A3: Revoke anggota while ketua is still active -> REJECTED
  v_failed := false;
  BEGIN
    PERFORM public.rpc_revoke_user_role(v_ur_ang.id);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'A3 FAILED: revoking anggota while ketua active must be rejected';

  -- A3b: Reassigning period_id on active anggota while ketua active -> REJECTED
  EXECUTE 'RESET ROLE';
  v_failed := false;
  BEGIN
    UPDATE public.user_roles SET period_id = v_p2 WHERE id = v_ur_ang.id;
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'A3b FAILED: changing period_id on anggota while ketua active must be rejected';
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_sa, 'role', 'authenticated')::text, true);

  -- A4: Revoke ketua first, then revoke anggota -> SUCCEEDS
  PERFORM public.rpc_revoke_user_role(v_ur_ketua.id);
  PERFORM public.rpc_revoke_user_role(v_ur_ang.id);

  -- === B. RECRUITMENT SCHEDULE TESTS ===
  EXECUTE 'RESET ROLE';

  -- B1: opens_at >= closes_at rejected by CHECK constraint
  v_failed := false;
  BEGIN
    INSERT INTO public.recruitment_batches (id, period_id, name, status, opens_at, closes_at)
    VALUES (gen_random_uuid(), v_p1, 'Invalid Window', 'open', now(), now());
  EXCEPTION WHEN check_violation THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'B1 FAILED: opens_at >= closes_at must be rejected';

  -- B2: NULL schedule rejected by rpc_public_register_applicant
  INSERT INTO public.recruitment_batches (id, period_id, name, status, opens_at, closes_at)
  VALUES (v_b1, v_p1, 'W1F Batch', 'open', NULL, NULL);

  EXECUTE 'SET LOCAL ROLE service_role';
  v_failed := false;
  BEGIN
    PERFORM public.rpc_public_register_applicant(v_b1, 'A', '1001', 'a@t.co', '08123456', 'TI', 2026, v_div1, NULL);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'B2 FAILED: NULL schedule must be rejected';

  -- B3: Before opens_at -> REJECTED
  EXECUTE 'RESET ROLE';
  UPDATE public.recruitment_batches SET opens_at = now() + interval '1 hour', closes_at = now() + interval '2 hours' WHERE id = v_b1;
  EXECUTE 'SET LOCAL ROLE service_role';
  v_failed := false;
  BEGIN
    PERFORM public.rpc_public_register_applicant(v_b1, 'A', '1002', 'a@t.co', '08123456', 'TI', 2026, v_div1, NULL);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'B3 FAILED: before opens_at must be rejected';

  -- B4: Exact closes_at (now() = closes_at) -> REJECTED
  EXECUTE 'RESET ROLE';
  UPDATE public.recruitment_batches SET opens_at = now() - interval '1 hour', closes_at = now() WHERE id = v_b1;
  EXECUTE 'SET LOCAL ROLE service_role';
  v_failed := false;
  BEGIN
    PERFORM public.rpc_public_register_applicant(v_b1, 'A', '1003', 'a@t.co', '08123456', 'TI', 2026, v_div1, NULL);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'B4 FAILED: exact closes_at must be rejected';

  -- B5: Exact opens_at (opens_at = now() < closes_at) -> ACCEPTED
  EXECUTE 'RESET ROLE';
  UPDATE public.recruitment_batches SET opens_at = now(), closes_at = now() + interval '1 hour' WHERE id = v_b1;
  EXECUTE 'SET LOCAL ROLE service_role';
  v_app_id := public.rpc_public_register_applicant(v_b1, 'Valid Applicant', '1004', 'v@t.co', '081234567', 'TI', 2026, v_div1, v_div2);
  ASSERT v_app_id IS NOT NULL, 'B5 FAILED: exact opens_at should be accepted';

  -- B6: Two open batches -> FAIL-CLOSED
  EXECUTE 'RESET ROLE';
  INSERT INTO public.recruitment_batches (id, period_id, name, status, opens_at, closes_at)
  VALUES (v_b2, v_p1, 'Second Open', 'open', now() - interval '1 hour', now() + interval '1 hour');
  EXECUTE 'SET LOCAL ROLE service_role';
  v_failed := false;
  BEGIN
    PERFORM public.rpc_public_register_applicant(v_b1, 'Blocked', '1005', 'b@t.co', '081234567', 'TI', 2026, v_div1, NULL);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'B6 FAILED: multiple open batches must fail closed';
END;
$$;

ROLLBACK;
