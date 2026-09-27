


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE TYPE "public"."actor_type" AS ENUM (
    'user',
    'client',
    'system'
);


ALTER TYPE "public"."actor_type" OWNER TO "postgres";


CREATE TYPE "public"."attendance_mark" AS ENUM (
    'present',
    'absent',
    'half_day'
);


ALTER TYPE "public"."attendance_mark" OWNER TO "postgres";


CREATE TYPE "public"."boq_category" AS ENUM (
    'material',
    'equipment',
    'labour',
    'subcontractor',
    'other',
    'contingency'
);


ALTER TYPE "public"."boq_category" OWNER TO "postgres";


CREATE TYPE "public"."boq_item_kind" AS ENUM (
    'work',
    'labour',
    'equipment_hire',
    'material'
);


ALTER TYPE "public"."boq_item_kind" OWNER TO "postgres";


CREATE TYPE "public"."boq_item_type" AS ENUM (
    'work',
    'material'
);


ALTER TYPE "public"."boq_item_type" OWNER TO "postgres";


CREATE TYPE "public"."catalog_item_status" AS ENUM (
    'active',
    'inactive'
);


ALTER TYPE "public"."catalog_item_status" OWNER TO "postgres";


CREATE TYPE "public"."change_order_response" AS ENUM (
    'approved',
    'rejected'
);


ALTER TYPE "public"."change_order_response" OWNER TO "postgres";


CREATE TYPE "public"."change_order_status" AS ENUM (
    'draft',
    'pending_client',
    'approved',
    'rejected',
    'cancelled'
);


ALTER TYPE "public"."change_order_status" OWNER TO "postgres";


CREATE TYPE "public"."client_status" AS ENUM (
    'active',
    'inactive'
);


ALTER TYPE "public"."client_status" OWNER TO "postgres";


CREATE TYPE "public"."cost_spend_source" AS ENUM (
    'manual',
    'procurement_grn',
    'attendance',
    'fuel_log',
    'petty_cash'
);


ALTER TYPE "public"."cost_spend_source" OWNER TO "postgres";


CREATE TYPE "public"."crew_status" AS ENUM (
    'active',
    'completed',
    'terminated'
);


ALTER TYPE "public"."crew_status" OWNER TO "postgres";


CREATE TYPE "public"."decision_status" AS ENUM (
    'draft',
    'sent_to_client',
    'responded',
    'closed'
);


ALTER TYPE "public"."decision_status" OWNER TO "postgres";


CREATE TYPE "public"."document_category" AS ENUM (
    'drawings',
    'contracts',
    'approvals',
    'specifications',
    'reports',
    'other'
);


ALTER TYPE "public"."document_category" OWNER TO "postgres";


CREATE TYPE "public"."document_status" AS ENUM (
    'draft',
    'published'
);


ALTER TYPE "public"."document_status" OWNER TO "postgres";


CREATE TYPE "public"."estimate_status" AS ENUM (
    'draft',
    'shared',
    'confirmed',
    'converted'
);


ALTER TYPE "public"."estimate_status" OWNER TO "postgres";


CREATE TYPE "public"."grn_status" AS ENUM (
    'pending',
    'completed'
);


ALTER TYPE "public"."grn_status" OWNER TO "postgres";


CREATE TYPE "public"."invoice_status" AS ENUM (
    'unpaid',
    'partially_paid',
    'paid',
    'overdue'
);


ALTER TYPE "public"."invoice_status" OWNER TO "postgres";


CREATE TYPE "public"."issue_status" AS ENUM (
    'open',
    'in_progress',
    'resolved',
    'closed'
);


ALTER TYPE "public"."issue_status" OWNER TO "postgres";


CREATE TYPE "public"."labour_model_type" AS ENUM (
    'direct_workers',
    'contractor_crews',
    'hybrid'
);


ALTER TYPE "public"."labour_model_type" OWNER TO "postgres";


CREATE TYPE "public"."material_request_status" AS ENUM (
    'pending',
    'approved',
    'rejected',
    'fulfilled'
);


ALTER TYPE "public"."material_request_status" OWNER TO "postgres";


CREATE TYPE "public"."media_entity_type" AS ENUM (
    'project',
    'site_update',
    'task',
    'issue',
    'decision',
    'change_order'
);


ALTER TYPE "public"."media_entity_type" OWNER TO "postgres";


CREATE TYPE "public"."milestone_status" AS ENUM (
    'not_started',
    'in_progress',
    'completed'
);


ALTER TYPE "public"."milestone_status" OWNER TO "postgres";


CREATE TYPE "public"."notification_recipient_type" AS ENUM (
    'owner',
    'site_engineer',
    'client'
);


ALTER TYPE "public"."notification_recipient_type" OWNER TO "postgres";


CREATE TYPE "public"."org_role" AS ENUM (
    'owner',
    'site_engineer'
);


ALTER TYPE "public"."org_role" OWNER TO "postgres";


CREATE TYPE "public"."org_status" AS ENUM (
    'active',
    'suspended'
);


ALTER TYPE "public"."org_status" OWNER TO "postgres";


CREATE TYPE "public"."petty_cash_category" AS ENUM (
    'refreshments',
    'travel',
    'office',
    'site_supplies',
    'communication'
);


ALTER TYPE "public"."petty_cash_category" OWNER TO "postgres";


CREATE TYPE "public"."priority_level" AS ENUM (
    'low',
    'medium',
    'high',
    'urgent'
);


ALTER TYPE "public"."priority_level" OWNER TO "postgres";


CREATE TYPE "public"."procurement_path" AS ENUM (
    'simple_purchase',
    'full_sourcing'
);


ALTER TYPE "public"."procurement_path" OWNER TO "postgres";


CREATE TYPE "public"."project_client_access_status" AS ENUM (
    'active',
    'revoked'
);


ALTER TYPE "public"."project_client_access_status" OWNER TO "postgres";


CREATE TYPE "public"."project_status" AS ENUM (
    'planning',
    'active',
    'on_hold',
    'completed',
    'cancelled',
    'archived'
);


ALTER TYPE "public"."project_status" OWNER TO "postgres";


CREATE TYPE "public"."purchase_order_source" AS ENUM (
    'direct',
    'rfq'
);


ALTER TYPE "public"."purchase_order_source" OWNER TO "postgres";


CREATE TYPE "public"."purchase_order_status" AS ENUM (
    'pending',
    'approved',
    'in_transit',
    'delivered',
    'cancelled'
);


ALTER TYPE "public"."purchase_order_status" OWNER TO "postgres";


CREATE TYPE "public"."rfq_invitation_status" AS ENUM (
    'invited',
    'quoted',
    'declined'
);


ALTER TYPE "public"."rfq_invitation_status" OWNER TO "postgres";


CREATE TYPE "public"."rfq_status" AS ENUM (
    'open',
    'quoted',
    'awarded',
    'cancelled'
);


ALTER TYPE "public"."rfq_status" OWNER TO "postgres";


CREATE TYPE "public"."site_update_status" AS ENUM (
    'draft',
    'submitted'
);


ALTER TYPE "public"."site_update_status" OWNER TO "postgres";


CREATE TYPE "public"."standard_category" AS ENUM (
    'earthwork',
    'structural',
    'masonry',
    'electrical',
    'plumbing'
);


ALTER TYPE "public"."standard_category" OWNER TO "postgres";


CREATE TYPE "public"."task_status" AS ENUM (
    'todo',
    'in_progress',
    'blocked',
    'completed',
    'cancelled'
);


ALTER TYPE "public"."task_status" OWNER TO "postgres";


CREATE TYPE "public"."token_status" AS ENUM (
    'valid',
    'expired',
    'revoked'
);


ALTER TYPE "public"."token_status" OWNER TO "postgres";


CREATE TYPE "public"."visibility_state" AS ENUM (
    'internal',
    'client_visible'
);


ALTER TYPE "public"."visibility_state" OWNER TO "postgres";


CREATE TYPE "public"."worker_status" AS ENUM (
    'active',
    'inactive'
);


ALTER TYPE "public"."worker_status" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."array_position"("p_categories" "public"."standard_category"[], "p_category" "text", "p_start" integer DEFAULT 1) RETURNS integer
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    AS $$
  SELECT pg_catalog.array_position(p_categories::text[], p_category, p_start);
$$;


ALTER FUNCTION "public"."array_position"("p_categories" "public"."standard_category"[], "p_category" "text", "p_start" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."audit_issue_visibility_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF old.client_visible IS DISTINCT FROM new.client_visible THEN
    INSERT INTO public.audit_logs (
      organization_id,
      project_id,
      actor_type,
      actor_user_id,
      entity_type,
      entity_id,
      action,
      before_data,
      after_data
    )
    SELECT
      p.organization_id,
      new.project_id,
      'user',
      auth.uid(),
      'issue',
      new.id,
      'visibility_changed',
      to_jsonb(old),
      to_jsonb(new)
    FROM public.projects p
    WHERE p.id = new.project_id;
  END IF;

  RETURN new;
END;
$$;


ALTER FUNCTION "public"."audit_issue_visibility_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."audit_media_visibility_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if old.hidden_from_client is distinct from new.hidden_from_client then
    insert into public.audit_logs (
      organization_id, project_id, actor_type, actor_user_id,
      entity_type, entity_id, action, before_data, after_data
    )
    select p.organization_id, new.project_id, 'user', auth.uid(),
           'media', new.id, 'visibility_changed', to_jsonb(old), to_jsonb(new)
    from public.projects p where p.id = new.project_id;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."audit_media_visibility_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."audit_site_update_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if old.status = 'submitted' and (
       old.summary is distinct from new.summary
    or old.work_completed is distinct from new.work_completed
    or old.work_in_progress is distinct from new.work_in_progress
    or old.hidden_from_client is distinct from new.hidden_from_client
  ) then
    insert into public.audit_logs (
      organization_id, project_id, actor_type, actor_user_id,
      entity_type, entity_id, action, before_data, after_data
    )
    select p.organization_id, new.project_id, 'user', auth.uid(),
           'site_update', new.id,
           case when old.hidden_from_client is distinct from new.hidden_from_client
                then 'visibility_changed' else 'edited' end,
           to_jsonb(old), to_jsonb(new)
    from public.projects p
    where p.id = new.project_id;

    new.last_edited_by = auth.uid();
    new.last_edited_at = now();
  end if;

  return new;
end;
$$;


ALTER FUNCTION "public"."audit_site_update_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."audit_visibility_toggle_change"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_categories TEXT[] := ARRAY[
    'progress','milestones','site_updates','photos',
    'documents','issues','decisions','change_orders','payments'
  ];
  v_cat TEXT;
  v_before JSONB := '{}'::jsonb;
  v_after JSONB := '{}'::jsonb;
  v_any_changed BOOLEAN := false;
BEGIN
  FOR v_cat IN SELECT unnest(v_categories) LOOP
    IF (to_jsonb(OLD) ->> v_cat)::boolean IS DISTINCT FROM (to_jsonb(NEW) ->> v_cat)::boolean THEN
      v_before := v_before || jsonb_build_object(v_cat, (to_jsonb(OLD) ->> v_cat)::boolean);
      v_after := v_after || jsonb_build_object(v_cat, (to_jsonb(NEW) ->> v_cat)::boolean);
      v_any_changed := true;
    END IF;
  END LOOP;

  IF NOT v_any_changed THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.audit_logs (
    organization_id, project_id, actor_type, actor_user_id,
    entity_type, entity_id, action, before_data, after_data
  )
  SELECT
    p.organization_id,
    NEW.project_id,
    (CASE WHEN NEW.updated_by IS NOT NULL THEN 'user' ELSE 'system' END)::actor_type,
    CASE WHEN NEW.updated_by IS NOT NULL THEN NEW.updated_by END,
    'project_visibility_settings',
    NEW.project_id,
    'toggle_changed',
    v_before,
    v_after
  FROM public.projects p
  WHERE p.id = NEW.project_id;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."audit_visibility_toggle_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."calculate_project_progress"("p_project_id" "uuid") RETURNS numeric
    LANGUAGE "plpgsql"
    AS $$
declare
  v_weighted     numeric;
  v_total_weight numeric;
begin
  select coalesce(sum(least(progress, 100) * weight), 0),
         coalesce(sum(weight), 0)
    into v_weighted, v_total_weight
    from public.milestones
   where project_id = p_project_id;

  if v_total_weight > 0 then
    return least(100, greatest(0, round(v_weighted / v_total_weight, 2)));
  end if;

  /* No weighted milestones — fall back to a plain average. */
  select coalesce(avg(least(progress, 100)), 0)
    into v_weighted
    from public.milestones
   where project_id = p_project_id;

  return least(100, greatest(0, round(v_weighted, 2)));
end;
$$;


ALTER FUNCTION "public"."calculate_project_progress"("p_project_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_read_profile"("target_user_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT
    public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.organization_members target_membership
      JOIN public.organization_members current_membership
        ON current_membership.organization_id = target_membership.organization_id
      WHERE target_membership.user_id = target_user_id
        AND current_membership.user_id = auth.uid()
        AND target_membership.status = 'active'
        AND current_membership.status = 'active'
    );
$$;


ALTER FUNCTION "public"."can_read_profile"("target_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_overdue_organization_subscriptions"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin

  -- 1. If a paid subscription reaches next billing date,
  -- move it back to pending for renewal.
  update public.organization_subscriptions
  set
    payment_status = 'pending',
    due_date = next_billing_date,
    paid_at = null,
    updated_at = now()
  where
    payment_status = 'paid'
    and next_billing_date is not null
    and next_billing_date <= current_date;

  -- 2. If pending payment crosses due date + grace period,
  -- mark it overdue.
  update public.organization_subscriptions
  set
    payment_status = 'overdue',
    updated_at = now()
  where
    payment_status = 'pending'
    and due_date is not null
    and current_date > (due_date + grace_period_days);

  -- 3. Suspend organizations with overdue payment.
  update public.organizations o
  set
    status = 'suspended',
    updated_at = now()
  where
    o.status <> 'suspended'
    and exists (
      select 1
      from public.organization_subscriptions s
      where s.organization_id = o.id
        and s.payment_status = 'overdue'
    );

end;
$$;


ALTER FUNCTION "public"."check_overdue_organization_subscriptions"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."client_has_project_access"("p_project_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
 select exists (
   select 1 from public.client_sessions
   where project_id = p_project_id and user_id = auth.uid()
     and expires_at > now() and revoked_at is null
 );
$$;


ALTER FUNCTION "public"."client_has_project_access"("p_project_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."convert_estimate_to_project"("p_estimate_id" "uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_estimate public.estimates%ROWTYPE;
  v_project_id uuid;
  v_project_code text;
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  SELECT *
  INTO v_estimate
  FROM public.estimates
  WHERE id = p_estimate_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Estimate not found.';
  END IF;

  IF NOT (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.organization_members om
      WHERE om.organization_id = v_estimate.organization_id
        AND om.user_id = v_user_id
        AND om.status::text = 'active'
        AND om.role::text = 'owner'
    )
  ) THEN
    RAISE EXCEPTION 'You do not have permission to convert this estimate.';
  END IF;

  IF v_estimate.status <> 'confirmed' THEN
    RAISE EXCEPTION 'Only confirmed estimates can be converted.';
  END IF;

  IF v_estimate.project_id IS NOT NULL THEN
    RAISE EXCEPTION 'Estimate is already linked to a project.';
  END IF;

  v_project_code :=
    public.next_sequence_number(
      v_estimate.organization_id,
      'project'
    );

  INSERT INTO public.projects (
    organization_id,
    name,
    code,
    description,
    status,
    progress_percentage,
    created_by,
    project_type,
    budget,
    source_estimate_id
  )
  VALUES (
    v_estimate.organization_id,
    v_estimate.project_name,
    v_project_code,
    'Created from estimate ' || v_estimate.estimate_number,
    'planning',
    0,
    v_estimate.created_by,
    v_estimate.project_type,
    v_estimate.total_amount,
    v_estimate.id
  )
  RETURNING id
  INTO v_project_id;

  INSERT INTO public.boq_items (
    project_id,
    source_estimate_item_id,
    item_number,
    description,
    unit,
    agreed_quantity,
    rate,
    category,
    material_id
  )
  SELECT
    v_project_id,
    ei.id,
    ROW_NUMBER() OVER (ORDER BY ei.sort_order, ei.created_at)::integer,
    COALESCE(
      NULLIF(TRIM(ei.item_name), ''),
      NULLIF(TRIM(ei.description), ''),
      'BOQ Item'
    ),
    COALESCE(NULLIF(TRIM(ei.unit), ''), 'unit'),
    ei.quantity,
    ei.rate,
    ei.category::public.boq_category,
    NULL
  FROM public.estimate_items ei
  WHERE ei.estimate_id = p_estimate_id
  ORDER BY ei.sort_order, ei.created_at;

  UPDATE public.estimates
  SET
    project_id = v_project_id,
    status = 'converted'
  WHERE id = p_estimate_id;

  RETURN v_project_id;
END;
$$;


ALTER FUNCTION "public"."convert_estimate_to_project"("p_estimate_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."convert_estimate_with_details"("p_estimate_id" "uuid", "p_name" "text", "p_status" "text" DEFAULT 'planning'::"text", "p_project_type" "text" DEFAULT NULL::"text", "p_address" "text" DEFAULT NULL::"text", "p_manager_name" "text" DEFAULT NULL::"text", "p_budget" numeric DEFAULT NULL::numeric, "p_floor_count" integer DEFAULT NULL::integer, "p_start_date" "date" DEFAULT NULL::"date", "p_target_completion_date" "date" DEFAULT NULL::"date", "p_labour_model" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_org_id uuid;
  v_estimate_status public.estimate_status;
  v_owner boolean;
  v_existing_project uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  SELECT e.organization_id, e.status, e.converted_project_id
    INTO v_org_id, v_estimate_status, v_existing_project
  FROM public.estimates e
  WHERE e.id = p_estimate_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Estimate not found.';
  END IF;

  IF v_estimate_status = 'converted' AND v_existing_project IS NOT NULL THEN
    RETURN v_existing_project;
  END IF;

  IF v_estimate_status <> 'confirmed' THEN
    RAISE EXCEPTION 'Only confirmed estimates can be converted.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = v_org_id
      AND om.user_id = auth.uid()
      AND om.role = 'owner'
      AND om.status = 'active'
  ) INTO v_owner;

  IF NOT v_owner THEN
    RAISE EXCEPTION 'Only the org owner can convert estimates.';
  END IF;

  INSERT INTO public.projects (
    organization_id,
    name,
    status,
    project_type,
    address,
    manager_name,
    budget,
    floor_count,
    start_date,
    target_completion_date,
    labour_model,
    source_estimate_id,
    created_by
  ) VALUES (
    v_org_id,
    p_name,
    p_status::public.project_status,
    p_project_type,
    p_address,
    p_manager_name,
    p_budget,
    p_floor_count,
    p_start_date,
    p_target_completion_date,
    p_labour_model::public.labour_model_type,
    p_estimate_id,
    auth.uid()
  ) RETURNING id INTO v_existing_project;

  RETURN v_existing_project;
END;
$$;


ALTER FUNCTION "public"."convert_estimate_with_details"("p_estimate_id" "uuid", "p_name" "text", "p_status" "text", "p_project_type" "text", "p_address" "text", "p_manager_name" "text", "p_budget" numeric, "p_floor_count" integer, "p_start_date" "date", "p_target_completion_date" "date", "p_labour_model" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_default_visibility_settings"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  insert into public.project_visibility_settings (
    project_id,
    progress, milestones, site_updates, photos,
    documents, issues, decisions, change_orders, payments
  ) values (
    new.id,
    false, false, false, false,
    false, false, false, false, false
  );
  return new;
end;
$$;


ALTER FUNCTION "public"."create_default_visibility_settings"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_initial_organization_payment"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  insert into public.organization_payments (
    organization_id,
    billing_period_start,
    billing_period_end,
    amount,
    due_date,
    grace_until,
    status
  )
  values (
    new.id,
    new.created_at::date,
    ((new.created_at::date + interval '1 month')::date - 1),
    1000.00,
    (new.created_at::date + interval '1 month')::date,
    ((new.created_at::date + interval '1 month')::date + 5),
    'pending'
  )
  on conflict (
    organization_id,
    billing_period_start,
    billing_period_end
  )
  do nothing;

  return new;
end;
$$;


ALTER FUNCTION "public"."create_initial_organization_payment"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_project"("p_name" "text", "p_code" "text", "p_description" "text" DEFAULT NULL::"text", "p_address" "text" DEFAULT NULL::"text", "p_start_date" "date" DEFAULT NULL::"date", "p_target_completion_date" "date" DEFAULT NULL::"date") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_user_id UUID;
  v_org_id UUID;
  v_new_project_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT organization_id INTO v_org_id
  FROM organization_members
  WHERE user_id = v_user_id
    AND role = 'owner'
    AND status = 'active'
  LIMIT 1;

  IF v_org_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not an owner of any organization');
  END IF;

  IF p_name IS NULL OR length(trim(p_name)) = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Project name is required');
  END IF;

  IF p_code IS NULL OR length(trim(p_code)) = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Project code is required');
  END IF;

  BEGIN
    INSERT INTO projects (
      name, code, description, address,
      start_date, target_completion_date,
      organization_id, created_by, status
    ) VALUES (
      trim(p_name), trim(p_code), p_description, p_address,
      p_start_date, p_target_completion_date,
      v_org_id, v_user_id, 'planning'::project_status
    )
    RETURNING id INTO v_new_project_id;
  EXCEPTION
    WHEN unique_violation THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'A project with this code already exists in your organization'
      );
  END;

  RETURN jsonb_build_object(
    'success', true,
    'project_id', v_new_project_id
  );
END;
$$;


ALTER FUNCTION "public"."create_project"("p_name" "text", "p_code" "text", "p_description" "text", "p_address" "text", "p_start_date" "date", "p_target_completion_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_grn_receipt_limit"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  ordered numeric;
  already numeric;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.purchase_order_item_id::text));

  SELECT quantity INTO ordered
  FROM public.purchase_order_items
  WHERE id = NEW.purchase_order_item_id;

  SELECT COALESCE(SUM(good_quantity), 0) INTO already
  FROM public.grn_items
  WHERE purchase_order_item_id = NEW.purchase_order_item_id;

  IF ordered IS NOT NULL AND already + NEW.good_quantity > ordered THEN
    RAISE EXCEPTION 'Received quantity exceeds ordered quantity for this purchase order item';
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."enforce_grn_receipt_limit"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_client_access_token"("p_project_client_id" "uuid", "p_expiry_days" integer DEFAULT 30) RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'extensions'
    AS $$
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


