-- =============================================================================
-- 20261012000000_boq_bom_issue_milestone_progress.sql
-- Module: Inventory + BOQ — material issues against a work line's BOM
--
-- Makes "Inventory -> Issue Stock" work line driven:
--   Work line  ->  one of its BOM component materials  ->  log the usage
--
-- Two changes:
--
-- 1. upsert_milestone_progress_for_item becomes BOM aware. When the work line
--    has component materials (boq_item_materials), its Material progress is
--    summed issued / summed required, where "issued" is the stock ledger
--    (inventory_transactions, transaction_type = 'issued', boq_item_id = the
--    work line). This is the same figure the BOQ progress-tracker panel shows,
--    so the stored milestone and the panel can no longer disagree.
--    Without components it keeps the previous behaviour: a linked material
--    line when present, otherwise the work line's own measurement logs.
--
-- 2. process_inventory_movement:
--      * an 'issued' movement may not exceed a BOM component's remaining
--        planned quantity (required_quantity - already issued). The cap is
--        enforced in the database, not just the UI.
--      * an 'issued' movement that names a work line always refreshes that
--        work line's milestone, so Schedule & Progress moves in lock-step with
--        stock. Previously this only happened for the legacy linked material
--        line, so BOM work lines never advanced.
--
-- The legacy linked-material-line branch is untouched: a linked line still
-- receives its "Inventory issue (<txn>)" measurement log.
--
-- Idempotent (CREATE OR REPLACE). Apply AFTER 20261011000000, and after
-- 20261002000000 (boq_item_materials must exist).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. BOM aware milestone progress
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_milestone_progress_for_item(
  p_boq_item_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_linked_id  uuid;
  v_cap        numeric := 0;
  v_measured   numeric := 0;
  v_pct        numeric := 0;
  v_at_target  boolean := false;
  v_status     milestone_status;
  v_cap_item   uuid;
BEGIN
  SELECT material_item_id INTO v_linked_id
    FROM public.boq_items
   WHERE id = p_boq_item_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  /* BOM mode — the work line's component materials are the material target. */
  SELECT coalesce(sum(c.required_quantity), 0),
         coalesce(sum((
           SELECT coalesce(sum(t.quantity), 0)
             FROM public.inventory_transactions t
            WHERE t.boq_item_id = p_boq_item_id
              AND t.material_id = c.material_id
              AND t.transaction_type = 'issued'
         )), 0)
    INTO v_cap, v_measured
    FROM public.boq_item_materials c
   WHERE c.boq_item_id = p_boq_item_id;

  IF v_cap = 0 THEN
    /* No components — linked material line when present, else own measurements. */
    v_cap_item := coalesce(v_linked_id, p_boq_item_id);

    SELECT agreed_quantity INTO v_cap
      FROM public.boq_items
     WHERE id = v_cap_item;

    SELECT coalesce(sum(quantity_measured), 0) INTO v_measured
      FROM public.boq_measurement_logs
     WHERE boq_item_id = v_cap_item;
  END IF;

  v_pct := CASE WHEN v_cap > 0
                THEN round(v_measured / v_cap * 100, 2)
                ELSE 0 END;
  v_at_target := (v_cap > 0 AND v_measured = v_cap);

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
-- 2. process_inventory_movement — BOM over-issue cap + milestone refresh
-- -----------------------------------------------------------------------------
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
  v_component_remaining    numeric;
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

  -- BOM over-issue cap. An 'issued' movement against a work line may not
  -- exceed that component's remaining planned quantity. Checked before any
  -- write, so a rejected issue leaves stock untouched. Materials that are not
  -- a component of the work line are unrestricted here (stock still applies).
  IF p_transaction_type = 'issued' AND p_boq_item_id IS NOT NULL THEN
    SELECT c.required_quantity - coalesce((
             SELECT sum(t.quantity)
               FROM public.inventory_transactions t
              WHERE t.boq_item_id = p_boq_item_id
                AND t.material_id = c.material_id
                AND t.transaction_type = 'issued'
           ), 0)
      INTO v_component_remaining
      FROM public.boq_item_materials c
     WHERE c.boq_item_id = p_boq_item_id
       AND c.material_id = p_material_id;

    IF FOUND AND v_component_remaining < p_quantity THEN
      RAISE EXCEPTION
        'Exceeds the remaining planned quantity for this material on the work line: % remaining, % requested',
        v_component_remaining, p_quantity;
    END IF;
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

  -- Material used against a linked material line: record it on that line so the
  -- material line's own progress advances. The "Inventory issue (<txn>)" note
  -- follows the existing convention that locks such logs from direct
  -- edit/delete. BOM work lines have no linked line, so this is skipped for
  -- them and their usage lives purely in the stock ledger.
  IF p_transaction_type = 'issued'
     AND v_linked_material_item IS NOT NULL
     AND v_linked_material_id = p_material_id THEN
    INSERT INTO public.boq_measurement_logs (boq_item_id, quantity_measured, note, logged_by, logged_at)
    VALUES (v_linked_material_item, p_quantity, 'Inventory issue (' || v_txn_id || ')', v_user_id, now());
  END IF;

  -- Any issue that names a work line refreshes that work line's milestone.
  -- The function is BOM aware, so both BOM components and the legacy linked
  -- line end up with correct stored progress.
  IF p_transaction_type = 'issued' AND p_boq_item_id IS NOT NULL THEN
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

GRANT EXECUTE ON FUNCTION public.process_inventory_movement(uuid, uuid, uuid, text, numeric, numeric, text, text, uuid, uuid, uuid, uuid, text, text, uuid, uuid) TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. Backfill stored milestone progress with the BOM aware function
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
