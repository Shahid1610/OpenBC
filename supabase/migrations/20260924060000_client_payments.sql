-- Phase: client payments received tracking (missing feature).
--
-- Cost Control previously had no record of payments received from the client
-- against billed amounts. This adds a project-level client_payments table
-- (owner-recorded, append-only by policy via RLS UPDATE/DELETE absence),
-- mirrors cost_spend_entries conventions (FKs, RLS, grants), and is surfaced
-- in the Cost Control dashboard's Client Payments tab.

-- ---------------------------------------------------------------------------
-- 1. Table (conventions mirrored from cost_spend_entries).
-- ---------------------------------------------------------------------------
CREATE TABLE public.client_payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    amount numeric(14,2) NOT NULL,
    payment_date date DEFAULT CURRENT_DATE NOT NULL,
    method text NOT NULL,
    reference text,
    note text,
    recorded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT client_payments_pkey PRIMARY KEY (id),
    CONSTRAINT client_payments_project_id_fkey
        FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE,
    CONSTRAINT client_payments_recorded_by_fkey
        FOREIGN KEY (recorded_by) REFERENCES public.profiles(id),
    CONSTRAINT client_payments_amount_check CHECK (amount > (0)::numeric),
    CONSTRAINT client_payments_method_check CHECK (
        method = ANY (ARRAY['bank_transfer', 'cheque', 'cash', 'upi', 'other'])
    )
);

ALTER TABLE public.client_payments OWNER TO postgres;

-- ---------------------------------------------------------------------------
-- 2. Index (project-scoped reads ordered by payment_date).
-- ---------------------------------------------------------------------------
CREATE INDEX idx_client_payments_project
    ON public.client_payments USING btree (project_id, payment_date DESC);

-- ---------------------------------------------------------------------------
-- 3. RLS (mirrors cost_spend_entries select/insert policy shape).
-- ---------------------------------------------------------------------------
ALTER TABLE public.client_payments ENABLE ROW LEVEL SECURITY;

-- Read: anyone with staff access to the project (plus super admins).
CREATE POLICY "staff read client payments" ON public.client_payments
    FOR SELECT TO authenticated
    USING (public.has_staff_project_access(project_id) OR public.is_super_admin());

-- Insert: project owners only, and recorded_by must be the acting user.
-- No UPDATE/DELETE policies -> append-only (matches spend ledger posture).
CREATE POLICY "owner insert client payments" ON public.client_payments
    FOR INSERT TO authenticated
    WITH CHECK (
        (recorded_by = "auth"."uid"())
        AND public.is_project_owner(project_id)
    );

-- ---------------------------------------------------------------------------
-- 4. Deterministic table ACL (no anon/public access).
-- ---------------------------------------------------------------------------
REVOKE ALL PRIVILEGES ON public.client_payments FROM PUBLIC;
REVOKE ALL PRIVILEGES ON public.client_payments FROM anon;

GRANT SELECT, INSERT ON public.client_payments TO authenticated, service_role;
GRANT UPDATE, DELETE ON public.client_payments TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Verification (expected: RLS on, 2 policies, grants without anon):
--   SELECT relrowsecurity FROM pg_class WHERE oid = 'public.client_payments'::regclass;
--   SELECT policyname, cmd FROM pg_policies WHERE tablename = 'client_payments';
--   SELECT grantee, string_agg(DISTINCT privilege_type, ',' ORDER BY privilege_type)
--     FROM information_schema.role_table_grants WHERE table_name = 'client_payments'
--    GROUP BY grantee;
-- ---------------------------------------------------------------------------
