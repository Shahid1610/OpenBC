-- ============================================
-- Fix #5 (approved): storage bucket isolation for project-media / project-documents
-- Security audit finding: cross-organization access via legacy storage policies.
-- Project: vkophlvkokbnsvrrkbuz
--
-- Context:
-- 1. Six legacy "Allow authenticated {reads,uploads,deletes}" bucket-wide
--    policies on project-media / project-documents granted EVERY authenticated
--    user (which includes every portal client and staff member across ALL
--    organizations) unrestricted list/read/delete/upload on every object in
--    those buckets. Verified live: portal clients have role 'authenticated',
--    so the cross-org exploit is real.
-- 2. Six "project-*" policies indexed (storage.foldername(name))[1], which is
--    the literal 'media' / 'documents' path segment. Real objects live at
--    media/{project_id}/{file} and documents/{project_id}/{file}, so the
--    project id is at index [2]. foldername[1]-indexed policies never match
--    real objects and are dead weight.
--
-- Changes:
--  - Drop all 12 policies above.
--  - Recreate project-scoped staff policies keyed on (storage.foldername(name))[2]
--    plus has_staff_project_access() for upload/delete (+ read for documents).
--  - Add a dedicated client READ policy for published documents only.
--
-- Media read stays covered by the existing correct public policies:
--  - "client read visible media files" (foldername[2] + client_has_project_access
--    + media visibility/hidden checks)
--  - "staff read project media files" (foldername[2] + has_staff_project_access)
--
-- Verified against live object paths:
--  project-media     : media/{project_id}/{filename}        -> project id at [2]
--  project-documents : documents/{project_id}/{filename}    -> project id at [2]
--  payment-proofs    : {org_id}/{invoice_id}/{filename}     -> org id at [1]
--    The payment-proofs policies use split_part(name,'/',1) which IS the org id
--    (no literal prefix segment), so they are correctly scoped and are NOT
--    changed here.
-- ============================================

-- 1) Drop legacy cross-org bucket-wide policies
drop policy if exists "Allow authenticated reads" on storage.objects;
drop policy if exists "Allow authenticated uploads" on storage.objects;
drop policy if exists "Allow authenticated deletes" on storage.objects;
drop policy if exists "Allow authenticated documents reads" on storage.objects;
drop policy if exists "Allow authenticated documents uploads" on storage.objects;
drop policy if exists "Allow authenticated documents deletes" on storage.objects;

-- 2) Drop dead foldername[1]-indexed scoped policies
drop policy if exists "project-media read" on storage.objects;
drop policy if exists "project-media upload" on storage.objects;
drop policy if exists "project-media delete" on storage.objects;
drop policy if exists "project-documents read" on storage.objects;
drop policy if exists "project-documents upload" on storage.objects;
drop policy if exists "project-documents delete" on storage.objects;

-- 3) Recreate project-scoped staff policies (project id at foldername[2])
create policy "project-media upload"
on storage.objects for insert to public
with check (
  bucket_id = 'project-media'
  and has_staff_project_access((storage.foldername(name))[2]::uuid)
);

create policy "project-media delete"
on storage.objects for delete to public
using (
  bucket_id = 'project-media'
  and has_staff_project_access((storage.foldername(name))[2]::uuid)
);

create policy "project-documents read"
on storage.objects for select to public
using (
  bucket_id = 'project-documents'
  and has_staff_project_access((storage.foldername(name))[2]::uuid)
);

create policy "project-documents upload"
on storage.objects for insert to public
with check (
  bucket_id = 'project-documents'
  and has_staff_project_access((storage.foldername(name))[2]::uuid)
);

create policy "project-documents delete"
on storage.objects for delete to public
using (
  bucket_id = 'project-documents'
  and has_staff_project_access((storage.foldername(name))[2]::uuid)
);

-- 4) Client read: published documents only (replaces the legacy bucket-wide
--    SELECT that the portal download route previously relied on)
create policy "client read published documents files"
on storage.objects for select to public
using (
  bucket_id = 'project-documents'
  and client_has_project_access((storage.foldername(name))[2]::uuid)
  and exists (
    select 1 from public.documents d
    where d.storage_path = storage.objects.name
      and d.status = 'published'
  )
);