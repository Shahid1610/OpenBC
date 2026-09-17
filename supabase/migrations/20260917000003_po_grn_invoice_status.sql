-- Dual statuses on Purchase Orders:
--   grn_status      - rollup of goods received (not_received / partially_received / received)
--   invoice_status  - rollup of payments vs billed amount (unpaid / partially_paid / paid)
ALTER TABLE public.purchase_orders
  ADD COLUMN IF NOT EXISTS grn_status text NOT NULL DEFAULT 'not_received'
    CHECK (grn_status IN ('not_received', 'partially_received', 'received'));

ALTER TABLE public.purchase_orders
  ADD COLUMN IF NOT EXISTS invoice_status invoice_status NOT NULL DEFAULT 'unpaid';

COMMENT ON COLUMN public.purchase_orders.grn_status IS
  'Goods-received rollup: auto-updated from GRN items, can be overridden manually.';
COMMENT ON COLUMN public.purchase_orders.invoice_status IS
  'Payment rollup: auto-updated from vendor invoice amounts, can be overridden manually.';

-- Backfill grn_status from existing GRN coverage
WITH totals AS (
  SELECT po.id AS po_id,
         COALESCE(SUM(poi.quantity), 0) AS ordered,
         COALESCE(SUM(gi.good_quantity), 0) AS received
  FROM public.purchase_orders po
  LEFT JOIN public.purchase_order_items poi ON poi.purchase_order_id = po.id
  LEFT JOIN public.grn_items gi ON gi.purchase_order_item_id = poi.id
  GROUP BY po.id
)
UPDATE public.purchase_orders po
SET grn_status = CASE
  WHEN t.ordered <= 0 THEN 'not_received'
  WHEN t.received >= t.ordered THEN 'received'
  WHEN t.received > 0 THEN 'partially_received'
  ELSE 'not_received'
END
FROM totals t
WHERE po.id = t.po_id;

-- Backfill invoice_status from existing invoice amounts
WITH totals AS (
  SELECT po.id AS po_id,
         COALESCE(SUM(vi.amount), 0) AS inv_amount,
         COALESCE(SUM(vi.paid_amount), 0) AS paid
  FROM public.purchase_orders po
  LEFT JOIN public.vendor_invoices vi ON vi.purchase_order_id = po.id
  GROUP BY po.id
)
UPDATE public.purchase_orders po
SET invoice_status = CASE
  WHEN t.inv_amount <= 0 OR t.paid <= 0 THEN 'unpaid'
  WHEN t.paid >= t.inv_amount THEN 'paid'
  ELSE 'partially_paid'
END::invoice_status
FROM totals t
WHERE po.id = t.po_id;