#!/usr/bin/env bash
set -euo pipefail

DB_URL="${1:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
echo "=== Running All 5 Two-Session PostgreSQL Concurrency Tests ==="

# 1. Seed isolated concurrency fixtures
psql "$DB_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  v_r_super   uuid;
  v_r_anggota uuid;
  v_p_id      uuid := '11111111-1111-1111-1111-111111111111';
  v_d_id      uuid := '22222222-2222-2222-2222-222222222222';
  v_sa1       uuid := '33333333-3333-3333-3333-333333333331';
  v_sa2       uuid := '33333333-3333-3333-3333-333333333332';
  v_mem_u     uuid := '33333333-3333-3333-3333-333333333333';
  v_m1        uuid := '44444444-4444-4444-4444-444444444441';
  v_item      uuid := '55555555-5555-5555-5555-555555555551';
  v_l1        uuid := '66666666-6666-6666-6666-666666666661';
  v_l2        uuid := '66666666-6666-6666-6666-666666666662';
BEGIN
  INSERT INTO public.organization_settings (key, value) VALUES
    ('organization_code', '"RBK-TUS"'::jsonb),
    ('letter_number_format', '"{code}.{seq}/{org}/{month}/{year}"'::jsonb)
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

  INSERT INTO public.letter_categories (code, numeric_code, name)
  VALUES ('SU', '02', 'Surat Undangan') ON CONFLICT (code) DO NOTHING;

  INSERT INTO public.roles (key, name) VALUES
    ('super_admin', 'Super Admin'),
    ('anggota', 'Member')
  ON CONFLICT (key) DO NOTHING;
  SELECT id INTO v_r_super   FROM public.roles WHERE key = 'super_admin';
  SELECT id INTO v_r_anggota FROM public.roles WHERE key = 'anggota';

  INSERT INTO auth.users (id, email, aud, role, created_at, updated_at) VALUES
    (v_sa1,   'conc-sa1@test.local', 'authenticated', 'authenticated', now(), now()),
    (v_sa2,   'conc-sa2@test.local', 'authenticated', 'authenticated', now(), now()),
    (v_mem_u, 'conc-mem@test.local', 'authenticated', 'authenticated', now(), now())
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, email, full_name, is_active) VALUES
    (v_sa1,   'conc-sa1@test.local', 'Conc SA1', true),
    (v_sa2,   'conc-sa2@test.local', 'Conc SA2', true),
    (v_mem_u, 'conc-mem@test.local', 'Conc Member', true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role_id) VALUES (v_sa1, v_r_super), (v_sa2, v_r_super)
  ON CONFLICT DO NOTHING;

  UPDATE public.organization_periods SET is_current = false WHERE is_current = true AND id <> v_p_id;
  INSERT INTO public.organization_periods (id, name, starts_on, ends_on, status, is_current)
  VALUES (v_p_id, 'CONC-2027', '2027-01-01', '2027-12-31', 'active', true)
  ON CONFLICT (id) DO UPDATE SET is_current = true, status = 'active';

  INSERT INTO public.divisions (id, slug, code, name)
  VALUES (v_d_id, 'conc-div', 'CDV', 'Conc Div') ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.members (id, profile_id, member_no, joined_period_id, status)
  VALUES (v_m1, v_mem_u, 'CONC-M-1', v_p_id, 'active') ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.member_periods (member_id, period_id, division_id, status)
  VALUES (v_m1, v_p_id, v_d_id, 'active') ON CONFLICT DO NOTHING;

  INSERT INTO public.inventory_items (id, code, name, category, quantity_total, quantity_available, condition, location)
  VALUES (v_item, 'CONC-ITEM-1', 'Last Sensor', 'Lab', 1, 1, 'available', 'Lab')
  ON CONFLICT (id) DO UPDATE SET quantity_total = 1, quantity_available = 1, condition = 'available';

  INSERT INTO public.letters (id, period_id, direction, category_code, subject, recipient, sender, body, status, created_by) VALUES
    (v_l1, v_p_id, 'outgoing', 'SU', 'Conc Letter 1', 'All', 'Chair', 'Body 1', 'approved', v_sa1),
    (v_l2, v_p_id, 'outgoing', 'SU', 'Conc Letter 2', 'All', 'Chair', 'Body 2', 'approved', v_sa1)
  ON CONFLICT (id) DO NOTHING;
END;
$$;
SQL

# [1/5] Concurrent Letter Issuance
echo "[1/5] Testing concurrent rpc_issue_letter (2 sessions)..."
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT issued_number, sequence_no FROM public.rpc_issue_letter('66666666-6666-6666-6666-666666666661');" &
P1=$!
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT issued_number, sequence_no FROM public.rpc_issue_letter('66666666-6666-6666-6666-666666666662');" &
P2=$!
wait "$P1" && wait "$P2"
DISTINCT_SEQ=$(psql "$DB_URL" -X -t -A -c "SELECT count(DISTINCT sequence_no) FROM public.letters WHERE id IN ('66666666-6666-6666-6666-666666666661','66666666-6666-6666-6666-666666666662') AND status='issued';")
[[ "$DISTINCT_SEQ" -eq 2 ]] || { echo "FAIL [1/5]: expected 2 distinct issued sequences, got $DISTINCT_SEQ"; exit 1; }
echo "PASS [1/5]: 2 distinct issued sequences verified in DB."

