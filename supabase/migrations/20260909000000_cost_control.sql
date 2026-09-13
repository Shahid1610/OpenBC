-- ============================================================================
-- Migration: 20260909000000_cost_control.sql
-- Module: Project Cost Control
-- Source of Truth: OpenBC Master Schema Final (lines 1346–1565)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Enum Alteration & Definition
-- Note: In PostgreSQL, if executed via certain runners, ALTER TYPE ... ADD VALUE
-- may need to run outside a multi-statement transaction block.
-- ----------------------------------------------------------------------------
ALTER TYPE public.boq_category ADD VALUE IF NOT EXISTS 'contingency';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'cost_spend_source') THEN
    CREATE TYPE public.cost_spend_source AS ENUM (
      'manual',
      'procurement_grn',
      'attendance',
      'fuel_log',
      'petty_cash'
    );
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 2: Table public.cost_spend_entries (Append-only Financial Ledger)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cost_spend_entries (
  id uuid NOT NULL DEFAULT gen_random_uuid (),
  boq_item_id uuid NOT NULL,
  amount numeric(14, 2) NOT NULL,
  note text NULL,
  entry_date date NOT NULL DEFAULT current_date,
  source_type public.cost_spend_source NOT NULL DEFAULT 'manual'::cost_spend_source,
  source_id uuid NULL,
  recorded_by uuid NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT cost_spend_entries_pkey PRIMARY KEY (id),
  CONSTRAINT cse_boq_item_id_fkey FOREIGN KEY (boq_item_id) REFERENCES boq_items (id) ON DELETE CASCADE,
  CONSTRAINT cse_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES profiles (id)
) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_cse_boq_item ON public.cost_spend_entries USING btree (boq_item_id) TABLESPACE pg_default;
CREATE INDEX IF NOT EXISTS idx_cse_source ON public.cost_spend_entries USING btree (source_type, source_id) TABLESPACE pg_default;

-- ----------------------------------------------------------------------------
-- Section 3: Derived View public.boq_item_cost_summary
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.boq_item_cost_summary AS
SELECT
  b.id AS boq_item_id,
  b.project_id,
  b.agreed_amount AS budget,
  coalesce(sum(s.amount), 0) AS actual,
  b.agreed_amount - coalesce(sum(s.amount), 0) AS variance,
  CASE WHEN b.agreed_amount > 0
    THEN round(coalesce(sum(s.amount), 0) / b.agreed_amount * 100, 1)
    ELSE 0
  END AS spent_percent
FROM public.boq_items b
LEFT JOIN public.cost_spend_entries s ON s.boq_item_id = b.id
GROUP BY b.id, b.project_id, b.agreed_amount;

-- ----------------------------------------------------------------------------
-- Section 4: Extend public.worker_attendance (Link 2)
-- ----------------------------------------------------------------------------
ALTER TABLE public.worker_attendance
  ADD COLUMN IF NOT EXISTS boq_item_id uuid NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'worker_attendance_boq_item_id_fkey'
      AND table_name = 'worker_attendance'
  ) THEN
    ALTER TABLE public.worker_attendance
      ADD CONSTRAINT worker_attendance_boq_item_id_fkey
      FOREIGN KEY (boq_item_id) REFERENCES boq_items (id) ON DELETE SET NULL;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 5: Trigger trg_post_grn_cost on public.grn_items (Link 1)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_post_grn_cost() RETURNS trigger
SECURITY DEFINER AS $$
DECLARE
  v_boq_item_id uuid;
  v_material_name text;
  v_amount numeric(14, 2);
  v_grn_number text;
  v_received_date date;
  v_received_by uuid;
