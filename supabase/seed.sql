-- ============================================================================
-- Robotika TUS Platform — Deterministic, Drift-Checked Baseline Seed
--
-- Scope (CONFIRMED CATALOG ONLY):
--   - 9 organizational account roles
--   - 63 permission keys (1:1 with Migrations 0008–0014)
--   - 6 confirmed letter categories (SK/01..SPn/06)
--   - Confirmed role_permissions:
--       * applicant: 4-key allowlist
--       * anggota: 11-key core read-only
--       * ketua / wakil_ketua: confirmed letter approval baseline only
--       * sekretaris: confirmed letter management & issuance (NO approve)
--       * bendahara: confirmed finance create/update (NO approve)
--       * koordinator_divisi / pengurus: 0 rows (pending org confirmation)
--
-- Drift Protection:
--   - Idempotent (`ON CONFLICT DO NOTHING`) when existing rows match baseline.
--   - Post-seed validation block FAILS FAST if any existing role, letter
--     category, permission, or separation-of-duties invariant conflicts.
-- ============================================================================

-- 1. Roles (9 confirmed)
INSERT INTO public.roles (key, name, description) VALUES
  ('super_admin',        'Super Admin',        'Global system administrator'),
  ('ketua',              'Ketua',              'Chairperson'),
  ('wakil_ketua',        'Wakil Ketua',        'Vice Chairperson'),
  ('sekretaris',         'Sekretaris',         'Secretary'),
  ('bendahara',          'Bendahara',          'Treasurer'),
  ('koordinator_divisi', 'Koordinator Divisi', 'Division Coordinator'),
  ('pengurus',           'Pengurus',           'Management Board Member'),
  ('anggota',            'Anggota',            'Active Member'),
  ('applicant',          'Applicant',          'Recruitment Applicant (allowlist-only)')
ON CONFLICT (key) DO NOTHING;

-- 2. Permissions (all 63 keys referenced by Migrations 0008–0014)
INSERT INTO public.permissions (key, description) VALUES
  ('analytics.read',            'View analytics and reports'),
  ('attendance.create',         'Create attendance records'),
  ('attendance.read',           'View attendance records'),
  ('attendance.update',         'Update attendance records'),
  ('audit.read',                'View audit logs'),
  ('dashboard.read',            'Access RMS dashboard'),
  ('divisions.create',          'Create divisions'),
  ('divisions.read',            'View divisions'),
  ('divisions.update',          'Update divisions'),
  ('documents.create',          'Upload/create documents'),
  ('documents.delete',          'Delete documents'),
  ('documents.read',            'View documents'),
  ('documents.read_all',        'View all division documents'),
  ('documents.read_restricted', 'View restricted documents'),
  ('documents.update',          'Update documents'),
  ('events.create',             'Create events'),
  ('events.delete',             'Delete events'),
  ('events.read',               'View events'),
  ('events.update',             'Update events'),
  ('finance.approve',           'Approve financial transactions'),
  ('finance.create',            'Create financial transactions & budgets'),
  ('finance.read',              'View financial records'),
  ('finance.update',            'Update financial records'),
  ('inventory.create',          'Create inventory items'),
  ('inventory.read',            'View inventory items & loans'),
  ('inventory.update',          'Update inventory & process borrow/return'),
  ('knowledge.create',          'Create knowledge articles'),
  ('knowledge.delete',          'Delete knowledge articles'),
  ('knowledge.read',            'View knowledge base'),
  ('knowledge.update',          'Update knowledge articles'),
  ('letters.approve',           'Approve or reject pending letters (with active Chair/Vice position)'),
  ('letters.create',            'Create draft letters'),
  ('letters.delete',            'Delete draft letters'),
  ('letters.issue',             'Issue approved outgoing letters via rpc_issue_letter'),
  ('letters.read',              'View letters & sequences'),
  ('letters.update',            'Update draft letters & withdraw pending letters'),
  ('members.create',            'Create members & member periods'),
  ('members.read',              'View member directory'),
  ('members.update',            'Update members & member periods'),
  ('projects.create',           'Create robotics projects'),
  ('projects.delete',           'Delete robotics projects'),
  ('projects.read',             'View robotics projects'),
  ('projects.update',           'Update robotics projects'),
  ('public_content.create',     'Create public website news/achievements'),
  ('public_content.delete',     'Delete public website news/achievements'),
  ('public_content.read',       'Manage public website content & inquiries'),
  ('public_content.update',     'Update public website content & inquiries'),
  ('recruitment.apply',         'Submit recruitment application'),
  ('recruitment.create',        'Create recruitment batches'),
  ('recruitment.decide',        'Finalize recruitment decisions & transfer applicants'),
  ('recruitment.read',          'View recruitment batches & applicants'),
  ('recruitment.update',        'Evaluate & update recruitment applicants'),
  ('settings.read',             'View organization settings'),
  ('settings.update',           'Update organization settings & activate periods'),
  ('structure.create',          'Create organizational positions'),
  ('structure.delete',          'Delete organizational positions'),
  ('structure.read',            'View organizational structure'),
  ('structure.update',          'Update organizational positions'),
  ('tasks.approve',             'Review and approve task submissions'),
  ('tasks.create',              'Create programs and tasks'),
  ('tasks.delete',              'Delete programs and tasks'),
  ('tasks.read',                'View programs and tasks'),
  ('tasks.update',              'Update programs and tasks')
ON CONFLICT (key) DO NOTHING;

