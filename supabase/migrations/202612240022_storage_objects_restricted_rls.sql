-- ============================================================================
-- Migration 0022: Link Storage RLS (`storage.objects`) to `files` & `documents`
--
-- Security Hardening:
-- - Prevents direct Supabase Storage API access to `restricted` document files
--   by any role other than active Chairperson (`ketua`) and Vice Chairperson
--   (`wakil_ketua`) via `public.auth_can_read_restricted_documents()`.
-- - Super Admin does NOT gain access to restricted document binaries via
--   Storage API (`auth_has_permission('documents.read')` is no longer sufficient
--   for restricted files).
-- - Preserves non-restricted document access and uploader self-access.
-- - Idempotent: safe for Local and Production.
-- ============================================================================

DROP POLICY IF EXISTS rms_documents_storage_select ON storage.objects;

CREATE POLICY rms_documents_storage_select ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'rms-documents'
    AND EXISTS (
      SELECT 1
        FROM public.files f
        LEFT JOIN public.documents d ON d.file_id = f.id
       WHERE f.bucket = 'rms-documents'
         AND f.storage_path = storage.objects.name
         AND (
           (d.id IS NULL AND f.uploaded_by = auth.uid())
           OR (
             d.id IS NOT NULL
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
               OR (
                 d.visibility = 'restricted'
                 AND public.auth_can_read_restricted_documents()
               )
             )
           )
         )
    )
  );