BEGIN
  SELECT mr.boq_item_id, m.name, (NEW.good_quantity * poi.unit_price)
  INTO v_boq_item_id, v_material_name, v_amount
  FROM purchase_order_items poi
  JOIN purchase_orders po ON po.id = poi.purchase_order_id
  LEFT JOIN material_requests mr ON mr.id = po.material_request_id
  JOIN materials m ON m.id = poi.material_id
  WHERE poi.id = NEW.purchase_order_item_id;

  -- If this PO wasn't traced back to a BOQ item (not created via the BOQ "Request" button),
  -- there's no budget line to post against — nothing to do, not an error.
  IF v_boq_item_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT grn_number, received_date, received_by INTO v_grn_number, v_received_date, v_received_by
  FROM goods_receipt_notes WHERE id = NEW.grn_id;

  INSERT INTO public.cost_spend_entries (boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
  VALUES (
    v_boq_item_id,
    v_amount,
    v_grn_number || ' — ' || v_material_name || ' (' || NEW.good_quantity || ' received)',
    v_received_date,
    'procurement_grn'::cost_spend_source, NEW.id, v_received_by
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_grn_items_cost_control ON public.grn_items;
CREATE TRIGGER trg_grn_items_cost_control
AFTER INSERT ON public.grn_items
FOR EACH ROW EXECUTE FUNCTION trg_post_grn_cost();

-- ----------------------------------------------------------------------------
-- Section 6: Trigger trg_post_attendance_labor_cost on public.worker_attendance (Link 2)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_post_attendance_labor_cost() RETURNS trigger
SECURITY DEFINER AS $$
DECLARE
  v_org_id uuid;
  v_wage numeric(10, 2);
  v_std_hours numeric(4, 2);
  v_ot_mult numeric(3, 2);
  v_base_cost numeric(14, 2);
  v_ot_cost numeric(14, 2);
BEGIN
  IF NEW.boq_item_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT w.wage_per_day, p.organization_id INTO v_wage, v_org_id
  FROM workers w JOIN projects p ON p.id = NEW.project_id
  WHERE w.id = NEW.worker_id;

  SELECT standard_hours_per_day, overtime_rate_multiplier INTO v_std_hours, v_ot_mult
  FROM organization_labour_settings WHERE organization_id = v_org_id;

  v_std_hours := coalesce(v_std_hours, 8);
  v_ot_mult := coalesce(v_ot_mult, 1.5);

  v_base_cost := CASE NEW.status
    WHEN 'present' THEN v_wage
    WHEN 'half_day' THEN v_wage / 2
    ELSE 0
  END;
  v_ot_cost := (v_wage / v_std_hours) * v_ot_mult * coalesce(NEW.overtime_hours, 0);

  INSERT INTO public.cost_spend_entries (boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
  VALUES (
    NEW.boq_item_id,
    v_base_cost + v_ot_cost,
    'Attendance — ' || NEW.attendance_date,
    NEW.attendance_date,
    'attendance'::cost_spend_source, NEW.id, NEW.marked_by
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_worker_attendance_cost ON public.worker_attendance;
CREATE TRIGGER trg_worker_attendance_cost
AFTER INSERT ON public.worker_attendance
FOR EACH ROW EXECUTE FUNCTION trg_post_attendance_labor_cost();

-- ----------------------------------------------------------------------------
-- Section 7: Row Level Security (RLS) & Policies
-- ----------------------------------------------------------------------------
ALTER TABLE public.cost_spend_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff read cost spend entries" ON public.cost_spend_entries;
CREATE POLICY "staff read cost spend entries" ON public.cost_spend_entries FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM boq_items b
    WHERE b.id = cost_spend_entries.boq_item_id
      AND (has_staff_project_access(b.project_id) OR is_super_admin())
  )
);

DROP POLICY IF EXISTS "owner post manual spend" ON public.cost_spend_entries;
CREATE POLICY "owner post manual spend" ON public.cost_spend_entries FOR INSERT WITH CHECK (
  source_type = 'manual'::cost_spend_source
  AND recorded_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM boq_items b
    WHERE b.id = cost_spend_entries.boq_item_id
      AND is_project_owner(b.project_id)
  )
);
-- Note: Intentionally zero UPDATE or DELETE policies.
-- Ledger is strictly append-only. Automated postings run via SECURITY DEFINER.
