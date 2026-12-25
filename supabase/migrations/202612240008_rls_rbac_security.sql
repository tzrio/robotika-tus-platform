-- Phase 4B.4.1 Migration 08: PostgreSQL RLS Helpers, Table Privileges & 40-Table RLS Policies
-- Source of Truth: docs/FINAL_RBAC_MATRIX.md & docs/SUPABASE_ARCHITECTURE.md
-- Scope: Strictly RLS helpers, SQL privileges, and RLS policies on all 40 physical tables.
--        No Storage policies, no transactional RPCs, no public views, no destructive SQL.

-- ============================================================================
-- 1. SECURITY DEFINER RLS HELPER FUNCTIONS (Non-Recursive, Fixed search_path)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auth_member_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT m.id
  FROM public.members m
  JOIN public.profiles p ON p.id = m.profile_id
  WHERE m.profile_id = auth.uid()
    AND p.is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.auth_member_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_member_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.auth_division_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT COALESCE(
    (
      SELECT mp.division_id
      FROM public.member_periods mp
      JOIN public.members m ON m.id = mp.member_id
      JOIN public.profiles p ON p.id = m.profile_id
      JOIN public.organization_periods op ON op.id = mp.period_id
      WHERE m.profile_id = auth.uid()
        AND p.is_active = true
        AND op.is_current = true
      ORDER BY mp.created_at DESC
      LIMIT 1
    ),
    (
      SELECT ur.division_id
      FROM public.user_roles ur
      JOIN public.profiles p ON p.id = ur.user_id
      LEFT JOIN public.organization_periods op ON op.id = ur.period_id
      WHERE ur.user_id = auth.uid()
        AND p.is_active = true
        AND ur.revoked_at IS NULL
        AND ur.division_id IS NOT NULL
        AND (ur.period_id IS NULL OR op.is_current = true)
      ORDER BY ur.granted_at DESC
      LIMIT 1
    )
  );
$$;

REVOKE ALL ON FUNCTION public.auth_division_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_division_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.auth_has_permission(p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    ELSE EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.profiles pr ON pr.id = ur.user_id
      JOIN public.roles r ON r.id = ur.role_id
      LEFT JOIN public.organization_periods op ON op.id = ur.period_id
      LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
      LEFT JOIN public.permissions perm ON perm.id = rp.permission_id
      WHERE ur.user_id = auth.uid()
        AND pr.is_active = true
        AND ur.revoked_at IS NULL
        AND (ur.period_id IS NULL OR op.is_current = true)
        AND (r.key = 'super_admin' OR perm.key = p_key)
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.auth_has_permission(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_has_permission(text) TO authenticated;

-- ============================================================================
-- 2. LEAST-PRIVILEGE SQL GRANTS FOR `authenticated` (`anon` remains REVOKED)
-- ============================================================================

-- Column-level UPDATE restriction on profiles (blocks self-editing email, nim, is_active)
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, study_program, avatar_path) ON public.profiles TO authenticated;

-- Read-only lookups & append-only/RPC-managed tables
GRANT SELECT ON public.roles, public.permissions, public.role_permissions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.organization_periods TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.divisions TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.members, public.member_periods TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_positions, public.organization_settings TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.events, public.event_participants, public.event_documentation TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_records, public.programs, public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.task_submissions TO authenticated;

GRANT SELECT, INSERT, DELETE ON public.files TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.letter_categories TO authenticated;
GRANT SELECT ON public.letter_sequences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.letters TO authenticated;
GRANT SELECT, INSERT ON public.letter_approvals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budgets TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.financial_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_items TO authenticated;
GRANT SELECT ON public.inventory_loans TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.recruitment_batches, public.recruitment_applicants TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects, public.project_members, public.project_milestones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_articles TO authenticated;
GRANT SELECT, INSERT ON public.knowledge_revisions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.news_articles, public.achievements, public.contact_inquiries TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;

-- ============================================================================
-- 3. RLS POLICIES FOR ALL 40 PHYSICAL TABLES (Default-Deny, Least Privilege)
-- ============================================================================

-- 1. profiles
CREATE POLICY profiles_select ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.auth_has_permission('members.read'));
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.auth_has_permission('settings.update'))
  WITH CHECK (id = auth.uid() OR public.auth_has_permission('settings.update'));

