-- ============================================================================
-- Migration 0013: Transactional RPCs — Inventory, Recruitment & Periods
-- Batch 2 — Local Implementation Only
--
-- RPCs Implemented:
--   1. public.rpc_borrow_item(...)        — atomic stock decrement + loan + audit
--   2. public.rpc_return_item(...)        — atomic restock (no double-restock) + audit
--   3. public.rpc_transfer_applicant(...) — accepted applicant -> official member + period + role + audit
--   4. public.rpc_activate_period(...)    — atomic active period switch + audit
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Inventory: Borrow Item
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_borrow_item(
  p_item_id            uuid,
  p_quantity           integer,
  p_borrower_member_id uuid,
  p_purpose            text,
  p_due_at             timestamptz
)
RETURNS public.inventory_loans
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_item     public.inventory_items%ROWTYPE;
  v_loan     public.inventory_loans%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.auth_has_permission('inventory.update') THEN
    RAISE EXCEPTION 'Insufficient permission to borrow inventory.' USING ERRCODE = '42501';
  END IF;

  IF p_item_id IS NULL OR p_borrower_member_id IS NULL OR p_due_at IS NULL
     OR p_quantity IS NULL OR p_quantity <= 0
     OR p_purpose IS NULL OR pg_catalog.btrim(p_purpose) = '' THEN
    RAISE EXCEPTION 'Invalid borrow parameters.' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.members WHERE id = p_borrower_member_id AND status = 'active') THEN
    RAISE EXCEPTION 'Borrower must be an active member.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_item FROM public.inventory_items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory item not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_item.condition IN ('damaged', 'under_maintenance') THEN
    RAISE EXCEPTION 'Inventory item is not available for borrowing.' USING ERRCODE = '22023';
  END IF;

  IF v_item.quantity_available < p_quantity THEN
    RAISE EXCEPTION 'Insufficient available stock.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.inventory_items
     SET quantity_available = quantity_available - p_quantity,
         condition = CASE WHEN quantity_available - p_quantity = 0 THEN 'borrowed' ELSE condition END
   WHERE id = v_item.id;

  INSERT INTO public.inventory_loans (
    item_id, quantity, borrower_member_id, purpose, due_at, status
  )
  VALUES (
    v_item.id, p_quantity, p_borrower_member_id, pg_catalog.btrim(p_purpose), p_due_at, 'borrowed'
  )
  RETURNING * INTO v_loan;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data)
  VALUES (
    v_actor_id,
    'inventory.borrowed',
    'inventory_loans',
    v_loan.id,
    pg_catalog.jsonb_build_object('quantity_available', v_item.quantity_available),
    pg_catalog.jsonb_build_object(
      'item_id', v_item.id,
      'quantity', p_quantity,
      'borrower_member_id', p_borrower_member_id,
      'quantity_available', v_item.quantity_available - p_quantity
    )
  );

  RETURN v_loan;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_borrow_item(uuid, integer, uuid, text, timestamptz)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_borrow_item(uuid, integer, uuid, text, timestamptz)
  TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Inventory: Return Item (Prevents Double-Restocking)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_return_item(
  p_loan_id             uuid,
  p_condition_on_return text DEFAULT 'available'
)
RETURNS public.inventory_loans
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_loan     public.inventory_loans%ROWTYPE;
  v_item     public.inventory_items%ROWTYPE;
  v_updated  public.inventory_loans%ROWTYPE;
  v_new_qty  integer;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.auth_has_permission('inventory.update') THEN
    RAISE EXCEPTION 'Insufficient permission to return inventory.' USING ERRCODE = '42501';
  END IF;

  IF p_loan_id IS NULL THEN
    RAISE EXCEPTION 'loan_id is required.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_loan FROM public.inventory_loans WHERE id = p_loan_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory loan not found.' USING ERRCODE = 'P0002';
  END IF;

  -- Idempotent / no double-restocking protection
  IF v_loan.status = 'returned' THEN
    RETURN v_loan;
  END IF;

  SELECT * INTO v_item FROM public.inventory_items WHERE id = v_loan.item_id FOR UPDATE;

  v_new_qty := LEAST(v_item.quantity_total, v_item.quantity_available + v_loan.quantity);

  UPDATE public.inventory_items
     SET quantity_available = v_new_qty,
         condition = CASE
           WHEN p_condition_on_return IN ('damaged', 'under_maintenance') THEN p_condition_on_return
           ELSE 'available'
         END
   WHERE id = v_item.id;

  UPDATE public.inventory_loans
     SET status = 'returned',
         returned_at = pg_catalog.now(),
         condition_on_return = COALESCE(p_condition_on_return, 'available')
   WHERE id = v_loan.id
   RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data)
  VALUES (
    v_actor_id,
    'inventory.returned',
    'inventory_loans',
    v_updated.id,
    pg_catalog.jsonb_build_object('status', v_loan.status, 'quantity_available', v_item.quantity_available),
    pg_catalog.jsonb_build_object('status', v_updated.status, 'quantity_available', v_new_qty)
  );

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_return_item(uuid, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_return_item(uuid, text)
  TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Recruitment: Transfer Accepted Applicant -> Official Member
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_transfer_applicant(
  p_applicant_id uuid,
  p_member_no    text,
  p_division_id  uuid DEFAULT NULL
)
RETURNS public.members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id   uuid;
  v_app        public.recruitment_applicants%ROWTYPE;
  v_batch      public.recruitment_batches%ROWTYPE;
  v_member     public.members%ROWTYPE;
  v_div_id     uuid;
  v_role_id    uuid;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.auth_has_permission('recruitment.decide') THEN
    RAISE EXCEPTION 'Insufficient permission to transfer applicants.' USING ERRCODE = '42501';
  END IF;

  IF p_applicant_id IS NULL OR p_member_no IS NULL OR pg_catalog.btrim(p_member_no) = '' THEN
    RAISE EXCEPTION 'Applicant ID and member_no are required.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_app FROM public.recruitment_applicants WHERE id = p_applicant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Applicant not found.' USING ERRCODE = 'P0002';
  END IF;

  -- Idempotent retry: return existing member if already transferred
  IF v_app.transferred_member_id IS NOT NULL THEN
    SELECT * INTO v_member FROM public.members WHERE id = v_app.transferred_member_id;
    RETURN v_member;
  END IF;

  IF v_app.decision IS DISTINCT FROM 'accepted' OR v_app.stage IS DISTINCT FROM 'accepted' THEN
    RAISE EXCEPTION 'Only officially accepted applicants may be transferred to members.' USING ERRCODE = '22023';
  END IF;

  IF v_app.profile_id IS NULL
     OR NOT public.is_active_auth_user(v_app.profile_id)
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_app.profile_id AND is_active = true) THEN
    RAISE EXCEPTION 'Accepted applicant must have a linked active Auth account and profile before transfer.'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_batch FROM public.recruitment_batches WHERE id = v_app.batch_id;
  v_div_id := COALESCE(p_division_id, v_app.preferred_division_id);

  INSERT INTO public.members (profile_id, member_no, joined_period_id, status)
  VALUES (v_app.profile_id, pg_catalog.btrim(p_member_no), v_batch.period_id, 'active')
  RETURNING * INTO v_member;

  INSERT INTO public.member_periods (member_id, period_id, division_id, status, started_on)
  VALUES (v_member.id, v_batch.period_id, v_div_id, 'active', CURRENT_DATE);

  SELECT id INTO v_role_id FROM public.roles WHERE key = 'anggota';
  IF v_role_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role_id, period_id, division_id, granted_by)
    VALUES (v_app.profile_id, v_role_id, v_batch.period_id, v_div_id, v_actor_id)
    ON CONFLICT DO NOTHING;
  END IF;

  UPDATE public.recruitment_applicants
     SET transferred_member_id = v_member.id
   WHERE id = v_app.id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data)
  VALUES (
    v_actor_id,
    'recruitment.transferred',
    'recruitment_applicants',
    v_app.id,
    pg_catalog.jsonb_build_object('transferred_member_id', NULL),
    pg_catalog.jsonb_build_object('transferred_member_id', v_member.id, 'member_no', v_member.member_no, 'division_id', v_div_id)
  );

  RETURN v_member;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_transfer_applicant(uuid, text, uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_transfer_applicant(uuid, text, uuid)
  TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Organization Periods: Atomic Period Activation
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_activate_period(p_period_id uuid)
RETURNS public.organization_periods
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_target   public.organization_periods%ROWTYPE;
  v_updated  public.organization_periods%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.auth_has_permission('settings.update') THEN
    RAISE EXCEPTION 'Insufficient permission to activate management period.' USING ERRCODE = '42501';
  END IF;

  IF p_period_id IS NULL THEN
    RAISE EXCEPTION 'period_id is required.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_target FROM public.organization_periods WHERE id = p_period_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization period not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_target.is_current = true AND v_target.status = 'active' THEN
    RETURN v_target;
  END IF;

  UPDATE public.organization_periods
     SET is_current = false,
         status = CASE WHEN status = 'active' THEN 'archived' ELSE status END
   WHERE is_current = true
     AND id <> p_period_id;

  UPDATE public.organization_periods
     SET is_current = true,
         status = 'active'
   WHERE id = p_period_id
   RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data)
  VALUES (
    v_actor_id,
    'organization_periods.activated',
    'organization_periods',
    v_updated.id,
    pg_catalog.jsonb_build_object('is_current', v_target.is_current, 'status', v_target.status),
    pg_catalog.jsonb_build_object('is_current', v_updated.is_current, 'status', v_updated.status)
  );

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_activate_period(uuid)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_activate_period(uuid)
  TO authenticated;
