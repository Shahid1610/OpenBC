-- =============================================================================
-- 20260930000000_boq_trackers_simple.sql
-- Module: BOQ — simplified progress trackers (owner-approved spec 2026-09-26)
--
-- Owner-approved requirements (final):
--   1. Labour tracker  = a single HEADCOUNT number input.
--   2. Equipment tracker = a free-text MACHINE NAME input + a unitless USAGE
--      number (no days/hours/machine register/dropdown).
--   3. Caps: the owner sets a planned cap/target per enabled tracker.
--   4. Weights: AUTO — equal split across the enabled trackers (no manual %).
--   5. Progress updates automatically on every log insert/edit/delete.
--   6. Material stays a tracker: cap = the item's agreed quantity (or the
--      linked material line's planned quantity when one is linked).
--
-- This migration ALSO reverts the abandoned machine register from
-- 20260929000000 (whose script may have been partially applied and errored):
-- it tolerates BOTH states (register present or absent) via IF EXISTS guards.
--
-- Dependencies: 20260927000000 (config + log tables), 20260928000000
-- (linked material + one RPC call site only). Re-runnable / idempotent.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Revert the abandoned project_machines register (if it exists).
--    Drop the equipment-log column first — that removes the FK, then the table.
-- ---------------------------------------------------------------------------
ALTER TABLE public.boq_equipment_logs
  DROP COLUMN IF EXISTS machine_id;

DROP TABLE IF EXISTS public.project_machines;

-- ---------------------------------------------------------------------------
-- 2. Equipment logs → unitless "usage_quantity". machine_name stays free text.
-- ---------------------------------------------------------------------------
ALTER TABLE public.boq_equipment_logs
  DROP CONSTRAINT IF EXISTS chk_bel_machine_count;

ALTER TABLE public.boq_equipment_logs
  ADD COLUMN IF NOT EXISTS usage_quantity numeric(12,2);

-- Backfill historical logs IF the abandoned machine_count column exists
-- (20260929000000 era). Guarded so this migration re-runs cleanly on a schema
-- that already moved to usage_quantity. SET NOT NULL runs only once no NULL
-- usage_quantity rows remain (empty table or fully backfilled).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'boq_equipment_logs'
       AND column_name = 'machine_count'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'boq_equipment_logs'
       AND column_name = 'usage_quantity'
  ) THEN
    EXECUTE 'UPDATE public.boq_equipment_logs
             SET usage_quantity = machine_count
             WHERE usage_quantity IS NULL AND machine_count IS NOT NULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'boq_equipment_logs'
       AND column_name = 'usage_quantity'
  ) AND NOT EXISTS (
    SELECT 1 FROM public.boq_equipment_logs WHERE usage_quantity IS NULL
  ) THEN
    EXECUTE 'ALTER TABLE public.boq_equipment_logs ALTER COLUMN usage_quantity SET NOT NULL';
  END IF;
END $$;

ALTER TABLE public.boq_equipment_logs
  DROP CONSTRAINT IF EXISTS chk_bel_usage;

ALTER TABLE public.boq_equipment_logs
  ADD CONSTRAINT chk_bel_usage CHECK (usage_quantity > 0);

ALTER TABLE public.boq_equipment_logs
  DROP COLUMN IF EXISTS machine_count;

DROP INDEX IF EXISTS idx_bel_machine;

-- ---------------------------------------------------------------------------
-- 3. Equipment guard trigger: enabled check + usage_quantity > 0 (no machine
--    register / project cross-check anymore).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_guard_equipment_log()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_enabled boolean;
BEGIN
  SELECT equipment_enabled INTO v_enabled
    FROM public.boq_item_progress_config WHERE boq_item_id = NEW.boq_item_id;
  IF v_enabled IS NOT TRUE THEN
    RAISE EXCEPTION 'Equipment tracking is not enabled for this work item';
  END IF;

  IF NEW.usage_quantity IS NULL OR NEW.usage_quantity <= 0 THEN
    RAISE EXCEPTION 'usage_quantity must be greater than zero';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bel_guard ON public.boq_equipment_logs;
CREATE TRIGGER trg_bel_guard
  BEFORE INSERT ON public.boq_equipment_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_guard_equipment_log();

-- ---------------------------------------------------------------------------
-- 4. boq_item_progress_config: drop the manual weight columns (weights are now
--    auto-computed as an equal split in upsert_milestone_progress_for_item).
-- ---------------------------------------------------------------------------
ALTER TABLE public.boq_item_progress_config
  DROP CONSTRAINT IF EXISTS chk_bipc_weights_sum,
  DROP CONSTRAINT IF EXISTS chk_bipc_material_weight,
  DROP CONSTRAINT IF EXISTS chk_bipc_labour_weight,
  DROP CONSTRAINT IF EXISTS chk_bipc_equipment_weight;

ALTER TABLE public.boq_item_progress_config
  DROP COLUMN IF EXISTS material_weight,
  DROP COLUMN IF EXISTS labour_weight,
  DROP COLUMN IF EXISTS equipment_weight;

-- Seed function for new work items — material tracker only, no weight column.
CREATE OR REPLACE FUNCTION public.seed_boq_item_progress_config()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.kind = 'work'::public.boq_item_kind THEN
    INSERT INTO public.boq_item_progress_config (boq_item_id, material_enabled)
    VALUES (NEW.id, true)
    ON CONFLICT (boq_item_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Weighted progress — AUTO equal-split variant.
--    overall = round((mat% + labour% + equipment%) / enabled_count, 2)
--    Status: 'completed' only when EVERY enabled tracker sits exactly at its
--    cap (overtime over a cap stays 'in_progress' at >100%, no clamping).
--    Legacy items without a config row keep the old measured/agreed behavior.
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

  -- Equipment — unitless usage vs its cap.
  IF v_cfg.equipment_enabled THEN
    v_eq_cap := coalesce(v_cfg.equipment_planned_target, 0);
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