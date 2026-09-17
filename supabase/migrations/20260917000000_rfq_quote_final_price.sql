-- Add final_price to rfq_quote_items.
-- Default = quantity x unit_price, manually overridable when recording a quote.
ALTER TABLE public.rfq_quote_items
  ADD COLUMN IF NOT EXISTS final_price numeric(14,2);

COMMENT ON COLUMN public.rfq_quote_items.final_price IS
  'Effective final price for the line (quantity x unit_price by default; may be manually overridden when recording the quote).';

-- Backfill existing lines from RFQ item quantities and align line_total
UPDATE public.rfq_quote_items qi
SET final_price = ROUND(COALESCE(ri.quantity, 1) * qi.unit_price, 2)
FROM public.rfq_items ri
WHERE qi.rfq_item_id = ri.id
  AND qi.final_price IS NULL;

UPDATE public.rfq_quote_items qi
SET line_total = COALESCE(qi.final_price, qi.line_total)
WHERE COALESCE(qi.line_total, 0) <> COALESCE(qi.final_price, 0);

-- Recompute quote header totals from final prices
UPDATE public.rfq_quotes q
SET total_amount = COALESCE(s.total, 0)
FROM (
  SELECT quote_id, SUM(COALESCE(final_price, 0)) AS total
  FROM public.rfq_quote_items
  GROUP BY quote_id
) s
WHERE q.id = s.quote_id;