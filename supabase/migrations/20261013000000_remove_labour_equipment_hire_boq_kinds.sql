-- =============================================================================
-- 20261013000000_remove_labour_equipment_hire_boq_kinds.sql
-- Module: BOQ — retire the standalone labour / equipment-hire cost line kinds
--
-- Decision: boq_items.kind values 'labour' and 'equipment_hire' are retired.
-- Existing lines are DELETED, not converted to another kind.
--
-- The enum values themselves are deliberately LEFT IN PLACE. Dropping them from
-- public.boq_item_kind is not possible inside a transaction (it would need the
-- rename -> new type -> cast -> drop dance, and the cast fails while any row
-- still holds the value). Leaving them is harmless once the UI stops offering
-- them, and it keeps this migration reversible.
--
-- The Labour PROGRESS TRACKER is NOT affected. boq_labour_logs,
-- boq_item_progress_config.labour_enabled and the headcount target are the
-- per-work-line labour tracker and are unrelated to the 'labour' kind. This
-- migration only deletes log rows belonging to the lines being removed.
--
-- ---------------------------------------------------------------------------
-- Verified foreign keys on boq_items(id) and what each does on delete
--
-- ON DELETE CASCADE — destroyed with the line:
--   boq_measurement_logs     (boq_items NOT NULL, CASCADE)
--   cost_spend_entries
--   boq_capture_applications
--   boq_item_progress_config
--   boq_equipment_plan
--   boq_item_materials
--   milestones
--
-- ON DELETE SET NULL — survives, detached:
--   material_requests
--   worker_attendance
--   boq_items.material_item_id (self reference, so a work line that used one of
--     these as its linked material line keeps working; BOM driven progress does
--     not depend on the link at all)
--
-- NO on-delete clause — must be handled explicitly, which is the body below:
--   boq_labour_logs          (NOT NULL)
--   boq_equipment_logs       (NOT NULL)
--   inventory_transactions   (nullable, but see the immutability note below)
--
-- ---------------------------------------------------------------------------
-- The one deliberate exception to a database guarantee
--
-- inventory_transactions has a BEFORE UPDATE OR DELETE trigger that refuses all
-- mutation. The FK on inventory_transactions.boq_item_id has no ON DELETE
-- clause, so the delete below is blocked unless those rows are detached first,
-- and they cannot be detached while the trigger stands.
--
-- So the trigger is disabled for exactly one statement and re-enabled in the
-- same transaction. This mutates the ledger on purpose: the only field changed
-- is the optional BOQ attribution, and the row it pointed at is being deleted,
-- so there is nothing left to attribute it to. Quantity, transaction_number,
-- unit cost and total cost are never touched. Transaction numbers stay unique
-- and unbroken.
--
-- If the migration aborts, PostgreSQL rolls the whole DO block back including
-- the DISABLE TRIGGER, so the trigger cannot be left off.
--
-- Idempotent: safe to re-run. Reports what it removed via RAISE NOTICE.
-- =============================================================================

DO $$
DECLARE
  v_ids         uuid[];
  v_txn_expect  integer := 0;
  v_txn         integer := 0;
  v_labour_log  integer := 0;
  v_equip_log   integer := 0;
  v_items       integer := 0;
  v_has_trigger boolean;
BEGIN
  SELECT array_agg(id) INTO v_ids
    FROM public.boq_items
   WHERE kind IN (
     'labour'::public.boq_item_kind,
     'equipment_hire'::public.boq_item_kind
   );

  IF v_ids IS NULL OR array_length(v_ids, 1) IS NULL THEN
    RAISE NOTICE 'No labour or equipment_hire BOQ lines found. Nothing to remove.';
    RETURN;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 1. Detach the stock ledger rows, since the FK would otherwise block the
  --    delete and the immutability trigger would otherwise block the detach.
  -- ---------------------------------------------------------------------------
  SELECT count(*) INTO v_txn_expect
    FROM public.inventory_transactions
   WHERE boq_item_id = ANY(v_ids);

  SELECT EXISTS (
    SELECT 1
      FROM pg_trigger
     WHERE tgrelid = 'public.inventory_transactions'::regclass
       AND tgname = 'trg_inventory_transactions_immutable'
       AND NOT tgisinternal
  ) INTO v_has_trigger;

  IF v_has_trigger THEN
    EXECUTE 'ALTER TABLE public.inventory_transactions '
         || 'DISABLE TRIGGER trg_inventory_transactions_immutable';
  END IF;

  UPDATE public.inventory_transactions
     SET boq_item_id = NULL
   WHERE boq_item_id = ANY(v_ids);
  GET DIAGNOSTICS v_txn = ROW_COUNT;

  IF v_has_trigger THEN
    EXECUTE 'ALTER TABLE public.inventory_transactions '
         || 'ENABLE TRIGGER trg_inventory_transactions_immutable';
  END IF;

  IF v_txn_expect <> v_txn THEN
    RAISE WARNING
      'Expected to detach % inventory transaction(s) but updated %. Check that row level security is not filtering this session.',
      v_txn_expect, v_txn;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. NOT NULL foreign keys without ON DELETE CASCADE have to be cleared by
  --    hand before the parent row can go.
  -- ---------------------------------------------------------------------------
  DELETE FROM public.boq_labour_logs
   WHERE boq_item_id = ANY(v_ids);
  GET DIAGNOSTICS v_labour_log = ROW_COUNT;

  DELETE FROM public.boq_equipment_logs
   WHERE boq_item_id = ANY(v_ids);
  GET DIAGNOSTICS v_equip_log = ROW_COUNT;

  -- ---------------------------------------------------------------------------
  -- 3. Delete the lines. Everything else resolves itself: milestones,
  --    boq_item_materials, boq_item_progress_config, equipment plans and
  --    boq_capture_applications cascade, while boq_measurement_logs and the
  --    self-referencing material_item_id are set to NULL.
  -- ---------------------------------------------------------------------------
  DELETE FROM public.boq_items
   WHERE id = ANY(v_ids);
  GET DIAGNOSTICS v_items = ROW_COUNT;

  RAISE NOTICE
    'Removed % labour/equipment_hire BOQ line(s), % labour log(s), % equipment log(s). Detached % inventory transaction(s) with boq_item_id -> NULL; the ledger amounts are unchanged.',
    v_items, v_labour_log, v_equip_log, v_txn;
END $$;
