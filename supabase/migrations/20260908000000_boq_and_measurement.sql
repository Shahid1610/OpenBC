-- ============================================================================
-- Migration: 20260908000000_boq_and_measurement.sql
-- Module: BOQ & Measurement
-- Source of Truth: OpenBC Master Schema Final (lines 1145–1336)
--
-- Note on Option 1: trg_link_project_from_estimate() is intentionally omitted
-- until the approved Estimation schema migration is ready to run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Enum Validation
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'boq_category') THEN
    CREATE TYPE public.boq_category AS ENUM ('material', 'equipment', 'labour', 'subcontractor', 'other');
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 2: Safe Removal of Legacy BOQ Objects & Test Data
-- ----------------------------------------------------------------------------
DROP VIEW IF EXISTS public.boq_item_progress CASCADE;
DROP TABLE IF EXISTS public.boq_measurement_logs CASCADE;
DROP TABLE IF EXISTS public.boq_items CASCADE;

-- ----------------------------------------------------------------------------
-- Section 3: Recreate boq_items (Approved Master Schema lines 1195–1221)
-- ----------------------------------------------------------------------------
CREATE TABLE public.boq_items (
  id uuid NOT NULL DEFAULT gen_random_uuid (),
  project_id uuid NOT NULL,
  source_estimate_item_id uuid NULL,
  item_number integer NOT NULL,
  description text NOT NULL,
  unit text NOT NULL,
  agreed_quantity numeric(12, 2) NOT NULL,
  rate numeric(14, 2) NOT NULL,
  category public.boq_category NOT NULL,
  material_id uuid NULL,
  phase_id uuid NULL,
  agreed_amount numeric(14, 2) GENERATED ALWAYS AS (agreed_quantity * rate) STORED,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT boq_items_pkey PRIMARY KEY (id),
  CONSTRAINT boq_items_unique_number UNIQUE (project_id, item_number),
  CONSTRAINT boq_items_project_id_fkey FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT boq_items_source_item_fkey FOREIGN KEY (source_estimate_item_id) REFERENCES estimate_items (id) ON DELETE SET NULL,
  CONSTRAINT boq_items_material_id_fkey FOREIGN KEY (material_id) REFERENCES materials (id),
  CONSTRAINT boq_items_phase_id_fkey FOREIGN KEY (phase_id) REFERENCES phases (id) ON DELETE SET NULL,
  CONSTRAINT boq_items_agreed_quantity_check CHECK (agreed_quantity > 0),
  CONSTRAINT boq_items_rate_check CHECK (rate >= 0)
) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_boq_items_project ON public.boq_items USING btree (project_id) TABLESPACE pg_default;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.boq_items FOR EACH ROW EXECUTE FUNCTION set_updated_at ();

-- ----------------------------------------------------------------------------
-- Section 4: Recreate boq_measurement_logs (Approved Master Schema lines 1224–1237)
-- ----------------------------------------------------------------------------
CREATE TABLE public.boq_measurement_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid (),
  boq_item_id uuid NOT NULL,
  measured_quantity_to_date numeric(12, 2) NOT NULL,
  note text NULL,
  logged_by uuid NULL,
  logged_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT boq_measurement_logs_pkey PRIMARY KEY (id),
  CONSTRAINT bml_boq_item_id_fkey FOREIGN KEY (boq_item_id) REFERENCES boq_items (id) ON DELETE CASCADE,
  CONSTRAINT bml_logged_by_fkey FOREIGN KEY (logged_by) REFERENCES profiles (id),
  CONSTRAINT bml_quantity_check CHECK (measured_quantity_to_date >= 0)
) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_bml_item_logged ON public.boq_measurement_logs USING btree (boq_item_id, logged_at desc) TABLESPACE pg_default;

