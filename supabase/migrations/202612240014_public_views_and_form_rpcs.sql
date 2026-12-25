-- ============================================================================
-- Migration 0014: Public security_barrier Views & Server-Gated Public RPCs
-- Batch 2 — Local Implementation Only
--
-- Security Design (Phase 4A.4):
--   - 7 `public_*` views with `security_barrier = true` expose ONLY vetted
--     public fields to `anon` and `authenticated`; base tables remain
--     completely revoked from `anon`.
--   - `rpc_public_register_applicant` and `rpc_public_submit_contact` are
--     strictly `service_role`-only so callers CANNOT bypass Next.js Route
--     Handler rate limiting / anti-automation checks.
-- ============================================================================

-- 1. Public Divisions
CREATE OR REPLACE VIEW public.public_divisions WITH (security_barrier = true) AS
SELECT id, slug, code, name, tagline, description, responsibilities, expertise, sort_order
  FROM public.divisions
 WHERE is_active = true;

-- 2. Public Events
CREATE OR REPLACE VIEW public.public_events WITH (security_barrier = true) AS
SELECT id, slug, title, description, type, location, is_online, starts_at, ends_at, status, division_id
  FROM public.events
 WHERE is_public = true
   AND status IN ('planned', 'ongoing', 'completed');

-- 3. Public News Articles
CREATE OR REPLACE VIEW public.public_news WITH (security_barrier = true) AS
SELECT id, slug, title, excerpt, body, category, featured, cover_file_id, published_at, created_at
  FROM public.news_articles
 WHERE status = 'published';

-- 4. Public Achievements
CREATE OR REPLACE VIEW public.public_achievements WITH (security_barrier = true) AS
SELECT id, slug, title, competition_name, category, level, result, year, team_name, division_id, description
  FROM public.achievements
 WHERE status = 'published';

-- 5. Public Recruitment Batches (never exposes applicant PII or internal scoring weights)
CREATE OR REPLACE VIEW public.public_recruitment_batches WITH (security_barrier = true) AS
SELECT id, period_id, name, status, created_at
  FROM public.recruitment_batches
 WHERE status IN ('announced_not_open', 'open');

-- 6. Public Active Management Period
CREATE OR REPLACE VIEW public.public_organization_periods WITH (security_barrier = true) AS
SELECT id, name, starts_on, ends_on, status
  FROM public.organization_periods
 WHERE is_current = true;

-- 7. Public Organizational Positions (titles & hierarchy only; zero member PII)
CREATE OR REPLACE VIEW public.public_org_positions WITH (security_barrier = true) AS
SELECT pos.id, pos.period_id, pos.code, pos.title, pos.parent_position_id, pos.division_id, pos.sort_order
  FROM public.org_positions pos
  JOIN public.organization_periods op ON op.id = pos.period_id
 WHERE op.is_current = true
   AND op.status = 'active';

-- Grant SELECT strictly on the 7 public views (base tables remain revoked from anon)
GRANT SELECT ON
  public.public_divisions,
  public.public_events,
  public.public_news,
  public.public_achievements,
  public.public_recruitment_batches,
  public.public_organization_periods,
  public.public_org_positions
TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- Server-Gated Public Form RPCs (service_role ONLY)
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
  v_id uuid;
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

  IF NOT EXISTS (
    SELECT 1 FROM public.recruitment_batches WHERE id = p_batch_id AND status = 'open'
  ) THEN
    RAISE EXCEPTION 'Recruitment batch is not open for registration.' USING ERRCODE = '22023';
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

CREATE OR REPLACE FUNCTION public.rpc_public_submit_contact(
  p_full_name    text,
  p_email        text,
  p_organization text,
  p_topic        text,
  p_message      text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_full_name IS NULL OR pg_catalog.btrim(p_full_name) = ''
     OR p_email IS NULL OR pg_catalog.btrim(p_email) = ''
     OR p_message IS NULL OR pg_catalog.btrim(p_message) = ''
     OR pg_catalog.char_length(p_message) > 4000
     OR p_topic NOT IN ('general', 'collaboration', 'sponsorship', 'recruitment', 'other') THEN
    RAISE EXCEPTION 'Invalid contact inquiry payload.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.contact_inquiries (
    full_name, email, organization, topic, message, status
  )
  VALUES (
    pg_catalog.btrim(p_full_name),
    pg_catalog.lower(pg_catalog.btrim(p_email)),
    NULLIF(pg_catalog.btrim(COALESCE(p_organization, '')), ''),
    p_topic,
    pg_catalog.btrim(p_message),
    'new'
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_public_submit_contact(text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_public_submit_contact(text, text, text, text, text)
  TO service_role;