ALTER FUNCTION "public"."generate_client_access_token"("p_project_client_id" "uuid", "p_expiry_days" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_hrm_employee_code"("p_organization_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_next_val integer;
  v_code text;
BEGIN
  INSERT INTO public.hrm_employee_sequences (organization_id, prefix, current_value, updated_at)
  VALUES (p_organization_id, 'EMP', 1, now())
  ON CONFLICT (organization_id)
  DO UPDATE SET 
    current_value = hrm_employee_sequences.current_value + 1,
    updated_at = now()
  RETURNING current_value INTO v_next_val;

  v_code := 'EMP' || lpad(v_next_val::text, 3, '0');
  RETURN v_code;
END;
$$;


ALTER FUNCTION "public"."generate_hrm_employee_code"("p_organization_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_material_code"("p_organization_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_next_val integer;
  v_code text;
BEGIN
  INSERT INTO public.org_sequences (organization_id, sequence_type, prefix, current_value)
  VALUES (p_organization_id, 'material', 'MAT-', 1)
  ON CONFLICT (organization_id, sequence_type)
  DO UPDATE SET current_value = org_sequences.current_value + 1
  RETURNING current_value INTO v_next_val;

  v_code := 'MAT-' || lpad(v_next_val::text, 4, '0');
  RETURN v_code;
END;
$$;


ALTER FUNCTION "public"."generate_material_code"("p_organization_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."has_staff_project_access"("p_project_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
 select public.is_project_owner(p_project_id) or public.is_project_engineer(p_project_id);
$$;


ALTER FUNCTION "public"."has_staff_project_access"("p_project_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_org_member"("p_org_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  select exists (
    select 1 from public.organization_members
    where organization_id = p_org_id and user_id = auth.uid() and status = 'active'
  );
$$;


ALTER FUNCTION "public"."is_org_member"("p_org_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_org_owner"("p_org_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.organization_members om
    where om.organization_id = p_org_id
      and om.user_id = auth.uid()
      and om.role = 'owner'
      and om.status = 'active'
  );
$$;


ALTER FUNCTION "public"."is_org_owner"("p_org_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_project_engineer"("p_project_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  select exists (
    select 1 from public.project_members
    where project_id = p_project_id and user_id = auth.uid() and status = 'active'
  );
$$;


ALTER FUNCTION "public"."is_project_engineer"("p_project_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_project_owner"("p_project_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
 select exists (
   select 1 from public.projects pr
 join public.organization_members om on om.organization_id = pr.organization_id
 where pr.id = p_project_id and om.user_id = auth.uid()
   and om.role = 'owner' and om.status = 'active'
 );
$$;


ALTER FUNCTION "public"."is_project_owner"("p_project_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_super_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
 select exists (select 1 from public.profiles where id = auth.uid() and is_super_admin = true);
$$;


ALTER FUNCTION "public"."is_super_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."maintain_invoice_status"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF COALESCE(NEW.amount, 0) - COALESCE(NEW.paid_amount, 0) <= 0 THEN
    NEW.status := 'paid';
  ELSIF COALESCE(NEW.paid_amount, 0) > 0 THEN
    NEW.status := 'partially_paid';
  ELSE
    NEW.status := 'unpaid';
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."maintain_invoice_status"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."next_sequence_number"("p_org_id" "uuid", "p_type" "text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_val integer;
  v_prefix text;
BEGIN

  -- Sequence இல்லையெனில் automatic-aa create
  IF NOT EXISTS (
    SELECT 1
    FROM public.org_sequences
    WHERE organization_id = p_org_id
      AND sequence_type = p_type
  ) THEN

    INSERT INTO public.org_sequences (
      organization_id,
      sequence_type,
      current_value,
      prefix
    )
    VALUES (
      p_org_id,
      p_type,
      0,
      CASE
        WHEN p_type = 'estimate' THEN 'EST'
        WHEN p_type = 'project' THEN 'PRJ'
        WHEN p_type = 'material_request' THEN 'MR'
        WHEN p_type = 'document' THEN 'DOC'
        WHEN p_type = 'issue' THEN 'ISS'
        WHEN p_type = 'change_order' THEN 'CO'
        ELSE UPPER(LEFT(p_type, 3))
      END
    );

  END IF;

  -- Number increment
  UPDATE public.org_sequences
  SET current_value = current_value + 1
  WHERE organization_id = p_org_id
    AND sequence_type = p_type
  RETURNING current_value, prefix
  INTO v_val, v_prefix;

  RETURN
    v_prefix
    || '-'
    || TO_CHAR(NOW(), 'YYYY')
    || '-'
    || LPAD(v_val::text, 5, '0');

END;
$$;


ALTER FUNCTION "public"."next_sequence_number"("p_org_id" "uuid", "p_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_change_order_response"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."notify_change_order_response"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_decision_response"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."notify_decision_response"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_issue_events"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."notify_issue_events"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_org_owners"("p_org_id" "uuid", "p_project_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_related_entity_type" "text" DEFAULT NULL::"text", "p_related_entity_id" "uuid" DEFAULT NULL::"uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."notify_org_owners"("p_org_id" "uuid", "p_project_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_related_entity_type" "text", "p_related_entity_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_site_update_submitted"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."notify_site_update_submitted"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_inventory_transaction_mutation"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RAISE EXCEPTION 'Inventory transactions are immutable and cannot be updated or deleted.';
END;
$$;


ALTER FUNCTION "public"."prevent_inventory_transaction_mutation"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."process_inventory_movement"("p_organization_id" "uuid", "p_project_id" "uuid", "p_material_id" "uuid", "p_transaction_type" "text", "p_quantity" numeric, "p_unit_cost" numeric DEFAULT NULL::numeric, "p_reference_number" "text" DEFAULT NULL::"text", "p_supplier_name" "text" DEFAULT NULL::"text", "p_contractor_crew_id" "uuid" DEFAULT NULL::"uuid", "p_worker_id" "uuid" DEFAULT NULL::"uuid", "p_task_id" "uuid" DEFAULT NULL::"uuid", "p_phase_id" "uuid" DEFAULT NULL::"uuid", "p_issued_to_name" "text" DEFAULT NULL::"text", "p_notes" "text" DEFAULT NULL::"text", "p_original_transaction_id" "uuid" DEFAULT NULL::"uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_current_stock numeric;
  v_new_stock numeric;
  v_total_cost numeric;
  v_next_val integer;
  v_txn_number text;
  v_txn_id uuid;
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE organization_id = p_organization_id
      AND user_id = v_user_id
      AND status = 'active'
      AND role = 'owner'
  ) THEN
    RAISE EXCEPTION 'Access denied: only active organization owners can record inventory movements';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.projects
    WHERE id = p_project_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Project not found or does not belong to organization.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.materials
    WHERE id = p_material_id AND organization_id = p_organization_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Material not found, inactive, or does not belong to organization.';
  END IF;

  IF p_contractor_crew_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.contractor_crews
    WHERE id = p_contractor_crew_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Contractor crew does not belong to this project.';
  END IF;

  IF p_worker_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.workers
    WHERE id = p_worker_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Worker does not belong to this organization.';
  END IF;

  IF p_task_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.tasks
    WHERE id = p_task_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Task does not belong to this project.';
  END IF;

  IF p_phase_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.phases
    WHERE id = p_phase_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Phase does not belong to this project.';
  END IF;

  IF p_original_transaction_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.inventory_transactions
    WHERE id = p_original_transaction_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Original transaction does not belong to this project.';
  END IF;

  SELECT quantity_on_hand INTO v_current_stock
  FROM public.site_inventory
  WHERE project_id = p_project_id AND material_id = p_material_id
  FOR UPDATE;

  IF NOT FOUND THEN
    IF p_transaction_type = 'issued' THEN
      RAISE EXCEPTION 'Cannot issue material: no stock exists for this item on site';
    END IF;

    INSERT INTO public.site_inventory (
      organization_id, project_id, material_id, quantity_on_hand, updated_at
    ) VALUES (
      p_organization_id, p_project_id, p_material_id, 0, now()
    );
    v_current_stock := 0;
  END IF;

  IF p_transaction_type = 'received' OR p_transaction_type = 'returned' THEN
    v_new_stock := v_current_stock + p_quantity;
  ELSIF p_transaction_type = 'issued' THEN
    IF v_current_stock < p_quantity THEN
      RAISE EXCEPTION 'Insufficient stock: requested %, available %', p_quantity, v_current_stock;
    END IF;
    v_new_stock := v_current_stock - p_quantity;
  ELSE
    RAISE EXCEPTION 'Invalid transaction type: %', p_transaction_type;
  END IF;

  INSERT INTO public.org_sequences (organization_id, sequence_type, prefix, current_value)
  VALUES (p_organization_id, 'stock_transaction', 'STK-', 1)
  ON CONFLICT (organization_id, sequence_type)
  DO UPDATE SET current_value = org_sequences.current_value + 1
  RETURNING current_value INTO v_next_val;

  v_txn_number := 'STK-' || lpad(v_next_val::text, 5, '0');

  IF p_unit_cost IS NOT NULL THEN
    v_total_cost := round(p_quantity * p_unit_cost, 2);
  END IF;

  INSERT INTO public.inventory_transactions (
    organization_id, project_id, material_id, transaction_number,
    transaction_type, quantity, unit_cost, total_cost, balance_after,
    reference_number, supplier_name, contractor_crew_id, worker_id,
    task_id, phase_id, issued_to_name, original_transaction_id,
    notes, created_by, created_at
  ) VALUES (
    p_organization_id, p_project_id, p_material_id, v_txn_number,
    p_transaction_type, p_quantity, p_unit_cost, v_total_cost, v_new_stock,
    p_reference_number, p_supplier_name, p_contractor_crew_id, p_worker_id,
    p_task_id, p_phase_id, p_issued_to_name, p_original_transaction_id,
    p_notes, v_user_id, now()
  ) RETURNING id INTO v_txn_id;

  UPDATE public.site_inventory
  SET quantity_on_hand = v_new_stock,
      last_received_at = CASE WHEN p_transaction_type = 'received' THEN now() ELSE last_received_at END,
      last_issued_at = CASE WHEN p_transaction_type = 'issued' THEN now() ELSE last_issued_at END,
      updated_at = now()
  WHERE project_id = p_project_id AND material_id = p_material_id;

  RETURN jsonb_build_object(
    'success', true,
    'transaction_id', v_txn_id,
    'transaction_number', v_txn_number,
    'new_balance', v_new_stock
  );
END;
$$;


ALTER FUNCTION "public"."process_inventory_movement"("p_organization_id" "uuid", "p_project_id" "uuid", "p_material_id" "uuid", "p_transaction_type" "text", "p_quantity" numeric, "p_unit_cost" numeric, "p_reference_number" "text", "p_supplier_name" "text", "p_contractor_crew_id" "uuid", "p_worker_id" "uuid", "p_task_id" "uuid", "p_phase_id" "uuid", "p_issued_to_name" "text", "p_notes" "text", "p_original_transaction_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."process_subscription_payments"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin

  -- 1. Due date-ku 5 days before owner notification
  insert into public.notifications (
    organization_id,
    recipient_type,
    recipient_user_id,
    type,
    title,
    body,
    related_entity_type,
    related_entity_id,
    created_at
  )
  select
    p.organization_id,
    'owner',
    om.user_id,
    'subscription_payment_reminder',
    'Subscription payment due soon',
    'Your monthly subscription payment of ₹' ||
      trim(to_char(p.amount, 'FM999999990.00')) ||
      ' is due on ' ||
      to_char(p.due_date, 'DD Mon YYYY') ||
      '.',
    'organization_payment',
    p.id,
    now()
  from public.organization_payments p
  join public.organization_members om
    on om.organization_id = p.organization_id
   and om.role = 'owner'
   and om.status = 'active'
  where
    p.status = 'pending'
    and p.due_date = current_date + 5
    and not exists (
      select 1
      from public.notifications n
      where n.related_entity_type = 'organization_payment'
        and n.related_entity_id = p.id
        and n.type = 'subscription_payment_reminder'
        and n.recipient_user_id = om.user_id
    );

  -- 2. Due date passed -> overdue
  update public.organization_payments
  set
    status = 'overdue',
    updated_at = now()
  where
    status = 'pending'
    and due_date < current_date;

  -- 3. Grace period passed and still unpaid -> suspend org
  update public.organizations o
  set
    status = 'suspended',
    updated_at = now()
  where
    o.status <> 'suspended'
    and exists (
      select 1
      from public.organization_payments p
      where p.organization_id = o.id
        and p.status in ('pending', 'overdue', 'rejected')
        and p.grace_until < current_date
    );

end;
$$;


ALTER FUNCTION "public"."process_subscription_payments"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."redeem_client_token"("p_token" "text") RETURNS TABLE("project_id" "uuid", "client_id" "uuid", "expires_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
declare
  v_token_hash text := encode(digest(p_token, 'sha256'), 'hex');
  v_row record;
begin
  select cat.*, pc.project_id as p_project_id, pc.client_id as p_client_id, pc.access_status,
         pr.status as project_status, o.status as org_status
  into v_row
  from public.client_access_tokens cat
  join public.project_clients pc on pc.id = cat.project_client_id
  join public.projects pr on pr.id = pc.project_id
  join public.organizations o on o.id = pr.organization_id
  where cat.token_hash = v_token_hash;

  if not found then
    raise exception 'invalid_token';
  end if;

  if v_row.status != 'valid' then
    raise exception 'token_%', v_row.status; -- token_expired / token_revoked
  end if;

  if v_row.expires_at < now() then
    update public.client_access_tokens set status = 'expired' where id = v_row.id;
    raise exception 'token_expired';
  end if;

  if v_row.access_status != 'active' then
    raise exception 'access_revoked';
  end if;

  if v_row.org_status != 'active' then
    raise exception 'organization_suspended';
  end if;

  insert into public.client_sessions (user_id, client_id, project_id, expires_at)
  values (auth.uid(), v_row.p_client_id, v_row.p_project_id, v_row.expires_at)
  on conflict do nothing;

  update public.client_access_tokens set last_used_at = now() where id = v_row.id;

  return query select v_row.p_project_id, v_row.p_client_id, v_row.expires_at;
end;
$$;


ALTER FUNCTION "public"."redeem_client_token"("p_token" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."respond_to_change_order"("p_change_order_id" "uuid", "p_response" "public"."change_order_response", "p_notes" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."respond_to_change_order"("p_change_order_id" "uuid", "p_response" "public"."change_order_response", "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."respond_to_decision"("p_decision_id" "uuid", "p_selected_option_id" "uuid" DEFAULT NULL::"uuid", "p_notes" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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


ALTER FUNCTION "public"."respond_to_decision"("p_decision_id" "uuid", "p_selected_option_id" "uuid", "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."revoke_client_access_token"("p_token_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'extensions'
    AS $$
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


ALTER FUNCTION "public"."revoke_client_access_token"("p_token_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."submit_organization_payment"("p_payment_id" "uuid", "p_reference" "text", "p_proof_url" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_org_id uuid;
  v_status text;
begin
  select organization_id, status
  into v_org_id, v_status
  from public.organization_payments
  where id = p_payment_id;

  if v_org_id is null then
    raise exception 'Payment not found';
  end if;

  if not is_org_owner(v_org_id) then
    raise exception 'Only organization owner can submit payment';
  end if;

  if v_status not in ('pending', 'overdue', 'rejected') then
    raise exception 'Payment cannot be submitted in current status';
  end if;

  if nullif(trim(coalesce(p_reference, '')), '') is null
     and nullif(trim(coalesce(p_proof_url, '')), '') is null then
    raise exception 'Payment reference or proof is required';
  end if;

  update public.organization_payments
  set
    status = 'submitted',
    paid_at = now(),
    payment_reference = nullif(trim(coalesce(p_reference, '')), ''),
    payment_proof_url = nullif(trim(coalesce(p_proof_url, '')), ''),
    rejection_reason = null,
    verified_by = null,
    verified_at = null,
    updated_at = now()
  where id = p_payment_id;
end;
$$;


ALTER FUNCTION "public"."submit_organization_payment"("p_payment_id" "uuid", "p_reference" "text", "p_proof_url" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."super_admin_reject_payment"("p_payment_id" "uuid", "p_reason" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can reject payments';
  end if;

  if not exists (
    select 1
    from public.organization_payments
    where id = p_payment_id
  ) then
    raise exception 'Payment not found';
  end if;

  update public.organization_payments
  set
    status = 'rejected',
    rejection_reason = p_reason,
    verified_by = auth.uid(),
    verified_at = now(),
    updated_at = now()
  where id = p_payment_id;
end;
$$;


ALTER FUNCTION "public"."super_admin_reject_payment"("p_payment_id" "uuid", "p_reason" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."super_admin_verify_payment"("p_payment_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_organization_id uuid;
  v_current_due_date date;
  v_amount numeric(12,2);
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can verify payments';
  end if;

  select
    organization_id,
    due_date,
    amount
  into
    v_organization_id,
    v_current_due_date,
    v_amount
  from public.organization_payments
  where id = p_payment_id
    and status = 'submitted'
  for update;

  if v_organization_id is null then
    raise exception 'Payment not found or not submitted';
  end if;

  update public.organization_payments
  set
    status = 'verified',
    verified_by = auth.uid(),
    verified_at = now(),
    rejection_reason = null,
    updated_at = now()
  where id = p_payment_id;

  update public.organizations
  set
    status = 'active',
    updated_at = now()
  where id = v_organization_id;

  insert into public.organization_payments (
    organization_id,
    billing_period_start,
    billing_period_end,
    amount,
    due_date,
    grace_until,
    status
  )
  values (
    v_organization_id,
    v_current_due_date,
    (v_current_due_date + interval '1 month')::date - 1,
    v_amount,
    (v_current_due_date + interval '1 month')::date,
    ((v_current_due_date + interval '1 month')::date + 5),
    'pending'
  )
  on conflict (
    organization_id,
    billing_period_start,
    billing_period_end
  )
  do nothing;
end;
$$;


ALTER FUNCTION "public"."super_admin_verify_payment"("p_payment_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_estimate_total"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_estimate_id uuid;
  v_total numeric(18,2);
BEGIN
  v_estimate_id := COALESCE(NEW.estimate_id, OLD.estimate_id);

  IF v_estimate_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT
    (SELECT COALESCE(SUM(ec.lump_sum), 0) FROM public.estimate_categories ec WHERE ec.estimate_id = v_estimate_id)
    + (SELECT COALESCE(SUM(se.amount), 0) FROM public.estimate_sqft_entries se WHERE se.estimate_id = v_estimate_id)
  INTO v_total;

  UPDATE public.estimates SET total_amount = v_total WHERE id = v_estimate_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;


ALTER FUNCTION "public"."sync_estimate_total"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_milestone_project_id"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  select project_id into new.project_id from public.phases where id = new.phase_id;
  return new;
end;
$$;


ALTER FUNCTION "public"."sync_milestone_project_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."toggle_project_visibility"("p_project_id" "uuid", "p_category" "text", "p_new_value" boolean) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
DECLARE
  v_user_id UUID;
  v_org_id UUID;
  v_old_value BOOLEAN;
  v_valid_categories TEXT[] := ARRAY[
    'progress','milestones','site_updates','photos',
    'documents','issues','decisions','change_orders','payments'
  ];
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not authenticated');
  END IF;

  SELECT organization_id INTO v_org_id
  FROM projects
  WHERE id = p_project_id;

  IF v_org_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Project not found');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM organization_members
    WHERE user_id = v_user_id
      AND organization_id = v_org_id
      AND role = 'owner'
      AND status = 'active'
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Not an owner of this project''s organization');
  END IF;

  IF p_category != ALL(v_valid_categories) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid category: ' || p_category);
  END IF;

  EXECUTE format(
    'SELECT %I FROM project_visibility_settings WHERE project_id = $1', p_category
  ) INTO v_old_value USING p_project_id;

  IF v_old_value IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Visibility settings not found');
  END IF;

  IF v_old_value = p_new_value THEN
    RETURN jsonb_build_object('success', true, 'message', 'No change needed');
  END IF;

  -- UPDATE only — trigger trg_audit_visibility_toggle handles audit_logs
  EXECUTE format(
    'UPDATE project_visibility_settings SET %I = $1, updated_at = now(), updated_by = $2 WHERE project_id = $3',
    p_category
  ) USING p_new_value, v_user_id, p_project_id;

  RETURN jsonb_build_object(
    'success', true,
    'old_value', v_old_value,
    'new_value', p_new_value
  );
END;
$_$;


ALTER FUNCTION "public"."toggle_project_visibility"("p_project_id" "uuid", "p_category" "text", "p_new_value" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_assign_estimate_number"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if NEW.estimate_number is null then
    NEW.estimate_number :=
      next_sequence_number(
        NEW.organization_id,
        'estimate'
      );
  end if;

  return NEW;
end;
$$;


ALTER FUNCTION "public"."trg_assign_estimate_number"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_assign_grn_number"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE v_org_id uuid;
BEGIN
  IF NEW.grn_number IS NULL THEN
    SELECT p.organization_id INTO v_org_id
    FROM purchase_orders po JOIN projects p ON p.id = po.project_id
    WHERE po.id = NEW.purchase_order_id;
    NEW.grn_number := next_sequence_number(v_org_id, 'grn');
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_assign_grn_number"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_assign_material_request_number"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE v_org_id uuid;
BEGIN
  IF NEW.request_number IS NULL THEN
    SELECT organization_id INTO v_org_id FROM projects WHERE id = NEW.project_id;
    NEW.request_number := next_sequence_number(v_org_id, 'material_request');
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_assign_material_request_number"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_assign_petty_cash_number"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_next integer;
BEGIN

  INSERT INTO public.project_petty_cash_sequences (
    project_id,
    current_value
  )
  VALUES (
    NEW.project_id,
    1
  )

  ON CONFLICT (project_id)
  DO UPDATE
  SET current_value =
    public.project_petty_cash_sequences.current_value + 1

  RETURNING current_value INTO v_next;


  NEW.expense_number := v_next;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_assign_petty_cash_number"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_assign_po_number"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE v_org_id uuid;
BEGIN
  IF NEW.po_number IS NULL THEN
    SELECT organization_id INTO v_org_id FROM projects WHERE id = NEW.project_id;
    NEW.po_number := next_sequence_number(v_org_id, 'purchase_order');
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_assign_po_number"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_assign_rfq_number"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE v_org_id uuid;
BEGIN
  IF NEW.rfq_number IS NULL THEN
    SELECT organization_id INTO v_org_id FROM projects WHERE id = NEW.project_id;
    NEW.rfq_number := next_sequence_number(v_org_id, 'rfq');
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_assign_rfq_number"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_boq_item_milestone_sync"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  perform public.upsert_boq_item_milestone(new.id);
  perform public.upsert_milestone_progress_for_item(new.id);
  return new;
end;
$$;


ALTER FUNCTION "public"."trg_boq_item_milestone_sync"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_boq_measurement_log_sync"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_item_id uuid;
begin
  v_item_id := coalesce(new.boq_item_id, old.boq_item_id);
  perform public.upsert_milestone_progress_for_item(v_item_id);
  return coalesce(new, old);
end;
$$;


ALTER FUNCTION "public"."trg_boq_measurement_log_sync"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_boq_section_phase_sync"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_item_id uuid;
begin
  if new.phase_id is distinct from old.phase_id then
    for v_item_id in select id from public.boq_items where section_id = new.id loop
      perform public.upsert_boq_item_milestone(v_item_id);
    end loop;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."trg_boq_section_phase_sync"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_enforce_computed_progress"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  NEW.progress_percentage := public.calculate_project_progress(NEW.id);
  return NEW;
end;
$$;


ALTER FUNCTION "public"."trg_enforce_computed_progress"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_enforce_estimate_lock"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_status public.estimate_status;
begin
  select status into v_status from public.estimates where id = coalesce(NEW.estimate_id, OLD.estimate_id);
  if v_status in ('confirmed', 'converted') then
    raise exception 'This estimate is locked. Category amounts are finalised and cannot be changed.';
  end if;
  return coalesce(NEW, OLD);
end;
$$;


ALTER FUNCTION "public"."trg_enforce_estimate_lock"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_enforce_estimate_lock_sqft"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_status public.estimate_status;
BEGIN
  SELECT status INTO v_status
  FROM public.estimates
  WHERE id = COALESCE(NEW.estimate_id, OLD.estimate_id);

  IF v_status IN ('confirmed', 'converted') THEN
    RAISE EXCEPTION 'This estimate is locked (%).', v_status;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;


ALTER FUNCTION "public"."trg_enforce_estimate_lock_sqft"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_grn_to_inventory_movement"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_org_id uuid;
  v_project_id uuid;
  v_material_id uuid;
  v_unit_cost numeric;
  v_grn_number text;
  v_vendor_name text;
BEGIN
  -- Nothing to receive — a fully damaged/zero line must not create a movement.
  IF NEW.good_quantity <= 0 THEN
    RETURN NEW;
  END IF;

  -- Resolve the material, project, org, unit cost, and vendor for this line.
  SELECT p.organization_id, po.project_id, poi.material_id, poi.unit_price, v.name
  INTO v_org_id, v_project_id, v_material_id, v_unit_cost, v_vendor_name
  FROM public.purchase_order_items poi
  JOIN public.purchase_orders po ON po.id = poi.purchase_order_id
  JOIN public.projects p ON p.id = po.project_id
  JOIN public.vendors v ON v.id = po.vendor_id
  WHERE poi.id = NEW.purchase_order_item_id;

  -- The GRN number captured as the movement reference.
  SELECT grn_number INTO v_grn_number
  FROM public.goods_receipt_notes
  WHERE id = NEW.grn_id;

  -- Single write path: perform the movement through the RPC so the ledger
  -- remains immutable and balances stay atomic.
  PERFORM public.process_inventory_movement(
    p_organization_id := v_org_id,
    p_project_id := v_project_id,
    p_material_id := v_material_id,
    p_transaction_type := 'received',
    p_quantity := NEW.good_quantity,
    p_unit_cost := v_unit_cost,
    p_reference_number := v_grn_number,
    p_supplier_name := v_vendor_name,
    p_notes := 'Auto-received from ' || v_grn_number
  );

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_grn_to_inventory_movement"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_inventory_received_to_boq"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.transaction_type <> 'received' OR NEW.quantity IS NULL OR NEW.quantity <= 0 THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.boq_material_captures (
    inventory_transaction_id, organization_id, project_id, material_id,
    quantity, source, reference_number, supplier_name
  ) VALUES (
    NEW.id, NEW.organization_id, NEW.project_id, NEW.material_id,
    NEW.quantity,
    CASE WHEN NEW.reference_number IS NOT NULL THEN 'grn' ELSE 'manual' END,
    NEW.reference_number, NEW.supplier_name
  )
  ON CONFLICT (inventory_transaction_id) DO NOTHING;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_inventory_received_to_boq"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_link_project_from_estimate"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_client_id uuid;
  v_estimate record;
begin
  if NEW.source_estimate_id is null then
    return NEW;
  end if;

  select * into v_estimate from public.estimates where id = NEW.source_estimate_id;

  if v_estimate.status <> 'confirmed' then
    raise exception 'Cannot convert an estimate that is not confirmed (current status: %)', v_estimate.status;
  end if;

  v_client_id := v_estimate.client_id;

  if v_client_id is null then
    insert into public.clients (organization_id, name, company, status)
    values (NEW.organization_id, coalesce(v_estimate.requested_by, v_estimate.client_name), v_estimate.client_name, 'active'::client_status)
    returning id into v_client_id;
  end if;

  insert into public.project_clients (project_id, client_id)
  values (NEW.id, v_client_id)
  on conflict do nothing;

  update public.estimates
  set status = 'converted'::estimate_status, converted_project_id = NEW.id, client_id = v_client_id
  where id = NEW.source_estimate_id;

  insert into public.boq_sections (project_id, category, agreed_amount, sequence)
  select NEW.id, ec.category, ec.lump_sum,
         row_number() over (order by ec.item_number, ec.category)
  from public.estimate_categories ec
  where ec.estimate_id = NEW.source_estimate_id;

  return NEW;
end;
$$;


ALTER FUNCTION "public"."trg_link_project_from_estimate"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_post_attendance_labor_cost"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_org_id uuid;
  v_wage numeric(10, 2);
  v_std_hours numeric(4, 2);
  v_ot_mult numeric(3, 2);
  v_base_cost numeric(14, 2);
  v_ot_cost numeric(14, 2);
begin
  if NEW.boq_item_id is null then
    return NEW;
  end if;

  select w.wage_per_day, p.organization_id into v_wage, v_org_id
  from workers w join projects p on p.id = NEW.project_id
  where w.id = NEW.worker_id;

  select standard_hours_per_day, overtime_rate_multiplier into v_std_hours, v_ot_mult
  from organization_labour_settings where organization_id = v_org_id;

  v_std_hours := coalesce(v_std_hours, 8);
  v_ot_mult := coalesce(v_ot_mult, 1.5);

  if NEW.hours_worked is not null and NEW.hours_worked > 0 then
    v_base_cost := round((v_wage / v_std_hours) * least(NEW.hours_worked, v_std_hours), 2);
  else
    v_base_cost := case NEW.status
      when 'present' then v_wage
      when 'half_day' then round(v_wage / 2, 2)
      else 0
    end;
  end if;

  v_ot_cost := round((v_wage / v_std_hours) * v_ot_mult * coalesce(NEW.overtime_hours, 0), 2);

  insert into public.cost_spend_entries (project_id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
  values (
    NEW.project_id,
    NEW.boq_item_id,
    v_base_cost + v_ot_cost,
    'Attendance — ' || NEW.attendance_date,
    NEW.attendance_date,
    'attendance'::cost_spend_source, NEW.id, NEW.marked_by
  );

  return NEW;
end;
$$;


ALTER FUNCTION "public"."trg_post_attendance_labor_cost"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_post_grn_cost"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_project_id uuid;
  v_boq_item_id uuid;
  v_material_name text;
  v_amount numeric(14, 2);
  v_grn_number text;
  v_received_date date;
  v_received_by uuid;
begin
  select po.project_id, mr.boq_item_id, m.name, (NEW.good_quantity * poi.unit_price)
  into v_project_id, v_boq_item_id, v_material_name, v_amount
  from purchase_order_items poi
  join purchase_orders po on po.id = poi.purchase_order_id
  left join material_requests mr on mr.id = po.material_request_id
  join materials m on m.id = poi.material_id
  where poi.id = NEW.purchase_order_item_id;

  if v_boq_item_id is null then
    return NEW;
  end if;

  select grn_number, received_date, received_by into v_grn_number, v_received_date, v_received_by
  from goods_receipt_notes where id = NEW.grn_id;

  insert into public.cost_spend_entries (project_id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by)
  values (
    v_project_id,
    v_boq_item_id,
    v_amount,
    v_grn_number || ' — ' || v_material_name || ' (' || NEW.good_quantity || ' received)',
    v_received_date,
    'procurement_grn'::cost_spend_source, NEW.id, v_received_by
  );

  return NEW;
end;
$$;


ALTER FUNCTION "public"."trg_post_grn_cost"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_post_petty_cash_cost"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  INSERT INTO public.cost_spend_entries (
    project_id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by
  )
  VALUES (
    NEW.project_id,
    NULL,
    NEW.amount,
    'Petty Cash — ' || NEW.expense_number || ' (' || NEW.category || ')',
    NEW.expense_date,
    'petty_cash'::cost_spend_source,
    NEW.id,
    NEW.recorded_by
  );
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_post_petty_cash_cost"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_prevent_material_overuse"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_item_type public.boq_item_type;
  v_agreed numeric(12,2);
  v_used_so_far numeric(12,2);
BEGIN
  SELECT item_type, agreed_quantity
  INTO v_item_type, v_agreed
  FROM public.boq_items
  WHERE id = NEW.boq_item_id;

  IF v_item_type IS DISTINCT FROM 'material'::public.boq_item_type THEN
    RETURN NEW;   -- work items: no cap enforced here
  END IF;

  SELECT coalesce(sum(quantity_measured), 0)
  INTO v_used_so_far
  FROM public.boq_measurement_logs
  WHERE boq_item_id = NEW.boq_item_id;

  IF v_used_so_far + NEW.quantity_measured > v_agreed THEN
    RAISE EXCEPTION 'Cannot log % — only % remaining against an agreed quantity of %',
      NEW.quantity_measured, (v_agreed - v_used_so_far), v_agreed;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_prevent_material_overuse"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_recalc_project_progress_from_milestones"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_project_id uuid;
begin
  v_project_id := coalesce(NEW.project_id, OLD.project_id);

  update public.projects
  set progress_percentage = public.calculate_project_progress(v_project_id)
  where id = v_project_id;

  return null; -- AFTER trigger, return value is ignored
end;
$$;


ALTER FUNCTION "public"."trg_recalc_project_progress_from_milestones"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_recompute_estimate_total"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  update public.estimates
  set total_amount = coalesce((
    select sum(lump_sum) from public.estimate_categories
    where estimate_id = coalesce(NEW.estimate_id, OLD.estimate_id)
  ), 0)
  where id = coalesce(NEW.estimate_id, OLD.estimate_id);
  return null;
end;
$$;


ALTER FUNCTION "public"."trg_recompute_estimate_total"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_recompute_po_total"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  UPDATE purchase_orders
  SET total_amount = coalesce((SELECT sum(line_total) FROM purchase_order_items WHERE purchase_order_id = coalesce(NEW.purchase_order_id, OLD.purchase_order_id)), 0)
  WHERE id = coalesce(NEW.purchase_order_id, OLD.purchase_order_id);
  RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."trg_recompute_po_total"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_recompute_quote_total"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  UPDATE rfq_quotes
  SET total_amount = coalesce((SELECT sum(line_total) FROM rfq_quote_items WHERE quote_id = coalesce(NEW.quote_id, OLD.quote_id)), 0)
  WHERE id = coalesce(NEW.quote_id, OLD.quote_id);
  RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."trg_recompute_quote_total"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_seed_estimate_categories"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  insert into public.estimate_categories (estimate_id, category)
  select NEW.id, c
  from unnest(enum_range(null::public.standard_category)) as c;
  return NEW;
end;
$$;


ALTER FUNCTION "public"."trg_seed_estimate_categories"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_sync_petty_cash_cost_entry"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN

  -- DELETE
  IF TG_OP = 'DELETE' THEN

    DELETE FROM public.cost_spend_entries
    WHERE source_type = 'petty_cash'::public.cost_spend_source
      AND source_id = OLD.id;

    RETURN OLD;


  -- UPDATE
  ELSIF TG_OP = 'UPDATE' THEN

    UPDATE public.cost_spend_entries
    SET
      amount = NEW.amount,
      note = NEW.description,
      entry_date = NEW.expense_date
    WHERE source_type = 'petty_cash'::public.cost_spend_source
      AND source_id = NEW.id;

    RETURN NEW;


  -- INSERT
  ELSE

    INSERT INTO public.cost_spend_entries (
      project_id,
      boq_item_id,
      amount,
      note,
      entry_date,
      source_type,
      source_id,
      recorded_by
    )
    VALUES (
      NEW.project_id,
      NULL,
      NEW.amount,
      NEW.description,
      NEW.expense_date,
      'petty_cash'::public.cost_spend_source,
      NEW.id,
      NEW.recorded_by
    );

    RETURN NEW;

  END IF;

END;
$$;


ALTER FUNCTION "public"."trg_sync_petty_cash_cost_entry"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_validate_boq_material_request"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_item_type public.boq_item_type;
BEGIN
  IF NEW.boq_item_id IS NOT NULL THEN
    SELECT item_type INTO v_item_type FROM public.boq_items WHERE id = NEW.boq_item_id;
    IF v_item_type IS DISTINCT FROM 'material'::public.boq_item_type THEN
      RAISE EXCEPTION 'Only material-type BOQ items can generate a material request';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_validate_boq_material_request"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_estimate_draft"("p_estimate_id" "uuid", "p_client_id" "uuid", "p_client_name" "text", "p_requested_by" "text", "p_project_name" "text", "p_project_type" "text", "p_valid_until" "date", "p_notes" "text", "p_discount_amount" numeric, "p_tax_amount" numeric, "p_items" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_estimate public.estimates%ROWTYPE;
  v_item jsonb;
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated.';
  END IF;

  SELECT *
  INTO v_estimate
  FROM public.estimates
  WHERE id = p_estimate_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Estimate not found.';
  END IF;

  IF v_estimate.status <> 'draft' THEN
    RAISE EXCEPTION 'Only draft estimates can be edited.';
  END IF;

  IF NOT (
    public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.organization_members om
      WHERE om.organization_id = v_estimate.organization_id
        AND om.user_id = v_user_id
        AND om.status::text = 'active'
        AND om.role::text = 'owner'
    )
  ) THEN
    RAISE EXCEPTION 'You do not have permission to edit this estimate.';
  END IF;

  IF trim(COALESCE(p_client_name, '')) = '' THEN
    RAISE EXCEPTION 'Client name is required.';
  END IF;

  IF trim(COALESCE(p_project_name, '')) = '' THEN
    RAISE EXCEPTION 'Project name is required.';
  END IF;

  IF p_items IS NULL
     OR jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one estimate item is required.';
  END IF;

  UPDATE public.estimates
  SET
    client_id = p_client_id,
    client_name = trim(p_client_name),
    requested_by = NULLIF(trim(COALESCE(p_requested_by, '')), ''),
    project_name = trim(p_project_name),
    project_type = NULLIF(trim(COALESCE(p_project_type, '')), ''),
    valid_until = p_valid_until,
    notes = NULLIF(trim(COALESCE(p_notes, '')), ''),
    discount_amount = GREATEST(COALESCE(p_discount_amount, 0), 0),
    tax_amount = GREATEST(COALESCE(p_tax_amount, 0), 0)
  WHERE id = p_estimate_id;

  DELETE FROM public.estimate_items
  WHERE estimate_id = p_estimate_id;

  FOR v_item IN
    SELECT value
    FROM jsonb_array_elements(p_items)
  LOOP
    IF trim(COALESCE(v_item->>'item_name', '')) = '' THEN
      RAISE EXCEPTION 'Every estimate item must have a name.';
    END IF;

    IF COALESCE((v_item->>'quantity')::numeric, 0) <= 0 THEN
      RAISE EXCEPTION 'Quantity must be greater than zero.';
    END IF;

    IF COALESCE((v_item->>'rate')::numeric, 0) < 0 THEN
      RAISE EXCEPTION 'Rate cannot be negative.';
    END IF;

    INSERT INTO public.estimate_items (
      estimate_id,
      item_name,
      category,
      description,
      quantity,
      unit,
      rate,
      sort_order
    )
    VALUES (
      p_estimate_id,
      trim(v_item->>'item_name'),
      COALESCE(NULLIF(trim(v_item->>'category'), ''), 'material'),
      NULLIF(trim(COALESCE(v_item->>'description', '')), ''),
      (v_item->>'quantity')::numeric,
      NULLIF(trim(COALESCE(v_item->>'unit', '')), ''),
      (v_item->>'rate')::numeric,
      COALESCE((v_item->>'sort_order')::integer, 0)
    );
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."update_estimate_draft"("p_estimate_id" "uuid", "p_client_id" "uuid", "p_client_name" "text", "p_requested_by" "text", "p_project_name" "text", "p_project_type" "text", "p_valid_until" "date", "p_notes" "text", "p_discount_amount" numeric, "p_tax_amount" numeric, "p_items" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."upsert_boq_item_milestone"("p_boq_item_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_item public.boq_items%rowtype;
  v_phase_id uuid;
begin
  select * into v_item from public.boq_items where id = p_boq_item_id;
  if not found then
    return;
  end if;

  if v_item.kind = 'material' then
    delete from public.milestones where boq_item_id = p_boq_item_id;
    return;
  end if;

  select coalesce(v_item.phase_id, bs.phase_id)
    into v_phase_id
    from public.boq_sections bs
   where bs.id = v_item.section_id;

  if v_phase_id is null then
    delete from public.milestones where boq_item_id = p_boq_item_id;
    return;
  end if;

  insert into public.milestones (phase_id, project_id, name, boq_item_id, sequence, weight)
  values (v_phase_id, v_item.project_id, v_item.description, v_item.id, v_item.item_number, coalesce(v_item.agreed_amount, 0))
  on conflict (boq_item_id) do update
    set phase_id   = excluded.phase_id,
        project_id = excluded.project_id,
        name       = excluded.name,
        weight     = excluded.weight,
        sequence   = excluded.sequence;
end;
$$;


ALTER FUNCTION "public"."upsert_boq_item_milestone"("p_boq_item_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."upsert_milestone_progress_for_item"("p_boq_item_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_measured numeric;
  v_agreed   numeric;
  v_progress numeric;
  v_status   milestone_status;
begin
  select agreed_quantity into v_agreed from public.boq_items where id = p_boq_item_id;
  if v_agreed is null then
    return;
  end if;

  select coalesce(sum(quantity_measured), 0) into v_measured
    from public.boq_measurement_logs
   where boq_item_id = p_boq_item_id;

  v_progress := case when v_agreed > 0 then round(v_measured / v_agreed * 100, 2) else 0 end;
  v_status   := case
                  when v_agreed > 0 and v_measured = v_agreed then 'completed'
                  when v_measured > 0 then 'in_progress'
                  else 'not_started' end;

  update public.milestones
     set progress = v_progress,
         status = v_status,
         completion_date = case when v_status = 'completed'
                                 then coalesce(completion_date, current_date)
                                else null end
   where boq_item_id = p_boq_item_id;
end;
$$;


ALTER FUNCTION "public"."upsert_milestone_progress_for_item"("p_boq_item_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."validate_phase_project_match"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_phase_project uuid;
begin
  if new.phase_id is not null then
    select project_id into v_phase_project from public.phases where id = new.phase_id;
    if v_phase_project is distinct from new.project_id then
      raise exception 'phase_id % does not belong to project %', new.phase_id, new.project_id;
    end if;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."validate_phase_project_match"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."verify_organization_payment"("p_subscription_id" "uuid", "p_verified_by" "uuid" DEFAULT NULL::"uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_subscription public.organization_subscriptions%rowtype;
  v_now timestamptz := now();
  v_next_billing_date date;
begin
  select *
  into v_subscription
  from public.organization_subscriptions
  where id = p_subscription_id
  for update;

  if not found then
    raise exception 'Subscription not found';
  end if;

  if v_subscription.verification_status <> 'submitted' then
    raise exception 'Payment is not in submitted status';
  end if;

  if v_subscription.billing_cycle = 'monthly' then
    v_next_billing_date :=
      (current_date + interval '1 month')::date;
  elsif v_subscription.billing_cycle = 'yearly' then
    v_next_billing_date :=
      (current_date + interval '1 year')::date;
  else
    raise exception 'Invalid billing cycle';
  end if;

  insert into public.organization_payment_history (
    organization_id,
    subscription_id,
    amount,
    billing_cycle,
    payment_method,
    upi_transaction_id,
    payment_status,
    paid_at,
    verified_at,
    verified_by,
    billing_date
  )
  values (
    v_subscription.organization_id,
    v_subscription.id,
    v_subscription.amount,
    v_subscription.billing_cycle,
    coalesce(v_subscription.payment_method, 'upi'),
    v_subscription.upi_transaction_id,
    'paid',
    v_now,
    v_now,
    p_verified_by,
    current_date
  );

  update public.organization_subscriptions
  set
    verification_status = 'verified',
    payment_status = 'paid',
    paid_at = v_now,
    verified_at = v_now,
    verified_by = p_verified_by,
    next_billing_date = v_next_billing_date,
    updated_at = v_now
  where id = p_subscription_id;

  update public.organizations
  set
    status = 'active',
    updated_at = v_now
  where id = v_subscription.organization_id;
end;
$$;


ALTER FUNCTION "public"."verify_organization_payment"("p_subscription_id" "uuid", "p_verified_by" "uuid") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."approval_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid",
    "entity_type" "text" NOT NULL,
    "entity_id" "uuid" NOT NULL,
    "requested_by" "uuid",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "decided_by" "uuid",
    "decided_at" timestamp with time zone,
    "decision_notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."approval_requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."audit_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid",
    "project_id" "uuid",
    "actor_type" "public"."actor_type" DEFAULT 'user'::"public"."actor_type" NOT NULL,
    "actor_user_id" "uuid",
    "actor_client_id" "uuid",
    "entity_type" "text" NOT NULL,
    "entity_id" "uuid",
    "action" "text" NOT NULL,
    "before_data" "jsonb",
    "after_data" "jsonb",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ip_address" "inet",
    "user_agent" "text"
);


ALTER TABLE "public"."audit_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."boq_capture_applications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "capture_id" "uuid" NOT NULL,
    "boq_item_id" "uuid" NOT NULL,
    "quantity" numeric(18,2) NOT NULL,
    "measurement_log_id" "uuid" NOT NULL,
    "applied_by" "uuid",
    "applied_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "inventory_transaction_id" "uuid",
    CONSTRAINT "boq_capture_applications_quantity_check" CHECK (("quantity" > (0)::numeric))
);


ALTER TABLE "public"."boq_capture_applications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."boq_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "item_number" integer NOT NULL,
    "description" "text" NOT NULL,
    "unit" "text" NOT NULL,
    "agreed_quantity" numeric(18,2) NOT NULL,
    "rate" numeric(18,2) NOT NULL,
    "material_id" "uuid",
    "phase_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "section_id" "uuid" NOT NULL,
    "item_type" "public"."boq_item_type" NOT NULL,
    "kind" "public"."boq_item_kind" NOT NULL,
    "original_cost_amount" numeric(14,2),
    "agreed_amount" numeric(30,2) GENERATED ALWAYS AS (("agreed_quantity" * "rate")) STORED,
    CONSTRAINT "boq_items_agreed_quantity_check" CHECK (("agreed_quantity" > (0)::numeric)),
    CONSTRAINT "boq_items_item_type_kind_check" CHECK (((("item_type" = 'work'::"public"."boq_item_type") AND ("kind" = ANY (ARRAY['work'::"public"."boq_item_kind", 'labour'::"public"."boq_item_kind", 'equipment_hire'::"public"."boq_item_kind"]))) OR (("item_type" = 'material'::"public"."boq_item_type") AND ("kind" = 'material'::"public"."boq_item_kind")))),
    CONSTRAINT "boq_items_rate_check" CHECK (("rate" >= (0)::numeric))
);


ALTER TABLE "public"."boq_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."cost_spend_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "boq_item_id" "uuid",
    "amount" numeric(14,2) NOT NULL,
    "note" "text",
    "entry_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "source_type" "public"."cost_spend_source" DEFAULT 'manual'::"public"."cost_spend_source" NOT NULL,
    "source_id" "uuid",
    "recorded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "project_id" "uuid" NOT NULL
);


ALTER TABLE "public"."cost_spend_entries" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."boq_item_cost_summary" AS
 SELECT "b"."id" AS "boq_item_id",
    "b"."project_id",
    "b"."agreed_amount" AS "budget",
    COALESCE("sum"("s"."amount"), (0)::numeric) AS "actual",
    ("b"."agreed_amount" - COALESCE("sum"("s"."amount"), (0)::numeric)) AS "variance",
        CASE
            WHEN ("b"."agreed_amount" > (0)::numeric) THEN "round"(((COALESCE("sum"("s"."amount"), (0)::numeric) / "b"."agreed_amount") * (100)::numeric), 1)
            ELSE (0)::numeric
        END AS "spent_percent"
   FROM ("public"."boq_items" "b"
     LEFT JOIN "public"."cost_spend_entries" "s" ON (("s"."boq_item_id" = "b"."id")))
  GROUP BY "b"."id", "b"."project_id", "b"."agreed_amount";


ALTER VIEW "public"."boq_item_cost_summary" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."boq_measurement_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "boq_item_id" "uuid" NOT NULL,
    "quantity_measured" numeric(18,2) NOT NULL,
    "note" "text",
    "logged_by" "uuid",
    "logged_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "bml_quantity_delta_check" CHECK (("quantity_measured" > (0)::numeric))
);


ALTER TABLE "public"."boq_measurement_logs" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."boq_item_current_progress" WITH ("security_invoker"='on') AS
 SELECT "boq_item_id",
    "sum"("quantity_measured") AS "measured_quantity",
    "max"("logged_at") AS "last_logged_at"
   FROM "public"."boq_measurement_logs"
  GROUP BY "boq_item_id";


ALTER VIEW "public"."boq_item_current_progress" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."boq_material_captures" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "inventory_transaction_id" "uuid" NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "project_id" "uuid" NOT NULL,
    "material_id" "uuid" NOT NULL,
    "quantity" numeric(18,2) NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "source" "text" DEFAULT 'manual'::"text" NOT NULL,
    "reference_number" "text",
    "supplier_name" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "boq_material_captures_quantity_check" CHECK (("quantity" > (0)::numeric)),
    CONSTRAINT "boq_material_captures_source_check" CHECK (("source" = ANY (ARRAY['manual'::"text", 'grn'::"text"]))),
    CONSTRAINT "boq_material_captures_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'applied'::"text", 'skipped'::"text"])))
);


ALTER TABLE "public"."boq_material_captures" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."boq_sections" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "sequence" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "category" "text" NOT NULL,
    "agreed_amount" numeric(14,2) DEFAULT 0 NOT NULL,
    "phase_id" "uuid"
);


ALTER TABLE "public"."boq_sections" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."change_orders" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "client_id" "uuid",
    "title" "text" NOT NULL,
    "description" "text",
    "cost_impact" numeric(12,2),
    "schedule_impact_days" integer,
    "status" "public"."change_order_status" DEFAULT 'draft'::"public"."change_order_status" NOT NULL,
    "created_by" "uuid",
    "client_response" "public"."change_order_response",
    "response_notes" "text",
    "responded_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."change_orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."client_access_tokens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_client_id" "uuid" NOT NULL,
    "token_hash" "text" NOT NULL,
    "status" "public"."token_status" DEFAULT 'valid'::"public"."token_status" NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "created_by" "uuid",
    "last_used_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."client_access_tokens" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."client_sessions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "client_id" "uuid" NOT NULL,
    "project_id" "uuid" NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "revoked_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."client_sessions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."clients" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "email" "public"."citext",
    "phone" "text",
    "company" "text",
    "status" "public"."client_status" DEFAULT 'active'::"public"."client_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."clients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."contractor_crew_attendance" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "crew_id" "uuid" NOT NULL,
    "attendance_date" "date" NOT NULL,
    "present_count" integer DEFAULT 0 NOT NULL,
    "overtime_hours" numeric(4,2) DEFAULT 0 NOT NULL,
    "work_note" "text",
    "phase_id" "uuid",
    "marked_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    CONSTRAINT "cca_overtime_check" CHECK (("overtime_hours" >= (0)::numeric)),
    CONSTRAINT "cca_present_count_check" CHECK (("present_count" >= 0))
);


ALTER TABLE "public"."contractor_crew_attendance" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."contractor_crew_project_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "crew_id" "uuid" NOT NULL,
    "project_id" "uuid" NOT NULL,
    "assigned_headcount" integer DEFAULT 0 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "assigned_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "unassigned_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "contractor_crew_project_assignments_assigned_headcount_check" CHECK (("assigned_headcount" >= 0))
);


ALTER TABLE "public"."contractor_crew_project_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."contractor_crews" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid",
    "company_name" "text" NOT NULL,
    "contact_person" "text",
    "contact_phone" "text",
    "contracted_headcount" integer DEFAULT 0 NOT NULL,
    "default_work_scope" "text",
    "status" "public"."crew_status" DEFAULT 'active'::"public"."crew_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    CONSTRAINT "contractor_crews_headcount_check" CHECK (("contracted_headcount" >= 0))
);


ALTER TABLE "public"."contractor_crews" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."cost_control_summary" AS
 WITH "item_spend" AS (
         SELECT "cost_spend_entries"."boq_item_id",
            "sum"("cost_spend_entries"."amount") AS "spent_amount",
            "count"(*) AS "entry_count"
           FROM "public"."cost_spend_entries"
          WHERE ("cost_spend_entries"."boq_item_id" IS NOT NULL)
          GROUP BY "cost_spend_entries"."boq_item_id"
        ), "project_spend" AS (
         SELECT "cost_spend_entries"."project_id",
            "sum"("cost_spend_entries"."amount") AS "spent_amount",
            "count"(*) AS "entry_count"
           FROM "public"."cost_spend_entries"
          WHERE ("cost_spend_entries"."boq_item_id" IS NULL)
          GROUP BY "cost_spend_entries"."project_id"
        )
 SELECT "b"."id" AS "boq_item_id",
    "b"."project_id",
    "b"."section_id",
    "b"."item_number",
    "b"."description",
    "b"."unit",
    "b"."item_type",
    "b"."kind",
    "b"."agreed_quantity",
    "b"."rate",
    "b"."agreed_amount" AS "billed_amount",
    COALESCE("b"."original_cost_amount", "b"."agreed_amount") AS "original_cost_amount",
    COALESCE("s"."spent_amount", (0)::numeric) AS "spent_amount",
    (COALESCE("b"."agreed_amount", (0)::numeric) - COALESCE("s"."spent_amount", (0)::numeric)) AS "variance",
        CASE
            WHEN (COALESCE("b"."agreed_amount", (0)::numeric) > (0)::numeric) THEN "round"(((COALESCE("s"."spent_amount", (0)::numeric) / "b"."agreed_amount") * (100)::numeric), 1)
            ELSE (0)::numeric
        END AS "spent_percent",
    "p"."measured_quantity",
    "p"."last_logged_at",
    false AS "is_project_level"
   FROM (("public"."boq_items" "b"
     LEFT JOIN "item_spend" "s" ON (("s"."boq_item_id" = "b"."id")))
     LEFT JOIN "public"."boq_item_current_progress" "p" ON (("p"."boq_item_id" = "b"."id")))
UNION ALL
 SELECT NULL::"uuid" AS "boq_item_id",
    "t"."project_id",
    NULL::"uuid" AS "section_id",
    NULL::integer AS "item_number",
    'Petty Cash'::"text" AS "description",
    NULL::"text" AS "unit",
    NULL::"public"."boq_item_type" AS "item_type",
    NULL::"public"."boq_item_kind" AS "kind",
    NULL::numeric(18,2) AS "agreed_quantity",
    NULL::numeric(18,2) AS "rate",
    NULL::numeric(30,2) AS "billed_amount",
    NULL::numeric(30,2) AS "original_cost_amount",
    "t"."spent_amount",
    NULL::numeric(30,2) AS "variance",
    NULL::numeric AS "spent_percent",
    NULL::numeric(18,2) AS "measured_quantity",
    NULL::timestamp with time zone AS "last_logged_at",
    true AS "is_project_level"
   FROM "project_spend" "t";


ALTER VIEW "public"."cost_control_summary" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."decision_options" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "decision_id" "uuid" NOT NULL,
    "label" "text" NOT NULL,
    "description" "text",
    "price_impact" numeric(12,2),
    "schedule_impact_days" integer,
    "sequence" integer DEFAULT 0 NOT NULL
);


ALTER TABLE "public"."decision_options" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."decision_responses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "decision_id" "uuid" NOT NULL,
    "selected_option_id" "uuid",
    "responded_by_client_id" "uuid" NOT NULL,
    "response_notes" "text",
    "responded_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."decision_responses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."decisions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "due_date" "date",
    "status" "public"."decision_status" DEFAULT 'draft'::"public"."decision_status" NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."decisions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."documents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "category" "public"."document_category" DEFAULT 'other'::"public"."document_category" NOT NULL,
    "file_name" "text" NOT NULL,
    "storage_path" "text" NOT NULL,
    "version" integer DEFAULT 1 NOT NULL,
    "uploaded_by" "uuid",
    "status" "public"."document_status" DEFAULT 'draft'::"public"."document_status" NOT NULL,
    "published_by" "uuid",
    "published_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."documents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."estimate_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "estimate_id" "uuid" NOT NULL,
    "category" "text" NOT NULL,
    "lump_sum" numeric(14,2) DEFAULT 0 NOT NULL,
    "item_number" integer DEFAULT 0 NOT NULL,
    CONSTRAINT "estimate_categories_lump_sum_check" CHECK (("lump_sum" >= (0)::numeric))
);


ALTER TABLE "public"."estimate_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."estimate_sqft_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "estimate_id" "uuid" NOT NULL,
    "item_number" integer NOT NULL,
    "description" "text" NOT NULL,
    "area_sqft" numeric(12,2) NOT NULL,
    "rate_per_sqft" numeric(14,2) NOT NULL,
    "amount" numeric(16,2) GENERATED ALWAYS AS (("area_sqft" * "rate_per_sqft")) STORED,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "estimate_sqft_entries_area_sqft_check" CHECK (("area_sqft" > (0)::numeric)),
    CONSTRAINT "estimate_sqft_entries_rate_per_sqft_check" CHECK (("rate_per_sqft" >= (0)::numeric))
);


ALTER TABLE "public"."estimate_sqft_entries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."estimates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "estimate_number" "text",
    "title" "text" NOT NULL,
    "client_id" "uuid",
    "client_name" "text" NOT NULL,
    "requested_by" "text",
    "project_type" "text",
    "status" "public"."estimate_status" DEFAULT 'draft'::"public"."estimate_status" NOT NULL,
    "total_amount" numeric(14,2) DEFAULT 0 NOT NULL,
    "pdf_document_url" "text",
    "shared_at" timestamp with time zone,
    "confirmed_at" timestamp with time zone,
    "converted_project_id" "uuid",
    "notes" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."estimates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."goods_receipt_notes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "purchase_order_id" "uuid" NOT NULL,
    "grn_number" "text",
    "received_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "status" "public"."grn_status" DEFAULT 'pending'::"public"."grn_status" NOT NULL,
    "notes" "text",
    "received_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."goods_receipt_notes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."grn_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "grn_id" "uuid" NOT NULL,
    "purchase_order_item_id" "uuid" NOT NULL,
    "good_quantity" numeric(12,2) DEFAULT 0 NOT NULL,
    "remarks" "text",
    CONSTRAINT "grn_items_received_check" CHECK (("good_quantity" >= (0)::numeric))
);


ALTER TABLE "public"."grn_items" OWNER TO "postgres";


COMMENT ON COLUMN "public"."grn_items"."good_quantity" IS 'Quantity received in good condition. Shortfalls are returned/received later via a separate GRN.';



CREATE TABLE IF NOT EXISTS "public"."hrm_attendance" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "employee_id" "uuid" NOT NULL,
    "attendance_date" "date" NOT NULL,
    "status" "text" NOT NULL,
    "notes" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "hrm_attendance_status_check" CHECK (("status" = ANY (ARRAY['present'::"text", 'half_day'::"text", 'absent'::"text", 'leave'::"text"])))
);


ALTER TABLE "public"."hrm_attendance" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hrm_employee_sequences" (
    "organization_id" "uuid" NOT NULL,
    "prefix" "text" DEFAULT 'EMP'::"text" NOT NULL,
    "current_value" integer DEFAULT 0 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."hrm_employee_sequences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hrm_employees" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "employee_number" "text" NOT NULL,
    "name" "text" NOT NULL,
    "designation" "text" NOT NULL,
    "gender" "text" DEFAULT 'male'::"text" NOT NULL,
    "date_of_birth" "date" NOT NULL,
    "phone" "text" NOT NULL,
    "email" "text",
    "date_of_joining" "date" NOT NULL,
    "current_salary" numeric(12,2) DEFAULT 0 NOT NULL,
    "experience" "text",
    "has_degree" boolean DEFAULT false NOT NULL,
    "degree_name" "text",
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "last_working_date" "date",
    "leaving_reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "hrm_employees_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'former'::"text"])))
);


ALTER TABLE "public"."hrm_employees" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hrm_employment_periods" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "employee_id" "uuid" NOT NULL,
    "period_number" integer DEFAULT 1 NOT NULL,
    "joining_date" "date" NOT NULL,
    "last_working_date" "date",
    "designation" "text" NOT NULL,
    "initial_salary" numeric(12,2) DEFAULT 0 NOT NULL,
    "leaving_reason" "text",
    "is_current" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."hrm_employment_periods" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hrm_leaves" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "employee_id" "uuid" NOT NULL,
    "start_date" "date" NOT NULL,
    "end_date" "date" NOT NULL,
    "leave_type" "text" NOT NULL,
    "is_paid" boolean DEFAULT true NOT NULL,
    "reason" "text",
    "status" "text" DEFAULT 'approved'::"text" NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "hrm_leaves_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."hrm_leaves" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hrm_payroll_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "payroll_id" "uuid" NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "employee_id" "uuid" NOT NULL,
    "payroll_month" "text" NOT NULL,
    "employee_name" "text" NOT NULL,
    "employee_number" "text" NOT NULL,
    "designation" "text" NOT NULL,
    "base_monthly_salary" numeric(12,2) NOT NULL,
    "calculation_method" "text" NOT NULL,
    "divisor_days" numeric(6,2) NOT NULL,
    "daily_rate" numeric(12,4) NOT NULL,
    "eligible_calendar_days" integer DEFAULT 0 NOT NULL,
    "eligible_working_days" integer DEFAULT 0 NOT NULL,
    "present_days" numeric(6,2) DEFAULT 0 NOT NULL,
    "half_days" numeric(6,2) DEFAULT 0 NOT NULL,
    "paid_leave_days" numeric(6,2) DEFAULT 0 NOT NULL,
    "unpaid_leave_days" numeric(6,2) DEFAULT 0 NOT NULL,
    "absent_days" numeric(6,2) DEFAULT 0 NOT NULL,
    "payable_units" numeric(6,2) DEFAULT 0 NOT NULL,
    "gross_salary" numeric(12,2) DEFAULT 0 NOT NULL,
    "deductions" numeric(12,2) DEFAULT 0 NOT NULL,
    "net_salary" numeric(12,2) DEFAULT 0 NOT NULL,
    "attendance_percentage" numeric(5,2) DEFAULT 0 NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "payment_reference" "text",
    "payment_date" "date",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "hrm_payroll_items_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'paid'::"text"])))
);


ALTER TABLE "public"."hrm_payroll_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hrm_payrolls" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "payroll_month" "text" NOT NULL,
    "calculation_method" "text" NOT NULL,
    "total_days_in_month" integer NOT NULL,
    "configured_working_days" integer NOT NULL,
    "total_amount" numeric(14,2) DEFAULT 0 NOT NULL,
    "total_employees" integer DEFAULT 0 NOT NULL,
    "status" "text" DEFAULT 'generated'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "hrm_payrolls_calculation_method_check" CHECK (("calculation_method" = ANY (ARRAY['calendar_days'::"text", 'working_days'::"text"]))),
    CONSTRAINT "hrm_payrolls_status_check" CHECK (("status" = ANY (ARRAY['generated'::"text", 'reviewed'::"text", 'approved'::"text", 'paid'::"text"])))
);


ALTER TABLE "public"."hrm_payrolls" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hrm_salary_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "employee_id" "uuid" NOT NULL,
    "effective_from" "date" NOT NULL,
    "monthly_salary" numeric(12,2) NOT NULL,
    "designation" "text" NOT NULL,
    "remarks" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."hrm_salary_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hrm_settings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "working_days_schedule" "jsonb" DEFAULT '{"fri": true, "mon": true, "sat": true, "sun": false, "thu": true, "tue": true, "wed": true}'::"jsonb" NOT NULL,
    "monthly_working_days_override" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "salary_calculation_method" "text" DEFAULT 'calendar_days'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "hrm_settings_salary_calculation_method_check" CHECK (("salary_calculation_method" = ANY (ARRAY['calendar_days'::"text", 'working_days'::"text"])))
);


ALTER TABLE "public"."hrm_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."inventory_transactions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "project_id" "uuid" NOT NULL,
    "material_id" "uuid" NOT NULL,
    "transaction_number" "text" NOT NULL,
    "transaction_type" "text" NOT NULL,
    "quantity" numeric(14,4) NOT NULL,
    "unit_cost" numeric(14,2),
    "total_cost" numeric(14,2),
    "balance_after" numeric(14,4) NOT NULL,
    "reference_number" "text",
    "supplier_name" "text",
    "contractor_crew_id" "uuid",
    "worker_id" "uuid",
    "task_id" "uuid",
    "phase_id" "uuid",
    "issued_to_name" "text",
    "original_transaction_id" "uuid",
    "material_request_id" "uuid",
    "notes" "text",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "chk_txn_balance_after" CHECK (("balance_after" >= (0)::numeric)),
    CONSTRAINT "chk_txn_costs" CHECK (((("unit_cost" IS NULL) OR ("unit_cost" >= (0)::numeric)) AND (("total_cost" IS NULL) OR ("total_cost" >= (0)::numeric)))),
    CONSTRAINT "chk_txn_quantity" CHECK (("quantity" > (0)::numeric)),
    CONSTRAINT "chk_txn_recipient_exclusivity" CHECK ((("contractor_crew_id" IS NULL) OR ("worker_id" IS NULL))),
    CONSTRAINT "chk_txn_type" CHECK (("transaction_type" = ANY (ARRAY['received'::"text", 'issued'::"text", 'returned'::"text"])))
);


ALTER TABLE "public"."inventory_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."issues" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "priority" "public"."priority_level" DEFAULT 'medium'::"public"."priority_level" NOT NULL,
    "status" "public"."issue_status" DEFAULT 'open'::"public"."issue_status" NOT NULL,
    "reporter_id" "uuid",
    "assignee_id" "uuid",
    "due_date" "date",
    "resolution_notes" "text",
    "client_visible" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."issues" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."material_request_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "material_request_id" "uuid" NOT NULL,
    "material_id" "uuid" NOT NULL,
    "quantity" numeric(12,2) NOT NULL,
    "unit" "text" NOT NULL,
    CONSTRAINT "mri_quantity_check" CHECK (("quantity" > (0)::numeric))
);


ALTER TABLE "public"."material_request_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."material_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "request_number" "text",
    "procurement_path" "public"."procurement_path" NOT NULL,
    "status" "public"."material_request_status" DEFAULT 'pending'::"public"."material_request_status" NOT NULL,
    "urgency" "public"."priority_level" DEFAULT 'medium'::"public"."priority_level" NOT NULL,
    "required_by" "date",
    "notes" "text",
    "requested_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "boq_item_id" "uuid",
    "preferred_vendor_id" "uuid"
);


ALTER TABLE "public"."material_requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."materials" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "item_code" "text" NOT NULL,
    "name" "text" NOT NULL,
    "category" "text" NOT NULL,
    "unit_of_measure" "text" NOT NULL,
    "description" "text",
    "standard_unit_cost" numeric(14,2),
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "preferred_vendor_id" "uuid",
    CONSTRAINT "chk_materials_cost" CHECK ((("standard_unit_cost" IS NULL) OR ("standard_unit_cost" >= (0)::numeric)))
);


ALTER TABLE "public"."materials" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."media" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "related_entity_type" "public"."media_entity_type" NOT NULL,
    "related_entity_id" "uuid",
    "storage_path" "text" NOT NULL,
    "file_name" "text" NOT NULL,
    "mime_type" "text",
    "caption" "text",
    "uploaded_by" "uuid",
    "captured_at" timestamp with time zone,
    "latitude" numeric(9,6),
    "longitude" numeric(9,6),
    "visibility" "public"."visibility_state" DEFAULT 'internal'::"public"."visibility_state" NOT NULL,
    "hidden_from_client" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."media" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."media_documents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "mime_type" "text",
    "file_size" bigint,
    "storage_path" "text" NOT NULL,
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."media_documents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."media_folders" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."media_folders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."media_photos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "folder_id" "uuid",
    "caption" "text",
    "storage_path" "text" NOT NULL,
    "mime_type" "text",
    "width" integer,
    "height" integer,
    "original_size" bigint,
    "compressed_size" bigint,
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."media_photos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."milestones" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "phase_id" "uuid" NOT NULL,
    "project_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "status" "public"."milestone_status" DEFAULT 'not_started'::"public"."milestone_status" NOT NULL,
    "start_date" "date",
    "target_date" "date",
    "completion_date" "date",
    "progress" numeric(5,2) DEFAULT 0 NOT NULL,
    "weight" numeric(6,2) DEFAULT 1 NOT NULL,
    "sequence" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "boq_item_id" "uuid",
    "end_date" "date",
    "source" "text" GENERATED ALWAYS AS (
CASE
    WHEN ("boq_item_id" IS NOT NULL) THEN 'boq'::"text"
    ELSE 'manual'::"text"
END) STORED,
    CONSTRAINT "milestones_weight_check" CHECK (("weight" >= (0)::numeric))
);


ALTER TABLE "public"."milestones" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."modules" (
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "category" "text" NOT NULL,
    "scope" "text" NOT NULL,
    "requires_modules" "text"[] DEFAULT '{}'::"text"[],
    "is_addon" boolean DEFAULT false
);


ALTER TABLE "public"."modules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "project_id" "uuid",
    "recipient_type" "public"."notification_recipient_type" NOT NULL,
    "recipient_user_id" "uuid",
    "recipient_client_id" "uuid",
    "type" "text" NOT NULL,
    "title" "text" NOT NULL,
    "body" "text",
    "related_entity_type" "text",
    "related_entity_id" "uuid",
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "notifications_check" CHECK (((("recipient_type" = ANY (ARRAY['owner'::"public"."notification_recipient_type", 'site_engineer'::"public"."notification_recipient_type"])) AND ("recipient_user_id" IS NOT NULL) AND ("recipient_client_id" IS NULL)) OR (("recipient_type" = 'client'::"public"."notification_recipient_type") AND ("recipient_client_id" IS NOT NULL) AND ("recipient_user_id" IS NULL))))
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."org_sequences" (
    "organization_id" "uuid" NOT NULL,
    "sequence_type" "text" NOT NULL,
    "current_value" integer DEFAULT 0 NOT NULL,
    "prefix" "text" NOT NULL
);


ALTER TABLE "public"."org_sequences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_features" (
    "organization_id" "uuid" NOT NULL,
    "site_updates" boolean DEFAULT true NOT NULL,
    "documents" boolean DEFAULT true NOT NULL,
    "client_decisions" boolean DEFAULT true NOT NULL,
    "change_orders" boolean DEFAULT true NOT NULL,
    "payments" boolean DEFAULT false NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."organization_features" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_labour_settings" (
    "organization_id" "uuid" NOT NULL,
    "standard_hours_per_day" numeric(4,2) DEFAULT 8 NOT NULL,
    "overtime_rate_multiplier" numeric(3,2) DEFAULT 1.5 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."organization_labour_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "public"."org_role" NOT NULL,
    "status" "public"."client_status" DEFAULT 'active'::"public"."client_status" NOT NULL,
    "invited_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."organization_members" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_modules" (
    "organization_id" "uuid" NOT NULL,
    "module_key" "text" NOT NULL,
    "enabled" boolean DEFAULT false,
    "enabled_at" timestamp with time zone,
    "enabled_by" "uuid"
);


ALTER TABLE "public"."organization_modules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_payment_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "subscription_id" "uuid",
    "amount" numeric(10,2) NOT NULL,
    "billing_cycle" "text" NOT NULL,
    "payment_method" "text" DEFAULT 'upi'::"text" NOT NULL,
    "upi_transaction_id" "text",
    "payment_status" "text" DEFAULT 'paid'::"text" NOT NULL,
    "paid_at" timestamp with time zone,
    "verified_at" timestamp with time zone,
    "verified_by" "uuid",
    "billing_date" "date",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "organization_payment_history_billing_cycle_check" CHECK (("billing_cycle" = ANY (ARRAY['monthly'::"text", 'yearly'::"text"]))),
    CONSTRAINT "organization_payment_history_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['upi'::"text", 'bank_transfer'::"text", 'card'::"text", 'payment_gateway'::"text"]))),
    CONSTRAINT "organization_payment_history_payment_status_check" CHECK (("payment_status" = ANY (ARRAY['paid'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."organization_payment_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_payments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "billing_period_start" "date" NOT NULL,
    "billing_period_end" "date" NOT NULL,
    "amount" numeric(12,2) DEFAULT 1000.00 NOT NULL,
    "due_date" "date" NOT NULL,
    "grace_until" "date" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "paid_at" timestamp with time zone,
    "payment_reference" "text",
    "payment_proof_url" "text",
    "verified_by" "uuid",
    "verified_at" timestamp with time zone,
    "rejection_reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "organization_payments_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'submitted'::"text", 'verified'::"text", 'rejected'::"text", 'overdue'::"text"])))
);


ALTER TABLE "public"."organization_payments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_subscriptions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "plan_name" "text" NOT NULL,
    "billing_cycle" "text" NOT NULL,
    "amount" numeric(10,2) DEFAULT 0 NOT NULL,
    "payment_method" "text",
    "payment_status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "due_date" "date",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "grace_period_days" integer DEFAULT 5 NOT NULL,
    "paid_at" timestamp with time zone,
    "next_billing_date" "date",
    "upi_transaction_id" "text",
    "payment_proof_url" "text",
    "verification_status" "text" DEFAULT 'not_submitted'::"text" NOT NULL,
    "verified_at" timestamp with time zone,
    "verified_by" "uuid",
    CONSTRAINT "organization_subscriptions_billing_cycle_check" CHECK (("billing_cycle" = ANY (ARRAY['monthly'::"text", 'yearly'::"text"]))),
    CONSTRAINT "organization_subscriptions_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['upi'::"text", 'bank_transfer'::"text", 'card'::"text", 'payment_gateway'::"text"]))),
    CONSTRAINT "organization_subscriptions_payment_status_check" CHECK (("payment_status" = ANY (ARRAY['trial'::"text", 'pending'::"text", 'paid'::"text", 'overdue'::"text"]))),
    CONSTRAINT "organization_subscriptions_verification_status_check" CHECK (("verification_status" = ANY (ARRAY['not_submitted'::"text", 'submitted'::"text", 'verified'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."organization_subscriptions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organizations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "contact_email" "public"."citext",
    "contact_phone" "text",
    "status" "public"."org_status" DEFAULT 'active'::"public"."org_status" NOT NULL,
    "branding" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "website" "text",
    "gstin" "text",
    "pan" "text",
    "registered_address" "text",
    "logo_url" "text",
    "letterhead_url" "text",
    "document_header_preference" "text" DEFAULT 'logo'::"text" NOT NULL,
    CONSTRAINT "chk_organizations_document_header_preference" CHECK (("document_header_preference" = ANY (ARRAY['logo'::"text", 'letterhead'::"text"])))
);


ALTER TABLE "public"."organizations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_settings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "account_name" "text",
    "bank_name" "text",
    "account_number" "text",
    "ifsc_code" "text",
    "upi_id" "text",
    "payment_gateway" "text",
    "gateway_account_id" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."payment_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."petty_cash_expenses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "expense_number" integer,
    "expense_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "category" "public"."petty_cash_category" NOT NULL,
    "description" "text" NOT NULL,
    "amount" numeric(12,2) NOT NULL,
    "paid_by" "text",
    "recorded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "pce_amount_check" CHECK (("amount" > (0)::numeric))
);


ALTER TABLE "public"."petty_cash_expenses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."phases" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "sequence" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."phases" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."procurement" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "request_number" "text",
    "procurement_path" "text" DEFAULT 'full_sourcing'::"text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "urgency" "text" DEFAULT 'medium'::"text" NOT NULL,
    "required_by" "text",
    "notes" "text",
    "requested_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."procurement" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "full_name" "text" NOT NULL,
    "email" "public"."citext" NOT NULL,
    "phone" "text",
    "avatar_url" "text",
    "is_super_admin" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON COLUMN "public"."profiles"."is_super_admin" IS 'Platform admin flag. Not tied to any organization. Super Admin manages orgs/features, never construction data directly.';



CREATE TABLE IF NOT EXISTS "public"."project_clients" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "client_id" "uuid" NOT NULL,
    "access_status" "public"."project_client_access_status" DEFAULT 'active'::"public"."project_client_access_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."project_clients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."project_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "status" "public"."client_status" DEFAULT 'active'::"public"."client_status" NOT NULL,
    "assigned_by" "uuid",
    "assigned_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."project_members" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."project_petty_cash_sequences" (
    "project_id" "uuid" NOT NULL,
    "current_value" integer DEFAULT 0 NOT NULL
);


ALTER TABLE "public"."project_petty_cash_sequences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."project_visibility_settings" (
    "project_id" "uuid" NOT NULL,
    "progress" boolean DEFAULT true NOT NULL,
    "milestones" boolean DEFAULT true NOT NULL,
    "site_updates" boolean DEFAULT true NOT NULL,
    "photos" boolean DEFAULT true NOT NULL,
    "documents" boolean DEFAULT true NOT NULL,
    "issues" boolean DEFAULT true NOT NULL,
    "decisions" boolean DEFAULT true NOT NULL,
    "change_orders" boolean DEFAULT true NOT NULL,
    "payments" boolean DEFAULT false NOT NULL,
    "updated_by" "uuid",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."project_visibility_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."projects" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "description" "text",
    "address" "text",
    "start_date" "date",
    "target_completion_date" "date",
    "status" "public"."project_status" DEFAULT 'planning'::"public"."project_status" NOT NULL,
    "progress_percentage" numeric(5,2) DEFAULT 0 NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "project_type" "text",
    "budget" numeric(14,2),
    "manager_name" "text",
    "floor_count" integer,
    "labour_model" "public"."labour_model_type",
    "source_estimate_id" "uuid",
    CONSTRAINT "projects_budget_check" CHECK ((("budget" IS NULL) OR ("budget" >= (0)::numeric))),
    CONSTRAINT "projects_floor_count_check" CHECK ((("floor_count" IS NULL) OR ("floor_count" >= 0))),
    CONSTRAINT "projects_progress_percentage_check" CHECK ((("progress_percentage" >= (0)::numeric) AND ("progress_percentage" <= (100)::numeric)))
);


ALTER TABLE "public"."projects" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."purchase_order_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "purchase_order_id" "uuid" NOT NULL,
    "material_id" "uuid" NOT NULL,
    "material_request_item_id" "uuid",
    "quantity" numeric(12,2) NOT NULL,
    "unit" "text" NOT NULL,
    "unit_price" numeric(12,2) DEFAULT 0 NOT NULL,
    "line_total" numeric(14,2) DEFAULT 0 NOT NULL,
    CONSTRAINT "poi_quantity_check" CHECK (("quantity" > (0)::numeric)),
    CONSTRAINT "poi_unit_price_check" CHECK (("unit_price" >= (0)::numeric))
);


ALTER TABLE "public"."purchase_order_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."purchase_orders" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "vendor_id" "uuid" NOT NULL,
    "po_number" "text",
    "source" "public"."purchase_order_source" DEFAULT 'direct'::"public"."purchase_order_source" NOT NULL,
    "material_request_id" "uuid",
    "rfq_id" "uuid",
    "rfq_quote_id" "uuid",
    "status" "public"."purchase_order_status" DEFAULT 'pending'::"public"."purchase_order_status" NOT NULL,
    "expected_delivery_date" "date",
    "total_amount" numeric(14,2) DEFAULT 0 NOT NULL,
    "notes" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "grn_status" "text" DEFAULT 'not_received'::"text" NOT NULL,
    "invoice_status" "public"."invoice_status" DEFAULT 'unpaid'::"public"."invoice_status" NOT NULL,
    "discount_amount" numeric DEFAULT 0 NOT NULL,
    CONSTRAINT "purchase_orders_discount_amount_check" CHECK (("discount_amount" >= (0)::numeric)),
    CONSTRAINT "purchase_orders_grn_status_check" CHECK (("grn_status" = ANY (ARRAY['not_received'::"text", 'partially_received'::"text", 'received'::"text"])))
);


ALTER TABLE "public"."purchase_orders" OWNER TO "postgres";


COMMENT ON COLUMN "public"."purchase_orders"."grn_status" IS 'Goods-received rollup: auto-updated from GRN items, can be overridden manually.';



COMMENT ON COLUMN "public"."purchase_orders"."invoice_status" IS 'Payment rollup: auto-updated from vendor invoice amounts, can be overridden manually.';



CREATE TABLE IF NOT EXISTS "public"."rfq_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "rfq_id" "uuid" NOT NULL,
    "material_id" "uuid" NOT NULL,
    "quantity" numeric(12,2) NOT NULL,
    "unit" "text" NOT NULL,
    CONSTRAINT "rfq_items_quantity_check" CHECK (("quantity" > (0)::numeric))
);


