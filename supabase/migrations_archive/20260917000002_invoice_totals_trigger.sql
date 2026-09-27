-- vendor_invoices.outstanding_amount is a generated STORED column (amount - paid_amount),
-- so it updates automatically. This migration keeps the payment status in sync.

-- Remove any broken earlier attempt that assigned to the generated column.
DROP TRIGGER IF EXISTS trg_maintain_invoice_totals ON public.vendor_invoices;
DROP FUNCTION IF EXISTS public.maintain_invoice_totals();

CREATE OR REPLACE FUNCTION public.maintain_invoice_status()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF COALESCE(NEW.amount, 0) - COALESCE(NEW.paid_amount, 0) <= 0 THEN
    NEW.status := 'paid';
  ELSIF COALESCE(NEW.paid_amount, 0) > 0 THEN
    NEW.status := 'partially_paid';
  ELSE
    NEW.status := 'unpaid';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_maintain_invoice_status ON public.vendor_invoices;

CREATE TRIGGER trg_maintain_invoice_status
BEFORE INSERT OR UPDATE OF amount, paid_amount ON public.vendor_invoices
FOR EACH ROW
EXECUTE FUNCTION public.maintain_invoice_status();

-- Backfill status from current amounts
UPDATE public.vendor_invoices
SET status = CASE
      WHEN amount - paid_amount <= 0 THEN 'paid'
      WHEN paid_amount > 0 THEN 'partially_paid'
      ELSE 'unpaid'
    END::invoice_status;