-- 2. roles
CREATE POLICY roles_select ON public.roles FOR SELECT TO authenticated
  USING (public.auth_has_permission('dashboard.read'));

-- 3. permissions
CREATE POLICY permissions_select ON public.permissions FOR SELECT TO authenticated
  USING (public.auth_has_permission('dashboard.read'));

-- 4. role_permissions
CREATE POLICY role_permissions_select ON public.role_permissions FOR SELECT TO authenticated
  USING (public.auth_has_permission('dashboard.read'));

-- 5. user_roles (self-read only; mutations strictly super_admin via settings.update)
CREATE POLICY user_roles_select ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.auth_has_permission('settings.read'));
CREATE POLICY user_roles_insert ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('settings.update'));
CREATE POLICY user_roles_update ON public.user_roles FOR UPDATE TO authenticated
  USING (public.auth_has_permission('settings.update'))
  WITH CHECK (public.auth_has_permission('settings.update'));
CREATE POLICY user_roles_delete ON public.user_roles FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 6. organization_periods
CREATE POLICY org_periods_select ON public.organization_periods FOR SELECT TO authenticated
  USING (public.auth_has_permission('dashboard.read'));
CREATE POLICY org_periods_insert ON public.organization_periods FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('settings.update'));
CREATE POLICY org_periods_update ON public.organization_periods FOR UPDATE TO authenticated
  USING (public.auth_has_permission('settings.update'))
  WITH CHECK (public.auth_has_permission('settings.update'));

-- 7. divisions
CREATE POLICY divisions_select ON public.divisions FOR SELECT TO authenticated
  USING (public.auth_has_permission('divisions.read'));
CREATE POLICY divisions_insert ON public.divisions FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('divisions.create'));
CREATE POLICY divisions_update ON public.divisions FOR UPDATE TO authenticated
  USING (public.auth_has_permission('divisions.update') AND (public.auth_has_permission('settings.update') OR id = public.auth_division_id()))
  WITH CHECK (public.auth_has_permission('divisions.update') AND (public.auth_has_permission('settings.update') OR id = public.auth_division_id()));
CREATE POLICY divisions_delete ON public.divisions FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 8. members
CREATE POLICY members_select ON public.members FOR SELECT TO authenticated
  USING (profile_id = auth.uid() OR public.auth_has_permission('members.read'));
CREATE POLICY members_insert ON public.members FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('members.create'));
CREATE POLICY members_update ON public.members FOR UPDATE TO authenticated
  USING (
    public.auth_has_permission('members.update')
    AND (
      public.auth_has_permission('settings.update')
      OR EXISTS (
        SELECT 1
        FROM public.member_periods mp
        JOIN public.organization_periods op ON op.id = mp.period_id
        WHERE mp.member_id = public.members.id
          AND op.is_current = true
          AND mp.division_id = public.auth_division_id()
      )
    )
  )
  WITH CHECK (
    public.auth_has_permission('members.update')
    AND (
      public.auth_has_permission('settings.update')
      OR EXISTS (
        SELECT 1
        FROM public.member_periods mp
        JOIN public.organization_periods op ON op.id = mp.period_id
        WHERE mp.member_id = public.members.id
          AND op.is_current = true
          AND mp.division_id = public.auth_division_id()
      )
    )
  );

-- 9. org_positions
CREATE POLICY org_positions_select ON public.org_positions FOR SELECT TO authenticated
  USING (public.auth_has_permission('structure.read'));
CREATE POLICY org_positions_insert ON public.org_positions FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('structure.create'));
CREATE POLICY org_positions_update ON public.org_positions FOR UPDATE TO authenticated
  USING (public.auth_has_permission('structure.update'))
  WITH CHECK (public.auth_has_permission('structure.update'));
CREATE POLICY org_positions_delete ON public.org_positions FOR DELETE TO authenticated
  USING (public.auth_has_permission('structure.delete'));

-- 10. member_periods
CREATE POLICY member_periods_select ON public.member_periods FOR SELECT TO authenticated
  USING (member_id = public.auth_member_id() OR public.auth_has_permission('members.read'));
