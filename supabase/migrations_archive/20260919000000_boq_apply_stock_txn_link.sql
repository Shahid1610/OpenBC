-- =============================================================================
-- 20260919000000_boq_apply_stock_txn_link.sql
-- Module: BOQ <-> Site Inventory linkage
--
-- Links each BOQ capture application to the IMMUTABLE inventory 'issued'
-- transaction it produced. The inventory ledger is append-only (updates and
-- deletes raise an exception), so an undo CANNOT delete the issued row — the
-- supported reversal is a new 'returned' entry. Storing the originating
-- transaction id lets that reversal carry original_transaction_id, making the
-- audit trail explicit instead of a bare "returned" row that reads like a
-- physical material return.
--
-- Apply: paste into the Supabase SQL editor and run.
-- =============================================================================

ALTER TABLE public.boq_capture_applications
  ADD COLUMN IF NOT EXISTS inventory_transaction_id uuid
    REFERENCES public.inventory_transactions(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS boq_capture_applications_inventory_txn_idx
  ON public.boq_capture_applications (inventory_transaction_id);

-- RLS: the existing boq_capture_applications_select / _manage policies already
-- cover this table's rows, incl. the new column. No policy changes required.