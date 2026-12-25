-- ============================================================================
-- Executable PostgreSQL Integration Test Suite
-- Target: Migrations 0013 & 0014 (Inventory, Recruitment, Period, Public Views & Form RPCs)
--
-- Usage (local Supabase PostgreSQL 15+):
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--     -X -v ON_ERROR_STOP=1 -f supabase/tests/batch2_rpcs_and_views_integration.sql
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_r_super    uuid;
  v_r_anggota  uuid;
  v_u_admin    uuid := gen_random_uuid();
  v_u_member   uuid := gen_random_uuid();
  v_u_app      uuid := gen_random_uuid();
  v_p1         uuid := gen_random_uuid();
  v_p2         uuid := gen_random_uuid();
  v_div        uuid := gen_random_uuid();
  v_m_borrower uuid := gen_random_uuid();
  v_item_id    uuid := gen_random_uuid();
  v_loan       public.inventory_loans%ROWTYPE;
  v_ret1       public.inventory_loans%ROWTYPE;
  v_ret2       public.inventory_loans%ROWTYPE;
  v_batch_id   uuid := gen_random_uuid();
  v_app_id     uuid;
  v_member_out public.members%ROWTYPE;
  v_member_ret public.members%ROWTYPE;
  v_period_out public.organization_periods%ROWTYPE;
  v_contact_id uuid;
  v_qty        integer;
  v_cnt        integer;
  v_failed     boolean;
