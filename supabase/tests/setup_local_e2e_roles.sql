-- ============================================================================
-- Local Multi-Role E2E Fixture Setup (LOCAL SUPABASE ONLY — NEVER STAGING)
--
-- Usage (pass password via psql variable; zero passwords stored in repo):
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--     -v ON_ERROR_STOP=1 -v test_password="'YourLocalTestPass123!'" \
--     -f supabase/tests/setup_local_e2e_roles.sql
--
-- Provisions local Auth + profiles + user_roles for:
--   - applicant@local.test   (applicant — 4-key allowlist)
--   - anggota@local.test     (anggota — period/division scoped)
--   - sekretaris@local.test  (sekretaris + paired anggota)
--   - bendahara@local.test   (bendahara + paired anggota)
--   - inactive@local.test    (profiles.is_active = false)
--   - noperm@local.test      (active profile, zero roles)
-- ============================================================================

SELECT set_config('app.e2e_pw', :'test_password', false);

DO $$
DECLARE
  v_pw          text := current_setting('app.e2e_pw', true);
  v_period_id   uuid;
  v_div_id      uuid;
  v_uid         uuid;
  v_member_id   uuid;
  v_rec         record;
BEGIN
  IF v_pw IS NULL OR length(v_pw) < 8 THEN
    RAISE EXCEPTION 'Provide -v test_password="''...''" with at least 8 characters.';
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
      ('admin@local.test',      'Local Super Admin', true,  'super_admin', false),
      ('applicant@local.test',  'Local Applicant',   true,  'applicant',   false),
      ('anggota@local.test',    'Local Anggota',     true,  'anggota',     true),
      ('sekretaris@local.test', 'Local Sekretaris',  true,  'sekretaris',  true),
      ('bendahara@local.test',  'Local Bendahara',   true,  'bendahara',   true),
      ('inactive@local.test',   'Local Inactive',    false, 'anggota',     false),
      ('noperm@local.test',     'Local NoPerm',      true,  NULL,          false)
    ) AS t(email, full_name, is_active, role_key, needs_member)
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
      INSERT INTO public.member_periods (member_id, period_id, division_id, status, started_on)
      VALUES (v_member_id, v_period_id, v_div_id, 'active', CURRENT_DATE)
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
END;
$$;
