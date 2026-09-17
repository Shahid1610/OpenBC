-- ============================================================================
-- Migration: 20260918020000_rename_quantity_delta_to_quantity_measured.sql
-- Module: BOQ & Measurement
--
-- Rename boq_measurement_logs.quantity_delta -> quantity_measured so the
-- column uses construction-industry terminology ("quantity measured in this
-- entry") instead of software jargon ("delta").
--
-- Notes:
--   * Solves the missing-column runtime error in any trigger/view/function
--     still referencing the old name before this runs.
--   * Idempotent: the RENAME is guarded; the view and the over-consumption
--     trigger function are recreated with the new column so existing DBs
--     (or a re-run) end up consistent.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Guarded column rename. PostgreSQL auto-updates views/constraints
-- that reference the column, so only function bodies need an explicit rebuild.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'boq_measurement_logs'
      AND column_name = 'quantity_delta'
  ) THEN
    ALTER TABLE public.boq_measurement_logs
      RENAME COLUMN quantity_delta TO quantity_measured;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 2: Recreate the derived progress view (invoker semantics, per the
-- earlier SECURITY DEFINER fix) referencing the renamed column.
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
-- Section 3: Recreate the material over-consumption trigger function with the
-- renamed column — function bodies are not updated by a column rename, so a
-- CREATE OR REPLACE is required (safe even if the function does not exist yet).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_prevent_material_overuse() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item_type public.boq_item_type;
  v_agreed numeric(12,2);
  v_used_so_far numeric(12,2);
BEGIN
  SELECT item_type, agreed_quantity
  INTO v_item_type, v_agreed
  FROM public.boq_items
  WHERE id = NEW.boq_item_id;

  IF v_item_type IS DISTINCT FROM 'material'::public.boq_item_type THEN
    RETURN NEW;   -- work items: no cap enforced here
  END IF;

  SELECT coalesce(sum(quantity_measured), 0)
  INTO v_used_so_far
  FROM public.boq_measurement_logs
  WHERE boq_item_id = NEW.boq_item_id;

  IF v_used_so_far + NEW.quantity_measured > v_agreed THEN
    RAISE EXCEPTION 'Cannot log % — only % remaining against an agreed quantity of %',
      NEW.quantity_measured, (v_agreed - v_used_so_far), v_agreed;
  END IF;

  RETURN NEW;
END;
$$;