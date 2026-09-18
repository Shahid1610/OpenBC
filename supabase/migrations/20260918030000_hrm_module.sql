-- ==============================================================================
-- Migration: 20260918030000_hrm_module.sql
-- Module: Common ERP -> HRM (Staff Directory, Attendance, Leaves, Settings, Payroll)
-- Strict Compliance: ZERO existing tables or existing RLS policies modified.
-- ==============================================================================

-- ==============================================================================
-- 1. HRM EMPLOYEE SEQUENCES TABLE (hrm_employee_sequences)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_employee_sequences (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  prefix text NOT NULL DEFAULT 'EMP',
  current_value integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Helper function to atomically generate sequential employee numbers per organization (EMP001, EMP002, ...)
CREATE OR REPLACE FUNCTION public.generate_hrm_employee_code(p_organization_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

-- ==============================================================================
-- 2. HRM EMPLOYEES (hrm_employees)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_number text NOT NULL,
  name text NOT NULL,
  designation text NOT NULL,
  gender text NOT NULL DEFAULT 'male',
  date_of_birth date NOT NULL,
  phone text NOT NULL,
  email text,
  date_of_joining date NOT NULL,
  current_salary numeric(12, 2) NOT NULL DEFAULT 0,
  experience text,
  has_degree boolean NOT NULL DEFAULT false,
  degree_name text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'former')),
  last_working_date date,
  leaving_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_hrm_employees_org_num UNIQUE (organization_id, employee_number)
);

CREATE INDEX IF NOT EXISTS idx_hrm_employees_org_status 
  ON public.hrm_employees(organization_id, status);

CREATE INDEX IF NOT EXISTS idx_hrm_employees_org_name 
  ON public.hrm_employees(organization_id, name);

-- ==============================================================================
-- 3. EMPLOYMENT PERIODS (hrm_employment_periods)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_employment_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hrm_employees(id) ON DELETE CASCADE,
  period_number integer NOT NULL DEFAULT 1,
  joining_date date NOT NULL,
  last_working_date date,
  designation text NOT NULL,
  initial_salary numeric(12, 2) NOT NULL DEFAULT 0,
  leaving_reason text,
  is_current boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hrm_emp_periods_emp 
  ON public.hrm_employment_periods(employee_id, is_current);

-- ==============================================================================
-- 4. SALARY HISTORY (hrm_salary_history)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_salary_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hrm_employees(id) ON DELETE CASCADE,
  effective_from date NOT NULL,
  monthly_salary numeric(12, 2) NOT NULL,
  designation text NOT NULL,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hrm_salary_history_emp 
  ON public.hrm_salary_history(employee_id, effective_from);

