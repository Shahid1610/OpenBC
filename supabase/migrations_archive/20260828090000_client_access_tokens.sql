-- ============================================
-- Owner Client Access: generate + revoke magic-link tokens
-- Run in Supabase Dashboard > SQL Editor (project vkophlvkokbnsvrrkbuz)
--
-- SECURITY DEFINER, owner-gated. No USING(true), no service-role, no RLS bypass.
-- Both mirror the ownership/role structure of create_project / toggle_project_visibility.
-- ============================================

-- ------------------------------------------------------------
-- generate_client_access_token
--   Returns the PLAINTEXT token exactly once. Never log or store it.
--   Hashes with SHA-256 hex (must match redeem_client_token's lookup hash).
--   Any existing 'valid' token for the same project_client is superseded (revoked).
-- ------------------------------------------------------------
create or replace function public.generate_client_access_token(
  p_project_client_id uuid,
  p_expiry_days int default 30
)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_project_id uuid;
  v_org_id uuid;
  v_is_owner boolean;
  v_plaintext_token text;
  v_token_hash text;
  v_expires timestamptz;
  v_token_id uuid;
  r_superseded record;
begin
  -- Resolve project + org from the record (never trust caller-supplied scope)
  select pc.project_id, p.organization_id
    into v_project_id, v_org_id
  from project_clients pc
  join projects p on p.id = pc.project_id
  where pc.id = p_project_client_id;

  if v_project_id is null then
    raise exception 'Project client not found';
  end if;

  -- Owner + org membership check (same structure as create_project / toggle_project_visibility)
  select exists (
    select 1
    from organization_members om
    where om.user_id = auth.uid()
      and om.organization_id = v_org_id
      and om.role = 'owner'
      and om.status = 'active'
  ) into v_is_owner;

  if not coalesce(v_is_owner, false) then
    raise exception 'Not authorized';
  end if;

  -- A client should only ever have one active link at a time: supersede old ones.
  -- Log each superseded token so regenerating an existing access is audited too.
  for r_superseded in
    select t.id
    from client_access_tokens t
    where t.project_client_id = p_project_client_id
      and t.status = 'valid'
  loop
    update client_access_tokens
       set status = 'revoked'
     where id = r_superseded.id;

    insert into audit_logs
      (organization_id, project_id, entity_type, entity_id, action,
       actor_type, actor_user_id, metadata)
    values
      (v_org_id, v_project_id, 'client_access_tokens', r_superseded.id, 'token_superseded',
       'user', auth.uid(), '{}'::jsonb);
  end loop;

  -- Cryptographically random token + SHA-256 hex hash (pgcrypto enabled from mock-data script).
  v_plaintext_token := encode(gen_random_bytes(32), 'hex');
  v_token_hash      := encode(digest(v_plaintext_token, 'sha256'), 'hex');
  v_expires         := now() + (p_expiry_days || ' days')::interval;

  insert into client_access_tokens
    (project_client_id, token_hash, status, expires_at, created_by)
  values
    (p_project_client_id, v_token_hash, 'valid', v_expires, auth.uid())
  returning id into v_token_id;

  -- Audit entry for the newly generated token (entity_id = the new token's id).
  insert into audit_logs
    (organization_id, project_id, entity_type, entity_id, action,
     actor_type, actor_user_id, metadata)
  values
    (v_org_id, v_project_id, 'client_access_tokens', v_token_id, 'token_generated',
     'user', auth.uid(), jsonb_build_object('expires_at', v_expires));

  -- Only time the plaintext token exists anywhere.
  return v_plaintext_token;
end;
$$;

-- ------------------------------------------------------------
-- revoke_client_access_token
--   Owner-gated; sets status = 'revoked' and writes an audit entry.
-- ------------------------------------------------------------
create or replace function public.revoke_client_access_token(
  p_token_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_org_id uuid;
  v_project_id uuid;
  v_is_owner boolean;
begin
  select p.organization_id, p.id
    into v_org_id, v_project_id
  from client_access_tokens t
  join project_clients pc on pc.id = t.project_client_id
  join projects p on p.id = pc.project_id
  where t.id = p_token_id;

  if v_project_id is null then
    raise exception 'Token not found';
  end if;

  select exists (
    select 1
    from organization_members om
    where om.user_id = auth.uid()
      and om.organization_id = v_org_id
      and om.role = 'owner'
      and om.status = 'active'
  ) into v_is_owner;

  if not coalesce(v_is_owner, false) then
    raise exception 'Not authorized';
  end if;

  update client_access_tokens
     set status = 'revoked'
   where id = p_token_id;

  insert into audit_logs
    (organization_id, project_id, entity_type, entity_id, action,
     actor_type, actor_user_id, metadata)
  values
    (v_org_id, v_project_id, 'client_access_tokens', p_token_id, 'token_revoked',
     'user', auth.uid(), '{}'::jsonb);
end;
$$;
