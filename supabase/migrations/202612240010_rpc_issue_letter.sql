-- ============================================================================
-- Migration 0010: Transactional RPC — public.rpc_issue_letter(uuid)
-- Phase 4B.4.4.1 (Security & Business-Logic Revision) — Local Only
--
-- Purpose:
--   Atomically issue an eligible outgoing organizational letter:
--   1. Enforce authenticated identity and `letters.issue` RBAC permission.
--   2. Lock the target letter row (`FOR UPDATE`).
--   3. Handle safe idempotent retry if the letter is already issued.
--   4. Validate workflow status, outgoing direction, non-NULL/non-whitespace
--      required fields, valid category, non-archived management period, and
--      presence of `letter_number_format` in `public.organization_settings`
--      (fail-closed) BEFORE touching `public.letter_sequences`.
--   5. Allocate the next annual, category-scoped sequence number atomically
--      via `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`.
--   6. Transition letter to `status = 'issued'` and record an atomic
--      `public.audit_logs` entry in the same transaction.
--
-- Scope:
--   - Implements ONLY `public.rpc_issue_letter(uuid)`.
--   - Does NOT modify migrations 0001–0009, table schemas, triggers,
--     existing functions, or RLS policies.
-- ============================================================================

ALTER TABLE public.letter_sequences
  ADD COLUMN IF NOT EXISTS last_issued_letter_id uuid,
  ADD COLUMN IF NOT EXISTS last_issued_xid xid8;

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
  v_period_status  text;
  v_year           integer;
  v_seq            integer;
  v_pattern        text;
  v_issued_number  text;
