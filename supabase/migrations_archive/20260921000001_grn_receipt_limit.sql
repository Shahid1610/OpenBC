CREATE OR REPLACE FUNCTION public.enforce_grn_receipt_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ordered numeric;
  already numeric;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.purchase_order_item_id::text));

  SELECT quantity INTO ordered
  FROM public.purchase_order_items
  WHERE id = NEW.purchase_order_item_id;

  SELECT COALESCE(SUM(good_quantity), 0) INTO already
  FROM public.grn_items
  WHERE purchase_order_item_id = NEW.purchase_order_item_id;

  IF ordered IS NOT NULL AND already + NEW.good_quantity > ordered THEN
    RAISE EXCEPTION 'Received quantity exceeds ordered quantity for this purchase order item';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_grn_items_receipt_limit ON public.grn_items;
CREATE TRIGGER trg_grn_items_receipt_limit
BEFORE INSERT ON public.grn_items
FOR EACH ROW EXECUTE FUNCTION public.enforce_grn_receipt_limit();
