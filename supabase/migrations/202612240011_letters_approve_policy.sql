-- ============================================================================
-- Migration 0011: Letter Approval Authority, Immutable Approval Records,
--                 Workflow Guard & Atomic Status Sync (Final Remediation)
-- Phase 4B.4.4.1 — Local Implementation Only
--
-- Architecture (Single Source of Truth):
--   1. Approval and rejection happen EXCLUSIVELY via INSERT into
--      `public.letter_approvals` (no direct UPDATE policy to approved/rejected).
--   2. `enforce_letter_approval_authority()` (BEFORE INSERT on
--      `public.letter_approvals`):
--      - Overrides caller-supplied `NEW.decided_at := pg_catalog.now()` and
--        `NEW.decision_xid := pg_catalog.pg_current_xact_id()`.
--      - Locks parent `public.letters` row (`FOR UPDATE`).
--      - Requires `status = 'pending_approval'`, `letters.approve` permission,
--        active Chairperson/Vice Chairperson position in active current period
--        (`auth_is_active_letter_approver`), and non-self-approval
--        (`created_by IS DISTINCT FROM auth.uid()`).
--   3. `sync_letter_status_from_approval()` (AFTER INSERT on
--      `public.letter_approvals`):
--      - Atomically updates `public.letters.status = NEW.decision` inside the
--        trigger context (`pg_trigger_depth() >= 2`), verified against
--        `la.decision_xid = pg_catalog.pg_current_xact_id()` (PostgreSQL 15+
--        64-bit native transaction ID — unspoofable and unique per transaction).
--      - Because `letters.status` leaves `pending_approval` in the same locked
--        transaction, duplicate/contradictory decisions in the same cycle are
--        impossible, while withdrawal + resubmission starts a clean new cycle.
--   4. `prevent_letter_approval_mutation()` (BEFORE UPDATE OR DELETE on
--      `public.letter_approvals`) enforces strict append-only immutability.
--   5. `protect_letter_approval_transition()` (BEFORE UPDATE on `public.letters`):
--      - Blocks direct `pending_approval` -> `approved`/`rejected` unless
--        triggered by `sync_letter_status_from_approval()`.
--      - Protects all non-status columns during approval/rejection/withdrawal.
--      - Blocks silent edits while `status = 'pending_approval'`.
--      - Allows explicit withdrawal (`pending_approval` -> `draft`) only with
--        `letters.update`, zero content mutation, and atomic `letters.withdrawn`
--        audit log.
--      - Protects `approved` letters from direct mutation.
--
-- Scope:
--   - Does NOT modify migrations 0001–0009 or other modules.
-- ============================================================================

ALTER TABLE public.letter_approvals
  ADD COLUMN IF NOT EXISTS decision_xid xid8;

CREATE INDEX IF NOT EXISTS idx_letter_approvals_letter_xid
  ON public.letter_approvals (letter_id, decision_xid);

CREATE OR REPLACE FUNCTION public.auth_is_active_letter_approver(p_period_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_uid   uuid;
  v_codes jsonb;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL OR p_period_id IS NULL THEN
    RETURN false;
  END IF;

  -- Fail-closed if approver position codes are not configured in organization_settings
  SELECT value
    INTO v_codes
    FROM public.organization_settings
   WHERE key = 'letter_approver_position_codes';

  IF v_codes IS NULL
     OR pg_catalog.jsonb_typeof(v_codes) <> 'array'
     OR pg_catalog.jsonb_array_length(v_codes) = 0 THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
      FROM public.members m
      JOIN public.member_periods mp
        ON mp.member_id = m.id
       AND mp.period_id = p_period_id
       AND mp.status = 'active'
      JOIN public.organization_periods op
        ON op.id = mp.period_id
       AND op.is_current = true
       AND op.status = 'active'
      JOIN public.org_positions pos
        ON pos.id = mp.position_id
       AND pos.period_id = op.id
     WHERE m.profile_id = v_uid
       AND m.status = 'active'
       AND v_codes ? pos.code
  );
END;
$$;

