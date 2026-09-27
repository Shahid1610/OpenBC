-- ================================================================================
-- Migration: 20260923000000_cost_control_live_alignment.sql
-- Module: Cost Control (live-schema-aligned rebuild)
--
-- Built against the LIVE schema verified 2026-09-23:
--   * cost_spend_entries has: project_id NOT NULL, boq_item_id NULLABLE
--     (project-level spend supported; NOT the shape in 20260909000000).
--   * Live trg_post_grn_cost / trg_post_attendance_labor_cost insert project_id,
--     but were SECURITY DEFINER with NO search_path (proconfig = null) -> fixed here.
--   * boq_items RLS is owner-manage + staff-read only (no client policy).
--
-- Apply: paste into the Supabase SQL editor and run.
-- ================================================================================

-- --------------------------------------------------------------------------------
-- 1. FIX 3: Harden search_path on the two existing SECURITY DEFINER triggers.
--    Bodies are the LIVE definitions (verbatim) with SET search_path added.
-- --------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.trg_post_grn_cost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_project_id uuid;
  v_boq_item_id uuid;
  v_material_name text;
  v_amount numeric(14, 2);
  v_grn_number text;
  v_received_date date;
  v_received_by uuid;
begin
  select po.project_id, mr.boq_item_id, m.name, (NEW.good_quantity * poi.unit_price)
  into v_project_id, v_boq_item_id, v_material_name, v_amount
  from purchase_order_items poi
  join purchase_orders po on po.id = poi.purchase_order_id
  left join material_requests mr on mr.id = po.material_request_id
  join materials m on m.id = poi.material_id
  where poi.id = NEW.purchase_order_item_id;

  if v_boq_item_id is null then
    return NEW;
  end if;

  select grn_number, received_date, received_by into v_grn_number, v_received_date, v_received_by
  from goods_receipt_notes where id = NEW.grn_id;

  insert into public.cost_spend_entries (project_id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
  values (
    v_project_id,
    v_boq_item_id,
    v_amount,
    v_grn_number || ' — ' || v_material_name || ' (' || NEW.good_quantity || ' received)',
    v_received_date,
    'procurement_grn'::cost_spend_source, NEW.id, v_received_by
  );

  return NEW;
end;
$function$;

CREATE OR REPLACE FUNCTION public.trg_post_attendance_labor_cost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_org_id uuid;
  v_wage numeric(10, 2);
  v_std_hours numeric(4, 2);
  v_ot_mult numeric(3, 2);
  v_base_cost numeric(14, 2);
  v_ot_cost numeric(14, 2);
begin
  if NEW.boq_item_id is null then
    return NEW;
  end if;

  select w.wage_per_day, p.organization_id into v_wage, v_org_id
  from workers w join projects p on p.id = NEW.project_id
  where w.id = NEW.worker_id;

  select standard_hours_per_day, overtime_rate_multiplier into v_std_hours, v_ot_mult
  from organization_labour_settings where organization_id = v_org_id;

  v_std_hours := coalesce(v_std_hours, 8);
  v_ot_mult := coalesce(v_ot_mult, 1.5);

  if NEW.hours_worked is not null and NEW.hours_worked > 0 then
    v_base_cost := round((v_wage / v_std_hours) * least(NEW.hours_worked, v_std_hours), 2);
  else
    v_base_cost := case NEW.status
      when 'present' then v_wage
      when 'half_day' then round(v_wage / 2, 2)
      else 0
    end;
  end if;

  v_ot_cost := round((v_wage / v_std_hours) * v_ot_mult * coalesce(NEW.overtime_hours, 0), 2);

  insert into public.cost_spend_entries (project_id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
  values (
    NEW.project_id,
    NEW.boq_item_id,
    v_base_cost + v_ot_cost,
    'Attendance — ' || NEW.attendance_date,
    NEW.attendance_date,
    'attendance'::cost_spend_source, NEW.id, NEW.marked_by
  );

  return NEW;
end;
$function$;

-- --------------------------------------------------------------------------------
-- 2. Ledger RLS: fix for project-level rows (boq_item_id IS NULL).
--    Staff read covers item-tied AND project-tied entries.
--    Owner manual post requires ownership of the project (item must be in it too).
--    Remains strictly append-only: no UPDATE/DELETE policies.
-- --------------------------------------------------------------------------------

DROP POLICY IF EXISTS "staff read cost spend entries" ON public.cost_spend_entries;
CREATE POLICY "staff read cost spend entries"
  ON public.cost_spend_entries FOR SELECT TO authenticated
  USING (
    (boq_item_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.boq_items b
      WHERE b.id = cost_spend_entries.boq_item_id
        AND (has_staff_project_access(b.project_id) OR is_super_admin())
    ))
    OR
    (boq_item_id IS NULL AND (has_staff_project_access(project_id) OR is_super_admin()))
  );

DROP POLICY IF EXISTS "owner post manual spend" ON public.cost_spend_entries;
CREATE POLICY "owner post manual spend"
  ON public.cost_spend_entries FOR INSERT TO authenticated
  WITH CHECK (
    source_type = 'manual'::cost_spend_source
    AND recorded_by = auth.uid()
    AND is_project_owner(project_id)
    AND (boq_item_id IS NULL OR EXISTS (
      SELECT 1 FROM public.boq_items b
      WHERE b.id = cost_spend_entries.boq_item_id
        AND b.project_id = cost_spend_entries.project_id
        AND is_project_owner(b.project_id)
    ))
  );

-- --------------------------------------------------------------------------------
-- 3. Optional per-item original-cost override (two-cost model).
--    NULL = derive rule: materials -> procurement/catalog; labour -> agreed_amount.
-- --------------------------------------------------------------------------------

ALTER TABLE public.boq_items
  ADD COLUMN IF NOT EXISTS original_cost_amount numeric(14, 2) NULL;

-- --------------------------------------------------------------------------------
-- 4. cost_control_summary (security_invoker).
--    Item rows + one aggregated "Petty Cash" project-level row.
--    Explicit grants: authenticated/service_role SELECT only; nothing for anon.
-- --------------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.cost_control_summary
WITH (security_invoker = on)
AS
WITH
item_spend AS (
  SELECT boq_item_id, sum(amount) AS spent_amount, count(*) AS entry_count
  FROM public.cost_spend_entries
  WHERE boq_item_id IS NOT NULL
  GROUP BY boq_item_id
),
project_spend AS (
  SELECT project_id, sum(amount) AS spent_amount, count(*) AS entry_count
  FROM public.cost_spend_entries
  WHERE boq_item_id IS NULL
  GROUP BY project_id
)
SELECT
  b.id                                    AS boq_item_id,
  b.project_id,
  b.section_id,
  b.item_number,
  b.description,
  b.unit,
  b.item_type,
  b.kind,
  b.agreed_quantity,
  b.rate,
  b.agreed_amount                         AS billed_amount,
  COALESCE(b.original_cost_amount, b.agreed_amount) AS original_cost_amount,
  COALESCE(s.spent_amount, 0)             AS spent_amount,
  COALESCE(b.agreed_amount, 0) - COALESCE(s.spent_amount, 0) AS variance,
  CASE
    WHEN COALESCE(b.agreed_amount, 0) > 0
      THEN round(COALESCE(s.spent_amount, 0) / b.agreed_amount * 100, 1)
    ELSE 0
  END                                     AS spent_percent,
  p.measured_quantity,
  p.last_logged_at,
  false                                   AS is_project_level
FROM public.boq_items b
LEFT JOIN item_spend s ON s.boq_item_id = b.id
LEFT JOIN public.boq_item_current_progress p ON p.boq_item_id = b.id

UNION ALL

SELECT
  NULL::uuid                              AS boq_item_id,
  t.project_id,
  NULL::uuid                              AS section_id,
  NULL::integer                           AS item_number,
  'Petty Cash'::text                      AS description,
  NULL::text                              AS unit,
  NULL::public.boq_item_type              AS item_type,
  NULL::public.boq_item_kind              AS kind,
  NULL::numeric(12, 2)                    AS agreed_quantity,
  NULL::numeric(14, 2)                    AS rate,
  NULL::numeric(14, 2)                    AS billed_amount,
  NULL::numeric(14, 2)                    AS original_cost_amount,
  t.spent_amount                          AS spent_amount,
  NULL::numeric(14, 2)                    AS variance,
  NULL::numeric                           AS spent_percent,
  NULL::numeric(12, 2)                    AS measured_quantity,
  NULL::timestamptz                       AS last_logged_at,
  true                                    AS is_project_level
FROM project_spend t;

REVOKE ALL ON public.cost_control_summary FROM PUBLIC;
REVOKE ALL ON public.cost_control_summary FROM anon;
REVOKE ALL ON public.cost_control_summary FROM authenticated;
GRANT SELECT ON public.cost_control_summary TO authenticated;
GRANT SELECT ON public.cost_control_summary TO service_role;

-- --------------------------------------------------------------------------------
-- 5. Petty cash -> project-level ledger row (boq_item_id NULL), per expense.
--    Summary aggregates into one "Petty Cash" line via project_spend above.
-- --------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.trg_post_petty_cash_cost()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.cost_spend_entries (
    project_id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by
  )
  VALUES (
    NEW.project_id,
    NULL,
    NEW.amount,
    'Petty Cash — ' || NEW.expense_number || ' (' || NEW.category || ')',
    NEW.expense_date,
    'petty_cash'::cost_spend_source,
    NEW.id,
    NEW.recorded_by
  );
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_petty_cash_cost_control ON public.petty_cash_expenses;
CREATE TRIGGER trg_petty_cash_cost_control
  AFTER INSERT ON public.petty_cash_expenses
  FOR EACH ROW EXECUTE FUNCTION public.trg_post_petty_cash_cost();

-- --------------------------------------------------------------------------------
-- 6. Module catalog seed (pattern: 20260917000000_media_module.sql).
-- --------------------------------------------------------------------------------

INSERT INTO public.modules (key, name, category, scope, requires_modules, is_addon)
VALUES ('cost-control', 'Cost Control', 'erp', 'project', array[]::text[], false)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.organization_modules (organization_id, module_key, enabled, enabled_at)
SELECT o.id, 'cost-control', true, now() FROM public.organizations o
ON CONFLICT (organization_id, module_key) DO NOTHING;