ALTER TABLE "public"."rfq_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rfq_quote_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "quote_id" "uuid" NOT NULL,
    "rfq_item_id" "uuid" NOT NULL,
    "unit_price" numeric(12,2) DEFAULT 0 NOT NULL,
    "line_total" numeric(14,2) DEFAULT 0 NOT NULL,
    "bill_price" numeric(14,2),
    CONSTRAINT "rqi_unit_price_check" CHECK (("unit_price" >= (0)::numeric))
);


ALTER TABLE "public"."rfq_quote_items" OWNER TO "postgres";


COMMENT ON COLUMN "public"."rfq_quote_items"."bill_price" IS 'Per-unit price billed to the client (defaults to unit_price). Difference vs unit_price x quantity = builder profit.';



CREATE TABLE IF NOT EXISTS "public"."rfq_quotes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "rfq_id" "uuid" NOT NULL,
    "vendor_id" "uuid" NOT NULL,
    "total_amount" numeric(14,2) DEFAULT 0 NOT NULL,
    "valid_until" "date",
    "notes" "text",
    "submitted_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "entered_by" "uuid",
    "discount_amount" numeric DEFAULT 0 NOT NULL,
    CONSTRAINT "rfq_quotes_discount_amount_check" CHECK (("discount_amount" >= (0)::numeric))
);


