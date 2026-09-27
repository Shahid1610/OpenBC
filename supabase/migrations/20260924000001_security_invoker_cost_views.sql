-- Phase 2 (P1) fix: restore security_invoker + tight ACLs on the two financial views.
--
-- Verified live on 2026-09-24 via pg_class.reloptions that boq_item_cost_summary
-- and cost_control_summary had reloptions = null (NOT security_invoker), while
-- boq_item_current_progress already had ["security_invoker=on"]. Both cost views
-- also carried ALL-privilege ACLs for the built-in roles (anon/authenticated/
-- service_role/public legacy default), contradicting the earlier B1 'green' claim.
--
-- With security_invoker = on, the views re-check RLS on the underlying tables
-- (boq_items, cost_spend_entries) as the CALLER, so clients/anon see zero rows
-- unless the underlying policies allow them.
--
-- NOTE: reloptions must be verified via pg_class.reloptions, NOT pg_get_viewdef.

ALTER VIEW public.boq_item_cost_summary SET (security_invoker = on);
ALTER VIEW public.cost_control_summary    SET (security_invoker = on);

REVOKE ALL PRIVILEGES ON public.boq_item_cost_summary FROM PUBLIC;
REVOKE ALL PRIVILEGES ON public.boq_item_cost_summary FROM anon;
REVOKE ALL PRIVILEGES ON public.boq_item_cost_summary FROM authenticated;
REVOKE ALL PRIVILEGES ON public.cost_control_summary FROM PUBLIC;
REVOKE ALL PRIVILEGES ON public.cost_control_summary FROM anon;
REVOKE ALL PRIVILEGES ON public.cost_control_summary FROM authenticated;

GRANT SELECT ON public.boq_item_cost_summary TO authenticated, service_role;
GRANT SELECT ON public.cost_control_summary TO authenticated, service_role;