CREATE POLICY member_periods_insert ON public.member_periods FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('members.create'));
CREATE POLICY member_periods_update ON public.member_periods FOR UPDATE TO authenticated
  USING (
    public.auth_has_permission('members.update')
    AND EXISTS (SELECT 1 FROM public.organization_periods op WHERE op.id = period_id AND op.is_current = true)
    AND (public.auth_has_permission('settings.update') OR division_id = public.auth_division_id())
  )
  WITH CHECK (
    public.auth_has_permission('members.update')
    AND EXISTS (SELECT 1 FROM public.organization_periods op WHERE op.id = period_id AND op.is_current = true)
    AND (public.auth_has_permission('settings.update') OR division_id = public.auth_division_id())
  );

-- 11. organization_settings
CREATE POLICY org_settings_select ON public.organization_settings FOR SELECT TO authenticated
  USING (public.auth_has_permission('settings.read'));
CREATE POLICY org_settings_insert ON public.organization_settings FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('settings.update'));
CREATE POLICY org_settings_update ON public.organization_settings FOR UPDATE TO authenticated
  USING (public.auth_has_permission('settings.update'))
  WITH CHECK (public.auth_has_permission('settings.update'));
CREATE POLICY org_settings_delete ON public.organization_settings FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 12. events
CREATE POLICY events_select ON public.events FOR SELECT TO authenticated
  USING (public.auth_has_permission('events.read'));
CREATE POLICY events_insert ON public.events FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('events.create') AND (division_id IS NULL OR division_id = public.auth_division_id() OR public.auth_has_permission('settings.update')));
CREATE POLICY events_update ON public.events FOR UPDATE TO authenticated
  USING (public.auth_has_permission('events.update') AND (division_id IS NULL OR division_id = public.auth_division_id() OR public.auth_has_permission('settings.update')))
  WITH CHECK (public.auth_has_permission('events.update') AND (division_id IS NULL OR division_id = public.auth_division_id() OR public.auth_has_permission('settings.update')));
CREATE POLICY events_delete ON public.events FOR DELETE TO authenticated
  USING (public.auth_has_permission('events.delete'));

-- 13. event_participants
CREATE POLICY event_participants_select ON public.event_participants FOR SELECT TO authenticated
  USING (member_id = public.auth_member_id() OR public.auth_has_permission('events.read'));
CREATE POLICY event_participants_insert ON public.event_participants FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('events.update'));
CREATE POLICY event_participants_update ON public.event_participants FOR UPDATE TO authenticated
  USING (public.auth_has_permission('events.update'))
  WITH CHECK (public.auth_has_permission('events.update'));
CREATE POLICY event_participants_delete ON public.event_participants FOR DELETE TO authenticated
  USING (public.auth_has_permission('events.update'));

-- 14. event_documentation
CREATE POLICY event_documentation_select ON public.event_documentation FOR SELECT TO authenticated
  USING (public.auth_has_permission('events.read'));
CREATE POLICY event_documentation_insert ON public.event_documentation FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('events.update') AND added_by = auth.uid());
CREATE POLICY event_documentation_update ON public.event_documentation FOR UPDATE TO authenticated
  USING (public.auth_has_permission('events.update'))
  WITH CHECK (public.auth_has_permission('events.update'));
CREATE POLICY event_documentation_delete ON public.event_documentation FOR DELETE TO authenticated
  USING (public.auth_has_permission('events.update'));

-- 15. attendance_records
CREATE POLICY attendance_select ON public.attendance_records FOR SELECT TO authenticated
  USING (member_id = public.auth_member_id() OR public.auth_has_permission('attendance.read'));
CREATE POLICY attendance_insert ON public.attendance_records FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_has_permission('attendance.create')
    AND recorded_by = auth.uid()
    AND (
      public.auth_has_permission('settings.update')
      OR EXISTS (
        SELECT 1
        FROM public.member_periods mp
        JOIN public.organization_periods op ON op.id = mp.period_id
        WHERE mp.member_id = public.attendance_records.member_id
          AND op.is_current = true
          AND mp.division_id = public.auth_division_id()
      )
    )
  );
CREATE POLICY attendance_update ON public.attendance_records FOR UPDATE TO authenticated
  USING (
    public.auth_has_permission('attendance.update')
    AND (
      public.auth_has_permission('settings.update')
      OR EXISTS (
        SELECT 1
        FROM public.member_periods mp
        JOIN public.organization_periods op ON op.id = mp.period_id
        WHERE mp.member_id = public.attendance_records.member_id
          AND op.is_current = true
          AND mp.division_id = public.auth_division_id()
      )
    )
  )
  WITH CHECK (
    public.auth_has_permission('attendance.update')
    AND (
      public.auth_has_permission('settings.update')
      OR EXISTS (
        SELECT 1
        FROM public.member_periods mp
        JOIN public.organization_periods op ON op.id = mp.period_id
        WHERE mp.member_id = public.attendance_records.member_id
          AND op.is_current = true
          AND mp.division_id = public.auth_division_id()
      )
    )
  );
