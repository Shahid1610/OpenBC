-- ==============================================================================
-- Estimation module — free-text categories + stable per-estimate ordering
-- ==============================================================================
-- Adapted to the live schema (estimate_categories replaces estimate_items):
--
--   1. estimate_categories.item_number  integer NOT NULL DEFAULT 0
--      (stable display order, max(item_number)+1 on add)
--   2. Drop the obsolete enum-validation constraint/index/trigger on
--      estimate_categories & boq_sections that calls
--      array_position(standard_category[], ...). Once `category` becomes text
--      that call can no longer resolve, and it only accepts the five standard
--      names — the exact thing this migration makes free-text.
--   3. Backfill item_number while `category` is STILL the standard_category
--      ENUM (the dropped validation objects cannot fire). Only estimates that
--      are still editable (draft / shared) are renumbered: the live
--      trg_enforce_estimate_lock trigger rejects ANY write to
--      confirmed/converted estimates, and system FK triggers prevent
--      DISABLE TRIGGER ALL. Locked estimates keep item_number = 0 and render
--      in the frontend's deterministic fallback order instead.
--   4. estimate_categories.category   standard_category ENUM -> text
--      (per-estimate, user-editable category names)
--   5. boq_sections.category          standard_category ENUM -> text
--      (conversion copies free-text category names into boq_sections.category)
--   6. Compatibility overload array_position(standard_category[], text) so live
--      helpers (notably the estimate -> project conversion trigger on projects)
--      that mix the enum array with the now-text category keep resolving.
--   7. convert_estimate_with_details RPC (SECURITY DEFINER) + execute grant.
--   8. Recreate the live trg_link_project_from_estimate() trigger function so
--      boq_sections.sequence is numbered by item_number instead of
--      array_position(enum_range(standard_category), category), which broke
--      once category became text.
--
-- No RLS changes: org gating is enforced in the server actions; the single
-- conversion RPC below is added because the live `projects` table has RLS
-- enabled with no INSERT policy for authenticated users, so the app could
-- not otherwise create the converted project row.
-- ==============================================================================

-- --------------------------------------------------------------------------
-- 1. estimate_categories.item_number : stable per-estimate ordering
-- --------------------------------------------------------------------------
ALTER TABLE public.estimate_categories
  ADD COLUMN IF NOT EXISTS item_number integer NOT NULL DEFAULT 0;

-- --------------------------------------------------------------------------
-- 2. Drop enum-validation constraint / index / trigger on estimate_categories
--    & boq_sections that references array_position(standard_category[], ...).
--    The ENUM -> text conversion below revalidates every object bound to the
--    column, and these calls can no longer resolve once it is text; they also
--    contradict the free-text category feature (they only accept the five
--    standard names — the exact thing this migration makes editable).
--
--    Runs BEFORE the backfill and the ALTER so these objects can never fire.
-- --------------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  -- CHECK constraints
  FOR r IN
    SELECT c.conrelid::regclass::text AS tbl, c.conname
    FROM pg_constraint c
    WHERE c.contype = 'c'
      AND c.conrelid IN ('public.estimate_categories'::regclass, 'public.boq_sections'::regclass)
      AND pg_get_constraintdef(c.oid) ILIKE '%array_position%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tbl, r.conname);
    RAISE NOTICE 'Dropped enum check constraint %.%', r.tbl, r.conname;
  END LOOP;

  -- Expression indexes
  FOR r IN
    SELECT i.indexrelid::regclass::text AS idx
    FROM pg_index i
    WHERE i.indrelid IN ('public.estimate_categories'::regclass, 'public.boq_sections'::regclass)
      AND pg_get_indexdef(i.indexrelid) ILIKE '%array_position%'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS %s', r.idx);
    RAISE NOTICE 'Dropped enum index %', r.idx;
  END LOOP;

  -- Row triggers whose function body references array_position
  FOR r IN
    SELECT t.tgrelid::regclass::text AS tbl, t.tgname
    FROM pg_trigger t
    JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE NOT t.tgisinternal
      AND t.tgrelid IN ('public.estimate_categories'::regclass, 'public.boq_sections'::regclass)
      AND p.prosrc ILIKE '%array_position%'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %s', r.tgname, r.tbl);
    RAISE NOTICE 'Dropped enum-validation trigger %.%', r.tbl, r.tgname;
  END LOOP;
END $$;

