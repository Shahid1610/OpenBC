-- ============================================
-- Fix #3 (approved): change-order client response hardened via RPC
-- Security audit finding: "client respond to change order" UPDATE policy had
-- status='pending_client' in USING but only client_has_project_access in
-- WITH CHECK, so a client could write arbitrary column values (owner-set
-- status, responses, cost_impact, responded_at, etc.) to any change order in
-- a project they can access.
--
-- Change:
--  - Drop the broad UPDATE policy.
--  - Add SECURITY DEFINER RPC respond_to_change_order(p_change_order_id,
--    p_response, p_notes) that atomically:
--      * locks the row FOR UPDATE,
--      * only proceeds when status='pending_client' AND client_response IS NULL
--        (prevents overwriting/re-answering a decision that already happened),
--      * verifies client_has_project_access (caller-scoped),
--      * updates only status/client_response/response_notes/responded_at.
--  - Execute granted to authenticated ONLY (anonymous-auth portal clients carry
--    role 'authenticated'; anon has no legitimate caller for this).
--
-- Cast note: public.change_order_response and public.change_order_status are
-- different enum types. 'approved'/'rejected' are valid labels in BOTH enums
-- (verified via pg_enum), so the text-roundtrip cast
--   p_response::text::public.change_order_status
-- is correct and preserves the label.
-- ============================================

drop policy if exists "client respond to change order" on public.change_orders;

create or replace function public.respond_to_change_order(
  p_change_order_id uuid,
  p_response public.change_order_response,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project_id uuid;
begin
  select project_id into v_project_id
  from public.change_orders
  where id = p_change_order_id
    and status = 'pending_client'
    and client_response is null
  for update;

  if v_project_id is null then
    raise exception 'change order is not available for a response';
  end if;

  if not public.client_has_project_access(v_project_id) then
    raise exception 'access denied';
  end if;

  update public.change_orders
  set status = p_response::text::public.change_order_status,
      client_response = p_response,
      response_notes = p_notes,
      responded_at = now()
  where id = p_change_order_id;
end;
$$;

revoke all on function public.respond_to_change_order(uuid, public.change_order_response, text) from public;
grant execute on function public.respond_to_change_order(uuid, public.change_order_response, text) to authenticated;