CREATE POLICY attendance_delete ON public.attendance_records FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 16. programs
CREATE POLICY programs_select ON public.programs FOR SELECT TO authenticated
  USING (public.auth_has_permission('tasks.read'));
CREATE POLICY programs_insert ON public.programs FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('tasks.create') AND (division_id IS NULL OR division_id = public.auth_division_id() OR public.auth_has_permission('settings.update')));
CREATE POLICY programs_update ON public.programs FOR UPDATE TO authenticated
  USING (public.auth_has_permission('tasks.update') AND (division_id IS NULL OR division_id = public.auth_division_id() OR public.auth_has_permission('settings.update')))
  WITH CHECK (public.auth_has_permission('tasks.update') AND (division_id IS NULL OR division_id = public.auth_division_id() OR public.auth_has_permission('settings.update')));
CREATE POLICY programs_delete ON public.programs FOR DELETE TO authenticated
  USING (public.auth_has_permission('tasks.delete'));

-- 17. tasks
CREATE POLICY tasks_select ON public.tasks FOR SELECT TO authenticated
  USING (assignee_member_id = public.auth_member_id() OR public.auth_has_permission('tasks.read'));
CREATE POLICY tasks_insert ON public.tasks FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('tasks.create'));
CREATE POLICY tasks_update ON public.tasks FOR UPDATE TO authenticated
  USING (public.auth_has_permission('tasks.update') OR assignee_member_id = public.auth_member_id())
  WITH CHECK (public.auth_has_permission('tasks.update') OR (assignee_member_id = public.auth_member_id() AND status IN ('in_progress', 'submitted')));
CREATE POLICY tasks_delete ON public.tasks FOR DELETE TO authenticated
  USING (public.auth_has_permission('tasks.delete'));

-- 18. task_submissions
CREATE POLICY task_submissions_select ON public.task_submissions FOR SELECT TO authenticated
  USING (submitted_by = auth.uid() OR public.auth_has_permission('tasks.read'));
CREATE POLICY task_submissions_insert ON public.task_submissions FOR INSERT TO authenticated
  WITH CHECK (submitted_by = auth.uid() AND public.auth_has_permission('tasks.read'));
CREATE POLICY task_submissions_update ON public.task_submissions FOR UPDATE TO authenticated
  USING (public.auth_has_permission('tasks.approve'))
  WITH CHECK (public.auth_has_permission('tasks.approve'));

-- 19. files
CREATE POLICY files_select ON public.files FOR SELECT TO authenticated
  USING (uploaded_by = auth.uid() OR public.auth_has_permission('documents.read') OR public.auth_has_permission('finance.read') OR public.auth_has_permission('letters.read'));
CREATE POLICY files_insert ON public.files FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid());
CREATE POLICY files_delete ON public.files FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 20. documents (strict visibility enforcement — documents.read never bypasses restricted/division)
CREATE POLICY documents_select ON public.documents FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    OR (visibility IN ('public', 'members') AND public.auth_has_permission('documents.read'))
    OR (
      visibility = 'division'
      AND public.auth_has_permission('documents.read')
      AND (division_id = public.auth_division_id() OR public.auth_has_permission('documents.read_all'))
    )
    OR (
      visibility = 'restricted'
      AND (public.auth_has_permission('documents.read_restricted') OR public.auth_has_permission('settings.read'))
    )
  );
CREATE POLICY documents_insert ON public.documents FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('documents.create') AND owner_id = auth.uid());
CREATE POLICY documents_update ON public.documents FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.auth_has_permission('documents.update'))
  WITH CHECK (owner_id = auth.uid() OR public.auth_has_permission('documents.update'));
CREATE POLICY documents_delete ON public.documents FOR DELETE TO authenticated
  USING (public.auth_has_permission('documents.delete'));

-- 21. letter_categories
CREATE POLICY letter_categories_select ON public.letter_categories FOR SELECT TO authenticated
  USING (public.auth_has_permission('letters.read'));