ALTER TABLE "public"."rfq_quotes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rfq_vendor_invitations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "rfq_id" "uuid" NOT NULL,
    "vendor_id" "uuid" NOT NULL,
    "status" "public"."rfq_invitation_status" DEFAULT 'invited'::"public"."rfq_invitation_status" NOT NULL,
    "invited_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."rfq_vendor_invitations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rfqs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "material_request_id" "uuid",
    "rfq_number" "text",
    "title" "text" NOT NULL,
    "status" "public"."rfq_status" DEFAULT 'open'::"public"."rfq_status" NOT NULL,
    "urgency" "public"."priority_level" DEFAULT 'medium'::"public"."priority_level" NOT NULL,
    "quote_due_date" "date",
    "notes" "text",
    "requested_by" "uuid",
    "awarded_quote_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."rfqs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."site_inventory" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "project_id" "uuid" NOT NULL,
    "material_id" "uuid" NOT NULL,
    "quantity_on_hand" numeric(14,4) DEFAULT 0.0000 NOT NULL,
    "minimum_stock_level" numeric(14,4) DEFAULT 0.0000 NOT NULL,
    "reorder_quantity" numeric(14,4),
    "storage_location" "text",
    "last_received_at" timestamp with time zone,
    "last_issued_at" timestamp with time zone,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "chk_site_inventory_min" CHECK (("minimum_stock_level" >= (0)::numeric)),
    CONSTRAINT "chk_site_inventory_qty" CHECK (("quantity_on_hand" >= (0)::numeric))
);


ALTER TABLE "public"."site_inventory" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."site_updates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "author_id" "uuid" NOT NULL,
    "update_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "summary" "text",
    "work_completed" "text",
    "work_in_progress" "text",
    "issues_text" "text",
    "delays" "text",
    "weather" "text",
    "worker_count" integer,
    "status" "public"."site_update_status" DEFAULT 'draft'::"public"."site_update_status" NOT NULL,
    "submitted_at" timestamp with time zone,
    "hidden_from_client" boolean DEFAULT false NOT NULL,
    "last_edited_by" "uuid",
    "last_edited_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."site_updates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."staff_module_permissions" (
    "organization_member_id" "uuid" NOT NULL,
    "module_key" "text" NOT NULL,
    "can_view" boolean DEFAULT false,
    "can_create" boolean DEFAULT false,
    "can_edit" boolean DEFAULT false,
    "can_approve" boolean DEFAULT false
);


ALTER TABLE "public"."staff_module_permissions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tasks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "project_id" "uuid" NOT NULL,
    "phase_id" "uuid",
    "milestone_id" "uuid",
    "title" "text" NOT NULL,
    "description" "text",
    "assignee_id" "uuid",
    "priority" "public"."priority_level" DEFAULT 'medium'::"public"."priority_level" NOT NULL,
    "status" "public"."task_status" DEFAULT 'todo'::"public"."task_status" NOT NULL,
    "due_date" "date",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."tasks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."vendor_invoices" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "purchase_order_id" "uuid" NOT NULL,
    "vendor_id" "uuid" NOT NULL,
    "invoice_number" "text" NOT NULL,
    "invoice_date" "date" NOT NULL,
    "amount" numeric(14,2) NOT NULL,
    "due_date" "date",
    "paid_amount" numeric(14,2) DEFAULT 0 NOT NULL,
    "outstanding_amount" numeric(14,2) GENERATED ALWAYS AS (("amount" - "paid_amount")) STORED,
    "status" "public"."invoice_status" DEFAULT 'unpaid'::"public"."invoice_status" NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "vi_amount_check" CHECK (("amount" >= (0)::numeric)),
    CONSTRAINT "vi_paid_check" CHECK ((("paid_amount" >= (0)::numeric) AND ("paid_amount" <= "amount")))
);


ALTER TABLE "public"."vendor_invoices" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."vendor_ledger_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "vendor_id" "uuid" NOT NULL,
    "entry_type" "text" NOT NULL,
    "entry_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "particulars" "text" NOT NULL,
    "amount" numeric(12,2) NOT NULL,
    "mode" "text",
    "reference_number" "text" NOT NULL,
    "vendor_payment_id" "uuid",
    "purchase_order_id" "uuid",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "applies_to_entry_id" "uuid",
    "project_id" "uuid",
    "boq_item_id" "uuid",
    "entry_subtype" "text",
    "quantity" numeric,
    "unit_rate" numeric,
    "return_reason" "text",
    CONSTRAINT "vendor_ledger_entries_amount_check" CHECK (("amount" > (0)::numeric)),
    CONSTRAINT "vendor_ledger_entries_entry_subtype_check" CHECK (("entry_subtype" = ANY (ARRAY['purchase'::"text", 'payment'::"text", 'purchase_return'::"text"]))),
    CONSTRAINT "vendor_ledger_entries_entry_type_check" CHECK (("entry_type" = ANY (ARRAY['debit'::"text", 'credit'::"text"])))
);


ALTER TABLE "public"."vendor_ledger_entries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."vendor_payments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "vendor_id" "uuid" NOT NULL,
    "vendor_invoice_id" "uuid",
    "purchase_order_id" "uuid",
    "payment_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "amount" numeric(12,2) NOT NULL,
    "payment_method" "text" NOT NULL,
    "reference_number" "text",
    "notes" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "vendor_payments_amount_check" CHECK (("amount" > (0)::numeric))
);


ALTER TABLE "public"."vendor_payments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."vendors" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "vendor_code" "text",
    "name" "text" NOT NULL,
    "category" "text",
    "contact_person" "text",
    "contact_email" "text",
    "contact_phone" "text",
    "gstin" "text",
    "rating" numeric(2,1),
    "status" "public"."catalog_item_status" DEFAULT 'active'::"public"."catalog_item_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "address" "text",
    "payment_terms" "text",
    CONSTRAINT "vendors_rating_check" CHECK ((("rating" IS NULL) OR (("rating" >= (0)::numeric) AND ("rating" <= (5)::numeric))))
);


ALTER TABLE "public"."vendors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."worker_attendance" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "worker_id" "uuid" NOT NULL,
    "project_id" "uuid" NOT NULL,
    "phase_id" "uuid",
    "attendance_date" "date" NOT NULL,
    "status" "public"."attendance_mark" DEFAULT 'present'::"public"."attendance_mark" NOT NULL,
    "hours_worked" numeric(4,2),
    "overtime_hours" numeric(4,2) DEFAULT 0 NOT NULL,
    "marked_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "boq_item_id" "uuid",
    CONSTRAINT "worker_attendance_overtime_check" CHECK (("overtime_hours" >= (0)::numeric))
);


ALTER TABLE "public"."worker_attendance" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."worker_project_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "worker_id" "uuid" NOT NULL,
    "project_id" "uuid" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "assigned_at" "date" DEFAULT CURRENT_DATE NOT NULL,
    "unassigned_at" "date"
);


ALTER TABLE "public"."worker_project_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."workers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "worker_code" "text" NOT NULL,
    "full_name" "text" NOT NULL,
    "trade" "text" NOT NULL,
    "trade_category" "text",
    "wage_per_day" numeric(10,2) DEFAULT 0 NOT NULL,
    "phone" "text",
    "status" "public"."worker_status" DEFAULT 'active'::"public"."worker_status" NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "aadhaar_number" "text",
    CONSTRAINT "chk_workers_aadhaar_format" CHECK ((("aadhaar_number" IS NULL) OR ("aadhaar_number" ~ '^\d{12}$'::"text"))),
    CONSTRAINT "workers_wage_per_day_check" CHECK (("wage_per_day" >= (0)::numeric))
);


ALTER TABLE "public"."workers" OWNER TO "postgres";


ALTER TABLE ONLY "public"."approval_requests"
    ADD CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."boq_capture_applications"
    ADD CONSTRAINT "boq_capture_applications_measurement_log_id_key" UNIQUE ("measurement_log_id");



ALTER TABLE ONLY "public"."boq_capture_applications"
    ADD CONSTRAINT "boq_capture_applications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."boq_items"
    ADD CONSTRAINT "boq_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."boq_items"
    ADD CONSTRAINT "boq_items_unique_number" UNIQUE ("project_id", "item_number");



ALTER TABLE ONLY "public"."boq_material_captures"
    ADD CONSTRAINT "boq_material_captures_inventory_transaction_id_key" UNIQUE ("inventory_transaction_id");



ALTER TABLE ONLY "public"."boq_material_captures"
    ADD CONSTRAINT "boq_material_captures_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."boq_measurement_logs"
    ADD CONSTRAINT "boq_measurement_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."boq_sections"
    ADD CONSTRAINT "boq_sections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."boq_sections"
    ADD CONSTRAINT "boq_sections_unique_category" UNIQUE ("project_id", "category");



ALTER TABLE ONLY "public"."change_orders"
    ADD CONSTRAINT "change_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."client_access_tokens"
    ADD CONSTRAINT "client_access_tokens_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."client_access_tokens"
    ADD CONSTRAINT "client_access_tokens_token_hash_key" UNIQUE ("token_hash");



ALTER TABLE ONLY "public"."client_sessions"
    ADD CONSTRAINT "client_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."clients"
    ADD CONSTRAINT "clients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."contractor_crew_attendance"
    ADD CONSTRAINT "contractor_crew_attendance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."contractor_crew_project_assignments"
    ADD CONSTRAINT "contractor_crew_project_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."contractor_crews"
    ADD CONSTRAINT "contractor_crews_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cost_spend_entries"
    ADD CONSTRAINT "cost_spend_entries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."decision_options"
    ADD CONSTRAINT "decision_options_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."decision_responses"
    ADD CONSTRAINT "decision_responses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."decisions"
    ADD CONSTRAINT "decisions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."estimate_categories"
    ADD CONSTRAINT "estimate_categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."estimate_categories"
    ADD CONSTRAINT "estimate_categories_unique" UNIQUE ("estimate_id", "category");



ALTER TABLE ONLY "public"."estimate_sqft_entries"
    ADD CONSTRAINT "estimate_sqft_entries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."estimates"
    ADD CONSTRAINT "estimates_number_key" UNIQUE ("estimate_number");



ALTER TABLE ONLY "public"."estimates"
    ADD CONSTRAINT "estimates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."grn_items"
    ADD CONSTRAINT "grn_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."goods_receipt_notes"
    ADD CONSTRAINT "grn_number_key" UNIQUE ("grn_number");



ALTER TABLE ONLY "public"."goods_receipt_notes"
    ADD CONSTRAINT "grn_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_attendance"
    ADD CONSTRAINT "hrm_attendance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_employee_sequences"
    ADD CONSTRAINT "hrm_employee_sequences_pkey" PRIMARY KEY ("organization_id");



ALTER TABLE ONLY "public"."hrm_employees"
    ADD CONSTRAINT "hrm_employees_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_employment_periods"
    ADD CONSTRAINT "hrm_employment_periods_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_leaves"
    ADD CONSTRAINT "hrm_leaves_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_payroll_items"
    ADD CONSTRAINT "hrm_payroll_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_payrolls"
    ADD CONSTRAINT "hrm_payrolls_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_salary_history"
    ADD CONSTRAINT "hrm_salary_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_settings"
    ADD CONSTRAINT "hrm_settings_organization_id_key" UNIQUE ("organization_id");



ALTER TABLE ONLY "public"."hrm_settings"
    ADD CONSTRAINT "hrm_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."material_request_items"
    ADD CONSTRAINT "material_request_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."material_requests"
    ADD CONSTRAINT "material_requests_number_key" UNIQUE ("request_number");



ALTER TABLE ONLY "public"."material_requests"
    ADD CONSTRAINT "material_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."materials"
    ADD CONSTRAINT "materials_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."media_documents"
    ADD CONSTRAINT "media_documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."media_documents"
    ADD CONSTRAINT "media_documents_storage_path_key" UNIQUE ("storage_path");



ALTER TABLE ONLY "public"."media_folders"
    ADD CONSTRAINT "media_folders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."media_folders"
    ADD CONSTRAINT "media_folders_project_id_name_key" UNIQUE ("project_id", "name");



ALTER TABLE ONLY "public"."media_photos"
    ADD CONSTRAINT "media_photos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."media_photos"
    ADD CONSTRAINT "media_photos_storage_path_key" UNIQUE ("storage_path");



ALTER TABLE ONLY "public"."media"
    ADD CONSTRAINT "media_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."milestones"
    ADD CONSTRAINT "milestones_boq_item_id_key" UNIQUE ("boq_item_id");



ALTER TABLE ONLY "public"."milestones"
    ADD CONSTRAINT "milestones_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."modules"
    ADD CONSTRAINT "modules_pkey" PRIMARY KEY ("key");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."org_sequences"
    ADD CONSTRAINT "org_sequences_pkey" PRIMARY KEY ("organization_id", "sequence_type");



ALTER TABLE ONLY "public"."organization_features"
    ADD CONSTRAINT "organization_features_pkey" PRIMARY KEY ("organization_id");



ALTER TABLE ONLY "public"."organization_labour_settings"
    ADD CONSTRAINT "organization_labour_settings_pkey" PRIMARY KEY ("organization_id");



ALTER TABLE ONLY "public"."organization_members"
    ADD CONSTRAINT "organization_members_organization_id_user_id_key" UNIQUE ("organization_id", "user_id");



ALTER TABLE ONLY "public"."organization_members"
    ADD CONSTRAINT "organization_members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organization_modules"
    ADD CONSTRAINT "organization_modules_pkey" PRIMARY KEY ("organization_id", "module_key");



ALTER TABLE ONLY "public"."organization_payment_history"
    ADD CONSTRAINT "organization_payment_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organization_payments"
    ADD CONSTRAINT "organization_payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organization_subscriptions"
    ADD CONSTRAINT "organization_subscriptions_organization_id_key" UNIQUE ("organization_id");



ALTER TABLE ONLY "public"."organization_subscriptions"
    ADD CONSTRAINT "organization_subscriptions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organizations"
    ADD CONSTRAINT "organizations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_settings"
    ADD CONSTRAINT "payment_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."petty_cash_expenses"
    ADD CONSTRAINT "pce_unique_number" UNIQUE ("project_id", "expense_number");



ALTER TABLE ONLY "public"."petty_cash_expenses"
    ADD CONSTRAINT "petty_cash_expenses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."phases"
    ADD CONSTRAINT "phases_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."procurement"
    ADD CONSTRAINT "procurement_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."project_clients"
    ADD CONSTRAINT "project_clients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."project_clients"
    ADD CONSTRAINT "project_clients_project_id_client_id_key" UNIQUE ("project_id", "client_id");



ALTER TABLE ONLY "public"."project_members"
    ADD CONSTRAINT "project_members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."project_members"
    ADD CONSTRAINT "project_members_project_id_user_id_key" UNIQUE ("project_id", "user_id");



ALTER TABLE ONLY "public"."project_petty_cash_sequences"
    ADD CONSTRAINT "project_petty_cash_sequences_pkey" PRIMARY KEY ("project_id");



ALTER TABLE ONLY "public"."project_visibility_settings"
    ADD CONSTRAINT "project_visibility_settings_pkey" PRIMARY KEY ("project_id");



ALTER TABLE ONLY "public"."projects"
    ADD CONSTRAINT "projects_organization_id_code_key" UNIQUE ("organization_id", "code");



ALTER TABLE ONLY "public"."projects"
    ADD CONSTRAINT "projects_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."purchase_order_items"
    ADD CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."purchase_orders"
    ADD CONSTRAINT "purchase_orders_number_key" UNIQUE ("po_number");



