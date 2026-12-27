-- ============================================================================
-- Direct Storage API (`storage.objects`) RLS Integration Test (LOCAL ONLY)
-- Proves direct `SELECT` on `storage.objects` under `authenticated` + JWT:
-- - Chairperson & Vice Chairperson CAN access restricted storage object.
-- - Super Admin, Secretary, Treasurer, Manager, Member, Applicant CANNOT.
-- - Non-restricted members file remains accessible to authorized roles.
-- Wrapped in BEGIN ... ROLLBACK (zero persistent changes).
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_period_id     uuid;
  v_owner_id      uuid := gen_random_uuid();
  v_pub_path      text := 'storage-rls-test/' || gen_random_uuid()::text || '-members.pdf';
  v_res_path      text := 'storage-rls-test/' || gen_random_uuid()::text || '-restricted.pdf';
  v_pub_file_id   uuid;
  v_res_file_id   uuid;
  v_rec           record;
  v_uid           uuid;
BEGIN
  SELECT id INTO v_period_id FROM public.organization_periods WHERE is_current = true LIMIT 1;

  INSERT INTO auth.users (id, email, aud, role, created_at, updated_at)
  VALUES (v_owner_id, 'storage-owner@test.local', 'authenticated', 'authenticated', now(), now());
  INSERT INTO public.profiles (id, email, full_name, is_active)
  VALUES (v_owner_id, 'storage-owner@test.local', 'Storage Owner', true);

  -- Insert storage.objects + public.files + public.documents (members & restricted)
  INSERT INTO storage.objects (bucket_id, name, owner)
  VALUES
    ('rms-documents', v_pub_path, v_owner_id),
    ('rms-documents', v_res_path, v_owner_id);

  INSERT INTO public.files (bucket, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  VALUES ('rms-documents', v_pub_path, 'members.pdf', 'application/pdf', 512, v_owner_id)
  RETURNING id INTO v_pub_file_id;

  INSERT INTO public.files (bucket, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  VALUES ('rms-documents', v_res_path, 'restricted.pdf', 'application/pdf', 512, v_owner_id)
  RETURNING id INTO v_res_file_id;

  INSERT INTO public.documents (period_id, title, category, description, owner_id, visibility, status, file_id)
  VALUES
    (v_period_id, 'STORAGE-TEST-MEMBERS', 'policy', 'non-restricted', v_owner_id, 'members', 'active', v_pub_file_id),
    (v_period_id, 'STORAGE-TEST-RESTRICTED', 'policy', 'restricted', v_owner_id, 'restricted', 'active', v_res_file_id);

  PERFORM set_config('app.st_pub_path', v_pub_path, true);
  PERFORM set_config('app.st_res_path', v_res_path, true);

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
    ASSERT v_uid IS NOT NULL, 'Missing local E2E fixture: ' || v_rec.email;
    PERFORM set_config('app.st_u_' || v_rec.k, v_uid::text, true);
  END LOOP;
END;
$$;

SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_pub_path text := current_setting('app.st_pub_path');
  v_res_path text := current_setting('app.st_res_path');
  v_rec      record;
  v_uid      uuid;
  v_pub_cnt  integer;
  v_res_cnt  integer;
BEGIN
  FOR v_rec IN
    SELECT * FROM (VALUES
      ('1. Chairperson',      'app.st_u_chair',  1, 1),
      ('2. Vice Chairperson', 'app.st_u_vchair', 1, 1),
      ('3. Super Admin',      'app.st_u_admin',  1, 0),
      ('4. Secretary I',      'app.st_u_sec',    1, 0),
      ('5. Treasurer I',      'app.st_u_treas',  1, 0),
      ('6. Division Manager', 'app.st_u_mgr',    1, 0),
      ('7. Ordinary Member',  'app.st_u_member', 1, 0),
      ('8. Applicant',        'app.st_u_app',    0, 0)
    ) AS t(label, cfg, exp_pub, exp_res)
  LOOP
    v_uid := current_setting(v_rec.cfg)::uuid;
    PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);

    ASSERT auth.uid() = v_uid, 'JWT auth.uid() mismatch for ' || v_rec.label;

    SELECT count(*) INTO v_pub_cnt FROM storage.objects WHERE bucket_id = 'rms-documents' AND name = v_pub_path;
    SELECT count(*) INTO v_res_cnt FROM storage.objects WHERE bucket_id = 'rms-documents' AND name = v_res_path;

    ASSERT v_pub_cnt = v_rec.exp_pub,
      format('STORAGE %s non-restricted mismatch: expected %s, got %s', v_rec.label, v_rec.exp_pub, v_pub_cnt);
    ASSERT v_res_cnt = v_rec.exp_res,
      format('STORAGE %s restricted mismatch: expected %s, got %s', v_rec.label, v_rec.exp_res, v_res_cnt);
  END LOOP;
END;
$$;

RESET ROLE;
ROLLBACK;