-- ==============================================================================
-- 5. DAILY ATTENDANCE (hrm_attendance)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hrm_employees(id) ON DELETE CASCADE,
  attendance_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('present', 'half_day', 'absent', 'leave')),
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_hrm_attendance_emp_date UNIQUE (employee_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_hrm_attendance_org_date 
  ON public.hrm_attendance(organization_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_hrm_attendance_emp_date 
  ON public.hrm_attendance(employee_id, attendance_date);

-- ==============================================================================
-- 6. LEAVES (hrm_leaves)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_leaves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hrm_employees(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  leave_type text NOT NULL,
  is_paid boolean NOT NULL DEFAULT true,
  reason text,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hrm_leaves_emp_dates 
  ON public.hrm_leaves(employee_id, start_date, end_date);

-- ==============================================================================
-- 7. HRM SETTINGS (hrm_settings)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL UNIQUE REFERENCES public.organizations(id) ON DELETE CASCADE,
  working_days_schedule jsonb NOT NULL DEFAULT '{"mon": true, "tue": true, "wed": true, "thu": true, "fri": true, "sat": true, "sun": false}'::jsonb,
  monthly_working_days_override jsonb NOT NULL DEFAULT '{}'::jsonb,
  salary_calculation_method text NOT NULL DEFAULT 'calendar_days' CHECK (salary_calculation_method IN ('calendar_days', 'working_days')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ==============================================================================
-- 8. PAYROLL RUNS (hrm_payrolls)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_payrolls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  payroll_month text NOT NULL,
  calculation_method text NOT NULL CHECK (calculation_method IN ('calendar_days', 'working_days')),
  total_days_in_month integer NOT NULL,
  configured_working_days integer NOT NULL,
  total_amount numeric(14, 2) NOT NULL DEFAULT 0,
  total_employees integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'generated' CHECK (status IN ('generated', 'reviewed', 'approved', 'paid')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_hrm_payrolls_org_month UNIQUE (organization_id, payroll_month)
);

CREATE INDEX IF NOT EXISTS idx_hrm_payrolls_org_month 
  ON public.hrm_payrolls(organization_id, payroll_month);

-- ==============================================================================
-- 9. PAYROLL ITEMS (hrm_payroll_items)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hrm_payroll_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_id uuid NOT NULL REFERENCES public.hrm_payrolls(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.hrm_employees(id) ON DELETE RESTRICT,
  payroll_month text NOT NULL,
  employee_name text NOT NULL,
  employee_number text NOT NULL,
  designation text NOT NULL,
  base_monthly_salary numeric(12, 2) NOT NULL,
  calculation_method text NOT NULL,
  divisor_days numeric(6, 2) NOT NULL,
  daily_rate numeric(12, 4) NOT NULL,
  eligible_calendar_days integer NOT NULL DEFAULT 0,
  eligible_working_days integer NOT NULL DEFAULT 0,
  present_days numeric(6, 2) NOT NULL DEFAULT 0,
  half_days numeric(6, 2) NOT NULL DEFAULT 0,
  paid_leave_days numeric(6, 2) NOT NULL DEFAULT 0,
  unpaid_leave_days numeric(6, 2) NOT NULL DEFAULT 0,
  absent_days numeric(6, 2) NOT NULL DEFAULT 0,
  payable_units numeric(6, 2) NOT NULL DEFAULT 0,
  gross_salary numeric(12, 2) NOT NULL DEFAULT 0,
  deductions numeric(12, 2) NOT NULL DEFAULT 0,
  net_salary numeric(12, 2) NOT NULL DEFAULT 0,
  attendance_percentage numeric(5, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  payment_reference text,
  payment_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_hrm_payroll_items_run_emp UNIQUE (payroll_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_hrm_payroll_items_run 
  ON public.hrm_payroll_items(payroll_id);

CREATE INDEX IF NOT EXISTS idx_hrm_payroll_items_emp 
  ON public.hrm_payroll_items(employee_id);

-- ==============================================================================
-- 10. ROW LEVEL SECURITY (RLS) POLICIES FOR NEW TABLES ONLY
-- ==============================================================================

-- Enable RLS on all new HRM tables
ALTER TABLE public.hrm_employee_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_employment_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_salary_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_payrolls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hrm_payroll_items ENABLE ROW LEVEL SECURITY;

-- 1. hrm_employee_sequences
DROP POLICY IF EXISTS "hrm_employee_sequences_select" ON public.hrm_employee_sequences;
CREATE POLICY "hrm_employee_sequences_select" ON public.hrm_employee_sequences FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_employee_sequences_all" ON public.hrm_employee_sequences;
CREATE POLICY "hrm_employee_sequences_all" ON public.hrm_employee_sequences FOR ALL TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

-- 2. hrm_employees
DROP POLICY IF EXISTS "hrm_employees_select" ON public.hrm_employees;
CREATE POLICY "hrm_employees_select" ON public.hrm_employees FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_employees_insert" ON public.hrm_employees;
CREATE POLICY "hrm_employees_insert" ON public.hrm_employees FOR INSERT TO authenticated
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_employees_update" ON public.hrm_employees;
CREATE POLICY "hrm_employees_update" ON public.hrm_employees FOR UPDATE TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

-- 3. hrm_employment_periods
DROP POLICY IF EXISTS "hrm_employment_periods_select" ON public.hrm_employment_periods;
CREATE POLICY "hrm_employment_periods_select" ON public.hrm_employment_periods FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_employment_periods_all" ON public.hrm_employment_periods;
CREATE POLICY "hrm_employment_periods_all" ON public.hrm_employment_periods FOR ALL TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

-- 4. hrm_salary_history
DROP POLICY IF EXISTS "hrm_salary_history_select" ON public.hrm_salary_history;
CREATE POLICY "hrm_salary_history_select" ON public.hrm_salary_history FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));
DROP POLICY IF EXISTS "hrm_salary_history_all" ON public.hrm_salary_history;

CREATE POLICY "hrm_salary_history_all" ON public.hrm_salary_history FOR ALL TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

-- 5. hrm_attendance
DROP POLICY IF EXISTS "hrm_attendance_select" ON public.hrm_attendance;
CREATE POLICY "hrm_attendance_select" ON public.hrm_attendance FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_attendance_all" ON public.hrm_attendance;
CREATE POLICY "hrm_attendance_all" ON public.hrm_attendance FOR ALL TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

-- 6. hrm_leaves
DROP POLICY IF EXISTS "hrm_leaves_select" ON public.hrm_leaves;
CREATE POLICY "hrm_leaves_select" ON public.hrm_leaves FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_leaves_all" ON public.hrm_leaves;
CREATE POLICY "hrm_leaves_all" ON public.hrm_leaves FOR ALL TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

-- 7. hrm_settings
DROP POLICY IF EXISTS "hrm_settings_select" ON public.hrm_settings;
CREATE POLICY "hrm_settings_select" ON public.hrm_settings FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_settings_all" ON public.hrm_settings;
CREATE POLICY "hrm_settings_all" ON public.hrm_settings FOR ALL TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

-- 8. hrm_payrolls
DROP POLICY IF EXISTS "hrm_payrolls_select" ON public.hrm_payrolls;
CREATE POLICY "hrm_payrolls_select" ON public.hrm_payrolls FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_payrolls_all" ON public.hrm_payrolls;
CREATE POLICY "hrm_payrolls_all" ON public.hrm_payrolls FOR ALL TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

-- 9. hrm_payroll_items
DROP POLICY IF EXISTS "hrm_payroll_items_select" ON public.hrm_payroll_items;
CREATE POLICY "hrm_payroll_items_select" ON public.hrm_payroll_items FOR SELECT TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));

DROP POLICY IF EXISTS "hrm_payroll_items_all" ON public.hrm_payroll_items;
CREATE POLICY "hrm_payroll_items_all" ON public.hrm_payroll_items FOR ALL TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om 
  WHERE om.user_id = auth.uid() AND om.status = 'active'
));
