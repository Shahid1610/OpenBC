-- =============================================================================
-- 20261003000000_estimate_builder_cost.sql
-- Module: Estimation — "Builder Cost" single-line (one mutually exclusive model)
--
-- Replaces the two-row "Other Amounts" section (fixed amount + % of contract
-- value) with a SINGLE Builder Cost line that uses exactly ONE pricing model:
--
--   1. model 'sq_ft_line'      — amount = area_sqft × rate_per_sqft
--   2. model 'fixed_amount'    — amount = amount_value
--   3. model 'percent_contract'— amount = round(percent_value / 100 × base, 2)
--
-- Rules (owner-approved):
--   * At most ONE builder cost row per estimate (UNIQUE estimate_id), so only
--     one model can be active at a time.
--   * The % of contract basis = SUM(categories) + SUM(sq-ft). It deliberately
--     EXCLUDES the builder cost line itself (and legacy other lines), so a %
--     builder cost can never reference its own amount (no circular math).
--   * estimates.total_amount = categories + sq-ft + legacy other lines +
--     builder cost amount.
--   * The line flows into the PDF and into BOQ conversion (one boq_sections
--     row). Description always renders as "Builder Cost".
--   * Existing legacy other-entries rows are migrated to builder-cost rows
--     (fixed line preferred; else the % line), keeping one row per estimate.
--
-- DEPENDS ON 20260917000000, 20260918030000 and 20261001000000. Apply in
-- order; idempotent / safe to re-run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. estimate_builder_costs — the single Builder Cost line
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.estimate_builder_costs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estimate_id   uuid NOT NULL REFERENCES public.estimates(id) ON DELETE CASCADE,
  model         text NOT NULL CHECK (model IN ('sq_ft_line', 'fixed_amount', 'percent_contract')),
  description   text NOT NULL DEFAULT 'Builder Cost',
  area_sqft     numeric(12,2) CHECK (area_sqft IS NULL OR area_sqft > 0),
  rate_per_sqft numeric(14,2) CHECK (rate_per_sqft IS NULL OR rate_per_sqft >= 0),
  amount_value  numeric(16,2) CHECK (amount_value IS NULL OR amount_value >= 0),
  percent_value numeric(9,4)  CHECK (percent_value IS NULL OR percent_value >= 0),
  amount        numeric(16,2) NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_ebc_model_fields CHECK (
    (model = 'sq_ft_line' AND area_sqft IS NOT NULL AND rate_per_sqft IS NOT NULL
       AND amount_value IS NULL AND percent_value IS NULL)
    OR
    (model = 'fixed_amount' AND amount_value IS NOT NULL
       AND area_sqft IS NULL AND rate_per_sqft IS NULL AND percent_value IS NULL)
    OR
    (model = 'percent_contract' AND percent_value IS NOT NULL
       AND area_sqft IS NULL AND rate_per_sqft IS NULL AND amount_value IS NULL)
  )
);

-- One Builder Cost per estimate -> only one model can ever be active.
CREATE UNIQUE INDEX IF NOT EXISTS estimate_builder_costs_one_per_estimate
  ON public.estimate_builder_costs (estimate_id);

CREATE INDEX IF NOT EXISTS estimate_builder_costs_estimate_id_idx
  ON public.estimate_builder_costs (estimate_id);

-- -----------------------------------------------------------------------------
-- 2. RLS (mirrors estimate_sqft_entries): org members read, org owner writes
-- -----------------------------------------------------------------------------

ALTER TABLE public.estimate_builder_costs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "estimate_builder_costs_select_own_org"
  ON public.estimate_builder_costs;
CREATE POLICY "estimate_builder_costs_select_own_org"
  ON public.estimate_builder_costs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.estimates e
      JOIN public.organization_members om ON om.organization_id = e.organization_id
      WHERE e.id = estimate_builder_costs.estimate_id
        AND om.user_id = auth.uid()
        AND om.status = 'active'
    )
  );

DROP POLICY IF EXISTS "estimate_builder_costs_manage_owner"
  ON public.estimate_builder_costs;
CREATE POLICY "estimate_builder_costs_manage_owner"
  ON public.estimate_builder_costs
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.estimates e
      JOIN public.organization_members om ON om.organization_id = e.organization_id
      WHERE e.id = estimate_builder_costs.estimate_id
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

DROP TRIGGER IF EXISTS trg_estimate_builder_costs_updated_at
  ON public.estimate_builder_costs;
CREATE TRIGGER trg_estimate_builder_costs_updated_at
  BEFORE UPDATE ON public.estimate_builder_costs
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Lock — no changes once the estimate is confirmed or converted
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.trg_enforce_estimate_lock_builder()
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

DROP TRIGGER IF EXISTS trg_enforce_estimate_lock_builder
  ON public.estimate_builder_costs;
CREATE TRIGGER trg_enforce_estimate_lock_builder
  BEFORE INSERT OR UPDATE OR DELETE ON public.estimate_builder_costs
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_enforce_estimate_lock_builder();