# [2/5] Concurrent Inventory Borrow of Last 1 Unit
echo "[2/5] Testing concurrent rpc_borrow_item on last 1 unit (2 sessions)..."
R1=0; R2=0
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_borrow_item('55555555-5555-5555-5555-555555555551', 1, '44444444-4444-4444-4444-444444444441', 'Race 1', now() + interval '1 day');" >/dev/null 2>&1 &
P1=$!
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_borrow_item('55555555-5555-5555-5555-555555555551', 1, '44444444-4444-4444-4444-444444444441', 'Race 2', now() + interval '1 day');" >/dev/null 2>&1 &
P2=$!
wait "$P1" || R1=$?
wait "$P2" || R2=$?
QTY_AFTER_BORROW=$(psql "$DB_URL" -X -t -A -c "SELECT quantity_available FROM public.inventory_items WHERE id='55555555-5555-5555-5555-555555555551';")
LOAN_CNT=$(psql "$DB_URL" -X -t -A -c "SELECT count(*) FROM public.inventory_loans WHERE item_id='55555555-5555-5555-5555-555555555551' AND status='borrowed';")
if [[ ( ( "$R1" -eq 0 && "$R2" -ne 0 ) || ( "$R1" -ne 0 && "$R2" -eq 0 ) ) && "$QTY_AFTER_BORROW" -eq 0 && "$LOAN_CNT" -eq 1 ]]; then
  echo "PASS [2/5]: Exactly 1 borrow succeeded, stock=0, loans=1 verified in DB."
else
  echo "FAIL [2/5]: R1=$R1 R2=$R2 qty=$QTY_AFTER_BORROW loans=$LOAN_CNT"; exit 1
fi

# [3/5] Concurrent Inventory Return on Same Loan (No Double-Restocking)
echo "[3/5] Testing concurrent rpc_return_item on same loan (2 sessions)..."
LOAN_ID=$(psql "$DB_URL" -X -t -A -c "SELECT id FROM public.inventory_loans WHERE item_id='55555555-5555-5555-5555-555555555551' AND status='borrowed' LIMIT 1;")
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT status FROM public.rpc_return_item('$LOAN_ID', 'available');" >/dev/null &
P1=$!
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT status FROM public.rpc_return_item('$LOAN_ID', 'available');" >/dev/null &
P2=$!
wait "$P1" && wait "$P2"
QTY_AFTER_RET=$(psql "$DB_URL" -X -t -A -c "SELECT quantity_available FROM public.inventory_items WHERE id='55555555-5555-5555-5555-555555555551';")
RET_AUDIT_CNT=$(psql "$DB_URL" -X -t -A -c "SELECT count(*) FROM public.audit_logs WHERE entity_id='$LOAN_ID' AND action='inventory.returned';")
if [[ "$QTY_AFTER_RET" -eq 1 && "$RET_AUDIT_CNT" -eq 1 ]]; then
  echo "PASS [3/5]: Stock restored exactly once (qty=1) and 1 audit log verified in DB."
else
  echo "FAIL [3/5]: qty=$QTY_AFTER_RET audit_cnt=$RET_AUDIT_CNT"; exit 1
fi

