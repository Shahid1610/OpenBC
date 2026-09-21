-- =============================================================================
-- 20260918030000_estimate_sqft_entries.sql
--
-- Per-sq-ft pricing lines for estimates. These coexist with the existing
-- lump-sum estimate_categories table:
--
--   1. Table estimate_sqft_entries (area_sqft, rate_per_sqft, generated amount)
--   2. RLS: org members read, org owner manages (mirrors estimate tables)
--   3. updated_at maintenance
--   4. Lock trigger - no writes once the estimate is confirmed/converted
--   5. estimates.total_amount sync = SUM(categories.lump_sum) + SUM(sqft amount)
--      (replaces any legacy total-maintenance trigger so sqft participates)
--   6. Conversion: each sq-ft line becomes a boq_sections row
--      (recreates trg_link_project_from_estimate with the free-text fix so it
--      works whether or not the estimation module migration was applied yet)
--
-- Apply: paste into the Supabase SQL editor and run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Auto-partition style table (amount always equals area * rate)
-- -----------------------------------------------------------------------------

CREATE TABLE public.estimate_sqft_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estimate_id uuid NOT NULL REFERENCES public.estimates(id) ON DELETE CASCADE,
  item_number integer NOT NULL,
  description text NOT NULL,
  area_sqft numeric(12,2) NOT NULL CHECK (area_sqft > 0),
  rate_per_sqft numeric(14,2) NOT NULL CHECK (rate_per_sqft >= 0),
  amount numeric(16,2) GENERATED ALWAYS AS (area_sqft * rate_per_sqft) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX estimate_sqft_entries_estimate_id_item_idx
  ON public.estimate_sqft_entries (estimate_id, item_number);

-- -----------------------------------------------------------------------------
-- 2. Row level security (org members read, org owner writes)
-- -----------------------------------------------------------------------------

ALTER TABLE public.estimate_sqft_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "estimate_sqft_entries_select_own_org"
  ON public.estimate_sqft_entries
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.estimates e
      JOIN public.organization_members om ON om.organization_id = e.organization_id
      WHERE e.id = estimate_sqft_entries.estimate_id
        AND om.user_id = auth.uid()
        AND om.status = 'active'
    )
  );

CREATE POLICY "estimate_sqft_entries_manage_owner"
  ON public.estimate_sqft_entries
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.estimates e
      JOIN public.organization_members om ON om.organization_id = e.organization_id
      WHERE e.id = estimate_sqft_entries.estimate_id
        AND om.user_id = auth.uid()
        AND om.role = 'owner'
        AND om.status = 'active'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.estimates e
      JOIN public.organization_members om ON om.organization_id = e.organization_id
      WHERE e.id = estimate_id
        AND om.user_id = auth.uid()
        AND om.role = 'owner'
        AND om.status = 'active'
    )
  );

-- -----------------------------------------------------------------------------
-- 3. updated_at maintenance
-- -----------------------------------------------------------------------------

CREATE TRIGGER trg_estimate_sqft_entries_updated_at
  BEFORE UPDATE ON public.estimate_sqft_entries
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Lock - no changes once the estimate is confirmed or converted
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.trg_enforce_estimate_lock_sqft()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_status public.estimate_status;
BEGIN
  SELECT status INTO v_status
  FROM public.estimates
  WHERE id = COALESCE(NEW.estimate_id, OLD.estimate_id);

  IF v_status IN ('confirmed', 'converted') THEN
    RAISE EXCEPTION 'This estimate is locked (%).', v_status;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$function$;

CREATE TRIGGER trg_enforce_estimate_lock_sqft
  BEFORE INSERT OR UPDATE OR DELETE ON public.estimate_sqft_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_enforce_estimate_lock_sqft();

-- -----------------------------------------------------------------------------
-- 5. estimates.total_amount = categories + sq-ft amounts
-- -----------------------------------------------------------------------------
--
-- Any legacy trigger whose function references estimate_categories AND
-- estimates.total_amount can only be a total-maintenance trigger (the lock
-- trigger references estimates.status, not total_amount), so it is safe to
-- drop and replace with one unified trigger on both tables.
-- -----------------------------------------------------------------------------

