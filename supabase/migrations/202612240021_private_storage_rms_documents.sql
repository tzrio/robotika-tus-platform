-- ============================================================================
-- Migration 0021: Private Supabase Storage Bucket `rms-documents` & RLS
--
-- - Creates private bucket `rms-documents` (public = false, 100 MB limit).
-- - Enforces authenticated-only Storage RLS policies backed by RBAC permissions.
-- - Idempotent: safe to apply on Local and Production.
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'rms-documents',
  'rms-documents',
  false,
  104857600,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS rms_documents_storage_select ON storage.objects;
CREATE POLICY rms_documents_storage_select ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'rms-documents'
    AND public.auth_has_permission('documents.read')
  );

DROP POLICY IF EXISTS rms_documents_storage_insert ON storage.objects;
CREATE POLICY rms_documents_storage_insert ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'rms-documents'
    AND public.auth_has_permission('documents.create')
  );

DROP POLICY IF EXISTS rms_documents_storage_delete ON storage.objects;
CREATE POLICY rms_documents_storage_delete ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'rms-documents'
    AND public.auth_has_permission('documents.delete')
  );
