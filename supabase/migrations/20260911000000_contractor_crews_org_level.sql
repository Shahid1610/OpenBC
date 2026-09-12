-- ============================================================================
-- Migration: 20260911000000_contractor_crews_org_level.sql
-- Module: Common Attendance - Contractor Crews Core Schema Parity
-- Source of Truth: Approved Core Crew Schema Migration Specification
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Add organization_id to public.contractor_crews (Step 1: Nullable)
-- ----------------------------------------------------------------------------
ALTER TABLE public.contractor_crews 
ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE;

-- ----------------------------------------------------------------------------
-- Section 2: Backfill organization_id from projects table
-- ----------------------------------------------------------------------------
UPDATE public.contractor_crews cc
SET organization_id = p.organization_id
FROM public.projects p
WHERE cc.project_id = p.id AND cc.organization_id IS NULL;

-- ----------------------------------------------------------------------------
-- Section 3: Index on contractor_crews.organization_id
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_contractor_crews_org 
ON public.contractor_crews(organization_id);

-- ----------------------------------------------------------------------------
-- Section 4: Enforce NOT NULL on contractor_crews.organization_id
-- ----------------------------------------------------------------------------
ALTER TABLE public.contractor_crews 
ALTER COLUMN organization_id SET NOT NULL;

-- ----------------------------------------------------------------------------
-- Section 5: Make contractor_crews.project_id Nullable
-- (project_id IS NULL means Not Assigned, project_id IS NOT NULL means Assigned)
-- ----------------------------------------------------------------------------
ALTER TABLE public.contractor_crews 
ALTER COLUMN project_id DROP NOT NULL;

-- ----------------------------------------------------------------------------
-- Section 6: Add project_id to public.contractor_crew_attendance
-- (Guarantees historical project attribution independent of subsequent crew reassignments)
-- ----------------------------------------------------------------------------
ALTER TABLE public.contractor_crew_attendance 
ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE;

-- Defensive backfill in case any attendance records exist
UPDATE public.contractor_crew_attendance cca
SET project_id = cc.project_id
FROM public.contractor_crews cc
WHERE cca.crew_id = cc.id AND cca.project_id IS NULL AND cc.project_id IS NOT NULL;

-- Enforce NOT NULL on contractor_crew_attendance.project_id
ALTER TABLE public.contractor_crew_attendance 
ALTER COLUMN project_id SET NOT NULL;

-- Index on contractor_crew_attendance project and date
CREATE INDEX IF NOT EXISTS idx_cca_project_date 
ON public.contractor_crew_attendance(project_id, attendance_date);

-- ----------------------------------------------------------------------------
-- Section 7: Hardened RLS Policies for public.contractor_crews
-- (Organization-level ownership, strict tenant boundary on project_id)
-- ----------------------------------------------------------------------------
ALTER TABLE public.contractor_crews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "contractor_crews_select" ON public.contractor_crews;
DROP POLICY IF EXISTS "contractor_crews_insert" ON public.contractor_crews;
DROP POLICY IF EXISTS "contractor_crews_update" ON public.contractor_crews;
DROP POLICY IF EXISTS "contractor_crews_delete" ON public.contractor_crews;
DROP POLICY IF EXISTS "staff read contractor crews" ON public.contractor_crews;
DROP POLICY IF EXISTS "owner manage contractor crews" ON public.contractor_crews;
DROP POLICY IF EXISTS "org members read contractor crews" ON public.contractor_crews;

-- SELECT: Active organization members can view all crews owned by their organization
CREATE POLICY "contractor_crews_select" ON public.contractor_crews 
FOR SELECT TO authenticated
USING (
  organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
  )
);

-- INSERT: Organization owners can create crews; if project_id is set, it MUST belong to the same organization
CREATE POLICY "contractor_crews_insert" ON public.contractor_crews 
FOR INSERT TO authenticated
WITH CHECK (
  organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
  AND (
    project_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = contractor_crews.project_id
        AND p.organization_id = contractor_crews.organization_id
    )
  )
);

-- UPDATE: Organization owners can update crews; project_id can only be NULL or point to a project in the same organization
CREATE POLICY "contractor_crews_update" ON public.contractor_crews 
FOR UPDATE TO authenticated
USING (
  organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
)
WITH CHECK (
  organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
  AND (
    project_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = contractor_crews.project_id
        AND p.organization_id = contractor_crews.organization_id
    )
  )
);

-- DELETE: Owner-only deletion within organization
CREATE POLICY "contractor_crews_delete" ON public.contractor_crews 
FOR DELETE TO authenticated
USING (
  organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
);

-- ----------------------------------------------------------------------------
-- Section 8: Hardened RLS Policies for public.contractor_crew_attendance
-- (Dual-tenant anchor: project and crew must belong to same organization)
-- ----------------------------------------------------------------------------
ALTER TABLE public.contractor_crew_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "contractor_crew_attendance_select" ON public.contractor_crew_attendance;
DROP POLICY IF EXISTS "contractor_crew_attendance_insert" ON public.contractor_crew_attendance;
DROP POLICY IF EXISTS "contractor_crew_attendance_update" ON public.contractor_crew_attendance;
DROP POLICY IF EXISTS "contractor_crew_attendance_delete" ON public.contractor_crew_attendance;
DROP POLICY IF EXISTS "staff read contractor crew attendance" ON public.contractor_crew_attendance;
DROP POLICY IF EXISTS "owner manage contractor crew attendance" ON public.contractor_crew_attendance;
DROP POLICY IF EXISTS "staff record contractor crew attendance" ON public.contractor_crew_attendance;

-- SELECT: Active organization members can view attendance for projects in their organization
-- (Preserves historical view even if crew is reassigned to another project later)
CREATE POLICY "contractor_crew_attendance_select" ON public.contractor_crew_attendance 
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    JOIN public.organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = contractor_crew_attendance.project_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  )
);

-- INSERT: Project and Crew must both belong to the user's organization; crew must be active
CREATE POLICY "contractor_crew_attendance_insert" ON public.contractor_crew_attendance 
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 
    FROM public.projects p
    JOIN public.contractor_crews cc 
      ON cc.organization_id = p.organization_id
    JOIN public.organization_members om 
      ON om.organization_id = p.organization_id
    WHERE p.id = contractor_crew_attendance.project_id
      AND cc.id = contractor_crew_attendance.crew_id
      AND cc.status = 'active'
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  )
);

-- UPDATE: Both existing row and new values must satisfy the same strict co-tenant organization check
CREATE POLICY "contractor_crew_attendance_update" ON public.contractor_crew_attendance 
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 
    FROM public.projects p
    JOIN public.contractor_crews cc 
      ON cc.organization_id = p.organization_id
    JOIN public.organization_members om 
      ON om.organization_id = p.organization_id
    WHERE p.id = contractor_crew_attendance.project_id
      AND cc.id = contractor_crew_attendance.crew_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 
    FROM public.projects p
    JOIN public.contractor_crews cc 
      ON cc.organization_id = p.organization_id
    JOIN public.organization_members om 
      ON om.organization_id = p.organization_id
    WHERE p.id = contractor_crew_attendance.project_id
      AND cc.id = contractor_crew_attendance.crew_id
      AND cc.status = 'active'
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  )
);

-- DELETE: Owner-only deletion within organization
CREATE POLICY "contractor_crew_attendance_delete" ON public.contractor_crew_attendance 
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    JOIN public.organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = contractor_crew_attendance.project_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND om.role = 'owner'
  )
);
