-- ============================================
-- Media Module (ERP, project-scoped)
-- Project: vkophlvkokbnsvrrkbuz
--
-- Owner-facing media library replacing the legacy client-module media
-- gallery. Images are stored already-compressed (WebP 2560px @ 0.85) in the
-- existing `project-media` bucket; documents reuse `project-documents`.
--
-- Structure:
--   media_folders   -> free-form folders per project (owner-create/rename)
--   media_photos    -> compressed images, optionally inside a folder
--   media_documents -> flat document list (name + file)
--
-- Module: the `media` catalog row is repurposed from `client_module` to the
-- ERP scope so the sidebar now links `/projects/{id}/media` (a
-- procurement-style owner module) instead of `/client-module/media`.
-- ============================================

-- ------------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------------
create table public.media_folders (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  name        text not null,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (project_id, name)
);
create index media_folders_project_id_idx on public.media_folders (project_id);

create table public.media_photos (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references public.projects(id) on delete cascade,
  folder_id       uuid references public.media_folders(id) on delete set null,
  caption         text,
  storage_path    text not null unique,
  mime_type       text,
  width           integer,
  height          integer,
  original_size   bigint,
  compressed_size bigint,
  uploaded_by     uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index media_photos_project_folder_idx on public.media_photos (project_id, folder_id);
create index media_photos_created_at_idx on public.media_photos (project_id, created_at);

create table public.media_documents (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects(id) on delete cascade,
  name         text not null,
  mime_type    text,
  file_size    bigint,
  storage_path text not null unique,
  uploaded_by  uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index media_documents_project_idx on public.media_documents (project_id);

-- ------------------------------------------------------------------
-- 2. Row Level Security
--    Staff read; owner manages. Mirrors boq_items policies.
-- ------------------------------------------------------------------
alter table public.media_folders enable row level security;
alter table public.media_photos enable row level security;
alter table public.media_documents enable row level security;

-- media_folders
drop policy if exists "staff read media folders" on public.media_folders;
create policy "staff read media folders"
on public.media_folders for select to authenticated
using (has_staff_project_access(project_id) or is_super_admin());

drop policy if exists "owner manage media folders" on public.media_folders;
create policy "owner manage media folders"
on public.media_folders for all to authenticated
using (is_project_owner(project_id)) with check (is_project_owner(project_id));

-- media_photos
drop policy if exists "staff read media photos" on public.media_photos;
create policy "staff read media photos"
on public.media_photos for select to authenticated
using (has_staff_project_access(project_id) or is_super_admin());

drop policy if exists "owner manage media photos" on public.media_photos;
create policy "owner manage media photos"
on public.media_photos for all to authenticated
using (is_project_owner(project_id)) with check (is_project_owner(project_id));

-- media_documents
drop policy if exists "staff read media documents" on public.media_documents;
create policy "staff read media documents"
on public.media_documents for select to authenticated
using (has_staff_project_access(project_id) or is_super_admin());

drop policy if exists "owner manage media documents" on public.media_documents;
create policy "owner manage media documents"
on public.media_documents for all to authenticated
using (is_project_owner(project_id)) with check (is_project_owner(project_id));

-- ------------------------------------------------------------------
-- 3. Module catalog: repurpose `media` to the ERP scope
--    (legacy row was category = client_module, is_addon = true)
-- ------------------------------------------------------------------
update public.modules
set category = 'erp', is_addon = false
where key = 'media';

insert into public.modules (key, name, category, scope, requires_modules, is_addon)
values ('media', 'Media', 'erp', 'project', array[]::text[], false)
on conflict (key) do nothing;

-- ------------------------------------------------------------------
-- 4. Enable the module for every organization (idempotent)
-- ------------------------------------------------------------------
insert into public.organization_modules (organization_id, module_key, enabled, enabled_at)
select o.id, 'media', true, now() from public.organizations o
on conflict (organization_id, module_key) do nothing;