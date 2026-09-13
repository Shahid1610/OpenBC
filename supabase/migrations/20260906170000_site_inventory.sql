-- ==============================================================================
-- Migration: 20260906170000_site_inventory.sql
-- Description: Site Inventory Module — Materials Master, Site Stock, Immutable Ledger
-- Based on: Approved OpenBC Site Inventory Schema Specification
-- ==============================================================================

-- ==============================================================================
-- 1. MATERIAL MASTER CATALOG (materials)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  item_code text NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  unit_of_measure text NOT NULL,
  description text,
  standard_unit_cost numeric(14, 2),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_materials_org_code UNIQUE (organization_id, item_code),
  CONSTRAINT chk_materials_cost CHECK (standard_unit_cost IS NULL OR standard_unit_cost >= 0)
);

CREATE INDEX IF NOT EXISTS idx_materials_org_category 
  ON public.materials(organization_id, category);

CREATE INDEX IF NOT EXISTS idx_materials_org_active 
  ON public.materials(organization_id, is_active);

-- ==============================================================================
-- 2. SITE INVENTORY STOCK BALANCE (site_inventory)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.site_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE RESTRICT,
  quantity_on_hand numeric(14, 4) NOT NULL DEFAULT 0.0000,
  minimum_stock_level numeric(14, 4) NOT NULL DEFAULT 0.0000,
  reorder_quantity numeric(14, 4),
  storage_location text,
  last_received_at timestamptz,
  last_issued_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_site_inventory_project_material UNIQUE (project_id, material_id),
  CONSTRAINT chk_site_inventory_qty CHECK (quantity_on_hand >= 0),
  CONSTRAINT chk_site_inventory_min CHECK (minimum_stock_level >= 0)
);

CREATE INDEX IF NOT EXISTS idx_site_inventory_project 
  ON public.site_inventory(project_id);

CREATE INDEX IF NOT EXISTS idx_site_inventory_org 
  ON public.site_inventory(organization_id);

CREATE INDEX IF NOT EXISTS idx_site_inventory_low_stock 
  ON public.site_inventory(project_id) 
  WHERE quantity_on_hand <= minimum_stock_level;

