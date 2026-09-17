-- Recompute invoice_status against the PO total instead of the sum of invoice
-- amounts. Cumulative paid vs PO total determines the payment rollup, since an
-- invoice amount represents the goods value and can be split across records.
WITH totals AS (
  SELECT po.id AS po_id,
         COALESCE(po.total_amount, 0) AS po_total,
         COALESCE(SUM(vi.paid_amount), 0) AS paid
  FROM public.purchase_orders po
  LEFT JOIN public.vendor_invoices vi ON vi.purchase_order_id = po.id
  GROUP BY po.id, po.total_amount
)
UPDATE public.purchase_orders po
SET invoice_status = CASE
  WHEN t.po_total <= 0 OR t.paid <= 0 THEN 'unpaid'
  WHEN t.paid >= t.po_total THEN 'paid'
  ELSE 'partially_paid'
END::invoice_status
FROM totals t
WHERE po.id = t.po_id;