ALTER TABLE ONLY "public"."purchase_orders"
    ADD CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rfq_items"
    ADD CONSTRAINT "rfq_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rfq_quote_items"
    ADD CONSTRAINT "rfq_quote_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rfq_quotes"
    ADD CONSTRAINT "rfq_quotes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rfq_quotes"
    ADD CONSTRAINT "rfq_quotes_unique" UNIQUE ("rfq_id", "vendor_id");



ALTER TABLE ONLY "public"."rfq_vendor_invitations"
    ADD CONSTRAINT "rfq_vendor_invitations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rfqs"
    ADD CONSTRAINT "rfqs_number_key" UNIQUE ("rfq_number");



ALTER TABLE ONLY "public"."rfqs"
    ADD CONSTRAINT "rfqs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rfq_quote_items"
    ADD CONSTRAINT "rqi_unique" UNIQUE ("quote_id", "rfq_item_id");



ALTER TABLE ONLY "public"."rfq_vendor_invitations"
    ADD CONSTRAINT "rvi_unique" UNIQUE ("rfq_id", "vendor_id");



ALTER TABLE ONLY "public"."site_inventory"
    ADD CONSTRAINT "site_inventory_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."site_updates"
    ADD CONSTRAINT "site_updates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."staff_module_permissions"
    ADD CONSTRAINT "staff_module_permissions_pkey" PRIMARY KEY ("organization_member_id", "module_key");



ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "tasks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hrm_attendance"
    ADD CONSTRAINT "uq_hrm_attendance_emp_date" UNIQUE ("employee_id", "attendance_date");



ALTER TABLE ONLY "public"."hrm_employees"
    ADD CONSTRAINT "uq_hrm_employees_org_num" UNIQUE ("organization_id", "employee_number");



ALTER TABLE ONLY "public"."hrm_payroll_items"
    ADD CONSTRAINT "uq_hrm_payroll_items_run_emp" UNIQUE ("payroll_id", "employee_id");



ALTER TABLE ONLY "public"."hrm_payrolls"
    ADD CONSTRAINT "uq_hrm_payrolls_org_month" UNIQUE ("organization_id", "payroll_month");



ALTER TABLE ONLY "public"."materials"
    ADD CONSTRAINT "uq_materials_org_code" UNIQUE ("organization_id", "item_code");



ALTER TABLE ONLY "public"."site_inventory"
    ADD CONSTRAINT "uq_site_inventory_project_material" UNIQUE ("project_id", "material_id");



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "uq_txn_org_number" UNIQUE ("organization_id", "transaction_number");



ALTER TABLE ONLY "public"."vendor_invoices"
    ADD CONSTRAINT "vendor_invoices_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."vendor_invoices"
    ADD CONSTRAINT "vendor_invoices_unique" UNIQUE ("vendor_id", "invoice_number");



ALTER TABLE ONLY "public"."vendor_ledger_entries"
    ADD CONSTRAINT "vendor_ledger_entries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."vendor_payments"
    ADD CONSTRAINT "vendor_payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."vendors"
    ADD CONSTRAINT "vendors_org_name_key" UNIQUE ("organization_id", "name");



ALTER TABLE ONLY "public"."vendors"
    ADD CONSTRAINT "vendors_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."worker_attendance"
    ADD CONSTRAINT "worker_attendance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."worker_attendance"
    ADD CONSTRAINT "worker_attendance_unique_day" UNIQUE ("worker_id", "project_id", "attendance_date");



ALTER TABLE ONLY "public"."worker_project_assignments"
    ADD CONSTRAINT "worker_project_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."workers"
    ADD CONSTRAINT "workers_organization_id_worker_code_key" UNIQUE ("organization_id", "worker_code");



ALTER TABLE ONLY "public"."workers"
    ADD CONSTRAINT "workers_pkey" PRIMARY KEY ("id");



CREATE INDEX "boq_capture_applications_boq_item_idx" ON "public"."boq_capture_applications" USING "btree" ("boq_item_id");



CREATE INDEX "boq_capture_applications_capture_idx" ON "public"."boq_capture_applications" USING "btree" ("capture_id");



CREATE INDEX "boq_capture_applications_inventory_txn_idx" ON "public"."boq_capture_applications" USING "btree" ("inventory_transaction_id");



CREATE INDEX "boq_material_captures_inventory_txn_idx" ON "public"."boq_material_captures" USING "btree" ("inventory_transaction_id");



CREATE INDEX "boq_material_captures_material_idx" ON "public"."boq_material_captures" USING "btree" ("material_id");



CREATE INDEX "boq_material_captures_project_status_idx" ON "public"."boq_material_captures" USING "btree" ("project_id", "status");



CREATE INDEX "estimate_sqft_entries_estimate_id_item_idx" ON "public"."estimate_sqft_entries" USING "btree" ("estimate_id", "item_number");



CREATE INDEX "idx_audit_logs_entity" ON "public"."audit_logs" USING "btree" ("entity_type", "entity_id");



CREATE INDEX "idx_audit_logs_org" ON "public"."audit_logs" USING "btree" ("organization_id");



CREATE INDEX "idx_audit_logs_project" ON "public"."audit_logs" USING "btree" ("project_id");



CREATE INDEX "idx_bml_item_logged" ON "public"."boq_measurement_logs" USING "btree" ("boq_item_id", "logged_at" DESC);



CREATE INDEX "idx_boq_items_project" ON "public"."boq_items" USING "btree" ("project_id");



CREATE INDEX "idx_boq_items_section" ON "public"."boq_items" USING "btree" ("section_id");



CREATE INDEX "idx_boq_sections_phase_id" ON "public"."boq_sections" USING "btree" ("phase_id");



CREATE INDEX "idx_boq_sections_project" ON "public"."boq_sections" USING "btree" ("project_id");



CREATE INDEX "idx_cca_crew_date" ON "public"."contractor_crew_attendance" USING "btree" ("crew_id", "attendance_date");



CREATE INDEX "idx_cca_project_date" ON "public"."contractor_crew_attendance" USING "btree" ("project_id", "attendance_date");



CREATE INDEX "idx_ccpa_crew_active" ON "public"."contractor_crew_project_assignments" USING "btree" ("crew_id") WHERE ("is_active" = true);



CREATE INDEX "idx_ccpa_org" ON "public"."contractor_crew_project_assignments" USING "btree" ("organization_id");



CREATE INDEX "idx_ccpa_project_active" ON "public"."contractor_crew_project_assignments" USING "btree" ("project_id") WHERE ("is_active" = true);



CREATE INDEX "idx_change_orders_project" ON "public"."change_orders" USING "btree" ("project_id");



CREATE INDEX "idx_client_sessions_project" ON "public"."client_sessions" USING "btree" ("project_id");



CREATE INDEX "idx_client_sessions_user" ON "public"."client_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_client_tokens_project_client" ON "public"."client_access_tokens" USING "btree" ("project_client_id");



CREATE INDEX "idx_clients_org" ON "public"."clients" USING "btree" ("organization_id");



CREATE INDEX "idx_contractor_crews_org" ON "public"."contractor_crews" USING "btree" ("organization_id");



CREATE INDEX "idx_crews_project" ON "public"."contractor_crews" USING "btree" ("project_id");



CREATE INDEX "idx_cse_boq_item" ON "public"."cost_spend_entries" USING "btree" ("boq_item_id");



CREATE INDEX "idx_cse_project" ON "public"."cost_spend_entries" USING "btree" ("project_id");



CREATE INDEX "idx_cse_source" ON "public"."cost_spend_entries" USING "btree" ("source_type", "source_id");



CREATE INDEX "idx_decision_options_decision" ON "public"."decision_options" USING "btree" ("decision_id");



CREATE INDEX "idx_decision_responses_decision" ON "public"."decision_responses" USING "btree" ("decision_id");



CREATE INDEX "idx_decisions_project" ON "public"."decisions" USING "btree" ("project_id");



CREATE INDEX "idx_documents_project" ON "public"."documents" USING "btree" ("project_id");



CREATE INDEX "idx_documents_status" ON "public"."documents" USING "btree" ("status");



CREATE INDEX "idx_estimate_categories_estimate" ON "public"."estimate_categories" USING "btree" ("estimate_id");



CREATE INDEX "idx_estimates_org" ON "public"."estimates" USING "btree" ("organization_id");



CREATE INDEX "idx_grn_items_grn" ON "public"."grn_items" USING "btree" ("grn_id");



CREATE INDEX "idx_grn_po" ON "public"."goods_receipt_notes" USING "btree" ("purchase_order_id");



CREATE INDEX "idx_hrm_attendance_emp_date" ON "public"."hrm_attendance" USING "btree" ("employee_id", "attendance_date");



CREATE INDEX "idx_hrm_attendance_org_date" ON "public"."hrm_attendance" USING "btree" ("organization_id", "attendance_date");



CREATE INDEX "idx_hrm_emp_periods_emp" ON "public"."hrm_employment_periods" USING "btree" ("employee_id", "is_current");



CREATE INDEX "idx_hrm_employees_org_name" ON "public"."hrm_employees" USING "btree" ("organization_id", "name");



CREATE INDEX "idx_hrm_employees_org_status" ON "public"."hrm_employees" USING "btree" ("organization_id", "status");



CREATE INDEX "idx_hrm_leaves_emp_dates" ON "public"."hrm_leaves" USING "btree" ("employee_id", "start_date", "end_date");



CREATE INDEX "idx_hrm_payroll_items_emp" ON "public"."hrm_payroll_items" USING "btree" ("employee_id");



CREATE INDEX "idx_hrm_payroll_items_run" ON "public"."hrm_payroll_items" USING "btree" ("payroll_id");



CREATE INDEX "idx_hrm_payrolls_org_month" ON "public"."hrm_payrolls" USING "btree" ("organization_id", "payroll_month");



CREATE INDEX "idx_hrm_salary_history_emp" ON "public"."hrm_salary_history" USING "btree" ("employee_id", "effective_from");



CREATE INDEX "idx_issues_project" ON "public"."issues" USING "btree" ("project_id");



CREATE INDEX "idx_issues_status" ON "public"."issues" USING "btree" ("status");



CREATE INDEX "idx_materials_org_active" ON "public"."materials" USING "btree" ("organization_id", "is_active");



CREATE INDEX "idx_materials_org_category" ON "public"."materials" USING "btree" ("organization_id", "category");



CREATE INDEX "idx_materials_preferred_vendor" ON "public"."materials" USING "btree" ("preferred_vendor_id");



CREATE INDEX "idx_media_project" ON "public"."media" USING "btree" ("project_id");



CREATE INDEX "idx_media_related" ON "public"."media" USING "btree" ("related_entity_type", "related_entity_id");



CREATE INDEX "idx_milestones_boq_item_id" ON "public"."milestones" USING "btree" ("boq_item_id");



CREATE INDEX "idx_milestones_phase" ON "public"."milestones" USING "btree" ("phase_id");



CREATE INDEX "idx_milestones_project" ON "public"."milestones" USING "btree" ("project_id");



CREATE INDEX "idx_mr_project" ON "public"."material_requests" USING "btree" ("project_id");



CREATE INDEX "idx_mri_request" ON "public"."material_request_items" USING "btree" ("material_request_id");



CREATE INDEX "idx_notifications_client" ON "public"."notifications" USING "btree" ("recipient_client_id");



CREATE INDEX "idx_notifications_project" ON "public"."notifications" USING "btree" ("project_id");



CREATE INDEX "idx_notifications_user" ON "public"."notifications" USING "btree" ("recipient_user_id");



CREATE INDEX "idx_org_members_org" ON "public"."organization_members" USING "btree" ("organization_id");



CREATE INDEX "idx_org_members_user" ON "public"."organization_members" USING "btree" ("user_id");



CREATE INDEX "idx_payment_history_org" ON "public"."organization_payment_history" USING "btree" ("organization_id");



CREATE INDEX "idx_pce_project" ON "public"."petty_cash_expenses" USING "btree" ("project_id");



CREATE INDEX "idx_phases_project" ON "public"."phases" USING "btree" ("project_id");



CREATE INDEX "idx_po_project" ON "public"."purchase_orders" USING "btree" ("project_id");



CREATE INDEX "idx_poi_po" ON "public"."purchase_order_items" USING "btree" ("purchase_order_id");



CREATE INDEX "idx_procurement_project_id" ON "public"."procurement" USING "btree" ("project_id");



CREATE INDEX "idx_procurement_status" ON "public"."procurement" USING "btree" ("status");



CREATE INDEX "idx_project_clients_client" ON "public"."project_clients" USING "btree" ("client_id");



CREATE INDEX "idx_project_clients_project" ON "public"."project_clients" USING "btree" ("project_id");



CREATE INDEX "idx_project_members_project" ON "public"."project_members" USING "btree" ("project_id");



CREATE INDEX "idx_project_members_user" ON "public"."project_members" USING "btree" ("user_id");



CREATE INDEX "idx_projects_org" ON "public"."projects" USING "btree" ("organization_id");



CREATE INDEX "idx_projects_status" ON "public"."projects" USING "btree" ("status");



CREATE INDEX "idx_rfq_items_rfq" ON "public"."rfq_items" USING "btree" ("rfq_id");



CREATE INDEX "idx_rfq_quotes_rfq" ON "public"."rfq_quotes" USING "btree" ("rfq_id");



CREATE INDEX "idx_rfqs_project" ON "public"."rfqs" USING "btree" ("project_id");



CREATE INDEX "idx_rqi_quote" ON "public"."rfq_quote_items" USING "btree" ("quote_id");



CREATE INDEX "idx_rvi_rfq" ON "public"."rfq_vendor_invitations" USING "btree" ("rfq_id");



CREATE INDEX "idx_site_inventory_low_stock" ON "public"."site_inventory" USING "btree" ("project_id") WHERE ("quantity_on_hand" <= "minimum_stock_level");



CREATE INDEX "idx_site_inventory_org" ON "public"."site_inventory" USING "btree" ("organization_id");



CREATE INDEX "idx_site_inventory_project" ON "public"."site_inventory" USING "btree" ("project_id");



CREATE INDEX "idx_site_updates_project" ON "public"."site_updates" USING "btree" ("project_id");



CREATE INDEX "idx_site_updates_status" ON "public"."site_updates" USING "btree" ("status");



CREATE INDEX "idx_tasks_assignee" ON "public"."tasks" USING "btree" ("assignee_id");



CREATE INDEX "idx_tasks_project" ON "public"."tasks" USING "btree" ("project_id");



CREATE INDEX "idx_tasks_status" ON "public"."tasks" USING "btree" ("status");



CREATE INDEX "idx_txn_crew" ON "public"."inventory_transactions" USING "btree" ("contractor_crew_id") WHERE ("contractor_crew_id" IS NOT NULL);



CREATE INDEX "idx_txn_org" ON "public"."inventory_transactions" USING "btree" ("organization_id");



CREATE INDEX "idx_txn_original" ON "public"."inventory_transactions" USING "btree" ("original_transaction_id") WHERE ("original_transaction_id" IS NOT NULL);



CREATE INDEX "idx_txn_phase" ON "public"."inventory_transactions" USING "btree" ("phase_id") WHERE ("phase_id" IS NOT NULL);



CREATE INDEX "idx_txn_project_created" ON "public"."inventory_transactions" USING "btree" ("project_id", "created_at" DESC);



CREATE INDEX "idx_txn_project_material" ON "public"."inventory_transactions" USING "btree" ("project_id", "material_id", "created_at" DESC);



CREATE INDEX "idx_txn_task" ON "public"."inventory_transactions" USING "btree" ("task_id") WHERE ("task_id" IS NOT NULL);



CREATE INDEX "idx_txn_worker" ON "public"."inventory_transactions" USING "btree" ("worker_id") WHERE ("worker_id" IS NOT NULL);



CREATE INDEX "idx_vendor_ledger_entries_applies_to_entry_id" ON "public"."vendor_ledger_entries" USING "btree" ("applies_to_entry_id");



CREATE INDEX "idx_vendor_ledger_entries_entry_date" ON "public"."vendor_ledger_entries" USING "btree" ("entry_date");



CREATE INDEX "idx_vendor_ledger_entries_entry_type" ON "public"."vendor_ledger_entries" USING "btree" ("entry_type");



CREATE INDEX "idx_vendor_ledger_entries_vendor_id" ON "public"."vendor_ledger_entries" USING "btree" ("vendor_id");



CREATE INDEX "idx_vendors_org" ON "public"."vendors" USING "btree" ("organization_id");



CREATE INDEX "idx_vi_po" ON "public"."vendor_invoices" USING "btree" ("purchase_order_id");



CREATE INDEX "idx_wa_project_date" ON "public"."worker_attendance" USING "btree" ("project_id", "attendance_date");



CREATE INDEX "idx_workers_org" ON "public"."workers" USING "btree" ("organization_id");



CREATE INDEX "idx_wpa_project" ON "public"."worker_project_assignments" USING "btree" ("project_id");



CREATE INDEX "idx_wpa_worker" ON "public"."worker_project_assignments" USING "btree" ("worker_id");



CREATE INDEX "media_documents_project_idx" ON "public"."media_documents" USING "btree" ("project_id");



CREATE INDEX "media_folders_project_id_idx" ON "public"."media_folders" USING "btree" ("project_id");



CREATE INDEX "media_photos_created_at_idx" ON "public"."media_photos" USING "btree" ("project_id", "created_at");



CREATE INDEX "media_photos_project_folder_idx" ON "public"."media_photos" USING "btree" ("project_id", "folder_id");



CREATE UNIQUE INDEX "organization_payments_unique_billing" ON "public"."organization_payments" USING "btree" ("organization_id", "billing_period_start", "billing_period_end");



CREATE UNIQUE INDEX "uq_cca_crew_project_date" ON "public"."contractor_crew_attendance" USING "btree" ("crew_id", "project_id", "attendance_date");



CREATE UNIQUE INDEX "uq_ccpa_crew_project_active" ON "public"."contractor_crew_project_assignments" USING "btree" ("crew_id", "project_id") WHERE ("is_active" = true);



CREATE UNIQUE INDEX "uq_wa_worker_project_date" ON "public"."worker_attendance" USING "btree" ("worker_id", "project_id", "attendance_date");



CREATE UNIQUE INDEX "uq_workers_org_aadhaar" ON "public"."workers" USING "btree" ("organization_id", "aadhaar_number") WHERE (("aadhaar_number" IS NOT NULL) AND ("aadhaar_number" <> ''::"text"));



CREATE UNIQUE INDEX "uq_workers_org_phone" ON "public"."workers" USING "btree" ("organization_id", "phone") WHERE (("phone" IS NOT NULL) AND ("phone" <> ''::"text") AND ("phone" <> '000000000'::"text"));



CREATE UNIQUE INDEX "uq_wpa_active" ON "public"."worker_project_assignments" USING "btree" ("worker_id", "project_id") WHERE "is_active";



CREATE UNIQUE INDEX "uq_wpa_worker_active" ON "public"."worker_project_assignments" USING "btree" ("worker_id") WHERE ("is_active" = true);



CREATE OR REPLACE TRIGGER "milestones_recalc_project_progress" AFTER INSERT OR DELETE OR UPDATE ON "public"."milestones" FOR EACH ROW EXECUTE FUNCTION "public"."trg_recalc_project_progress_from_milestones"();



CREATE OR REPLACE TRIGGER "projects_enforce_computed_progress" BEFORE INSERT OR UPDATE ON "public"."projects" FOR EACH ROW EXECUTE FUNCTION "public"."trg_enforce_computed_progress"();



CREATE OR REPLACE TRIGGER "trg_audit_issue_visibility" BEFORE UPDATE ON "public"."issues" FOR EACH ROW EXECUTE FUNCTION "public"."audit_issue_visibility_change"();



CREATE OR REPLACE TRIGGER "trg_audit_media_visibility" BEFORE UPDATE ON "public"."media" FOR EACH ROW EXECUTE FUNCTION "public"."audit_media_visibility_change"();



CREATE OR REPLACE TRIGGER "trg_audit_site_update" BEFORE UPDATE ON "public"."site_updates" FOR EACH ROW EXECUTE FUNCTION "public"."audit_site_update_change"();



CREATE OR REPLACE TRIGGER "trg_audit_visibility_toggle" BEFORE UPDATE ON "public"."project_visibility_settings" FOR EACH ROW EXECUTE FUNCTION "public"."audit_visibility_toggle_change"();



CREATE OR REPLACE TRIGGER "trg_boq_material_captures_updated_at" BEFORE UPDATE ON "public"."boq_material_captures" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_boq_measurement_logs_overuse" BEFORE INSERT ON "public"."boq_measurement_logs" FOR EACH ROW EXECUTE FUNCTION "public"."trg_prevent_material_overuse"();



CREATE OR REPLACE TRIGGER "trg_create_visibility_settings" AFTER INSERT ON "public"."projects" FOR EACH ROW EXECUTE FUNCTION "public"."create_default_visibility_settings"();



CREATE OR REPLACE TRIGGER "trg_enforce_estimate_lock_sqft" BEFORE INSERT OR DELETE OR UPDATE ON "public"."estimate_sqft_entries" FOR EACH ROW EXECUTE FUNCTION "public"."trg_enforce_estimate_lock_sqft"();



CREATE OR REPLACE TRIGGER "trg_estimate_categories_lock" BEFORE DELETE OR UPDATE ON "public"."estimate_categories" FOR EACH ROW EXECUTE FUNCTION "public"."trg_enforce_estimate_lock"();



CREATE OR REPLACE TRIGGER "trg_estimate_sqft_entries_updated_at" BEFORE UPDATE ON "public"."estimate_sqft_entries" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_estimates_seed_categories" AFTER INSERT ON "public"."estimates" FOR EACH ROW EXECUTE FUNCTION "public"."trg_seed_estimate_categories"();



CREATE OR REPLACE TRIGGER "trg_grn_items_cost_control" AFTER INSERT ON "public"."grn_items" FOR EACH ROW EXECUTE FUNCTION "public"."trg_post_grn_cost"();



CREATE OR REPLACE TRIGGER "trg_grn_items_receipt_limit" BEFORE INSERT ON "public"."grn_items" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_grn_receipt_limit"();



CREATE OR REPLACE TRIGGER "trg_grn_items_to_inventory" AFTER INSERT ON "public"."grn_items" FOR EACH ROW EXECUTE FUNCTION "public"."trg_grn_to_inventory_movement"();



CREATE OR REPLACE TRIGGER "trg_inventory_received_to_boq" AFTER INSERT ON "public"."inventory_transactions" FOR EACH ROW EXECUTE FUNCTION "public"."trg_inventory_received_to_boq"();



CREATE OR REPLACE TRIGGER "trg_inventory_transactions_immutable" BEFORE DELETE OR UPDATE ON "public"."inventory_transactions" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_inventory_transaction_mutation"();



CREATE OR REPLACE TRIGGER "trg_maintain_invoice_status" BEFORE INSERT OR UPDATE OF "amount", "paid_amount" ON "public"."vendor_invoices" FOR EACH ROW EXECUTE FUNCTION "public"."maintain_invoice_status"();



CREATE OR REPLACE TRIGGER "trg_material_requests_validate_boq" BEFORE INSERT OR UPDATE ON "public"."material_requests" FOR EACH ROW EXECUTE FUNCTION "public"."trg_validate_boq_material_request"();



CREATE OR REPLACE TRIGGER "trg_notify_change_order_response" AFTER UPDATE ON "public"."change_orders" FOR EACH ROW EXECUTE FUNCTION "public"."notify_change_order_response"();



CREATE OR REPLACE TRIGGER "trg_notify_decision_response" AFTER INSERT ON "public"."decision_responses" FOR EACH ROW EXECUTE FUNCTION "public"."notify_decision_response"();



CREATE OR REPLACE TRIGGER "trg_notify_issue_events" AFTER INSERT OR UPDATE ON "public"."issues" FOR EACH ROW EXECUTE FUNCTION "public"."notify_issue_events"();



CREATE OR REPLACE TRIGGER "trg_notify_site_update_submitted" AFTER INSERT OR UPDATE ON "public"."site_updates" FOR EACH ROW EXECUTE FUNCTION "public"."notify_site_update_submitted"();



CREATE OR REPLACE TRIGGER "trg_petty_cash_cost_control" AFTER INSERT ON "public"."petty_cash_expenses" FOR EACH ROW EXECUTE FUNCTION "public"."trg_post_petty_cash_cost"();



CREATE OR REPLACE TRIGGER "trg_po_items_recompute" AFTER INSERT OR DELETE OR UPDATE ON "public"."purchase_order_items" FOR EACH ROW EXECUTE FUNCTION "public"."trg_recompute_po_total"();



CREATE OR REPLACE TRIGGER "trg_project_from_estimate" AFTER INSERT ON "public"."projects" FOR EACH ROW EXECUTE FUNCTION "public"."trg_link_project_from_estimate"();



CREATE OR REPLACE TRIGGER "trg_quote_items_recompute" AFTER INSERT OR DELETE OR UPDATE ON "public"."rfq_quote_items" FOR EACH ROW EXECUTE FUNCTION "public"."trg_recompute_quote_total"();



CREATE OR REPLACE TRIGGER "trg_set_estimate_number" BEFORE INSERT ON "public"."estimates" FOR EACH ROW EXECUTE FUNCTION "public"."trg_assign_estimate_number"();



CREATE OR REPLACE TRIGGER "trg_set_grn_number" BEFORE INSERT ON "public"."goods_receipt_notes" FOR EACH ROW EXECUTE FUNCTION "public"."trg_assign_grn_number"();



CREATE OR REPLACE TRIGGER "trg_set_mr_number" BEFORE INSERT ON "public"."material_requests" FOR EACH ROW EXECUTE FUNCTION "public"."trg_assign_material_request_number"();



CREATE OR REPLACE TRIGGER "trg_set_petty_cash_number" BEFORE INSERT ON "public"."petty_cash_expenses" FOR EACH ROW EXECUTE FUNCTION "public"."trg_assign_petty_cash_number"();



CREATE OR REPLACE TRIGGER "trg_set_po_number" BEFORE INSERT ON "public"."purchase_orders" FOR EACH ROW EXECUTE FUNCTION "public"."trg_assign_po_number"();



CREATE OR REPLACE TRIGGER "trg_set_rfq_number" BEFORE INSERT ON "public"."rfqs" FOR EACH ROW EXECUTE FUNCTION "public"."trg_assign_rfq_number"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."boq_items" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."change_orders" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."contractor_crew_attendance" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."contractor_crews" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."decisions" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."documents" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."estimates" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."goods_receipt_notes" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."issues" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."material_requests" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."milestones" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."organization_features" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."organization_members" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."organizations" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."petty_cash_expenses" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."phases" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."projects" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."purchase_orders" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."rfqs" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."site_updates" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."tasks" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."vendor_invoices" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."vendors" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."worker_attendance" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_updated_at" BEFORE UPDATE ON "public"."workers" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_sync_boq_item_milestone" AFTER INSERT OR UPDATE OF "kind", "description", "agreed_amount", "agreed_quantity", "item_number", "phase_id", "section_id", "project_id" ON "public"."boq_items" FOR EACH ROW EXECUTE FUNCTION "public"."trg_boq_item_milestone_sync"();



CREATE OR REPLACE TRIGGER "trg_sync_boq_section_phase" AFTER UPDATE OF "phase_id" ON "public"."boq_sections" FOR EACH ROW EXECUTE FUNCTION "public"."trg_boq_section_phase_sync"();



CREATE OR REPLACE TRIGGER "trg_sync_estimate_total_from_categories" AFTER INSERT OR DELETE OR UPDATE ON "public"."estimate_categories" FOR EACH ROW EXECUTE FUNCTION "public"."sync_estimate_total"();



CREATE OR REPLACE TRIGGER "trg_sync_estimate_total_from_sqft" AFTER INSERT OR DELETE OR UPDATE ON "public"."estimate_sqft_entries" FOR EACH ROW EXECUTE FUNCTION "public"."sync_estimate_total"();



CREATE OR REPLACE TRIGGER "trg_sync_milestone_progress" AFTER INSERT OR DELETE OR UPDATE ON "public"."boq_measurement_logs" FOR EACH ROW EXECUTE FUNCTION "public"."trg_boq_measurement_log_sync"();



CREATE OR REPLACE TRIGGER "trg_sync_milestone_project" BEFORE INSERT OR UPDATE OF "phase_id" ON "public"."milestones" FOR EACH ROW EXECUTE FUNCTION "public"."sync_milestone_project_id"();



CREATE OR REPLACE TRIGGER "trg_validate_boq_items_phase" BEFORE INSERT OR UPDATE OF "phase_id", "project_id" ON "public"."boq_items" FOR EACH ROW EXECUTE FUNCTION "public"."validate_phase_project_match"();



CREATE OR REPLACE TRIGGER "trg_validate_boq_sections_phase" BEFORE INSERT OR UPDATE OF "phase_id", "project_id" ON "public"."boq_sections" FOR EACH ROW EXECUTE FUNCTION "public"."validate_phase_project_match"();



CREATE OR REPLACE TRIGGER "trg_worker_attendance_cost" AFTER INSERT ON "public"."worker_attendance" FOR EACH ROW EXECUTE FUNCTION "public"."trg_post_attendance_labor_cost"();



CREATE OR REPLACE TRIGGER "trigger_create_initial_organization_payment" AFTER INSERT ON "public"."organizations" FOR EACH ROW EXECUTE FUNCTION "public"."create_initial_organization_payment"();



