-- ============================================================================
-- 12-Scenario Restricted Documents RLS & Scoped Super Admin Integration Test
-- Target: Local Supabase (127.0.0.1:54322) under `authenticated` role + RLS.
-- Wrapped in BEGIN ... ROLLBACK (zero persistent changes).
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_period_id         uuid;
  v_div_id            uuid;
  v_owner_id          uuid := gen_random_uuid();
  v_settings_uid      uuid := gen_random_uuid();
  v_inactive_chair_id uuid := gen_random_uuid();
  v_role_settings_id  uuid := gen_random_uuid();
  v_file_id           uuid;
  v_members_doc_id    uuid;
  v_restricted_doc_id uuid;
  v_rec               record;
  v_uid               uuid;
BEGIN
  SELECT id INTO v_period_id FROM public.organization_periods WHERE is_current = true LIMIT 1;
  SELECT id INTO v_div_id FROM public.divisions WHERE is_active = true LIMIT 1;

  -- Disposable owner (distinct from admin@local.test), settings-only user, and inactive Chairperson
  INSERT INTO auth.users (id, email, aud, role, created_at, updated_at) VALUES
    (v_owner_id,          'rls-owner@test.local',          'authenticated', 'authenticated', now(), now()),
    (v_settings_uid,      'rls-settings@test.local',       'authenticated', 'authenticated', now(), now()),
    (v_inactive_chair_id, 'rls-inactive-chair@test.local', 'authenticated', 'authenticated', now(), now());

  INSERT INTO public.profiles (id, email, full_name, is_active) VALUES
    (v_owner_id,          'rls-owner@test.local',          'RLS Owner', true),
    (v_settings_uid,      'rls-settings@test.local',       'RLS Settings-Only', true),
    (v_inactive_chair_id, 'rls-inactive-chair@test.local', 'RLS Inactive Chair', false);

  INSERT INTO public.roles (id, key, name) VALUES
    (v_role_settings_id, 'test_settings_only_' || left(v_role_settings_id::text, 8), 'Test Settings Only');

  INSERT INTO public.role_permissions (role_id, permission_id)
  SELECT v_role_settings_id, id FROM public.permissions WHERE key IN ('documents.read', 'settings.read');

  INSERT INTO public.members (profile_id, member_no, joined_period_id, status) VALUES
    (v_settings_uid,      'RLS-SET-' || left(v_settings_uid::text, 8),      v_period_id, 'active'),
    (v_inactive_chair_id, 'RLS-ICH-' || left(v_inactive_chair_id::text, 8), v_period_id, 'active');

  INSERT INTO public.member_periods (member_id, period_id, division_id, status, started_on)
  SELECT m.id, v_period_id, v_div_id, 'active', CURRENT_DATE
    FROM public.members m
   WHERE m.profile_id IN (v_settings_uid, v_inactive_chair_id);

  INSERT INTO public.user_roles (user_id, role_id, period_id) VALUES
    (v_settings_uid, v_role_settings_id, v_period_id);

  -- Pair inactive Chairperson with anggota first, then ketua (satisfies Migration 0015 pairing)
  INSERT INTO public.user_roles (user_id, role_id, period_id, division_id)
  SELECT v_inactive_chair_id, id, v_period_id, v_div_id FROM public.roles WHERE key = 'anggota';
  INSERT INTO public.user_roles (user_id, role_id, period_id, division_id)
  SELECT v_inactive_chair_id, id, v_period_id, v_div_id FROM public.roles WHERE key = 'ketua';

  INSERT INTO public.files (bucket, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  VALUES ('rms-documents', 'rls-test/' || v_owner_id::text || '.pdf', 'rls-test.pdf', 'application/pdf', 512, v_owner_id)
  RETURNING id INTO v_file_id;

  INSERT INTO public.documents (period_id, title, category, description, owner_id, visibility, status, file_id)
  VALUES (v_period_id, 'RLS-TEST-MEMBERS-DOC', 'policy', 'non-restricted', v_owner_id, 'members', 'active', v_file_id)
  RETURNING id INTO v_members_doc_id;

  INSERT INTO public.documents (period_id, title, category, description, owner_id, visibility, status, file_id)
  VALUES (v_period_id, 'RLS-TEST-RESTRICTED-DOC', 'policy', 'restricted', v_owner_id, 'restricted', 'active', v_file_id)
  RETURNING id INTO v_restricted_doc_id;

  PERFORM set_config('app.rls_members_doc', v_members_doc_id::text, true);
  PERFORM set_config('app.rls_restr_doc',   v_restricted_doc_id::text, true);
  PERFORM set_config('app.u_settings',      v_settings_uid::text, true);
  PERFORM set_config('app.u_inact_chair',   v_inactive_chair_id::text, true);

  FOR v_rec IN
    SELECT * FROM (VALUES
      ('chair',  'chair@local.test'),
      ('vchair', 'vicechair@local.test'),
      ('admin',  'admin@local.test'),
      ('sec',    'secretary1@local.test'),
      ('treas',  'treasurer1@local.test'),
      ('mgr',    'cominfo@local.test'),
      ('member', 'anggota@local.test'),
      ('app',    'applicant@local.test')
    ) AS t(k, email)
  LOOP
    SELECT id INTO v_uid FROM public.profiles WHERE email = v_rec.email;
    ASSERT v_uid IS NOT NULL, 'Missing local E2E fixture user: ' || v_rec.email;
    PERFORM set_config('app.u_' || v_rec.k, v_uid::text, true);
  END LOOP;
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_members_doc uuid := current_setting('app.rls_members_doc')::uuid;
  v_restr_doc   uuid := current_setting('app.rls_restr_doc')::uuid;
  v_rec         record;
  v_uid         uuid;
  v_pub_cnt     integer;
  v_res_cnt     integer;
BEGIN
  FOR v_rec IN
    SELECT * FROM (VALUES
      ('1. Chairperson',          'app.u_chair',       1, 1),
      ('2. Vice Chairperson',     'app.u_vchair',      1, 1),
      ('3. Super Admin',          'app.u_admin',       1, 0),
      ('4. Secretary I',          'app.u_sec',         1, 0),
      ('5. Treasurer I',          'app.u_treas',       1, 0),
      ('6. Division Manager',     'app.u_mgr',         1, 0),
      ('7. Ordinary Member',      'app.u_member',      1, 0),
      ('8. Applicant',            'app.u_app',         0, 0),
      ('9. Inactive Chairperson', 'app.u_inact_chair', 0, 0),
      ('10. Settings-Only',       'app.u_settings',    1, 0)
    ) AS t(label, cfg, exp_pub, exp_res)
  LOOP
    v_uid := current_setting(v_rec.cfg)::uuid;
    PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);

    ASSERT auth.uid() = v_uid, 'JWT auth.uid() mismatch for ' || v_rec.label;

    SELECT count(*) INTO v_pub_cnt FROM public.documents WHERE id = v_members_doc;
    SELECT count(*) INTO v_res_cnt FROM public.documents WHERE id = v_restr_doc;

    ASSERT v_pub_cnt = v_rec.exp_pub,
      format('%s non-restricted mismatch: expected %s, got %s', v_rec.label, v_rec.exp_pub, v_pub_cnt);
    ASSERT v_res_cnt = v_rec.exp_res,
      format('%s restricted mismatch: expected %s, got %s', v_rec.label, v_rec.exp_res, v_res_cnt);
  END LOOP;

  -- Scenario 11: Verify global auth_has_permission() for Super Admin still works on other modules
  v_uid := current_setting('app.u_admin')::uuid;
  PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  ASSERT public.auth_has_permission('finance.read') = true, 'Scenario 11 FAILED: super_admin must retain finance.read';
  ASSERT public.auth_has_permission('settings.update') = true, 'Scenario 11 FAILED: super_admin must retain settings.update';
  ASSERT public.auth_can_read_restricted_documents() = false, 'Scenario 3 FAILED: super_admin must be denied restricted docs';

  -- Verify least-privilege EXECUTE grants: anon revoked, authenticated granted
  ASSERT has_function_privilege('anon', 'public.auth_can_read_restricted_documents()', 'EXECUTE') = false,
    'LEAST PRIVILEGE FAILED: anon must NOT have EXECUTE on auth_can_read_restricted_documents()';
  ASSERT has_function_privilege('authenticated', 'public.auth_can_read_restricted_documents()', 'EXECUTE') = true,
    'GRANT FAILED: authenticated must have EXECUTE on auth_can_read_restricted_documents()';
END;
$$;

RESET ROLE;
ROLLBACK;
