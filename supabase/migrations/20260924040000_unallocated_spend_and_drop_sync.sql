-- Cost control: post non-BOQ GRN/attendance spend into project-level
-- "Unallocated" buckets (mirroring the proven petty-cash pattern), drop the
-- dormant petty-cash sync trigger, and backfill the ledger entries that the
-- old early-returns silently skipped.
--
-- Decisions 1-4 of the 2026-09-24 cost-control audit, combined:
--   1a. Rewrite trg_post_grn_cost: drop the boq_item_id-null early-return
--       so every GRN line posts to the ledger; guard v_project_id/v_amount
--       null instead (never break the parent INSERT).
--   1b. Rewrite trg_post_attendance_labor_cost: drop the boq_item_id-null
--       gate; guard v_wage null instead (rows without a wage rate are the
--       only legitimate no-op).
--   1c. Recreate cost_control_summary so project-level (boq_item_id IS NULL)
--       spend renders one aggregated row PER source type with a clear label:
--       'Petty Cash' / 'Unallocated Procurement' / 'Unallocated Labour'
--       (fallback: 'Unallocated ' || initcap(source_type)).
--   1d. Backfill the 2 Harbour GRN items (12,000 total) that posted as
--       nothing because their MRs had no boq_item_id.
--   1e. Backfill the 16 historical worker_attendance rows (15,500 total:
--       Skyline 600 / Harbour 2,500 / Riverside 500 / Greenfield 4,800 /
--       Westfield 7,100) with the exact same wage/hours/status formula the
--       new trigger uses, so historical and live numbers agree.
--   Decision 2. Drop trg_sync_petty_cash_cost_entry (dormant: attached to no
--       trigger, no dependents, only refs are baseline migration lines).
--   Gap 2. Revoke PUBLIC/anon EXECUTE on both trigger functions — proacl
--       baseline (confirmed live 2026-09-24):
--       {=X/postgres,postgres=X/postgres,anon=X/postgres,
--        authenticated=X/postgres,service_role=X/postgres}
--       i.e. PUBLIC (=X) + anon present. Post-apply expectation for
--       select p.proname, p.proacl from pg_proc p
--       where p.proname in ('trg_post_grn_cost','trg_post_attendance_labor_cost');
--       -> {postgres=X/postgres,authenticated=X/postgres,
--          service_role=X/postgres} — no empty (public) entry, no anon;
--          authenticated + service_role retain EXECUTE.
--
-- No double counting: cost_control_summary partitions ledger rows by
-- boq_item_id IS NULL (project-level) vs IS NOT NULL (item-level); a row can
-- only appear on one side. item_spend is unchanged from live.
--
-- KNOWN LIMITATION (documented, not fixed): both triggers are AFTER INSERT,
-- so if a material_request/attendance row later gets its boq_item_id filled
-- in, already-posted 'Unallocated'/'Petty Cash' ledger entries do NOT move
-- to the specific item — they stay bucketed as unallocated permanently.
-- Retroactive BOQ-linking only affects spend posted after the link.
--
-- Verification expectations after apply:
--   cost_spend_entries: 23 rows total (2 procurement_grn + 16 attendance +
--     5 existing petty_cash), append-only preserved.
--   Harbour (002) cost_control_summary: one 'Unallocated Procurement'
--     row, spent_amount 12,000.00 (2,000 + 10,000); no item-level rows.
--   Skyline (001): unchanged 13 item rows, spent 0, PLUS one
--     'Unallocated Labour' row = 600.00.
--   Westfield: 'Unallocated Labour' = 7,100; Greenfield: 'Petty Cash'
--     51,278 + 'Unallocated Labour' 4,800 (two separate rows).

-- ---------------------------------------------------------------------------
-- 1a. GRN cost trigger: boq-null early-return -> project_id/amount guard.
-- ---------------------------------------------------------------------------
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

  if v_project_id is null or v_amount is null then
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

