-- ==============================================================================
-- SUPER ADMIN PANEL — foundation (plans, platform settings, backup records,
-- subscription trial/plan fields, RLS lockdown, admin-only RPCs, seeds)
-- ------------------------------------------------------------------------------
-- Scope (locked plan v2):
--   * plans catalog + per-org plan link + trial windows on subscriptions
--   * platform_settings single row (registration mode, trial/grace defaults)
--   * backup_records (UI-first) + invite_codes (registration control later)
--   * lock down the wide-open organization_subscriptions RLS
--   * admin provisioning / payment / lifecycle RPCs, all is_super_admin() guarded
-- ==============================================================================

-- ----------------------------------------------------------------------------
-- 1. plans catalog
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  monthly_amount numeric(10, 2) NOT NULL DEFAULT 0,
  yearly_amount numeric(10, 2) NOT NULL DEFAULT 0,
  module_keys text[] NOT NULL DEFAULT '{}'::text[],
  features jsonb NOT NULL DEFAULT '{"site_updates": true, "documents": true, "client_decisions": true, "change_orders": true, "payments": false}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "super admin manage plans" ON public.plans;
CREATE POLICY "super admin manage plans" ON public.plans
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "authenticated read plans" ON public.plans;
CREATE POLICY "authenticated read plans" ON public.plans
  FOR SELECT TO authenticated
  USING (true);

CREATE TRIGGER trg_plans_set_updated_at
  BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Default Pro plan (amounts mirror the existing ₹1000/month default).
INSERT INTO public.plans (name, monthly_amount, yearly_amount, is_default)
VALUES ('Pro', 1000, 10000, true)
ON CONFLICT (name) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. platform_settings (single row, id = true)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  platform_name text NOT NULL DEFAULT 'OpenBC',
  registration_mode text NOT NULL DEFAULT 'invite_only'
    CHECK (registration_mode IN ('open', 'invite_only', 'closed')),
  default_trial_days integer NOT NULL DEFAULT 7,
  default_grace_days integer NOT NULL DEFAULT 5,
  default_plan_id uuid REFERENCES public.plans(id) ON DELETE SET NULL,
  backup_schedule text NOT NULL DEFAULT 'daily',
  backup_retention_days integer NOT NULL DEFAULT 30,
  email_sender_name text NOT NULL DEFAULT 'OpenBC',
  email_sender_address text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "super admin manage platform settings" ON public.platform_settings;
CREATE POLICY "super admin manage platform settings" ON public.platform_settings
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "authenticated read platform settings" ON public.platform_settings;
CREATE POLICY "authenticated read platform settings" ON public.platform_settings
  FOR SELECT TO authenticated
  USING (true);

CREATE TRIGGER trg_platform_settings_set_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.platform_settings (id, platform_name, registration_mode, default_trial_days, default_grace_days)
VALUES (true, 'OpenBC', 'invite_only', 7, 5)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. backup_records (UI-first: status + timestamps; engine added later)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.backup_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  scope text NOT NULL DEFAULT 'org' CHECK (scope IN ('org', 'global')),
  status text NOT NULL DEFAULT 'started' CHECK (status IN ('queued', 'started', 'completed', 'failed')),
  size_bytes bigint NOT NULL DEFAULT 0,
  storage_path text,
  note text,
  created_by uuid REFERENCES auth.users(id),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_backup_records_org_time
  ON public.backup_records(organization_id, started_at DESC);

ALTER TABLE public.backup_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "super admin backup records" ON public.backup_records;
CREATE POLICY "super admin backup records" ON public.backup_records
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 4. invite_codes (registration control; unused while mode = invite_only UI TBD)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invite_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  max_uses integer NOT NULL DEFAULT 1,
  used_count integer NOT NULL DEFAULT 0,
  trial_days integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invite_codes_code ON public.invite_codes(code);

ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "super admin invite codes" ON public.invite_codes;
CREATE POLICY "super admin invite codes" ON public.invite_codes
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 5. Organization subscription additions (plan + trial window)
-- ----------------------------------------------------------------------------
ALTER TABLE public.organization_subscriptions
  ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES public.plans(id) ON DELETE SET NULL;

