-- Remove the Damaged Quantity feature from GRNs.
-- Builder records only the quantity that actually arrived in good condition;
-- shortfalls are handled outside the app and received later via another GRN.

-- The damaged/quantity check constraint would block column restructuring/drops;
-- remove it before folding damaged quantities into the received count.
ALTER TABLE public.grn_items DROP CONSTRAINT IF EXISTS grn_items_damaged_check;

-- Collapse existing rows: received_quantity becomes the good count
-- (received - damaged), matching what good_quantity used to store.
UPDATE public.grn_items
SET received_quantity = GREATEST(received_quantity - damaged_quantity, 0)
WHERE damaged_quantity > 0;

-- Merge the split into a single good_quantity column.
ALTER TABLE public.grn_items DROP COLUMN IF EXISTS good_quantity;
ALTER TABLE public.grn_items DROP COLUMN IF EXISTS damaged_quantity;
ALTER TABLE public.grn_items RENAME COLUMN received_quantity TO good_quantity;

ALTER TABLE public.grn_items ALTER COLUMN good_quantity SET DEFAULT 0;

COMMENT ON COLUMN public.grn_items.good_quantity IS
  'Quantity received in good condition. Shortfalls are returned/received later via a separate GRN.';