-- ============================================================================
-- Live-DB numbering capture (source: project vkophlvkokbnsvrrkbuz, 2026-09-22)
--
-- Objects that exist in the live database but were never recorded in a
-- migration, captured verbatim via pg_get_functiondef / pg_get_triggerdef /
-- information_schema. Reproducible & idempotent: safe on live (no-op) and on
-- a fresh environment once the baseline schema exists.
--
-- DEPENDS ON baseline tables (20260825064515_remote_schema.sql — currently
-- 0 bytes; capture pending): projects, material_requests, rfqs, purchase_orders,
-- goods_receipt_notes, petty_cash_expenses, estimates, org_sequences.
-- ============================================================================

-- 1. Per-project petty-cash expense counter -------------------------------

CREATE TABLE IF NOT EXISTS public.project_petty_cash_sequences (
  project_id uuid NOT NULL,
  current_value integer NOT NULL DEFAULT 0,
  CONSTRAINT project_petty_cash_sequences_pkey PRIMARY KEY (project_id),
  CONSTRAINT ppcs_project_id_fkey FOREIGN KEY (project_id)
    REFERENCES public.projects (id) ON DELETE CASCADE
);

ALTER TABLE public.project_petty_cash_sequences ENABLE ROW LEVEL SECURITY;
-- No policies: only the SECURITY DEFINER trigger below touches this table.

-- 2. Sequence & trigger functions -----------------------------------------

CREATE OR REPLACE FUNCTION public.next_sequence_number(p_org_id uuid, p_type text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_val integer;
  v_prefix text;
BEGIN

  -- Sequence இல்லையெனில் automatic-aa create
  IF NOT EXISTS (
    SELECT 1
    FROM public.org_sequences
    WHERE organization_id = p_org_id
      AND sequence_type = p_type
  ) THEN

    INSERT INTO public.org_sequences (
      organization_id,
      sequence_type,
      current_value,
      prefix
    )
    VALUES (
      p_org_id,
      p_type,
      0,
      CASE
        WHEN p_type = 'estimate' THEN 'EST'
        WHEN p_type = 'project' THEN 'PRJ'
        WHEN p_type = 'material_request' THEN 'MR'
        WHEN p_type = 'document' THEN 'DOC'
        WHEN p_type = 'issue' THEN 'ISS'
        WHEN p_type = 'change_order' THEN 'CO'
        ELSE UPPER(LEFT(p_type, 3))
      END
    );

  END IF;

  -- Number increment
  UPDATE public.org_sequences
  SET current_value = current_value + 1
  WHERE organization_id = p_org_id
    AND sequence_type = p_type
  RETURNING current_value, prefix
  INTO v_val, v_prefix;

  RETURN
    v_prefix
    || '-'
    || TO_CHAR(NOW(), 'YYYY')
    || '-'
    || LPAD(v_val::text, 5, '0');

END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_assign_estimate_number()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
begin
  if NEW.estimate_number is null then
    NEW.estimate_number :=
      next_sequence_number(
        NEW.organization_id,
        'estimate'
      );
  end if;

  return NEW;
end;
$function$;

CREATE OR REPLACE FUNCTION public.trg_assign_material_request_number()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE v_org_id uuid;
BEGIN
  IF NEW.request_number IS NULL THEN
    SELECT organization_id INTO v_org_id FROM projects WHERE id = NEW.project_id;
    NEW.request_number := next_sequence_number(v_org_id, 'material_request');
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_assign_rfq_number()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE v_org_id uuid;
BEGIN
  IF NEW.rfq_number IS NULL THEN
    SELECT organization_id INTO v_org_id FROM projects WHERE id = NEW.project_id;
    NEW.rfq_number := next_sequence_number(v_org_id, 'rfq');
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_assign_po_number()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE v_org_id uuid;
BEGIN
  IF NEW.po_number IS NULL THEN
    SELECT organization_id INTO v_org_id FROM projects WHERE id = NEW.project_id;
    NEW.po_number := next_sequence_number(v_org_id, 'purchase_order');
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_assign_grn_number()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE v_org_id uuid;
BEGIN
  IF NEW.grn_number IS NULL THEN
    SELECT p.organization_id INTO v_org_id
    FROM purchase_orders po JOIN projects p ON p.id = po.project_id
    WHERE po.id = NEW.purchase_order_id;
    NEW.grn_number := next_sequence_number(v_org_id, 'grn');
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_assign_petty_cash_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  v_next integer;
BEGIN

  INSERT INTO public.project_petty_cash_sequences (
    project_id,
    current_value
  )
  VALUES (
    NEW.project_id,
    1
  )

  ON CONFLICT (project_id)
  DO UPDATE
  SET current_value =
    public.project_petty_cash_sequences.current_value + 1

  RETURNING current_value INTO v_next;


  NEW.expense_number := v_next;

  RETURN NEW;
END;
$function$;

-- 3. Triggers --------------------------------------------------------------

DROP TRIGGER IF EXISTS trg_set_estimate_number ON public.estimates;
CREATE TRIGGER trg_set_estimate_number
BEFORE INSERT ON public.estimates
FOR EACH ROW EXECUTE FUNCTION trg_assign_estimate_number();

DROP TRIGGER IF EXISTS trg_set_mr_number ON public.material_requests;
CREATE TRIGGER trg_set_mr_number
BEFORE INSERT ON public.material_requests
FOR EACH ROW EXECUTE FUNCTION trg_assign_material_request_number();

DROP TRIGGER IF EXISTS trg_set_rfq_number ON public.rfqs;
CREATE TRIGGER trg_set_rfq_number
BEFORE INSERT ON public.rfqs
FOR EACH ROW EXECUTE FUNCTION trg_assign_rfq_number();

DROP TRIGGER IF EXISTS trg_set_po_number ON public.purchase_orders;
CREATE TRIGGER trg_set_po_number
BEFORE INSERT ON public.purchase_orders
FOR EACH ROW EXECUTE FUNCTION trg_assign_po_number();

DROP TRIGGER IF EXISTS trg_set_grn_number ON public.goods_receipt_notes;
CREATE TRIGGER trg_set_grn_number
BEFORE INSERT ON public.goods_receipt_notes
FOR EACH ROW EXECUTE FUNCTION trg_assign_grn_number();

DROP TRIGGER IF EXISTS trg_set_petty_cash_number ON public.petty_cash_expenses;
CREATE TRIGGER trg_set_petty_cash_number
BEFORE INSERT ON public.petty_cash_expenses
FOR EACH ROW EXECUTE FUNCTION trg_assign_petty_cash_number();
