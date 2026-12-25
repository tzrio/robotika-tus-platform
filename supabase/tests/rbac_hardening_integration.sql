-- ============================================================================
-- Executable PostgreSQL Integration Test Suite (NOT YET EXECUTED)
-- Target: Phase 4B.4.5 RBAC Hardening (Migration 0012)
--
-- Required Migrations: 202612240001 through 202612240012
-- Usage (disposable local PostgreSQL 15+ / Supabase local stack):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rbac_hardening_integration.sql
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_r_super    uuid;
  v_r_app      uuid;
  v_r_member   uuid;
  v_p_dash     uuid;
  v_p_fin      uuid;
  v_u_super1   uuid := gen_random_uuid();
  v_u_super2   uuid := gen_random_uuid();
  v_u_app      uuid := gen_random_uuid();
  v_u_member   uuid := gen_random_uuid();
  v_u_banned   uuid := gen_random_uuid();
  v_u_deleted  uuid := gen_random_uuid();
  v_u_inact_pr uuid := gen_random_uuid();
  v_period_act uuid := gen_random_uuid();
  v_period_old uuid := gen_random_uuid();
  v_div_a      uuid := gen_random_uuid();
  v_div_b      uuid := gen_random_uuid();
  v_pos_b      uuid := gen_random_uuid();
  v_m_member   uuid := gen_random_uuid();
  v_ur_super1  uuid;
  v_ur_super2  public.user_roles%ROWTYPE;
  v_ur_member  public.user_roles%ROWTYPE;
  v_audit_cnt  integer;
  v_failed     boolean;
