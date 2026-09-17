-- Simple Purchase records the vendor's negotiated discount at quotation time.
-- Quote total (the eventual PO payable) = subtotal - discount.
ALTER TABLE public.rfq_quotes
  ADD COLUMN IF NOT EXISTS discount_amount numeric NOT NULL DEFAULT 0;

ALTER TABLE public.rfq_quotes
  DROP CONSTRAINT IF EXISTS rfq_quotes_discount_amount_check;

ALTER TABLE public.rfq_quotes
  ADD CONSTRAINT rfq_quotes_discount_amount_check
  CHECK (discount_amount >= 0);