-- ----------------------------------------------------------------------------
-- Section 5: Derived View boq_item_current_progress (Approved Master Schema lines 1240–1246)
-- ----------------------------------------------------------------------------
CREATE VIEW public.boq_item_current_progress AS
SELECT DISTINCT ON (boq_item_id)
  boq_item_id,
  measured_quantity_to_date,
  logged_at
FROM public.boq_measurement_logs
ORDER BY boq_item_id, logged_at DESC;

-- ----------------------------------------------------------------------------
-- Section 6: Extend Procurement material_requests (Approved Master Schema lines 1249–1270)
-- ----------------------------------------------------------------------------
ALTER TABLE public.material_requests
  ADD COLUMN IF NOT EXISTS boq_item_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'material_requests_boq_item_id_fkey'
      AND table_name = 'material_requests'
  ) THEN
    ALTER TABLE public.material_requests
      ADD CONSTRAINT material_requests_boq_item_id_fkey
      FOREIGN KEY (boq_item_id) REFERENCES public.boq_items (id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.trg_validate_boq_material_request() RETURNS trigger AS $$
DECLARE
  v_category public.boq_category;
BEGIN
  IF NEW.boq_item_id IS NOT NULL THEN
    SELECT category INTO v_category FROM public.boq_items WHERE id = NEW.boq_item_id;
    IF v_category IS DISTINCT FROM 'material'::public.boq_category THEN
      RAISE EXCEPTION 'Only material-category BOQ items can generate a material request';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_material_requests_validate_boq ON public.material_requests;
CREATE TRIGGER trg_material_requests_validate_boq
BEFORE INSERT OR UPDATE ON public.material_requests
FOR EACH ROW EXECUTE FUNCTION public.trg_validate_boq_material_request();

-- ----------------------------------------------------------------------------
-- Section 7: Row Level Security (RLS) Policies (Approved Master Schema lines 1314–1336)
-- ----------------------------------------------------------------------------
ALTER TABLE public.boq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boq_measurement_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "staff read boq items" ON public.boq_items;
DROP POLICY IF EXISTS "owner manage boq items" ON public.boq_items;
DROP POLICY IF EXISTS "staff read measurement logs" ON public.boq_measurement_logs;
DROP POLICY IF EXISTS "staff log measurements" ON public.boq_measurement_logs;
DROP POLICY IF EXISTS "correct own or owner-override measurement logs" ON public.boq_measurement_logs;
DROP POLICY IF EXISTS "delete own or owner-override measurement logs" ON public.boq_measurement_logs;

-- Policies on boq_items
CREATE POLICY "staff read boq items" ON public.boq_items
FOR SELECT USING (has_staff_project_access(project_id) OR is_super_admin());

CREATE POLICY "owner manage boq items" ON public.boq_items
FOR ALL USING (is_project_owner(project_id)) WITH CHECK (is_project_owner(project_id));

-- Policies on boq_measurement_logs
CREATE POLICY "staff read measurement logs" ON public.boq_measurement_logs
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_measurement_logs.boq_item_id
      AND (has_staff_project_access(b.project_id) OR is_super_admin())
  )
);

CREATE POLICY "staff log measurements" ON public.boq_measurement_logs
FOR INSERT WITH CHECK (
  logged_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_measurement_logs.boq_item_id
      AND has_staff_project_access(b.project_id)
  )
);

CREATE POLICY "correct own or owner-override measurement logs" ON public.boq_measurement_logs
FOR UPDATE USING (
  (logged_by = auth.uid() AND EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_measurement_logs.boq_item_id
      AND has_staff_project_access(b.project_id)
  ))
  OR EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_measurement_logs.boq_item_id
      AND is_project_owner(b.project_id)
  )
);

CREATE POLICY "delete own or owner-override measurement logs" ON public.boq_measurement_logs
FOR DELETE USING (
  (logged_by = auth.uid() AND EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_measurement_logs.boq_item_id
      AND has_staff_project_access(b.project_id)
  ))
  OR EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_measurement_logs.boq_item_id
      AND is_project_owner(b.project_id)
  )
);
