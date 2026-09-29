-- =============================================================================
-- 20261011000000_milestone_progress_no_dropped_weight_columns.sql
-- Module: BOQ -> milestones -> phases-milestones
--
-- Fixes the runtime error:
--     record "v_cfg" has no field "material_weight"
--
-- Cause
-- -----
-- boq_item_progress_config originally carried manual weight columns
-- (material_weight / labour_weight / equipment_weight). The weighted version of
-- upsert_milestone_progress_for_item declared
--     v_cfg public.boq_item_progress_config%rowtype
-- and read those fields. 20260930000000 dropped all three columns, so that
-- function body now fails at runtime for every work item that has a progress
-- config row — i.e. every work item, because the seed trigger inserts one.
--
-- The error appears when the weighted body is (re)installed: CREATE OR REPLACE
-- from 20260927000000 / 20260928000000. Applying one of those files AFTER
-- 20260930000000 / 20260931000000 rolls the function back to the stale body.
-- This migration must therefore be applied LAST.
--
-- What this does
-- --------------
-- Redefines upsert_milestone_progress_for_item with NO reference to the dropped
-- columns, so the error cannot recur. Semantics:
--
--   * Material-only progress (the agreed design, supersedes
--     20261005000000): labour and equipment no longer drive the milestone; they
--     are info-only in the UI.
--   * When the work item carries a linked "Material used" line, progress is
--     measured against THAT line (cap = linked agreed quantity, logged = the
--     linked line's measurements). This keeps inventory issues flowing: the
--     process_inventory_movement RPC records an issue on the linked line and
--     then calls this function, so the work item's progress still advances.
--   * Otherwise progress = the work item's own measurements / its own agreed.
--   * No clamping: overtime past the cap stays >100% and 'in_progress'.
--     'completed' only when measured exactly equals the cap.
--
-- Idempotent (CREATE OR REPLACE). Safe to apply at any time.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.upsert_milestone_progress_for_item(
  p_boq_item_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_item_id      uuid;
  v_cap_item_id  uuid;
  v_cap          numeric;
  v_measured     numeric := 0;
  v_pct          numeric := 0;
  v_at_target    boolean := false;
  v_status       milestone_status;
BEGIN
  -- The work item itself; bail when it no longer exists.
  SELECT id, material_item_id INTO v_item_id, v_cap_item_id
    FROM public.boq_items
   WHERE id = p_boq_item_id;

  IF v_item_id IS NULL THEN
    RETURN;
  END IF;

  -- A linked "Material used" line, when present, is the measured target.
  v_cap_item_id := coalesce(v_cap_item_id, v_item_id);

  SELECT agreed_quantity INTO v_cap
    FROM public.boq_items
   WHERE id = v_cap_item_id;

  SELECT coalesce(sum(quantity_measured), 0) INTO v_measured
    FROM public.boq_measurement_logs
   WHERE boq_item_id = v_cap_item_id;

  v_pct := CASE WHEN coalesce(v_cap, 0) > 0
                THEN round(v_measured / v_cap * 100, 2)
                ELSE 0 END;
  v_at_target := (coalesce(v_cap, 0) > 0 AND v_measured = v_cap);

  v_status := CASE
                WHEN v_at_target THEN 'completed'
                WHEN coalesce(v_pct, 0) > 0 THEN 'in_progress'
                ELSE 'not_started' END;

  UPDATE public.milestones
     SET progress = v_pct,
         status = v_status,
         completion_date = CASE WHEN v_status = 'completed'
                                 THEN coalesce(completion_date, current_date)
                                ELSE null END
   WHERE boq_item_id = p_boq_item_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- Backfill: recompute stored milestone progress for every work item with the
-- corrected function, so Schedule & Progress matches the measured quantities.
-- Idempotent — safe to re-run.
-- -----------------------------------------------------------------------------
DO $backfill$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT id FROM public.boq_items WHERE kind = 'work'::public.boq_item_kind
  LOOP
    PERFORM public.upsert_milestone_progress_for_item(r.id);
  END LOOP;
END;
$backfill$;
