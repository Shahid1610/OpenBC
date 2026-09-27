-- ============================================================================
-- Migration: 20260908000000_boq_and_measurement.sql
-- Module: BOQ & Measurement
--
-- NOTE: This migration was rewritten to match the schema actually deployed
-- in the live database (verified against PostgREST OpenAPI) and the current
-- BOQ frontend code. The previous revision described a schema (boq_category
-- on boq_items, measured_quantity_to_date logs, boq_items.source_estimate_item_id)
-- that was never applied and did not match either the live DB or the code.
--
-- Live schema facts this file reproduces:
--   boq_items.*        id, project_id, section_id, item_number, description,
--                      unit, agreed_quantity, rate, item_type, kind,
--                      material_id, phase_id, agreed_amount, created_at,
--                      updated_at                 (NO source_estimate_item_id)
--   boq_item_kind      ENUM work|labour|equipment_hire|material|consumable
--   boq_item_type      ENUM work|material
--   boq_sections.*     id, project_id, sequence, created_at, category
--                      (standard_category), agreed_amount    (NO `name`)
--   boq_measurement_logs.* id, boq_item_id, quantity_measured, note, logged_by,
--                      logged_at                    (delta ledger)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Enum Definitions
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'boq_category') THEN
    CREATE TYPE public.boq_category AS ENUM ('material', 'equipment', 'labour', 'subcontractor', 'other');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'boq_item_kind') THEN
    CREATE TYPE public.boq_item_kind AS ENUM ('work', 'labour', 'equipment_hire', 'material', 'consumable');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'boq_item_type') THEN
    CREATE TYPE public.boq_item_type AS ENUM ('work', 'material');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'standard_category') THEN
    CREATE TYPE public.standard_category AS ENUM ('earthwork', 'structural', 'masonry', 'electrical', 'plumbing');
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 2: boq_sections (section-category based; section label is derived
-- from the standard_category enum value in the frontend)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.boq_sections (
  id uuid NOT NULL DEFAULT gen_random_uuid (),
  project_id uuid NOT NULL,
  sequence integer NOT NULL DEFAULT 0,
  category public.standard_category NOT NULL,
  agreed_amount numeric(14, 2) NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT boq_sections_pkey PRIMARY KEY (id),
  CONSTRAINT boq_sections_project_id_fkey FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE
) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_boq_sections_project ON public.boq_sections USING btree (project_id, sequence) TABLESPACE pg_default;

-- ----------------------------------------------------------------------------
-- Section 3: boq_items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.boq_items (
  id uuid NOT NULL DEFAULT gen_random_uuid (),
  project_id uuid NOT NULL,
  section_id uuid NOT NULL,
  item_number integer NOT NULL,
  description text NOT NULL,
  unit text NOT NULL,
  agreed_quantity numeric(12, 2) NOT NULL,
  rate numeric(14, 2) NOT NULL,
  item_type public.boq_item_type NOT NULL,
  kind public.boq_item_kind NOT NULL,
  material_id uuid NULL,
  phase_id uuid NULL,
  agreed_amount numeric(14, 2) GENERATED ALWAYS AS (agreed_quantity * rate) STORED,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT boq_items_pkey PRIMARY KEY (id),
  CONSTRAINT boq_items_unique_number UNIQUE (project_id, item_number),
  CONSTRAINT boq_items_project_id_fkey FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  CONSTRAINT boq_items_section_id_fkey FOREIGN KEY (section_id) REFERENCES boq_sections (id),
  CONSTRAINT boq_items_material_id_fkey FOREIGN KEY (material_id) REFERENCES materials (id),
  CONSTRAINT boq_items_phase_id_fkey FOREIGN KEY (phase_id) REFERENCES phases (id) ON DELETE SET NULL,
  CONSTRAINT boq_items_agreed_quantity_check CHECK (agreed_quantity > 0),
  CONSTRAINT boq_items_rate_check CHECK (rate >= 0)
) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_boq_items_project ON public.boq_items USING btree (project_id) TABLESPACE pg_default;
CREATE INDEX IF NOT EXISTS idx_boq_items_section ON public.boq_items USING btree (section_id) TABLESPACE pg_default;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_set_updated_at' AND tgrelid = 'public.boq_items'::regclass
  ) THEN
    CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.boq_items FOR EACH ROW EXECUTE FUNCTION set_updated_at ();
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 4: boq_measurement_logs (append-only delta ledger)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.boq_measurement_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid (),
  boq_item_id uuid NOT NULL,
  quantity_measured numeric(12, 2) NOT NULL,
  note text NULL,
  logged_by uuid NULL,
  logged_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT boq_measurement_logs_pkey PRIMARY KEY (id),
  CONSTRAINT bml_boq_item_id_fkey FOREIGN KEY (boq_item_id) REFERENCES boq_items (id) ON DELETE CASCADE,
  CONSTRAINT bml_logged_by_fkey FOREIGN KEY (logged_by) REFERENCES profiles (id),
  CONSTRAINT bml_quantity_check CHECK (quantity_measured > 0)
) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_bml_item_logged ON public.boq_measurement_logs USING btree (boq_item_id, logged_at desc) TABLESPACE pg_default;

