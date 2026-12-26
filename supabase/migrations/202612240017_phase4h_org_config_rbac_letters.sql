-- ============================================================================
-- Migration 0017: Phase 4H — Approved RBAC Mappings, 15 Official Letter
--                 Categories, Roman-Month Letter Numbering & CMS Audit Trail
-- LOCAL ONLY — DO NOT PUSH TO STAGING/PRODUCTION WITHOUT EXPLICIT APPROVAL
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Approved RBAC Permission Mappings (Phase 4H Official Decision)
--    - documents.read_restricted: Chairperson (ketua) & Vice Chairperson (wakil_ketua) ONLY
--    - finance.approve:           Chairperson, Vice Chairperson, Treasurer I & II (bendahara)
--    - recruitment.decide:        Chairperson & Vice Chairperson ONLY
-- ----------------------------------------------------------------------------
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p ON p.key IN ('documents.read_restricted', 'finance.approve', 'recruitment.decide')
 WHERE r.key IN ('ketua', 'wakil_ketua')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p ON p.key = 'finance.approve'
 WHERE r.key = 'bendahara'
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Official 15 Letter Categories (01..15) + Category-Specific Format Column
-- ----------------------------------------------------------------------------
ALTER TABLE public.letter_categories
  ADD COLUMN IF NOT EXISTS number_format text;

-- Update 06 (SPn) to Surat Pernyataan per official Phase 4H catalog
UPDATE public.letter_categories
   SET name = 'Surat Pernyataan'
 WHERE code = 'SPn' AND numeric_code = '06';

INSERT INTO public.letter_categories (code, numeric_code, name) VALUES
  ('SK',    '01', 'Surat Keputusan'),
  ('SU',    '02', 'Surat Undangan'),
  ('SPm',   '03', 'Surat Permohonan'),
  ('SPb',   '04', 'Surat Pemberitahuan'),
  ('SPp',   '05', 'Surat Peminjaman'),
  ('SPn',   '06', 'Surat Pernyataan'),
  ('SM',    '07', 'Surat Mandat'),
  ('ST',    '08', 'Surat Tugas'),
  ('SKet',  '09', 'Surat Keterangan'),
  ('SR',    '10', 'Surat Rekomendasi'),
  ('SB',    '11', 'Surat Balasan'),
  ('SPPD',  '12', 'Surat Perintah Perjalanan Dinas'),
  ('SRT',   '13', 'Sertifikat'),
  ('PK',    '14', 'Perjanjian Kerja'),
  ('SPeng', '15', 'Surat Pengantar')
ON CONFLICT (code) DO UPDATE
  SET numeric_code = EXCLUDED.numeric_code,
      name         = EXCLUDED.name;

-- ----------------------------------------------------------------------------
-- 3. Default Official Organization Settings (Idempotent — Never Overwrites)
-- ----------------------------------------------------------------------------
INSERT INTO public.organization_settings (key, value) VALUES
  ('organization_code',              '"RBK-TUS"'::jsonb),
  ('timezone',                       '"Asia/Jakarta"'::jsonb),
  ('letter_number_format',           '"{code}.{seq}/{org}/{month}/{year}"'::jsonb),
  ('letter_approver_position_codes', '["CHAIR","VICE_CHAIR"]'::jsonb),
  ('document_upload_config',         '{"allowedFormats":["jpg","jpeg","png","pdf","ppt"],"maxSizeMb":100,"pptxAllowed":false}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Upgrade rpc_issue_letter(uuid) for Roman Month & Category-Specific Formats
--    Preserves all Phase 4B.4.4.1 security invariants:
--      - auth.uid() & letters.issue required
--      - FOR UPDATE row lock + idempotent retry
--      - approved + outgoing only
--      - atomic annual per-category sequence allocation + collision check
--      - provenance marker (last_issued_letter_id, last_issued_xid) + audit_logs
-- ----------------------------------------------------------------------------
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

  -- Resolve category-specific format first, then global letter_number_format (fail-closed)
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

  -- Reject any unknown/unsupported {...} placeholder BEFORE allocating sequence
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

  v_year := EXTRACT(YEAR FROM pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::integer;
  v_month_num := EXTRACT(MONTH FROM pg_catalog.now() AT TIME ZONE 'Asia/Jakarta')::integer;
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
      'sequence_no', v_updated_letter.sequence_no
    )
  );

  RETURN v_updated_letter;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_issue_letter(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_issue_letter(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Atomic Audit Trail Trigger on organization_settings (CMS Changes)
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_audit_organization_settings ON public.organization_settings;
CREATE TRIGGER trg_audit_organization_settings
  AFTER INSERT OR UPDATE OR DELETE ON public.organization_settings
  FOR EACH ROW EXECUTE FUNCTION public.log_rms_table_mutation();