-- -----------------------------------------------------------------------------
-- 5. Migrate existing "Other Amounts" rows into Builder Cost (one per estimate)
--    Fixed-amount line wins; otherwise the % line. Only rows with a value > 0.
-- -----------------------------------------------------------------------------

INSERT INTO public.estimate_builder_costs (
  estimate_id, model, description,
  area_sqft, rate_per_sqft, amount_value, percent_value, amount
)
SELECT DISTINCT ON (eo.estimate_id)
  eo.estimate_id,
  eo.line_type::text,
  'Builder Cost',
  NULL,
  NULL,
  CASE WHEN eo.line_type = 'fixed_amount' THEN eo.amount_value ELSE NULL END,
  CASE WHEN eo.line_type = 'percent_contract' THEN eo.percent_value ELSE NULL END,
  eo.amount
FROM public.estimate_other_entries eo
WHERE NOT EXISTS (
  SELECT 1 FROM public.estimate_builder_costs bc WHERE bc.estimate_id = eo.estimate_id
)
  AND CASE
        WHEN eo.line_type = 'fixed_amount' THEN COALESCE(eo.amount_value, 0) > 0
        WHEN eo.line_type = 'percent_contract' THEN COALESCE(eo.percent_value, 0) > 0
        ELSE FALSE
      END
ORDER BY eo.estimate_id,
         CASE eo.line_type WHEN 'fixed_amount' THEN 1 ELSE 2 END;

-- -----------------------------------------------------------------------------
-- 6. sync_estimate_total — recompute the builder cost amount (and any legacy
--    % lines) + the estimate total.
--
--    Contract basis = categories + sq-ft ONLY. It excludes the builder cost
--    and all legacy other lines, so a % builder cost is never computed on
--    itself. Totals = categories + sq-ft + legacy other amounts + builder.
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

  -- Contract value basis = categories + sq-ft (never a %-line itself).
  SELECT
    (SELECT COALESCE(SUM(ec.lump_sum), 0) FROM public.estimate_categories ec WHERE ec.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(se.amount), 0) FROM public.estimate_sqft_entries se WHERE se.estimate_id = v_estimate_id)
  INTO v_base;

  -- Legacy Other Amounts % lines (kept for any ambitious leftover rows).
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

  -- Builder Cost line (the single active model).
  FOR v_rec IN
    SELECT id, model, area_sqft, rate_per_sqft, amount_value, percent_value
      FROM public.estimate_builder_costs
     WHERE estimate_id = v_estimate_id
  LOOP
    IF v_rec.model = 'sq_ft_line' THEN
      v_new_amount := round(v_rec.area_sqft * v_rec.rate_per_sqft, 2);
    ELSIF v_rec.model = 'fixed_amount' THEN
      v_new_amount := v_rec.amount_value;
    ELSE
      v_new_amount := round(v_rec.percent_value / 100.0 * v_base, 2);
    END IF;

    UPDATE public.estimate_builder_costs
       SET amount = v_new_amount
     WHERE id = v_rec.id AND amount IS DISTINCT FROM v_new_amount;
  END LOOP;

  SELECT
    (SELECT COALESCE(SUM(ec.lump_sum), 0) FROM public.estimate_categories ec WHERE ec.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(se.amount), 0) FROM public.estimate_sqft_entries se WHERE se.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(eo.amount), 0) FROM public.estimate_other_entries eo WHERE eo.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(ebc.amount), 0) FROM public.estimate_builder_costs ebc WHERE ebc.estimate_id = v_estimate_id)
  INTO v_total;

  UPDATE public.estimates SET total_amount = v_total WHERE id = v_estimate_id;

  RETURN COALESCE(NEW, OLD);
END;
$function$;

DROP TRIGGER IF EXISTS trg_sync_estimate_total_from_builder
  ON public.estimate_builder_costs;
CREATE TRIGGER trg_sync_estimate_total_from_builder
  AFTER INSERT OR UPDATE OR DELETE ON public.estimate_builder_costs
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_estimate_total();

-- -----------------------------------------------------------------------------
-- 7. Conversion — the Builder Cost becomes one BOQ section, sequenced after
--    the legacy other lines (recreates trg_link_project_from_estimate).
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

  INSERT INTO public.boq_sections (project_id, category, agreed_amount, sequence)
  SELECT NEW.id,
         CASE ebc.model
           WHEN 'sq_ft_line' THEN ebc.description || ' (per sq ft)'
           WHEN 'percent_contract' THEN ebc.description || ' (' || ebc.percent_value || '% of contract)'
           ELSE ebc.description END,
         ebc.amount,
         (SELECT COUNT(*) FROM public.boq_sections bs WHERE bs.project_id = NEW.id) + 1
  FROM public.estimate_builder_costs ebc
  WHERE ebc.estimate_id = NEW.source_estimate_id;

  RETURN NEW;
END;
$function$;