-- 20261007000000_boq_item_description_nullable.sql
-- The Description field was removed from the Add Work Line Item form (Name +
-- Note now cover it). New items typed with only a name store NULL here;
-- legacy rows keep their description text.

ALTER TABLE public.boq_items
  ALTER COLUMN description DROP NOT NULL;