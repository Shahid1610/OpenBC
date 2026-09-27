-- Two-price quote model: unit_price = cost paid to vendor, bill_price = per-unit
-- price billed to the client. (bill_price - unit_price) x quantity = builder margin/profit.
-- Replaces the earlier final_price experiment.
ALTER TABLE public.rfq_quote_items DROP COLUMN IF EXISTS final_price;

ALTER TABLE public.rfq_quote_items ADD COLUMN IF NOT EXISTS bill_price numeric(14,2);

COMMENT ON COLUMN public.rfq_quote_items.bill_price IS
  'Per-unit price billed to the client (defaults to unit_price). Difference vs unit_price x quantity = builder profit.';

-- Default bill price to the vendor/cost price where not set
UPDATE public.rfq_quote_items
SET bill_price = unit_price
WHERE bill_price IS NULL;

-- Ensure line_total / total_amount reflect the COST basis (vendor commitment)
UPDATE public.rfq_quote_items qi
SET line_total = ROUND(COALESCE(ri.quantity, 1) * qi.unit_price, 2)
FROM public.rfq_items ri
WHERE qi.rfq_item_id = ri.id
  AND COALESCE(qi.line_total, 0) <> ROUND(COALESCE(ri.quantity, 1) * qi.unit_price, 2);

UPDATE public.rfq_quotes q
SET total_amount = COALESCE(s.total, 0)
FROM (
  SELECT quote_id, SUM(COALESCE(line_total, 0)) AS total
  FROM public.rfq_quote_items
  GROUP BY quote_id
) s
WHERE q.id = s.quote_id;