-- Phase 5 (P5) fix: align storage DELETE policies with media table RLS.
--
-- Live-verified 2026-09-24:
--   storage.objects relrowsecurity = true; buckets project-media /
--   project-documents are private (public = false).
--   Media table RLS: staff read / owner manage (is_project_owner only).
--   But storage DELETE policies "project-media delete" and
--   "project-documents delete" allowed ANY staff with project access
--   (roles {public}, qual has_staff_project_access) to delete files,
--   which the tables would never let them delete from the gallery.
--
-- Decision: storage DELETE requires is_project_owner, matching the
-- owner-manage RLS on media_folders / media_photos / media_documents.

DROP POLICY IF EXISTS "project-media delete" ON storage.objects;
CREATE POLICY "project-media delete" ON storage.objects
  FOR DELETE TO public
  USING (
    bucket_id = 'project-media'
    AND is_project_owner(((storage.foldername(name))[2])::uuid)
  );

DROP POLICY IF EXISTS "project-documents delete" ON storage.objects;
CREATE POLICY "project-documents delete" ON storage.objects
  FOR DELETE TO public
  USING (
    bucket_id = 'project-documents'
    AND is_project_owner(((storage.foldername(name))[2])::uuid)
  );