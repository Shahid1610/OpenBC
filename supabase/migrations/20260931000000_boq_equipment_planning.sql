-- =============================================================================
-- 20260931000000_boq_equipment_planning.sql
-- Module: BOQ — equipment planner list (owner-approved 2026-09-26, follow-up)
--
-- Replaces the single "equipment_planned_target" scalar with a PLANNER LIST:
-- each row = one planned equipment entry (name + planned usage). Logging the
-- actuals stays on boq_equipment_logs (free-text name + unitless usage).
--
--   * equipment_plan:  { boq_item_id, equipment_name, planned_usage }
--   * config keeps equipment_enabled; equipment_planned_target is dropped
--   * existing targets are backfilled into a single plan row so progress is
--     preserved for items configured under the old scalar model
--   * upsert_milestone_progress_for_item: equipment % = total logged /
--     total planned (sum over the plan list); 'completed' requires the sums
--     to match exactly (overtime stays 'in_progress', no clamping)
--
-- DEPENDS ON 20260930000000 (boq_trackers_simple). Apply in order:
--   20260926000000 → 20260927000000 → 20260928000000 → 20260930000000 → 31000000
-- Idempotent (IF EXISTS / IF NOT EXISTS guards), safe to re-run.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. boq_equipment_plan — the planned equipment list for a work item.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.boq_equipment_plan (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boq_item_id    uuid NOT NULL REFERENCES public.boq_items(id) ON DELETE CASCADE,
  equipment_name text NOT NULL,
  planned_usage  numeric(12,2) NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_bep_planned_usage CHECK (planned_usage > 0)
);

CREATE INDEX IF NOT EXISTS idx_bep_item ON public.boq_equipment_plan (boq_item_id);

-- ---------------------------------------------------------------------------
-- 2. Backfill: carry old scalar targets into a plan row so already-configured
--    items keep the exact same equipment cap. Distinct per item (the guard
--    re-checks "no rows for this item yet" — no duplicates on re-runs). Guarded
--    for the column's existence so this migration also re-runs cleanly after
--    its own DROP COLUMN below has already executed.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'boq_item_progress_config'
       AND column_name = 'equipment_planned_target'
  ) THEN
    EXECUTE $sql$
      INSERT INTO public.boq_equipment_plan (boq_item_id, equipment_name, planned_usage)
      SELECT boq_item_id, 'Equipment', equipment_planned_target
        FROM public.boq_item_progress_config
       WHERE equipment_enabled = true
         AND equipment_planned_target IS NOT NULL
         AND equipment_planned_target > 0
         AND NOT EXISTS (
           SELECT 1 FROM public.boq_equipment_plan p
            WHERE p.boq_item_id = boq_item_progress_config.boq_item_id
         );
    $sql$;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Drop the scalar target + its check constraint. The plan list supersedes it.
-- ---------------------------------------------------------------------------
ALTER TABLE public.boq_item_progress_config
  DROP CONSTRAINT IF EXISTS chk_bipc_equipment_target;

ALTER TABLE public.boq_item_progress_config
  DROP COLUMN IF EXISTS equipment_planned_target;

