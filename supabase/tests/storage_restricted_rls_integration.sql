-- ============================================================================
-- Direct Storage API (`storage.objects`) RLS Integration Test (LOCAL ONLY)
-- Verifies Migration 0023 under `authenticated` + JWT claims and `anon`:
--   - Chairperson & Vice Chairperson: ALLOW restricted
--   - Owner of restricted doc who is Ordinary Member: DENY
--   - Owner of restricted doc who is Super Admin: DENY
--   - Super Admin non-owner: DENY
--   - Secretary, Treasurer, Division Manager, Member, Applicant: DENY
--   - Non-restricted (`members`) doc: ALLOW per permission
--   - Anonymous (`anon`): DENY
-- Wrapped in BEGIN ... ROLLBACK (zero persistent changes).
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_period_id         uuid;
  v_owner_id          uuid := gen_random_uuid();
  v_member_uid        uuid;
  v_admin_uid         uuid;
  v_pub_path          text := 'storage-rls-test/' || gen_random_uuid()::text || '-members.pdf';
  v_res_path          text := 'storage-rls-test/' || gen_random_uuid()::text || '-restricted.pdf';
  v_res_mem_own_path  text := 'storage-rls-test/' || gen_random_uuid()::text || '-res-member-owned.pdf';
  v_res_adm_own_path  text := 'storage-rls-test/' || gen_random_uuid()::text || '-res-admin-owned.pdf';
  v_pub_file_id       uuid;
  v_res_file_id       uuid;
  v_res_mem_file_id   uuid;
  v_res_adm_file_id   uuid;
  v_rec               record;
  v_uid               uuid;
BEGIN
  SELECT id INTO v_period_id FROM public.organization_periods WHERE is_current = true LIMIT 1;
  SELECT id INTO v_member_uid FROM public.profiles WHERE email = 'anggota@local.test';
  SELECT id INTO v_admin_uid  FROM public.profiles WHERE email = 'admin@local.test';
  ASSERT v_member_uid IS NOT NULL AND v_admin_uid IS NOT NULL, 'Missing local E2E fixtures';

  INSERT INTO auth.users (id, email, aud, role, created_at, updated_at)
  VALUES (v_owner_id, 'storage-owner@test.local', 'authenticated', 'authenticated', now(), now());
  INSERT INTO public.profiles (id, email, full_name, is_active)
  VALUES (v_owner_id, 'storage-owner@test.local', 'Storage Owner', true);

  INSERT INTO storage.objects (bucket_id, name, owner) VALUES
    ('rms-documents', v_pub_path,         v_owner_id),
    ('rms-documents', v_res_path,         v_owner_id),
    ('rms-documents', v_res_mem_own_path, v_member_uid),
    ('rms-documents', v_res_adm_own_path, v_admin_uid);

  INSERT INTO public.files (bucket, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  VALUES ('rms-documents', v_pub_path, 'members.pdf', 'application/pdf', 512, v_owner_id)
  RETURNING id INTO v_pub_file_id;

  INSERT INTO public.files (bucket, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  VALUES ('rms-documents', v_res_path, 'restricted.pdf', 'application/pdf', 512, v_owner_id)
  RETURNING id INTO v_res_file_id;

  INSERT INTO public.files (bucket, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  VALUES ('rms-documents', v_res_mem_own_path, 'res-member.pdf', 'application/pdf', 512, v_member_uid)
  RETURNING id INTO v_res_mem_file_id;

  INSERT INTO public.files (bucket, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  VALUES ('rms-documents', v_res_adm_own_path, 'res-admin.pdf', 'application/pdf', 512, v_admin_uid)
  RETURNING id INTO v_res_adm_file_id;

  INSERT INTO public.documents (period_id, title, category, description, owner_id, visibility, status, file_id) VALUES
    (v_period_id, 'STORAGE-TEST-MEMBERS',        'policy', 'non-restricted', v_owner_id,   'members',    'active', v_pub_file_id),
    (v_period_id, 'STORAGE-TEST-RESTRICTED',     'policy', 'restricted',     v_owner_id,   'restricted', 'active', v_res_file_id),
    (v_period_id, 'STORAGE-TEST-RES-MEM-OWNED',  'policy', 'restricted',     v_member_uid, 'restricted', 'active', v_res_mem_file_id),
    (v_period_id, 'STORAGE-TEST-RES-ADM-OWNED',  'policy', 'restricted',     v_admin_uid,  'restricted', 'active', v_res_adm_file_id);

  PERFORM set_config('app.st_pub_path',         v_pub_path, true);
  PERFORM set_config('app.st_res_path',         v_res_path, true);
  PERFORM set_config('app.st_res_mem_own_path', v_res_mem_own_path, true);
  PERFORM set_config('app.st_res_adm_own_path', v_res_adm_own_path, true);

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

-- 1. Authenticated role matrix + owner bypass tests
SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_pub_path         text := current_setting('app.st_pub_path');
  v_res_path         text := current_setting('app.st_res_path');
  v_res_mem_own_path text := current_setting('app.st_res_mem_own_path');
  v_res_adm_own_path text := current_setting('app.st_res_adm_own_path');
  v_rec              record;
  v_uid              uuid;
  v_pub_cnt          integer;
  v_res_cnt          integer;
  v_own_cnt          integer;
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

  -- Explicit Owner Bypass Test A: Ordinary Member who owns a restricted document MUST be DENIED
  v_uid := current_setting('app.st_u_member')::uuid;
  PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_own_cnt FROM storage.objects WHERE bucket_id = 'rms-documents' AND name = v_res_mem_own_path;
  ASSERT v_own_cnt = 0, 'BYPASS FAILED: Ordinary Member owner must NOT read restricted storage object';
  SELECT count(*) INTO v_own_cnt FROM public.documents WHERE title = 'STORAGE-TEST-RES-MEM-OWNED';
  ASSERT v_own_cnt = 0, 'BYPASS FAILED: Ordinary Member owner must NOT read restricted document row';

  -- Explicit Owner Bypass Test B: Super Admin who owns a restricted document MUST be DENIED
  v_uid := current_setting('app.st_u_admin')::uuid;
  PERFORM set_config('request.jwt.claim.sub', v_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uid::text, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO v_own_cnt FROM storage.objects WHERE bucket_id = 'rms-documents' AND name = v_res_adm_own_path;
  ASSERT v_own_cnt = 0, 'BYPASS FAILED: Super Admin owner must NOT read restricted storage object';
  SELECT count(*) INTO v_own_cnt FROM public.documents WHERE title = 'STORAGE-TEST-RES-ADM-OWNED';
  ASSERT v_own_cnt = 0, 'BYPASS FAILED: Super Admin owner must NOT read restricted document row';
END;
$$;

-- 2. Anonymous (`anon`) MUST be DENIED on rms-documents bucket
RESET ROLE;
SET LOCAL ROLE anon;

DO $$
DECLARE
  v_pub_path text := current_setting('app.st_pub_path');
  v_res_path text := current_setting('app.st_res_path');
  v_cnt      integer;
BEGIN
  SELECT count(*) INTO v_cnt FROM storage.objects WHERE bucket_id = 'rms-documents' AND name IN (v_pub_path, v_res_path);
  ASSERT v_cnt = 0, 'ANON FAILED: anonymous role must NOT read any object in rms-documents';
END;
$$;

RESET ROLE;
ROLLBACK;