ALTER TABLE ONLY "public"."approval_requests"
    ADD CONSTRAINT "approval_requests_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."approval_requests"
    ADD CONSTRAINT "approval_requests_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."approval_requests"
    ADD CONSTRAINT "approval_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_actor_client_id_fkey" FOREIGN KEY ("actor_client_id") REFERENCES "public"."clients"("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_measurement_logs"
    ADD CONSTRAINT "bml_boq_item_id_fkey" FOREIGN KEY ("boq_item_id") REFERENCES "public"."boq_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_measurement_logs"
    ADD CONSTRAINT "bml_logged_by_fkey" FOREIGN KEY ("logged_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."boq_capture_applications"
    ADD CONSTRAINT "boq_capture_applications_boq_item_id_fkey" FOREIGN KEY ("boq_item_id") REFERENCES "public"."boq_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_capture_applications"
    ADD CONSTRAINT "boq_capture_applications_capture_id_fkey" FOREIGN KEY ("capture_id") REFERENCES "public"."boq_material_captures"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_capture_applications"
    ADD CONSTRAINT "boq_capture_applications_inventory_transaction_id_fkey" FOREIGN KEY ("inventory_transaction_id") REFERENCES "public"."inventory_transactions"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."boq_capture_applications"
    ADD CONSTRAINT "boq_capture_applications_measurement_log_id_fkey" FOREIGN KEY ("measurement_log_id") REFERENCES "public"."boq_measurement_logs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_items"
    ADD CONSTRAINT "boq_items_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id");



ALTER TABLE ONLY "public"."boq_items"
    ADD CONSTRAINT "boq_items_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "public"."phases"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."boq_items"
    ADD CONSTRAINT "boq_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_items"
    ADD CONSTRAINT "boq_items_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."boq_sections"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."boq_material_captures"
    ADD CONSTRAINT "boq_material_captures_inventory_transaction_id_fkey" FOREIGN KEY ("inventory_transaction_id") REFERENCES "public"."inventory_transactions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_material_captures"
    ADD CONSTRAINT "boq_material_captures_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_material_captures"
    ADD CONSTRAINT "boq_material_captures_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boq_sections"
    ADD CONSTRAINT "boq_sections_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "public"."phases"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."boq_sections"
    ADD CONSTRAINT "boq_sections_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contractor_crew_attendance"
    ADD CONSTRAINT "cca_crew_id_fkey" FOREIGN KEY ("crew_id") REFERENCES "public"."contractor_crews"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contractor_crew_attendance"
    ADD CONSTRAINT "cca_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."contractor_crew_attendance"
    ADD CONSTRAINT "cca_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "public"."phases"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."change_orders"
    ADD CONSTRAINT "change_orders_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id");



ALTER TABLE ONLY "public"."change_orders"
    ADD CONSTRAINT "change_orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."change_orders"
    ADD CONSTRAINT "change_orders_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."client_access_tokens"
    ADD CONSTRAINT "client_access_tokens_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."client_access_tokens"
    ADD CONSTRAINT "client_access_tokens_project_client_id_fkey" FOREIGN KEY ("project_client_id") REFERENCES "public"."project_clients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."client_sessions"
    ADD CONSTRAINT "client_sessions_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."client_sessions"
    ADD CONSTRAINT "client_sessions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."client_sessions"
    ADD CONSTRAINT "client_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."clients"
    ADD CONSTRAINT "clients_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contractor_crew_attendance"
    ADD CONSTRAINT "contractor_crew_attendance_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contractor_crew_project_assignments"
    ADD CONSTRAINT "contractor_crew_project_assignments_crew_id_fkey" FOREIGN KEY ("crew_id") REFERENCES "public"."contractor_crews"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contractor_crew_project_assignments"
    ADD CONSTRAINT "contractor_crew_project_assignments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contractor_crew_project_assignments"
    ADD CONSTRAINT "contractor_crew_project_assignments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contractor_crews"
    ADD CONSTRAINT "contractor_crews_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contractor_crews"
    ADD CONSTRAINT "contractor_crews_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."cost_spend_entries"
    ADD CONSTRAINT "cse_boq_item_id_fkey" FOREIGN KEY ("boq_item_id") REFERENCES "public"."boq_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."cost_spend_entries"
    ADD CONSTRAINT "cse_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."cost_spend_entries"
    ADD CONSTRAINT "cse_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."decision_options"
    ADD CONSTRAINT "decision_options_decision_id_fkey" FOREIGN KEY ("decision_id") REFERENCES "public"."decisions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."decision_responses"
    ADD CONSTRAINT "decision_responses_decision_id_fkey" FOREIGN KEY ("decision_id") REFERENCES "public"."decisions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."decision_responses"
    ADD CONSTRAINT "decision_responses_responded_by_client_id_fkey" FOREIGN KEY ("responded_by_client_id") REFERENCES "public"."clients"("id");



ALTER TABLE ONLY "public"."decision_responses"
    ADD CONSTRAINT "decision_responses_selected_option_id_fkey" FOREIGN KEY ("selected_option_id") REFERENCES "public"."decision_options"("id");



ALTER TABLE ONLY "public"."decisions"
    ADD CONSTRAINT "decisions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."decisions"
    ADD CONSTRAINT "decisions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."estimate_categories"
    ADD CONSTRAINT "estimate_categories_estimate_id_fkey" FOREIGN KEY ("estimate_id") REFERENCES "public"."estimates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."estimate_sqft_entries"
    ADD CONSTRAINT "estimate_sqft_entries_estimate_id_fkey" FOREIGN KEY ("estimate_id") REFERENCES "public"."estimates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."estimates"
    ADD CONSTRAINT "estimates_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."estimates"
    ADD CONSTRAINT "estimates_converted_project_id_fkey" FOREIGN KEY ("converted_project_id") REFERENCES "public"."projects"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."estimates"
    ADD CONSTRAINT "estimates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."estimates"
    ADD CONSTRAINT "estimates_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grn_items"
    ADD CONSTRAINT "grn_items_grn_id_fkey" FOREIGN KEY ("grn_id") REFERENCES "public"."goods_receipt_notes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grn_items"
    ADD CONSTRAINT "grn_items_poi_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "public"."purchase_order_items"("id");



ALTER TABLE ONLY "public"."goods_receipt_notes"
    ADD CONSTRAINT "grn_po_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."goods_receipt_notes"
    ADD CONSTRAINT "grn_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."hrm_attendance"
    ADD CONSTRAINT "hrm_attendance_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."hrm_attendance"
    ADD CONSTRAINT "hrm_attendance_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "public"."hrm_employees"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_attendance"
    ADD CONSTRAINT "hrm_attendance_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_employee_sequences"
    ADD CONSTRAINT "hrm_employee_sequences_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_employees"
    ADD CONSTRAINT "hrm_employees_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_employment_periods"
    ADD CONSTRAINT "hrm_employment_periods_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "public"."hrm_employees"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_employment_periods"
    ADD CONSTRAINT "hrm_employment_periods_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_leaves"
    ADD CONSTRAINT "hrm_leaves_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."hrm_leaves"
    ADD CONSTRAINT "hrm_leaves_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "public"."hrm_employees"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_leaves"
    ADD CONSTRAINT "hrm_leaves_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_payroll_items"
    ADD CONSTRAINT "hrm_payroll_items_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "public"."hrm_employees"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."hrm_payroll_items"
    ADD CONSTRAINT "hrm_payroll_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_payroll_items"
    ADD CONSTRAINT "hrm_payroll_items_payroll_id_fkey" FOREIGN KEY ("payroll_id") REFERENCES "public"."hrm_payrolls"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_payrolls"
    ADD CONSTRAINT "hrm_payrolls_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_salary_history"
    ADD CONSTRAINT "hrm_salary_history_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "public"."hrm_employees"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_salary_history"
    ADD CONSTRAINT "hrm_salary_history_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."hrm_settings"
    ADD CONSTRAINT "hrm_settings_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_contractor_crew_id_fkey" FOREIGN KEY ("contractor_crew_id") REFERENCES "public"."contractor_crews"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_original_transaction_id_fkey" FOREIGN KEY ("original_transaction_id") REFERENCES "public"."inventory_transactions"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "public"."phases"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."inventory_transactions"
    ADD CONSTRAINT "inventory_transactions_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."material_requests"
    ADD CONSTRAINT "material_requests_boq_item_id_fkey" FOREIGN KEY ("boq_item_id") REFERENCES "public"."boq_items"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."material_requests"
    ADD CONSTRAINT "material_requests_preferred_vendor_id_fkey" FOREIGN KEY ("preferred_vendor_id") REFERENCES "public"."vendors"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."material_requests"
    ADD CONSTRAINT "material_requests_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."material_requests"
    ADD CONSTRAINT "material_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."materials"
    ADD CONSTRAINT "materials_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."materials"
    ADD CONSTRAINT "materials_preferred_vendor_id_fkey" FOREIGN KEY ("preferred_vendor_id") REFERENCES "public"."vendors"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."media_documents"
    ADD CONSTRAINT "media_documents_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."media_documents"
    ADD CONSTRAINT "media_documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."media_folders"
    ADD CONSTRAINT "media_folders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."media_folders"
    ADD CONSTRAINT "media_folders_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."media_photos"
    ADD CONSTRAINT "media_photos_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "public"."media_folders"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."media_photos"
    ADD CONSTRAINT "media_photos_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."media_photos"
    ADD CONSTRAINT "media_photos_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."media"
    ADD CONSTRAINT "media_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."media"
    ADD CONSTRAINT "media_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."milestones"
    ADD CONSTRAINT "milestones_boq_item_id_fkey" FOREIGN KEY ("boq_item_id") REFERENCES "public"."boq_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."milestones"
    ADD CONSTRAINT "milestones_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "public"."phases"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."milestones"
    ADD CONSTRAINT "milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."material_request_items"
    ADD CONSTRAINT "mri_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id");



ALTER TABLE ONLY "public"."material_request_items"
    ADD CONSTRAINT "mri_material_request_id_fkey" FOREIGN KEY ("material_request_id") REFERENCES "public"."material_requests"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_recipient_client_id_fkey" FOREIGN KEY ("recipient_client_id") REFERENCES "public"."clients"("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."organization_labour_settings"
    ADD CONSTRAINT "ols_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."org_sequences"
    ADD CONSTRAINT "org_sequences_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."organization_features"
    ADD CONSTRAINT "organization_features_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."organization_members"
    ADD CONSTRAINT "organization_members_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."organization_members"
    ADD CONSTRAINT "organization_members_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."organization_members"
    ADD CONSTRAINT "organization_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."organization_modules"
    ADD CONSTRAINT "organization_modules_enabled_by_fkey" FOREIGN KEY ("enabled_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."organization_modules"
    ADD CONSTRAINT "organization_modules_module_key_fkey" FOREIGN KEY ("module_key") REFERENCES "public"."modules"("key");



ALTER TABLE ONLY "public"."organization_modules"
    ADD CONSTRAINT "organization_modules_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."organization_payment_history"
    ADD CONSTRAINT "organization_payment_history_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."organization_payment_history"
    ADD CONSTRAINT "organization_payment_history_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "public"."organization_subscriptions"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."organization_payments"
    ADD CONSTRAINT "organization_payments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."organization_payments"
    ADD CONSTRAINT "organization_payments_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."organization_subscriptions"
    ADD CONSTRAINT "organization_subscriptions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."petty_cash_expenses"
    ADD CONSTRAINT "pce_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."petty_cash_expenses"
    ADD CONSTRAINT "pce_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."phases"
    ADD CONSTRAINT "phases_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."purchase_orders"
    ADD CONSTRAINT "po_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."purchase_orders"
    ADD CONSTRAINT "po_material_request_id_fkey" FOREIGN KEY ("material_request_id") REFERENCES "public"."material_requests"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."purchase_orders"
    ADD CONSTRAINT "po_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."purchase_orders"
    ADD CONSTRAINT "po_rfq_id_fkey" FOREIGN KEY ("rfq_id") REFERENCES "public"."rfqs"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."purchase_orders"
    ADD CONSTRAINT "po_rfq_quote_id_fkey" FOREIGN KEY ("rfq_quote_id") REFERENCES "public"."rfq_quotes"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."purchase_orders"
    ADD CONSTRAINT "po_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id");



ALTER TABLE ONLY "public"."purchase_order_items"
    ADD CONSTRAINT "poi_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id");



ALTER TABLE ONLY "public"."purchase_order_items"
    ADD CONSTRAINT "poi_mri_fkey" FOREIGN KEY ("material_request_item_id") REFERENCES "public"."material_request_items"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."purchase_order_items"
    ADD CONSTRAINT "poi_po_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."project_petty_cash_sequences"
    ADD CONSTRAINT "ppcs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."procurement"
    ADD CONSTRAINT "procurement_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."procurement"
    ADD CONSTRAINT "procurement_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."project_clients"
    ADD CONSTRAINT "project_clients_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."project_clients"
    ADD CONSTRAINT "project_clients_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."project_members"
    ADD CONSTRAINT "project_members_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."project_members"
    ADD CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."project_members"
    ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."project_visibility_settings"
    ADD CONSTRAINT "project_visibility_settings_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."project_visibility_settings"
    ADD CONSTRAINT "project_visibility_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."projects"
    ADD CONSTRAINT "projects_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."projects"
    ADD CONSTRAINT "projects_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."projects"
    ADD CONSTRAINT "projects_source_estimate_id_fkey" FOREIGN KEY ("source_estimate_id") REFERENCES "public"."estimates"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."rfq_items"
    ADD CONSTRAINT "rfq_items_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id");



ALTER TABLE ONLY "public"."rfq_items"
    ADD CONSTRAINT "rfq_items_rfq_id_fkey" FOREIGN KEY ("rfq_id") REFERENCES "public"."rfqs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rfq_quotes"
    ADD CONSTRAINT "rfq_quotes_entered_by_fkey" FOREIGN KEY ("entered_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."rfq_quotes"
    ADD CONSTRAINT "rfq_quotes_rfq_id_fkey" FOREIGN KEY ("rfq_id") REFERENCES "public"."rfqs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rfq_quotes"
    ADD CONSTRAINT "rfq_quotes_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id");



ALTER TABLE ONLY "public"."rfqs"
    ADD CONSTRAINT "rfqs_awarded_quote_id_fkey" FOREIGN KEY ("awarded_quote_id") REFERENCES "public"."rfq_quotes"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."rfqs"
    ADD CONSTRAINT "rfqs_material_request_id_fkey" FOREIGN KEY ("material_request_id") REFERENCES "public"."material_requests"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."rfqs"
    ADD CONSTRAINT "rfqs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rfqs"
    ADD CONSTRAINT "rfqs_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."rfq_quote_items"
    ADD CONSTRAINT "rqi_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "public"."rfq_quotes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rfq_quote_items"
    ADD CONSTRAINT "rqi_rfq_item_id_fkey" FOREIGN KEY ("rfq_item_id") REFERENCES "public"."rfq_items"("id");



ALTER TABLE ONLY "public"."rfq_vendor_invitations"
    ADD CONSTRAINT "rvi_rfq_id_fkey" FOREIGN KEY ("rfq_id") REFERENCES "public"."rfqs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rfq_vendor_invitations"
    ADD CONSTRAINT "rvi_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id");



ALTER TABLE ONLY "public"."site_inventory"
    ADD CONSTRAINT "site_inventory_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."site_inventory"
    ADD CONSTRAINT "site_inventory_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."site_inventory"
    ADD CONSTRAINT "site_inventory_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."site_updates"
    ADD CONSTRAINT "site_updates_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."site_updates"
    ADD CONSTRAINT "site_updates_last_edited_by_fkey" FOREIGN KEY ("last_edited_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."site_updates"
    ADD CONSTRAINT "site_updates_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff_module_permissions"
    ADD CONSTRAINT "staff_module_permissions_module_key_fkey" FOREIGN KEY ("module_key") REFERENCES "public"."modules"("key");



ALTER TABLE ONLY "public"."staff_module_permissions"
    ADD CONSTRAINT "staff_module_permissions_organization_member_id_fkey" FOREIGN KEY ("organization_member_id") REFERENCES "public"."organization_members"("id");



ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "tasks_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "tasks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "tasks_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "public"."milestones"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "tasks_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "public"."phases"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."vendor_ledger_entries"
    ADD CONSTRAINT "vendor_ledger_entries_applies_to_entry_id_fkey" FOREIGN KEY ("applies_to_entry_id") REFERENCES "public"."vendor_ledger_entries"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendor_ledger_entries"
    ADD CONSTRAINT "vendor_ledger_entries_boq_item_id_fkey" FOREIGN KEY ("boq_item_id") REFERENCES "public"."boq_items"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendor_ledger_entries"
    ADD CONSTRAINT "vendor_ledger_entries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendor_ledger_entries"
    ADD CONSTRAINT "vendor_ledger_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendor_ledger_entries"
    ADD CONSTRAINT "vendor_ledger_entries_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendor_ledger_entries"
    ADD CONSTRAINT "vendor_ledger_entries_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."vendor_ledger_entries"
    ADD CONSTRAINT "vendor_ledger_entries_vendor_payment_id_fkey" FOREIGN KEY ("vendor_payment_id") REFERENCES "public"."vendor_payments"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendor_payments"
    ADD CONSTRAINT "vendor_payments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendor_payments"
    ADD CONSTRAINT "vendor_payments_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendor_payments"
    ADD CONSTRAINT "vendor_payments_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."vendor_payments"
    ADD CONSTRAINT "vendor_payments_vendor_invoice_id_fkey" FOREIGN KEY ("vendor_invoice_id") REFERENCES "public"."vendor_invoices"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."vendors"
    ADD CONSTRAINT "vendors_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."vendor_invoices"
    ADD CONSTRAINT "vi_po_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."vendor_invoices"
    ADD CONSTRAINT "vi_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id");



ALTER TABLE ONLY "public"."worker_attendance"
    ADD CONSTRAINT "worker_attendance_boq_item_id_fkey" FOREIGN KEY ("boq_item_id") REFERENCES "public"."boq_items"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."worker_attendance"
    ADD CONSTRAINT "worker_attendance_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."worker_attendance"
    ADD CONSTRAINT "worker_attendance_phase_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "public"."phases"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."worker_attendance"
    ADD CONSTRAINT "worker_attendance_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."worker_attendance"
    ADD CONSTRAINT "worker_attendance_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workers"
    ADD CONSTRAINT "workers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."workers"
    ADD CONSTRAINT "workers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."worker_project_assignments"
    ADD CONSTRAINT "wpa_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."worker_project_assignments"
    ADD CONSTRAINT "wpa_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE CASCADE;



CREATE POLICY "Allow authenticated users to insert organization subscriptions" ON "public"."organization_subscriptions" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Allow authenticated users to read organization subscriptions" ON "public"."organization_subscriptions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated users to update organization subscriptions" ON "public"."organization_subscriptions" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Authenticated users can insert payment settings" ON "public"."payment_settings" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Authenticated users can read payment settings" ON "public"."payment_settings" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Authenticated users can update payment settings" ON "public"."payment_settings" FOR UPDATE TO "authenticated" USING (true) WITH CHECK (true);



CREATE POLICY "Eng documents delete" ON "public"."documents" FOR DELETE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng documents insert" ON "public"."documents" FOR INSERT TO "authenticated" WITH CHECK (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng documents select" ON "public"."documents" FOR SELECT TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng documents update" ON "public"."documents" FOR UPDATE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng issues delete" ON "public"."issues" FOR DELETE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng issues insert" ON "public"."issues" FOR INSERT TO "authenticated" WITH CHECK (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng issues select" ON "public"."issues" FOR SELECT TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng issues update" ON "public"."issues" FOR UPDATE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng media delete" ON "public"."media" FOR DELETE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng media insert" ON "public"."media" FOR INSERT TO "authenticated" WITH CHECK (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng media select" ON "public"."media" FOR SELECT TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng media update" ON "public"."media" FOR UPDATE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng milestones select" ON "public"."milestones" FOR SELECT TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng phases select" ON "public"."phases" FOR SELECT TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng site_updates delete" ON "public"."site_updates" FOR DELETE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng site_updates insert" ON "public"."site_updates" FOR INSERT TO "authenticated" WITH CHECK (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng site_updates select" ON "public"."site_updates" FOR SELECT TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng site_updates update" ON "public"."site_updates" FOR UPDATE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng tasks delete" ON "public"."tasks" FOR DELETE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng tasks insert" ON "public"."tasks" FOR INSERT TO "authenticated" WITH CHECK (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng tasks select" ON "public"."tasks" FOR SELECT TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Eng tasks update" ON "public"."tasks" FOR UPDATE TO "authenticated" USING (("project_id" IN ( SELECT "project_members"."project_id"
   FROM "public"."project_members"
  WHERE (("project_members"."user_id" = "auth"."uid"()) AND ("project_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Owners can insert vendor ledger entries" ON "public"."vendor_ledger_entries" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."vendors" "v"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "v"."organization_id")))
  WHERE (("v"."id" = "vendor_ledger_entries"."vendor_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."role" = 'owner'::"public"."org_role") AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Owners can insert vendor payments" ON "public"."vendor_payments" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."vendors" "v"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "v"."organization_id")))
  WHERE (("v"."id" = "vendor_payments"."vendor_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."role" = 'owner'::"public"."org_role") AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Owners can view vendor ledger entries" ON "public"."vendor_ledger_entries" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."vendors" "v"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "v"."organization_id")))
  WHERE (("v"."id" = "vendor_ledger_entries"."vendor_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."role" = 'owner'::"public"."org_role") AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "Owners can view vendor payments" ON "public"."vendor_payments" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."vendors" "v"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "v"."organization_id")))
  WHERE (("v"."id" = "vendor_payments"."vendor_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."role" = 'owner'::"public"."org_role") AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."approval_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "authenticated_members_can_view_org_modules" ON "public"."organization_modules" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."organization_members" "om"
  WHERE (("om"."organization_id" = "organization_modules"."organization_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "authenticated_users_can_view_modules" ON "public"."modules" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."boq_capture_applications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "boq_capture_applications_manage" ON "public"."boq_capture_applications" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."boq_material_captures" "c"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "c"."organization_id")))
  WHERE (("c"."id" = "boq_capture_applications"."capture_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."boq_material_captures" "c"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "c"."organization_id")))
  WHERE (("c"."id" = "boq_capture_applications"."capture_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))));



CREATE POLICY "boq_capture_applications_select" ON "public"."boq_capture_applications" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."boq_material_captures" "c"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "c"."organization_id")))
  WHERE (("c"."id" = "boq_capture_applications"."capture_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."boq_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."boq_material_captures" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "boq_material_captures_manage" ON "public"."boq_material_captures" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))));



CREATE POLICY "boq_material_captures_select" ON "public"."boq_material_captures" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "organization_members"."organization_id"
   FROM "public"."organization_members"
  WHERE (("organization_members"."user_id" = "auth"."uid"()) AND ("organization_members"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."boq_measurement_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."boq_sections" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ccpa_delete_owners" ON "public"."contractor_crew_project_assignments" FOR DELETE TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))));



CREATE POLICY "ccpa_insert_owners" ON "public"."contractor_crew_project_assignments" FOR INSERT TO "authenticated" WITH CHECK ((("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))) AND (EXISTS ( SELECT 1
   FROM "public"."contractor_crews" "cc"
  WHERE (("cc"."id" = "contractor_crew_project_assignments"."crew_id") AND ("cc"."organization_id" = "contractor_crew_project_assignments"."organization_id")))) AND (EXISTS ( SELECT 1
   FROM "public"."projects" "p"
  WHERE (("p"."id" = "contractor_crew_project_assignments"."project_id") AND ("p"."organization_id" = "contractor_crew_project_assignments"."organization_id"))))));



CREATE POLICY "ccpa_select_org_members" ON "public"."contractor_crew_project_assignments" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "ccpa_update_owners" ON "public"."contractor_crew_project_assignments" FOR UPDATE TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role"))))) WITH CHECK ((("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))) AND (EXISTS ( SELECT 1
   FROM "public"."contractor_crews" "cc"
  WHERE (("cc"."id" = "contractor_crew_project_assignments"."crew_id") AND ("cc"."organization_id" = "contractor_crew_project_assignments"."organization_id")))) AND (EXISTS ( SELECT 1
   FROM "public"."projects" "p"
  WHERE (("p"."id" = "contractor_crew_project_assignments"."project_id") AND ("p"."organization_id" = "contractor_crew_project_assignments"."organization_id"))))));



ALTER TABLE "public"."change_orders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "client read accessible project" ON "public"."projects" FOR SELECT USING ("public"."client_has_project_access"("id"));



CREATE POLICY "client read change order attachment media" ON "public"."media" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND ("related_entity_type" = 'change_order'::"public"."media_entity_type") AND (EXISTS ( SELECT 1
   FROM "public"."change_orders" "co"
  WHERE (("co"."id" = "media"."related_entity_id") AND ("co"."status" <> 'draft'::"public"."change_order_status"))))));



CREATE POLICY "client read decision attachment media" ON "public"."media" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND ("related_entity_type" = 'decision'::"public"."media_entity_type") AND (EXISTS ( SELECT 1
   FROM "public"."decisions" "d"
  WHERE (("d"."id" = "media"."related_entity_id") AND ("d"."status" = ANY (ARRAY['sent_to_client'::"public"."decision_status", 'responded'::"public"."decision_status", 'closed'::"public"."decision_status"])))))));



CREATE POLICY "client read milestones if enabled" ON "public"."milestones" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND (EXISTS ( SELECT 1
   FROM "public"."project_visibility_settings" "v"
  WHERE (("v"."project_id" = "milestones"."project_id") AND ("v"."milestones" = true))))));



CREATE POLICY "client read options of visible decisions" ON "public"."decision_options" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."decisions" "d"
  WHERE (("d"."id" = "decision_options"."decision_id") AND ("d"."status" = ANY (ARRAY['sent_to_client'::"public"."decision_status", 'responded'::"public"."decision_status", 'closed'::"public"."decision_status"])) AND "public"."client_has_project_access"("d"."project_id") AND (EXISTS ( SELECT 1
           FROM "public"."project_visibility_settings" "v"
          WHERE (("v"."project_id" = "d"."project_id") AND ("v"."decisions" = true))))))));



CREATE POLICY "client read own notifications" ON "public"."notifications" FOR SELECT USING (("recipient_client_id" IN ( SELECT "client_sessions"."client_id"
   FROM "public"."client_sessions"
  WHERE ("client_sessions"."user_id" = "auth"."uid"()))));



CREATE POLICY "client read own project visibility settings" ON "public"."project_visibility_settings" FOR SELECT USING ("public"."client_has_project_access"("project_id"));



CREATE POLICY "client read own responses" ON "public"."decision_responses" FOR SELECT USING (("responded_by_client_id" IN ( SELECT "client_sessions"."client_id"
   FROM "public"."client_sessions"
  WHERE ("client_sessions"."user_id" = "auth"."uid"()))));



CREATE POLICY "client read own session" ON "public"."client_sessions" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "client read pending/resolved change orders" ON "public"."change_orders" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND ("status" <> 'draft'::"public"."change_order_status") AND (EXISTS ( SELECT 1
   FROM "public"."project_visibility_settings" "v"
  WHERE (("v"."project_id" = "change_orders"."project_id") AND ("v"."change_orders" = true))))));



CREATE POLICY "client read phases if milestones visible" ON "public"."phases" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND (EXISTS ( SELECT 1
   FROM "public"."project_visibility_settings" "v"
  WHERE (("v"."project_id" = "phases"."project_id") AND ("v"."milestones" = true))))));



CREATE POLICY "client read published documents" ON "public"."documents" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND ("status" = 'published'::"public"."document_status") AND (EXISTS ( SELECT 1
   FROM "public"."project_visibility_settings" "v"
  WHERE (("v"."project_id" = "documents"."project_id") AND ("v"."documents" = true))))));



CREATE POLICY "client read published site updates" ON "public"."site_updates" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND ("status" = 'submitted'::"public"."site_update_status") AND ("hidden_from_client" = false) AND (EXISTS ( SELECT 1
   FROM "public"."project_visibility_settings" "v"
  WHERE (("v"."project_id" = "site_updates"."project_id") AND ("v"."site_updates" = true))))));



CREATE POLICY "client read sent decisions" ON "public"."decisions" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND ("status" = ANY (ARRAY['sent_to_client'::"public"."decision_status", 'responded'::"public"."decision_status", 'closed'::"public"."decision_status"])) AND (EXISTS ( SELECT 1
   FROM "public"."project_visibility_settings" "v"
  WHERE (("v"."project_id" = "decisions"."project_id") AND ("v"."decisions" = true))))));



CREATE POLICY "client read visible issues" ON "public"."issues" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND ("client_visible" = true) AND (EXISTS ( SELECT 1
   FROM "public"."project_visibility_settings" "v"
  WHERE (("v"."project_id" = "issues"."project_id") AND ("v"."issues" = true))))));



CREATE POLICY "client read visible photos" ON "public"."media" FOR SELECT USING (("public"."client_has_project_access"("project_id") AND ("visibility" = 'client_visible'::"public"."visibility_state") AND ("hidden_from_client" = false) AND ("related_entity_type" = ANY (ARRAY['project'::"public"."media_entity_type", 'site_update'::"public"."media_entity_type", 'issue'::"public"."media_entity_type"])) AND (EXISTS ( SELECT 1
   FROM "public"."project_visibility_settings" "v"
  WHERE (("v"."project_id" = "media"."project_id") AND ("v"."photos" = true))))));



ALTER TABLE "public"."client_access_tokens" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."client_sessions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."clients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."contractor_crew_attendance" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "contractor_crew_attendance_delete" ON "public"."contractor_crew_attendance" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."projects" "p"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "p"."organization_id")))
  WHERE (("p"."id" = "contractor_crew_attendance"."project_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))));



CREATE POLICY "contractor_crew_attendance_insert" ON "public"."contractor_crew_attendance" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM (("public"."projects" "p"
     JOIN "public"."contractor_crews" "cc" ON (("cc"."organization_id" = "p"."organization_id")))
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "p"."organization_id")))
  WHERE (("p"."id" = "contractor_crew_attendance"."project_id") AND ("cc"."id" = "contractor_crew_attendance"."crew_id") AND ("cc"."status" = 'active'::"public"."crew_status") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "contractor_crew_attendance_select" ON "public"."contractor_crew_attendance" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."projects" "p"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "p"."organization_id")))
  WHERE (("p"."id" = "contractor_crew_attendance"."project_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "contractor_crew_attendance_update" ON "public"."contractor_crew_attendance" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM (("public"."projects" "p"
     JOIN "public"."contractor_crews" "cc" ON (("cc"."organization_id" = "p"."organization_id")))
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "p"."organization_id")))
  WHERE (("p"."id" = "contractor_crew_attendance"."project_id") AND ("cc"."id" = "contractor_crew_attendance"."crew_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM (("public"."projects" "p"
     JOIN "public"."contractor_crews" "cc" ON (("cc"."organization_id" = "p"."organization_id")))
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "p"."organization_id")))
  WHERE (("p"."id" = "contractor_crew_attendance"."project_id") AND ("cc"."id" = "contractor_crew_attendance"."crew_id") AND ("cc"."status" = 'active'::"public"."crew_status") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."contractor_crew_project_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."contractor_crews" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "contractor_crews_delete" ON "public"."contractor_crews" FOR DELETE TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))));



CREATE POLICY "contractor_crews_insert" ON "public"."contractor_crews" FOR INSERT TO "authenticated" WITH CHECK ((("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))) AND (("project_id" IS NULL) OR (EXISTS ( SELECT 1
   FROM "public"."projects" "p"
  WHERE (("p"."id" = "contractor_crews"."project_id") AND ("p"."organization_id" = "contractor_crews"."organization_id")))))));



