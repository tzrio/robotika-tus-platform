-- ============================================================================
-- Migration 0023: Close Restricted Document Owner Bypass on Documents & Storage
--
-- Security Remediation:
-- - Ensures `owner_id = auth.uid()` ONLY applies to non-restricted documents
--   (`visibility <> 'restricted'`).
-- - Adds `SECURITY DEFINER` helper `public.auth_can_access_rms_document_object(text)`
--   so `LEFT JOIN public.documents` under caller RLS can NEVER mask a restricted
--   document into an "orphan" (`d.id IS NULL`) to bypass via `uploaded_by`.
-- - For `visibility = 'restricted'`, BOTH `public.documents` (`documents_select`)
--   and `storage.objects` (`rms_documents_storage_select`) strictly require
--   `public.auth_can_read_restricted_documents()` (active Chairperson & Vice
--   Chairperson ONLY).
-- - Neither a regular member owner nor a Super Admin owner can bypass
--   restricted document boundaries via table queries or direct Storage API.
-- ============================================================================

DROP POLICY IF EXISTS documents_select ON public.documents;

CREATE POLICY documents_select ON public.documents
  FOR SELECT
  TO authenticated
  USING (
    (visibility <> 'restricted' AND owner_id = auth.uid())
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

CREATE OR REPLACE FUNCTION public.auth_can_access_rms_document_object(p_storage_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL OR p_storage_path IS NULL THEN false
    WHEN NOT public.is_active_auth_user(auth.uid()) THEN false
    ELSE EXISTS (
      SELECT 1
        FROM public.files f
       WHERE f.bucket = 'rms-documents'
         AND f.storage_path = p_storage_path
         AND (
           -- Case 1: Linked to one or more documents rows
           (
             EXISTS (SELECT 1 FROM public.documents d WHERE d.file_id = f.id)
             AND EXISTS (
               SELECT 1
                 FROM public.documents d
                WHERE d.file_id = f.id
                  AND (
                    (d.visibility = 'restricted' AND public.auth_can_read_restricted_documents())
                    OR (
                      d.visibility <> 'restricted'
                      AND (
                        d.owner_id = auth.uid()
                        OR (
                          d.visibility IN ('public', 'members')
                          AND public.auth_has_permission('documents.read')
                        )
                        OR (
                          d.visibility = 'division'
                          AND public.auth_has_permission('documents.read')
                          AND (
                            d.division_id = public.auth_division_id()
                            OR public.auth_has_permission('documents.read_all')
                          )
                        )
                      )
                    )
                  )
             )
           )
           -- Case 2: True orphan file (no documents row references it)
           OR (
             NOT EXISTS (SELECT 1 FROM public.documents d WHERE d.file_id = f.id)
             AND f.uploaded_by = auth.uid()
           )
         )
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.auth_can_access_rms_document_object(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.auth_can_access_rms_document_object(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.auth_can_access_rms_document_object(text) TO authenticated;

DROP POLICY IF EXISTS rms_documents_storage_select ON storage.objects;

CREATE POLICY rms_documents_storage_select ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'rms-documents'
    AND public.auth_can_access_rms_document_object(storage.objects.name)
  );