-- ----------------------------------------------------------------------------
-- Section 5: Derived View boq_item_current_progress
-- (measured_quantity = SUM of deltas; last_logged_at = newest log)
-- security_invoker = on  =>  executes with the caller's privileges, so RLS on
-- boq_measurement_logs is honored (avoids Supabase's SECURITY DEFINER warning).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.boq_item_current_progress
WITH (security_invoker = on)
AS
SELECT
  boq_item_id,
  sum(quantity_measured) AS measured_quantity,
  max(logged_at) AS last_logged_at
FROM public.boq_measurement_logs
GROUP BY boq_item_id;

-- ----------------------------------------------------------------------------
-- Section 6: Extend Procurement material_requests with boq link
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
  v_item_type public.boq_item_type;
BEGIN
  IF NEW.boq_item_id IS NOT NULL THEN
    SELECT item_type INTO v_item_type FROM public.boq_items WHERE id = NEW.boq_item_id;
    IF v_item_type IS DISTINCT FROM 'material'::public.boq_item_type THEN
      RAISE EXCEPTION 'Only material-type BOQ items can generate a material request';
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
-- Section 7: Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
ALTER TABLE public.boq_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boq_measurement_logs ENABLE ROW LEVEL SECURITY;

-- boq_sections
DROP POLICY IF EXISTS "staff read boq sections" ON public.boq_sections;
CREATE POLICY "staff read boq sections" ON public.boq_sections
FOR SELECT USING (has_staff_project_access(project_id) OR is_super_admin());

DROP POLICY IF EXISTS "owner manage boq sections" ON public.boq_sections;
CREATE POLICY "owner manage boq sections" ON public.boq_sections
FOR ALL USING (is_project_owner(project_id)) WITH CHECK (is_project_owner(project_id));

-- boq_items
DROP POLICY IF EXISTS "staff read boq items" ON public.boq_items;
CREATE POLICY "staff read boq items" ON public.boq_items
FOR SELECT USING (has_staff_project_access(project_id) OR is_super_admin());

DROP POLICY IF EXISTS "owner manage boq items" ON public.boq_items;
CREATE POLICY "owner manage boq items" ON public.boq_items
FOR ALL USING (is_project_owner(project_id)) WITH CHECK (is_project_owner(project_id));

-- boq_measurement_logs
DROP POLICY IF EXISTS "staff read measurement logs" ON public.boq_measurement_logs;
CREATE POLICY "staff read measurement logs" ON public.boq_measurement_logs
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_measurement_logs.boq_item_id
      AND (has_staff_project_access(b.project_id) OR is_super_admin())
  )
);

DROP POLICY IF EXISTS "staff log measurements" ON public.boq_measurement_logs;
CREATE POLICY "staff log measurements" ON public.boq_measurement_logs
FOR INSERT WITH CHECK (
  logged_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_measurement_logs.boq_item_id
      AND has_staff_project_access(b.project_id)
  )
);

DROP POLICY IF EXISTS "correct own or owner-override measurement logs" ON public.boq_measurement_logs;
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

DROP POLICY IF EXISTS "delete own or owner-override measurement logs" ON public.boq_measurement_logs;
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