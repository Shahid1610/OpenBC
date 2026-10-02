-- ==============================================================================
-- COMPANY ACCOUNTS (org-wide income & expense ledger)
-- ------------------------------------------------------------------------------
-- Owner-only module. Manual rows live here; project profit and paid payroll are
-- computed live in the frontend (never stored) so there is a single source of
-- truth for each number.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.company_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  entry_date date NOT NULL,
  description text NOT NULL,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'project_profit', 'payroll')),
  recorded_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_company_transactions_org_date
  ON public.company_transactions(organization_id, entry_date);

ALTER TABLE public.company_transactions ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- RLS: owner-only (finance-sensitive). Staff never see or write company books.
-- ------------------------------------------------------------------------------

DROP POLICY IF EXISTS "company_transactions_select" ON public.company_transactions;
CREATE POLICY "company_transactions_select" ON public.company_transactions
  FOR SELECT TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  ));

DROP POLICY IF EXISTS "company_transactions_insert" ON public.company_transactions;
CREATE POLICY "company_transactions_insert" ON public.company_transactions
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
      AND recorded_by = auth.uid()
  ));

DROP POLICY IF EXISTS "company_transactions_update" ON public.company_transactions;
CREATE POLICY "company_transactions_update" ON public.company_transactions
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  ));

DROP POLICY IF EXISTS "company_transactions_delete" ON public.company_transactions;
CREATE POLICY "company_transactions_delete" ON public.company_transactions
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active' AND om.role = 'owner'
  ));

-- ------------------------------------------------------------------------------
-- updated_at maintenance
-- ------------------------------------------------------------------------------

CREATE TRIGGER trg_company_transactions_set_updated_at
  BEFORE UPDATE ON public.company_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();