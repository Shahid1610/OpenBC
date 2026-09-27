-- ============================================================================
-- Migration: 20260910000000_attendance_enhancements.sql
-- Module: Attendance Enhancements
-- Source of Truth: Approved Attendance Enhancement Specification
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Add nullable aadhaar_number column to public.workers
-- ----------------------------------------------------------------------------
ALTER TABLE public.workers 
ADD COLUMN IF NOT EXISTS aadhaar_number text NULL;

-- ----------------------------------------------------------------------------
-- Section 2: Aadhaar Format Validation (exactly 12 digits or null)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_workers_aadhaar_format'
  ) THEN
    ALTER TABLE public.workers 
    ADD CONSTRAINT chk_workers_aadhaar_format 
    CHECK (aadhaar_number IS NULL OR aadhaar_number ~ '^\d{12}$');
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 3: Organization-scoped partial unique index for workers.phone
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_workers_org_phone 
ON public.workers (organization_id, phone) 
WHERE phone IS NOT NULL AND phone <> '' AND phone <> '000000000';

-- ----------------------------------------------------------------------------
-- Section 4: Organization-scoped partial unique index for workers.aadhaar_number
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_workers_org_aadhaar 
ON public.workers (organization_id, aadhaar_number) 
WHERE aadhaar_number IS NOT NULL AND aadhaar_number <> '';

-- ----------------------------------------------------------------------------
-- Section 5: Project-scoped case-insensitive unique index for contractor_crews
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_contractor_crews_project_company 
ON public.contractor_crews (project_id, lower(trim(company_name)));

-- ----------------------------------------------------------------------------
-- Section 6: Enforce one active project assignment globally per worker
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_wpa_worker_active 
ON public.worker_project_assignments (worker_id) 
WHERE is_active = true;

