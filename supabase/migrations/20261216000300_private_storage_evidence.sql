-- Nivaar Phase 2, Task 2.2 — Migration 0003
-- Private evidence storage bucket and authorized RLS policies on storage.objects.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'evidence-originals',
  'evidence-originals',
  false,
  10485760,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'audio/webm',
    'audio/ogg',
    'audio/mp4',
    'audio/mpeg'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Uploads allowed only into the caller's own prefix: <auth.uid()>/...
CREATE POLICY "Authenticated users upload evidence to own prefix"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'evidence-originals'
    AND owner_id = (SELECT auth.uid()::text)
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

-- Reads / signed URL generation allowed only for the owner or active ward officers linked via public.evidence
CREATE POLICY "Authorized evidence owners and ward officers read private evidence"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'evidence-originals'
    AND (
      owner_id = (SELECT auth.uid()::text)
      OR (SELECT private.can_access_evidence_path(name))
    )
  );
