-- =============================================================================
-- 20260929000000_boq_machine_register.sql
-- Module: BOQ — per-project Machines (equipment hire) register
--
-- Owner-approved requirements (2026-09-26):
--   1. Equipment hire: the tracker captures the MACHINE (now from a per-project
--      register/dropdown, not free text) and its USAGE in machine-days.
--      Logging it continues to affect the item's overall progress (weighted).
--   2. Labour: tracker is a single manual HEADCOUNT figure that affects the
--      item's overall progress (weighted). No schema change needed for that —
--      boq_labour_logs.headcount already exists — so this migration only
--      delivers the machine register + wiring.
--
-- Everything below is additive and idempotent (safe to re-run).
-- Depends on: 20260927000000_boq_work_item_progress_trackers.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. project_machines — the per-project equipment hire register
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_machines (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  machine_name      text NOT NULL,
  hire_rate_per_day numeric(12,2) NOT NULL DEFAULT 0,
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- Case-insensitive uniqueness per project ("Excavator" vs "excavator").
CREATE UNIQUE INDEX IF NOT EXISTS idx_pm_project_name_ci
  ON public.project_machines (project_id, lower(machine_name));

CREATE INDEX IF NOT EXISTS idx_pm_project_active
  ON public.project_machines (project_id) WHERE is_active = true;

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.project_machines;
CREATE TRIGGER trg_set_updated_at
  BEFORE UPDATE ON public.project_machines
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS: anyone with staff project access (or the owner) can manage the register
-- (the equipment card lets staff add a machine inline before logging usage).
ALTER TABLE public.project_machines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff manage project machines" ON public.project_machines;
CREATE POLICY "staff manage project machines" ON public.project_machines
  FOR ALL
  USING (
    has_staff_project_access(project_id)
    OR is_project_owner(project_id)
    OR is_super_admin()
  )
  WITH CHECK (
    has_staff_project_access(project_id)
    OR is_project_owner(project_id)
    OR is_super_admin()
  );

-- ---------------------------------------------------------------------------
-- 2. boq_equipment_logs.machine_id — logs reference the register
-- ---------------------------------------------------------------------------
ALTER TABLE public.boq_equipment_logs
  ADD COLUMN IF NOT EXISTS machine_id uuid REFERENCES public.project_machines(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_bel_machine
  ON public.boq_equipment_logs (machine_id) WHERE machine_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. Backfill: promote existing free-text machine names into register rows and
--    point their logs at them. machine_name stays on the log as a snapshot for
--    historical display (renaming a register machine won't rewrite old logs).
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_rec record;
BEGIN
  FOR v_rec IN
    SELECT DISTINCT b.project_id, e.machine_name
    FROM public.boq_equipment_logs e
    JOIN public.boq_items b ON b.id = e.boq_item_id
    WHERE e.machine_name IS NOT NULL
      AND btrim(e.machine_name) <> ''
  LOOP
    INSERT INTO public.project_machines (project_id, machine_name, hire_rate_per_day, is_active)
    VALUES (v_rec.project_id, v_rec.machine_name, 0, true)
    ON CONFLICT DO NOTHING;
  END LOOP;
END;
$$;

UPDATE public.boq_equipment_logs e
SET machine_id = m.id
FROM public.project_machines m
WHERE e.machine_id IS NULL
  AND m.project_id = (
    SELECT b.project_id
    FROM public.boq_items b
    WHERE b.id = e.boq_item_id
  )
  AND lower(m.machine_name) = lower(e.machine_name);

-- ---------------------------------------------------------------------------
-- 4. Guard trigger: equipment logs require a register machine that belongs to
--    the same project (kept BEFORE INSERT like the original enabled-check).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_guard_equipment_log()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_enabled         boolean;
  v_item_project    uuid;
  v_machine_project uuid;
BEGIN
  SELECT equipment_enabled INTO v_enabled
    FROM public.boq_item_progress_config WHERE boq_item_id = NEW.boq_item_id;
  IF v_enabled IS NOT TRUE THEN
    RAISE EXCEPTION 'Equipment tracking is not enabled for this work item';
  END IF;

  IF NEW.machine_id IS NULL THEN
    RAISE EXCEPTION 'machine_id is required for equipment logs';
  END IF;

  SELECT project_id INTO v_item_project FROM public.boq_items WHERE id = NEW.boq_item_id;
  SELECT project_id INTO v_machine_project FROM public.project_machines WHERE id = NEW.machine_id;
  IF v_machine_project IS DISTINCT FROM v_item_project THEN
    RAISE EXCEPTION 'Machine does not belong to this project';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bel_guard ON public.boq_equipment_logs;
CREATE TRIGGER trg_bel_guard
  BEFORE INSERT ON public.boq_equipment_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_guard_equipment_log();