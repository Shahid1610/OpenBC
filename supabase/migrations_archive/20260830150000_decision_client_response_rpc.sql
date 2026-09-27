-- ============================================
-- Fix #2 (approved): decision client response hardened via RPC
-- Security audit finding: "client submit own response" INSERT policy on
-- public.decision_responses only checked responded_by_client_id ownership and
-- client project access. A client could:
--   * respond to draft/closed decisions (no status guard),
--   * insert multiple responses to one decision (no duplicate guard),
--   * forge responded_at (client-supplied insert column),
--   * attach a selected_option_id from a DIFFERENT decision
--     (FK only references decision_options(id), not same-parent).
--
-- Change:
--  - Drop the broad INSERT policy.
--  - Add SECURITY DEFINER RPC respond_to_decision(p_decision_id,
--    p_selected_option_id, p_notes) that atomically:
--      * locks the decision row FOR UPDATE,
--      * only proceeds when status IN ('sent_to_client','responded')
--        (mirrors the portal read gate; rejects draft/closed),
--      * derives responded_by_client_id server-side from active client_sessions
--        scoped to the decision's project (mirrors client_has_project_access),
--      * rejects a second response by the same client for the same decision,
--      * verifies selected_option_id (if given) belongs to this decision,
--      * inserts with responded_at = now() (server time, cannot be forged).
--  - Execute granted to authenticated ONLY (anonymous-auth portal clients carry
--    role 'authenticated'; anon has no legitimate caller for this).
-- ============================================

drop policy if exists "client submit own response" on public.decision_responses;

create or replace function public.respond_to_decision(
  p_decision_id uuid,
  p_selected_option_id uuid default null,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project_id uuid;
  v_status public.decision_status;
  v_client_id uuid;
  v_existing  uuid;
begin
  select project_id, status into v_project_id, v_status
  from public.decisions
  where id = p_decision_id
  for update;

  if v_project_id is null then
    raise exception 'decision not found';
  end if;

  if v_status not in ('sent_to_client'::public.decision_status,
                      'responded'::public.decision_status) then
    raise exception 'decision is not available for a response';
  end if;

  select client_id into v_client_id
  from public.client_sessions
  where user_id = auth.uid()
    and project_id = v_project_id
    and expires_at > now()
    and revoked_at is null
  limit 1;

  if v_client_id is null then
    raise exception 'access denied';
  end if;

  if p_selected_option_id is not null then
    if not exists (
      select 1 from public.decision_options o
      where o.id = p_selected_option_id and o.decision_id = p_decision_id
    ) then
      raise exception 'invalid option for decision';
    end if;
  end if;

  select id into v_existing
  from public.decision_responses
  where decision_id = p_decision_id and responded_by_client_id = v_client_id
  limit 1;

  if v_existing is not null then
    raise exception 'already responded to this decision';
  end if;

  insert into public.decision_responses
    (decision_id, selected_option_id, responded_by_client_id, response_notes, responded_at)
  values
    (p_decision_id, p_selected_option_id, v_client_id, p_notes, now());
end;
$$;

revoke all on function public.respond_to_decision(uuid, uuid, text) from public;
grant execute on function public.respond_to_decision(uuid, uuid, text) to authenticated;