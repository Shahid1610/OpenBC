-- =============================================================================
-- 20261002000000_boq_item_materials.sql
-- Module: BOQ — work-item material components ("Bill of Materials")
--
-- Lets a work line item reference MULTIPLE inventory materials, each with a
-- required/planned quantity. The Material progress tracker then reports
-- per-component progress (logged vs required) and logging is locked to the
-- item's component materials.
--
-- Responsibilities (confirmed with the owner):
--   * Junction table boq_item_materials: one row per (work item, material).
--   * required_quantity > 0 per component; a material may appear once per item.
--   * Deleting a boq_items row cascades to its components.
--   * RLS mirrors boq_item_progress_config: owner manages, staff (and super
--     admins) read.
--
-- Apply: paste into the Supabase SQL editor and run.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.boq_item_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boq_item_id uuid NOT NULL REFERENCES public.boq_items(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  required_quantity numeric(14,2) NOT NULL CHECK (required_quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT boq_item_materials_pair UNIQUE (boq_item_id, material_id)
);

CREATE INDEX IF NOT EXISTS boq_item_materials_item_idx
  ON public.boq_item_materials (boq_item_id);
CREATE INDEX IF NOT EXISTS boq_item_materials_material_idx
  ON public.boq_item_materials (material_id);

-- -----------------------------------------------------------------------------
-- Row level security — owner manages, staff reads (mirrors the tracker tables)
-- -----------------------------------------------------------------------------

ALTER TABLE public.boq_item_materials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner manage item materials" ON public.boq_item_materials;
CREATE POLICY "owner manage item materials" ON public.boq_item_materials
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_item_materials.boq_item_id
      AND is_project_owner(b.project_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_item_materials.boq_item_id
      AND is_project_owner(b.project_id)
  ));

DROP POLICY IF EXISTS "staff read item materials" ON public.boq_item_materials;
CREATE POLICY "staff read item materials" ON public.boq_item_materials
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.boq_items b
    WHERE b.id = boq_item_materials.boq_item_id
      AND (has_staff_project_access(b.project_id) OR is_super_admin())
  ));

DROP TRIGGER IF EXISTS trg_boq_item_materials_updated_at ON public.boq_item_materials;
CREATE TRIGGER trg_boq_item_materials_updated_at
  BEFORE UPDATE ON public.boq_item_materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();