DO $migration$
DECLARE
  v_trigger RECORD;
BEGIN
  FOR v_trigger IN
    SELECT DISTINCT t.tgname, t.tgrelid::regclass::text AS relname
    FROM pg_trigger t
    JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE t.tgrelid IN ('public.estimates'::regclass, 'public.estimate_categories'::regclass)
      AND NOT t.tgisinternal
      AND p.prosrc ILIKE '%estimate_categories%'
      AND p.prosrc ILIKE '%total_amount%'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %s', v_trigger.tgname, v_trigger.relname);
  END LOOP;
END;
$migration$;

CREATE OR REPLACE FUNCTION public.sync_estimate_total()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_estimate_id uuid;
  v_total numeric(18,2);
BEGIN
  v_estimate_id := COALESCE(NEW.estimate_id, OLD.estimate_id);

  IF v_estimate_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT
    (SELECT COALESCE(SUM(ec.lump_sum), 0) FROM public.estimate_categories ec WHERE ec.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(se.amount), 0) FROM public.estimate_sqft_entries se WHERE se.estimate_id = v_estimate_id)
  INTO v_total;

  UPDATE public.estimates SET total_amount = v_total WHERE id = v_estimate_id;

  RETURN COALESCE(NEW, OLD);
END;
$function$;

CREATE TRIGGER trg_sync_estimate_total_from_categories
  AFTER INSERT OR UPDATE OR DELETE ON public.estimate_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_estimate_total();

CREATE TRIGGER trg_sync_estimate_total_from_sqft
  AFTER INSERT OR UPDATE OR DELETE ON public.estimate_sqft_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_estimate_total();

-- -----------------------------------------------------------------------------
-- 6. Conversion - sq-ft lines become BOQ sections
-- -----------------------------------------------------------------------------
--
-- Recreates the conversion trigger so each estimate_sqft_entries row becomes
-- a boq_sections row (category = description, agreed_amount = area * rate),
-- sequenced after the lump-sum category sections. Includes the free-text
-- ordering fix from the estimation module migration.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.trg_link_project_from_estimate()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_client_id uuid;
  v_estimate record;
BEGIN
  IF NEW.source_estimate_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_estimate
  FROM public.estimates
  WHERE id = NEW.source_estimate_id;

  IF v_estimate.status <> 'confirmed' THEN
    RAISE EXCEPTION 'Cannot convert an estimate that is not confirmed (current status: %)', v_estimate.status;
  END IF;

  v_client_id := v_estimate.client_id;

  IF v_client_id IS NULL THEN
    INSERT INTO public.clients (organization_id, name, company, status)
    VALUES (
      NEW.organization_id,
      COALESCE(v_estimate.requested_by, v_estimate.client_name),
      v_estimate.client_name,
      'active'::client_status
    )
    RETURNING id INTO v_client_id;
  END IF;

  INSERT INTO public.project_clients (project_id, client_id)
  VALUES (NEW.id, v_client_id)
  ON CONFLICT DO NOTHING;

  UPDATE public.estimates
  SET status = 'converted'::estimate_status, converted_project_id = NEW.id, client_id = v_client_id
  WHERE id = NEW.source_estimate_id;

  INSERT INTO public.boq_sections (project_id, category, agreed_amount, sequence)
  SELECT NEW.id, ec.category, ec.lump_sum,
         ROW_NUMBER() OVER (ORDER BY ec.item_number, ec.category)
  FROM public.estimate_categories ec
  WHERE ec.estimate_id = NEW.source_estimate_id;

  INSERT INTO public.boq_sections (project_id, category, agreed_amount, sequence)
  SELECT NEW.id, se.description, se.amount,
         (SELECT COUNT(*) FROM public.boq_sections bs WHERE bs.project_id = NEW.id)
           + ROW_NUMBER() OVER (ORDER BY se.item_number, se.description)
  FROM public.estimate_sqft_entries se
  WHERE se.estimate_id = NEW.source_estimate_id;

  RETURN NEW;
END;
$function$;