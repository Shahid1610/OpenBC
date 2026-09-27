-- Phase: remove the dead 'fuel_log' module entirely.
--
-- Context (verified 2026-09-24, read-only probes):
--   * cost_spend_source enum contains 'fuel_log' but ZERO rows use it.
--   * No fuel table, function, trigger, policy or view exists.
--   * modules catalog has a 'fuel-log' row (erp/project, is_addon false) with
--     enabled organization_modules rows for seed orgs; frontend stub removed.
--
-- PG17 has NO "ALTER TYPE ... DROP VALUE" (only ADD VALUE / RENAME VALUE),
-- so the enum value is removed via the standard type-swap recipe:
--   create a replacement enum without the value -> convert the only typed
--   column -> drop old type -> rename new into place. The single dependent
--   object besides the column is the cost_control_summary view (its output
--   column source_type is typed cost_spend_source), which is dropped here and
--   restored byte-identically to the 20260924040000 definition afterwards.

-- ---------------------------------------------------------------------------
-- 1. Module catalog: delete enablement rows first (FKs reference modules.key),
--    scrub 'fuel-log' from any requires_modules arrays, then the catalog row.
-- ---------------------------------------------------------------------------
DELETE FROM public.staff_module_permissions WHERE module_key = 'fuel-log';

UPDATE public.modules
   SET requires_modules = array_remove(requires_modules, 'fuel-log')
 WHERE 'fuel-log' = ANY(requires_modules);

DELETE FROM public.organization_modules WHERE module_key = 'fuel-log';
DELETE FROM public.modules WHERE key = 'fuel-log';

-- ---------------------------------------------------------------------------
-- 2. Enum type swap (cost_spend_source: drop 'fuel_log' value).
-- ---------------------------------------------------------------------------
-- 2a. Dropping the enum requires no stored object to reference the old type
--     OID. The two ledger policies cast literals to cost_spend_source, which
--     creates such a reference, so they are dropped here and recreated
--     byte-identically in step 2f. The only OTHER dependencies are the view
--     (dropped below) and the typed column (converted in 2c).
DROP VIEW public.cost_control_summary;

DROP POLICY IF EXISTS "owner post manual spend" ON public.cost_spend_entries;
DROP POLICY IF EXISTS "staff read cost spend entries" ON public.cost_spend_entries;

-- 2b. Replacement enum: same member order minus 'fuel_log'.
CREATE TYPE public.cost_spend_source_new AS ENUM (
    'manual',
    'procurement_grn',
    'attendance',
    'petty_cash'
);
ALTER TYPE public.cost_spend_source_new OWNER TO postgres;

-- 2c. Convert the only typed column (default must be dropped/restored around
--     the conversion because its cast literal is typed to the old OID).
ALTER TABLE public.cost_spend_entries
    ALTER COLUMN source_type DROP DEFAULT;

ALTER TABLE public.cost_spend_entries
    ALTER COLUMN source_type TYPE public.cost_spend_source_new
    USING source_type::text::public.cost_spend_source_new;

-- 2d. Swap names.
DROP TYPE public.cost_spend_source;
ALTER TYPE public.cost_spend_source_new RENAME TO cost_spend_source;

-- 2e. Restore default.
ALTER TABLE public.cost_spend_entries
    ALTER COLUMN source_type SET DEFAULT 'manual'::public.cost_spend_source;

-- 2f. Recreate the two ledger policies byte-identically to the baseline.
CREATE POLICY "owner post manual spend" ON public.cost_spend_entries
    FOR INSERT TO authenticated
    WITH CHECK (
        (source_type = 'manual'::cost_spend_source)
        AND (recorded_by = auth.uid())
        AND public.is_project_owner(project_id)
        AND (
            boq_item_id IS NULL
            OR EXISTS (
                SELECT 1 FROM public.boq_items b
                WHERE b.id = cost_spend_entries.boq_item_id
                  AND b.project_id = cost_spend_entries.project_id
                  AND public.is_project_owner(b.project_id)
            )
        )
    );

CREATE POLICY "staff read cost spend entries" ON public.cost_spend_entries
    FOR SELECT TO authenticated
    USING (
        (boq_item_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.boq_items b
            WHERE b.id = cost_spend_entries.boq_item_id
              AND (public.has_staff_project_access(b.project_id) OR public.is_super_admin())
        ))
        OR (boq_item_id IS NULL AND (public.has_staff_project_access(project_id) OR public.is_super_admin()))
    );

