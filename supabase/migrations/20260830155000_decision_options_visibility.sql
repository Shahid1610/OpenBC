-- ============================================
-- Fix #1 (approved): decision-options visibility bypass
-- Security audit finding: the client SELECT policy on public.decision_options
-- ("client read options of visible decisions") only checked decision status and
-- client project access, but NOT project_visibility_settings.decisions. The
-- decisions SELECT policy ("client read sent decisions") gates on that same
-- toggle, so a client could enumerate options (labels, descriptions,
-- price_impact, schedule_impact_days, sequence) for decisions the owner hid by
-- disabling the Decisions visibility setting.
--
-- Change:
--  - Drop and recreate the policy so it mirrors the decisions SELECT policy
--    exactly: same status set (sent_to_client/responded/closed) + same
--    client_has_project_access check + the project_visibility_settings
--    decisions=true gate.
-- ============================================

drop policy if exists "client read options of visible decisions" on public.decision_options;

create policy "client read options of visible decisions"
on public.decision_options for select to public
using (
  exists (
    select 1 from public.decisions d
    where d.id = decision_options.decision_id
      and d.status = any (array[
        'sent_to_client'::public.decision_status,
        'responded'::public.decision_status,
        'closed'::public.decision_status
      ])
      and client_has_project_access(d.project_id)
      and exists (
        select 1 from public.project_visibility_settings v
        where v.project_id = d.project_id and v.decisions = true
      )
  )
);