CREATE POLICY letter_categories_insert ON public.letter_categories FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('settings.update'));
CREATE POLICY letter_categories_update ON public.letter_categories FOR UPDATE TO authenticated
  USING (public.auth_has_permission('settings.update'))
  WITH CHECK (public.auth_has_permission('settings.update'));

-- 22. letter_sequences (read-only; mutated exclusively by rpc_issue_letter)
CREATE POLICY letter_sequences_select ON public.letter_sequences FOR SELECT TO authenticated
  USING (public.auth_has_permission('letters.read'));

-- 23. letters (issued letters immutable except status -> archived/void; issued_number protected)
CREATE OR REPLACE FUNCTION public.protect_issued_letter_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF OLD.status IN ('issued', 'archived', 'void') THEN
    IF NEW.issued_number IS DISTINCT FROM OLD.issued_number
       OR NEW.issued_year IS DISTINCT FROM OLD.issued_year
       OR NEW.sequence_no IS DISTINCT FROM OLD.sequence_no
       OR NEW.subject IS DISTINCT FROM OLD.subject
       OR NEW.recipient IS DISTINCT FROM OLD.recipient
       OR NEW.sender IS DISTINCT FROM OLD.sender
       OR NEW.body IS DISTINCT FROM OLD.body
       OR NEW.category_code IS DISTINCT FROM OLD.category_code
       OR NEW.direction IS DISTINCT FROM OLD.direction THEN
      RAISE EXCEPTION 'Issued letters are immutable; only status (archived/void) and signature_status may change.';
    END IF;
    IF OLD.status = 'issued' AND NEW.status NOT IN ('issued', 'archived', 'void') THEN
      RAISE EXCEPTION 'Invalid status transition from issued letter.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_issued_letter_fields() FROM PUBLIC;

CREATE TRIGGER trg_letters_protect_issued
  BEFORE UPDATE ON public.letters
  FOR EACH ROW EXECUTE FUNCTION public.protect_issued_letter_fields();

CREATE POLICY letters_select ON public.letters FOR SELECT TO authenticated
  USING (public.auth_has_permission('letters.read'));
CREATE POLICY letters_insert ON public.letters FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_has_permission('letters.create')
    AND created_by = auth.uid()
    AND status = 'draft'
    AND issued_number IS NULL
    AND issued_year IS NULL
    AND sequence_no IS NULL
  );
CREATE POLICY letters_update ON public.letters FOR UPDATE TO authenticated
  USING (public.auth_has_permission('letters.update') AND status IN ('draft', 'pending_approval', 'approved', 'issued'))
  WITH CHECK (
    public.auth_has_permission('letters.update')
    AND (
      (status IN ('draft', 'pending_approval') AND issued_number IS NULL AND issued_year IS NULL AND sequence_no IS NULL)
      OR (status IN ('archived', 'void') AND issued_number IS NOT NULL)
    )
  );
CREATE POLICY letters_delete ON public.letters FOR DELETE TO authenticated
  USING (public.auth_has_permission('letters.delete') AND status = 'draft' AND issued_number IS NULL);

-- 24. letter_approvals (append-only authentic trail)
CREATE POLICY letter_approvals_select ON public.letter_approvals FOR SELECT TO authenticated
  USING (public.auth_has_permission('letters.read'));
CREATE POLICY letter_approvals_insert ON public.letter_approvals FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('letters.approve') AND approver_id = auth.uid());

-- 25. budgets
CREATE POLICY budgets_select ON public.budgets FOR SELECT TO authenticated
  USING (public.auth_has_permission('finance.read') OR (division_id = public.auth_division_id() AND public.auth_has_permission('analytics.read')));
CREATE POLICY budgets_insert ON public.budgets FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('finance.create'));
CREATE POLICY budgets_update ON public.budgets FOR UPDATE TO authenticated
  USING (public.auth_has_permission('finance.update'))
  WITH CHECK (public.auth_has_permission('finance.update'));
CREATE POLICY budgets_delete ON public.budgets FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 26. financial_transactions (no self-approval; approved rows immutable via trigger + RLS)
CREATE POLICY fin_tx_select ON public.financial_transactions FOR SELECT TO authenticated
  USING (public.auth_has_permission('finance.read'));
CREATE POLICY fin_tx_insert ON public.financial_transactions FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_has_permission('finance.create')
    AND recorded_by = auth.uid()
    AND status = 'pending'
    AND approved_by IS NULL
  );
