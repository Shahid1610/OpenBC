-- Fix two more admin RPC runtime bugs found during E2E testing:
--   1. admin_set_org_status updated organizations.status (org_status enum) with
--      a text value -> "column status is of type org_status but expression is
--      of type text".  Cast the argument.
--   2. admin_trigger_backup inserted into backup_records without started_at /
--      created_at, both NOT NULL with no defaults -> null value violations.
--      Add sensible defaults and write the timestamps explicitly.

ALTER TABLE public.backup_records
  ALTER COLUMN started_at SET DEFAULT now(),
  ALTER COLUMN created_at SET DEFAULT now(),
  ALTER COLUMN size_bytes SET DEFAULT 0;

CREATE OR REPLACE FUNCTION public.admin_set_org_status(
  p_org_id uuid,
  p_status text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can change organization status';
  end if;

  if p_status not in ('active', 'suspended') then
    raise exception 'Invalid organization status';
  end if;

  if not exists (select 1 from public.organizations where id = p_org_id) then
    raise exception 'Organization not found';
  end if;

  update public.organizations
  set status = p_status::org_status, updated_at = now()
  where id = p_org_id;

  insert into public.audit_logs (
    organization_id, actor_type, actor_user_id, entity_type, entity_id, action, after_data
  )
  values (
    p_org_id, 'user', auth.uid(), 'organization', p_org_id, 'org_status_changed',
    jsonb_build_object('status', p_status)
  );
end;
$$;

CREATE OR REPLACE FUNCTION public.admin_trigger_backup(
  p_org_id uuid DEFAULT NULL,
  p_scope text DEFAULT 'org',
  p_note text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can trigger backups';
  end if;

  if p_scope not in ('org', 'global') then
    raise exception 'Invalid backup scope';
  end if;

  if p_scope = 'org' and p_org_id is null then
    raise exception 'Organization is required for an org backup';
  end if;

  insert into public.backup_records (
    organization_id, scope, status, created_by, note, started_at, created_at
  )
  values (p_org_id, p_scope, 'started', auth.uid(), p_note, now(), now());

  insert into public.audit_logs (
    organization_id, actor_type, actor_user_id, entity_type, entity_id, action, after_data
  )
  values (
    p_org_id, 'user', auth.uid(), 'backup', null, 'backup_triggered',
    jsonb_build_object('scope', p_scope, 'note', p_note)
  );
end;
$$;