REVOKE ALL ON FUNCTION public.auth_is_active_letter_approver(uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.auth_is_active_letter_approver(uuid)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.protect_letter_approval_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id             uuid;
  v_non_status_changed   boolean;
  v_non_issuance_changed boolean;
BEGIN
  v_actor_id := auth.uid();

  -- Whole-row comparison guarantees zero missed columns (including future columns)
  v_non_status_changed := (
    (pg_catalog.to_jsonb(NEW) - 'status' - 'updated_at')
    IS DISTINCT FROM
    (pg_catalog.to_jsonb(OLD) - 'status' - 'updated_at')
  );

  v_non_issuance_changed := (
    (pg_catalog.to_jsonb(NEW) - 'status' - 'issued_number' - 'issued_year' - 'sequence_no' - 'updated_at')
    IS DISTINCT FROM
    (pg_catalog.to_jsonb(OLD) - 'status' - 'issued_number' - 'issued_year' - 'sequence_no' - 'updated_at')
  );

  -- A. Pending approval -> Approved / Rejected (ONLY via nested letter_approvals
  --    trigger with a matching approval record created in this exact PostgreSQL
  --    transaction via native xid8; zero reliance on custom GUCs or timestamps)
  IF OLD.status = 'pending_approval' AND NEW.status IN ('approved', 'rejected') THEN
    IF pg_catalog.pg_trigger_depth() < 2
       OR v_actor_id IS NULL
       OR NOT public.auth_has_permission('letters.approve')
       OR NOT public.auth_is_active_letter_approver(OLD.period_id)
       OR OLD.created_by IS NOT DISTINCT FROM v_actor_id
       OR NOT EXISTS (
         SELECT 1
           FROM public.letter_approvals la
          WHERE la.letter_id    = NEW.id
            AND la.approver_id  = v_actor_id
            AND la.decision     = NEW.status
            AND la.decision_xid = pg_catalog.pg_current_xact_id()
       ) THEN
      RAISE EXCEPTION 'Direct status transition to approved/rejected is forbidden; insert into letter_approvals instead.'
        USING ERRCODE = '42501';
    END IF;

    IF v_non_status_changed
       OR NEW.issued_number IS NOT NULL
       OR NEW.issued_year IS NOT NULL
       OR NEW.sequence_no IS NOT NULL THEN
      RAISE EXCEPTION 'Only status may change during letter approval or rejection.'
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.audit_logs (
      actor_id, action, entity_type, entity_id, before_data, after_data
    )
    VALUES (
      v_actor_id,
      CASE WHEN NEW.status = 'approved' THEN 'letters.approved' ELSE 'letters.rejected' END,
      'letters',
      NEW.id,
      pg_catalog.jsonb_build_object('status', OLD.status),
      pg_catalog.jsonb_build_object('status', NEW.status)
    );
    RETURN NEW;
  END IF;

  -- B. Pending approval -> Draft (explicit withdrawal; requires letters.update + audit)
  IF OLD.status = 'pending_approval' AND NEW.status = 'draft' THEN
    IF v_actor_id IS NULL OR NOT public.auth_has_permission('letters.update') THEN
      RAISE EXCEPTION 'Insufficient permission to withdraw a pending letter.'
        USING ERRCODE = '42501';
    END IF;

    IF v_non_status_changed THEN
      RAISE EXCEPTION 'Letter content and metadata cannot be modified while withdrawing to draft.'
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.audit_logs (
      actor_id, action, entity_type, entity_id, before_data, after_data
    )
    VALUES (
      v_actor_id,
      'letters.withdrawn',
      'letters',
      NEW.id,
      pg_catalog.jsonb_build_object('status', OLD.status),
      pg_catalog.jsonb_build_object('status', NEW.status)
    );
    RETURN NEW;
  END IF;

  -- C. Block silent content/metadata edits while status remains pending_approval
  IF OLD.status = 'pending_approval' AND NEW.status = 'pending_approval' AND v_non_status_changed THEN
    RAISE EXCEPTION 'Pending approval letters cannot be edited; withdraw to draft first.'
      USING ERRCODE = '22023';
  END IF;

  -- D. Protect approved letters: ONLY rpc_issue_letter() may transition
  --    approved -> issued, proven via unspoofable letter_sequences.last_issued_xid
  IF OLD.status = 'approved' THEN
    IF NEW.status IS DISTINCT FROM 'issued' THEN
      RAISE EXCEPTION 'Approved letters cannot be modified directly.'
        USING ERRCODE = '22023';
    END IF;

    IF v_actor_id IS NULL
       OR NOT public.auth_has_permission('letters.issue')
       OR v_non_issuance_changed
       OR NEW.issued_number IS NULL
       OR NEW.issued_year IS NULL
       OR NEW.sequence_no IS NULL
       OR NOT EXISTS (
         SELECT 1
           FROM public.letter_sequences ls
          WHERE ls.year                  = NEW.issued_year
            AND ls.category_code         = OLD.category_code
            AND ls.last_number           = NEW.sequence_no
            AND ls.last_issued_letter_id = OLD.id
            AND ls.last_issued_xid       = pg_catalog.pg_current_xact_id()
       ) THEN
      RAISE EXCEPTION 'Direct transition from approved to issued is forbidden; use rpc_issue_letter().'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- E. Protect final letters (issued, archived, void) via whole-row comparison:
  --    - issued: only status (-> archived/void), signature_status, and updated_at may change
  --      (protects period_id, created_by, created_at, issuance fields, content, and future columns)
  --    - archived / void: completely immutable (except system updated_at)
  IF OLD.status IN ('issued', 'archived', 'void') THEN
    IF OLD.status IN ('archived', 'void') THEN
      IF (pg_catalog.to_jsonb(NEW) - 'updated_at')
         IS DISTINCT FROM
         (pg_catalog.to_jsonb(OLD) - 'updated_at') THEN
        RAISE EXCEPTION 'Archived and void letters are completely immutable.'
          USING ERRCODE = '22023';
      END IF;
    ELSE
      IF NEW.status NOT IN ('issued', 'archived', 'void') THEN
        RAISE EXCEPTION 'Invalid status transition from issued letter.'
          USING ERRCODE = '22023';
      END IF;
      IF (pg_catalog.to_jsonb(NEW) - 'status' - 'signature_status' - 'updated_at')
         IS DISTINCT FROM
         (pg_catalog.to_jsonb(OLD) - 'status' - 'signature_status' - 'updated_at') THEN
        RAISE EXCEPTION 'Issued letters are immutable; only status (archived/void) and signature_status may change.'
          USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_letter_approval_transition()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_letters_protect_approval
  BEFORE UPDATE ON public.letters
  FOR EACH ROW EXECUTE FUNCTION public.protect_letter_approval_transition();

CREATE OR REPLACE FUNCTION public.enforce_letter_approval_authority()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_letter   public.letters%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();

  IF v_actor_id IS NULL OR NEW.approver_id IS DISTINCT FROM v_actor_id THEN
    RAISE EXCEPTION 'Approver identity must match the authenticated user.'
      USING ERRCODE = '42501';
  END IF;

  -- Never trust caller-supplied decided_at or decision_xid; enforce server values
  NEW.decided_at   := pg_catalog.now();
  NEW.decision_xid := pg_catalog.pg_current_xact_id();

  -- Lock parent letter row to serialize concurrent decisions in the same cycle
  SELECT *
    INTO v_letter
    FROM public.letters
   WHERE id = NEW.letter_id
     FOR UPDATE;

  IF NOT FOUND OR v_letter.status IS DISTINCT FROM 'pending_approval' THEN
    RAISE EXCEPTION 'Approval records may only be created for pending_approval letters.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT public.auth_has_permission('letters.approve')
     OR NOT public.auth_is_active_letter_approver(v_letter.period_id) THEN
    RAISE EXCEPTION 'Only the active Chairperson or Vice Chairperson may record letter approvals.'
      USING ERRCODE = '42501';
  END IF;

  IF v_letter.created_by IS NOT DISTINCT FROM v_actor_id THEN
    RAISE EXCEPTION 'Letter creators cannot approve or reject their own letters.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_letter_approval_authority()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_letter_approvals_enforce_authority
  BEFORE INSERT ON public.letter_approvals
  FOR EACH ROW EXECUTE FUNCTION public.enforce_letter_approval_authority();

CREATE OR REPLACE FUNCTION public.sync_letter_status_from_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  UPDATE public.letters
     SET status = NEW.decision
   WHERE id = NEW.letter_id
     AND status = 'pending_approval';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Letter is no longer pending approval.'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_letter_status_from_approval()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_letter_approvals_sync_status
  AFTER INSERT ON public.letter_approvals
  FOR EACH ROW EXECUTE FUNCTION public.sync_letter_status_from_approval();

CREATE OR REPLACE FUNCTION public.prevent_letter_approval_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Letter approval records are immutable and cannot be modified or deleted.'
    USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_letter_approval_mutation()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER trg_letter_approvals_immutable
  BEFORE UPDATE OR DELETE ON public.letter_approvals
  FOR EACH ROW EXECUTE FUNCTION public.prevent_letter_approval_mutation();