CREATE POLICY fin_tx_update_pending ON public.financial_transactions FOR UPDATE TO authenticated
  USING (public.auth_has_permission('finance.update') AND status = 'pending')
  WITH CHECK (public.auth_has_permission('finance.update') AND status = 'pending' AND approved_by IS NULL);
CREATE POLICY fin_tx_approve ON public.financial_transactions FOR UPDATE TO authenticated
  USING (public.auth_has_permission('finance.approve') AND status = 'pending')
  WITH CHECK (
    public.auth_has_permission('finance.approve')
    AND status IN ('approved', 'rejected')
    AND approved_by = auth.uid()
  );

-- 27. inventory_items
CREATE POLICY inv_items_select ON public.inventory_items FOR SELECT TO authenticated
  USING (public.auth_has_permission('inventory.read'));
CREATE POLICY inv_items_insert ON public.inventory_items FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('inventory.create'));
CREATE POLICY inv_items_update ON public.inventory_items FOR UPDATE TO authenticated
  USING (public.auth_has_permission('inventory.update'))
  WITH CHECK (public.auth_has_permission('inventory.update'));
CREATE POLICY inv_items_delete ON public.inventory_items FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 28. inventory_loans (read-only; mutated exclusively by rpc_borrow_item / rpc_return_item)
CREATE POLICY inv_loans_select ON public.inventory_loans FOR SELECT TO authenticated
  USING (borrower_member_id = public.auth_member_id() OR public.auth_has_permission('inventory.read'));

-- 29. recruitment_batches
CREATE POLICY rec_batches_select ON public.recruitment_batches FOR SELECT TO authenticated
  USING (public.auth_has_permission('recruitment.read') OR public.auth_has_permission('recruitment.apply'));
CREATE POLICY rec_batches_insert ON public.recruitment_batches FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('recruitment.create'));
CREATE POLICY rec_batches_update ON public.recruitment_batches FOR UPDATE TO authenticated
  USING (public.auth_has_permission('recruitment.update'))
  WITH CHECK (public.auth_has_permission('recruitment.update'));
CREATE POLICY rec_batches_delete ON public.recruitment_batches FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 30. recruitment_applicants (applicants can read own record only; never self-edit scores/decisions)
CREATE POLICY rec_applicants_select ON public.recruitment_applicants FOR SELECT TO authenticated
  USING (
    profile_id = auth.uid()
    OR (
      public.auth_has_permission('recruitment.read')
      AND (public.auth_has_permission('settings.update') OR preferred_division_id = public.auth_division_id() OR public.auth_has_permission('analytics.read'))
    )
  );
CREATE POLICY rec_applicants_insert ON public.recruitment_applicants FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('recruitment.create'));
CREATE POLICY rec_applicants_update ON public.recruitment_applicants FOR UPDATE TO authenticated
  USING (
    public.auth_has_permission('recruitment.update')
    AND transferred_member_id IS NULL
    AND (public.auth_has_permission('settings.update') OR preferred_division_id = public.auth_division_id())
  )
  WITH CHECK (
    public.auth_has_permission('recruitment.update')
    AND transferred_member_id IS NULL
    AND (public.auth_has_permission('settings.update') OR preferred_division_id = public.auth_division_id())
  );
CREATE POLICY rec_applicants_delete ON public.recruitment_applicants FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 31. projects
CREATE POLICY projects_select ON public.projects FOR SELECT TO authenticated
  USING (public.auth_has_permission('projects.read'));
CREATE POLICY projects_insert ON public.projects FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('projects.create'));
CREATE POLICY projects_update ON public.projects FOR UPDATE TO authenticated
  USING (leader_member_id = public.auth_member_id() OR public.auth_has_permission('projects.update'))
  WITH CHECK (leader_member_id = public.auth_member_id() OR public.auth_has_permission('projects.update'));
CREATE POLICY projects_delete ON public.projects FOR DELETE TO authenticated
  USING (public.auth_has_permission('projects.delete'));

-- 32. project_members
CREATE POLICY project_members_select ON public.project_members FOR SELECT TO authenticated
  USING (public.auth_has_permission('projects.read'));
CREATE POLICY project_members_insert ON public.project_members FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('projects.update'));
CREATE POLICY project_members_update ON public.project_members FOR UPDATE TO authenticated
  USING (public.auth_has_permission('projects.update'))
  WITH CHECK (public.auth_has_permission('projects.update'));
