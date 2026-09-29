-- =============================================================================
-- 20260928000000_boq_work_item_material_link.sql
-- Module: BOQ — interconnect every Work done line item with a Material used
--          line item. Owner-approved requirements (asked before execution):
--    1. Auto-create linked material line — when a Work item is added with a
--       catalog material + planned quantity, a Material used line item is
--       created under the same section and the Work item points at it.
--    2. Material tracker = logged qty / planned qty — the Work item's Material
--       percentage is driven by the linked material line's own measured qty
--       against its agreed (planned) qty, NOT by measured work.
--    3. Stock-linked logging — logging material usage issues real site stock
--       and returns the existing "Insufficient stock: …" error verbatim.
--
-- DEPENDS ON 20260927000000 (boq_item_progress_config + upsert function +
-- the 16-arg process_inventory_movement). Apply in order:
--   20260926000000 → 20260927000000 → 20260928000000
--
-- Everything below is additive and idempotent (safe to re-run, both scripts).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. boq_items.material_item_id — the Work item's pointer to its Material line
-- ---------------------------------------------------------------------------
ALTER TABLE public.boq_items
  ADD COLUMN IF NOT EXISTS material_item_id uuid REFERENCES public.boq_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_boq_items_material_item
  ON public.boq_items (material_item_id) WHERE material_item_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.validate_boq_material_link()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_kind public.boq_item_kind;
  v_target_item_type public.boq_item_type;
  v_target_project   uuid;
  v_target_kind      public.boq_item_kind;
  v_target_has_link  uuid;
BEGIN
  IF NEW.material_item_id IS NULL THEN
    RETURN NEW;   -- allowing unlink: set to NULL always legal (owner-led)
  END IF;

  SELECT kind INTO v_kind FROM public.boq_items WHERE id = NEW.id;
  IF v_kind IS DISTINCT FROM 'work'::public.boq_item_kind THEN
    RAISE EXCEPTION 'Only kind=work BOQ items can have a linked material line';
  END IF;

  IF NEW.material_item_id = NEW.id THEN
    RAISE EXCEPTION 'A BOQ item cannot link to itself';
  END IF;

  SELECT item_type, project_id, kind INTO v_target_item_type, v_target_project, v_target_kind
    FROM public.boq_items WHERE id = NEW.material_item_id;

  IF v_target_item_type IS NULL THEN
    RAISE EXCEPTION 'The linked item does not exist';
  END IF;
  IF v_target_item_type IS DISTINCT FROM 'material'::public.boq_item_type THEN
    RAISE EXCEPTION 'material_item_id must reference a Material used line item (item_type=material)';
  END IF;
  IF v_target_kind IS DISTINCT FROM 'material'::public.boq_item_kind THEN
    RAISE EXCEPTION 'material_item_id must reference a kind=material BOQ item';
  END IF;
  IF v_target_project IS DISTINCT FROM NEW.project_id THEN
    RAISE EXCEPTION 'The linked material line must belong to the same project';
  END IF;

  SELECT id INTO v_target_has_link FROM public.boq_items
    WHERE material_item_id = NEW.material_item_id AND id IS DISTINCT FROM NEW.id LIMIT 1;
  IF v_target_has_link IS NOT NULL THEN
    RAISE EXCEPTION 'This material line is already linked to another work item';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_boq_material_link ON public.boq_items;
CREATE TRIGGER trg_validate_boq_material_link
  BEFORE INSERT OR UPDATE OF material_item_id ON public.boq_items
  FOR EACH ROW EXECUTE FUNCTION public.validate_boq_material_link();

