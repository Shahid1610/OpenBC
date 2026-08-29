-- RLS Policies for Engineer Tables
-- Run this in Supabase Dashboard → SQL Editor
-- These enable authenticated users to INSERT, SELECT, UPDATE, DELETE
-- on all engineer-facing tables. Adjust USING() if you want to restrict
-- to project membership only.

-- ============ TASKS ============
CREATE POLICY "Eng tasks insert" ON tasks FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Eng tasks select" ON tasks FOR SELECT TO authenticated USING (true);
CREATE POLICY "Eng tasks update" ON tasks FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Eng tasks delete" ON tasks FOR DELETE TO authenticated USING (true);

-- ============ ISSUES ============
CREATE POLICY "Eng issues insert" ON issues FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Eng issues select" ON issues FOR SELECT TO authenticated USING (true);
CREATE POLICY "Eng issues update" ON issues FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Eng issues delete" ON issues FOR DELETE TO authenticated USING (true);

-- ============ SITE UPDATES ============
CREATE POLICY "Eng site_updates insert" ON site_updates FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Eng site_updates select" ON site_updates FOR SELECT TO authenticated USING (true);
CREATE POLICY "Eng site_updates update" ON site_updates FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Eng site_updates delete" ON site_updates FOR DELETE TO authenticated USING (true);

-- ============ MEDIA (photos) ============
CREATE POLICY "Eng media insert" ON media FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Eng media select" ON media FOR SELECT TO authenticated USING (true);
CREATE POLICY "Eng media update" ON media FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Eng media delete" ON media FOR DELETE TO authenticated USING (true);

-- ============ DOCUMENTS ============
CREATE POLICY "Eng documents insert" ON documents FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Eng documents select" ON documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "Eng documents update" ON documents FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Eng documents delete" ON documents FOR DELETE TO authenticated USING (true);

-- ============ PHASES / MILESTONES ============
CREATE POLICY "Eng phases select" ON phases FOR SELECT TO authenticated USING (true);
CREATE POLICY "Eng milestones select" ON milestones FOR SELECT TO authenticated USING (true);

-- ============ STORAGE BUCKETS ============
-- project-media bucket
CREATE POLICY "project-media upload" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'project-media');
CREATE POLICY "project-media read" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'project-media');
CREATE POLICY "project-media delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'project-media');

-- project-documents bucket
CREATE POLICY "project-documents upload" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'project-documents');
CREATE POLICY "project-documents read" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'project-documents');
CREATE POLICY "project-documents delete" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'project-documents');

-- ============ VERIFY ============
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename;
