-- =============================================================================
-- 20261004000000_drop_estimate_sqft.sql
-- Module: Estimation — remove the "Per Sq Ft" section
--
-- Removes the client-facing multi-line per-sq-ft pricing. Before dropping the
-- table, every estimate's sq-ft amounts are MERGED into its single Builder
-- Cost line as a fixed amount (owner-approved):
--
--   * No builder cost yet          -> insert Builder Cost (fixed_amount =
--     SUM(sq-ft amounts)).
--   * Builder cost is fixed_amount -> amount_value += SUM(sq-ft amounts).
--   * Builder cost is sq_ft_line or percent_contract -> convert it to
--     fixed_amount = SUM(sq-ft amounts) (the single-line model can't carry
--     both; the sq-ft scope money becomes the negotiated fixed fee).
--
-- Consequences:
--   * Contract basis for % lines becomes categories ONLY (sq-ft is gone):
--     base = SUM(estimate_categories.lump_sum).
--   * estimates.total_amount = categories + legacy other lines + builder cost.
--   * Conversion no longer creates BOQ sections from sq-ft lines.
--   * estimate_sqft_entries is dropped (with its rows, indexes, triggers,
--     policies). The Builder Cost "Sq Ft Line" model remains available.
--
-- DEPENDS ON 20260917000000, 20260918030000, 20261001000000 and
-- 20261003000000. Apply in order; idempotent / safe to re-run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Merge existing sq-ft totals into the Builder Cost line (fixed amount)
-- -----------------------------------------------------------------------------

DO $migration$
DECLARE
  v_rec       record;
  v_sqft_sum  numeric(18,2);
  v_existing  record;
BEGIN
  IF to_regclass('public.estimate_sqft_entries') IS NULL THEN
    RETURN;
  END IF;

  FOR v_rec IN
    SELECT estimate_id, COALESCE(SUM(amount), 0) AS sqft_sum
      FROM public.estimate_sqft_entries
     GROUP BY estimate_id
    HAVING COALESCE(SUM(amount), 0) > 0
  LOOP
    v_sqft_sum := v_rec.sqft_sum;

    SELECT * INTO v_existing
      FROM public.estimate_builder_costs
     WHERE estimate_id = v_rec.estimate_id;

    IF v_existing.id IS NULL THEN
      INSERT INTO public.estimate_builder_costs (
        estimate_id, model, description, amount_value
      ) VALUES (
        v_rec.estimate_id, 'fixed_amount', 'Builder Cost', v_sqft_sum
      );
    ELSIF v_existing.model = 'fixed_amount' THEN
      UPDATE public.estimate_builder_costs
         SET amount_value = v_existing.amount_value + v_sqft_sum
       WHERE id = v_existing.id;
    ELSE
      UPDATE public.estimate_builder_costs
         SET model = 'fixed_amount',
             description = 'Builder Cost',
             amount_value = v_sqft_sum,
             area_sqft = NULL,
             rate_per_sqft = NULL,
             percent_value = NULL
       WHERE id = v_existing.id;
    END IF;
  END LOOP;
END;
$migration$;

-- -----------------------------------------------------------------------------
-- 2. sync_estimate_total — contract basis is categories ONLY now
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

  -- Contract value basis = categories ONLY (sq-ft removed, and never a %-line).
  SELECT COALESCE(SUM(ec.lump_sum), 0)
    INTO v_base
    FROM public.estimate_categories ec
   WHERE ec.estimate_id = v_estimate_id;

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
    + (SELECT COALESCE(SUM(eo.amount), 0) FROM public.estimate_other_entries eo WHERE eo.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(ebc.amount), 0) FROM public.estimate_builder_costs ebc WHERE ebc.estimate_id = v_estimate_id)
  INTO v_total;

  UPDATE public.estimates SET total_amount = v_total WHERE id = v_estimate_id;

  RETURN COALESCE(NEW, OLD);
END;
$function$;

-- -----------------------------------------------------------------------------
-- 3. Drop the Per Sq Ft table (rows, indexes, triggers, policies go with it)
-- -----------------------------------------------------------------------------

DROP TABLE IF EXISTS public.estimate_sqft_entries;

-- -----------------------------------------------------------------------------
-- 4. Conversion — no more sq-ft BOQ sections (recreates
--    trg_link_project_from_estimate without the sq-ft insert).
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