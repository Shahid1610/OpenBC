-- ============================================================================
-- Migration: 20260918000000_boq_module.sql
-- Module: BOQ & Measurement — scoped backend changes
--
-- Two changes, exactly as scoped in the BOQ build prompt (§1/§5/§6b):
--   1. Remove the 'consumable' value from public.boq_item_kind and rebuild the
--      item_type/kind pairing CHECK constraint so that:
--        item_type = 'work'     -> kind in ('work','labour','equipment_hire')
--        item_type = 'material' -> kind = 'material'
--      (Before dropping the enum value, any live rows using 'consumable' are
--      migrated to 'material'.)
--   2. Add a BEFORE INSERT trigger on boq_measurement_logs that blocks
--      over-consumption on material-type items (used-to-date + new delta must
--      never exceed agreed_quantity). Work items are intentionally NOT covered
--      — measuring past agreed_quantity is how a section goes over budget.
--
-- Idempotent: safe to re-run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Section 1: Drop the legacy type/kind pairing CHECK on boq_items, if present.
-- This must happen BEFORE the enum rebuild below, because the old constraint
-- can reference 'consumable's cast literal which would fail once the enum no
-- longer contains it. Only CHECK constraints whose definition mentions `kind`
-- are dropped — the agreed_quantity/rate checks are left untouched.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_constraint text;
BEGIN
  FOR v_constraint IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace ns ON ns.oid = rel.relnamespace
    WHERE ns.nspname = 'public'
      AND rel.relname = 'boq_items'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%kind%'
  LOOP
    EXECUTE format('ALTER TABLE public.boq_items DROP CONSTRAINT %I', v_constraint);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- Section 2: Migrate any live rows still using the old 'consumable' kind.
-- Postgres will not let an enum value be dropped while it is referenced.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'boq_item_kind'
      AND t.typnamespace = 'public'::regnamespace
      AND e.enumlabel = 'consumable'
  ) THEN
    UPDATE public.boq_items
    SET kind = 'material'::public.boq_item_kind
    WHERE kind = 'consumable'::public.boq_item_kind;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 3: Rebuild the enum without 'consumable'.
-- Guarded so it only runs when (a) the value still exists and (b) the enum is
-- still only referenced by boq_items.kind — the only known user today.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'boq_item_kind'
      AND t.typnamespace = 'public'::regnamespace
      AND e.enumlabel = 'consumable'
  ) AND (
    SELECT count(*)
    FROM pg_attribute a
    WHERE a.atttypid = 'public.boq_item_kind'::regtype
  ) = 1 AND EXISTS (
    SELECT 1
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    WHERE a.atttypid = 'public.boq_item_kind'::regtype
      AND c.relname = 'boq_items'
  ) THEN
    ALTER TYPE public.boq_item_kind RENAME TO boq_item_kind_legacy;
    CREATE TYPE public.boq_item_kind AS ENUM
      ('work', 'labour', 'equipment_hire', 'material');
    ALTER TABLE public.boq_items
      ALTER COLUMN kind TYPE public.boq_item_kind
      USING kind::text::public.boq_item_kind;
    DROP TYPE public.boq_item_kind_legacy;
  END IF;
END $$;

GRANT USAGE ON TYPE public.boq_item_kind TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Section 4: Re-create the item_type/kind pairing CHECK constraint (canonical
-- name, idempotent). The material branch no longer allows a second kind value.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'boq_items_item_type_kind_check'
      AND conrelid = 'public.boq_items'::regclass
  ) THEN
    ALTER TABLE public.boq_items ADD CONSTRAINT boq_items_item_type_kind_check CHECK (
      (item_type = 'work'::public.boq_item_type
        AND kind = ANY (ARRAY[
          'work'::public.boq_item_kind,
          'labour'::public.boq_item_kind,
          'equipment_hire'::public.boq_item_kind
        ]))
      OR
      (item_type = 'material'::public.boq_item_type
        AND kind = 'material'::public.boq_item_kind)
    );
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- Section 5: Over-consumption guard on boq_measurement_logs.
-- Material items may never be logged past agreed_quantity. Work items are
-- intentionally exempt. search_path is pinned to avoid the plpgsql
-- search-path hijack pitfall.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_prevent_material_overuse() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item_type public.boq_item_type;
  v_agreed numeric(12,2);
  v_used_so_far numeric(12,2);
BEGIN
  SELECT item_type, agreed_quantity
  INTO v_item_type, v_agreed
  FROM public.boq_items
  WHERE id = NEW.boq_item_id;

  IF v_item_type IS DISTINCT FROM 'material'::public.boq_item_type THEN
    RETURN NEW;   -- work items: no cap enforced here
  END IF;

  SELECT coalesce(sum(quantity_measured), 0)
  INTO v_used_so_far
  FROM public.boq_measurement_logs
  WHERE boq_item_id = NEW.boq_item_id;

  IF v_used_so_far + NEW.quantity_measured > v_agreed THEN
    RAISE EXCEPTION 'Cannot log % — only % remaining against an agreed quantity of %',
      NEW.quantity_measured, (v_agreed - v_used_so_far), v_agreed;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_boq_measurement_logs_overuse ON public.boq_measurement_logs;
CREATE TRIGGER trg_boq_measurement_logs_overuse
BEFORE INSERT ON public.boq_measurement_logs
FOR EACH ROW EXECUTE FUNCTION public.trg_prevent_material_overuse();