REVOKE EXECUTE ON FUNCTION public.trg_post_grn_cost() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_post_grn_cost() FROM anon;

-- Deterministic end state: PUBLIC + anon removed, authenticated + service_role
-- retained (callable by those roles is harmless; nothing calls these directly).
GRANT EXECUTE ON FUNCTION public.trg_post_grn_cost() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1b. Attendance cost trigger: boq-null gate -> wage-null guard.
-- ---------------------------------------------------------------------------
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
  select w.wage_per_day, p.organization_id into v_wage, v_org_id
  from workers w join projects p on p.id = NEW.project_id
  where w.id = NEW.worker_id;

  if v_wage is null then
    return NEW;
  end if;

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

REVOKE EXECUTE ON FUNCTION public.trg_post_attendance_labor_cost() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trg_post_attendance_labor_cost() FROM anon;

GRANT EXECUTE ON FUNCTION public.trg_post_attendance_labor_cost() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1c. cost_control_summary: project-level spend now grouped by source type
--     with descriptive labels instead of one hardcoded 'Petty Cash' row.
--     security_invoker stays on (CREATE OR REPLACE preserves reloptions;
--     stated explicitly for clarity). Item-level branch is byte-identical
--     to live except the UNION branch columns.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.cost_control_summary
WITH (security_invoker = on)
AS
 WITH item_spend AS (
         SELECT cost_spend_entries.boq_item_id,
            sum(cost_spend_entries.amount) AS spent_amount,
            count(*) AS entry_count
           FROM cost_spend_entries
          WHERE cost_spend_entries.boq_item_id IS NOT NULL
          GROUP BY cost_spend_entries.boq_item_id
        ), project_spend AS (
         SELECT cost_spend_entries.project_id,
            cost_spend_entries.source_type,
            sum(cost_spend_entries.amount) AS spent_amount,
            count(*) AS entry_count
           FROM cost_spend_entries
          WHERE cost_spend_entries.boq_item_id IS NULL
          GROUP BY cost_spend_entries.project_id, cost_spend_entries.source_type
        )
 SELECT b.id AS boq_item_id,
    b.project_id,
    b.section_id,
    b.item_number,
    b.description,
    b.unit,
    b.item_type,
    b.kind,
    b.agreed_quantity,
    b.rate,
    b.agreed_amount AS billed_amount,
    COALESCE(b.original_cost_amount, b.agreed_amount) AS original_cost_amount,
    COALESCE(s.spent_amount, 0::numeric) AS spent_amount,
    COALESCE(b.agreed_amount, 0::numeric) - COALESCE(s.spent_amount, 0::numeric) AS variance,
        CASE
            WHEN COALESCE(b.agreed_amount, 0::numeric) > 0::numeric THEN round(COALESCE(s.spent_amount, 0::numeric) / b.agreed_amount * 100::numeric, 1)
            ELSE 0::numeric
        END AS spent_percent,
    p.measured_quantity,
    p.last_logged_at,
    false AS is_project_level
   FROM boq_items b
     LEFT JOIN item_spend s ON s.boq_item_id = b.id
     LEFT JOIN boq_item_current_progress p ON p.boq_item_id = b.id
UNION ALL
 SELECT NULL::uuid AS boq_item_id,
    t.project_id,
    NULL::uuid AS section_id,
    NULL::integer AS item_number,
    CASE t.source_type
        WHEN 'petty_cash'::cost_spend_source THEN 'Petty Cash'::text
        WHEN 'procurement_grn'::cost_spend_source THEN 'Unallocated Procurement'::text
        WHEN 'attendance'::cost_spend_source THEN 'Unallocated Labour'::text
        ELSE 'Unallocated '::text || initcap(replace(t.source_type::text, '_'::text, ' '::text))
    END AS description,
    NULL::text AS unit,
    NULL::boq_item_type AS item_type,
    NULL::boq_item_kind AS kind,
    NULL::numeric(18,2) AS agreed_quantity,
    NULL::numeric(18,2) AS rate,
    NULL::numeric(30,2) AS billed_amount,
    NULL::numeric(30,2) AS original_cost_amount,
    t.spent_amount,
    NULL::numeric(30,2) AS variance,
    NULL::numeric AS spent_percent,
    NULL::numeric(18,2) AS measured_quantity,
    NULL::timestamp with time zone AS last_logged_at,
    true AS is_project_level
   FROM project_spend t;

