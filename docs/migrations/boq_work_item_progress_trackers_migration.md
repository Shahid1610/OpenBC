# BOQ Work-Item Progress Trackers — Migration Spec

**Status:** Draft — nothing in this document has been applied to the OpenBC Supabase project.
Every statement below is proposed SQL for you to review and run yourself (via a Supabase migration).

## 1. What this adds

For every BOQ item with `kind = 'work'`, three optional, independently-toggleable trackers:

| Tracker | Logs | Counts toward item progress? |
|---|---|---|
| Material | Progress (existing `boq_measurement_logs`, unit/`agreed_quantity`-based) | Yes |
| Material | Usage (material consumed, validated against site inventory) | No — informational only |
| Labour | Headcount per day (`boq_labour_logs`) | Yes |
| Equipment | Machine name + count per day (`boq_equipment_logs`) | Yes |

Default state for a new work item: Material on at weight 100, Labour/Equipment off — i.e. **identical to today's behavior** until the owner opts in.

**Important scoping note:** your `boq_items` check constraint currently allows `item_type = 'work'` for THREE kinds: `work`, `labour`, `equipment_hire` (those last two are today's standalone labour/equipment-cost BOQ line items, unrelated to this feature). This spec deliberately scopes every new trigger/config to **`kind = 'work'` only**, not `item_type = 'work'`, so it does not touch your existing kind='labour'/'equipment_hire' items. Flag if that's not what you intended.

Two different "weight" concepts exist after this change — don't conflate them:
- `milestones.weight` (existing, untouched) — how much this item contributes to the **project's** progress.
- The new tracker weights below — how **this item's own** 0–100% is computed internally.

---

## 2. New table: `boq_item_progress_config`

One row per work item. Holds which trackers are enabled, their weights (must sum to 100), and the planned targets Labour/Equipment progress % is measured against (Option A: planned mandays / planned machine-days, same shape as Material's existing `agreed_quantity` denominator).

```sql
CREATE TABLE public.boq_item_progress_config (
  boq_item_id               uuid PRIMARY KEY REFERENCES public.boq_items(id) ON DELETE CASCADE,

  material_enabled          boolean NOT NULL DEFAULT true,
  material_weight           numeric(5,2) NOT NULL DEFAULT 100,

  labour_enabled            boolean NOT NULL DEFAULT false,
  labour_weight             numeric(5,2) NOT NULL DEFAULT 0,
  labour_planned_target     numeric(12,2), -- planned total mandays; required when labour_enabled = true

  equipment_enabled         boolean NOT NULL DEFAULT false,
  equipment_weight          numeric(5,2) NOT NULL DEFAULT 0,
  equipment_planned_target  numeric(12,2), -- planned total machine-days; required when equipment_enabled = true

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

CREATE TRIGGER trg_set_updated_at
  BEFORE UPDATE ON public.boq_item_progress_config
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Restrict this config to kind='work' items only.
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

CREATE TRIGGER trg_validate_bipc_work_item
  BEFORE INSERT OR UPDATE ON public.boq_item_progress_config
  FOR EACH ROW EXECUTE FUNCTION public.validate_progress_config_work_item();
```

### Auto-provision a default row whenever a new `kind='work'` item is created

```sql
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

CREATE TRIGGER trg_seed_boq_item_progress_config
  AFTER INSERT ON public.boq_items
  FOR EACH ROW EXECUTE FUNCTION public.seed_boq_item_progress_config();
```

### Backfill existing work items

```sql
INSERT INTO public.boq_item_progress_config (boq_item_id, material_enabled, material_weight)
SELECT id, true, 100
FROM public.boq_items
WHERE kind = 'work'::public.boq_item_kind
ON CONFLICT (boq_item_id) DO NOTHING;
```

---

## 3. New table: `boq_labour_logs`

```sql
CREATE TABLE public.boq_labour_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  boq_item_id  uuid NOT NULL REFERENCES public.boq_items(id),
  headcount    integer NOT NULL,
  log_date     date NOT NULL DEFAULT CURRENT_DATE,
  note         text,
  logged_by    uuid REFERENCES public.profiles(id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_bll_headcount CHECK (headcount > 0)
);

CREATE INDEX idx_bll_item_date ON public.boq_labour_logs (boq_item_id, log_date DESC);

-- Reject the insert if Labour isn't enabled for this work item.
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

CREATE TRIGGER trg_bll_guard
  BEFORE INSERT ON public.boq_labour_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_guard_labour_log();
```

---

## 4. New table: `boq_equipment_logs`

```sql
CREATE TABLE public.boq_equipment_logs (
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

CREATE INDEX idx_bel_item_date ON public.boq_equipment_logs (boq_item_id, log_date DESC);

-- Reject the insert if Equipment isn't enabled for this work item.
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

CREATE TRIGGER trg_bel_guard
  BEFORE INSERT ON public.boq_equipment_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_guard_equipment_log();
```

---

## 5. Material usage — link inventory issues to a work item

No new table. `inventory_transactions` already has an immutable, stock-validated ledger via `process_inventory_movement`; it just can't say which work item consumed the material yet.

```sql
ALTER TABLE public.inventory_transactions
  ADD COLUMN boq_item_id uuid REFERENCES public.boq_items(id);

CREATE INDEX idx_txn_boq_item ON public.inventory_transactions (boq_item_id) WHERE boq_item_id IS NOT NULL;
```

### Extend `process_inventory_movement` with a new `p_boq_item_id` parameter

Add the parameter (default `NULL`, so every existing caller keeps working unchanged), validate it, and store it on the inserted row. Below is the full function with the new parameter and validation block added — everything else is unchanged from your current version:

```sql
CREATE OR REPLACE FUNCTION public.process_inventory_movement(
  p_organization_id uuid,
  p_project_id uuid,
  p_material_id uuid,
  p_transaction_type text,
  p_quantity numeric,
  p_unit_cost numeric DEFAULT NULL::numeric,
  p_reference_number text DEFAULT NULL::text,
  p_supplier_name text DEFAULT NULL::text,
  p_contractor_crew_id uuid DEFAULT NULL::uuid,
  p_worker_id uuid DEFAULT NULL::uuid,
  p_task_id uuid DEFAULT NULL::uuid,
  p_phase_id uuid DEFAULT NULL::uuid,
  p_issued_to_name text DEFAULT NULL::text,
  p_notes text DEFAULT NULL::text,
  p_original_transaction_id uuid DEFAULT NULL::uuid,
  p_boq_item_id uuid DEFAULT NULL::uuid          -- NEW
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
      AND role = 'owner'
  ) THEN
    RAISE EXCEPTION 'Access denied: only active organization owners can record inventory movements';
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
$function$;
```

**Note:** this RPC is currently owner-only (see the `organization_members ... role = 'owner'` check). If site engineers are meant to log material usage themselves, that access check needs to change too — flagged here, not changed, since it's a permissions decision beyond this spec's scope.

---

## 6. Rewritten weighted-progress calculation

This **replaces the body** of your existing `upsert_milestone_progress_for_item` function — same name and signature, so the two triggers that already call it (`trg_boq_measurement_log_sync` on `boq_measurement_logs`, `trg_boq_item_milestone_sync` on `boq_items`) keep working unchanged.

```sql
CREATE OR REPLACE FUNCTION public.upsert_milestone_progress_for_item(p_boq_item_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $function$
DECLARE
  v_agreed             numeric;
  v_cfg                public.boq_item_progress_config%rowtype;
  v_material_measured  numeric;
  v_material_pct       numeric := 0;
  v_labour_logged      numeric;
  v_labour_pct         numeric := 0;
  v_equipment_logged   numeric;
  v_equipment_pct      numeric := 0;
  v_progress           numeric;
  v_status             milestone_status;
BEGIN
  SELECT agreed_quantity INTO v_agreed FROM public.boq_items WHERE id = p_boq_item_id;
  IF v_agreed IS NULL THEN
    RETURN;
  END IF;

  SELECT * INTO v_cfg FROM public.boq_item_progress_config WHERE boq_item_id = p_boq_item_id;

  -- No config row (e.g. not a kind=work item) => fall back to legacy behavior.
  IF NOT FOUND THEN
    SELECT coalesce(sum(quantity_measured), 0) INTO v_material_measured
      FROM public.boq_measurement_logs WHERE boq_item_id = p_boq_item_id;
    v_progress := CASE WHEN v_agreed > 0 THEN round(v_material_measured / v_agreed * 100, 2) ELSE 0 END;
  ELSE
    IF v_cfg.material_enabled THEN
      SELECT coalesce(sum(quantity_measured), 0) INTO v_material_measured
        FROM public.boq_measurement_logs WHERE boq_item_id = p_boq_item_id;
      v_material_pct := CASE WHEN v_agreed > 0
        THEN least(100, round(v_material_measured / v_agreed * 100, 2)) ELSE 0 END;
    END IF;

    IF v_cfg.labour_enabled THEN
      SELECT coalesce(sum(headcount), 0) INTO v_labour_logged
        FROM public.boq_labour_logs WHERE boq_item_id = p_boq_item_id;
      v_labour_pct := CASE WHEN v_cfg.labour_planned_target > 0
        THEN least(100, round(v_labour_logged / v_cfg.labour_planned_target * 100, 2)) ELSE 0 END;
    END IF;

    IF v_cfg.equipment_enabled THEN
      SELECT coalesce(sum(machine_count), 0) INTO v_equipment_logged
        FROM public.boq_equipment_logs WHERE boq_item_id = p_boq_item_id;
      v_equipment_pct := CASE WHEN v_cfg.equipment_planned_target > 0
        THEN least(100, round(v_equipment_logged / v_cfg.equipment_planned_target * 100, 2)) ELSE 0 END;
    END IF;

    v_progress := round(
      (v_material_pct  * coalesce(v_cfg.material_weight, 0) +
       v_labour_pct    * coalesce(v_cfg.labour_weight, 0) +
       v_equipment_pct * coalesce(v_cfg.equipment_weight, 0)) / 100.0
    , 2);
  END IF;

  v_progress := least(100, greatest(0, coalesce(v_progress, 0)));

  v_status := CASE
                WHEN v_progress >= 100 THEN 'completed'
                WHEN v_progress > 0 THEN 'in_progress'
                ELSE 'not_started' END;

  UPDATE public.milestones
     SET progress = v_progress,
         status = v_status,
         completion_date = CASE WHEN v_status = 'completed'
                                 THEN coalesce(completion_date, current_date)
                                ELSE null END
   WHERE boq_item_id = p_boq_item_id;
END;
$function$;
```

### Wire Labour and Equipment logs (and config edits) into the same recalculation

```sql
CREATE OR REPLACE FUNCTION public.trg_boq_labour_log_sync()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_item_id uuid;
BEGIN
  v_item_id := coalesce(NEW.boq_item_id, OLD.boq_item_id);
  PERFORM public.upsert_milestone_progress_for_item(v_item_id);
  RETURN coalesce(NEW, OLD);
END;
$$;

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

CREATE TRIGGER trg_sync_progress_on_config_change
  AFTER UPDATE ON public.boq_item_progress_config
  FOR EACH ROW EXECUTE FUNCTION public.trg_boq_progress_config_sync();
```

---

## 7. RLS policies

Mirrors the existing pattern on `boq_measurement_logs` (staff log their own entries against a project they have access to; owner can override; everyone with project access can read).

```sql
ALTER TABLE public.boq_item_progress_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner manage progress config" ON public.boq_item_progress_config
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_item_progress_config.boq_item_id AND is_project_owner(b.project_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_item_progress_config.boq_item_id AND is_project_owner(b.project_id)));

CREATE POLICY "staff read progress config" ON public.boq_item_progress_config
  FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_item_progress_config.boq_item_id AND (has_staff_project_access(b.project_id) OR is_super_admin())));


ALTER TABLE public.boq_labour_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff log labour" ON public.boq_labour_logs
  FOR INSERT
  WITH CHECK (
    logged_by = auth.uid()
    AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND has_staff_project_access(b.project_id))
  );

CREATE POLICY "staff read labour logs" ON public.boq_labour_logs
  FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND (has_staff_project_access(b.project_id) OR is_super_admin())));

CREATE POLICY "correct own or owner-override labour logs" ON public.boq_labour_logs
  FOR UPDATE
  USING (
    (logged_by = auth.uid() AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND has_staff_project_access(b.project_id)))
    OR EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND is_project_owner(b.project_id))
  );

CREATE POLICY "delete own or owner-override labour logs" ON public.boq_labour_logs
  FOR DELETE
  USING (
    (logged_by = auth.uid() AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND has_staff_project_access(b.project_id)))
    OR EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_labour_logs.boq_item_id AND is_project_owner(b.project_id))
  );


ALTER TABLE public.boq_equipment_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff log equipment" ON public.boq_equipment_logs
  FOR INSERT
  WITH CHECK (
    logged_by = auth.uid()
    AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND has_staff_project_access(b.project_id))
  );

CREATE POLICY "staff read equipment logs" ON public.boq_equipment_logs
  FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND (has_staff_project_access(b.project_id) OR is_super_admin())));

CREATE POLICY "correct own or owner-override equipment logs" ON public.boq_equipment_logs
  FOR UPDATE
  USING (
    (logged_by = auth.uid() AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND has_staff_project_access(b.project_id)))
    OR EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND is_project_owner(b.project_id))
  );

CREATE POLICY "delete own or owner-override equipment logs" ON public.boq_equipment_logs
  FOR DELETE
  USING (
    (logged_by = auth.uid() AND EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND has_staff_project_access(b.project_id)))
    OR EXISTS (SELECT 1 FROM public.boq_items b WHERE b.id = boq_equipment_logs.boq_item_id AND is_project_owner(b.project_id))
  );
```

---

## 8. Suggested migration order

1. `boq_item_progress_config` table + its two triggers (§2)
2. Backfill existing `kind='work'` items (§2)
3. `boq_labour_logs` + guard trigger (§3)
4. `boq_equipment_logs` + guard trigger (§4)
5. `inventory_transactions.boq_item_id` column + index (§5)
6. Replace `process_inventory_movement` (§5)
7. Replace `upsert_milestone_progress_for_item` body (§6)
8. New sync triggers on labour/equipment logs and on config updates (§6)
9. RLS policies (§7)
10. Run `SELECT * FROM public.boq_item_progress_config;` and spot-check a couple of existing work items' `milestones.progress` to confirm the fallback path in §6 matches what they show today, before flipping any item's toggles.

---

## 9. Open items — not covered by this spec

- **RPC permission:** `process_inventory_movement` is owner-only today (§5 note). If site engineers should log material usage directly, that check needs a separate decision.
- **Editing/deleting labour & equipment logs after the fact:** policies above allow it (mirroring measurement logs), but there's no audit trail on any of these three log tables, same gap flagged for `boq_measurement_logs` in the earlier review.
- **UI-side validation** of "weights must sum to 100" and "at least one tracker enabled" — the DB constraints enforce this, but the UI should surface it before submit, not just on error.
- **What happens to an item's progress if the owner disables a tracker that already has logs against it** — those logs stay in the tables (nothing deletes them), but they stop contributing to progress the moment `*_enabled` flips to false, per §6. Worth confirming that's the behavior you want rather than, say, blocking the toggle-off while logs exist.
