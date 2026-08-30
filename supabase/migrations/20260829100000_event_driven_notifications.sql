-- ============================================
-- Event-driven Owner Notifications
-- Run in Supabase Dashboard > SQL Editor (project vkophlvkokbnsvrrkbuz)
--
-- The `notifications` table has read-only RLS (SELECT + mark-read UPDATE only;
-- no INSERT/USER policies), so rows must be written by SECURITY DEFINER
-- functions — same pattern as the audit_logs triggers.
--
-- Each notification is fanned out to EVERY active Owner (role = 'owner',
-- status = 'active') of the row's organization via notify_org_owners().
--
-- Covered (4 of the 6 spec types — genuine discrete events):
--   1. site_update  : status transitions draft -> submitted (or INSERT as submitted)
--   2. issue        : INSERT (created) and status -> resolved (resolved)
--   3. decision     : INSERT on decision_responses (client response)
--   4. change_order : status -> approved/rejected (client response)
--
-- Deferred (2 of 6 — time-based, need pg_cron, not a write event):
--   - task overdue
--   - pending decision reminder (sent decision not yet responded to)
-- The owner dashboard "needs attention" strip already surfaces overdue tasks live.
-- ============================================

-- Shared helper: fan a notification out to all active owners of an org.
create or replace function public.notify_org_owners(
  p_org_id uuid,
  p_project_id uuid,
  p_title text,
  p_body text,
  p_type text,
  p_related_entity_type text default null,
  p_related_entity_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (
    organization_id, project_id, recipient_user_id, recipient_type,
    type, title, body, related_entity_type, related_entity_id
  )
  select
    p_org_id,
    p_project_id,
    om.user_id,
    'owner',
    p_type,
    p_title,
    p_body,
    p_related_entity_type,
    p_related_entity_id
  from public.organization_members om
  where om.organization_id = p_org_id
    and om.role = 'owner'
    and om.status = 'active';
end;
$$;

-- 1) Site update submitted
--   INSERT : fire only when the row is inserted directly as 'submitted'
--   UPDATE : fire only on a genuine transition TO 'submitted'
--   (already-submitted rows touched again — e.g. visibility toggles — do NOT re-fire)
create or replace function public.notify_site_update_submitted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_project_name text;
  v_author_name text;
begin
  if tg_op = 'INSERT' and new.status <> 'submitted' then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and (old.status is not distinct from new.status or new.status <> 'submitted') then
    return new;
  end if;

  select p.organization_id, p.name into v_org_id, v_project_name
  from public.projects p
  where p.id = new.project_id;

  select full_name into v_author_name
  from public.profiles
  where id = new.author_id;
  v_author_name := coalesce(v_author_name, 'A team member');

  perform public.notify_org_owners(
    v_org_id,
    new.project_id,
    'New site update submitted',
    v_author_name || ' submitted a site update for ' || v_project_name,
    'site_update',
    'site_update',
    new.id
  );

  return new;
end;
$$;

create trigger trg_notify_site_update_submitted
after insert or update on public.site_updates
for each row execute function public.notify_site_update_submitted();

-- 2) Issue created / issue resolved
--   INSERT : fire only when created with status 'open'
--   UPDATE : fire only on a genuine transition TO 'resolved'
--   (re-opening a resolved issue does not re-fire the "resolved" notification)
create or replace function public.notify_issue_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_project_name text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'open' then
      return new;
    end if;

    select p.organization_id, p.name into v_org_id, v_project_name
    from public.projects p
    where p.id = new.project_id;

    perform public.notify_org_owners(
      v_org_id,
      new.project_id,
      'Issue created',
      new.title || ' was reported on ' || v_project_name,
      'issue',
      'issue',
      new.id
    );
    return new;
  end if;

  if new.status = 'resolved' and old.status is distinct from new.status then
    select p.organization_id, p.name into v_org_id, v_project_name
    from public.projects p
    where p.id = new.project_id;

    perform public.notify_org_owners(
      v_org_id,
      new.project_id,
      'Issue resolved',
      new.title || ' has been resolved on ' || v_project_name,
      'issue',
      'issue',
      new.id
    );
  end if;

  return new;
end;
$$;

create trigger trg_notify_issue_events
after insert or update on public.issues
for each row execute function public.notify_issue_events();

-- 3) Client responds to a decision (INSERT on decision_responses)
create or replace function public.notify_decision_response()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_project_id uuid;
  v_decision_title text;
  v_client_name text;
begin
  select d.project_id, d.title into v_project_id, v_decision_title
  from public.decisions d
  where d.id = new.decision_id;

  if v_project_id is null then
    return new;
  end if;

  select p.organization_id into v_org_id
  from public.projects p
  where p.id = v_project_id;

  select name into v_client_name
  from public.clients
  where id = new.responded_by_client_id;

  perform public.notify_org_owners(
    v_org_id,
    v_project_id,
    'Decision response received',
    coalesce(v_client_name, 'A client') || ' responded to ' || v_decision_title,
    'decision',
    'decision',
    new.decision_id
  );

  return new;
end;
$$;

create trigger trg_notify_decision_response
after insert on public.decision_responses
for each row execute function public.notify_decision_response();

-- 4) Client responds to a change order (status -> approved | rejected)
--   Fires ONLY on a genuine transition TO approved/rejected. Re-saving a
--   change order already in that state does not re-fire.
create or replace function public.notify_change_order_response()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_client_name text;
begin
  if new.status not in ('approved', 'rejected')
     or old.status is not distinct from new.status then
    return new;
  end if;

  select p.organization_id into v_org_id
  from public.projects p
  where p.id = new.project_id;

  select name into v_client_name
  from public.clients
  where id = new.client_id;

  perform public.notify_org_owners(
    v_org_id,
    new.project_id,
    'Change order ' || new.status,
    coalesce(v_client_name, 'The client') || ' ' || new.status || ' "' || new.title || '" on ' ||
    coalesce((select p.name from public.projects p where p.id = new.project_id), 'the project'),
    'change_order',
    'change_order',
    new.id
  );

  return new;
end;
$$;

create trigger trg_notify_change_order_response
after update on public.change_orders
for each row execute function public.notify_change_order_response();