-- ---------------------------------------------------------------------------
-- 3. Restore cost_control_summary byte-identically to the 20260924040000
--    definition (project-level rows grouped per source type with labels,
--    security_invoker = on). See that migration for the source of truth.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.cost_control_summary
WITH (security_invoker = on)
AS
 WITH item_spend AS (
         SELECT cost_spend_entries.boq_item_id,
            sum(cost_spend_entries.amount) AS spent_amount,
            count(*) AS entry_count
           FROM cost_spend_entries
          WHERE cost_spend_entries.boq_item_id IS NOT NULL
          GROUP BY cost_spend_entries.boq_item_id
        ), project_spend AS (
         SELECT cost_spend_entries.project_id,
            cost_spend_entries.source_type,
            sum(cost_spend_entries.amount) AS spent_amount,
            count(*) AS entry_count
           FROM cost_spend_entries
          WHERE cost_spend_entries.boq_item_id IS NULL
          GROUP BY cost_spend_entries.project_id, cost_spend_entries.source_type
        )
 SELECT b.id AS boq_item_id,
    b.project_id,
    b.section_id,
    b.item_number,
    b.description,
    b.unit,
    b.item_type,
    b.kind,
    b.agreed_quantity,
    b.rate,
    b.agreed_amount AS billed_amount,
    COALESCE(b.original_cost_amount, b.agreed_amount) AS original_cost_amount,
    COALESCE(s.spent_amount, 0::numeric) AS spent_amount,
    COALESCE(b.agreed_amount, 0::numeric) - COALESCE(s.spent_amount, 0::numeric) AS variance,
        CASE
            WHEN COALESCE(b.agreed_amount, 0::numeric) > 0::numeric THEN round(COALESCE(s.spent_amount, 0::numeric) / b.agreed_amount * 100::numeric, 1)
            ELSE 0::numeric
        END AS spent_percent,
    p.measured_quantity,
    p.last_logged_at,
    false AS is_project_level
   FROM boq_items b
     LEFT JOIN item_spend s ON s.boq_item_id = b.id
     LEFT JOIN boq_item_current_progress p ON p.boq_item_id = b.id
UNION ALL
 SELECT NULL::uuid AS boq_item_id,
    t.project_id,
    NULL::uuid AS section_id,
    NULL::integer AS item_number,
    CASE t.source_type
        WHEN 'petty_cash'::cost_spend_source THEN 'Petty Cash'::text
        WHEN 'procurement_grn'::cost_spend_source THEN 'Unallocated Procurement'::text
        WHEN 'attendance'::cost_spend_source THEN 'Unallocated Labour'::text
        ELSE 'Unallocated '::text || initcap(replace(t.source_type::text, '_'::text, ' '::text))
    END AS description,
    NULL::text AS unit,
    NULL::boq_item_type AS item_type,
    NULL::boq_item_kind AS kind,
    NULL::numeric(18,2) AS agreed_quantity,
    NULL::numeric(18,2) AS rate,
    NULL::numeric(30,2) AS billed_amount,
    NULL::numeric(30,2) AS original_cost_amount,
    t.spent_amount,
    NULL::numeric(30,2) AS variance,
    NULL::numeric AS spent_percent,
    NULL::numeric(18,2) AS measured_quantity,
    NULL::timestamp with time zone AS last_logged_at,
    true AS is_project_level
   FROM project_spend t;

-- ---------------------------------------------------------------------------
-- 4. Deterministic view ACL (matches 20260924000000 policy).
-- ---------------------------------------------------------------------------
REVOKE ALL PRIVILEGES ON public.cost_control_summary FROM PUBLIC;
REVOKE ALL PRIVILEGES ON public.cost_control_summary FROM anon;
REVOKE ALL PRIVILEGES ON public.cost_control_summary FROM authenticated;

GRANT SELECT ON public.cost_control_summary TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Verification (expected: 0 / 0 / 5 enum values / 4 labels present):
--   SELECT count(*) FROM cost_spend_entries WHERE source_type = 'fuel_log'::cost_spend_source;
--   SELECT count(*) FROM modules WHERE key = 'fuel-log';
--   SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
--    WHERE t.typname = 'cost_spend_source' ORDER BY e.enumsortorder;
--   SELECT DISTINCT description FROM cost_control_summary WHERE is_project_level;
-- ---------------------------------------------------------------------------
