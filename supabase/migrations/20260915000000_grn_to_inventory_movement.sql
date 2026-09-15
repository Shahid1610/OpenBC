-- ==============================================================================
-- Migration: 20260915000000_grn_to_inventory_movement.sql
-- Description: Auto-post a 'received' stock movement whenever goods are
--              recorded against a Purchase Order (GRN). This is what makes
--              the Inventory "From Procurement" tab read-only-by-design:
--              every row there originates from a GRN, which this trigger
--              mirrors into the inventory ledger via process_inventory_movement.
--
-- Key invariants preserved from the inventory schema spec:
--   * Uses grn_items.good_quantity (received - damaged) — damaged material
--     must NEVER become usable stock.
--   * Delegates ALL inserts/balance math to the existing SECURITY DEFINER RPC
--     public.process_inventory_movement() — this keeps the "one write path"
--     guarantee; it does not reimplement the ledger inline.
--   * Fires AFTER INSERT on public.grn_items, matching the existing
--     trg_grn_items_cost_control pattern from the cost-control migration.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.trg_grn_to_inventory_movement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id uuid;
  v_project_id uuid;
  v_material_id uuid;
  v_unit_cost numeric;
  v_grn_number text;
  v_vendor_name text;
BEGIN
  -- Nothing to receive — a fully damaged/zero line must not create a movement.
  IF NEW.good_quantity <= 0 THEN
    RETURN NEW;
  END IF;

  -- Resolve the material, project, org, unit cost, and vendor for this line.
  SELECT p.organization_id, po.project_id, poi.material_id, poi.unit_price, v.name
  INTO v_org_id, v_project_id, v_material_id, v_unit_cost, v_vendor_name
  FROM public.purchase_order_items poi
  JOIN public.purchase_orders po ON po.id = poi.purchase_order_id
  JOIN public.projects p ON p.id = po.project_id
  JOIN public.vendors v ON v.id = po.vendor_id
  WHERE poi.id = NEW.purchase_order_item_id;

  -- The GRN number captured as the movement reference.
  SELECT grn_number INTO v_grn_number
  FROM public.goods_receipt_notes
  WHERE id = NEW.grn_id;

  -- Single write path: perform the movement through the RPC so the ledger
  -- remains immutable and balances stay atomic.
  PERFORM public.process_inventory_movement(
    p_organization_id := v_org_id,
    p_project_id := v_project_id,
    p_material_id := v_material_id,
    p_transaction_type := 'received',
    p_quantity := NEW.good_quantity,
    p_unit_cost := v_unit_cost,
    p_reference_number := v_grn_number,
    p_supplier_name := v_vendor_name,
    p_notes := 'Auto-received from ' || v_grn_number
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_grn_items_to_inventory ON public.grn_items;
CREATE TRIGGER trg_grn_items_to_inventory
AFTER INSERT ON public.grn_items
FOR EACH ROW EXECUTE FUNCTION public.trg_grn_to_inventory_movement();