-- ==============================================================================
-- 3. IMMUTABLE INVENTORY TRANSACTIONS LEDGER (inventory_transactions)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.inventory_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  material_id uuid NOT NULL REFERENCES public.materials(id) ON DELETE RESTRICT,
  transaction_number text NOT NULL,
  transaction_type text NOT NULL,
  quantity numeric(14, 4) NOT NULL,
  unit_cost numeric(14, 2),
  total_cost numeric(14, 2),
  balance_after numeric(14, 4) NOT NULL,
  reference_number text,
  supplier_name text,
  contractor_crew_id uuid REFERENCES public.contractor_crews(id) ON DELETE RESTRICT,
  worker_id uuid REFERENCES public.workers(id) ON DELETE RESTRICT,
  task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  phase_id uuid REFERENCES public.phases(id) ON DELETE SET NULL,
  issued_to_name text,
  original_transaction_id uuid REFERENCES public.inventory_transactions(id) ON DELETE RESTRICT,
  material_request_id uuid,
  notes text,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_txn_org_number UNIQUE (organization_id, transaction_number),
  CONSTRAINT chk_txn_type CHECK (transaction_type IN ('received', 'issued', 'returned')),
  CONSTRAINT chk_txn_quantity CHECK (quantity > 0),
  CONSTRAINT chk_txn_costs CHECK (
    (unit_cost IS NULL OR unit_cost >= 0) AND 
    (total_cost IS NULL OR total_cost >= 0)
  ),
  CONSTRAINT chk_txn_balance_after CHECK (balance_after >= 0),
  CONSTRAINT chk_txn_recipient_exclusivity CHECK (contractor_crew_id IS NULL OR worker_id IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_txn_project_material 
  ON public.inventory_transactions(project_id, material_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_txn_project_created 
  ON public.inventory_transactions(project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_txn_org 
  ON public.inventory_transactions(organization_id);

CREATE INDEX IF NOT EXISTS idx_txn_crew 
  ON public.inventory_transactions(contractor_crew_id) 
  WHERE contractor_crew_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_txn_worker 
  ON public.inventory_transactions(worker_id) 
  WHERE worker_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_txn_task 
  ON public.inventory_transactions(task_id) 
  WHERE task_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_txn_phase 
  ON public.inventory_transactions(phase_id) 
  WHERE phase_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_txn_original 
  ON public.inventory_transactions(original_transaction_id) 
  WHERE original_transaction_id IS NOT NULL;

-- ==============================================================================
-- 4. IMMUTABILITY TRIGGER ON INVENTORY TRANSACTIONS
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.prevent_inventory_transaction_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Inventory transactions are immutable and cannot be updated or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_inventory_transactions_immutable ON public.inventory_transactions;
CREATE TRIGGER trg_inventory_transactions_immutable
BEFORE UPDATE OR DELETE ON public.inventory_transactions
FOR EACH ROW EXECUTE FUNCTION public.prevent_inventory_transaction_mutation();

-- ==============================================================================
-- 5. ATOMIC MATERIAL CODE GENERATION HELPER
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.generate_material_code(p_organization_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next_val integer;
  v_code text;
BEGIN
  INSERT INTO public.org_sequences (organization_id, sequence_type, prefix, current_value)
  VALUES (p_organization_id, 'material', 'MAT-', 1)
  ON CONFLICT (organization_id, sequence_type)
  DO UPDATE SET current_value = org_sequences.current_value + 1
  RETURNING current_value INTO v_next_val;

  v_code := 'MAT-' || lpad(v_next_val::text, 4, '0');
  RETURN v_code;
END;
$$;

-- ==============================================================================
-- 6. ATOMIC STOCK MOVEMENT PROCESSOR (process_inventory_movement)
-- ==============================================================================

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
  p_original_transaction_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_stock numeric;
  v_new_stock numeric;
  v_total_cost numeric;
  v_next_val integer;
  v_txn_number text;
  v_txn_id uuid;
  v_user_id uuid := auth.uid();
BEGIN
  -- 1. Authorization check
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

  -- 2. Verify project belongs to organization
  IF NOT EXISTS (
    SELECT 1 FROM public.projects 
    WHERE id = p_project_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Project not found or does not belong to organization.';
  END IF;

  -- 3. Verify material belongs to organization and is active
  IF NOT EXISTS (
    SELECT 1 FROM public.materials 
    WHERE id = p_material_id AND organization_id = p_organization_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Material not found, inactive, or does not belong to organization.';
  END IF;

  -- 4. Lock the stock record FOR UPDATE (Row-Level Locking)
  SELECT quantity_on_hand INTO v_current_stock
  FROM public.site_inventory
  WHERE project_id = p_project_id AND material_id = p_material_id
  FOR UPDATE;

  -- If no stock record exists yet (e.g. first receipt of a material)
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

  -- 5. Calculate new balance & validate stock availability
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

  -- 6. Advance organization sequence atomically for STK-XXXXX
  INSERT INTO public.org_sequences (organization_id, sequence_type, prefix, current_value)
  VALUES (p_organization_id, 'stock_transaction', 'STK-', 1)
  ON CONFLICT (organization_id, sequence_type) 
  DO UPDATE SET current_value = org_sequences.current_value + 1
  RETURNING current_value INTO v_next_val;

  v_txn_number := 'STK-' || lpad(v_next_val::text, 5, '0');

  -- 7. Calculate total cost if unit cost provided
  IF p_unit_cost IS NOT NULL THEN
    v_total_cost := round(p_quantity * p_unit_cost, 2);
  END IF;

  -- 8. Insert immutable transaction row
  INSERT INTO public.inventory_transactions (
    organization_id, project_id, material_id, transaction_number,
    transaction_type, quantity, unit_cost, total_cost, balance_after,
    reference_number, supplier_name, contractor_crew_id, worker_id,
    task_id, phase_id, issued_to_name, original_transaction_id,
    notes, created_by, created_at
  ) VALUES (
    p_organization_id, p_project_id, p_material_id, v_txn_number,
    p_transaction_type, p_quantity, p_unit_cost, v_total_cost, v_new_stock,
    p_reference_number, p_supplier_name, p_contractor_crew_id, p_worker_id,
    p_task_id, p_phase_id, p_issued_to_name, p_original_transaction_id,
    p_notes, v_user_id, now()
  ) RETURNING id INTO v_txn_id;

  -- 9. Update materialized stock balance
  UPDATE public.site_inventory
  SET quantity_on_hand = v_new_stock,
      last_received_at = CASE WHEN p_transaction_type = 'received' THEN now() ELSE last_received_at END,
      last_issued_at = CASE WHEN p_transaction_type = 'issued' THEN now() ELSE last_issued_at END,
      updated_at = now()
  WHERE project_id = p_project_id AND material_id = p_material_id;

  RETURN jsonb_build_object(
    'success', true,
    'transaction_id', v_txn_id,
    'transaction_number', v_txn_number,
    'new_balance', v_new_stock
  );
END;
$$;

-- ==============================================================================
-- 7. ROW LEVEL SECURITY POLICIES
-- ==============================================================================

ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- materials RLS
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "materials_select" ON public.materials;
CREATE POLICY "materials_select" ON public.materials FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT organization_id FROM public.organization_members 
  WHERE user_id = auth.uid() AND status = 'active'
));

DROP POLICY IF EXISTS "materials_insert" ON public.materials;
CREATE POLICY "materials_insert" ON public.materials FOR INSERT TO authenticated
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om
  WHERE om.user_id = auth.uid() 
    AND om.status = 'active'
    AND (
      om.role = 'owner'
      OR EXISTS (
        SELECT 1 FROM public.staff_module_permissions smp
        WHERE smp.organization_member_id = om.id
          AND smp.module_key IN ('site-inventory', 'material-requests')
          AND smp.can_create = true
      )
    )
));

DROP POLICY IF EXISTS "materials_update" ON public.materials;
CREATE POLICY "materials_update" ON public.materials FOR UPDATE TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om
  WHERE om.user_id = auth.uid() 
    AND om.status = 'active'
    AND (
      om.role = 'owner'
      OR EXISTS (
        SELECT 1 FROM public.staff_module_permissions smp
        WHERE smp.organization_member_id = om.id
          AND smp.module_key IN ('site-inventory', 'material-requests')
          AND smp.can_edit = true
      )
    )
));

-- ------------------------------------------------------------------------------
-- site_inventory RLS
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "site_inventory_select" ON public.site_inventory;
CREATE POLICY "site_inventory_select" ON public.site_inventory FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT organization_id FROM public.organization_members 
  WHERE user_id = auth.uid() AND status = 'active'
));

-- ------------------------------------------------------------------------------
-- inventory_transactions RLS
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "inventory_transactions_select" ON public.inventory_transactions;
CREATE POLICY "inventory_transactions_select" ON public.inventory_transactions FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT organization_id FROM public.organization_members 
  WHERE user_id = auth.uid() AND status = 'active'
));