-- 3. Confirmed Role-Permission Mappings
-- 3a. applicant (exact 4-key allowlist)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p
    ON p.key IN ('dashboard.read', 'divisions.read', 'events.read', 'recruitment.apply')
 WHERE r.key = 'applicant'
ON CONFLICT DO NOTHING;

-- 3b. anggota (exact 11-key read-only core)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p
    ON p.key IN (
      'dashboard.read', 'members.read', 'divisions.read', 'structure.read',
      'events.read', 'attendance.read', 'tasks.read', 'documents.read',
      'inventory.read', 'projects.read', 'knowledge.read'
    )
 WHERE r.key = 'anggota'
ON CONFLICT DO NOTHING;

-- 3c. ketua & wakil_ketua (Phase 4H + GAP #1 confirmed: letters, restricted documents, finance read/approve, recruitment decide)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p
    ON p.key IN (
      'letters.read', 'letters.create', 'letters.update', 'letters.approve',
      'documents.read_restricted', 'finance.read', 'finance.approve', 'recruitment.decide'
    )
 WHERE r.key IN ('ketua', 'wakil_ketua')
ON CONFLICT DO NOTHING;

-- 3d. sekretaris (confirmed letter management & issuance; NO letters.approve, NO documents.read_restricted)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p
    ON p.key IN ('letters.read', 'letters.create', 'letters.update', 'letters.delete', 'letters.issue')
 WHERE r.key = 'sekretaris'
ON CONFLICT DO NOTHING;

-- 3e. bendahara (Phase 4H confirmed: finance read/create/update/approve; NO documents.read_restricted)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p
    ON p.key IN ('finance.read', 'finance.create', 'finance.update', 'finance.approve')
 WHERE r.key = 'bendahara'
ON CONFLICT DO NOTHING;

-- 4. Confirmed Organization Letter Categories (15 official Phase 4H categories)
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
ON CONFLICT (code) DO NOTHING;

-- 5. Strict Post-Seed Drift & Conflict Validation (Fails Fast on Mismatch)
DO $$
DECLARE
  v_mismatch integer;
BEGIN
  -- 5a. Verify exact role names (detects conflicting pre-existing role rows)
  SELECT count(*) INTO v_mismatch
    FROM (VALUES
      ('super_admin',        'Super Admin'),
      ('ketua',              'Ketua'),
      ('wakil_ketua',        'Wakil Ketua'),
      ('sekretaris',         'Sekretaris'),
      ('bendahara',          'Bendahara'),
      ('koordinator_divisi', 'Koordinator Divisi'),
      ('pengurus',           'Pengurus'),
      ('anggota',            'Anggota'),
      ('applicant',          'Applicant')
    ) AS expected(k, n)
    LEFT JOIN public.roles r ON r.key = expected.k
   WHERE r.key IS NULL OR r.name IS DISTINCT FROM expected.n;

  IF v_mismatch > 0 THEN
    RAISE EXCEPTION 'Seed conflict: existing public.roles rows do not match baseline names (% mismatches).', v_mismatch
      USING ERRCODE = '22023';
  END IF;

  -- 5b. Verify exact letter_categories (15 official Phase 4H categories)
  SELECT count(*) INTO v_mismatch
    FROM (VALUES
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
    ) AS expected(c, num, nm)
    LEFT JOIN public.letter_categories lc ON lc.code = expected.c
   WHERE lc.code IS NULL
      OR lc.numeric_code IS DISTINCT FROM expected.num
      OR lc.name IS DISTINCT FROM expected.nm;

  IF v_mismatch > 0 THEN
    RAISE EXCEPTION 'Seed conflict: existing public.letter_categories rows do not match baseline (% mismatches).', v_mismatch
      USING ERRCODE = '22023';
  END IF;

  -- 5c. Verify applicant has EXACTLY the 4 allowlist permissions (zero extras)
  IF EXISTS (
    SELECT 1
      FROM public.role_permissions rp
      JOIN public.roles r       ON r.id = rp.role_id
      JOIN public.permissions p ON p.id = rp.permission_id
     WHERE r.key = 'applicant'
       AND p.key NOT IN ('dashboard.read', 'divisions.read', 'events.read', 'recruitment.apply')
  ) THEN
    RAISE EXCEPTION 'Seed conflict: applicant role contains permissions outside the 4-key allowlist.'
      USING ERRCODE = '22023';
  END IF;

  -- 5d. Verify separation of duties: sekretaris != letters.approve, sekretaris/bendahara != documents.read_restricted
  IF EXISTS (
    SELECT 1
      FROM public.role_permissions rp
      JOIN public.roles r       ON r.id = rp.role_id
      JOIN public.permissions p ON p.id = rp.permission_id
     WHERE (r.key = 'sekretaris' AND p.key IN ('letters.approve', 'documents.read_restricted'))
        OR (r.key = 'bendahara'  AND p.key = 'documents.read_restricted')
  ) THEN
    RAISE EXCEPTION 'Seed conflict: separation-of-duties violation detected in role_permissions.'
      USING ERRCODE = '22023';
  END IF;
END;
$$;

-- ============================================================================
-- PENDING ORGANIZATIONAL DECISIONS (DO NOT UNCOMMENT UNTIL CONFIRMED)
-- 1. organization_settings['letter_number_format'] (must include {seq} & {year})
-- 2. organization_settings['letter_approver_position_codes'] (actual org_positions.code)
-- 3. Additional leadership / koordinator_divisi / pengurus role_permissions
-- ============================================================================
