-- Add discount_amount to purchase_orders so simple/direct purchases can record
-- the negotiated discount vs the subtotal. The payable (invoice) amount is:
--   total_amount = subtotal(qty x unit_price) - discount_amount
-- Existing POs keep discount_amount = 0 (invoice amount = total_amount).
ALTER TABLE public.purchase_orders
  ADD COLUMN IF NOT EXISTS discount_amount numeric NOT NULL DEFAULT 0;

ALTER TABLE public.purchase_orders
  DROP CONSTRAINT IF EXISTS purchase_orders_discount_amount_check;

ALTER TABLE public.purchase_orders
  ADD CONSTRAINT purchase_orders_discount_amount_check
  CHECK (discount_amount >= 0);