CREATE POLICY "contractor_crews_select" ON "public"."contractor_crews" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "contractor_crews_update" ON "public"."contractor_crews" FOR UPDATE TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role"))))) WITH CHECK ((("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND ("om"."role" = 'owner'::"public"."org_role")))) AND (("project_id" IS NULL) OR (EXISTS ( SELECT 1
   FROM "public"."projects" "p"
  WHERE (("p"."id" = "contractor_crews"."project_id") AND ("p"."organization_id" = "contractor_crews"."organization_id")))))));



CREATE POLICY "correct own or owner-override measurement logs" ON "public"."boq_measurement_logs" FOR UPDATE USING (((("logged_by" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."boq_items" "b"
  WHERE (("b"."id" = "boq_measurement_logs"."boq_item_id") AND "public"."has_staff_project_access"("b"."project_id"))))) OR (EXISTS ( SELECT 1
   FROM "public"."boq_items" "b"
  WHERE (("b"."id" = "boq_measurement_logs"."boq_item_id") AND "public"."is_project_owner"("b"."project_id"))))));



CREATE POLICY "correct own or owner-override petty cash" ON "public"."petty_cash_expenses" FOR UPDATE USING (((("recorded_by" = "auth"."uid"()) AND "public"."has_staff_project_access"("project_id")) OR "public"."is_project_owner"("project_id")));



ALTER TABLE "public"."cost_spend_entries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."decision_options" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."decision_responses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."decisions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "delete own or owner-override measurement logs" ON "public"."boq_measurement_logs" FOR DELETE USING (((("logged_by" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."boq_items" "b"
  WHERE (("b"."id" = "boq_measurement_logs"."boq_item_id") AND "public"."has_staff_project_access"("b"."project_id"))))) OR (EXISTS ( SELECT 1
   FROM "public"."boq_items" "b"
  WHERE (("b"."id" = "boq_measurement_logs"."boq_item_id") AND "public"."is_project_owner"("b"."project_id"))))));



CREATE POLICY "delete own or owner-override petty cash" ON "public"."petty_cash_expenses" FOR DELETE USING (((("recorded_by" = "auth"."uid"()) AND "public"."has_staff_project_access"("project_id")) OR "public"."is_project_owner"("project_id")));



ALTER TABLE "public"."documents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "engineer create issues" ON "public"."issues" FOR INSERT WITH CHECK ("public"."is_project_engineer"("project_id"));



CREATE POLICY "engineer create site updates" ON "public"."site_updates" FOR INSERT WITH CHECK (("public"."is_project_engineer"("project_id") AND ("author_id" = "auth"."uid"())));



CREATE POLICY "engineer update assigned task" ON "public"."tasks" FOR UPDATE USING (("public"."is_project_engineer"("project_id") AND ("assignee_id" = "auth"."uid"())));



CREATE POLICY "engineer update milestone progress" ON "public"."milestones" FOR UPDATE USING ("public"."is_project_engineer"("project_id"));



CREATE POLICY "engineer update own draft" ON "public"."site_updates" FOR UPDATE USING (("public"."is_project_engineer"("project_id") AND ("author_id" = "auth"."uid"()) AND ("status" = 'draft'::"public"."site_update_status")));



CREATE POLICY "engineer update own reported issues" ON "public"."issues" FOR UPDATE USING (("public"."is_project_engineer"("project_id") AND ("reporter_id" = "auth"."uid"())));



ALTER TABLE "public"."estimate_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."estimate_sqft_entries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "estimate_sqft_entries_manage_owner" ON "public"."estimate_sqft_entries" USING ((EXISTS ( SELECT 1
   FROM ("public"."estimates" "e"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "e"."organization_id")))
  WHERE (("e"."id" = "estimate_sqft_entries"."estimate_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."role" = 'owner'::"public"."org_role") AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."estimates" "e"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "e"."organization_id")))
  WHERE (("e"."id" = "estimate_sqft_entries"."estimate_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."role" = 'owner'::"public"."org_role") AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "estimate_sqft_entries_select_own_org" ON "public"."estimate_sqft_entries" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."estimates" "e"
     JOIN "public"."organization_members" "om" ON (("om"."organization_id" = "e"."organization_id")))
  WHERE (("e"."id" = "estimate_sqft_entries"."estimate_id") AND ("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."estimates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."goods_receipt_notes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."grn_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."hrm_attendance" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_attendance_all" ON "public"."hrm_attendance" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_attendance_select" ON "public"."hrm_attendance" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."hrm_employee_sequences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_employee_sequences_all" ON "public"."hrm_employee_sequences" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_employee_sequences_select" ON "public"."hrm_employee_sequences" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."hrm_employees" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_employees_insert" ON "public"."hrm_employees" FOR INSERT TO "authenticated" WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_employees_select" ON "public"."hrm_employees" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_employees_update" ON "public"."hrm_employees" FOR UPDATE TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."hrm_employment_periods" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_employment_periods_all" ON "public"."hrm_employment_periods" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_employment_periods_select" ON "public"."hrm_employment_periods" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."hrm_leaves" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_leaves_all" ON "public"."hrm_leaves" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_leaves_select" ON "public"."hrm_leaves" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."hrm_payroll_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_payroll_items_all" ON "public"."hrm_payroll_items" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_payroll_items_select" ON "public"."hrm_payroll_items" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."hrm_payrolls" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_payrolls_all" ON "public"."hrm_payrolls" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_payrolls_select" ON "public"."hrm_payrolls" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."hrm_salary_history" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_salary_history_all" ON "public"."hrm_salary_history" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_salary_history_select" ON "public"."hrm_salary_history" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."hrm_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hrm_settings_all" ON "public"."hrm_settings" TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status"))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "hrm_settings_select" ON "public"."hrm_settings" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."inventory_transactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "inventory_transactions_select" ON "public"."inventory_transactions" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "organization_members"."organization_id"
   FROM "public"."organization_members"
  WHERE (("organization_members"."user_id" = "auth"."uid"()) AND ("organization_members"."status" = 'active'::"public"."client_status")))));



ALTER TABLE "public"."issues" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."material_request_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."material_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."materials" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "materials_insert" ON "public"."materials" FOR INSERT TO "authenticated" WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND (("om"."role" = 'owner'::"public"."org_role") OR (EXISTS ( SELECT 1
           FROM "public"."staff_module_permissions" "smp"
          WHERE (("smp"."organization_member_id" = "om"."id") AND ("smp"."module_key" = ANY (ARRAY['site-inventory'::"text", 'material-requests'::"text"])) AND ("smp"."can_create" = true)))))))));



CREATE POLICY "materials_select" ON "public"."materials" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "organization_members"."organization_id"
   FROM "public"."organization_members"
  WHERE (("organization_members"."user_id" = "auth"."uid"()) AND ("organization_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "materials_update" ON "public"."materials" FOR UPDATE TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND (("om"."role" = 'owner'::"public"."org_role") OR (EXISTS ( SELECT 1
           FROM "public"."staff_module_permissions" "smp"
          WHERE (("smp"."organization_member_id" = "om"."id") AND ("smp"."module_key" = ANY (ARRAY['site-inventory'::"text", 'material-requests'::"text"])) AND ("smp"."can_edit" = true)))))))));



ALTER TABLE "public"."media" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."media_documents" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."media_folders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."media_photos" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "members read own org" ON "public"."organizations" FOR SELECT USING (("public"."is_org_member"("id") OR "public"."is_super_admin"()));



CREATE POLICY "members read own org features" ON "public"."organization_features" FOR SELECT USING (("public"."is_org_member"("organization_id") OR "public"."is_super_admin"()));



CREATE POLICY "members read own org roster" ON "public"."organization_members" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."is_org_member"("organization_id") OR "public"."is_super_admin"()));



ALTER TABLE "public"."milestones" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."modules" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "org members read estimate categories" ON "public"."estimate_categories" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."estimates" "e"
  WHERE (("e"."id" = "estimate_categories"."estimate_id") AND "public"."is_org_member"("e"."organization_id")))));



CREATE POLICY "org members read estimates" ON "public"."estimates" FOR SELECT USING ("public"."is_org_member"("organization_id"));



CREATE POLICY "org members read labour settings" ON "public"."organization_labour_settings" FOR SELECT USING ("public"."is_org_member"("organization_id"));



CREATE POLICY "org members read own clients" ON "public"."clients" FOR SELECT USING (("public"."is_org_member"("organization_id") OR "public"."is_super_admin"()));



CREATE POLICY "org members read vendors" ON "public"."vendors" FOR SELECT USING ("public"."is_org_member"("organization_id"));



CREATE POLICY "org members read workers" ON "public"."workers" FOR SELECT USING ("public"."is_org_member"("organization_id"));



ALTER TABLE "public"."org_sequences" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organization_features" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organization_labour_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organization_members" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organization_modules" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organization_payment_history" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organization_payments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organization_subscriptions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."organizations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "owner create projects" ON "public"."projects" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner create visibility settings" ON "public"."project_visibility_settings" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner delete crew attendance" ON "public"."contractor_crew_attendance" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."contractor_crews" "cc"
  WHERE (("cc"."id" = "contractor_crew_attendance"."crew_id") AND "public"."is_project_owner"("cc"."project_id")))));



CREATE POLICY "owner delete documents" ON "public"."documents" FOR DELETE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner delete grn" ON "public"."goods_receipt_notes" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."purchase_orders" "po"
  WHERE (("po"."id" = "goods_receipt_notes"."purchase_order_id") AND "public"."is_project_owner"("po"."project_id")))));



CREATE POLICY "owner delete material requests" ON "public"."material_requests" FOR DELETE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner delete rfqs" ON "public"."rfqs" FOR DELETE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner delete tasks" ON "public"."tasks" FOR DELETE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner delete worker attendance" ON "public"."worker_attendance" FOR DELETE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner edit any site update" ON "public"."site_updates" FOR UPDATE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage boq items" ON "public"."boq_items" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage boq sections" ON "public"."boq_sections" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage change orders" ON "public"."change_orders" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage clients" ON "public"."clients" USING ("public"."is_org_owner"("organization_id")) WITH CHECK ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner manage decision options" ON "public"."decision_options" USING ((EXISTS ( SELECT 1
   FROM "public"."decisions" "d"
  WHERE (("d"."id" = "decision_options"."decision_id") AND "public"."is_project_owner"("d"."project_id")))));



CREATE POLICY "owner manage decisions" ON "public"."decisions" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage documents" ON "public"."documents" FOR UPDATE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage estimates" ON "public"."estimates" USING ("public"."is_org_owner"("organization_id")) WITH CHECK ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner manage issues" ON "public"."issues" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage labour settings" ON "public"."organization_labour_settings" USING ("public"."is_org_owner"("organization_id")) WITH CHECK ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner manage material requests" ON "public"."material_requests" FOR UPDATE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage media" ON "public"."media" FOR UPDATE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage media documents" ON "public"."media_documents" TO "authenticated" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage media folders" ON "public"."media_folders" TO "authenticated" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage media photos" ON "public"."media_photos" TO "authenticated" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage members" ON "public"."organization_members" FOR INSERT WITH CHECK ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner manage project clients" ON "public"."project_clients" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage project roster" ON "public"."project_members" FOR INSERT WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage rfqs" ON "public"."rfqs" FOR INSERT WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage tasks" ON "public"."tasks" FOR INSERT WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage tokens" ON "public"."client_access_tokens" USING ("public"."is_project_owner"(( SELECT "project_clients"."project_id"
   FROM "public"."project_clients"
  WHERE ("project_clients"."id" = "client_access_tokens"."project_client_id")))) WITH CHECK ("public"."is_project_owner"(( SELECT "project_clients"."project_id"
   FROM "public"."project_clients"
  WHERE ("project_clients"."id" = "client_access_tokens"."project_client_id"))));



CREATE POLICY "owner manage vendors" ON "public"."vendors" USING ("public"."is_org_owner"("organization_id")) WITH CHECK ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner manage visibility settings" ON "public"."project_visibility_settings" FOR UPDATE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage worker assignments" ON "public"."worker_project_assignments" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner manage workers" ON "public"."workers" USING ("public"."is_org_owner"("organization_id")) WITH CHECK ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner post manual spend" ON "public"."cost_spend_entries" FOR INSERT TO "authenticated" WITH CHECK ((("source_type" = 'manual'::"public"."cost_spend_source") AND ("recorded_by" = "auth"."uid"()) AND "public"."is_project_owner"("project_id") AND (("boq_item_id" IS NULL) OR (EXISTS ( SELECT 1
   FROM "public"."boq_items" "b"
  WHERE (("b"."id" = "cost_spend_entries"."boq_item_id") AND ("b"."project_id" = "cost_spend_entries"."project_id") AND "public"."is_project_owner"("b"."project_id")))))));



CREATE POLICY "owner read decision responses" ON "public"."decision_responses" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."decisions" "d"
  WHERE (("d"."id" = "decision_responses"."decision_id") AND "public"."is_project_owner"("d"."project_id")))));



CREATE POLICY "owner read documents" ON "public"."documents" FOR SELECT TO "authenticated" USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner read media" ON "public"."media" FOR SELECT TO "authenticated" USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner remove from project roster" ON "public"."project_members" FOR DELETE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner remove members" ON "public"."organization_members" FOR DELETE USING ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner update any task" ON "public"."tasks" FOR UPDATE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner update members" ON "public"."organization_members" FOR UPDATE USING ("public"."is_org_owner"("organization_id"));



CREATE POLICY "owner update own org" ON "public"."organizations" FOR UPDATE USING ("public"."is_org_owner"("id"));



CREATE POLICY "owner update own projects" ON "public"."projects" FOR UPDATE TO "authenticated" USING ("public"."is_project_owner"("id")) WITH CHECK ("public"."is_project_owner"("id"));



CREATE POLICY "owner update project roster" ON "public"."project_members" FOR UPDATE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner update rfqs" ON "public"."rfqs" FOR UPDATE USING ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner write estimate categories" ON "public"."estimate_categories" USING ((EXISTS ( SELECT 1
   FROM "public"."estimates" "e"
  WHERE (("e"."id" = "estimate_categories"."estimate_id") AND "public"."is_org_owner"("e"."organization_id"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."estimates" "e"
  WHERE (("e"."id" = "estimate_categories"."estimate_id") AND "public"."is_org_owner"("e"."organization_id")))));



CREATE POLICY "owner write milestones" ON "public"."milestones" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner write phases" ON "public"."phases" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner write po items" ON "public"."purchase_order_items" USING ((EXISTS ( SELECT 1
   FROM "public"."purchase_orders" "po"
  WHERE (("po"."id" = "purchase_order_items"."purchase_order_id") AND "public"."is_project_owner"("po"."project_id")))));



CREATE POLICY "owner write purchase orders" ON "public"."purchase_orders" USING ("public"."is_project_owner"("project_id")) WITH CHECK ("public"."is_project_owner"("project_id"));



CREATE POLICY "owner write rfq invitations" ON "public"."rfq_vendor_invitations" USING ((EXISTS ( SELECT 1
   FROM "public"."rfqs" "r"
  WHERE (("r"."id" = "rfq_vendor_invitations"."rfq_id") AND "public"."is_project_owner"("r"."project_id")))));



CREATE POLICY "owner write rfq items" ON "public"."rfq_items" USING ((EXISTS ( SELECT 1
   FROM "public"."rfqs" "r"
  WHERE (("r"."id" = "rfq_items"."rfq_id") AND "public"."is_project_owner"("r"."project_id")))));



CREATE POLICY "owner write rfq quote items" ON "public"."rfq_quote_items" USING ((EXISTS ( SELECT 1
   FROM ("public"."rfq_quotes" "q"
     JOIN "public"."rfqs" "r" ON (("r"."id" = "q"."rfq_id")))
  WHERE (("q"."id" = "rfq_quote_items"."quote_id") AND "public"."is_project_owner"("r"."project_id")))));



CREATE POLICY "owner write rfq quotes" ON "public"."rfq_quotes" USING ((EXISTS ( SELECT 1
   FROM "public"."rfqs" "r"
  WHERE (("r"."id" = "rfq_quotes"."rfq_id") AND "public"."is_project_owner"("r"."project_id")))));



CREATE POLICY "owner write vendor invoices" ON "public"."vendor_invoices" USING ((EXISTS ( SELECT 1
   FROM "public"."purchase_orders" "po"
  WHERE (("po"."id" = "vendor_invoices"."purchase_order_id") AND "public"."is_project_owner"("po"."project_id")))));



CREATE POLICY "payment read access" ON "public"."organization_payments" FOR SELECT USING (("public"."is_super_admin"() OR "public"."is_org_owner"("organization_id")));



ALTER TABLE "public"."payment_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."petty_cash_expenses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."phases" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."procurement" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."project_clients" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."project_members" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."project_petty_cash_sequences" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."project_visibility_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."projects" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."purchase_order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."purchase_orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rfq_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rfq_quote_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rfq_quotes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rfq_vendor_invitations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rfqs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "same organization profiles read" ON "public"."profiles" FOR SELECT USING ("public"."can_read_profile"("id"));



CREATE POLICY "self read" ON "public"."profiles" FOR SELECT USING ((("id" = "auth"."uid"()) OR "public"."is_super_admin"()));



CREATE POLICY "self update" ON "public"."profiles" FOR UPDATE USING (("id" = "auth"."uid"()));



ALTER TABLE "public"."site_inventory" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "site_inventory_select" ON "public"."site_inventory" FOR SELECT TO "authenticated" USING (("organization_id" IN ( SELECT "organization_members"."organization_id"
   FROM "public"."organization_members"
  WHERE (("organization_members"."user_id" = "auth"."uid"()) AND ("organization_members"."status" = 'active'::"public"."client_status")))));



CREATE POLICY "site_inventory_update" ON "public"."site_inventory" FOR UPDATE TO "authenticated" USING (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND (("om"."role" = 'owner'::"public"."org_role") OR (EXISTS ( SELECT 1
           FROM "public"."staff_module_permissions" "smp"
          WHERE (("smp"."organization_member_id" = "om"."id") AND ("smp"."module_key" = ANY (ARRAY['site-inventory'::"text", 'material-requests'::"text"])) AND ("smp"."can_edit" = true))))))))) WITH CHECK (("organization_id" IN ( SELECT "om"."organization_id"
   FROM "public"."organization_members" "om"
  WHERE (("om"."user_id" = "auth"."uid"()) AND ("om"."status" = 'active'::"public"."client_status") AND (("om"."role" = 'owner'::"public"."org_role") OR (EXISTS ( SELECT 1
           FROM "public"."staff_module_permissions" "smp"
          WHERE (("smp"."organization_member_id" = "om"."id") AND ("smp"."module_key" = ANY (ARRAY['site-inventory'::"text", 'material-requests'::"text"])) AND ("smp"."can_edit" = true)))))))));



ALTER TABLE "public"."site_updates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "staff create material requests" ON "public"."material_requests" FOR INSERT WITH CHECK (("public"."has_staff_project_access"("project_id") AND ("requested_by" = "auth"."uid"())));



CREATE POLICY "staff log measurements" ON "public"."boq_measurement_logs" FOR INSERT WITH CHECK ((("logged_by" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."boq_items" "b"
  WHERE (("b"."id" = "boq_measurement_logs"."boq_item_id") AND "public"."has_staff_project_access"("b"."project_id"))))));



CREATE POLICY "staff mark crew attendance" ON "public"."contractor_crew_attendance" FOR INSERT WITH CHECK ((("marked_by" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."contractor_crews" "cc"
  WHERE (("cc"."id" = "contractor_crew_attendance"."crew_id") AND "public"."has_staff_project_access"("cc"."project_id"))))));



CREATE POLICY "staff mark worker attendance" ON "public"."worker_attendance" FOR INSERT WITH CHECK (("public"."has_staff_project_access"("project_id") AND ("marked_by" = "auth"."uid"())));



CREATE POLICY "staff read accessible projects" ON "public"."projects" FOR SELECT TO "authenticated" USING (("public"."has_staff_project_access"("id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read boq items" ON "public"."boq_items" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read boq sections" ON "public"."boq_sections" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read change orders" ON "public"."change_orders" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read cost spend entries" ON "public"."cost_spend_entries" FOR SELECT TO "authenticated" USING (((("boq_item_id" IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."boq_items" "b"
  WHERE (("b"."id" = "cost_spend_entries"."boq_item_id") AND ("public"."has_staff_project_access"("b"."project_id") OR "public"."is_super_admin"()))))) OR (("boq_item_id" IS NULL) AND ("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()))));



CREATE POLICY "staff read crew attendance" ON "public"."contractor_crew_attendance" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."contractor_crews" "cc"
  WHERE (("cc"."id" = "contractor_crew_attendance"."crew_id") AND ("public"."has_staff_project_access"("cc"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read decision options" ON "public"."decision_options" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."decisions" "d"
  WHERE (("d"."id" = "decision_options"."decision_id") AND "public"."has_staff_project_access"("d"."project_id")))));



CREATE POLICY "staff read decision responses" ON "public"."decision_responses" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."decisions" "d"
  WHERE (("d"."id" = "decision_responses"."decision_id") AND "public"."has_staff_project_access"("d"."project_id")))));



