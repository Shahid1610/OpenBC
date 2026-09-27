-- Phase: merge 'cost-control' + 'profitability' into a single 'accounts'
-- module ("Cost & Profit").
--
-- Context (verified 2026-09-26, read-only probes):
--   * modules catalog has 'cost-control' (erp/project) and 'profitability'
--     (erp/project) rows, both enabled for all organizations via
--     organization_modules.
--   * staff_module_permissions has FK rows referencing module_key; rows exist
--     for both keys that must be repointed (their FKs block catalog deletion).
--   * No requires_modules array in any migration references either key, but a
--     defensive array_remove is kept for safety (fuel-log precedent).
--   * FK order matters: insert the new 'accounts' catalog row FIRST (the
--     staff_module_permissions.module_key FK targets modules.key), then
--     repoint permissions, then delete old enablements -> catalog rows.

-- ---------------------------------------------------------------------------
-- 1. Insert the merged module catalog row (pattern:
--    cost_control_live_alignment.sql / media_module.sql).
-- ---------------------------------------------------------------------------
INSERT INTO public.modules (key, name, category, scope, requires_modules, is_addon)
VALUES ('accounts', 'Cost & Profit', 'erp', 'project', array[]::text[], false)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.organization_modules (organization_id, module_key, enabled, enabled_at)
SELECT o.id, 'accounts', true, now() FROM public.organizations o
ON CONFLICT (organization_id, module_key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Repoint staff module permissions to the merged key.
-- ---------------------------------------------------------------------------
UPDATE public.staff_module_permissions
SET module_key = 'accounts'
WHERE module_key IN ('cost-control', 'profitability');

-- ---------------------------------------------------------------------------
-- 3. Remove the two superseded module keys.
-- ---------------------------------------------------------------------------
UPDATE public.modules
   SET requires_modules = array_remove(requires_modules, 'cost-control')
 WHERE 'cost-control' = ANY(requires_modules);

UPDATE public.modules
   SET requires_modules = array_remove(requires_modules, 'profitability')
 WHERE 'profitability' = ANY(requires_modules);

DELETE FROM public.organization_modules WHERE module_key IN ('cost-control', 'profitability');
DELETE FROM public.modules WHERE key IN ('cost-control', 'profitability');

-- ---------------------------------------------------------------------------
-- Verification (expected: 1 / 'accounts' row / 0 old rows):
--   SELECT count(*) FROM modules WHERE key = 'accounts';
--   SELECT count(*) FROM modules WHERE key IN ('cost-control', 'profitability');
--   SELECT module_key, count(*) FROM staff_module_permissions GROUP BY module_key ORDER BY 1;
-- ---------------------------------------------------------------------------