-- ---------------------------------------------------------------------------
-- 2. upsert_milestone_progress_for_item — linked-material-aware
--
-- A Work item WITH a linked material line: Material tracker % comes only from
-- the linked line (its measured_quantity vs its agreed/planned quantity). The
-- Work item's own measured work no longer feeds the Material tracker.
-- A Work item WITHOUT one: legacy behavior unchanged (measured work vs its
-- agreed quantity) so 20260924000000 results reproduce byte-for-byte.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_milestone_progress_for_item(p_boq_item_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_agreed             numeric;
  v_linked_material_id uuid;
  v_material_agreed    numeric;
  v_cfg                public.boq_item_progress_config%rowtype;
  v_material_measured  numeric := 0;
  v_material_pct       numeric := 0;
  v_labour_logged      numeric := 0;
  v_labour_pct         numeric := 0;
  v_equipment_logged   numeric := 0;
  v_equipment_pct      numeric := 0;
  v_progress           numeric := 0;
  v_has_tracker        boolean := false;
  v_all_at_target      boolean := true;
  v_status             milestone_status;
BEGIN
  SELECT agreed_quantity, material_item_id
  INTO v_agreed, v_linked_material_id
  FROM public.boq_items WHERE id = p_boq_item_id;

  IF v_agreed IS NULL THEN
    RETURN;
  END IF;

  SELECT * INTO v_cfg FROM public.boq_item_progress_config WHERE boq_item_id = p_boq_item_id;

  -- No config row (not a kind='work' item) => legacy behavior, unchanged.
  IF NOT FOUND THEN
    SELECT coalesce(sum(quantity_measured), 0) INTO v_material_measured
      FROM public.boq_measurement_logs WHERE boq_item_id = p_boq_item_id;
    v_progress := CASE WHEN v_agreed > 0 THEN round(v_material_measured / v_agreed * 100, 2) ELSE 0 END;
    v_has_tracker   := true;
    v_all_at_target := (v_agreed > 0 AND v_material_measured = v_agreed);
  ELSE
    IF v_cfg.material_enabled THEN
      IF v_linked_material_id IS NOT NULL THEN
        -- Linked material line: tracker = its logged qty vs its agreed qty.
        SELECT agreed_quantity INTO v_material_agreed
          FROM public.boq_items WHERE id = v_linked_material_id;
        SELECT coalesce(sum(quantity_measured), 0) INTO v_material_measured
          FROM public.boq_measurement_logs WHERE boq_item_id = v_linked_material_id;
        v_material_pct := CASE WHEN coalesce(v_material_agreed, 0) > 0
          THEN round(v_material_measured / v_material_agreed * 100, 2) ELSE 0 END;
        IF coalesce(v_material_agreed, 0) > 0 AND v_material_measured != v_material_agreed
          THEN v_all_at_target := false; END IF;
      ELSE
        -- Legacy: measured work vs the Work item's own agreed quantity.
        SELECT coalesce(sum(quantity_measured), 0) INTO v_material_measured
          FROM public.boq_measurement_logs WHERE boq_item_id = p_boq_item_id;
        v_material_pct := CASE WHEN v_agreed > 0 THEN round(v_material_measured / v_agreed * 100, 2) ELSE 0 END;
        IF v_agreed > 0 AND v_material_measured != v_agreed THEN v_all_at_target := false; END IF;
      END IF;
      v_has_tracker := true;
      v_progress := v_progress + v_material_pct * coalesce(v_cfg.material_weight, 0);
    END IF;

    IF v_cfg.labour_enabled THEN
      SELECT coalesce(sum(headcount), 0) INTO v_labour_logged
        FROM public.boq_labour_logs WHERE boq_item_id = p_boq_item_id;
      v_labour_pct := CASE WHEN coalesce(v_cfg.labour_planned_target, 0) > 0
        THEN round(v_labour_logged / v_cfg.labour_planned_target * 100, 2) ELSE 0 END;
      IF coalesce(v_cfg.labour_planned_target, 0) > 0 AND v_labour_logged != v_cfg.labour_planned_target
        THEN v_all_at_target := false; END IF;
      v_has_tracker := true;
      v_progress := v_progress + v_labour_pct * coalesce(v_cfg.labour_weight, 0);
    END IF;

    IF v_cfg.equipment_enabled THEN
      SELECT coalesce(sum(machine_count), 0) INTO v_equipment_logged
        FROM public.boq_equipment_logs WHERE boq_item_id = p_boq_item_id;
      v_equipment_pct := CASE WHEN coalesce(v_cfg.equipment_planned_target, 0) > 0
        THEN round(v_equipment_logged / v_cfg.equipment_planned_target * 100, 2) ELSE 0 END;
      IF coalesce(v_cfg.equipment_planned_target, 0) > 0 AND v_equipment_logged != v_cfg.equipment_planned_target
        THEN v_all_at_target := false; END IF;
      v_has_tracker := true;
      v_progress := v_progress + v_equipment_pct * coalesce(v_cfg.equipment_weight, 0);
    END IF;

    IF v_has_tracker THEN
      v_progress := round(v_progress / 100.0, 2);
    END IF;
  END IF;

  v_status := CASE
                WHEN v_has_tracker AND v_all_at_target THEN 'completed'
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

-- ---------------------------------------------------------------------------
-- 3. process_inventory_movement — when an 'issued' movement is posted for a
--    Work item that has a linked material line AND the movement material
--    matches that line, also log the quantity on the linked material line
--    (measurement log, "Inventory issue (<txn>)" convention). Both the Work
--    item's Material tracker and the material line's own progress advance.
--    Atomic: a conflicting measurement-log insert (material overuse cap)
--    rolls the whole movement back, so stock is never deducted on a failure.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.process_inventory_movement(
  p_organization_id uuid,
  p_project_id uuid,
  p_material_id uuid,
  p_transaction_type text,
  p_quantity numeric,
  p_unit_cost numeric DEFAULT NULL,
  p_reference_number text DEFAULT NULL,
  p_supplier_name text DEFAULT NULL,
  p_contractor_crew_id uuid DEFAULT NULL,
  p_worker_id uuid DEFAULT NULL,
  p_task_id uuid DEFAULT NULL,
  p_phase_id uuid DEFAULT NULL,
  p_issued_to_name text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_original_transaction_id uuid DEFAULT NULL,
  p_boq_item_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_stock          numeric;
  v_new_stock              numeric;
  v_total_cost             numeric;
  v_next_val               integer;
  v_txn_number             text;
  v_txn_id                 uuid;
  v_user_id                uuid := auth.uid();
  v_linked_material_item   uuid;
  v_linked_material_id     uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE organization_id = p_organization_id
      AND user_id = v_user_id
      AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Access denied: not an active member of organization';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.projects
    WHERE id = p_project_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Project not found or does not belong to organization.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.materials
    WHERE id = p_material_id AND organization_id = p_organization_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Material not found, inactive, or does not belong to organization.';
  END IF;

  IF p_contractor_crew_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.contractor_crews
    WHERE id = p_contractor_crew_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Contractor crew does not belong to this project.';
  END IF;

  IF p_worker_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.workers
    WHERE id = p_worker_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Worker does not belong to this organization.';
  END IF;

  IF p_task_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.tasks
    WHERE id = p_task_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Task does not belong to this project.';
  END IF;

  IF p_phase_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.phases
    WHERE id = p_phase_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Phase does not belong to this project.';
  END IF;

  IF p_original_transaction_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.inventory_transactions
    WHERE id = p_original_transaction_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Original transaction does not belong to this project.';
  END IF;

  -- Work item validation and its (optional) linked material line.
  IF p_boq_item_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.boq_items b
      WHERE b.id = p_boq_item_id
        AND b.project_id = p_project_id
        AND b.kind = 'work'::public.boq_item_kind
    ) THEN
      RAISE EXCEPTION 'boq_item_id must reference a kind=work BOQ item in this project.';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.boq_item_progress_config c
      WHERE c.boq_item_id = p_boq_item_id AND c.material_enabled = true
    ) THEN
      RAISE EXCEPTION 'Material tracking is not enabled for this work item.';
    END IF;

    -- Linked material line (if any) and the catalog material it consumes.
    SELECT b.material_item_id, ml.material_id
    INTO v_linked_material_item, v_linked_material_id
    FROM public.boq_items b
    LEFT JOIN public.boq_items ml ON ml.id = b.material_item_id
    WHERE b.id = p_boq_item_id;
  END IF;

  SELECT quantity_on_hand INTO v_current_stock
  FROM public.site_inventory
  WHERE project_id = p_project_id AND material_id = p_material_id
  FOR UPDATE;

  IF NOT FOUND THEN
    IF p_transaction_type = 'issued' THEN
      RAISE EXCEPTION 'Cannot issue material: no stock exists for this item on site';
    END IF;

    INSERT INTO public.site_inventory (
      organization_id, project_id, material_id, quantity_on_hand, updated_at
    ) VALUES (
      p_organization_id, p_project_id, p_material_id, 0, now()
    );
    v_current_stock := 0;
  END IF;

  IF p_transaction_type = 'received' OR p_transaction_type = 'returned' THEN
    v_new_stock := v_current_stock + p_quantity;
  ELSIF p_transaction_type = 'issued' THEN
    IF v_current_stock < p_quantity THEN
      RAISE EXCEPTION 'Insufficient stock: requested %, available %', p_quantity, v_current_stock;
    END IF;
    v_new_stock := v_current_stock - p_quantity;
  ELSE
    RAISE EXCEPTION 'Invalid transaction type: %', p_transaction_type;
  END IF;

  INSERT INTO public.org_sequences (organization_id, sequence_type, prefix, current_value)
  VALUES (p_organization_id, 'stock_transaction', 'STK-', 1)
  ON CONFLICT (organization_id, sequence_type)
  DO UPDATE SET current_value = org_sequences.current_value + 1
  RETURNING current_value INTO v_next_val;

  v_txn_number := 'STK-' || lpad(v_next_val::text, 5, '0');

  IF p_unit_cost IS NOT NULL THEN
    v_total_cost := round(p_quantity * p_unit_cost, 2);
  END IF;

  INSERT INTO public.inventory_transactions (
    organization_id, project_id, material_id, transaction_number,
    transaction_type, quantity, unit_cost, total_cost, balance_after,
    reference_number, supplier_name, contractor_crew_id, worker_id,
    task_id, phase_id, issued_to_name, original_transaction_id,
    notes, created_by, created_at, boq_item_id
  ) VALUES (
    p_organization_id, p_project_id, p_material_id, v_txn_number,
    p_transaction_type, p_quantity, p_unit_cost, v_total_cost, v_new_stock,
    p_reference_number, p_supplier_name, p_contractor_crew_id, p_worker_id,
    p_task_id, p_phase_id, p_issued_to_name, p_original_transaction_id,
    p_notes, v_user_id, now(), p_boq_item_id
  ) RETURNING id INTO v_txn_id;

  UPDATE public.site_inventory
  SET quantity_on_hand = v_new_stock,
      last_received_at = CASE WHEN p_transaction_type = 'received' THEN now() ELSE last_received_at END,
      last_issued_at = CASE WHEN p_transaction_type = 'issued' THEN now() ELSE last_issued_at END,
      updated_at = now()
  WHERE project_id = p_project_id AND material_id = p_material_id;

  -- Material used against a linked material line: advance BOTH progress
  -- targets. Guarded so only 'issued' movements for the SAME catalog material
  -- the line consumes are recorded. The "Inventory issue (<txn>)" note follows
  -- the existing convention that locks such logs from direct edit/delete.
  IF p_transaction_type = 'issued'
     AND v_linked_material_item IS NOT NULL
     AND v_linked_material_id = p_material_id THEN
    INSERT INTO public.boq_measurement_logs (boq_item_id, quantity_measured, note, logged_by, logged_at)
    VALUES (v_linked_material_item, p_quantity, 'Inventory issue (' || v_txn_id || ')', v_user_id, now());

    PERFORM public.upsert_milestone_progress_for_item(p_boq_item_id);
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'transaction_id', v_txn_id,
    'transaction_number', v_txn_number,
    'new_balance', v_new_stock
  );
END;
$$;

-- The extended signature is unchanged from 20260927000000 — re-affirm the grant.
GRANT EXECUTE ON FUNCTION public.process_inventory_movement(uuid, uuid, uuid, text, numeric, numeric, text, text, uuid, uuid, uuid, uuid, text, text, uuid, uuid) TO authenticated, service_role;