BEGIN
  -- 1. Seed roles, auth.users, profiles, periods, division, member
  INSERT INTO public.roles (key, name) VALUES
    ('super_admin', 'Super Admin'),
    ('anggota', 'Member')
  ON CONFLICT (key) DO NOTHING;

  SELECT id INTO v_r_super   FROM public.roles WHERE key = 'super_admin';
  SELECT id INTO v_r_anggota FROM public.roles WHERE key = 'anggota';

  INSERT INTO auth.users (id, email, aud, role, created_at, updated_at) VALUES
    (v_u_admin,  'b2-admin@test.local',  'authenticated', 'authenticated', now(), now()),
    (v_u_member, 'b2-member@test.local', 'authenticated', 'authenticated', now(), now()),
    (v_u_app,    'b2-app@test.local',    'authenticated', 'authenticated', now(), now());

  INSERT INTO public.profiles (id, email, full_name, is_active) VALUES
    (v_u_admin,  'b2-admin@test.local',  'Batch2 Admin',  true),
    (v_u_member, 'b2-member@test.local', 'Batch2 Member', true),
    (v_u_app,    'b2-app@test.local',    'Batch2 Applicant', true);

  INSERT INTO public.user_roles (user_id, role_id) VALUES (v_u_admin, v_r_super);

  UPDATE public.organization_periods SET is_current = false WHERE is_current = true;
  INSERT INTO public.organization_periods (id, name, starts_on, ends_on, status, is_current) VALUES
    (v_p1, 'B2-2027-' || left(v_p1::text, 6), '2027-01-01', '2027-12-31', 'active', true),
    (v_p2, 'B2-2028-' || left(v_p2::text, 6), '2028-01-01', '2028-12-31', 'planned', false);

  INSERT INTO public.divisions (id, slug, code, name, is_active)
  VALUES (v_div, 'b2-div-' || left(v_div::text, 6), 'B2D-' || left(v_div::text, 4), 'Batch2 Division', true);

  INSERT INTO public.members (id, profile_id, member_no, joined_period_id, status)
  VALUES (v_m_borrower, v_u_member, 'B2-M-' || left(v_m_borrower::text, 8), v_p1, 'active');

  INSERT INTO public.inventory_items (id, code, name, category, quantity_total, quantity_available, condition, location)
  VALUES (v_item_id, 'B2-INV-' || left(v_item_id::text, 6), 'Oscilloscope', 'Lab', 2, 2, 'available', 'Lab A');

  INSERT INTO public.recruitment_batches (id, period_id, name, status, opens_at, closes_at)
  VALUES (v_batch_id, v_p1, 'Batch 2027', 'open', now() - interval '1 hour', now() + interval '1 hour');

  -- TEST 1: Public views readable by anon; base tables blocked for anon
  EXECUTE 'SET LOCAL ROLE anon';
  PERFORM 1 FROM public.public_divisions LIMIT 1;
  PERFORM 1 FROM public.public_events LIMIT 1;
  PERFORM 1 FROM public.public_news LIMIT 1;
  PERFORM 1 FROM public.public_achievements LIMIT 1;
  PERFORM 1 FROM public.public_recruitment_batches LIMIT 1;
  PERFORM 1 FROM public.public_organization_periods LIMIT 1;
  PERFORM 1 FROM public.public_org_positions LIMIT 1;

  v_failed := false;
  BEGIN
    PERFORM 1 FROM public.divisions LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 1 FAILED: anon must not query base table public.divisions';

  -- TEST 2: Public form RPCs blocked for anon & authenticated
  v_failed := false;
  BEGIN
    PERFORM public.rpc_public_submit_contact('Bot', 'bot@test.local', '', 'general', 'Hello world message');
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 2a FAILED: anon must not invoke rpc_public_submit_contact';

  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_admin, 'role', 'authenticated')::text, true);
  v_failed := false;
  BEGIN
    PERFORM public.rpc_public_register_applicant(v_batch_id, 'Test', '123456', 'a@b.com', '0812345678', 'TI', 2026, v_div, NULL);
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 2b FAILED: authenticated must not invoke rpc_public_register_applicant';

  -- TEST 3: service_role invokes rpc_public_submit_contact & rpc_public_register_applicant
  EXECUTE 'SET LOCAL ROLE service_role';
  v_contact_id := public.rpc_public_submit_contact('Jane Doe', 'jane@test.local', 'TUS', 'collaboration', 'We want to collaborate on robotics.');
  ASSERT v_contact_id IS NOT NULL, 'TEST 3a FAILED: contact inquiry should succeed for service_role';

  v_app_id := public.rpc_public_register_applicant(v_batch_id, 'Batch2 Applicant', '1102260001', 'b2-app@test.local', '08123456789', 'Robotics', 2026, v_div, NULL);
  ASSERT v_app_id IS NOT NULL, 'TEST 3b FAILED: applicant registration should succeed for service_role';

  -- TEST 4: rpc_borrow_item & rpc_return_item (no negative stock, no double-restocking)
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_admin, 'role', 'authenticated')::text, true);

  SELECT * INTO v_loan FROM public.rpc_borrow_item(v_item_id, 2, v_m_borrower, 'Line follower test', now() + interval '3 days');
  SELECT quantity_available INTO v_qty FROM public.inventory_items WHERE id = v_item_id;
  ASSERT v_qty = 0, 'TEST 4a FAILED: quantity_available should be 0';

  v_failed := false;
  BEGIN
    PERFORM public.rpc_borrow_item(v_item_id, 1, v_m_borrower, 'Exceed stock', now() + interval '1 day');
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 4b FAILED: borrowing when stock=0 must fail';

  SELECT * INTO v_ret1 FROM public.rpc_return_item(v_loan.id, 'available');
  SELECT * INTO v_ret2 FROM public.rpc_return_item(v_loan.id, 'available');
  SELECT quantity_available INTO v_qty FROM public.inventory_items WHERE id = v_item_id;
  ASSERT v_ret1.status = 'returned' AND v_ret2.status = 'returned' AND v_qty = 2,
    'TEST 4c FAILED: idempotent return must restock exactly once (qty=2)';

  -- TEST 5: rpc_transfer_applicant (rejects unaccepted, transfers accepted + linked profile, idempotent)
  v_failed := false;
  BEGIN
    PERFORM public.rpc_transfer_applicant(v_app_id, 'RTUS-2027-999', v_div);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 5a FAILED: unaccepted applicant must not be transferred';

  EXECUTE 'RESET ROLE';
  UPDATE public.recruitment_applicants
     SET stage = 'accepted', decision = 'accepted', profile_id = v_u_app, decided_by = v_u_admin, decided_at = now()
   WHERE id = v_app_id;

  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_admin, 'role', 'authenticated')::text, true);
  SELECT * INTO v_member_out FROM public.rpc_transfer_applicant(v_app_id, 'RTUS-2027-999', v_div);
  SELECT * INTO v_member_ret FROM public.rpc_transfer_applicant(v_app_id, 'RTUS-2027-999', v_div);
  ASSERT v_member_out.id IS NOT NULL AND v_member_ret.id = v_member_out.id,
    'TEST 5b FAILED: transfer & idempotent retry should return identical member';

  -- TEST 6: rpc_activate_period (atomic switch, never 2 active current periods)
  SELECT * INTO v_period_out FROM public.rpc_activate_period(v_p2);
  ASSERT v_period_out.id = v_p2 AND v_period_out.is_current = true AND v_period_out.status = 'active',
    'TEST 6a FAILED: target period should be active & current';

  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO v_cnt FROM public.organization_periods WHERE is_current = true;
  ASSERT v_cnt = 1, 'TEST 6b FAILED: exactly 1 current period must exist';
END;
$$;

ROLLBACK;
