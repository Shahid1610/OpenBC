-- Membership-scoped RLS Policies for Engineer Tables
-- Run in Supabase Dashboard -> SQL Editor
-- A user can only read/write data for projects they are a member of (project_members)
-- IMPORTANT: Drop the old permissive policies first, then create these.

-- Helper: a user is a member of a project if they have an "active" row in project_members

-- ============ DROP OLD PERMISSIVE POLICIES ============
DROP POLICY IF EXISTS "Eng tasks insert" ON tasks;
DROP POLICY IF EXISTS "Eng tasks select" ON tasks;
DROP POLICY IF EXISTS "Eng tasks update" ON tasks;
DROP POLICY IF EXISTS "Eng tasks delete" ON tasks;

DROP POLICY IF EXISTS "Eng issues insert" ON issues;
DROP POLICY IF EXISTS "Eng issues select" ON issues;
DROP POLICY IF EXISTS "Eng issues update" ON issues;
DROP POLICY IF EXISTS "Eng issues delete" ON issues;

DROP POLICY IF EXISTS "Eng site_updates insert" ON site_updates;
DROP POLICY IF EXISTS "Eng site_updates select" ON site_updates;
DROP POLICY IF EXISTS "Eng site_updates update" ON site_updates;
DROP POLICY IF EXISTS "Eng site_updates delete" ON site_updates;

DROP POLICY IF EXISTS "Eng media insert" ON media;
DROP POLICY IF EXISTS "Eng media select" ON media;
DROP POLICY IF EXISTS "Eng media update" ON media;
DROP POLICY IF EXISTS "Eng media delete" ON media;

DROP POLICY IF EXISTS "Eng documents insert" ON documents;
DROP POLICY IF EXISTS "Eng documents select" ON documents;
DROP POLICY IF EXISTS "Eng documents update" ON documents;
DROP POLICY IF EXISTS "Eng documents delete" ON documents;

DROP POLICY IF EXISTS "Eng phases select" ON phases;
DROP POLICY IF EXISTS "Eng milestones select" ON milestones;

DROP POLICY IF EXISTS "project-media upload" ON storage.objects;
DROP POLICY IF EXISTS "project-media read" ON storage.objects;
DROP POLICY IF EXISTS "project-media delete" ON storage.objects;
DROP POLICY IF EXISTS "project-documents upload" ON storage.objects;
DROP POLICY IF EXISTS "project-documents read" ON storage.objects;
DROP POLICY IF EXISTS "project-documents delete" ON storage.objects;

-- ============ TASKS ============
CREATE POLICY "Eng tasks select" ON tasks FOR SELECT TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng tasks insert" ON tasks FOR INSERT TO authenticated
WITH CHECK (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng tasks update" ON tasks FOR UPDATE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng tasks delete" ON tasks FOR DELETE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));

-- ============ ISSUES ============
CREATE POLICY "Eng issues select" ON issues FOR SELECT TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng issues insert" ON issues FOR INSERT TO authenticated
WITH CHECK (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng issues update" ON issues FOR UPDATE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng issues delete" ON issues FOR DELETE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));

-- ============ SITE UPDATES ============
CREATE POLICY "Eng site_updates select" ON site_updates FOR SELECT TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng site_updates insert" ON site_updates FOR INSERT TO authenticated
WITH CHECK (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng site_updates update" ON site_updates FOR UPDATE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng site_updates delete" ON site_updates FOR DELETE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));

-- ============ MEDIA (photos) ============
CREATE POLICY "Eng media select" ON media FOR SELECT TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng media insert" ON media FOR INSERT TO authenticated
WITH CHECK (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng media update" ON media FOR UPDATE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng media delete" ON media FOR DELETE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));

-- ============ DOCUMENTS ============
CREATE POLICY "Eng documents select" ON documents FOR SELECT TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng documents insert" ON documents FOR INSERT TO authenticated
WITH CHECK (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng documents update" ON documents FOR UPDATE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng documents delete" ON documents FOR DELETE TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));

-- ============ PHASES / MILESTONES ============
CREATE POLICY "Eng phases select" ON phases FOR SELECT TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));
CREATE POLICY "Eng milestones select" ON milestones FOR SELECT TO authenticated
USING (project_id IN (SELECT project_id FROM project_members WHERE user_id = auth.uid() AND status = 'active'));

-- ============ STORAGE (path prefix is projectId/media/... and projectId/documents/...) ============
-- Storage object path format: <projectId>/media/<file> and <projectId>/documents/<file>
-- Note: storage policies cannot easily subquery, so we restrict by checking the first path segment
-- is a project the user belongs to. This uses a helper policy with a subquery on project_members.

DROP POLICY IF EXISTS "project-media all" ON storage.objects;
DROP POLICY IF EXISTS "project-documents all" ON storage.objects;

CREATE POLICY "project-media upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'project-media'
  AND (storage.foldername(name))[1] IN (
    SELECT project_id::text FROM project_members WHERE user_id = auth.uid() AND status = 'active'
  ));
CREATE POLICY "project-media read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'project-media'
  AND (storage.foldername(name))[1] IN (
    SELECT project_id::text FROM project_members WHERE user_id = auth.uid() AND status = 'active'
  ));
CREATE POLICY "project-media delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'project-media'
  AND (storage.foldername(name))[1] IN (
    SELECT project_id::text FROM project_members WHERE user_id = auth.uid() AND status = 'active'
  ));

CREATE POLICY "project-documents upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'project-documents'
  AND (storage.foldername(name))[1] IN (
    SELECT project_id::text FROM project_members WHERE user_id = auth.uid() AND status = 'active'
  ));
CREATE POLICY "project-documents read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'project-documents'
  AND (storage.foldername(name))[1] IN (
    SELECT project_id::text FROM project_members WHERE user_id = auth.uid() AND status = 'active'
  ));
CREATE POLICY "project-documents delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'project-documents'
  AND (storage.foldername(name))[1] IN (
    SELECT project_id::text FROM project_members WHERE user_id = auth.uid() AND status = 'active'
  ));

-- ============ VERIFY ============
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename;
