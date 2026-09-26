-- 20261006000000_boq_item_name_note_unit_nullable.sql
-- BoQ line items:
--   * add nullable `name` + `note` text columns (Name / Note inputs on the
--     Add Work Line Item form, kept alongside `description`)
--   * `unit` becomes nullable — the Unit field was removed from the form, so
--     work lines created without one store NULL (legacy material rows keep
--     their linked material's unit)
--   * equipment planner: relax `planned_usage` so name-only rows are allowed —
--     the usage input was dropped from the form, so planned_usage defaults to 0

ALTER TABLE public.boq_items
  ADD COLUMN IF NOT EXISTS name text NULL;

ALTER TABLE public.boq_items
  ADD COLUMN IF NOT EXISTS note text NULL;

ALTER TABLE public.boq_items
  ALTER COLUMN unit DROP NOT NULL;

-- Name-only equipment rows carry planned_usage = 0; keep the CHECK meaningful
-- (no negatives) instead of deleting it.
ALTER TABLE public.boq_equipment_plan
  DROP CONSTRAINT IF EXISTS chk_bep_planned_usage;

ALTER TABLE public.boq_equipment_plan
  ADD CONSTRAINT chk_bep_planned_usage CHECK (planned_usage >= 0);