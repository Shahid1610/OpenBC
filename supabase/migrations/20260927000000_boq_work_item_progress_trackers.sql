-- =============================================================================
-- 20260927000000_boq_work_item_progress_trackers.sql
-- Module: BOQ — per-work-item optional progress trackers
--
-- Source of truth: docs/migrations/boq_work_item_progress_trackers_migration.md
-- Two owner-approved deviations from that spec (flagged during review):
--   * process_inventory_movement keeps this repo's CURRENT access model — any
--     active organization member (the spec's draft added role='owner', which
--     would have tightened today's access). p_boq_item_id + its work-item
--     validation are added as specified.
--   * upsert_milestone_progress_for_item PRESERVES the overtime behavior from
--     20260924000000: progress is not clamped to 100, and a milestone is only
--     'completed' when every enabled tracker sits exactly at its target. The
--     weighted default (material only, weight 100) reproduces today's numbers
--     byte-for-byte, including over-run items.
--
-- Everything is additive and idempotent (safe to re-run).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. boq_item_progress_config — one row per kind='work' item (spec §2)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.boq_item_progress_config (
  boq_item_id               uuid PRIMARY KEY REFERENCES public.boq_items(id) ON DELETE CASCADE,

  material_enabled          boolean NOT NULL DEFAULT true,
  material_weight           numeric(5,2) NOT NULL DEFAULT 100,

  labour_enabled            boolean NOT NULL DEFAULT false,
  labour_weight             numeric(5,2) NOT NULL DEFAULT 0,
  labour_planned_target     numeric(12,2),

  equipment_enabled         boolean NOT NULL DEFAULT false,
  equipment_weight          numeric(5,2) NOT NULL DEFAULT 0,
  equipment_planned_target  numeric(12,2),

  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT chk_bipc_weights_sum CHECK (material_weight + labour_weight + equipment_weight = 100),
  CONSTRAINT chk_bipc_material_weight CHECK (
    (material_enabled = false AND material_weight = 0) OR (material_enabled = true AND material_weight >= 0)
  ),
  CONSTRAINT chk_bipc_labour_weight CHECK (
    (labour_enabled = false AND labour_weight = 0) OR (labour_enabled = true AND labour_weight >= 0)
  ),
  CONSTRAINT chk_bipc_equipment_weight CHECK (
    (equipment_enabled = false AND equipment_weight = 0) OR (equipment_enabled = true AND equipment_weight >= 0)
  ),
  CONSTRAINT chk_bipc_labour_target CHECK (labour_enabled = false OR labour_planned_target > 0),
  CONSTRAINT chk_bipc_equipment_target CHECK (equipment_enabled = false OR equipment_planned_target > 0),
  CONSTRAINT chk_bipc_at_least_one_enabled CHECK (material_enabled OR labour_enabled OR equipment_enabled)
);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.boq_item_progress_config;
CREATE TRIGGER trg_set_updated_at
  BEFORE UPDATE ON public.boq_item_progress_config
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.validate_progress_config_work_item()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  v_kind public.boq_item_kind;
BEGIN
  SELECT kind INTO v_kind FROM public.boq_items WHERE id = NEW.boq_item_id;
  IF v_kind IS DISTINCT FROM 'work'::public.boq_item_kind THEN
    RAISE EXCEPTION 'Progress tracker config only applies to kind=work BOQ items';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_bipc_work_item ON public.boq_item_progress_config;
CREATE TRIGGER trg_validate_bipc_work_item
  BEFORE INSERT OR UPDATE ON public.boq_item_progress_config
  FOR EACH ROW EXECUTE FUNCTION public.validate_progress_config_work_item();

-- Auto-provision a default row whenever a new kind='work' item is created.
CREATE OR REPLACE FUNCTION public.seed_boq_item_progress_config()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.kind = 'work'::public.boq_item_kind THEN
    INSERT INTO public.boq_item_progress_config (boq_item_id, material_enabled, material_weight)
    VALUES (NEW.id, true, 100)
    ON CONFLICT (boq_item_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_seed_boq_item_progress_config ON public.boq_items;
CREATE TRIGGER trg_seed_boq_item_progress_config
  AFTER INSERT ON public.boq_items
  FOR EACH ROW EXECUTE FUNCTION public.seed_boq_item_progress_config();

-- Backfill existing kind='work' items (spec §2).
INSERT INTO public.boq_item_progress_config (boq_item_id, material_enabled, material_weight)
SELECT id, true, 100
FROM public.boq_items
WHERE kind = 'work'::public.boq_item_kind
ON CONFLICT (boq_item_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. boq_labour_logs (spec §3)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.boq_labour_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boq_item_id  uuid NOT NULL REFERENCES public.boq_items(id),
  headcount    integer NOT NULL,
  log_date     date NOT NULL DEFAULT CURRENT_DATE,
  note         text,
  logged_by    uuid REFERENCES public.profiles(id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_bll_headcount CHECK (headcount > 0)
);

CREATE INDEX IF NOT EXISTS idx_bll_item_date ON public.boq_labour_logs (boq_item_id, log_date DESC);

CREATE OR REPLACE FUNCTION public.trg_guard_labour_log()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  v_enabled boolean;
BEGIN
  SELECT labour_enabled INTO v_enabled
    FROM public.boq_item_progress_config WHERE boq_item_id = NEW.boq_item_id;
  IF v_enabled IS NOT TRUE THEN
    RAISE EXCEPTION 'Labour tracking is not enabled for this work item';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bll_guard ON public.boq_labour_logs;
CREATE TRIGGER trg_bll_guard
  BEFORE INSERT ON public.boq_labour_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_guard_labour_log();

-- ---------------------------------------------------------------------------
-- 3. boq_equipment_logs (spec §4)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.boq_equipment_logs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boq_item_id    uuid NOT NULL REFERENCES public.boq_items(id),
  machine_name   text NOT NULL,
  machine_count  integer NOT NULL DEFAULT 1,
  log_date       date NOT NULL DEFAULT CURRENT_DATE,
  note           text,
  logged_by      uuid REFERENCES public.profiles(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_bel_machine_count CHECK (machine_count > 0)
);

CREATE INDEX IF NOT EXISTS idx_bel_item_date ON public.boq_equipment_logs (boq_item_id, log_date DESC);

CREATE OR REPLACE FUNCTION public.trg_guard_equipment_log()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  v_enabled boolean;
BEGIN
  SELECT equipment_enabled INTO v_enabled
    FROM public.boq_item_progress_config WHERE boq_item_id = NEW.boq_item_id;
  IF v_enabled IS NOT TRUE THEN
    RAISE EXCEPTION 'Equipment tracking is not enabled for this work item';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bel_guard ON public.boq_equipment_logs;
CREATE TRIGGER trg_bel_guard
  BEFORE INSERT ON public.boq_equipment_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_guard_equipment_log();

-- ---------------------------------------------------------------------------
-- 4. Material usage — link inventory issues to a work item (spec §5)
-- ---------------------------------------------------------------------------
ALTER TABLE public.inventory_transactions
  ADD COLUMN IF NOT EXISTS boq_item_id uuid REFERENCES public.boq_items(id);

CREATE INDEX IF NOT EXISTS idx_txn_boq_item
  ON public.inventory_transactions (boq_item_id) WHERE boq_item_id IS NOT NULL;

-- Extended process_inventory_movement. UNCHANGED vs the current hardened
-- version (20260921000002) — including the active-member access check — with
-- the added trailing p_boq_item_id (default NULL) parameter, its work-item
-- validation, and the column stored on the inserted row.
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
  v_current_stock numeric;
  v_new_stock numeric;
  v_total_cost numeric;
  v_next_val integer;
  v_txn_number text;
  v_txn_id uuid;
  v_user_id uuid := auth.uid();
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

  -- NEW: validate the work item and that Material tracking is enabled on it.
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

  RETURN jsonb_build_object(
    'success', true,
    'transaction_id', v_txn_id,
    'transaction_number', v_txn_number,
    'new_balance', v_new_stock
  );
END;
$$;

-- The extended signature is a new object (defaults added at the end), so grant
-- EXECUTE explicitly for the API roles.
GRANT EXECUTE ON FUNCTION public.process_inventory_movement(uuid, uuid, uuid, text, numeric, numeric, text, text, uuid, uuid, uuid, uuid, text, text, uuid, uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Weighted progress calculation (spec §6) — overtime-preserving variant
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_milestone_progress_for_item(p_boq_item_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_agreed            numeric;
  v_cfg               public.boq_item_progress_config%rowtype;
  v_material_measured numeric := 0;
  v_material_pct      numeric := 0;
  v_labour_logged     numeric := 0;
  v_labour_pct        numeric := 0;
  v_equipment_logged  numeric := 0;
  v_equipment_pct     numeric := 0;
  v_progress          numeric := 0;
  v_has_tracker       boolean := false;
  v_all_at_target     boolean := true;
  v_status            milestone_status;
BEGIN
  SELECT agreed_quantity INTO v_agreed FROM public.boq_items WHERE id = p_boq_item_id;
  IF v_agreed IS NULL THEN
    RETURN;
  END IF;

  SELECT * INTO v_cfg FROM public.boq_item_progress_config WHERE boq_item_id = p_boq_item_id;

  -- No config row (not a kind='work' item) => legacy behavior, unchanged.
  IF NOT FOUND THEN
    SELECT coalesce(sum(quantity_measured), 0) INTO v_material_measured
      FROM public.boq_measurement_logs WHERE boq_item_id = p_boq_item_id;
    v_progress := CASE WHEN v_agreed > 0 THEN round(v_material_measured / v_agreed * 100, 2) ELSE 0 END;
    v_has_tracker   := true;
    v_all_at_target := (v_agreed > 0 AND v_material_measured = v_agreed);
  ELSE
    IF v_cfg.material_enabled THEN
      SELECT coalesce(sum(quantity_measured), 0) INTO v_material_measured
        FROM public.boq_measurement_logs WHERE boq_item_id = p_boq_item_id;
      v_material_pct := CASE WHEN v_agreed > 0 THEN round(v_material_measured / v_agreed * 100, 2) ELSE 0 END;
      IF v_agreed > 0 AND v_material_measured != v_agreed THEN v_all_at_target := false; END IF;
      v_has_tracker := true;
      v_progress := v_progress + v_material_pct * coalesce(v_cfg.material_weight, 0);
    END IF;

    IF v_cfg.labour_enabled THEN
      SELECT coalesce(sum(headcount), 0) INTO v_labour_logged
        FROM public.boq_labour_logs WHERE boq_item_id = p_boq_item_id;
      v_labour_pct := CASE WHEN coalesce(v_cfg.labour_planned_target, 0) > 0
        THEN round(v_labour_logged / v_cfg.labour_planned_target * 100, 2) ELSE 0 END;
      IF coalesce(v_cfg.labour_planned_target, 0) > 0 AND v_labour_logged != v_cfg.labour_planned_target
        THEN v_all_at_target := false; END IF;
      v_has_tracker := true;
      v_progress := v_progress + v_labour_pct * coalesce(v_cfg.labour_weight, 0);
    END IF;

    IF v_cfg.equipment_enabled THEN
      SELECT coalesce(sum(machine_count), 0) INTO v_equipment_logged
        FROM public.boq_equipment_logs WHERE boq_item_id = p_boq_item_id;
      v_equipment_pct := CASE WHEN coalesce(v_cfg.equipment_planned_target, 0) > 0
        THEN round(v_equipment_logged / v_cfg.equipment_planned_target * 100, 2) ELSE 0 END;
      IF coalesce(v_cfg.equipment_planned_target, 0) > 0 AND v_equipment_logged != v_cfg.equipment_planned_target
        THEN v_all_at_target := false; END IF;
      v_has_tracker := true;
      v_progress := v_progress + v_equipment_pct * coalesce(v_cfg.equipment_weight, 0);
    END IF;

    IF v_has_tracker THEN
      v_progress := round(v_progress / 100.0, 2);
    END IF;
  END IF;

  v_status := CASE
                WHEN v_has_tracker AND v_all_at_target THEN 'completed'
                WHEN coalesce(v_progress, 0) > 0 THEN 'in_progress'
                ELSE 'not_started' END;

  UPDATE public.milestones
     SET progress = v_progress,
         status = v_status,
         completion_date = CASE WHEN v_status = 'completed'
                                 THEN coalesce(completion_date, current_date)
                                ELSE null END
   WHERE boq_item_id = p_boq_item_id;
END;
$$;

-- Wire labour/equipment logs (and config edits) into the same recalculation.
CREATE OR REPLACE FUNCTION public.trg_boq_labour_log_sync()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_item_id uuid;
BEGIN
  v_item_id := coalesce(NEW.boq_item_id, OLD.boq_item_id);
  PERFORM public.upsert_milestone_progress_for_item(v_item_id);
  RETURN coalesce(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_labour_progress ON public.boq_labour_logs;
CREATE TRIGGER trg_sync_labour_progress
  AFTER INSERT OR UPDATE OR DELETE ON public.boq_labour_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_boq_labour_log_sync();

CREATE OR REPLACE FUNCTION public.trg_boq_equipment_log_sync()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_item_id uuid;
BEGIN
  v_item_id := coalesce(NEW.boq_item_id, OLD.boq_item_id);
  PERFORM public.upsert_milestone_progress_for_item(v_item_id);
  RETURN coalesce(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_equipment_progress ON public.boq_equipment_logs;
CREATE TRIGGER trg_sync_equipment_progress
  AFTER INSERT OR UPDATE OR DELETE ON public.boq_equipment_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_boq_equipment_log_sync();

CREATE OR REPLACE FUNCTION public.trg_boq_progress_config_sync()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM public.upsert_milestone_progress_for_item(NEW.boq_item_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_progress_on_config_change ON public.boq_item_progress_config;
CREATE TRIGGER trg_sync_progress_on_config_change
  AFTER UPDATE ON public.boq_item_progress_config
  FOR EACH ROW EXECUTE FUNCTION public.trg_boq_progress_config_sync();

-- ---------------------------------------------------------------------------
-- 6. RLS policies (spec §7) — mirrors boq_measurement_logs
-- ---------------------------------------------------------------------------
ALTER TABLE public.boq_item_progress_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner manage progress config" ON public.boq_item_progress_config;
CREATE POLICY "owner manage progress config" ON public.boq_item_progress_config
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_item_progress_config.boq_item_id AND is_project_owner(b.project_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_item_progress_config.boq_item_id AND is_project_owner(b.project_id)));

DROP POLICY IF EXISTS "staff read progress config" ON public.boq_item_progress_config;
CREATE POLICY "staff read progress config" ON public.boq_item_progress_config
  FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_item_progress_config.boq_item_id AND (has_staff_project_access(b.project_id) OR is_super_admin())));


ALTER TABLE public.boq_labour_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff log labour" ON public.boq_labour_logs;
CREATE POLICY "staff log labour" ON public.boq_labour_logs
  FOR INSERT
  WITH CHECK (
    logged_by = auth.uid()
    AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND has_staff_project_access(b.project_id))
  );

DROP POLICY IF EXISTS "staff read labour logs" ON public.boq_labour_logs;
CREATE POLICY "staff read labour logs" ON public.boq_labour_logs
  FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND (has_staff_project_access(b.project_id) OR is_super_admin())));

DROP POLICY IF EXISTS "correct own or owner-override labour logs" ON public.boq_labour_logs;
CREATE POLICY "correct own or owner-override labour logs" ON public.boq_labour_logs
  FOR UPDATE
  USING (
    (logged_by = auth.uid() AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND has_staff_project_access(b.project_id)))
    OR EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND is_project_owner(b.project_id))
  );

