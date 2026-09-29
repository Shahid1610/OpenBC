-- =============================================================================
-- 20261001000000_estimate_other_entries.sql
-- Module: Estimation — "Other amounts" lines for estimates (owner-approved)
--
-- Adds a SEPARATE section of extra estimate lines (beside Per Sq Ft):
--   1. line_type 'fixed_amount'     — a lump-sum line (amount_value)
--   2. line_type 'percent_contract' — a % of the contract value (percent_value)
--
-- Rules (owner-approved):
--   * Contract value basis = SUM(categories) + SUM(sq-ft) + SUM(fixed lines),
--     i.e. it EXCLUDES all % lines, so % amounts are not circular.
--   * Every % line computes on the SAME base (additive, not compounding):
--     amount = round(percent_value / 100 * base, 2).
--   * Estimates.total_amount = categories + sq-ft + other-entries amounts.
--   * Lines flow into the PDF and into BOQ conversion (one boq_sections row
--     per line, including the % lines' computed amount at conversion time).
--
-- Replaces sync_estimate_total() so a change to ANY contributing line
-- (category, sq-ft, other) recomputes every % line for that estimate.
--
-- DEPENDS ON 20260917000000 (estimates) and 20260918030000
-- (estimate_sqft_entries). Apply in order; idempotent / safe to re-run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. estimate_other_entries — the Fixed / %-of-contract line list
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.estimate_other_entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estimate_id uuid NOT NULL REFERENCES public.estimates(id) ON DELETE CASCADE,
  item_number integer NOT NULL,
  line_type   text NOT NULL CHECK (line_type IN ('fixed_amount', 'percent_contract')),
  description text NOT NULL,
  amount_value numeric(16,2) CHECK (amount_value IS NULL OR amount_value >= 0),
  percent_value numeric(9,4) CHECK (percent_value IS NULL OR percent_value >= 0),
  amount numeric(16,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_eoe_type_fields CHECK (
    (line_type = 'fixed_amount' AND amount_value IS NOT NULL AND percent_value IS NULL)
    OR
    (line_type = 'percent_contract' AND percent_value IS NOT NULL AND amount_value IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS estimate_other_entries_estimate_id_item_idx
  ON public.estimate_other_entries (estimate_id, item_number);

-- -----------------------------------------------------------------------------
-- 2. RLS (mirrors estimate_sqft_entries): org members read, org owner writes
-- -----------------------------------------------------------------------------

ALTER TABLE public.estimate_other_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "estimate_other_entries_select_own_org"
  ON public.estimate_other_entries;
CREATE POLICY "estimate_other_entries_select_own_org"
  ON public.estimate_other_entries
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.estimates e
      JOIN public.organization_members om ON om.organization_id = e.organization_id
      WHERE e.id = estimate_other_entries.estimate_id
        AND om.user_id = auth.uid()
        AND om.status = 'active'
    )
  );

DROP POLICY IF EXISTS "estimate_other_entries_manage_owner"
  ON public.estimate_other_entries;
CREATE POLICY "estimate_other_entries_manage_owner"
  ON public.estimate_other_entries
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.estimates e
      JOIN public.organization_members om ON om.organization_id = e.organization_id
      WHERE e.id = estimate_other_entries.estimate_id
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

DROP TRIGGER IF EXISTS trg_estimate_other_entries_updated_at
  ON public.estimate_other_entries;
CREATE TRIGGER trg_estimate_other_entries_updated_at
  BEFORE UPDATE ON public.estimate_other_entries
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Lock — no changes once the estimate is confirmed or converted
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.trg_enforce_estimate_lock_other()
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

DROP TRIGGER IF EXISTS trg_enforce_estimate_lock_other
  ON public.estimate_other_entries;
CREATE TRIGGER trg_enforce_estimate_lock_other
  BEFORE INSERT OR UPDATE OR DELETE ON public.estimate_other_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_enforce_estimate_lock_other();

-- -----------------------------------------------------------------------------
-- 5. sync_estimate_total — recompute every % line + the estimate total.
--    Any change to a category, sq-ft or other line re-runs this for the whole
--    estimate, so a % line is ALWAYS a % of the then-current contract basis.
--    (No loop: the row UPDATE below skips rows whose amount is unchanged.)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sync_estimate_total()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_estimate_id uuid;
  v_base        numeric(18,2);
  v_total       numeric(18,2);
  v_rec         record;
  v_new_amount  numeric(16,2);
BEGIN
  v_estimate_id := COALESCE(NEW.estimate_id, OLD.estimate_id);

  IF v_estimate_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- Contract value basis = categories + sq-ft + fixed-amount lines
  -- (deliberately EXCLUDES every % line to avoid circular math).
  SELECT
    (SELECT COALESCE(SUM(ec.lump_sum), 0) FROM public.estimate_categories ec WHERE ec.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(se.amount), 0) FROM public.estimate_sqft_entries se WHERE se.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(eo.amount_value), 0) FROM public.estimate_other_entries eo WHERE eo.estimate_id = v_estimate_id AND eo.line_type = 'fixed_amount')
  INTO v_base;

  FOR v_rec IN
    SELECT id, line_type, amount_value, percent_value
      FROM public.estimate_other_entries
     WHERE estimate_id = v_estimate_id
  LOOP
    IF v_rec.line_type = 'fixed_amount' THEN
      v_new_amount := v_rec.amount_value;
    ELSE
      v_new_amount := round(v_rec.percent_value / 100.0 * v_base, 2);
    END IF;

    UPDATE public.estimate_other_entries
       SET amount = v_new_amount
     WHERE id = v_rec.id AND amount IS DISTINCT FROM v_new_amount;
  END LOOP;

  SELECT
    (SELECT COALESCE(SUM(ec.lump_sum), 0) FROM public.estimate_categories ec WHERE ec.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(se.amount), 0) FROM public.estimate_sqft_entries se WHERE se.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(eo.amount), 0) FROM public.estimate_other_entries eo WHERE eo.estimate_id = v_estimate_id)
  INTO v_total;

  UPDATE public.estimates SET total_amount = v_total WHERE id = v_estimate_id;

  RETURN COALESCE(NEW, OLD);
