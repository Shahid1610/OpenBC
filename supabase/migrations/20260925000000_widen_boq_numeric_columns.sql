-- 20260925000000_widen_boq_numeric_columns.sql
-- Module: BOQ — eliminate "numeric field overflow" (SQLSTATE 22003) when the
-- owner edits large quantities/rates on line items.
--
-- Root cause: boq_items.agreed_quantity numeric(12,2) * rate numeric(14,2) is
-- stored in the GENERATED column agreed_amount numeric(14,2). Editing work or
-- material line items with bigger numbers overflows that precision on UPDATE.
--
-- Fix: drop the generated column, widen its inputs, then re-add it at
-- numeric(30,2) so a subsequent value pair can never overflow it again. All
-- column ALTERs are idempotent (no-op when already widened).
-- Quantity columns (boq_measurement_logs.quantity_measured,
-- boq_material_captures.quantity, boq_capture_applications.quantity) are
-- widened to numeric(14,4) per the agreed precision choice.
--
-- The following views read the columns being altered, so Postgres refuses to
-- ALTER their types while the views exist (SQLSTATE 0A000):
--   * public.cost_control_summary        -> reads agreed_amount, rate
--   * public.boq_item_cost_summary       -> reads agreed_amount
--   * public.boq_item_current_progress   -> reads quantity_measured
-- We therefore drop them, widen, then recreate each with its EXACT current
-- definition (boq_item_current_progress, boq_item_cost_summary and
-- cost_control_summary are recreated with security_invoker = on).
-- cost_control_summary's UNION limb has its NULL casts bumped to the widened
-- types so both branches match.

DROP VIEW IF EXISTS public.cost_control_summary;
DROP VIEW IF EXISTS public.boq_item_current_progress;
DROP VIEW IF EXISTS public.boq_item_cost_summary;

-- trg_sync_boq_item_milestone lists agreed_amount/agreed_quantity in its
-- UPDATE OF list, so Postgres blocks the ALTER while it exists (0A000). Drop
-- and recreate it. The function (and the phase_id column it references) comes
-- from 20260923000000, so recreation is guarded — the overflow fix applies even
-- when the phases module has not been migrated yet.
DROP TRIGGER IF EXISTS trg_sync_boq_item_milestone ON public.boq_items;

-- agreed_amount is GENERATED ALWAYS AS (agreed_quantity * rate) STORED, so its
-- inputs cannot be re-typed while it exists (0A000). Drop the generated column,
-- widen the inputs, then re-add it at the new precision.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.boq_items'::regclass
      AND attname = 'agreed_amount' AND NOT attisdropped
  ) THEN
    ALTER TABLE public.boq_items DROP COLUMN agreed_amount;
  END IF;
END $$;

ALTER TABLE public.boq_items
  ALTER COLUMN agreed_quantity TYPE numeric(18, 2);

ALTER TABLE public.boq_items
  ALTER COLUMN rate TYPE numeric(18, 2);

ALTER TABLE public.boq_items
  ADD COLUMN IF NOT EXISTS agreed_amount numeric(30, 2)
    GENERATED ALWAYS AS (agreed_quantity * rate) STORED;

-- Measurement + stock-apply flows mirror the same quantities.
ALTER TABLE public.boq_measurement_logs
  ALTER COLUMN quantity_measured TYPE numeric(14, 4);

ALTER TABLE public.boq_material_captures
  ALTER COLUMN quantity TYPE numeric(14, 4);

ALTER TABLE public.boq_capture_applications
  ALTER COLUMN quantity TYPE numeric(14, 4);

-- ----------------------------------------------------------------------------
-- Recreate the dropped views (definitions captured via pg_get_viewdef:
-- pg_depend links each view's _RETURN rule to the referenced columns).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.boq_item_cost_summary
WITH (security_invoker = on)
AS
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

CREATE OR REPLACE VIEW public.boq_item_current_progress
WITH (security_invoker = on)
AS
SELECT
  boq_item_id,
  sum(quantity_measured) AS measured_quantity,
  max(logged_at) AS last_logged_at
FROM public.boq_measurement_logs
GROUP BY boq_item_id;

CREATE OR REPLACE VIEW public.cost_control_summary
WITH (security_invoker = on)
AS
WITH item_spend AS (
  SELECT
    cost_spend_entries.boq_item_id,
    sum(cost_spend_entries.amount) AS spent_amount,
    count(*) AS entry_count
  FROM cost_spend_entries
  WHERE cost_spend_entries.boq_item_id IS NOT NULL
  GROUP BY cost_spend_entries.boq_item_id
),
project_spend AS (
  SELECT
    cost_spend_entries.project_id,
    sum(cost_spend_entries.amount) AS spent_amount,
    count(*) AS entry_count
  FROM cost_spend_entries
  WHERE cost_spend_entries.boq_item_id IS NULL
  GROUP BY cost_spend_entries.project_id
)
SELECT
  b.id AS boq_item_id,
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
  coalesce(b.original_cost_amount, b.agreed_amount) AS original_cost_amount,
  coalesce(s.spent_amount, 0) AS spent_amount,
  coalesce(b.agreed_amount, 0) - coalesce(s.spent_amount, 0) AS variance,
  CASE
    WHEN coalesce(b.agreed_amount, 0) > 0
      THEN round(coalesce(s.spent_amount, 0) / b.agreed_amount * 100, 1)
    ELSE 0
  END AS spent_percent,
  p.measured_quantity,
  p.last_logged_at,
  false AS is_project_level
FROM public.boq_items b
LEFT JOIN item_spend s ON s.boq_item_id = b.id
LEFT JOIN public.boq_item_current_progress p ON p.boq_item_id = b.id
UNION ALL
SELECT
  NULL::uuid AS boq_item_id,
  t.project_id,
  NULL::uuid AS section_id,
  NULL::integer AS item_number,
  'Petty Cash'::text AS description,
  NULL::text AS unit,
  NULL::public.boq_item_type AS item_type,
  NULL::public.boq_item_kind AS kind,
  NULL::numeric(18,2) AS agreed_quantity,
  NULL::numeric(18,2) AS rate,
  NULL::numeric(30,2) AS billed_amount,
  NULL::numeric(30,2) AS original_cost_amount,
  t.spent_amount,
  NULL::numeric(30,2) AS variance,
  NULL::numeric AS spent_percent,
  NULL::numeric(14,4) AS measured_quantity,
  NULL::timestamp with time zone AS last_logged_at,
  true AS is_project_level
FROM project_spend t;

-- Recreate the milestone-sync trigger exactly as it was (20260924000000, §4)
-- when the phases module is present (function + phase_id column arrive together
-- from 20260923000000); skip it otherwise so this file runs standalone.
DO $$
BEGIN
  IF to_regprocedure('public.trg_boq_item_milestone_sync()') IS NOT NULL THEN
    EXECUTE $CREATE$
      CREATE TRIGGER trg_sync_boq_item_milestone
      AFTER INSERT OR UPDATE OF kind, description, agreed_amount, agreed_quantity, item_number, phase_id, section_id, project_id
      ON public.boq_items
      FOR EACH ROW EXECUTE FUNCTION public.trg_boq_item_milestone_sync()
    $CREATE$;
  END IF;
END $$;

-- The existing CHECK constraints (agreed_quantity > 0, rate >= 0,
-- quantity_measured > 0) are precision-agnostic and carry over unchanged.