BEGIN
  -- 1. Seed roles & permissions
  INSERT INTO public.roles (key, name) VALUES
    ('super_admin', 'Super Admin'),
    ('applicant', 'Applicant'),
    ('anggota', 'Member')
  ON CONFLICT (key) DO NOTHING;

  SELECT id INTO v_r_super  FROM public.roles WHERE key = 'super_admin';
  SELECT id INTO v_r_app    FROM public.roles WHERE key = 'applicant';
  SELECT id INTO v_r_member FROM public.roles WHERE key = 'anggota';

  INSERT INTO public.permissions (key, description) VALUES
    ('dashboard.read', 'Read dashboard'),
    ('finance.read', 'Read finance')
  ON CONFLICT (key) DO NOTHING;

  SELECT id INTO v_p_dash FROM public.permissions WHERE key = 'dashboard.read';
  SELECT id INTO v_p_fin  FROM public.permissions WHERE key = 'finance.read';

  -- Deliberately attach finance.read to applicant to prove allowlist blocks it
  INSERT INTO public.role_permissions (role_id, permission_id) VALUES
    (v_r_app, v_p_dash),
    (v_r_app, v_p_fin),
    (v_r_member, v_p_dash),
    (v_r_member, v_p_fin)
  ON CONFLICT DO NOTHING;

  -- 2. Seed auth.users & profiles
  INSERT INTO auth.users (id, email, aud, role, banned_until, deleted_at, created_at, updated_at) VALUES
    (v_u_super1,   'sa1@rbac.local',   'authenticated', 'authenticated', NULL, NULL, now(), now()),
    (v_u_super2,   'sa2@rbac.local',   'authenticated', 'authenticated', NULL, NULL, now(), now()),
    (v_u_app,      'app@rbac.local',   'authenticated', 'authenticated', NULL, NULL, now(), now()),
    (v_u_member,   'mem@rbac.local',   'authenticated', 'authenticated', NULL, NULL, now(), now()),
    (v_u_banned,   'ban@rbac.local',   'authenticated', 'authenticated', now() + interval '1 day', NULL, now(), now()),
    (v_u_deleted,  'del@rbac.local',   'authenticated', 'authenticated', NULL, now(), now(), now()),
    (v_u_inact_pr, 'inact@rbac.local', 'authenticated', 'authenticated', NULL, NULL, now(), now());

  INSERT INTO public.profiles (id, email, full_name, is_active) VALUES
    (v_u_super1,   'sa1@rbac.local',   'Super Admin 1', true),
    (v_u_super2,   'sa2@rbac.local',   'Super Admin 2', true),
    (v_u_app,      'app@rbac.local',   'Applicant 1',   true),
    (v_u_member,   'mem@rbac.local',   'Member 1',      true),
    (v_u_banned,   'ban@rbac.local',   'Banned User',   true),
    (v_u_deleted,  'del@rbac.local',   'Deleted User',  true),
    (v_u_inact_pr, 'inact@rbac.local', 'Inactive Prof', false);

  -- 3. Seed periods, two divisions, and member (with required member_no & joined_period_id)
  UPDATE public.organization_periods SET is_current = false WHERE is_current = true;
  INSERT INTO public.organization_periods (id, name, starts_on, ends_on, status, is_current) VALUES
    (v_period_act, 'RBAC-2027-' || left(v_period_act::text, 6), '2027-01-01', '2027-12-31', 'active', true),
    (v_period_old, 'RBAC-2026-' || left(v_period_old::text, 6), '2026-01-01', '2026-12-31', 'archived', false);

  INSERT INTO public.divisions (id, slug, code, name) VALUES
    (v_div_a, 'rbac-div-a-' || left(v_div_a::text, 6), 'RDA-' || left(v_div_a::text, 4), 'RBAC Division A'),
    (v_div_b, 'rbac-div-b-' || left(v_div_b::text, 6), 'RDB-' || left(v_div_b::text, 4), 'RBAC Division B');

  INSERT INTO public.members (id, profile_id, member_no, joined_period_id, status)
  VALUES (v_m_member, v_u_member, 'RBAC-M-' || left(v_m_member::text, 8), v_period_act, 'active');

  INSERT INTO public.member_periods (member_id, period_id, division_id, status) VALUES
    (v_m_member, v_period_act, v_div_a, 'active');

  -- Bootstrap initial super_admin, applicant, and privileged role assignments on banned/deleted/inactive accounts
  INSERT INTO public.user_roles (user_id, role_id) VALUES (v_u_super1, v_r_super) RETURNING id INTO v_ur_super1;
  INSERT INTO public.user_roles (user_id, role_id) VALUES
    (v_u_app,      v_r_app),
    (v_u_banned,   v_r_super),
    (v_u_deleted,  v_r_super),
    (v_u_inact_pr, v_r_super);

  -- TEST 1: authenticated cannot DML user_roles directly
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_super1, 'role', 'authenticated')::text, true);
  v_failed := false;
  BEGIN
    INSERT INTO public.user_roles (user_id, role_id) VALUES (v_u_super2, v_r_super);
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 1 FAILED: authenticated must not INSERT user_roles directly';

  -- TEST 2: non-super_admin cannot grant/revoke roles
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_app, 'role', 'authenticated')::text, true);
  v_failed := false;
  BEGIN
    PERFORM public.rpc_grant_user_role(v_u_member, 'anggota', v_period_act, v_div_a);
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 2 FAILED: non-super_admin must not grant roles';

  -- TEST 3a: mismatched period_id or division_id rejected by rpc_grant_user_role
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_super1, 'role', 'authenticated')::text, true);
  v_failed := false;
  BEGIN
    PERFORM public.rpc_grant_user_role(v_u_member, 'anggota', v_period_old, v_div_a);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 3a FAILED: mismatched period_id must be rejected';

  v_failed := false;
  BEGIN
    PERFORM public.rpc_grant_user_role(v_u_member, 'anggota', v_period_act, v_div_b);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 3b FAILED: mismatched division_id must be rejected';

  -- TEST 3 & 4: super_admin grants anggota (div A) & super_admin to other users (atomic audit)
  SELECT * INTO v_ur_member FROM public.rpc_grant_user_role(v_u_member, 'anggota', v_period_act, v_div_a);
  SELECT * INTO v_ur_super2 FROM public.rpc_grant_user_role(v_u_super2, 'super_admin', NULL, NULL);
  ASSERT v_ur_member.id IS NOT NULL AND v_ur_super2.id IS NOT NULL, 'TEST 3/4 FAILED';

  -- TEST 5: actor cannot modify/revoke own role
  v_failed := false;
  BEGIN
    PERFORM public.rpc_revoke_user_role(v_ur_super1);
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 5 FAILED: actor must not revoke own role';

  -- TEST 6 & 7: two super_admins -> one may be revoked, last one cannot
  PERFORM public.rpc_revoke_user_role(v_ur_super2.id);
  EXECUTE 'RESET ROLE';
  v_failed := false;
  BEGIN
    UPDATE public.user_roles SET revoked_at = now() WHERE id = v_ur_super1;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 6/7 FAILED: last active super_admin must not be revocable';

  -- TEST 16a & 16b: trigger blocks deactivating profile OR cascade-deleting auth.users of last active super_admin
  v_failed := false;
  BEGIN
    UPDATE public.profiles SET is_active = false WHERE id = v_u_super1;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 16a FAILED: last active super_admin profile must not be deactivated';

  v_failed := false;
  BEGIN
    DELETE FROM auth.users WHERE id = v_u_super1;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 16b FAILED: DELETE auth.users cascading to last super_admin profile must be blocked';

  -- TEST 8: super_admin without members record still has permission
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_super1, 'role', 'authenticated')::text, true);
  ASSERT public.auth_has_permission('finance.read') = true, 'TEST 8 FAILED: super_admin without member must have access';

  -- TEST 9: global applicant without member only has allowlist permissions (finance.read blocked despite role_permissions)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_app, 'role', 'authenticated')::text, true);
  ASSERT public.auth_has_permission('dashboard.read') = true, 'TEST 9a FAILED: applicant should have dashboard.read';
  ASSERT public.auth_has_permission('finance.read') = false, 'TEST 9b FAILED: applicant must not have finance.read';
  ASSERT public.auth_division_id() IS NULL, 'TEST 9c FAILED: applicant without member_period must have NULL auth_division_id';

  -- TEST 10, 11, 12 & Division Scope:
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_member, 'role', 'authenticated')::text, true);
  ASSERT public.auth_has_permission('finance.read') = true, 'TEST 10 setup FAILED';
  ASSERT public.auth_division_id() = v_div_a, 'TEST 10 div FAILED';

  -- Add second active division (div B) alongside div A -> auth_division_id() must FAIL-CLOSED (NULL)
  -- Uses a distinct org_position (v_pos_b) to satisfy UNIQUE NULLS NOT DISTINCT (member_id, period_id, position_id)
  EXECUTE 'RESET ROLE';
  INSERT INTO public.org_positions (id, period_id, code, title, division_id)
  VALUES (v_pos_b, v_period_act, 'DIV_B_MEM_' || left(v_pos_b::text, 6), 'Division B Member', v_div_b);
  INSERT INTO public.member_periods (member_id, period_id, division_id, position_id, status)
  VALUES (v_m_member, v_period_act, v_div_b, v_pos_b, 'active');
  EXECUTE 'SET LOCAL ROLE authenticated';
  ASSERT public.auth_division_id() IS NULL, 'TEST 11a FAILED: ambiguous multiple active divisions must return NULL (fail-closed)';

  -- Deactivate div A member_period while div B stays active:
  -- Role scoped to div A must NOT grant permission via div B, and auth_division_id() resolves to div B
  EXECUTE 'RESET ROLE';
  UPDATE public.member_periods SET status = 'inactive' WHERE member_id = v_m_member AND division_id = v_div_a;
  EXECUTE 'SET LOCAL ROLE authenticated';
  ASSERT public.auth_has_permission('finance.read') = false, 'TEST 11b FAILED: div A role must not grant access via div B member_period';
  ASSERT public.auth_division_id() = v_div_b, 'TEST 11c FAILED: auth_division_id must resolve single active div B (no user_roles fallback)';

  -- Member role with period_id IS NULL must be denied by auth_has_permission()
  EXECUTE 'RESET ROLE';
  UPDATE public.user_roles SET period_id = NULL WHERE id = v_ur_member.id;
  EXECUTE 'SET LOCAL ROLE authenticated';
  ASSERT public.auth_has_permission('finance.read') = false, 'TEST 11d FAILED: member role with period_id IS NULL must be denied';
  EXECUTE 'RESET ROLE';
  UPDATE public.user_roles SET period_id = v_period_act WHERE id = v_ur_member.id;

  -- Restore div A active, test inactive member & archived period
  EXECUTE 'RESET ROLE';
  UPDATE public.member_periods SET status = 'active' WHERE member_id = v_m_member AND division_id = v_div_a;
  UPDATE public.members SET status = 'inactive' WHERE id = v_m_member;
  EXECUTE 'SET LOCAL ROLE authenticated';
  ASSERT public.auth_has_permission('finance.read') = false, 'TEST 10 FAILED: inactive member must be denied';

  EXECUTE 'RESET ROLE';
  UPDATE public.members SET status = 'active' WHERE id = v_m_member;
  UPDATE public.organization_periods SET status = 'archived' WHERE id = v_period_act;
  EXECUTE 'SET LOCAL ROLE authenticated';
  ASSERT public.auth_has_permission('finance.read') = false, 'TEST 12 FAILED: inactive organization_period must be denied';

  -- TEST 13 & 14: banned, deleted, and inactive-profile accounts WITH super_admin role are still denied
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_banned, 'role', 'authenticated')::text, true);
  ASSERT public.auth_has_permission('dashboard.read') = false, 'TEST 13a FAILED: banned account with role must be denied';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_deleted, 'role', 'authenticated')::text, true);
  ASSERT public.auth_has_permission('dashboard.read') = false, 'TEST 13b FAILED: deleted account with role must be denied';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_inact_pr, 'role', 'authenticated')::text, true);
  ASSERT public.auth_has_permission('dashboard.read') = false, 'TEST 14 FAILED: inactive profile with role must be denied';

  -- TEST 15: verify atomic audit_logs for grant & revoke
  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO v_audit_cnt FROM public.audit_logs WHERE action = 'user_roles.granted' AND entity_id IN (v_ur_member.id, v_ur_super2.id);
  ASSERT v_audit_cnt = 2, 'TEST 15a FAILED: expected 2 user_roles.granted audit rows';
  SELECT count(*) INTO v_audit_cnt FROM public.audit_logs WHERE action = 'user_roles.revoked' AND entity_id = v_ur_super2.id;
  ASSERT v_audit_cnt = 1, 'TEST 15b FAILED: expected 1 user_roles.revoked audit row';
