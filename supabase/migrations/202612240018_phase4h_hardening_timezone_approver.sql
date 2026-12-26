-- ============================================================================
-- Migration 0018: Phase 4H Hardening — Dynamic Timezone in rpc_issue_letter &
--                 Strict organization_settings Integrity Trigger
--
-- Note: Migration 0017 is already applied to staging (rohiseexfybcweltctks)
--       and is preserved untouched as immutable history.
-- ============================================================================

-- 1. Enforce organization_settings integrity at database level
CREATE OR REPLACE FUNCTION public.enforce_org_settings_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_tz    text;
  v_code  text;
  v_count integer;
  v_uniq  integer;
BEGIN
  IF NEW.key = 'timezone' THEN
    v_tz := pg_catalog.btrim(NEW.value #>> '{}');
    IF v_tz IS NULL OR v_tz = ''
       OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = v_tz) THEN
      RAISE EXCEPTION 'Invalid PostgreSQL timezone in organization_settings.' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF NEW.key = 'letter_approver_position_codes' THEN
    IF pg_catalog.jsonb_typeof(NEW.value) IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'letter_approver_position_codes must be a JSON array.' USING ERRCODE = '22023';
    END IF;

    SELECT count(*), count(DISTINCT val)
      INTO v_count, v_uniq
      FROM pg_catalog.jsonb_array_elements_text(NEW.value) AS t(val);

    IF v_count = 0 OR v_count > 2 OR v_count <> v_uniq THEN
      RAISE EXCEPTION 'letter_approver_position_codes must contain 1 or 2 unique approved position codes.'
        USING ERRCODE = '22023';
    END IF;

    FOR v_code IN SELECT val FROM pg_catalog.jsonb_array_elements_text(NEW.value) AS t(val)
    LOOP
      IF v_code NOT IN ('CHAIR', 'VICE_CHAIR') THEN
        RAISE EXCEPTION 'Unauthorized approver position code: %. Only Chairperson and Vice Chairperson are permitted.', v_code
          USING ERRCODE = '42501';
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_org_settings_integrity()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_org_settings_integrity ON public.organization_settings;
CREATE TRIGGER trg_org_settings_integrity
  BEFORE INSERT OR UPDATE ON public.organization_settings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_settings_integrity();