CREATE POLICY "staff read decisions" ON "public"."decisions" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read documents" ON "public"."documents" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read grn" ON "public"."goods_receipt_notes" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."purchase_orders" "po"
  WHERE (("po"."id" = "goods_receipt_notes"."purchase_order_id") AND ("public"."has_staff_project_access"("po"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read grn items" ON "public"."grn_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."goods_receipt_notes" "g"
     JOIN "public"."purchase_orders" "po" ON (("po"."id" = "g"."purchase_order_id")))
  WHERE (("g"."id" = "grn_items"."grn_id") AND ("public"."has_staff_project_access"("po"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read issues" ON "public"."issues" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read material requests" ON "public"."material_requests" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read measurement logs" ON "public"."boq_measurement_logs" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."boq_items" "b"
  WHERE (("b"."id" = "boq_measurement_logs"."boq_item_id") AND ("public"."has_staff_project_access"("b"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read media" ON "public"."media" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read media documents" ON "public"."media_documents" FOR SELECT TO "authenticated" USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read media folders" ON "public"."media_folders" FOR SELECT TO "authenticated" USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read media photos" ON "public"."media_photos" FOR SELECT TO "authenticated" USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read milestones" ON "public"."milestones" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read mr items" ON "public"."material_request_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."material_requests" "mr"
  WHERE (("mr"."id" = "material_request_items"."material_request_id") AND ("public"."has_staff_project_access"("mr"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read own org audit logs" ON "public"."audit_logs" FOR SELECT USING (("public"."is_org_member"("organization_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read own project roster" ON "public"."project_members" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read petty cash" ON "public"."petty_cash_expenses" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read phases" ON "public"."phases" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read po items" ON "public"."purchase_order_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."purchase_orders" "po"
  WHERE (("po"."id" = "purchase_order_items"."purchase_order_id") AND ("public"."has_staff_project_access"("po"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read project clients" ON "public"."project_clients" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read purchase orders" ON "public"."purchase_orders" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read rfq invitations" ON "public"."rfq_vendor_invitations" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."rfqs" "r"
  WHERE (("r"."id" = "rfq_vendor_invitations"."rfq_id") AND ("public"."has_staff_project_access"("r"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read rfq items" ON "public"."rfq_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."rfqs" "r"
  WHERE (("r"."id" = "rfq_items"."rfq_id") AND ("public"."has_staff_project_access"("r"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read rfq quote items" ON "public"."rfq_quote_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."rfq_quotes" "q"
     JOIN "public"."rfqs" "r" ON (("r"."id" = "q"."rfq_id")))
  WHERE (("q"."id" = "rfq_quote_items"."quote_id") AND ("public"."has_staff_project_access"("r"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read rfq quotes" ON "public"."rfq_quotes" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."rfqs" "r"
  WHERE (("r"."id" = "rfq_quotes"."rfq_id") AND ("public"."has_staff_project_access"("r"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read rfqs" ON "public"."rfqs" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read site updates" ON "public"."site_updates" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read tasks" ON "public"."tasks" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read vendor invoices" ON "public"."vendor_invoices" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."purchase_orders" "po"
  WHERE (("po"."id" = "vendor_invoices"."purchase_order_id") AND ("public"."has_staff_project_access"("po"."project_id") OR "public"."is_super_admin"())))));



CREATE POLICY "staff read visibility settings" ON "public"."project_visibility_settings" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read worker assignments" ON "public"."worker_project_assignments" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff read worker attendance" ON "public"."worker_attendance" FOR SELECT USING (("public"."has_staff_project_access"("project_id") OR "public"."is_super_admin"()));



CREATE POLICY "staff record grn" ON "public"."goods_receipt_notes" FOR INSERT WITH CHECK ((("received_by" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."purchase_orders" "po"
  WHERE (("po"."id" = "goods_receipt_notes"."purchase_order_id") AND "public"."has_staff_project_access"("po"."project_id"))))));



CREATE POLICY "staff record petty cash" ON "public"."petty_cash_expenses" FOR INSERT WITH CHECK (("public"."has_staff_project_access"("project_id") AND ("recorded_by" = "auth"."uid"())));



CREATE POLICY "staff update crew attendance" ON "public"."contractor_crew_attendance" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."contractor_crews" "cc"
  WHERE (("cc"."id" = "contractor_crew_attendance"."crew_id") AND "public"."has_staff_project_access"("cc"."project_id")))));



CREATE POLICY "staff update grn" ON "public"."goods_receipt_notes" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."purchase_orders" "po"
  WHERE (("po"."id" = "goods_receipt_notes"."purchase_order_id") AND "public"."has_staff_project_access"("po"."project_id")))));



CREATE POLICY "staff update worker attendance" ON "public"."worker_attendance" FOR UPDATE USING ("public"."has_staff_project_access"("project_id"));



CREATE POLICY "staff upload documents" ON "public"."documents" FOR INSERT WITH CHECK ("public"."has_staff_project_access"("project_id"));



CREATE POLICY "staff upload media" ON "public"."media" FOR INSERT WITH CHECK ("public"."has_staff_project_access"("project_id"));



CREATE POLICY "staff write grn items" ON "public"."grn_items" USING ((EXISTS ( SELECT 1
   FROM ("public"."goods_receipt_notes" "g"
     JOIN "public"."purchase_orders" "po" ON (("po"."id" = "g"."purchase_order_id")))
  WHERE (("g"."id" = "grn_items"."grn_id") AND "public"."has_staff_project_access"("po"."project_id")))));



CREATE POLICY "staff write mr items" ON "public"."material_request_items" USING ((EXISTS ( SELECT 1
   FROM "public"."material_requests" "mr"
  WHERE (("mr"."id" = "material_request_items"."material_request_id") AND "public"."has_staff_project_access"("mr"."project_id")))));



ALTER TABLE "public"."staff_module_permissions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "super admin delete organization members" ON "public"."organization_members" FOR DELETE TO "authenticated" USING ("public"."is_super_admin"());



CREATE POLICY "super admin full read" ON "public"."profiles" FOR SELECT USING ("public"."is_super_admin"());



CREATE POLICY "super admin manage features" ON "public"."organization_features" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());



CREATE POLICY "super admin manage orgs" ON "public"."organizations" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());



CREATE POLICY "super admin manage payments" ON "public"."organization_payments" FOR UPDATE USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());



CREATE POLICY "super admin update organization members" ON "public"."organization_members" FOR UPDATE TO "authenticated" USING ("public"."is_super_admin"()) WITH CHECK ("public"."is_super_admin"());



ALTER TABLE "public"."tasks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "uploader delete own media" ON "public"."media" FOR DELETE USING ((("uploaded_by" = "auth"."uid"()) OR "public"."is_project_owner"("project_id")));



CREATE POLICY "user mark own notification read" ON "public"."notifications" FOR UPDATE USING (("recipient_user_id" = "auth"."uid"())) WITH CHECK (("recipient_user_id" = "auth"."uid"()));



CREATE POLICY "user read own notifications" ON "public"."notifications" FOR SELECT USING (("recipient_user_id" = "auth"."uid"()));



ALTER TABLE "public"."vendor_invoices" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."vendor_ledger_entries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."vendor_payments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."vendors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."worker_attendance" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."worker_project_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."workers" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON TYPE "public"."boq_item_kind" TO "anon";
GRANT ALL ON TYPE "public"."boq_item_kind" TO "authenticated";
GRANT ALL ON TYPE "public"."boq_item_kind" TO "service_role";



GRANT ALL ON FUNCTION "public"."array_position"("p_categories" "public"."standard_category"[], "p_category" "text", "p_start" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."array_position"("p_categories" "public"."standard_category"[], "p_category" "text", "p_start" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_position"("p_categories" "public"."standard_category"[], "p_category" "text", "p_start" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."audit_issue_visibility_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."audit_issue_visibility_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."audit_issue_visibility_change"() TO "service_role";



GRANT ALL ON FUNCTION "public"."audit_media_visibility_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."audit_media_visibility_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."audit_media_visibility_change"() TO "service_role";



GRANT ALL ON FUNCTION "public"."audit_site_update_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."audit_site_update_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."audit_site_update_change"() TO "service_role";



GRANT ALL ON FUNCTION "public"."audit_visibility_toggle_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."audit_visibility_toggle_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."audit_visibility_toggle_change"() TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_project_progress"("p_project_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_project_progress"("p_project_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_project_progress"("p_project_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."can_read_profile"("target_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."can_read_profile"("target_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_read_profile"("target_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_overdue_organization_subscriptions"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_overdue_organization_subscriptions"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_overdue_organization_subscriptions"() TO "service_role";



GRANT ALL ON FUNCTION "public"."client_has_project_access"("p_project_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."client_has_project_access"("p_project_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."client_has_project_access"("p_project_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."convert_estimate_to_project"("p_estimate_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."convert_estimate_to_project"("p_estimate_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."convert_estimate_to_project"("p_estimate_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."convert_estimate_with_details"("p_estimate_id" "uuid", "p_name" "text", "p_status" "text", "p_project_type" "text", "p_address" "text", "p_manager_name" "text", "p_budget" numeric, "p_floor_count" integer, "p_start_date" "date", "p_target_completion_date" "date", "p_labour_model" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."convert_estimate_with_details"("p_estimate_id" "uuid", "p_name" "text", "p_status" "text", "p_project_type" "text", "p_address" "text", "p_manager_name" "text", "p_budget" numeric, "p_floor_count" integer, "p_start_date" "date", "p_target_completion_date" "date", "p_labour_model" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."convert_estimate_with_details"("p_estimate_id" "uuid", "p_name" "text", "p_status" "text", "p_project_type" "text", "p_address" "text", "p_manager_name" "text", "p_budget" numeric, "p_floor_count" integer, "p_start_date" "date", "p_target_completion_date" "date", "p_labour_model" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_default_visibility_settings"() TO "anon";
GRANT ALL ON FUNCTION "public"."create_default_visibility_settings"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_default_visibility_settings"() TO "service_role";



GRANT ALL ON FUNCTION "public"."create_initial_organization_payment"() TO "anon";
GRANT ALL ON FUNCTION "public"."create_initial_organization_payment"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_initial_organization_payment"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_project"("p_name" "text", "p_code" "text", "p_description" "text", "p_address" "text", "p_start_date" "date", "p_target_completion_date" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_project"("p_name" "text", "p_code" "text", "p_description" "text", "p_address" "text", "p_start_date" "date", "p_target_completion_date" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."create_project"("p_name" "text", "p_code" "text", "p_description" "text", "p_address" "text", "p_start_date" "date", "p_target_completion_date" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_project"("p_name" "text", "p_code" "text", "p_description" "text", "p_address" "text", "p_start_date" "date", "p_target_completion_date" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_grn_receipt_limit"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_grn_receipt_limit"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_grn_receipt_limit"() TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_client_access_token"("p_project_client_id" "uuid", "p_expiry_days" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."generate_client_access_token"("p_project_client_id" "uuid", "p_expiry_days" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_client_access_token"("p_project_client_id" "uuid", "p_expiry_days" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_hrm_employee_code"("p_organization_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."generate_hrm_employee_code"("p_organization_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_hrm_employee_code"("p_organization_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_material_code"("p_organization_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."generate_material_code"("p_organization_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_material_code"("p_organization_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."has_staff_project_access"("p_project_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."has_staff_project_access"("p_project_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."has_staff_project_access"("p_project_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_org_member"("p_org_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_org_member"("p_org_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_org_member"("p_org_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_org_owner"("p_org_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_org_owner"("p_org_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_org_owner"("p_org_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_project_engineer"("p_project_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_project_engineer"("p_project_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_project_engineer"("p_project_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_project_owner"("p_project_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_project_owner"("p_project_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_project_owner"("p_project_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_super_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_super_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_super_admin"() TO "service_role";



GRANT ALL ON FUNCTION "public"."maintain_invoice_status"() TO "anon";
GRANT ALL ON FUNCTION "public"."maintain_invoice_status"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."maintain_invoice_status"() TO "service_role";



GRANT ALL ON FUNCTION "public"."next_sequence_number"("p_org_id" "uuid", "p_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."next_sequence_number"("p_org_id" "uuid", "p_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."next_sequence_number"("p_org_id" "uuid", "p_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."notify_change_order_response"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_change_order_response"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_change_order_response"() TO "service_role";



GRANT ALL ON FUNCTION "public"."notify_decision_response"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_decision_response"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_decision_response"() TO "service_role";



GRANT ALL ON FUNCTION "public"."notify_issue_events"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_issue_events"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_issue_events"() TO "service_role";



GRANT ALL ON FUNCTION "public"."notify_org_owners"("p_org_id" "uuid", "p_project_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_related_entity_type" "text", "p_related_entity_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."notify_org_owners"("p_org_id" "uuid", "p_project_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_related_entity_type" "text", "p_related_entity_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_org_owners"("p_org_id" "uuid", "p_project_id" "uuid", "p_title" "text", "p_body" "text", "p_type" "text", "p_related_entity_type" "text", "p_related_entity_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."notify_site_update_submitted"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_site_update_submitted"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_site_update_submitted"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_inventory_transaction_mutation"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_inventory_transaction_mutation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_inventory_transaction_mutation"() TO "service_role";



GRANT ALL ON FUNCTION "public"."process_inventory_movement"("p_organization_id" "uuid", "p_project_id" "uuid", "p_material_id" "uuid", "p_transaction_type" "text", "p_quantity" numeric, "p_unit_cost" numeric, "p_reference_number" "text", "p_supplier_name" "text", "p_contractor_crew_id" "uuid", "p_worker_id" "uuid", "p_task_id" "uuid", "p_phase_id" "uuid", "p_issued_to_name" "text", "p_notes" "text", "p_original_transaction_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."process_inventory_movement"("p_organization_id" "uuid", "p_project_id" "uuid", "p_material_id" "uuid", "p_transaction_type" "text", "p_quantity" numeric, "p_unit_cost" numeric, "p_reference_number" "text", "p_supplier_name" "text", "p_contractor_crew_id" "uuid", "p_worker_id" "uuid", "p_task_id" "uuid", "p_phase_id" "uuid", "p_issued_to_name" "text", "p_notes" "text", "p_original_transaction_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."process_inventory_movement"("p_organization_id" "uuid", "p_project_id" "uuid", "p_material_id" "uuid", "p_transaction_type" "text", "p_quantity" numeric, "p_unit_cost" numeric, "p_reference_number" "text", "p_supplier_name" "text", "p_contractor_crew_id" "uuid", "p_worker_id" "uuid", "p_task_id" "uuid", "p_phase_id" "uuid", "p_issued_to_name" "text", "p_notes" "text", "p_original_transaction_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."process_subscription_payments"() TO "anon";
GRANT ALL ON FUNCTION "public"."process_subscription_payments"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."process_subscription_payments"() TO "service_role";



GRANT ALL ON FUNCTION "public"."redeem_client_token"("p_token" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."redeem_client_token"("p_token" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."redeem_client_token"("p_token" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."respond_to_change_order"("p_change_order_id" "uuid", "p_response" "public"."change_order_response", "p_notes" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."respond_to_change_order"("p_change_order_id" "uuid", "p_response" "public"."change_order_response", "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."respond_to_change_order"("p_change_order_id" "uuid", "p_response" "public"."change_order_response", "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."respond_to_change_order"("p_change_order_id" "uuid", "p_response" "public"."change_order_response", "p_notes" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."respond_to_decision"("p_decision_id" "uuid", "p_selected_option_id" "uuid", "p_notes" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."respond_to_decision"("p_decision_id" "uuid", "p_selected_option_id" "uuid", "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."respond_to_decision"("p_decision_id" "uuid", "p_selected_option_id" "uuid", "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."respond_to_decision"("p_decision_id" "uuid", "p_selected_option_id" "uuid", "p_notes" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."revoke_client_access_token"("p_token_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."revoke_client_access_token"("p_token_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."revoke_client_access_token"("p_token_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "anon";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "service_role";



GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."submit_organization_payment"("p_payment_id" "uuid", "p_reference" "text", "p_proof_url" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."submit_organization_payment"("p_payment_id" "uuid", "p_reference" "text", "p_proof_url" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."submit_organization_payment"("p_payment_id" "uuid", "p_reference" "text", "p_proof_url" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."submit_organization_payment"("p_payment_id" "uuid", "p_reference" "text", "p_proof_url" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."super_admin_reject_payment"("p_payment_id" "uuid", "p_reason" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."super_admin_reject_payment"("p_payment_id" "uuid", "p_reason" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."super_admin_reject_payment"("p_payment_id" "uuid", "p_reason" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."super_admin_verify_payment"("p_payment_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."super_admin_verify_payment"("p_payment_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."super_admin_verify_payment"("p_payment_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."super_admin_verify_payment"("p_payment_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."sync_estimate_total"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_estimate_total"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_estimate_total"() TO "service_role";



GRANT ALL ON FUNCTION "public"."sync_milestone_project_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_milestone_project_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_milestone_project_id"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."toggle_project_visibility"("p_project_id" "uuid", "p_category" "text", "p_new_value" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."toggle_project_visibility"("p_project_id" "uuid", "p_category" "text", "p_new_value" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."toggle_project_visibility"("p_project_id" "uuid", "p_category" "text", "p_new_value" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."toggle_project_visibility"("p_project_id" "uuid", "p_category" "text", "p_new_value" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_assign_estimate_number"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_assign_estimate_number"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_assign_estimate_number"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_assign_grn_number"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_assign_grn_number"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_assign_grn_number"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_assign_material_request_number"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_assign_material_request_number"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_assign_material_request_number"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_assign_petty_cash_number"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_assign_petty_cash_number"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_assign_petty_cash_number"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_assign_po_number"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_assign_po_number"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_assign_po_number"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_assign_rfq_number"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_assign_rfq_number"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_assign_rfq_number"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_boq_item_milestone_sync"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_boq_item_milestone_sync"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_boq_item_milestone_sync"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_boq_measurement_log_sync"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_boq_measurement_log_sync"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_boq_measurement_log_sync"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_boq_section_phase_sync"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_boq_section_phase_sync"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_boq_section_phase_sync"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_enforce_computed_progress"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_enforce_computed_progress"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_enforce_computed_progress"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_enforce_estimate_lock"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_enforce_estimate_lock"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_enforce_estimate_lock"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_enforce_estimate_lock_sqft"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_enforce_estimate_lock_sqft"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_enforce_estimate_lock_sqft"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_grn_to_inventory_movement"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_grn_to_inventory_movement"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_grn_to_inventory_movement"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_inventory_received_to_boq"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_inventory_received_to_boq"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_inventory_received_to_boq"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_link_project_from_estimate"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_link_project_from_estimate"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_link_project_from_estimate"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_post_attendance_labor_cost"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_post_attendance_labor_cost"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_post_attendance_labor_cost"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_post_grn_cost"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_post_grn_cost"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_post_grn_cost"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_post_petty_cash_cost"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_post_petty_cash_cost"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_post_petty_cash_cost"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_prevent_material_overuse"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_prevent_material_overuse"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_prevent_material_overuse"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_recalc_project_progress_from_milestones"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_recalc_project_progress_from_milestones"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_recalc_project_progress_from_milestones"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_recompute_estimate_total"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_recompute_estimate_total"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_recompute_estimate_total"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_recompute_po_total"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_recompute_po_total"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_recompute_po_total"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_recompute_quote_total"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_recompute_quote_total"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_recompute_quote_total"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_seed_estimate_categories"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_seed_estimate_categories"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_seed_estimate_categories"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_sync_petty_cash_cost_entry"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_sync_petty_cash_cost_entry"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_sync_petty_cash_cost_entry"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_validate_boq_material_request"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_validate_boq_material_request"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_validate_boq_material_request"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_estimate_draft"("p_estimate_id" "uuid", "p_client_id" "uuid", "p_client_name" "text", "p_requested_by" "text", "p_project_name" "text", "p_project_type" "text", "p_valid_until" "date", "p_notes" "text", "p_discount_amount" numeric, "p_tax_amount" numeric, "p_items" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."update_estimate_draft"("p_estimate_id" "uuid", "p_client_id" "uuid", "p_client_name" "text", "p_requested_by" "text", "p_project_name" "text", "p_project_type" "text", "p_valid_until" "date", "p_notes" "text", "p_discount_amount" numeric, "p_tax_amount" numeric, "p_items" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_estimate_draft"("p_estimate_id" "uuid", "p_client_id" "uuid", "p_client_name" "text", "p_requested_by" "text", "p_project_name" "text", "p_project_type" "text", "p_valid_until" "date", "p_notes" "text", "p_discount_amount" numeric, "p_tax_amount" numeric, "p_items" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."upsert_boq_item_milestone"("p_boq_item_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."upsert_boq_item_milestone"("p_boq_item_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."upsert_boq_item_milestone"("p_boq_item_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."upsert_milestone_progress_for_item"("p_boq_item_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."upsert_milestone_progress_for_item"("p_boq_item_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."upsert_milestone_progress_for_item"("p_boq_item_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."validate_phase_project_match"() TO "anon";
GRANT ALL ON FUNCTION "public"."validate_phase_project_match"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_phase_project_match"() TO "service_role";



GRANT ALL ON FUNCTION "public"."verify_organization_payment"("p_subscription_id" "uuid", "p_verified_by" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."verify_organization_payment"("p_subscription_id" "uuid", "p_verified_by" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."verify_organization_payment"("p_subscription_id" "uuid", "p_verified_by" "uuid") TO "service_role";



GRANT ALL ON TABLE "public"."approval_requests" TO "anon";
GRANT ALL ON TABLE "public"."approval_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."approval_requests" TO "service_role";



GRANT ALL ON TABLE "public"."audit_logs" TO "anon";
GRANT ALL ON TABLE "public"."audit_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."audit_logs" TO "service_role";



GRANT ALL ON TABLE "public"."boq_capture_applications" TO "anon";
GRANT ALL ON TABLE "public"."boq_capture_applications" TO "authenticated";
GRANT ALL ON TABLE "public"."boq_capture_applications" TO "service_role";



GRANT ALL ON TABLE "public"."boq_items" TO "anon";
GRANT ALL ON TABLE "public"."boq_items" TO "authenticated";
GRANT ALL ON TABLE "public"."boq_items" TO "service_role";



GRANT ALL ON TABLE "public"."cost_spend_entries" TO "anon";
GRANT ALL ON TABLE "public"."cost_spend_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."cost_spend_entries" TO "service_role";



GRANT ALL ON TABLE "public"."boq_item_cost_summary" TO "anon";
GRANT ALL ON TABLE "public"."boq_item_cost_summary" TO "authenticated";
GRANT ALL ON TABLE "public"."boq_item_cost_summary" TO "service_role";



GRANT ALL ON TABLE "public"."boq_measurement_logs" TO "anon";
GRANT ALL ON TABLE "public"."boq_measurement_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."boq_measurement_logs" TO "service_role";



GRANT ALL ON TABLE "public"."boq_item_current_progress" TO "anon";
GRANT ALL ON TABLE "public"."boq_item_current_progress" TO "authenticated";
GRANT ALL ON TABLE "public"."boq_item_current_progress" TO "service_role";



GRANT ALL ON TABLE "public"."boq_material_captures" TO "anon";
GRANT ALL ON TABLE "public"."boq_material_captures" TO "authenticated";
GRANT ALL ON TABLE "public"."boq_material_captures" TO "service_role";



GRANT ALL ON TABLE "public"."boq_sections" TO "anon";
GRANT ALL ON TABLE "public"."boq_sections" TO "authenticated";
GRANT ALL ON TABLE "public"."boq_sections" TO "service_role";



GRANT ALL ON TABLE "public"."change_orders" TO "anon";
GRANT ALL ON TABLE "public"."change_orders" TO "authenticated";
GRANT ALL ON TABLE "public"."change_orders" TO "service_role";



GRANT ALL ON TABLE "public"."client_access_tokens" TO "anon";
GRANT ALL ON TABLE "public"."client_access_tokens" TO "authenticated";
GRANT ALL ON TABLE "public"."client_access_tokens" TO "service_role";



GRANT ALL ON TABLE "public"."client_sessions" TO "anon";
GRANT ALL ON TABLE "public"."client_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."client_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."clients" TO "anon";
GRANT ALL ON TABLE "public"."clients" TO "authenticated";
GRANT ALL ON TABLE "public"."clients" TO "service_role";



GRANT ALL ON TABLE "public"."contractor_crew_attendance" TO "anon";
GRANT ALL ON TABLE "public"."contractor_crew_attendance" TO "authenticated";
GRANT ALL ON TABLE "public"."contractor_crew_attendance" TO "service_role";



GRANT ALL ON TABLE "public"."contractor_crew_project_assignments" TO "anon";
GRANT ALL ON TABLE "public"."contractor_crew_project_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."contractor_crew_project_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."contractor_crews" TO "anon";
GRANT ALL ON TABLE "public"."contractor_crews" TO "authenticated";
GRANT ALL ON TABLE "public"."contractor_crews" TO "service_role";



GRANT ALL ON TABLE "public"."cost_control_summary" TO "anon";
GRANT ALL ON TABLE "public"."cost_control_summary" TO "authenticated";
GRANT ALL ON TABLE "public"."cost_control_summary" TO "service_role";



GRANT ALL ON TABLE "public"."decision_options" TO "anon";
GRANT ALL ON TABLE "public"."decision_options" TO "authenticated";
GRANT ALL ON TABLE "public"."decision_options" TO "service_role";



GRANT ALL ON TABLE "public"."decision_responses" TO "anon";
GRANT ALL ON TABLE "public"."decision_responses" TO "authenticated";
GRANT ALL ON TABLE "public"."decision_responses" TO "service_role";



GRANT ALL ON TABLE "public"."decisions" TO "anon";
GRANT ALL ON TABLE "public"."decisions" TO "authenticated";
GRANT ALL ON TABLE "public"."decisions" TO "service_role";



GRANT ALL ON TABLE "public"."documents" TO "anon";
GRANT ALL ON TABLE "public"."documents" TO "authenticated";
GRANT ALL ON TABLE "public"."documents" TO "service_role";



GRANT ALL ON TABLE "public"."estimate_categories" TO "anon";
GRANT ALL ON TABLE "public"."estimate_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."estimate_categories" TO "service_role";



GRANT ALL ON TABLE "public"."estimate_sqft_entries" TO "anon";
GRANT ALL ON TABLE "public"."estimate_sqft_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."estimate_sqft_entries" TO "service_role";



GRANT ALL ON TABLE "public"."estimates" TO "anon";
GRANT ALL ON TABLE "public"."estimates" TO "authenticated";
GRANT ALL ON TABLE "public"."estimates" TO "service_role";



GRANT ALL ON TABLE "public"."goods_receipt_notes" TO "anon";
GRANT ALL ON TABLE "public"."goods_receipt_notes" TO "authenticated";
GRANT ALL ON TABLE "public"."goods_receipt_notes" TO "service_role";



GRANT ALL ON TABLE "public"."grn_items" TO "anon";
GRANT ALL ON TABLE "public"."grn_items" TO "authenticated";
GRANT ALL ON TABLE "public"."grn_items" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_attendance" TO "anon";
GRANT ALL ON TABLE "public"."hrm_attendance" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_attendance" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_employee_sequences" TO "anon";
GRANT ALL ON TABLE "public"."hrm_employee_sequences" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_employee_sequences" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_employees" TO "anon";
GRANT ALL ON TABLE "public"."hrm_employees" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_employees" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_employment_periods" TO "anon";
GRANT ALL ON TABLE "public"."hrm_employment_periods" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_employment_periods" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_leaves" TO "anon";
GRANT ALL ON TABLE "public"."hrm_leaves" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_leaves" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_payroll_items" TO "anon";
GRANT ALL ON TABLE "public"."hrm_payroll_items" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_payroll_items" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_payrolls" TO "anon";
GRANT ALL ON TABLE "public"."hrm_payrolls" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_payrolls" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_salary_history" TO "anon";
GRANT ALL ON TABLE "public"."hrm_salary_history" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_salary_history" TO "service_role";



GRANT ALL ON TABLE "public"."hrm_settings" TO "anon";
GRANT ALL ON TABLE "public"."hrm_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."hrm_settings" TO "service_role";



GRANT ALL ON TABLE "public"."inventory_transactions" TO "anon";
GRANT ALL ON TABLE "public"."inventory_transactions" TO "authenticated";
GRANT ALL ON TABLE "public"."inventory_transactions" TO "service_role";



GRANT ALL ON TABLE "public"."issues" TO "anon";
GRANT ALL ON TABLE "public"."issues" TO "authenticated";
GRANT ALL ON TABLE "public"."issues" TO "service_role";



GRANT ALL ON TABLE "public"."material_request_items" TO "anon";
GRANT ALL ON TABLE "public"."material_request_items" TO "authenticated";
GRANT ALL ON TABLE "public"."material_request_items" TO "service_role";



GRANT ALL ON TABLE "public"."material_requests" TO "anon";
GRANT ALL ON TABLE "public"."material_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."material_requests" TO "service_role";



GRANT ALL ON TABLE "public"."materials" TO "anon";
GRANT ALL ON TABLE "public"."materials" TO "authenticated";
GRANT ALL ON TABLE "public"."materials" TO "service_role";



GRANT ALL ON TABLE "public"."media" TO "anon";
GRANT ALL ON TABLE "public"."media" TO "authenticated";
GRANT ALL ON TABLE "public"."media" TO "service_role";



GRANT ALL ON TABLE "public"."media_documents" TO "anon";
GRANT ALL ON TABLE "public"."media_documents" TO "authenticated";
GRANT ALL ON TABLE "public"."media_documents" TO "service_role";



GRANT ALL ON TABLE "public"."media_folders" TO "anon";
GRANT ALL ON TABLE "public"."media_folders" TO "authenticated";
GRANT ALL ON TABLE "public"."media_folders" TO "service_role";



GRANT ALL ON TABLE "public"."media_photos" TO "anon";
GRANT ALL ON TABLE "public"."media_photos" TO "authenticated";
GRANT ALL ON TABLE "public"."media_photos" TO "service_role";



GRANT ALL ON TABLE "public"."milestones" TO "anon";
GRANT ALL ON TABLE "public"."milestones" TO "authenticated";
GRANT ALL ON TABLE "public"."milestones" TO "service_role";



GRANT ALL ON TABLE "public"."modules" TO "anon";
GRANT ALL ON TABLE "public"."modules" TO "authenticated";
GRANT ALL ON TABLE "public"."modules" TO "service_role";



GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";



GRANT ALL ON TABLE "public"."org_sequences" TO "anon";
GRANT ALL ON TABLE "public"."org_sequences" TO "authenticated";
GRANT ALL ON TABLE "public"."org_sequences" TO "service_role";



GRANT ALL ON TABLE "public"."organization_features" TO "anon";
GRANT ALL ON TABLE "public"."organization_features" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_features" TO "service_role";



GRANT ALL ON TABLE "public"."organization_labour_settings" TO "anon";
GRANT ALL ON TABLE "public"."organization_labour_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_labour_settings" TO "service_role";



GRANT ALL ON TABLE "public"."organization_members" TO "anon";
GRANT ALL ON TABLE "public"."organization_members" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_members" TO "service_role";



GRANT ALL ON TABLE "public"."organization_modules" TO "anon";
GRANT ALL ON TABLE "public"."organization_modules" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_modules" TO "service_role";



GRANT ALL ON TABLE "public"."organization_payment_history" TO "anon";
GRANT ALL ON TABLE "public"."organization_payment_history" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_payment_history" TO "service_role";



GRANT ALL ON TABLE "public"."organization_payments" TO "anon";
GRANT ALL ON TABLE "public"."organization_payments" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_payments" TO "service_role";



GRANT ALL ON TABLE "public"."organization_subscriptions" TO "anon";
GRANT ALL ON TABLE "public"."organization_subscriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_subscriptions" TO "service_role";



GRANT ALL ON TABLE "public"."organizations" TO "anon";
GRANT ALL ON TABLE "public"."organizations" TO "authenticated";
GRANT ALL ON TABLE "public"."organizations" TO "service_role";



GRANT ALL ON TABLE "public"."payment_settings" TO "anon";
GRANT ALL ON TABLE "public"."payment_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_settings" TO "service_role";



GRANT ALL ON TABLE "public"."petty_cash_expenses" TO "anon";
GRANT ALL ON TABLE "public"."petty_cash_expenses" TO "authenticated";
GRANT ALL ON TABLE "public"."petty_cash_expenses" TO "service_role";



GRANT ALL ON TABLE "public"."phases" TO "anon";
GRANT ALL ON TABLE "public"."phases" TO "authenticated";
GRANT ALL ON TABLE "public"."phases" TO "service_role";



GRANT ALL ON TABLE "public"."procurement" TO "anon";
GRANT ALL ON TABLE "public"."procurement" TO "authenticated";
GRANT ALL ON TABLE "public"."procurement" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."project_clients" TO "anon";
GRANT ALL ON TABLE "public"."project_clients" TO "authenticated";
GRANT ALL ON TABLE "public"."project_clients" TO "service_role";



GRANT ALL ON TABLE "public"."project_members" TO "anon";
GRANT ALL ON TABLE "public"."project_members" TO "authenticated";
GRANT ALL ON TABLE "public"."project_members" TO "service_role";



GRANT ALL ON TABLE "public"."project_petty_cash_sequences" TO "anon";
GRANT ALL ON TABLE "public"."project_petty_cash_sequences" TO "authenticated";
GRANT ALL ON TABLE "public"."project_petty_cash_sequences" TO "service_role";



GRANT ALL ON TABLE "public"."project_visibility_settings" TO "anon";
GRANT ALL ON TABLE "public"."project_visibility_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."project_visibility_settings" TO "service_role";



GRANT ALL ON TABLE "public"."projects" TO "anon";
GRANT ALL ON TABLE "public"."projects" TO "authenticated";
GRANT ALL ON TABLE "public"."projects" TO "service_role";



GRANT ALL ON TABLE "public"."purchase_order_items" TO "anon";
GRANT ALL ON TABLE "public"."purchase_order_items" TO "authenticated";
GRANT ALL ON TABLE "public"."purchase_order_items" TO "service_role";



GRANT ALL ON TABLE "public"."purchase_orders" TO "anon";
GRANT ALL ON TABLE "public"."purchase_orders" TO "authenticated";
GRANT ALL ON TABLE "public"."purchase_orders" TO "service_role";



GRANT ALL ON TABLE "public"."rfq_items" TO "anon";
GRANT ALL ON TABLE "public"."rfq_items" TO "authenticated";
GRANT ALL ON TABLE "public"."rfq_items" TO "service_role";



GRANT ALL ON TABLE "public"."rfq_quote_items" TO "anon";
GRANT ALL ON TABLE "public"."rfq_quote_items" TO "authenticated";
GRANT ALL ON TABLE "public"."rfq_quote_items" TO "service_role";



GRANT ALL ON TABLE "public"."rfq_quotes" TO "anon";
GRANT ALL ON TABLE "public"."rfq_quotes" TO "authenticated";
GRANT ALL ON TABLE "public"."rfq_quotes" TO "service_role";



GRANT ALL ON TABLE "public"."rfq_vendor_invitations" TO "anon";
GRANT ALL ON TABLE "public"."rfq_vendor_invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."rfq_vendor_invitations" TO "service_role";



GRANT ALL ON TABLE "public"."rfqs" TO "anon";
GRANT ALL ON TABLE "public"."rfqs" TO "authenticated";
GRANT ALL ON TABLE "public"."rfqs" TO "service_role";



GRANT ALL ON TABLE "public"."site_inventory" TO "anon";
GRANT ALL ON TABLE "public"."site_inventory" TO "authenticated";
GRANT ALL ON TABLE "public"."site_inventory" TO "service_role";



GRANT ALL ON TABLE "public"."site_updates" TO "anon";
GRANT ALL ON TABLE "public"."site_updates" TO "authenticated";
GRANT ALL ON TABLE "public"."site_updates" TO "service_role";



GRANT ALL ON TABLE "public"."staff_module_permissions" TO "anon";
GRANT ALL ON TABLE "public"."staff_module_permissions" TO "authenticated";
GRANT ALL ON TABLE "public"."staff_module_permissions" TO "service_role";



GRANT ALL ON TABLE "public"."tasks" TO "anon";
GRANT ALL ON TABLE "public"."tasks" TO "authenticated";
GRANT ALL ON TABLE "public"."tasks" TO "service_role";



GRANT ALL ON TABLE "public"."vendor_invoices" TO "anon";
GRANT ALL ON TABLE "public"."vendor_invoices" TO "authenticated";
GRANT ALL ON TABLE "public"."vendor_invoices" TO "service_role";



GRANT ALL ON TABLE "public"."vendor_ledger_entries" TO "anon";
GRANT ALL ON TABLE "public"."vendor_ledger_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."vendor_ledger_entries" TO "service_role";



GRANT ALL ON TABLE "public"."vendor_payments" TO "anon";
GRANT ALL ON TABLE "public"."vendor_payments" TO "authenticated";
GRANT ALL ON TABLE "public"."vendor_payments" TO "service_role";



GRANT ALL ON TABLE "public"."vendors" TO "anon";
GRANT ALL ON TABLE "public"."vendors" TO "authenticated";
GRANT ALL ON TABLE "public"."vendors" TO "service_role";



GRANT ALL ON TABLE "public"."worker_attendance" TO "anon";
GRANT ALL ON TABLE "public"."worker_attendance" TO "authenticated";
GRANT ALL ON TABLE "public"."worker_attendance" TO "service_role";



GRANT ALL ON TABLE "public"."worker_project_assignments" TO "anon";
GRANT ALL ON TABLE "public"."worker_project_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."worker_project_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."workers" TO "anon";
GRANT ALL ON TABLE "public"."workers" TO "authenticated";
GRANT ALL ON TABLE "public"."workers" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







