-- =============================================================================
-- 20261005000000_milestone_progress_material_only.sql
-- Module: BOQ — progress tracker simplification
--
-- Labour and Equipment are now info-only on the progress tracker panel:
--   * Labour  -> read-only headcount list (no logging, no progress bar)
--   * Equipment -> planned-equipment list only (no usage logs, no progress)
--   * Material progress is the only tracker that drives progress.
--
-- This migration narrows upsert_milestone_progress_for_item so the stored
-- milestone (progress %, status) reflects Material ONLY, matching the panel.
-- Labour/equipment weights and their log tables are left intact — the existing
-- AFTER-triggers simply recompute the same material-driven value.
--
-- Idempotent (CREATE OR REPLACE). No dependency on later migrations.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.upsert_milestone_progress_for_item(p_boq_item_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_agreed            numeric;
  v_material_measured numeric := 0;
  v_material_pct      numeric := 0;
  v_progress          numeric := 0;
  v_at_target         boolean := false;
  v_status            milestone_status;
BEGIN
  SELECT agreed_quantity INTO v_agreed FROM public.boq_items WHERE id = p_boq_item_id;
  IF v_agreed IS NULL THEN
    RETURN;
  END IF;

  SELECT coalesce(sum(quantity_measured), 0) INTO v_material_measured
    FROM public.boq_measurement_logs WHERE boq_item_id = p_boq_item_id;

  v_material_pct := CASE WHEN v_agreed > 0 THEN round(v_material_measured / v_agreed * 100, 2) ELSE 0 END;
  v_at_target     := (v_agreed > 0 AND v_material_measured = v_agreed);
  v_progress      := v_material_pct;

  v_status := CASE
                WHEN v_at_target THEN 'completed'
                WHEN coalesce(v_progress, 0) > 0 THEN 'in_progress'
                ELSE 'not_started' END;

  UPDATE public.milestones
     SET progress = v_progress,
         status = v_status,
         completion_date = CASE WHEN v_status = 'completed'
                                 THEN coalesce(completion_date, current_date)
                                ELSE null END
   WHERE boq_item_id = p_boq_item_id;
END;
$$;