-- 2. Upgrade rpc_issue_letter(uuid) to read & validate dynamic timezone
CREATE OR REPLACE FUNCTION public.rpc_issue_letter(p_letter_id uuid)
RETURNS public.letters
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id       uuid;
  v_letter         public.letters%ROWTYPE;
  v_updated_letter public.letters%ROWTYPE;
  v_numeric_code   text;
  v_cat_format     text;
  v_period_status  text;
  v_timezone       text;
  v_local_now      timestamp;
  v_year           integer;
  v_month_num      integer;
  v_roman_months   text[] := ARRAY['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  v_roman_month    text;
  v_seq            integer;
  v_pattern        text;
  v_org_code       text;
  v_issued_number  text;
BEGIN
  IF p_letter_id IS NULL THEN
    RAISE EXCEPTION 'Letter ID is required.' USING ERRCODE = '22023';
  END IF;

  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.auth_has_permission('letters.issue') THEN
    RAISE EXCEPTION 'Insufficient permission to issue letters.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_letter FROM public.letters WHERE id = p_letter_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Letter not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_letter.status = 'issued' AND v_letter.issued_number IS NOT NULL THEN
    RETURN v_letter;
  END IF;

  IF v_letter.status IS DISTINCT FROM 'approved' OR v_letter.issued_number IS NOT NULL THEN
    RAISE EXCEPTION 'Only approved unissued letters may be issued.' USING ERRCODE = '22023';
  END IF;

  IF v_letter.direction IS DISTINCT FROM 'outgoing' THEN
    RAISE EXCEPTION 'Only outgoing letters may be issued.' USING ERRCODE = '22023';
  END IF;

  IF v_letter.subject IS NULL OR pg_catalog.btrim(v_letter.subject) = ''
     OR v_letter.recipient IS NULL OR pg_catalog.btrim(v_letter.recipient) = ''
     OR v_letter.sender IS NULL OR pg_catalog.btrim(v_letter.sender) = ''
     OR v_letter.body IS NULL OR pg_catalog.btrim(v_letter.body) = '' THEN
    RAISE EXCEPTION 'Letter is missing required content fields.' USING ERRCODE = '22023';
  END IF;

  SELECT numeric_code, number_format
    INTO v_numeric_code, v_cat_format
    FROM public.letter_categories
   WHERE code = v_letter.category_code;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid letter category.' USING ERRCODE = '22023';
  END IF;

  SELECT status INTO v_period_status FROM public.organization_periods WHERE id = v_letter.period_id;
  IF NOT FOUND OR v_period_status = 'archived' THEN
    RAISE EXCEPTION 'Letter management period is invalid or archived.' USING ERRCODE = '22023';
  END IF;

  -- Validate configured timezone against pg_timezone_names BEFORE sequence allocation (fail-closed)
  SELECT pg_catalog.btrim(value #>> '{}')
    INTO v_timezone
    FROM public.organization_settings
   WHERE key = 'timezone';

  IF v_timezone IS NULL OR v_timezone = ''
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = v_timezone) THEN
    RAISE EXCEPTION 'Invalid or unconfigured timezone in organization_settings.' USING ERRCODE = '22023';
  END IF;

  IF v_cat_format IS NOT NULL AND pg_catalog.btrim(v_cat_format) <> '' THEN
    v_pattern := pg_catalog.btrim(v_cat_format);
  ELSE
    SELECT value #>> '{}' INTO v_pattern
      FROM public.organization_settings
     WHERE key = 'letter_number_format';
  END IF;

  IF v_pattern IS NULL OR pg_catalog.btrim(v_pattern) = ''
     OR pg_catalog.strpos(v_pattern, '{seq}') = 0
     OR pg_catalog.strpos(v_pattern, '{year}') = 0 THEN
    RAISE EXCEPTION 'letter_number_format is not configured or missing required {seq} and {year} placeholders.'
      USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.regexp_replace(
       v_pattern,
       '\{(code|category|numeric_code|num|seq|org|month|year|suffix)\}',
       '',
       'g'
     ) ~ '\{[^}]*\}' THEN
    RAISE EXCEPTION 'letter_number_format contains unsupported placeholder(s).'
      USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(NULLIF(pg_catalog.btrim(value #>> '{}'), ''), 'RBK-TUS')
    INTO v_org_code
    FROM public.organization_settings
   WHERE key = 'organization_code';
  v_org_code := COALESCE(v_org_code, 'RBK-TUS');

  v_local_now   := pg_catalog.now() AT TIME ZONE v_timezone;
  v_year        := EXTRACT(YEAR FROM v_local_now)::integer;
  v_month_num   := EXTRACT(MONTH FROM v_local_now)::integer;
  v_roman_month := v_roman_months[v_month_num];

  INSERT INTO public.letter_sequences (year, category_code, last_number, last_issued_letter_id, last_issued_xid)
  VALUES (v_year, v_letter.category_code, 1, v_letter.id, pg_catalog.pg_current_xact_id())
  ON CONFLICT (year, category_code)
  DO UPDATE SET
    last_number           = public.letter_sequences.last_number + 1,
    last_issued_letter_id = v_letter.id,
    last_issued_xid       = pg_catalog.pg_current_xact_id()
  RETURNING last_number INTO v_seq;

  v_issued_number := v_pattern;
  v_issued_number := pg_catalog.replace(v_issued_number, '{code}', v_numeric_code);
  v_issued_number := pg_catalog.replace(v_issued_number, '{category}', v_letter.category_code);
  v_issued_number := pg_catalog.replace(v_issued_number, '{numeric_code}', v_numeric_code);
  v_issued_number := pg_catalog.replace(v_issued_number, '{num}', v_numeric_code);
  v_issued_number := pg_catalog.replace(v_issued_number, '{seq}', pg_catalog.lpad(v_seq::text, 3, '0'));
  v_issued_number := pg_catalog.replace(v_issued_number, '{org}', v_org_code);
  v_issued_number := pg_catalog.replace(v_issued_number, '{month}', v_roman_month);
  v_issued_number := pg_catalog.replace(v_issued_number, '{year}', v_year::text);
  v_issued_number := pg_catalog.replace(v_issued_number, '{suffix}', '');

  IF v_issued_number IS NULL OR pg_catalog.btrim(v_issued_number) = '' OR v_issued_number ~ '\{[^}]*\}' THEN
    RAISE EXCEPTION 'Generated letter number is empty or contains unresolved placeholders.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (SELECT 1 FROM public.letters WHERE issued_number = v_issued_number) THEN
    RAISE EXCEPTION 'Generated letter number already exists; sequence requires adjustment.' USING ERRCODE = '23505';
  END IF;

  UPDATE public.letters
     SET status        = 'issued',
         issued_number = v_issued_number,
         issued_year   = v_year,
         sequence_no   = v_seq
   WHERE id = v_letter.id
   RETURNING * INTO v_updated_letter;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data)
  VALUES (
    v_actor_id,
    'letters.issued',
    'letters',
    v_updated_letter.id,
    pg_catalog.jsonb_build_object('status', v_letter.status, 'issued_number', v_letter.issued_number),
    pg_catalog.jsonb_build_object(
      'status', v_updated_letter.status,
      'issued_number', v_updated_letter.issued_number,
      'issued_year', v_updated_letter.issued_year,
      'sequence_no', v_updated_letter.sequence_no,
      'timezone', v_timezone
    )
  );

  RETURN v_updated_letter;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_issue_letter(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_issue_letter(uuid) TO authenticated;
