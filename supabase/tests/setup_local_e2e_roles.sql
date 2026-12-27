-- ============================================================================
-- Local Multi-Role E2E Fixture Setup (LOCAL SUPABASE ONLY — NEVER STAGING)
--
-- Usage (pass password via psql variable; zero passwords stored in repo):
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--     -v ON_ERROR_STOP=1 -v test_password=LocalTest1234 \
--     -f supabase/tests/setup_local_e2e_roles.sql
--
-- Provisions idempotent local Auth + profiles + org_positions + user_roles for
-- all 15 Phase 2 RBAC Hierarchy categories (plus backward-compat aliases):
--   1.  chair@local.test       (Chairperson — ketua + anggota, CHAIR)
--   2.  vicechair@local.test   (Vice Chairperson — wakil_ketua + anggota, VICE_CHAIR)
--   3.  secretary1@local.test  (Secretary I — sekretaris + anggota, SEC_1)
--   4.  secretary2@local.test  (Secretary II — sekretaris + anggota, SEC_2)
--   5.  treasurer1@local.test  (Treasurer I — bendahara + anggota, TREAS_1)
--   6.  treasurer2@local.test  (Treasurer II — bendahara + anggota, TREAS_2)
--   7.  cominfo@local.test     (Cominfo Manager — koordinator_divisi + anggota, MGR_COMINFO)
--   8.  software@local.test    (Software Manager — koordinator_divisi + anggota, MGR_SW)
--   9.  mechanical@local.test  (Mechanical Manager — koordinator_divisi + anggota, MGR_MECH)
--   10. electrical@local.test  (Electrical Manager — koordinator_divisi + anggota, MGR_ELEC)
--   11. anggota@local.test     (Division Member — anggota)
--   12. applicant@local.test   (Applicant — applicant 4-key allowlist)
--   13. noperm@local.test      (Active profile, zero roles)
--   14. inactive@local.test    (profiles.is_active = false)
--   15. admin@local.test       (Super Admin — super_admin, non-member, active)
-- ============================================================================

SELECT set_config('app.e2e_pw', :'test_password', false);

DO $$
DECLARE
  v_pw          text := current_setting('app.e2e_pw', true);
  v_period_id   uuid;
  v_div_id      uuid;
  v_uid         uuid;
  v_member_id   uuid;
  v_pos_id      uuid;
  v_file_id     uuid;
  v_rec         record;