END;
$$;

ROLLBACK;

-- ============================================================================
-- TWO-SESSION CONCURRENCY TEST PROCEDURES (NOT YET EXECUTED)
-- Requires 2 independent PostgreSQL sessions against a disposable DB with
-- 2 active super_admin accounts (SA1 with ur_id_1, SA2 with ur_id_2):
--
-- Scenario A: Mutual concurrent super_admin revocation
--   Session A (authenticated as SA1):
--     BEGIN;
--     SELECT public.rpc_revoke_user_role('<ur_id_2>');
--     -- Hold open before COMMIT while Session B executes:
--   Session B (authenticated as SA2):
--     BEGIN;
--     SELECT public.rpc_revoke_user_role('<ur_id_1>'); -- blocks on advisory lock
--   Session A: COMMIT;
--   Session B: MUST fail with SQLSTATE 42501 (rejected on post-lock actor
--              re-validation because SA2 is no longer an active super_admin);
--              SA1 remains active.
--
-- Scenario B: Waiting super_admin loses authority before granting a regular role
--   Session A (authenticated as SA1):
--     BEGIN;
--     SELECT public.rpc_revoke_user_role('<ur_id_2>');
--   Session B (authenticated as SA2):
--     BEGIN;
--     SELECT public.rpc_grant_user_role('<member_uid>', 'anggota', '<period_id>', '<div_id>');
--   Session A: COMMIT;
--   Session B: MUST fail with SQLSTATE 42501 ('Only an active super_admin may grant roles.').
--
-- Scenario C: Last active super_admin blocked across RPC and direct service_role SQL
--   Session A (service_role): UPDATE public.user_roles SET revoked_at = now() WHERE id = '<ur_id_1>';
--   Expected: Fails with 42501 via trg_user_roles_acquire_rbac_lock + trg_user_roles_protect_last_super_admin.
-- ============================================================================
