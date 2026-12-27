-- ============================================================================
-- Migration 0020: Scoped Super Admin Bypass Remediation — Restricted Documents
--
-- Policy Decision (Option A):
-- - `documents.read_restricted` is strictly exclusive to active Chairperson
--   (`ketua`) and Vice Chairperson (`wakil_ketua`) with explicit permission.
-- - `super_admin` does NOT receive access to restricted documents via the
--   global bypass in `auth_has_permission()`.
-- - Global `public.auth_has_permission(text)` is NOT modified so all other
--   RMS modules remain unaffected.
-- - `documents_insert`, `documents_update`, and `documents_delete` policies
--   remain untouched.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.auth_can_read_restricted_documents()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    WHEN NOT public.is_active_auth_user(auth.uid()) THEN false
    ELSE EXISTS (
      SELECT 1
        FROM public.user_roles ur
        JOIN public.profiles pr             ON pr.id = ur.user_id
        JOIN public.roles r                 ON r.id  = ur.role_id
        JOIN public.role_permissions rp     ON rp.role_id = r.id
        JOIN public.permissions perm        ON perm.id = rp.permission_id
        JOIN public.members m               ON m.profile_id = ur.user_id
        JOIN public.member_periods mp       ON mp.member_id = m.id
        JOIN public.organization_periods op ON op.id = mp.period_id
       WHERE ur.user_id = auth.uid()
         AND pr.is_active = true
         AND ur.revoked_at IS NULL
         AND r.key IN ('ketua', 'wakil_ketua')
         AND perm.key = 'documents.read_restricted'
         AND m.status = 'active'
         AND mp.status = 'active'
         AND op.is_current = true
         AND op.status = 'active'
         AND ur.period_id = op.id
         AND (ur.division_id IS NULL OR ur.division_id = mp.division_id)
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.auth_can_read_restricted_documents() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.auth_can_read_restricted_documents() FROM anon;
GRANT EXECUTE ON FUNCTION public.auth_can_read_restricted_documents() TO authenticated;

DROP POLICY IF EXISTS documents_select ON public.documents;

CREATE POLICY documents_select ON public.documents
  FOR SELECT
  TO authenticated
  USING (
    owner_id = auth.uid()
    OR (
      visibility IN ('public', 'members')
      AND public.auth_has_permission('documents.read')
    )
    OR (
      visibility = 'division'
      AND public.auth_has_permission('documents.read')
      AND (
        division_id = public.auth_division_id()
        OR public.auth_has_permission('documents.read_all')
      )
    )
    OR (
      visibility = 'restricted'
      AND public.auth_can_read_restricted_documents()
    )
  );