BEGIN
  IF v_pw IS NULL OR length(v_pw) < 8 THEN
    RAISE EXCEPTION 'Provide -v test_password=... with at least 8 characters.';
  END IF;

  -- Ensure an active current period & division exist for local E2E pairing
  SELECT id INTO v_period_id FROM public.organization_periods WHERE is_current = true LIMIT 1;
  IF v_period_id IS NULL THEN
    INSERT INTO public.organization_periods (name, starts_on, ends_on, status, is_current)
    VALUES ('Local E2E 2026/2027', DATE '2026-09-01', DATE '2027-08-31', 'active', true)
    RETURNING id INTO v_period_id;
  END IF;

  SELECT id INTO v_div_id FROM public.divisions WHERE is_active = true LIMIT 1;
  IF v_div_id IS NULL THEN
    INSERT INTO public.divisions (slug, code, name, tagline, description, is_active, sort_order)
    VALUES ('local-software', 'SW', 'Software (Local)', 'Local E2E', 'Local E2E division', true, 1)
    RETURNING id INTO v_div_id;
  END IF;

  FOR v_rec IN
    SELECT * FROM (VALUES
      ('admin@local.test',      'Local Super Admin',            true,  'super_admin',        false, NULL,          NULL),
      ('chair@local.test',      'Local Chairperson',            true,  'ketua',              true,  'CHAIR',       'Chairperson'),
      ('vicechair@local.test',  'Local Vice Chairperson',       true,  'wakil_ketua',        true,  'VICE_CHAIR',  'Vice Chairperson'),
      ('secretary1@local.test', 'Local Secretary I',            true,  'sekretaris',         true,  'SEC_1',       'Secretary I'),
      ('secretary2@local.test', 'Local Secretary II',           true,  'sekretaris',         true,  'SEC_2',       'Secretary II'),
      ('treasurer1@local.test', 'Local Treasurer I',            true,  'bendahara',          true,  'TREAS_1',     'Treasurer I'),
      ('treasurer2@local.test', 'Local Treasurer II',           true,  'bendahara',          true,  'TREAS_2',     'Treasurer II'),
      ('cominfo@local.test',    'Local Cominfo Manager',        true,  'koordinator_divisi', true,  'MGR_COMINFO', 'Communications & Information Manager'),
      ('software@local.test',   'Local Software Manager',       true,  'koordinator_divisi', true,  'MGR_SW',      'Software Manager'),
      ('mechanical@local.test', 'Local Mechanical Manager',     true,  'koordinator_divisi', true,  'MGR_MECH',    'Mechanical Manager'),
      ('electrical@local.test', 'Local Electrical Manager',     true,  'koordinator_divisi', true,  'MGR_ELEC',    'Electrical Manager'),
      ('anggota@local.test',    'Local Anggota',                true,  'anggota',            true,  NULL,          NULL),
      ('applicant@local.test',  'Local Applicant',              true,  'applicant',          false, NULL,          NULL),
      ('inactive@local.test',   'Local Inactive',               false, 'anggota',            false, NULL,          NULL),
      ('noperm@local.test',     'Local NoPerm',                 true,  NULL,                 false, NULL,          NULL),
      -- Backward-compat aliases for phase4d-rbac-acceptance.spec.ts
      ('sekretaris@local.test', 'Local Sekretaris (Alias)',     true,  'sekretaris',         true,  NULL,          NULL),
      ('bendahara@local.test',  'Local Bendahara (Alias)',      true,  'bendahara',          true,  NULL,          NULL)
    ) AS t(email, full_name, is_active, role_key, needs_member, pos_code, pos_title)
  LOOP
    SELECT id INTO v_uid FROM auth.users WHERE email = v_rec.email;
    IF v_uid IS NULL THEN
      v_uid := gen_random_uuid();
      INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, confirmation_token, recovery_token,
        email_change_token_new, email_change,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at
      )
      VALUES (
        '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
        v_rec.email, extensions.crypt(v_pw, extensions.gen_salt('bf')),
        now(), '', '', '', '',
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', v_rec.full_name), now(), now()
      );
      INSERT INTO auth.identities (
        id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
      )
      VALUES (
        gen_random_uuid(), v_uid, v_uid::text,
        jsonb_build_object('sub', v_uid::text, 'email', v_rec.email),
        'email', now(), now(), now()
      );
    ELSE
      UPDATE auth.users
         SET encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf')),
             email_confirmed_at = COALESCE(email_confirmed_at, now()),
             confirmation_token = COALESCE(confirmation_token, ''),
             recovery_token = COALESCE(recovery_token, ''),
             email_change_token_new = COALESCE(email_change_token_new, ''),
             email_change = COALESCE(email_change, '')
       WHERE id = v_uid;
    END IF;

    INSERT INTO public.profiles (id, full_name, email, is_active)
    VALUES (v_uid, v_rec.full_name, v_rec.email, v_rec.is_active)
    ON CONFLICT (id) DO UPDATE SET is_active = EXCLUDED.is_active;

    IF v_rec.needs_member THEN
      INSERT INTO public.members (profile_id, member_no, joined_period_id, status)
      VALUES (v_uid, 'LOCAL-' || substr(v_uid::text, 1, 8), v_period_id, 'active')
      ON CONFLICT (profile_id) DO NOTHING;

      SELECT id INTO v_member_id FROM public.members WHERE profile_id = v_uid;

      IF v_rec.pos_code IS NOT NULL THEN
        INSERT INTO public.org_positions (period_id, code, title)
        VALUES (v_period_id, v_rec.pos_code, v_rec.pos_title)
        ON CONFLICT (period_id, code) DO NOTHING;

        SELECT id INTO v_pos_id FROM public.org_positions
         WHERE period_id = v_period_id AND code = v_rec.pos_code;
      ELSE
        v_pos_id := NULL;
      END IF;

      INSERT INTO public.member_periods (member_id, period_id, division_id, position_id, status, started_on)
      VALUES (v_member_id, v_period_id, v_div_id, v_pos_id, 'active', CURRENT_DATE)
      ON CONFLICT DO NOTHING;

      -- Pair with anggota role on same period (required by Migration 0015 Option B)
      INSERT INTO public.user_roles (user_id, role_id, period_id, division_id)
      SELECT v_uid, id, v_period_id, v_div_id FROM public.roles WHERE key = 'anggota'
      ON CONFLICT DO NOTHING;
    END IF;

    IF v_rec.role_key IS NOT NULL AND v_rec.role_key <> 'anggota' THEN
      INSERT INTO public.user_roles (user_id, role_id, period_id, division_id)
      SELECT v_uid, id,
             CASE WHEN v_rec.role_key IN ('super_admin', 'applicant') THEN NULL ELSE v_period_id END,
             CASE WHEN v_rec.role_key IN ('super_admin', 'applicant') THEN NULL ELSE v_div_id END
        FROM public.roles WHERE key = v_rec.role_key
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  -- Seed 2 disposable local documents (owned by chair@local.test, not admin@local.test)
  SELECT id INTO v_uid FROM auth.users WHERE email = 'chair@local.test';
  INSERT INTO public.files (bucket, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  VALUES ('rms-documents', 'local-e2e/sample.pdf', 'local-e2e-sample.pdf', 'application/pdf', 1024, v_uid)
  ON CONFLICT (bucket, storage_path) DO NOTHING;
  SELECT id INTO v_file_id FROM public.files WHERE bucket = 'rms-documents' AND storage_path = 'local-e2e/sample.pdf';

  IF NOT EXISTS (SELECT 1 FROM public.documents WHERE title = 'LOCAL-E2E-MEMBERS-DOC') THEN
    INSERT INTO public.documents (period_id, title, category, description, owner_id, visibility, status, file_id)
    VALUES (v_period_id, 'LOCAL-E2E-MEMBERS-DOC', 'policy', 'Disposable local E2E members doc', v_uid, 'members', 'active', v_file_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.documents WHERE title = 'LOCAL-E2E-RESTRICTED-DOC') THEN
    INSERT INTO public.documents (period_id, title, category, description, owner_id, visibility, status, file_id)
    VALUES (v_period_id, 'LOCAL-E2E-RESTRICTED-DOC', 'policy', 'Disposable local E2E restricted doc', v_uid, 'restricted', 'active', v_file_id);
  ELSE
    UPDATE public.documents SET owner_id = v_uid WHERE title = 'LOCAL-E2E-RESTRICTED-DOC';
  END IF;
END;
$$;