-- ---------------------------------------------------------------------------
-- 4. Weighted progress — equal-split, EQUIPMENT = planner-list aware.
--    overall = round((mat% + labour% + equipment%) / enabled_count, 2)
--    equipment% = total logged usage / total planned usage (sum over the plan).
--    'completed' only when every enabled tracker's sums match exactly; overtime
--    stays 'in_progress' at >100% (no clamping). Legacy items without a config
--    row keep the old measured/agreed behavior.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_milestone_progress_for_item(p_boq_item_id uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_item           public.boq_items%rowtype;
  v_cfg            record;
  v_mat_cap        numeric;
  v_mat_logged     numeric := 0;
  v_mat_pct        numeric := 0;
  v_lab_cap        numeric := 0;
  v_lab_logged     numeric := 0;
  v_lab_pct        numeric := 0;
  v_eq_cap         numeric := 0;
  v_eq_logged      numeric := 0;
  v_eq_pct         numeric := 0;
  v_enabled        integer := 0;
  v_progress       numeric;
  v_all_at_target  boolean := true;
  v_status         milestone_status;
BEGIN
  SELECT * INTO v_item FROM public.boq_items WHERE id = p_boq_item_id;
  IF v_item.id IS NULL THEN
    RETURN;
  END IF;

  SELECT * INTO v_cfg FROM public.boq_item_progress_config WHERE boq_item_id = p_boq_item_id;

  -- No config row (not a kind='work' item) => legacy behavior, unchanged.
  IF NOT FOUND THEN
    SELECT coalesce(sum(quantity_measured), 0) INTO v_mat_logged
      FROM public.boq_measurement_logs WHERE boq_item_id = p_boq_item_id;
    v_progress := CASE WHEN v_item.agreed_quantity > 0
      THEN round(v_mat_logged / v_item.agreed_quantity * 100, 2) ELSE 0 END;
    v_status := CASE
      WHEN v_item.agreed_quantity > 0 AND v_mat_logged = v_item.agreed_quantity THEN 'completed'
      WHEN v_progress > 0 THEN 'in_progress'
      ELSE 'not_started' END;
    UPDATE public.milestones
       SET progress = v_progress,
           status = v_status,
           completion_date = CASE WHEN v_status = 'completed'
                                   THEN coalesce(completion_date, current_date)
                                  ELSE null END
     WHERE boq_item_id = p_boq_item_id;
    RETURN;
  END IF;

  -- Material — cap is the item's agreed quantity, or the linked material
  -- line's planned quantity when a line is linked (20260928000000).
  IF v_cfg.material_enabled THEN
    v_mat_cap := v_item.agreed_quantity;
    IF v_item.material_item_id IS NOT NULL THEN
      SELECT agreed_quantity INTO v_mat_cap
        FROM public.boq_items WHERE id = v_item.material_item_id;
    END IF;
    SELECT coalesce(sum(quantity_measured), 0) INTO v_mat_logged
      FROM public.boq_measurement_logs
      WHERE boq_item_id = CASE
        WHEN v_item.material_item_id IS NOT NULL THEN v_item.material_item_id
        ELSE v_item.id END;
    v_mat_pct := CASE WHEN v_mat_cap > 0
      THEN round(v_mat_logged / v_mat_cap * 100, 2) ELSE 0 END;
    IF v_mat_cap > 0 AND v_mat_logged != v_mat_cap THEN v_all_at_target := false; END IF;
    v_enabled := v_enabled + 1;
  END IF;

  -- Labour — headcount vs its cap.
  IF v_cfg.labour_enabled THEN
    v_lab_cap := coalesce(v_cfg.labour_planned_target, 0);
    SELECT coalesce(sum(headcount), 0) INTO v_lab_logged
      FROM public.boq_labour_logs WHERE boq_item_id = p_boq_item_id;
    v_lab_pct := CASE WHEN v_lab_cap > 0
      THEN round(v_lab_logged / v_lab_cap * 100, 2) ELSE 0 END;
    IF v_lab_cap > 0 AND v_lab_logged != v_lab_cap THEN v_all_at_target := false; END IF;
    v_enabled := v_enabled + 1;
  END IF;

  -- Equipment — planner list: cap = sum of planned usage over the plan;
  -- logged = total unitless usage over the logs.
  IF v_cfg.equipment_enabled THEN
    SELECT coalesce(sum(planned_usage), 0) INTO v_eq_cap
      FROM public.boq_equipment_plan WHERE boq_item_id = p_boq_item_id;
    SELECT coalesce(sum(usage_quantity), 0) INTO v_eq_logged
      FROM public.boq_equipment_logs WHERE boq_item_id = p_boq_item_id;
    v_eq_pct := CASE WHEN v_eq_cap > 0
      THEN round(v_eq_logged / v_eq_cap * 100, 2) ELSE 0 END;
    IF v_eq_cap > 0 AND v_eq_logged != v_eq_cap THEN v_all_at_target := false; END IF;
    v_enabled := v_enabled + 1;
  END IF;

  IF v_enabled = 0 THEN
    UPDATE public.milestones
       SET progress = 0,
           status = 'not_started',
           completion_date = null
     WHERE boq_item_id = p_boq_item_id;
    RETURN;
  END IF;

  -- Equal-split weights: overall = (sum of tracker %) / enabled_count.
  v_progress := round(
    (v_mat_pct + v_lab_pct + v_eq_pct) / v_enabled,
    2
  );

  v_status := CASE
                WHEN v_all_at_target THEN 'completed'
                WHEN v_progress > 0 THEN 'in_progress'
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

-- ---------------------------------------------------------------------------
-- 5. Recalculate milestone progress when the plan list changes.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_boq_equipment_plan_sync()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_item_id uuid;
BEGIN
  v_item_id := coalesce(NEW.boq_item_id, OLD.boq_item_id);
  PERFORM public.upsert_milestone_progress_for_item(v_item_id);
  RETURN coalesce(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_equipment_plan_progress ON public.boq_equipment_plan;
CREATE TRIGGER trg_sync_equipment_plan_progress
  AFTER INSERT OR UPDATE OR DELETE ON public.boq_equipment_plan
  FOR EACH ROW EXECUTE FUNCTION public.trg_boq_equipment_plan_sync();

-- ---------------------------------------------------------------------------
-- 6. RLS — mirrors boq_item_progress_config: owner manages, staff reads.
-- ---------------------------------------------------------------------------
ALTER TABLE public.boq_equipment_plan ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner manage equipment plan" ON public.boq_equipment_plan;
CREATE POLICY "owner manage equipment plan" ON public.boq_equipment_plan
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_plan.boq_item_id AND is_project_owner(b.project_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_plan.boq_item_id AND is_project_owner(b.project_id)));

DROP POLICY IF EXISTS "staff read equipment plan" ON public.boq_equipment_plan;
CREATE POLICY "staff read equipment plan" ON public.boq_equipment_plan
  FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_plan.boq_item_id AND (has_staff_project_access(b.project_id) OR is_super_admin())));