CREATE POLICY project_members_delete ON public.project_members FOR DELETE TO authenticated
  USING (public.auth_has_permission('projects.update'));

-- 33. project_milestones
CREATE POLICY project_milestones_select ON public.project_milestones FOR SELECT TO authenticated
  USING (public.auth_has_permission('projects.read'));
CREATE POLICY project_milestones_insert ON public.project_milestones FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('projects.update'));
CREATE POLICY project_milestones_update ON public.project_milestones FOR UPDATE TO authenticated
  USING (public.auth_has_permission('projects.update'))
  WITH CHECK (public.auth_has_permission('projects.update'));
CREATE POLICY project_milestones_delete ON public.project_milestones FOR DELETE TO authenticated
  USING (public.auth_has_permission('projects.update'));

-- 34. knowledge_articles
CREATE POLICY knowledge_articles_select ON public.knowledge_articles FOR SELECT TO authenticated
  USING (status = 'published' OR author_id = auth.uid() OR public.auth_has_permission('knowledge.read'));
CREATE POLICY knowledge_articles_insert ON public.knowledge_articles FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('knowledge.create') AND author_id = auth.uid());
CREATE POLICY knowledge_articles_update ON public.knowledge_articles FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR public.auth_has_permission('knowledge.update'))
  WITH CHECK (author_id = auth.uid() OR public.auth_has_permission('knowledge.update'));
CREATE POLICY knowledge_articles_delete ON public.knowledge_articles FOR DELETE TO authenticated
  USING (public.auth_has_permission('knowledge.delete'));

-- 35. knowledge_revisions (append-only)
CREATE POLICY knowledge_revisions_select ON public.knowledge_revisions FOR SELECT TO authenticated
  USING (public.auth_has_permission('knowledge.read'));
CREATE POLICY knowledge_revisions_insert ON public.knowledge_revisions FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('knowledge.update') AND edited_by = auth.uid());

-- 36. news_articles
CREATE POLICY news_articles_select ON public.news_articles FOR SELECT TO authenticated
  USING (status = 'published' OR public.auth_has_permission('public_content.read'));
CREATE POLICY news_articles_insert ON public.news_articles FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('public_content.create') AND author_id = auth.uid());
CREATE POLICY news_articles_update ON public.news_articles FOR UPDATE TO authenticated
  USING (public.auth_has_permission('public_content.update'))
  WITH CHECK (public.auth_has_permission('public_content.update'));
CREATE POLICY news_articles_delete ON public.news_articles FOR DELETE TO authenticated
  USING (public.auth_has_permission('public_content.delete'));

-- 37. achievements
CREATE POLICY achievements_select ON public.achievements FOR SELECT TO authenticated
  USING (status = 'published' OR public.auth_has_permission('public_content.read'));
CREATE POLICY achievements_insert ON public.achievements FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_permission('public_content.create'));
CREATE POLICY achievements_update ON public.achievements FOR UPDATE TO authenticated
  USING (public.auth_has_permission('public_content.update'))
  WITH CHECK (public.auth_has_permission('public_content.update'));
CREATE POLICY achievements_delete ON public.achievements FOR DELETE TO authenticated
  USING (public.auth_has_permission('public_content.delete'));

-- 38. contact_inquiries
CREATE POLICY contact_inquiries_select ON public.contact_inquiries FOR SELECT TO authenticated
  USING (public.auth_has_permission('public_content.read') OR public.auth_has_permission('settings.read'));
CREATE POLICY contact_inquiries_update ON public.contact_inquiries FOR UPDATE TO authenticated
  USING (public.auth_has_permission('public_content.update'))
  WITH CHECK (public.auth_has_permission('public_content.update'));
CREATE POLICY contact_inquiries_delete ON public.contact_inquiries FOR DELETE TO authenticated
  USING (public.auth_has_permission('settings.update'));

-- 39. notifications (strictly user-private)
CREATE POLICY notifications_select ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY notifications_update ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
CREATE POLICY notifications_delete ON public.notifications FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.auth_has_permission('settings.update'));

-- 40. audit_logs (read-only for super_admin / audit.read; append-only via system triggers/RPCs)
CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT TO authenticated
  USING (public.auth_has_permission('audit.read'));
