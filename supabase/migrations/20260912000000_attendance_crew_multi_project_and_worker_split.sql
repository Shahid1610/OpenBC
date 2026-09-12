-- ============================================================================
-- Migration: 20260912000000_attendance_crew_multi_project_and_worker_split.sql
-- Module: Common & Project Attendance Enhancements
-- Capabilities: Contractor Crew Multi-Project & Worker Split Attendance
-- Status: PREPARED / UNAPPLIED (Pending explicit authorization)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Table public.contractor_crew_project_assignments
-- Enables crews to be assigned concurrently to multiple projects with distinct headcounts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contractor_crew_project_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  crew_id uuid NOT NULL REFERENCES public.contractor_crews(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  assigned_headcount integer NOT NULL DEFAULT 0 CHECK (assigned_headcount >= 0),
  is_active boolean NOT NULL DEFAULT true,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  unassigned_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Partial unique index: A crew can only be actively assigned to a given project ONCE at a time.
-- Does NOT prevent historical reassignment after unassignment (is_active = false).
CREATE UNIQUE INDEX IF NOT EXISTS uq_ccpa_crew_project_active 
ON public.contractor_crew_project_assignments (crew_id, project_id) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_ccpa_org 
ON public.contractor_crew_project_assignments (organization_id);

CREATE INDEX IF NOT EXISTS idx_ccpa_crew_active 
ON public.contractor_crew_project_assignments (crew_id) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_ccpa_project_active 
ON public.contractor_crew_project_assignments (project_id) 
WHERE is_active = true;

-- ----------------------------------------------------------------------------
-- Section 2: Backfill Existing contractor_crews Project Relationships
-- Preserves existing crews by creating active assignment records
-- ----------------------------------------------------------------------------
INSERT INTO public.contractor_crew_project_assignments (
  organization_id,
  crew_id,
  project_id,
  assigned_headcount,
  is_active,
  assigned_at
)
SELECT 
  cc.organization_id,
  cc.id AS crew_id,
  cc.project_id,
  coalesce(cc.contracted_headcount, 0) AS assigned_headcount,
  true AS is_active,
  coalesce(cc.created_at, now()) AS assigned_at
FROM public.contractor_crews cc
WHERE cc.project_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.contractor_crew_project_assignments ccpa
    WHERE ccpa.crew_id = cc.id 
      AND ccpa.project_id = cc.project_id 
      AND ccpa.is_active = true
  );

-- ----------------------------------------------------------------------------
-- Section 3: Hardened Row Level Security for contractor_crew_project_assignments
-- Strict co-tenant boundary: organization isolation and owner management
-- ----------------------------------------------------------------------------
ALTER TABLE public.contractor_crew_project_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ccpa_select_org_members" ON public.contractor_crew_project_assignments;
DROP POLICY IF EXISTS "ccpa_insert_owners" ON public.contractor_crew_project_assignments;
DROP POLICY IF EXISTS "ccpa_update_owners" ON public.contractor_crew_project_assignments;
DROP POLICY IF EXISTS "ccpa_delete_owners" ON public.contractor_crew_project_assignments;

-- SELECT: Active organization members can view assignments
CREATE POLICY "ccpa_select_org_members" ON public.contractor_crew_project_assignments
FOR SELECT TO authenticated
USING (
  organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
  )
);

-- INSERT: Organization owners only. Crew and Project must belong to the user's organization.
CREATE POLICY "ccpa_insert_owners" ON public.contractor_crew_project_assignments
FOR INSERT TO authenticated
WITH CHECK (
  organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
  AND EXISTS (
    SELECT 1 FROM public.contractor_crews cc
    WHERE cc.id = contractor_crew_project_assignments.crew_id
      AND cc.organization_id = contractor_crew_project_assignments.organization_id
  )
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = contractor_crew_project_assignments.project_id
      AND p.organization_id = contractor_crew_project_assignments.organization_id
  )
);

-- UPDATE: Organization owners only with strict co-tenant verification
CREATE POLICY "ccpa_update_owners" ON public.contractor_crew_project_assignments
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
  AND EXISTS (
    SELECT 1 FROM public.contractor_crews cc
    WHERE cc.id = contractor_crew_project_assignments.crew_id
      AND cc.organization_id = contractor_crew_project_assignments.organization_id
  )
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = contractor_crew_project_assignments.project_id
      AND p.organization_id = contractor_crew_project_assignments.organization_id
  )
);

-- DELETE: Organization owners only
CREATE POLICY "ccpa_delete_owners" ON public.contractor_crew_project_assignments
FOR DELETE TO authenticated
USING (
  organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  )
);

-- ----------------------------------------------------------------------------
-- Section 4: Crew Attendance Unique Constraint
-- Prevents duplicate attendance for the same crew, project, and date
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_cca_crew_project_date 
ON public.contractor_crew_attendance (crew_id, project_id, attendance_date);

-- ----------------------------------------------------------------------------
-- Section 5: Worker Split Attendance Unique Constraint
-- Allows multiple records on the same date provided project_id is distinct
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_wa_worker_project_date 
ON public.worker_attendance (worker_id, project_id, attendance_date);

-- ----------------------------------------------------------------------------
-- Section 6: Hardened Labor Cost Trigger for Proportional Hours
-- Calculates base labor cost proportionally when hours_worked is provided,
-- while falling back to status enum for normal attendance.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_post_attendance_labor_cost() RETURNS trigger
SECURITY DEFINER AS $$
DECLARE
  v_org_id uuid;
  v_wage numeric(10, 2);
  v_std_hours numeric(4, 2);
  v_ot_mult numeric(3, 2);
  v_base_cost numeric(14, 2);
  v_ot_cost numeric(14, 2);
BEGIN
  IF NEW.boq_item_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT w.wage_per_day, p.organization_id INTO v_wage, v_org_id
  FROM workers w JOIN projects p ON p.id = NEW.project_id
  WHERE w.id = NEW.worker_id;

  SELECT standard_hours_per_day, overtime_rate_multiplier INTO v_std_hours, v_ot_mult
  FROM organization_labour_settings WHERE organization_id = v_org_id;

  v_std_hours := coalesce(v_std_hours, 8);
  v_ot_mult := coalesce(v_ot_mult, 1.5);

  -- When hours_worked is provided and positive, calculate exact proportional base cost capped at std_hours
  IF NEW.hours_worked IS NOT NULL AND NEW.hours_worked > 0 THEN
    v_base_cost := round((v_wage / v_std_hours) * LEAST(NEW.hours_worked, v_std_hours), 2);
  ELSE
    -- Preserves 100% backward compatibility for standard/non-split attendance
    v_base_cost := CASE NEW.status
      WHEN 'present' THEN v_wage
      WHEN 'half_day' THEN round(v_wage / 2, 2)
      ELSE 0
    END;
  END IF;

  v_ot_cost := round((v_wage / v_std_hours) * v_ot_mult * coalesce(NEW.overtime_hours, 0), 2);

  INSERT INTO public.cost_spend_entries (boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
  VALUES (
    NEW.boq_item_id,
    v_base_cost + v_ot_cost,
    'Attendance — ' || NEW.attendance_date,
    NEW.attendance_date,
    'attendance'::cost_spend_source, NEW.id, NEW.marked_by
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
