-- =============================================================================
-- 20261014000000_remove_material_boq_kind.sql
-- Module: BOQ — retire the standalone Material line item kind
--
-- Follows 20261013000000, which retired 'labour' and 'equipment_hire'. The
-- 'material' kind is the third and last non-default kind.
--
-- Why this is a removal and not a merge: no UI can create a Material line any
-- more, and the app no longer offers the kind at all. createBoqItem had a
-- branch that auto-created a linked Material line when input.materialLink was
-- passed, but no component ever passed it, and the item dialog had no selector
-- that could produce one — so a new item was always a Work line. Material
-- lines are therefore legacy rows only. That dead branch, along with the
-- unreachable Material capture actions and the material_item_id link, has been
-- stripped from the frontend by this change; the columns and enum values stay.
--
-- Material usage is NOT lost. It moved to the per-work-line BOM
-- (boq_item_materials) plus the stock ledger: a work line lists the materials
-- it consumes, and Inventory -> Issue Stock records usage against that work
-- line. The Material progress tracker reads from there.
--
-- The database structures are deliberately LEFT IN PLACE, same as the previous
-- migration:
--   * public.boq_item_type keeps its 'material' value
--   * boq_items_item_type_kind_check keeps its item_type='material' branch
--   * boq_items.material_id column stays
-- Dropping them is not possible inside a transaction and is not required, since
-- nothing can reach those values once the UI stops offering them.
--
-- The Labour and Equipment PROGRESS TRACKERS are unaffected. They are
-- configured per kind='work' line and unrelated to any of this.
--
-- ---------------------------------------------------------------------------
-- Verified foreign keys on boq_items(id)
--
-- ON DELETE CASCADE — destroyed with the line:
--   boq_measurement_logs   (the line's "used to date" history)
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
--   boq_items.material_item_id (a work line that used a Material line as its
--     linked material line keeps working; the link nulls and the BOM, not the
--     link, drives its progress)
--
-- NO on-delete clause — handled explicitly in the body below:
--   boq_labour_logs        (NOT NULL; cannot normally exist for a Material line
--                           because the tracker config is work-only, but cleared
--                           defensively so the delete can never be blocked)
--   boq_equipment_logs     (NOT NULL, same reasoning)
--   inventory_transactions (nullable)
--
-- ---------------------------------------------------------------------------
-- The one deliberate exception to a database guarantee
--
-- inventory_transactions has a BEFORE UPDATE OR DELETE trigger that refuses all
-- mutation, and its boq_item_id FK has no ON DELETE clause. So the rows are
-- detached for exactly one statement with the trigger disabled, then the
-- trigger is re-enabled in the same transaction. Only the optional BOQ
-- attribution changes; quantity, transaction_number, unit cost and total cost
-- are untouched, and transaction numbers stay unique and unbroken. If the
-- migration aborts, PostgreSQL rolls the DISABLE TRIGGER back with it.
--
-- Idempotent: safe to re-run. Reports what it removed via RAISE NOTICE.
--
-- Apply AFTER 20261013000000.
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
   WHERE kind = 'material'::public.boq_item_kind;

  IF v_ids IS NULL OR array_length(v_ids, 1) IS NULL THEN
    RAISE NOTICE 'No material BOQ lines found. Nothing to remove.';
    RETURN;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 1. Detach the stock ledger rows. The FK would otherwise block the delete
  --    and the immutability trigger would otherwise block the detach.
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
  -- 2. NOT NULL foreign keys without ON DELETE CASCADE. These should be empty
  --    for Material lines, but clear them explicitly so the delete is robust
  --    even if a stray row exists.
  -- ---------------------------------------------------------------------------
  DELETE FROM public.boq_labour_logs
   WHERE boq_item_id = ANY(v_ids);
  GET DIAGNOSTICS v_labour_log = ROW_COUNT;

  DELETE FROM public.boq_equipment_logs
   WHERE boq_item_id = ANY(v_ids);
  GET DIAGNOSTICS v_equip_log = ROW_COUNT;

  -- ---------------------------------------------------------------------------
  -- 3. Delete the lines. Use history, cost entries and captures cascade;
  --    material requests, attendance and the self-referencing material_item_id
  --    are set to NULL.
  -- ---------------------------------------------------------------------------
  DELETE FROM public.boq_items
   WHERE id = ANY(v_ids);
  GET DIAGNOSTICS v_items = ROW_COUNT;

  RAISE NOTICE
    'Removed % material BOQ line(s), % labour log(s), % equipment log(s). Detached % inventory transaction(s) with boq_item_id -> NULL; the ledger amounts are unchanged.',
    v_items, v_labour_log, v_equip_log, v_txn;
END $$;