ALTER TABLE public.organization_subscriptions
  ADD COLUMN IF NOT EXISTS trial_started date;

ALTER TABLE public.organization_subscriptions
  ADD COLUMN IF NOT EXISTS trial_ends date;

-- ----------------------------------------------------------------------------
-- 6. RLS lockdown fixes
--    organization_subscriptions was wide open (any authenticated user could
--    insert/update any org's subscription). Replace with scoped policies.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow authenticated users to insert organization subscriptions" ON public.organization_subscriptions;
DROP POLICY IF EXISTS "Allow authenticated users to read organization subscriptions" ON public.organization_subscriptions;
DROP POLICY IF EXISTS "Allow authenticated users to update organization subscriptions" ON public.organization_subscriptions;

DROP POLICY IF EXISTS "super admin manage subscriptions" ON public.organization_subscriptions;
CREATE POLICY "super admin manage subscriptions" ON public.organization_subscriptions
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "owner read own subscription" ON public.organization_subscriptions;
CREATE POLICY "owner read own subscription" ON public.organization_subscriptions
  FOR SELECT TO authenticated
  USING (public.is_org_owner(organization_id));

DROP POLICY IF EXISTS "owner create own subscription" ON public.organization_subscriptions;
CREATE POLICY "owner create own subscription" ON public.organization_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_org_owner(organization_id));

-- organization_payments: super admin may insert (verify/record RPCs exist for
-- writes; allow insert for admin-driven cleanup).
DROP POLICY IF EXISTS "super admin insert payments" ON public.organization_payments;
CREATE POLICY "super admin insert payments" ON public.organization_payments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

-- organization_payment_history: owners view their billing history; super admin
-- manages rows.
DROP POLICY IF EXISTS "super admin manage payment history" ON public.organization_payment_history;
CREATE POLICY "super admin manage payment history" ON public.organization_payment_history
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "owner read payment history" ON public.organization_payment_history;
CREATE POLICY "owner read payment history" ON public.organization_payment_history
  FOR SELECT TO authenticated
  USING (public.is_org_owner(organization_id));

