-- ============================================================================
-- Executable PostgreSQL Integration Test Suite (NOT YET EXECUTED)
-- Target: public.rpc_issue_letter(uuid) & Letter Approval Authority
--
-- Required Migrations: 202612240001 through 202612240011
--
-- Usage (disposable local/staging PostgreSQL 15+ instance):
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rpc_issue_letter_integration.sql
-- ============================================================================

BEGIN;

-- 1. Seed disposable test fixtures as postgres (before switching roles)
INSERT INTO public.organization_settings (key, value)
VALUES
  ('letter_number_format', '"{seq}/{code}/{num}/ROBOTIKA-TUS/{year}"'::jsonb),
  ('letter_approver_position_codes', '["CHAIRPERSON", "VICE_CHAIRPERSON"]'::jsonb)
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

INSERT INTO public.letter_categories (code, numeric_code, name)
VALUES ('SU', '02', 'Surat Undangan')
ON CONFLICT (code) DO NOTHING;

DO $$
DECLARE
  v_perm_read    uuid;
  v_perm_update  uuid;
  v_perm_approve uuid;
  v_perm_issue   uuid;
  v_role_exec    uuid := gen_random_uuid();
  v_role_sec     uuid := gen_random_uuid();
  v_p_active     uuid := gen_random_uuid();
  v_p_old        uuid := gen_random_uuid();
  v_div          uuid := gen_random_uuid();
  v_pos_chair    uuid := gen_random_uuid();
  v_pos_vchair   uuid := gen_random_uuid();
  v_pos_sec      uuid := gen_random_uuid();
  v_pos_old_ch   uuid := gen_random_uuid();
  v_u_chair      uuid := gen_random_uuid();
  v_u_vchair     uuid := gen_random_uuid();
  v_u_sec        uuid := gen_random_uuid();
  v_u_old_chair  uuid := gen_random_uuid();
  v_m_chair      uuid := gen_random_uuid();
  v_m_vchair     uuid := gen_random_uuid();
  v_m_sec        uuid := gen_random_uuid();
  v_m_old_chair  uuid := gen_random_uuid();
  v_letter_1     uuid := gen_random_uuid();
  v_letter_arch  uuid := gen_random_uuid();
  v_approval_id  uuid;
  v_decided_at   timestamptz;
  v_issued_row   public.letters%ROWTYPE;
  v_retry_row    public.letters%ROWTYPE;
  v_snap_letter  public.letters%ROWTYPE;
  v_year         integer := EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Jakarta'))::integer;
  v_seq_before   integer;
  v_seq_after    integer;
  v_audit_before integer;
  v_audit_cnt    integer;
  v_failed       boolean;