DROP POLICY IF EXISTS "delete own or owner-override labour logs" ON public.boq_labour_logs;
CREATE POLICY "delete own or owner-override labour logs" ON public.boq_labour_logs
  FOR DELETE
  USING (
    (logged_by = auth.uid() AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND has_staff_project_access(b.project_id)))
    OR EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND is_project_owner(b.project_id))
  );


ALTER TABLE public.boq_equipment_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff log equipment" ON public.boq_equipment_logs;
CREATE POLICY "staff log equipment" ON public.boq_equipment_logs
  FOR INSERT
  WITH CHECK (
    logged_by = auth.uid()
    AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND has_staff_project_access(b.project_id))
  );

DROP POLICY IF EXISTS "staff read equipment logs" ON public.boq_equipment_logs;
CREATE POLICY "staff read equipment logs" ON public.boq_equipment_logs
  FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND (has_staff_project_access(b.project_id) OR is_super_admin())));

DROP POLICY IF EXISTS "correct own or owner-override equipment logs" ON public.boq_equipment_logs;
CREATE POLICY "correct own or owner-override equipment logs" ON public.boq_equipment_logs
  FOR UPDATE
  USING (
    (logged_by = auth.uid() AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND has_staff_project_access(b.project_id)))
    OR EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND is_project_owner(b.project_id))
  );

DROP POLICY IF EXISTS "delete own or owner-override equipment logs" ON public.boq_equipment_logs;
CREATE POLICY "delete own or owner-override equipment logs" ON public.boq_equipment_logs
  FOR DELETE
  USING (
    (logged_by = auth.uid() AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND has_staff_project_access(b.project_id)))
    OR EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND is_project_owner(b.project_id))
  );