GRANT SELECT ON public.cost_control_summary TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Decision 2. Drop dormant function: attached to no trigger, no dependents,
-- no pg_proc.prosrc/rewrite refs, no frontend/RPC callers; only refs are
-- baseline migration 20260825064515_remote_schema.sql (lines 2943/3004/
-- 9279-9281).
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.trg_sync_petty_cash_cost_entry();

-- ---------------------------------------------------------------------------
-- 1d. Backfill: GRN lines whose MR had no boq_item_id posted nothing.
-- Derives amounts from source data (mirrors trigger), idempotent on
-- (source_id, source_type = 'procurement_grn').
-- ---------------------------------------------------------------------------
INSERT INTO public.cost_spend_entries
  (project_id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
SELECT po.project_id,
       mr.boq_item_id,
       (gi.good_quantity * poi.unit_price),
       grn.grn_number || ' — ' || m.name || ' (' || gi.good_quantity || ' received)',
       grn.received_date,
       'procurement_grn'::cost_spend_source,
       gi.id,
       grn.received_by
FROM public.grn_items gi
JOIN public.goods_receipt_notes grn ON grn.id = gi.grn_id
JOIN public.purchase_order_items poi ON poi.id = gi.purchase_order_item_id
JOIN public.purchase_orders po ON po.id = poi.purchase_order_id
LEFT JOIN public.material_requests mr ON mr.id = po.material_request_id
JOIN public.materials m ON m.id = poi.material_id
WHERE gi.good_quantity IS NOT NULL
  AND poi.unit_price IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.cost_spend_entries ce
    WHERE ce.source_type = 'procurement_grn'
      AND ce.source_id = gi.id
  );

-- ---------------------------------------------------------------------------
-- 1e. Backfill: attendance rows never posted because of the old boq-null
-- gate. Mirrors trg_post_attendance_labor_cost exactly (wage/hours/status
-- branching + overtime), idempotent on (source_id, source_type='attendance').
-- ---------------------------------------------------------------------------
INSERT INTO public.cost_spend_entries
  (project_id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
SELECT
  wa.project_id, wa.boq_item_id,
  (CASE
     WHEN wa.hours_worked IS NOT NULL AND wa.hours_worked > 0
       THEN round((w.wage_per_day / COALESCE(ols.standard_hours_per_day, 8))
                  * LEAST(wa.hours_worked, COALESCE(ols.standard_hours_per_day, 8)), 2)
     ELSE (CASE wa.status
             WHEN 'present' THEN w.wage_per_day
             WHEN 'half_day' THEN round(w.wage_per_day / 2, 2)
             ELSE 0 END)
   END)
  + round((w.wage_per_day / COALESCE(ols.standard_hours_per_day, 8))
          * COALESCE(ols.overtime_rate_multiplier, 1.5)
          * COALESCE(wa.overtime_hours, 0), 2) AS amount,
  'Attendance — ' || wa.attendance_date,
  wa.attendance_date, 'attendance'::cost_spend_source, wa.id, wa.marked_by
FROM public.worker_attendance wa
JOIN public.workers w ON w.id = wa.worker_id
JOIN public.projects p ON p.id = wa.project_id
LEFT JOIN public.organization_labour_settings ols ON ols.organization_id = p.organization_id
WHERE w.wage_per_day IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.cost_spend_entries ce
    WHERE ce.source_type = 'attendance' AND ce.source_id = wa.id
  );