BEGIN
  -- Permissions & Roles
  INSERT INTO public.permissions (key, description) VALUES
    ('letters.read', 'Read letters'),
    ('letters.update', 'Update letters'),
    ('letters.approve', 'Approve letters'),
    ('letters.issue', 'Issue letters')
  ON CONFLICT (key) DO NOTHING;

  SELECT id INTO v_perm_read    FROM public.permissions WHERE key = 'letters.read';
  SELECT id INTO v_perm_update  FROM public.permissions WHERE key = 'letters.update';
  SELECT id INTO v_perm_approve FROM public.permissions WHERE key = 'letters.approve';
  SELECT id INTO v_perm_issue   FROM public.permissions WHERE key = 'letters.issue';

  INSERT INTO public.roles (id, key, name) VALUES
    (v_role_exec, 'test_exec_' || left(v_role_exec::text, 8), 'Test Executive'),
    (v_role_sec,  'test_sec_'  || left(v_role_sec::text, 8),  'Test Secretary');

  INSERT INTO public.role_permissions (role_id, permission_id) VALUES
    (v_role_exec, v_perm_read), (v_role_exec, v_perm_update), (v_role_exec, v_perm_approve), (v_role_exec, v_perm_issue),
    (v_role_sec,  v_perm_read), (v_role_sec,  v_perm_update), (v_role_sec,  v_perm_approve), (v_role_sec,  v_perm_issue);

  -- Satisfy auth.users FK before inserting public.profiles
  INSERT INTO auth.users (id, email, aud, role, created_at, updated_at) VALUES
    (v_u_chair,     'chair@test.local',    'authenticated', 'authenticated', now(), now()),
    (v_u_vchair,    'vchair@test.local',   'authenticated', 'authenticated', now(), now()),
    (v_u_sec,       'sec@test.local',      'authenticated', 'authenticated', now(), now()),
    (v_u_old_chair, 'oldchair@test.local', 'authenticated', 'authenticated', now(), now());

  INSERT INTO public.profiles (id, email, full_name) VALUES
    (v_u_chair,     'chair@test.local',    'Test Chairperson'),
    (v_u_vchair,    'vchair@test.local',   'Test Vice Chairperson'),
    (v_u_sec,       'sec@test.local',      'Test Secretary'),
    (v_u_old_chair, 'oldchair@test.local', 'Former Chairperson');

  -- Periods, Division, Positions, Members
  UPDATE public.organization_periods SET is_current = false WHERE is_current = true;
  INSERT INTO public.organization_periods (id, name, starts_on, ends_on, status, is_current) VALUES
    (v_p_active, 'TEST-2027-' || left(v_p_active::text, 6), '2027-01-01', '2027-12-31', 'active', true),
    (v_p_old,    'TEST-2026-' || left(v_p_old::text, 6),    '2026-01-01', '2026-12-31', 'archived', false);

  INSERT INTO public.user_roles (user_id, role_id, period_id) VALUES
    (v_u_chair,     v_role_exec, v_p_active),
    (v_u_vchair,    v_role_exec, v_p_active),
    (v_u_sec,       v_role_sec,  v_p_active),
    (v_u_old_chair, v_role_exec, v_p_old);

  INSERT INTO public.divisions (id, slug, code, name) VALUES
    (v_div, 'test-div-' || left(v_div::text, 6), 'TDV-' || left(v_div::text, 4), 'Test Division');

  INSERT INTO public.org_positions (id, period_id, code, title) VALUES
    (v_pos_chair,  v_p_active, 'CHAIRPERSON',      'Chairperson'),
    (v_pos_vchair, v_p_active, 'VICE_CHAIRPERSON', 'Vice Chairperson'),
    (v_pos_sec,    v_p_active, 'SECRETARY',        'Secretary'),
    (v_pos_old_ch, v_p_old,    'CHAIRPERSON',      'Chairperson');

  INSERT INTO public.members (id, profile_id, member_no, joined_period_id, status) VALUES
    (v_m_chair, v_u_chair, 'TEST-CHAIR-' || left(v_m_chair::text, 8), v_p_active, 'active'),
    (v_m_vchair, v_u_vchair, 'TEST-VCHAIR-' || left(v_m_vchair::text, 8), v_p_active, 'active'),
    (v_m_sec, v_u_sec, 'TEST-SEC-' || left(v_m_sec::text, 8), v_p_active, 'active'),
    (v_m_old_chair, v_u_old_chair, 'TEST-OLDCHAIR-' || left(v_m_old_chair::text, 8), v_p_old, 'active');

  INSERT INTO public.member_periods (member_id, period_id, division_id, position_id, status) VALUES
    (v_m_chair,     v_p_active, v_div, v_pos_chair,  'active'),
    (v_m_vchair,    v_p_active, v_div, v_pos_vchair, 'active'),
    (v_m_sec,       v_p_active, v_div, v_pos_sec,    'active'),
    (v_m_old_chair, v_p_old,    v_div, v_pos_old_ch, 'active');

  -- Letters: one active-period pending_approval, one archived-period approved
  INSERT INTO public.letters (id, period_id, direction, category_code, subject, recipient, sender, body, status, created_by)
  VALUES
    (v_letter_1,    v_p_active, 'outgoing', 'SU', 'Invitation', 'All Members', 'Chairperson', 'Body text', 'pending_approval', v_u_chair),
    (v_letter_arch, v_p_old,    'outgoing', 'SU', 'Old Letter', 'All Members', 'Chairperson', 'Old body',  'approved',         v_u_chair);

  -- TEST 1: anon role cannot execute rpc_issue_letter
  EXECUTE 'SET LOCAL ROLE anon';
  v_failed := false;
  BEGIN
    PERFORM public.rpc_issue_letter(v_letter_1);
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 1 FAILED: anon must not execute rpc_issue_letter';

  -- Switch to authenticated role for remaining actor tests
  EXECUTE 'SET LOCAL ROLE authenticated';

  -- TEST 2: Unauthenticated JWT rejected
  PERFORM set_config('request.jwt.claims', '{}', true);
  v_failed := false;
  BEGIN
    PERFORM public.rpc_issue_letter(v_letter_1);
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 2 FAILED: unauthenticated call must raise 42501';

  -- TEST 3: Secretary (even with letters.approve) cannot approve
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_sec, 'role', 'authenticated')::text, true);
  v_failed := false;
  BEGIN
    INSERT INTO public.letter_approvals (letter_id, approver_id, decision) VALUES (v_letter_1, v_u_sec, 'approved');
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 3 FAILED: Secretary must not be allowed to approve';

  -- TEST 4: Former-period Chairperson cannot approve active-period letter
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_old_chair, 'role', 'authenticated')::text, true);
  v_failed := false;
  BEGIN
    INSERT INTO public.letter_approvals (letter_id, approver_id, decision) VALUES (v_letter_1, v_u_old_chair, 'approved');
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 4 FAILED: Former-period Chairperson must not approve active-period letter';

  -- TEST 5: Chairperson cannot self-approve own letter
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_chair, 'role', 'authenticated')::text, true);
  v_failed := false;
  BEGIN
    INSERT INTO public.letter_approvals (letter_id, approver_id, decision) VALUES (v_letter_1, v_u_chair, 'approved');
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 5 FAILED: Self-approval must be rejected';

  -- TEST 6: GUC spoofing + direct UPDATE to approved blocked (status, issuance fields, seq & audit_logs unchanged)
  EXECUTE 'RESET ROLE';
  SELECT COALESCE((SELECT last_number FROM public.letter_sequences WHERE year = v_year AND category_code = 'SU'), 0) INTO v_seq_before;
  SELECT count(*) INTO v_audit_before FROM public.audit_logs WHERE entity_id = v_letter_1;
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_vchair, 'role', 'authenticated')::text, true);
  PERFORM set_config('robotika.approval_sync_active', 'on', true);
  v_failed := false;
  BEGIN
    UPDATE public.letters SET status = 'approved' WHERE id = v_letter_1;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN
    v_failed := true;
  END;
  PERFORM set_config('robotika.approval_sync_active', 'off', true);
  ASSERT v_failed, 'TEST 6 FAILED: Direct status transition to approved must be blocked even with spoofed GUC';
  EXECUTE 'RESET ROLE';
  SELECT * INTO v_snap_letter FROM public.letters WHERE id = v_letter_1;
  SELECT COALESCE((SELECT last_number FROM public.letter_sequences WHERE year = v_year AND category_code = 'SU'), 0) INTO v_seq_after;
  SELECT count(*) INTO v_audit_cnt FROM public.audit_logs WHERE entity_id = v_letter_1;
  ASSERT v_snap_letter.status = 'pending_approval' AND v_snap_letter.issued_number IS NULL AND v_snap_letter.issued_year IS NULL AND v_snap_letter.sequence_no IS NULL,
    'TEST 6 FAILED: letter state changed after rejected GUC spoof';
  ASSERT v_seq_after = v_seq_before AND v_audit_cnt = v_audit_before, 'TEST 6 FAILED: sequence or audit_logs changed after rejected GUC spoof';
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_chair, 'role', 'authenticated')::text, true);

  -- TEST 7: Silent edit while pending_approval blocked
  v_failed := false;
  BEGIN
    UPDATE public.letters SET subject = 'Tampered Subject' WHERE id = v_letter_1;
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 7 FAILED: Silent edit of pending_approval letter must be blocked';

  -- TEST 8: Withdrawal (pending_approval -> draft) + resubmission (draft -> pending_approval)
  UPDATE public.letters SET status = 'draft' WHERE id = v_letter_1;
  UPDATE public.letters SET subject = 'Revised Invitation', status = 'pending_approval' WHERE id = v_letter_1;

  -- TEST 9: Vice Chairperson approves Chairperson's letter; caller-supplied decided_at & decision_xid overridden
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_u_vchair, 'role', 'authenticated')::text, true);
  INSERT INTO public.letter_approvals (letter_id, approver_id, decision, decided_at, decision_xid)
  VALUES (v_letter_1, v_u_vchair, 'approved', '2000-01-01T00:00:00Z'::timestamptz, '1'::xid8)
  RETURNING id, decided_at INTO v_approval_id, v_decided_at;

  ASSERT v_decided_at > '2020-01-01T00:00:00Z'::timestamptz, 'TEST 9 FAILED: caller-supplied decided_at must be overridden by server now()';
  ASSERT EXISTS (
    SELECT 1 FROM public.letter_approvals
     WHERE id = v_approval_id AND decision_xid = pg_catalog.pg_current_xact_id()
  ), 'TEST 9 FAILED: caller-supplied decision_xid must be overridden by pg_current_xact_id()';

  -- TEST 10: Duplicate/contradictory decision rejected
  v_failed := false;
  BEGIN
    INSERT INTO public.letter_approvals (letter_id, approver_id, decision) VALUES (v_letter_1, v_u_vchair, 'rejected');
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 10 FAILED: Duplicate/contradictory approval decision must be rejected';

  -- TEST 11: UPDATE and DELETE on letter_approvals rejected
  v_failed := false;
  BEGIN
    UPDATE public.letter_approvals SET decision = 'rejected' WHERE id = v_approval_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 11a FAILED: UPDATE on letter_approvals must be rejected';

  v_failed := false;
  BEGIN
    DELETE FROM public.letter_approvals WHERE id = v_approval_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 11b FAILED: DELETE on letter_approvals must be rejected';

  -- TEST 12: Archived-period letter rejected without incrementing sequence
  SELECT COALESCE((SELECT last_number FROM public.letter_sequences WHERE year = v_year AND category_code = 'SU'), 0) INTO v_seq_before;
  v_failed := false;
  BEGIN
    PERFORM public.rpc_issue_letter(v_letter_arch);
  EXCEPTION WHEN invalid_parameter_value THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 12 FAILED: archived-period letter must be rejected';
  SELECT COALESCE((SELECT last_number FROM public.letter_sequences WHERE year = v_year AND category_code = 'SU'), 0) INTO v_seq_after;
  ASSERT v_seq_before = v_seq_after, 'TEST 12 FAILED: sequence must not increment on archived period';

  -- TEST 12b: Direct UPDATE approved -> issued (with forged number) rejected; status, fields, seq & audit unchanged
  EXECUTE 'RESET ROLE';
  SELECT COALESCE((SELECT last_number FROM public.letter_sequences WHERE year = v_year AND category_code = 'SU'), 0) INTO v_seq_before;
  SELECT count(*) INTO v_audit_before FROM public.audit_logs WHERE entity_id = v_letter_1;
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_failed := false;
  BEGIN
    UPDATE public.letters
       SET status = 'issued', issued_number = 'FAKE/SU/02/2027', issued_year = v_year, sequence_no = 999
     WHERE id = v_letter_1;
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 12b FAILED: direct UPDATE approved -> issued must be rejected';
  EXECUTE 'RESET ROLE';
  SELECT * INTO v_snap_letter FROM public.letters WHERE id = v_letter_1;
  SELECT COALESCE((SELECT last_number FROM public.letter_sequences WHERE year = v_year AND category_code = 'SU'), 0) INTO v_seq_after;
  SELECT count(*) INTO v_audit_cnt FROM public.audit_logs WHERE entity_id = v_letter_1;
  ASSERT v_snap_letter.status = 'approved' AND v_snap_letter.issued_number IS NULL AND v_snap_letter.issued_year IS NULL AND v_snap_letter.sequence_no IS NULL,
    'TEST 12b FAILED: letter state changed after rejected direct issuance';
  ASSERT v_seq_after = v_seq_before AND v_audit_cnt = v_audit_before, 'TEST 12b FAILED: sequence or audit_logs changed after rejected direct issuance';
  EXECUTE 'SET LOCAL ROLE authenticated';

  -- TEST 13: Authorized issuance + idempotent retry + audit atomicity + immutability
  SELECT * INTO v_issued_row FROM public.rpc_issue_letter(v_letter_1);
  ASSERT v_issued_row.status = 'issued' AND v_issued_row.issued_number IS NOT NULL, 'TEST 13 FAILED: letter should be issued';

  SELECT * INTO v_retry_row FROM public.rpc_issue_letter(v_letter_1);
  ASSERT v_retry_row.issued_number = v_issued_row.issued_number AND v_retry_row.sequence_no = v_issued_row.sequence_no,
    'TEST 13 FAILED: idempotent retry must return identical number';

  -- Reset role to postgres to verify audit_logs count
  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO v_audit_cnt FROM public.audit_logs WHERE entity_id = v_letter_1 AND action = 'letters.issued';
  ASSERT v_audit_cnt = 1, 'TEST 13 FAILED: exactly 1 letters.issued audit row expected';

  SELECT count(*) INTO v_audit_cnt FROM public.audit_logs WHERE entity_id = v_letter_1 AND action = 'letters.withdrawn';
  ASSERT v_audit_cnt = 1, 'TEST 8 FAILED: exactly 1 letters.withdrawn audit row expected';

  -- TEST 14: Issued letter immutability (content + period_id, created_by, created_at)
  v_failed := false;
  BEGIN
    UPDATE public.letters SET subject = 'Post-issue tamper' WHERE id = v_letter_1;
  EXCEPTION WHEN invalid_parameter_value OR raise_exception THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 14a FAILED: issued letter subject must be immutable';

  v_failed := false;
  BEGIN
    UPDATE public.letters SET period_id = v_p_old WHERE id = v_letter_1;
  EXCEPTION WHEN invalid_parameter_value OR raise_exception THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 14b FAILED: issued letter period_id must be immutable';

  v_failed := false;
  BEGIN
    UPDATE public.letters SET created_by = v_u_sec WHERE id = v_letter_1;
  EXCEPTION WHEN invalid_parameter_value OR raise_exception THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 14c FAILED: issued letter created_by must be immutable';

  v_failed := false;
  BEGIN
    UPDATE public.letters SET created_at = '2020-01-01T00:00:00Z'::timestamptz WHERE id = v_letter_1;
  EXCEPTION WHEN invalid_parameter_value OR raise_exception THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 14d FAILED: issued letter created_at must be immutable';

  -- TEST 15: Legitimate issued -> archived succeeds; subsequent archived mutation is rejected
  UPDATE public.letters SET status = 'archived' WHERE id = v_letter_1;
  v_failed := false;
  BEGIN
    UPDATE public.letters SET status = 'void' WHERE id = v_letter_1;
  EXCEPTION WHEN invalid_parameter_value OR raise_exception THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'TEST 15 FAILED: archived letter must be completely immutable';
END;
$$;

ROLLBACK;

-- ============================================================================
-- CONCURRENCY TEST PROCEDURE (NOT YET EXECUTED — Requires 2 Parallel Sessions)
-- Session A & Session B run concurrently against 2 distinct approved outgoing
-- letters in category 'SU' for the same year:
--   Session A: SELECT id, issued_number, sequence_no FROM public.rpc_issue_letter('<approved-letter-A>');
--   Session B: SELECT id, issued_number, sequence_no FROM public.rpc_issue_letter('<approved-letter-B>');
-- Expected: Both commit with distinct consecutive sequence_no (N and N+1).
-- ============================================================================
