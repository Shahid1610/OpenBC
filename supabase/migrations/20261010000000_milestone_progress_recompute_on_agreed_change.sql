-- =============================================================================
-- 20261010000000_milestone_progress_recompute_on_agreed_change.sql
-- Module: BOQ -> milestones -> phases-milestones "Schedule & Progress"
--
-- Requirement: when a BOQ item's agreed quantity changes, the linked
-- milestone's progress (measured ÷ agreed, the value shown under
-- "Schedule & Progress") must be recomputed automatically.
--
-- Today milestone progress is only recomputed by the trigger on
-- boq_measurement_logs (trg_sync_milestone_progress). Agreed-quantity/rate
-- edits on boq_items did NOT re-run upsert_milestone_progress_for_item, so
-- the % stayed stale after an update.
--
-- This migration adds an AFTER trigger on boq_items that re-runs the
-- (material-only, 20261005000000) recompute whenever the agreed quantity or
-- rate changes. agreed_amount is a GENERATED column (qty x rate), so a change
-- to either source flows through automatically.
--
-- It also restores agreed_quantity to the trg_sync_boq_item_milestone column
-- list (weight = agreed_amount) so a pure quantity edit also re-syncs the
-- milestone name/weight, matching the pre-20261008000000 behaviour.
--
-- Idempotent (CREATE OR REPLACE / DROP TRIGGER IF EXISTS).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.trg_boq_item_agreed_progress_sync()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.upsert_milestone_progress_for_item(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_milestone_progress_from_agreed ON public.boq_items;

CREATE TRIGGER trg_sync_milestone_progress_from_agreed
  AFTER INSERT OR UPDATE OF agreed_quantity, rate, agreed_amount
  ON public.boq_items
  FOR EACH ROW EXECUTE FUNCTION public.trg_boq_item_agreed_progress_sync();

-- Re-sync name/weight/sequence/phase when the quantity itself changes too.
DROP TRIGGER IF EXISTS trg_sync_boq_item_milestone ON public.boq_items;

CREATE TRIGGER trg_sync_boq_item_milestone
  AFTER INSERT OR UPDATE OF kind, description, name, agreed_amount, agreed_quantity, item_number, phase_id, section_id, project_id
  ON public.boq_items
  FOR EACH ROW EXECUTE FUNCTION public.trg_boq_item_milestone_sync();