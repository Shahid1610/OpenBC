-- =============================================================================
-- 20261009000000_allow_no_trackers.sql
-- Module: BOQ — work-item progress trackers
--
-- The "Add Work Line Item" form must allow creating a work item with NO
-- progress tracker enabled. The old CHECK required at least one of
-- material/labour/equipment to be on (and the server-side client validator
-- mirrored it). This migration drops the DB-side constraint so an all-off
-- config row is legal; the client guard was removed in the same change.
--
-- Labour/equipment per-tracker constraints (cap / plan) are untouched.
-- =============================================================================

ALTER TABLE public.boq_item_progress_config
  DROP CONSTRAINT IF EXISTS chk_bipc_at_least_one_enabled;