-- 20260926000000_widen_milestones_weight.sql
-- Module: Phases & Milestones — unblock item edits after the BOQ widen.
--
-- The 20260925000000 widen moved the overflow to the milestone layer: the
-- milestone-sync trigger stores weight = boq_items.agreed_amount, but
-- milestones.weight was still numeric(6,2) (max 9,99,999.99). Editing a work
-- item whose agreed_amount (qty x rate) exceeds that now fails the UPDATE
-- with "numeric field overflow" (SQLSTATE 22003) inside upsert_boq_item_milestone.
--
-- Fix (idempotent — safe to re-run):
--   * milestones.weight   -> numeric(30,2) to exactly mirror agreed_amount.
--   * milestones.progress -> numeric(18,2) so the overtime feature
--     (progress > 100, from 20260924000000) can never overflow it either.
--
-- Apply: paste into the Supabase SQL editor and run.

alter table public.milestones
  alter column weight type numeric(30, 2);

alter table public.milestones
  alter column progress type numeric(18, 2);