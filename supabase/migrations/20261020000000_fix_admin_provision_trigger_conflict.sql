-- Fix admin_provision_org runtime bugs found during E2E onboarding:
--   1. crypt()/gen_salt() live in the `extensions` schema (pgcrypto) while the
--      function runs with `SET search_path TO public`, so unqualified calls
--      failed with "function gen_salt(unknown) does not exist".  Calls are now
--      schema-qualified.
--   2. grace_until was computed as coalesce(v_due_date, v_today + interval
--      '1 month') + 5 — date + interval promotes to timestamp, and
--      "timestamp + integer" has no operator.  Now cast to date first.
--   3. Inserting the organization fires trigger_create_initial_organization_payment
--      (AFTER INSERT ON organizations), which auto-creates a default billing
--      period row.  The function's own plan/trial-aware insert then collided on
--      organization_payments_unique_billing.  Delete the trigger row first so
--      the function's row is authoritative.
-- Recreate with all three fixes so the onboard wizard works on prod.

CREATE OR REPLACE FUNCTION public.admin_provision_org(
  p_org_name text,
  p_contact_email text,
  p_contact_phone text,
  p_registered_address text,
  p_owner_full_name text,
  p_owner_email text,
  p_owner_password text,
  p_plan_id uuid,
  p_billing_cycle text,
  p_module_keys text[],
  p_trial_days integer
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
declare
  v_plan public.plans%rowtype;
  v_org_id uuid := gen_random_uuid();
  v_owner_id uuid := gen_random_uuid();
  v_today date := now()::date;
  v_payment_status text := 'pending';
  v_due_date date;
  v_trial_ends date;
  v_period_end date;
  v_amount numeric(10, 2);
  v_module text;
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can provision organizations';
  end if;

  if p_org_name is null or btrim(p_org_name) = '' then
    raise exception 'Organization name is required';
  end if;

  if nullif(btrim(coalesce(p_owner_email, '')), '') is null
     or nullif(btrim(coalesce(p_owner_password, '')), '') is null then
    raise exception 'Owner email and password are required';
  end if;

  if p_billing_cycle not in ('monthly', 'yearly') then
    raise exception 'Invalid billing cycle';
  end if;

  if lower(btrim(p_owner_email)) <> btrim(p_owner_email) then
    p_owner_email := lower(btrim(p_owner_email));
  end if;

  select * into v_plan from public.plans p
  where p.id = p_plan_id and p.is_active;
  if v_plan.id is null then
    raise exception 'Please pick a valid plan';
  end if;

  if exists (select 1 from auth.users u where lower(u.email) = lower(p_owner_email)) then
    raise exception 'A user with this email already exists';
  end if;

  v_amount := case when p_billing_cycle = 'monthly' then v_plan.monthly_amount else v_plan.yearly_amount end;

  -- Trial vs direct billing
  if coalesce(p_trial_days, 0) > 0 then
    v_payment_status := 'trial';
    v_trial_ends := v_today + p_trial_days;
    v_due_date := null;
    v_period_end := case when p_billing_cycle = 'monthly'
                         then (v_today + interval '1 month')::date - 1
                         else (v_today + interval '1 year')::date - 1 end;
  else
    v_due_date := case when p_billing_cycle = 'monthly'
                       then (v_today + interval '1 month')::date
                       else (v_today + interval '1 year')::date end;
    v_period_end := v_due_date - 1;
  end if;

  -- Owner auth user (email confirmed so they can sign in immediately)
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token,
    email_change, email_change_token_new, recovery_token
  )
  values (
    '00000000-0000-0000-0000-000000000000', v_owner_id,
    'authenticated', 'authenticated', p_owner_email,
    extensions.crypt(p_owner_password, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider,
    last_sign_in_at, created_at, updated_at
  )
  values (
    gen_random_uuid(), v_owner_id, v_owner_id,
    jsonb_build_object('sub', v_owner_id::text, 'email', p_owner_email),
    'email', now(), now(), now()
  );

  insert into public.profiles (id, full_name, email)
  values (v_owner_id, coalesce(nullif(btrim(coalesce(p_owner_full_name, '')), ''), p_owner_email), p_owner_email);

  insert into public.organizations (id, name, contact_email, contact_phone, registered_address, status)
  values (
    v_org_id, btrim(p_org_name),
    nullif(btrim(coalesce(p_contact_email, '')), ''),
    nullif(btrim(coalesce(p_contact_phone, '')), ''),
    nullif(btrim(coalesce(p_registered_address, '')), ''),
    'active'
  );

  insert into public.organization_members (organization_id, user_id, role, status, invited_by)
  values (v_org_id, v_owner_id, 'owner', 'active', auth.uid());

  -- The org insert fires trigger_create_initial_organization_payment, which
  -- auto-inserts a default billing-period row.  Remove it so the
  -- plan/trial-aware row below is authoritative (avoids unique_billing dup).
  delete from public.organization_payments where organization_id = v_org_id;

  insert into public.organization_subscriptions (
    id, organization_id, plan_id, plan_name, billing_cycle, amount,
    payment_status, due_date, next_billing_date, verification_status,
    trial_started, trial_ends
  )
  values (
    gen_random_uuid(), v_org_id, v_plan.id, v_plan.name, p_billing_cycle, v_amount,
    v_payment_status, v_due_date, v_due_date,
    'not_submitted',
    case when v_payment_status = 'trial' then v_today else null end,
    v_trial_ends
  );

  insert into public.organization_payments (
    organization_id, billing_period_start, billing_period_end,
    amount, due_date, grace_until, status
  )
  values (
    v_org_id, v_today, v_period_end, v_amount,
    v_due_date, coalesce(v_due_date, (v_today + interval '1 month')::date) + 5,
    'pending'
  );

  foreach v_module in array coalesce(p_module_keys, array[]::text[]) loop
    insert into public.organization_modules (organization_id, module_key, enabled, enabled_at, enabled_by)
    values (v_org_id, v_module, true, now(), auth.uid())
    on conflict (organization_id, module_key) do nothing;
  end loop;

  insert into public.organization_features (
    organization_id, site_updates, documents, client_decisions, change_orders, payments
  )
  values (
    v_org_id,
    coalesce((v_plan.features->>'site_updates')::boolean, true),
    coalesce((v_plan.features->>'documents')::boolean, true),
    coalesce((v_plan.features->>'client_decisions')::boolean, true),
    coalesce((v_plan.features->>'change_orders')::boolean, true),
    coalesce((v_plan.features->>'payments')::boolean, false)
  );

  insert into public.audit_logs (
    organization_id, actor_type, actor_user_id, entity_type, entity_id, action, after_data
  )
  values (
    v_org_id, 'user', auth.uid(), 'organization', v_org_id, 'admin_provisioned_org',
    jsonb_build_object(
      'plan', v_plan.name,
      'billing_cycle', p_billing_cycle,
      'trial_days', coalesce(p_trial_days, 0),
      'modules', coalesce(p_module_keys, array[]::text[]),
      'owner', v_owner_id
    )
  );

  return v_org_id;
end;
$$;