-- ============================================================================
-- Migration: 20260914000000_organization_settings_and_document_header.sql
-- Module: Owner Common Settings & ERP Document Generation
-- Purpose: Add company website, GSTIN, PAN, registered address, logo_url,
--          letterhead_url, and document_header_preference to public.organizations.
--          Create private storage bucket 'organization-assets' with strict RLS.
-- ============================================================================

-- 1. EXTEND ORGANIZATIONS TABLE WITH LEGAL & BRANDING FIELDS
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS gstin text,
  ADD COLUMN IF NOT EXISTS pan text,
  ADD COLUMN IF NOT EXISTS registered_address text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS letterhead_url text,
  ADD COLUMN IF NOT EXISTS document_header_preference text NOT NULL DEFAULT 'logo';

-- Check constraint for document_header_preference ('logo' vs 'letterhead')
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_organizations_document_header_preference'
  ) THEN
    ALTER TABLE public.organizations
      ADD CONSTRAINT chk_organizations_document_header_preference
      CHECK (document_header_preference IN ('logo', 'letterhead'));
  END IF;
END $$;

-- 2. CREATE STORAGE BUCKET FOR ORGANIZATION ASSETS (LOGO & LETTERHEAD)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'organization-assets',
  'organization-assets',
  false,
  5242880, -- 5MB limit
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'];

-- 3. STORAGE RLS POLICIES FOR ORGANIZATION ASSETS
-- Staff read policy: Authenticated staff members can read assets belonging to their organization
DROP POLICY IF EXISTS "org_assets_staff_read" ON storage.objects;
CREATE POLICY "org_assets_staff_read"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'organization-assets'
  AND (storage.foldername(name))[1]::uuid IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
  )
);

-- Owner insert policy: Only active owners of the organization can upload assets for their organization
DROP POLICY IF EXISTS "org_assets_owner_insert" ON storage.objects;
CREATE POLICY "org_assets_owner_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'organization-assets'
  AND (storage.foldername(name))[1]::uuid IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
);

-- Owner update policy: Only active owners of the organization can update assets for their organization
DROP POLICY IF EXISTS "org_assets_owner_update" ON storage.objects;
CREATE POLICY "org_assets_owner_update"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'organization-assets'
  AND (storage.foldername(name))[1]::uuid IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
)
WITH CHECK (
  bucket_id = 'organization-assets'
  AND (storage.foldername(name))[1]::uuid IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
);

-- Owner delete policy: Only active owners of the organization can delete assets for their organization
DROP POLICY IF EXISTS "org_assets_owner_delete" ON storage.objects;
CREATE POLICY "org_assets_owner_delete"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'organization-assets'
  AND (storage.foldername(name))[1]::uuid IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
);