BEGIN
  -- 1. Validate input
  IF p_letter_id IS NULL THEN
    RAISE EXCEPTION 'Letter ID is required.' USING ERRCODE = '22023';
  END IF;

  -- 2. Enforce authenticated identity (never accept caller-supplied actor)
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  -- 3. Enforce exact RBAC permission
  IF NOT public.auth_has_permission('letters.issue') THEN
    RAISE EXCEPTION 'Insufficient permission to issue letters.' USING ERRCODE = '42501';
  END IF;

  -- 4. Lock target letter row to prevent concurrent duplicate issuance
  SELECT *
    INTO v_letter
    FROM public.letters
   WHERE id = p_letter_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Letter not found.' USING ERRCODE = 'P0002';
  END IF;

  -- 5. Idempotent retry protection: if already issued, return existing row
  --    without incrementing sequence or creating duplicate audit entries.
  IF v_letter.status = 'issued' AND v_letter.issued_number IS NOT NULL THEN
    RETURN v_letter;
  END IF;

  -- 6. Enforce approved-only issuance and prevent duplicate/forged numbers
  --    (draft, pending_approval, rejected, archived, and void are all rejected)
  IF v_letter.status IS DISTINCT FROM 'approved' OR v_letter.issued_number IS NOT NULL THEN
    RAISE EXCEPTION 'Only approved unissued letters may be issued.' USING ERRCODE = '22023';
  END IF;

  -- 7. Enforce outgoing direction (incoming letters must not consume org sequence)
  IF v_letter.direction IS DISTINCT FROM 'outgoing' THEN
    RAISE EXCEPTION 'Only outgoing letters may be issued.' USING ERRCODE = '22023';
  END IF;

  -- 8. Validate required letter content fields (reject NULL and whitespace-only)
  IF v_letter.subject IS NULL OR pg_catalog.btrim(v_letter.subject) = ''
     OR v_letter.recipient IS NULL OR pg_catalog.btrim(v_letter.recipient) = ''
     OR v_letter.sender IS NULL OR pg_catalog.btrim(v_letter.sender) = ''
     OR v_letter.body IS NULL OR pg_catalog.btrim(v_letter.body) = '' THEN
    RAISE EXCEPTION 'Letter is missing required content fields.' USING ERRCODE = '22023';
  END IF;

  -- 9. Validate category exists and resolve numeric_code
  SELECT numeric_code
    INTO v_numeric_code
    FROM public.letter_categories
   WHERE code = v_letter.category_code;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid letter category.' USING ERRCODE = '22023';
  END IF;

  -- 10. Validate management period exists and is not archived
  SELECT status
    INTO v_period_status
    FROM public.organization_periods
   WHERE id = v_letter.period_id;

  IF NOT FOUND OR v_period_status = 'archived' THEN
    RAISE EXCEPTION 'Letter management period is invalid or archived.' USING ERRCODE = '22023';
  END IF;

  -- 11. Resolve configurable letter number format (fail-closed if unconfigured
  --     or missing required {seq} and {year} placeholders; validated BEFORE
  --     sequence allocation so sequence is never incremented on invalid config)
  SELECT CASE
           WHEN pg_catalog.jsonb_typeof(value) = 'string'
                AND pg_catalog.btrim(value #>> '{}') <> ''
           THEN pg_catalog.btrim(value #>> '{}')
           ELSE NULL
         END
    INTO v_pattern
    FROM public.organization_settings
   WHERE key = 'letter_number_format';

  IF v_pattern IS NULL THEN
    RAISE EXCEPTION 'Letter number format (letter_number_format) is not configured.' USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.strpos(v_pattern, '{seq}') = 0
     OR pg_catalog.strpos(v_pattern, '{year}') = 0 THEN
    RAISE EXCEPTION 'Letter number format must include both {seq} and {year} placeholders.' USING ERRCODE = '22023';
  END IF;

  -- 12. Determine issuance year (WIB / Asia/Jakarta)
  v_year := EXTRACT(YEAR FROM (pg_catalog.now() AT TIME ZONE 'Asia/Jakarta'))::integer;

  -- 13. Concurrency-safe atomic sequence allocation (resets annually per category)
  --     Stamps last_issued_letter_id and native last_issued_xid (xid8) as
  --     unspoofable provenance verified by trg_letters_protect_approval.
  INSERT INTO public.letter_sequences (
    year, category_code, last_number, last_issued_letter_id, last_issued_xid
  )
  VALUES (
    v_year, v_letter.category_code, 1, v_letter.id, pg_catalog.pg_current_xact_id()
  )
  ON CONFLICT (year, category_code)
  DO UPDATE SET
    last_number           = public.letter_sequences.last_number + 1,
    last_issued_letter_id = EXCLUDED.last_issued_letter_id,
    last_issued_xid       = EXCLUDED.last_issued_xid
  RETURNING last_number INTO v_seq;

  v_issued_number := pg_catalog.btrim(
    pg_catalog.replace(
      pg_catalog.replace(
        pg_catalog.replace(
          pg_catalog.replace(v_pattern, '{seq}', pg_catalog.lpad(v_seq::text, 3, '0')),
          '{code}', v_letter.category_code
        ),
        '{num}', v_numeric_code
      ),
      '{year}', v_year::text
    )
  );

  IF v_issued_number IS NULL
     OR v_issued_number = ''
     OR pg_catalog.char_length(v_issued_number) > 120 THEN
    RAISE EXCEPTION 'Formatted letter number is empty or exceeds maximum length (120).' USING ERRCODE = '22023';
  END IF;

  -- 14. Transition letter to issued (protected thereafter by trg_letters_protect_issued)
  UPDATE public.letters
     SET status        = 'issued',
         issued_number = v_issued_number,
         issued_year   = v_year,
         sequence_no   = v_seq
   WHERE id = v_letter.id
   RETURNING * INTO v_updated_letter;

  -- 15. Record mandatory audit log entry in the same transaction
  INSERT INTO public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    before_data,
    after_data
  )
  VALUES (
    v_actor_id,
    'letters.issued',
    'letters',
    v_updated_letter.id,
    pg_catalog.jsonb_build_object(
      'status', v_letter.status,
      'issued_number', v_letter.issued_number,
      'issued_year', v_letter.issued_year,
      'sequence_no', v_letter.sequence_no
    ),
    pg_catalog.jsonb_build_object(
      'status', v_updated_letter.status,
      'issued_number', v_updated_letter.issued_number,
      'issued_year', v_updated_letter.issued_year,
      'sequence_no', v_updated_letter.sequence_no,
      'category_code', v_updated_letter.category_code,
      'period_id', v_updated_letter.period_id
    )
  );

  RETURN v_updated_letter;
END;
$$;

-- Explicit privilege hardening (remediates Supabase pg_default_acl):
-- Revoke PUBLIC, anon, and service_role; grant EXECUTE strictly to authenticated.
REVOKE ALL ON FUNCTION public.rpc_issue_letter(uuid) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_issue_letter(uuid) TO authenticated;
