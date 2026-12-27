-- ============================================================================
-- Migration 0019: Controlled RBAC Security Remediation (GAP #1 & GAP #2)
--
-- 1. GAP #1: Grant `finance.read` to `ketua` (Chairperson) and `wakil_ketua`
--    (Vice Chairperson) so they can open `/portal/finance` to exercise their
--    approved `finance.approve` authority. No other roles are modified.
-- 2. GAP #2: Tighten `documents_select` RLS policy on `public.documents` so
--    `visibility = 'restricted'` strictly requires `documents.read_restricted`
--    (removing the legacy `OR auth_has_permission('settings.read')` fallback).
--    `documents_insert`, `documents_update`, and `documents_delete` are untouched.
-- ============================================================================

-- 1. GAP #1: Grant finance.read to ketua and wakil_ketua (idempotent)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p ON p.key = 'finance.read'
 WHERE r.key IN ('ketua', 'wakil_ketua')
ON CONFLICT DO NOTHING;

-- 2. GAP #2: Tighten documents_select RLS policy (remove settings.read fallback)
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
      AND public.auth_has_permission('documents.read_restricted')
    )
  );
