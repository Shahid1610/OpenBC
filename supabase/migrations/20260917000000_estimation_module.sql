-- ==============================================================================
-- Estimation module — free-text categories + stable per-estimate ordering
-- ==============================================================================
-- Adapted to the live schema (estimate_categories replaces estimate_items):
--
--   1. estimate_categories.category   standard_category ENUM -> text
--      (per-estimate, user-editable category names — the MD prompt's key change;
--       live already has: auto-seed trigger for 5 defaults, estimate_number
--       assignment, conversion trigger on projects insert, lock + total triggers)
--   2. boq_sections.category          standard_category ENUM -> text
--      (conversion copies free-text category names into boq_sections.category;
--       NOTE: live boq_sections is `category` + `agreed_amount`, there is no
--       `name` / `estimated_budget` column — budget maps to agreed_amount)
--   3. estimate_categories.item_number  integer NOT NULL DEFAULT 0
--      (stable display order, max(item_number)+1 on add)
--
-- No RLS changes: the app runs as service_role (bypasses RLS) and live tables
-- are permissive; org gating is enforced in the server actions.
-- ==============================================================================

-- --------------------------------------------------------------------------
-- 1. estimate_categories.category : ENUM -> text
-- --------------------------------------------------------------------------
ALTER TABLE public.estimate_categories
  ALTER COLUMN category TYPE text USING category::text;

-- --------------------------------------------------------------------------
-- 2. boq_sections.category : ENUM -> text
-- --------------------------------------------------------------------------
ALTER TABLE public.boq_sections
  ALTER COLUMN category TYPE text USING category::text;

-- --------------------------------------------------------------------------
-- 3. estimate_categories.item_number : stable per-estimate ordering
-- --------------------------------------------------------------------------
ALTER TABLE public.estimate_categories
  ADD COLUMN IF NOT EXISTS item_number integer NOT NULL DEFAULT 0;

-- Backfill existing rows so the pre-migration seed data renders in the same
-- logical order the enum implied: the five standard names first, then any
-- extras, alphabetically.
--
-- Only estimates that are still editable (draft / shared) are renumbered: the
-- live trg_enforce_estimate_lock trigger rejects ANY write to the categories
-- of confirmed/converted estimates, and system FK triggers prevent DISABLE
-- TRIGGER ALL. Locked estimates keep item_number = 0 and render in the
-- frontend's deterministic fallback order instead.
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
-- Sanity checks (must print all rows / no cartesian surprise)
-- --------------------------------------------------------------------------
-- SELECT estimate_id, item_number, category FROM public.estimate_categories ORDER BY estimate_id, item_number;
-- SELECT project_id, sequence, category, agreed_amount FROM public.boq_sections ORDER BY project_id, sequence;