-- organization_modules: super admin can toggle enablement (module page).
DROP POLICY IF EXISTS "super admin manage modules" ON public.organization_modules;
CREATE POLICY "super admin manage modules" ON public.organization_modules
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- payment_settings: super admin edits the collection details owners see.
DROP POLICY IF EXISTS "super admin manage payment settings" ON public.payment_settings;
CREATE POLICY "super admin manage payment settings" ON public.payment_settings
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- profiles: super admin may insert (wizard's owner provisioning path).
DROP POLICY IF EXISTS "super admin insert profiles" ON public.profiles;
CREATE POLICY "super admin insert profiles" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

-- audit_logs: super admin writes its own entries from the panel.
DROP POLICY IF EXISTS "super admin write audit logs" ON public.audit_logs;
CREATE POLICY "super admin write audit logs" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 7. Admin RPCs (all SECURITY DEFINER + is_super_admin() guard)
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- 7.1 admin_provision_org — onboards a brand new company:
--     creates the owner auth user + profile, the organization, owner membership,
--     subscription (trial or direct billing), first billing-period row,
--     enabled ERP modules and plan feature flags. Returns the org id.
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 7.2 admin_record_payment — super admin marks the current period paid,
--     reactivates the org, writes payment history and rolls to next period.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_record_payment(
  p_org_id uuid,
  p_amount numeric DEFAULT NULL,
  p_paid_via text DEFAULT 'upi',
  p_reference text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
declare
  v_sub public.organization_subscriptions%rowtype;
  v_payment public.organization_payments%rowtype;
  v_paid_amount numeric(12, 2);
  v_period_start date;
  v_period_end date;
  v_next_due date;
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can record payments';
  end if;

  if p_paid_via not in ('upi', 'bank_transfer', 'card', 'payment_gateway') then
    raise exception 'Invalid payment method';
  end if;

  select * into v_sub from public.organization_subscriptions
  where organization_id = p_org_id;
  if v_sub.id is null then
    raise exception 'Organization has no subscription';
  end if;

  v_paid_amount := coalesce(p_amount, v_sub.amount);

  select * into v_payment from public.organization_payments
  where organization_id = p_org_id
    and status in ('pending', 'submitted', 'overdue', 'rejected')
  order by due_date asc nulls last
  limit 1;

  if v_payment.id is not null then
    update public.organization_payments
    set status = 'verified',
        paid_at = now(),
        payment_reference = nullif(btrim(coalesce(p_reference, '')), ''),
        verified_by = auth.uid(),
        verified_at = now(),
        rejection_reason = null,
        updated_at = now()
    where id = v_payment.id;
    v_period_start := v_payment.billing_period_end + 1;
  else
    v_period_start := now()::date;
  end if;

  update public.organization_subscriptions
  set payment_status = 'paid',
      paid_at = now(),
      verified_at = now(),
      verified_by = auth.uid(),
      upi_transaction_id = nullif(btrim(coalesce(p_reference, '')), ''),
      updated_at = now()
  where id = v_sub.id;

  update public.organizations
  set status = 'active', updated_at = now()
  where id = p_org_id;

  insert into public.organization_payment_history (
    organization_id, subscription_id, amount, billing_cycle,
    payment_method, payment_status, paid_at, verified_at, verified_by, billing_date
  )
  values (
    p_org_id, v_sub.id, v_paid_amount, v_sub.billing_cycle,
    p_paid_via, 'paid', now(), now(), auth.uid(),
    case when v_payment.id is not null then v_payment.due_date else now()::date end
  );

  if v_sub.billing_cycle = 'monthly' then
    v_period_end := (v_period_start + interval '1 month')::date - 1;
    v_next_due := (v_period_start + interval '1 month')::date;
  else
    v_period_end := (v_period_start + interval '1 year')::date - 1;
    v_next_due := (v_period_start + interval '1 year')::date;
  end if;

  insert into public.organization_payments (
    organization_id, billing_period_start, billing_period_end,
    amount, due_date, grace_until, status
  )
  values (
    p_org_id, v_period_start, v_period_end,
    coalesce(v_payment.amount, v_sub.amount), v_next_due, v_next_due + 5, 'pending'
  )
  on conflict (organization_id, billing_period_start, billing_period_end) do nothing;

  update public.organization_subscriptions
  set next_billing_date = v_next_due, due_date = v_next_due, updated_at = now()
  where id = v_sub.id;

  insert into public.audit_logs (
    organization_id, actor_type, actor_user_id, entity_type, entity_id, action, after_data
  )
  values (
    p_org_id, 'user', auth.uid(), 'payment',
    coalesce(v_payment.id, gen_random_uuid()), 'admin_recorded_payment',
    jsonb_build_object('amount', v_paid_amount, 'method', p_paid_via, 'reference', p_reference)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7.3 admin_renew_subscription — advances the org to a fresh billing period
--     (used when a period is waived/renewed). Reactivates a suspended org.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_renew_subscription(
  p_org_id uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
declare
  v_sub public.organization_subscriptions%rowtype;
  v_next_start date;
  v_period_end date;
  v_next_due date;
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can renew subscriptions';
  end if;

  select * into v_sub from public.organization_subscriptions
  where organization_id = p_org_id;
  if v_sub.id is null then
    raise exception 'Organization has no subscription';
  end if;

  v_next_start := now()::date;
  if v_sub.billing_cycle = 'monthly' then
    v_period_end := (v_next_start + interval '1 month')::date - 1;
    v_next_due := (v_next_start + interval '1 month')::date;
  else
    v_period_end := (v_next_start + interval '1 year')::date - 1;
    v_next_due := (v_next_start + interval '1 year')::date;
  end if;

  update public.organization_subscriptions
  set payment_status = 'pending',
      due_date = v_next_due,
      next_billing_date = v_next_due,
      trial_started = null,
      trial_ends = null,
      updated_at = now()
  where id = v_sub.id;

  insert into public.organization_payments (
    organization_id, billing_period_start, billing_period_end,
    amount, due_date, grace_until, status
  )
  values (
    p_org_id, v_next_start, v_period_end, v_sub.amount,
    v_next_due, v_next_due + 5, 'pending'
  )
  on conflict (organization_id, billing_period_start, billing_period_end) do nothing;

  update public.organizations
  set status = 'active', updated_at = now()
  where id = p_org_id;

  insert into public.audit_logs (
    organization_id, actor_type, actor_user_id, entity_type, entity_id, action, after_data
  )
  values (
    p_org_id, 'user', auth.uid(), 'subscription', v_sub.id, 'subscription_renewed',
    jsonb_build_object('next_due', v_next_due)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7.4 admin_extend_subscription — extends a live trial, or pushes due/grace
--     dates across when the org is already billing.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_extend_subscription(
  p_org_id uuid,
  p_days integer,
  p_reason text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
declare
  v_sub public.organization_subscriptions%rowtype;
  v_new_date date;
  v_scope text;
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can extend subscriptions';
  end if;

  if coalesce(p_days, 0) <= 0 then
    raise exception 'Extension days must be positive';
  end if;

  select * into v_sub from public.organization_subscriptions
  where organization_id = p_org_id;
  if v_sub.id is null then
    raise exception 'Organization has no subscription';
  end if;

  if v_sub.payment_status = 'trial' and v_sub.trial_ends is not null then
    v_new_date := v_sub.trial_ends + p_days;
    update public.organization_subscriptions
    set trial_ends = v_new_date, updated_at = now()
    where id = v_sub.id;
    v_scope := 'trial';
  else
    v_new_date := coalesce(v_sub.due_date, v_sub.next_billing_date, now()::date) + p_days;
    update public.organization_subscriptions
    set due_date = v_new_date, next_billing_date = v_new_date, updated_at = now()
    where id = v_sub.id;
    update public.organization_payments
    set due_date = v_new_date, grace_until = v_new_date + 5, updated_at = now()
    where organization_id = p_org_id
      and status in ('pending', 'overdue')
      and due_date is not null;
    v_scope := 'billing';
  end if;

  insert into public.audit_logs (
    organization_id, actor_type, actor_user_id, entity_type, entity_id, action, after_data
  )
  values (
    p_org_id, 'user', auth.uid(), 'subscription', v_sub.id, 'subscription_extended',
    jsonb_build_object('days', p_days, 'scope', v_scope, 'new_date', v_new_date, 'reason', p_reason)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7.5 admin_change_plan — swaps the org's plan + amount (audited).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_change_plan(
  p_org_id uuid,
  p_plan_id uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
declare
  v_plan public.plans%rowtype;
  v_sub public.organization_subscriptions%rowtype;
  v_amount numeric(10, 2);
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can change plans';
  end if;

  select * into v_plan from public.plans p
  where p.id = p_plan_id and p.is_active;
  if v_plan.id is null then
    raise exception 'Please pick a valid plan';
  end if;

  select * into v_sub from public.organization_subscriptions
  where organization_id = p_org_id;
  if v_sub.id is null then
    raise exception 'Organization has no subscription';
  end if;

  v_amount := case when v_sub.billing_cycle = 'monthly'
                   then v_plan.monthly_amount else v_plan.yearly_amount end;

  update public.organization_subscriptions
  set plan_id = v_plan.id,
      plan_name = v_plan.name,
      amount = v_amount,
      updated_at = now()
  where id = v_sub.id;

  insert into public.audit_logs (
    organization_id, actor_type, actor_user_id, entity_type, entity_id, action, before_data, after_data
  )
  values (
    p_org_id, 'user', auth.uid(), 'subscription', v_sub.id, 'plan_changed',
    jsonb_build_object('plan', v_sub.plan_name, 'amount', v_sub.amount),
    jsonb_build_object('plan', v_plan.name, 'amount', v_amount)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7.6 admin_set_org_status — suspend/reactivate an organization (audited).
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 7.7 admin_toggle_org_module — enable/disable an ERP module for an org.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_toggle_org_module(
  p_org_id uuid,
  p_module_key text,
  p_enabled boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can change module entitlements';
  end if;

  if not exists (select 1 from public.modules m where m.key = p_module_key) then
    raise exception 'Unknown module';
  end if;

  insert into public.organization_modules (organization_id, module_key, enabled, enabled_at, enabled_by)
  values (p_org_id, p_module_key, p_enabled, now(), auth.uid())
  on conflict (organization_id, module_key)
  do update set enabled = p_enabled,
                enabled_at = case when p_enabled then now() else public.organization_modules.enabled_at end,
                enabled_by = case when p_enabled then auth.uid() else public.organization_modules.enabled_by end;

  insert into public.audit_logs (
    organization_id, actor_type, actor_user_id, entity_type, entity_id, action, after_data
  )
  values (
    p_org_id, 'user', auth.uid(), 'module', null, 'module_toggled',
    jsonb_build_object('module_key', p_module_key, 'enabled', p_enabled)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7.8 admin_set_super_admin — promote/demote. Guards: cannot demote the last
--     super admin, cannot demote yourself.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_super_admin(
  p_user_id uuid,
  p_is_admin boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
declare
  v_admin_count bigint;
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can manage super admins';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'User not found';
  end if;

  if p_is_admin then
    update public.profiles
    set is_super_admin = true, updated_at = now()
    where id = p_user_id;
  else
    if auth.uid() = p_user_id then
      raise exception 'You cannot remove your own super admin access';
    end if;

    select count(*) into v_admin_count
    from public.profiles where is_super_admin = true;

    if v_admin_count <= 1 then
      raise exception 'Cannot remove the last super admin';
    end if;

    update public.profiles
    set is_super_admin = false, updated_at = now()
    where id = p_user_id;
  end if;

  insert into public.audit_logs (
    actor_type, actor_user_id, entity_type, entity_id, action, after_data
  )
  values (
    'user', auth.uid(), 'profile', p_user_id,
    case when p_is_admin then 'super_admin_promoted' else 'super_admin_revoked' end,
    jsonb_build_object('is_admin', p_is_admin)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 7.9 admin_trigger_backup — UI-first: records a backup request. The actual
--     dump/restore engine is a later phase.
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 8. Function grants: revoke from PUBLIC/anon, expose to authenticated +
--    service_role (needed for the panel's server actions).
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.admin_provision_org(text, text, text, text, text, text, text, uuid, text, text[], integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_provision_org(text, text, text, text, text, text, text, uuid, text, text[], integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_record_payment(uuid, numeric, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_record_payment(uuid, numeric, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_renew_subscription(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_renew_subscription(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_extend_subscription(uuid, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_extend_subscription(uuid, integer, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_change_plan(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_change_plan(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_set_org_status(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_org_status(uuid, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_toggle_org_module(uuid, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_toggle_org_module(uuid, text, boolean) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_set_super_admin(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_super_admin(uuid, boolean) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.admin_trigger_backup(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_trigger_backup(uuid, text, text) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Verification (run in Supabase SQL editor):
--   select count(*) from public.plans;
--   select column_name from information_schema.columns
--   where table_name = 'organization_subscriptions' order by ordinal_position;
--   select proname from pg_proc
--   where proname like 'admin_%' order by 1;
-- ----------------------------------------------------------------------------