# [4/5] super_admin Revoked While Attempting to Grant Role
echo "[4/5] Testing super_admin revoked while attempting rpc_grant_user_role (2 sessions)..."
UR2=$(psql "$DB_URL" -X -t -A -c "SELECT id FROM public.user_roles WHERE user_id='33333333-3333-3333-3333-333333333332' AND revoked_at IS NULL LIMIT 1;")
R_GRANT=0
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "BEGIN; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_revoke_user_role('$UR2'); SELECT pg_sleep(1); COMMIT;" >/dev/null &
P1=$!
sleep 0.2
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333332\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_grant_user_role('33333333-3333-3333-3333-333333333333', 'anggota', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');" >/dev/null 2>&1 &
P2=$!
wait "$P1"
wait "$P2" || R_GRANT=$?
GRANTED_CNT=$(psql "$DB_URL" -X -t -A -c "SELECT count(*) FROM public.user_roles WHERE user_id='33333333-3333-3333-3333-333333333333' AND revoked_at IS NULL;")
if [[ "$R_GRANT" -ne 0 && "$GRANTED_CNT" -eq 0 ]]; then
  echo "PASS [4/5]: Waiting revoked super_admin failed to grant anggota (granted_cnt=0 verified in DB)."
else
  echo "FAIL [4/5]: R_GRANT=$R_GRANT granted_cnt=$GRANTED_CNT"; exit 1
fi

# [5/5] Concurrent Mutual super_admin Revocation (re-grant SA2 first)
echo "[5/5] Testing concurrent mutual super_admin revocation (2 sessions)..."
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_grant_user_role('33333333-3333-3333-3333-333333333332', 'super_admin', NULL, NULL);" >/dev/null
UR1=$(psql "$DB_URL" -X -t -A -c "SELECT id FROM public.user_roles WHERE user_id='33333333-3333-3333-3333-333333333331' AND revoked_at IS NULL LIMIT 1;")
UR2=$(psql "$DB_URL" -X -t -A -c "SELECT id FROM public.user_roles WHERE user_id='33333333-3333-3333-3333-333333333332' AND revoked_at IS NULL LIMIT 1;")
R1=0; R2=0
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333331\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_revoke_user_role('$UR2');" >/dev/null 2>&1 &
P1=$!
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"33333333-3333-3333-3333-333333333332\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_revoke_user_role('$UR1');" >/dev/null 2>&1 &
P2=$!
wait "$P1" || R1=$?
wait "$P2" || R2=$?
ACTIVE_SA=$(psql "$DB_URL" -X -t -A -c "SELECT count(DISTINCT ur.user_id) FROM public.user_roles ur JOIN public.roles r ON r.id=ur.role_id WHERE r.key='super_admin' AND ur.revoked_at IS NULL AND ur.user_id IN ('33333333-3333-3333-3333-333333333331','33333333-3333-3333-3333-333333333332');")
if [[ ( ( "$R1" -eq 0 && "$R2" -ne 0 ) || ( "$R1" -ne 0 && "$R2" -eq 0 ) ) && "$ACTIVE_SA" -eq 1 ]]; then
  echo "PASS [5/5]: Exactly 1 mutual revoke succeeded and 1 super_admin remains active in DB."
else
  echo "FAIL [5/5]: R1=$R1 R2=$R2 active_sa=$ACTIVE_SA"; exit 1
fi

echo "=== ALL 5 TWO-SESSION CONCURRENCY TESTS PASSED (DB STATE VERIFIED) ==="

# [6/6] Concurrent Officer-Anggota Pairing Race (Revoke anggota vs Grant ketua)
# Session 1 holds advisory lock inside BEGIN...pg_sleep(0.6)...COMMIT while revoking anggota;
# Session 2 attempts to grant ketua 0.15s later, blocks on advisory lock, and MUST fail
# with 22023 once Session 1 commits (zero orphan officer roles, zero masked failures).
echo "[6/6] Testing concurrent officer-anggota pairing (2 overlapping sessions)..."
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "INSERT INTO public.roles (key, name) VALUES ('ketua','Ketua') ON CONFLICT (key) DO NOTHING;" >/dev/null
SA_ACTIVE=$(psql "$DB_URL" -X -t -A -c "SELECT ur.user_id FROM public.user_roles ur JOIN public.roles r ON r.id=ur.role_id WHERE r.key='super_admin' AND ur.revoked_at IS NULL AND ur.user_id IN ('33333333-3333-3333-3333-333333333331','33333333-3333-3333-3333-333333333332') LIMIT 1;")
UR_ANG=$(psql "$DB_URL" -X -t -A -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"$SA_ACTIVE\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_grant_user_role('33333333-3333-3333-3333-333333333333', 'anggota', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');")
R1=0; R2=0
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "BEGIN; SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"$SA_ACTIVE\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_revoke_user_role('$UR_ANG'); SELECT pg_sleep(0.6); COMMIT;" >/dev/null 2>&1 &
P1=$!
sleep 0.15
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claims', '{\"sub\":\"$SA_ACTIVE\",\"role\":\"authenticated\"}', true); SELECT id FROM public.rpc_grant_user_role('33333333-3333-3333-3333-333333333333', 'ketua', '11111111-1111-1111-1111-111111111111', NULL);" >/dev/null 2>&1 &
P2=$!
wait "$P1" || R1=$?
wait "$P2" || R2=$?
ORPHAN_OFFICER=$(psql "$DB_URL" -X -t -A -c "SELECT count(*) FROM public.user_roles ur JOIN public.roles r ON r.id=ur.role_id WHERE ur.user_id='33333333-3333-3333-3333-333333333333' AND r.key='ketua' AND ur.revoked_at IS NULL AND NOT EXISTS (SELECT 1 FROM public.user_roles ua JOIN public.roles ra ON ra.id=ua.role_id WHERE ua.user_id=ur.user_id AND ra.key='anggota' AND ua.revoked_at IS NULL AND ua.period_id=ur.period_id);")
if [[ "$R1" -eq 0 && "$R2" -ne 0 && "$ORPHAN_OFFICER" -eq 0 ]]; then
  echo "PASS [6/6]: Revoke committed (R1=0), concurrent ketua grant rejected (R2=$R2), orphan_officer=0 verified in DB."
else
  echo "FAIL [6/6]: expected R1=0, R2!=0, orphan=0; got R1=$R1 R2=$R2 orphan=$ORPHAN_OFFICER"; exit 1
fi
echo "=== ALL 6 TWO-SESSION CONCURRENCY TESTS PASSED ==="