END;
$function$;

DROP TRIGGER IF EXISTS trg_sync_estimate_total_from_other
  ON public.estimate_other_entries;
CREATE TRIGGER trg_sync_estimate_total_from_other
  AFTER INSERT OR UPDATE OR DELETE ON public.estimate_other_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_estimate_total();

-- -----------------------------------------------------------------------------
-- 7. At most one Fixed line and one % line per estimate (UI + DB enforced).
--    Any duplicates left behind are dropped first (keeping the earliest line
--    of each type), then partial unique indexes make a second insert impossible.
-- -----------------------------------------------------------------------------

DELETE FROM public.estimate_other_entries
WHERE id IN (
  SELECT id
  FROM (
    SELECT id,
           ROW_NUMBER() OVER (
             PARTITION BY estimate_id, line_type
             ORDER BY item_number ASC, created_at ASC, id ASC
           ) AS rn
    FROM public.estimate_other_entries
  ) ranked
  WHERE rn > 1
);

CREATE UNIQUE INDEX IF NOT EXISTS estimate_other_entries_one_fixed_per_estimate
  ON public.estimate_other_entries (estimate_id)
  WHERE line_type = 'fixed_amount';

CREATE UNIQUE INDEX IF NOT EXISTS estimate_other_entries_one_percent_per_estimate
  ON public.estimate_other_entries (estimate_id)
  WHERE line_type = 'percent_contract';

-- -----------------------------------------------------------------------------
-- 8. Conversion — other lines become BOQ sections, sequenced after the
--    lump-sum and sq-ft sections (recreates trg_link_project_from_estimate).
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

  INSERT INTO public.boq_sections (project_id, category, agreed_amount, sequence)
  SELECT NEW.id, CASE WHEN eo.line_type = 'percent_contract'
                      THEN eo.description || ' (' || eo.percent_value || '% of contract)'
                      ELSE eo.description END,
         eo.amount,
         (SELECT COUNT(*) FROM public.boq_sections bs WHERE bs.project_id = NEW.id)
           + ROW_NUMBER() OVER (ORDER BY eo.item_number, eo.description)
  FROM public.estimate_other_entries eo
  WHERE eo.estimate_id = NEW.source_estimate_id;

  RETURN NEW;
END;
$function$;