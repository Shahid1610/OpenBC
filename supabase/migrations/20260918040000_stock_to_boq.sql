-- =============================================================================
-- 20260918040000_stock_to_boq.sql
-- Module: BOQ & Measurement <-> Site Inventory
--
-- Link stock receipts ("received" inventory movements) to BOQ material line
-- items. Every material logged onto stock surfaces in the BOQ module as a
-- pending capture the owner can review and apply to a material BOQ line item;
-- applying creates a measurement log so measured_quantity / progress /
-- budgets update automatically.
--
-- Key decisions (confirmed with the owner):
--   * BOTH stock-in paths surface: manual "Add Stock" and auto GRN receipts.
--   * Applying caps at the line's remaining allowed quantity
--     (agreed_quantity - measured_quantity) — the existing hard-cap trigger
--     (trg_prevent_material_overuse) is never triggered; leftovers stay
--     pending and can be applied later / to another line (split applies).
--   * Only BOQ material lines that use the delivered material are eligible.
--   * Undos are supported: an application (and its auto-created measurement
--     log) can be removed, reverting the capture to pending.
--
-- Apply: paste into the Supabase SQL editor and run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Capture + application tables
-- -----------------------------------------------------------------------------

CREATE TABLE public.boq_material_captures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_transaction_id uuid NOT NULL UNIQUE
    REFERENCES public.inventory_transactions(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  quantity numeric(14,2) NOT NULL CHECK (quantity > 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'applied', 'skipped')),
  source text NOT NULL DEFAULT 'manual'
    CHECK (source IN ('manual', 'grn')),
  reference_number text,
  supplier_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX boq_material_captures_project_status_idx
  ON public.boq_material_captures (project_id, status);
CREATE INDEX boq_material_captures_inventory_txn_idx
  ON public.boq_material_captures (inventory_transaction_id);
CREATE INDEX boq_material_captures_material_idx
  ON public.boq_material_captures (material_id);

CREATE TABLE public.boq_capture_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capture_id uuid NOT NULL
    REFERENCES public.boq_material_captures(id) ON DELETE CASCADE,
  boq_item_id uuid NOT NULL REFERENCES public.boq_items(id) ON DELETE CASCADE,
  quantity numeric(14,2) NOT NULL CHECK (quantity > 0),
  measurement_log_id uuid NOT NULL UNIQUE
    REFERENCES public.boq_measurement_logs(id) ON DELETE CASCADE,
  applied_by uuid,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX boq_capture_applications_capture_idx
  ON public.boq_capture_applications (capture_id);
CREATE INDEX boq_capture_applications_boq_item_idx
  ON public.boq_capture_applications (boq_item_id);

-- -----------------------------------------------------------------------------
-- 2. Row level security (org members read, owner manages)
-- -----------------------------------------------------------------------------

ALTER TABLE public.boq_material_captures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boq_capture_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "boq_material_captures_select" ON public.boq_material_captures;
CREATE POLICY "boq_material_captures_select"
  ON public.boq_material_captures FOR SELECT TO authenticated
  USING (organization_id IN (
    SELECT organization_id FROM public.organization_members
    WHERE user_id = auth.uid() AND status = 'active'
  ));

DROP POLICY IF EXISTS "boq_material_captures_manage" ON public.boq_material_captures;
CREATE POLICY "boq_material_captures_manage"
  ON public.boq_material_captures FOR ALL TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  ));

DROP POLICY IF EXISTS "boq_capture_applications_select" ON public.boq_capture_applications;
CREATE POLICY "boq_capture_applications_select"
  ON public.boq_capture_applications FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.boq_material_captures c
      JOIN public.organization_members om ON om.organization_id = c.organization_id
      WHERE c.id = boq_capture_applications.capture_id
        AND om.user_id = auth.uid()
        AND om.status = 'active'
    )
  );

DROP POLICY IF EXISTS "boq_capture_applications_manage" ON public.boq_capture_applications;
CREATE POLICY "boq_capture_applications_manage"
  ON public.boq_capture_applications FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.boq_material_captures c
      JOIN public.organization_members om ON om.organization_id = c.organization_id
      WHERE c.id = boq_capture_applications.capture_id
        AND om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role = 'owner'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.boq_material_captures c
      JOIN public.organization_members om ON om.organization_id = c.organization_id
      WHERE c.id = capture_id
        AND om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role = 'owner'
    )
  );

-- -----------------------------------------------------------------------------
-- 3. updated_at maintenance
-- -----------------------------------------------------------------------------

CREATE TRIGGER trg_boq_material_captures_updated_at
  BEFORE UPDATE ON public.boq_material_captures
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Auto-register "received" movements as pending captures
-- -----------------------------------------------------------------------------
-- Fires on the immutable inventory_transactions ledger, so it covers BOTH
-- stock-in paths (manual Add Stock and GRN receipts) without touching the
-- write-path RPC. A GRN receipt carries the GRN number in reference_number.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.trg_inventory_received_to_boq()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public
AS $function$
BEGIN
  IF NEW.transaction_type <> 'received' OR NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.boq_material_captures (
    inventory_transaction_id, organization_id, project_id, material_id,
    quantity, source, reference_number, supplier_name
  ) VALUES (
    NEW.id, NEW.organization_id, NEW.project_id, NEW.material_id,
    NEW.quantity,
    CASE WHEN NEW.reference_number IS NOT NULL THEN 'grn' ELSE 'manual' END,
    NEW.reference_number, NEW.supplier_name
  )
  ON CONFLICT (inventory_transaction_id) DO NOTHING;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_inventory_received_to_boq ON public.inventory_transactions;
CREATE TRIGGER trg_inventory_received_to_boq
  AFTER INSERT ON public.inventory_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_inventory_received_to_boq();

-- -----------------------------------------------------------------------------
-- 5. Backfill - existing stock receipt history becomes pending captures
-- -----------------------------------------------------------------------------
-- Existing "received" ledger rows (before this migration) also surface in the
-- BOQ prompt box; duplicates are impossible thanks to the UNIQUE constraint.
-- -----------------------------------------------------------------------------

INSERT INTO public.boq_material_captures (
  inventory_transaction_id, organization_id, project_id, material_id,
  quantity, source, reference_number, supplier_name
)
SELECT it.id, it.organization_id, it.project_id, it.material_id,
       it.quantity,
       CASE WHEN it.reference_number IS NOT NULL THEN 'grn' ELSE 'manual' END,
       it.reference_number, it.supplier_name
FROM public.inventory_transactions it
WHERE it.transaction_type = 'received'
  AND it.quantity > 0
ON CONFLICT (inventory_transaction_id) DO NOTHING;