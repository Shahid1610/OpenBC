-- Resolve Supabase security advisor: the derived view must NOT run as the
-- view owner (SECURITY DEFINER semantics) but as the querying user, so RLS on
-- boq_measurement_logs is enforced via the caller's own permissions.
--
-- Existing RLS policies on boq_measurement_logs already allow staff/owner
-- reads (has_staff_project_access / is_super_admin), and service_role bypasses
-- RLS, so converting to an invoker view changes nothing functionally.

CREATE OR REPLACE VIEW public.boq_item_current_progress
WITH (security_invoker = on)
AS
SELECT
  boq_item_id,
  sum(quantity_measured) AS measured_quantity,
  max(logged_at) AS last_logged_at
FROM public.boq_measurement_logs
GROUP BY boq_item_id;