-- --------------------------------------------------------------------------
-- 3. Backfill existing rows so the pre-migration seed data renders in the same
--    logical order the enum implied: the five standard names first, then any
--    extras, alphabetically.
--
--    Runs while category is STILL standard_category (see header note #2), and
--    touches only draft/shared estimates so trg_enforce_estimate_lock passes.
-- --------------------------------------------------------------------------
WITH numbered AS (
  SELECT
    ec.id,
    row_number() OVER (
      PARTITION BY ec.estimate_id
      ORDER BY
        CASE ec.category
          WHEN 'earthwork'  THEN 1
          WHEN 'structural' THEN 2
          WHEN 'masonry'    THEN 3
          WHEN 'electrical' THEN 4
          WHEN 'plumbing'   THEN 5
          ELSE 6
        END,
        ec.category ASC,
        ec.id ASC
    ) AS rn
  FROM public.estimate_categories ec
  JOIN public.estimates e ON e.id = ec.estimate_id
  WHERE e.status IN ('draft', 'shared')
)
UPDATE public.estimate_categories ec
SET item_number = numbered.rn
FROM numbered
WHERE numbered.id = ec.id;

-- --------------------------------------------------------------------------
-- 4. estimate_categories.category : ENUM -> text
-- --------------------------------------------------------------------------
ALTER TABLE public.estimate_categories
  ALTER COLUMN category TYPE text USING category::text;

-- --------------------------------------------------------------------------
-- 5. boq_sections.category : ENUM -> text
-- --------------------------------------------------------------------------
ALTER TABLE public.boq_sections
  ALTER COLUMN category TYPE text USING category::text;

-- --------------------------------------------------------------------------
-- Sanity checks (must print all rows / no cartesian surprise)
-- --------------------------------------------------------------------------
-- SELECT estimate_id, item_number, category FROM public.estimate_categories ORDER BY estimate_id, item_number;
-- SELECT project_id, sequence, category, agreed_amount FROM public.boq_sections ORDER BY project_id, sequence;

-- --------------------------------------------------------------------------
-- 6. Compatibility shim: array_position(standard_category[], text)
-- --------------------------------------------------------------------------
-- The live estimate -> project conversion trigger (fired on projects insert,
-- and other live helpers) locates a category with
--   array_position(ARRAY['earthwork', ...]::standard_category[], <category>).
-- After estimate_categories.category / boq_sections.category became text, the
-- second argument is text while the array is still standard_category[], and
-- enum[] + text have no common type, so the call fails with
--   42883: function array_position(standard_category[], text) does not exist
--
-- Provide an exact-signature overload that delegates to pg_catalog after
-- casting the enum array to text[]. It is only selected for that specific
-- signature, so original enum[] calls are unaffected.
CREATE OR REPLACE FUNCTION public.array_position(
  p_categories public.standard_category[],
  p_category text,
  p_start integer DEFAULT 1
)
RETURNS integer
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT pg_catalog.array_position(p_categories::text[], p_category, p_start);
$$;

-- --------------------------------------------------------------------------
-- 7. Estimate -> project conversion RPC (SECURITY DEFINER)
-- --------------------------------------------------------------------------
-- The live `projects` table has RLS enabled with no INSERT policy for
-- authenticated users, so the app cannot insert the converted project row
-- directly. The live DB's own `convert_estimate_to_project(p_estimate_id)`
-- RPC is BROKEN (it references estimates.project_id, which does not exist —
-- the column is converted_project_id) and additionally cannot pass the
-- conversion-modal fields (labour_model, budget, manager, dates, ...).
--
-- This RPC performs the validated insert SECURITY DEFINER (bypasses RLS for
-- the insert AND for the live conversion trigger that fires on it), so the
-- existing trigger still creates the client, project_clients, boq_sections
-- rows and flips the estimate to converted.
--
-- NOTE: separate name on purpose — CREATE OR REPLACE on the existing broken
-- RPC would require matching its return type, which is not documented.
CREATE OR REPLACE FUNCTION public.convert_estimate_with_details(
  p_estimate_id uuid,
  p_name text,
  p_status text DEFAULT 'planning',
  p_project_type text DEFAULT NULL,
  p_address text DEFAULT NULL,
  p_manager_name text DEFAULT NULL,
  p_budget numeric DEFAULT NULL,
  p_floor_count integer DEFAULT NULL,
  p_start_date date DEFAULT NULL,
  p_target_completion_date date DEFAULT NULL,
  p_labour_model text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

GRANT EXECUTE ON FUNCTION public.convert_estimate_with_details(
  uuid, text, text, text, text, text, numeric, integer, date, date, text
) TO authenticated;

-- --------------------------------------------------------------------------
-- 8. Fix live estimate -> project conversion trigger for free-text categories
-- --------------------------------------------------------------------------
-- public.trg_link_project_from_estimate() (fires on projects insert with
-- source_estimate_id) computed boq_sections.sequence with
--   array_position(enum_range(null::public.standard_category), ec.category)
-- After estimate_categories.category became text this is enum[] vs text and
-- fails with the 42883 below; it would also return NULL for any custom
-- category absent from the old enum. Recreate the trigger function to number
-- sections by the per-estimate item_number ordering (category as tiebreak),
-- which is never NULL. All other logic is unchanged.
CREATE OR REPLACE FUNCTION public.trg_link_project_from_estimate()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
$function$;