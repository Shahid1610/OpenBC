-- Phase 3 (P3) fix: HRM mutation scoping — owner or hr-module can_edit only.
--
-- Live-verified 2026-09-24: 8 hrm_* tables carried FOR ALL TO authenticated
-- policies gated ONLY by active org membership, so any active member could
-- read/write payrolls, payroll items, salary history, everyone's attendance,
-- leaves, hr settings and sequences.
--
-- Decision: owner + staff with staff_module_permissions(module_key='hr',
-- can_edit=true) may MUTATE (INSERT/UPDATE/DELETE). All active members keep
-- SELECT (existing *_select policies untouched).
--
-- No 'hr' rows exist in staff_module_permissions today, so this is effectively
-- owner-only until an 'hr' permission is granted — same key style as the
-- 'material-requests' key already referenced by site_inventory_update.
--
-- Implementation note: written as one policy per command (not FOR INSERT,
-- UPDATE, DELETE) because the Management API query endpoint rejects the
-- comma-list form.

-- Gate predicate (owner OR hr-module can_edit, active member):
--   organization_id IN (SELECT om.organization_id FROM organization_members om
--     WHERE om.user_id = auth.uid() AND om.status = 'active'
--       AND (om.role = 'owner' OR EXISTS (SELECT 1 FROM staff_module_permissions smp
--         WHERE smp.organization_member_id = om.id
--           AND smp.module_key = 'hr' AND smp.can_edit = true)))

-- ============================================================================
-- 1. hrm_employee_sequences
-- ============================================================================
DROP POLICY IF EXISTS "hrm_employee_sequences_all" ON public.hrm_employee_sequences;
DROP POLICY IF EXISTS "hrm_employee_sequences_insert" ON public.hrm_employee_sequences;
CREATE POLICY "hrm_employee_sequences_insert" ON public.hrm_employee_sequences
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_employee_sequences_update" ON public.hrm_employee_sequences;
CREATE POLICY "hrm_employee_sequences_update" ON public.hrm_employee_sequences
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_employee_sequences_delete" ON public.hrm_employee_sequences;
CREATE POLICY "hrm_employee_sequences_delete" ON public.hrm_employee_sequences
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));

-- ============================================================================
-- 2. hrm_employees (replace membership-only insert/update with gated manage)
-- ============================================================================
DROP POLICY IF EXISTS "hrm_employees_insert" ON public.hrm_employees;
DROP POLICY IF EXISTS "hrm_employees_update" ON public.hrm_employees;
DROP POLICY IF EXISTS "hrm_employees_insert_manage" ON public.hrm_employees;
CREATE POLICY "hrm_employees_insert_manage" ON public.hrm_employees
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_employees_update_manage" ON public.hrm_employees;
CREATE POLICY "hrm_employees_update_manage" ON public.hrm_employees
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_employees_delete_manage" ON public.hrm_employees;
CREATE POLICY "hrm_employees_delete_manage" ON public.hrm_employees
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));

-- ============================================================================
-- 3. hrm_employment_periods
-- ============================================================================
DROP POLICY IF EXISTS "hrm_employment_periods_all" ON public.hrm_employment_periods;
DROP POLICY IF EXISTS "hrm_employment_periods_insert" ON public.hrm_employment_periods;
CREATE POLICY "hrm_employment_periods_insert" ON public.hrm_employment_periods
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_employment_periods_update" ON public.hrm_employment_periods;
CREATE POLICY "hrm_employment_periods_update" ON public.hrm_employment_periods
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_employment_periods_delete" ON public.hrm_employment_periods;
CREATE POLICY "hrm_employment_periods_delete" ON public.hrm_employment_periods
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));

-- ============================================================================
-- 4. hrm_salary_history
-- ============================================================================
DROP POLICY IF EXISTS "hrm_salary_history_all" ON public.hrm_salary_history;
DROP POLICY IF EXISTS "hrm_salary_history_insert" ON public.hrm_salary_history;
CREATE POLICY "hrm_salary_history_insert" ON public.hrm_salary_history
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_salary_history_update" ON public.hrm_salary_history;
CREATE POLICY "hrm_salary_history_update" ON public.hrm_salary_history
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_salary_history_delete" ON public.hrm_salary_history;
CREATE POLICY "hrm_salary_history_delete" ON public.hrm_salary_history
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));

-- ============================================================================
-- 5. hrm_attendance
-- ============================================================================
DROP POLICY IF EXISTS "hrm_attendance_all" ON public.hrm_attendance;
DROP POLICY IF EXISTS "hrm_attendance_insert" ON public.hrm_attendance;
CREATE POLICY "hrm_attendance_insert" ON public.hrm_attendance
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_attendance_update" ON public.hrm_attendance;
CREATE POLICY "hrm_attendance_update" ON public.hrm_attendance
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_attendance_delete" ON public.hrm_attendance;
CREATE POLICY "hrm_attendance_delete" ON public.hrm_attendance
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));

-- ============================================================================
-- 6. hrm_leaves
-- ============================================================================
DROP POLICY IF EXISTS "hrm_leaves_all" ON public.hrm_leaves;
DROP POLICY IF EXISTS "hrm_leaves_insert" ON public.hrm_leaves;
CREATE POLICY "hrm_leaves_insert" ON public.hrm_leaves
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_leaves_update" ON public.hrm_leaves;
CREATE POLICY "hrm_leaves_update" ON public.hrm_leaves
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_leaves_delete" ON public.hrm_leaves;
CREATE POLICY "hrm_leaves_delete" ON public.hrm_leaves
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));

-- ============================================================================
-- 7. hrm_settings
-- ============================================================================
DROP POLICY IF EXISTS "hrm_settings_all" ON public.hrm_settings;
DROP POLICY IF EXISTS "hrm_settings_insert" ON public.hrm_settings;
CREATE POLICY "hrm_settings_insert" ON public.hrm_settings
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_settings_update" ON public.hrm_settings;
CREATE POLICY "hrm_settings_update" ON public.hrm_settings
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_settings_delete" ON public.hrm_settings;
CREATE POLICY "hrm_settings_delete" ON public.hrm_settings
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));

-- ============================================================================
-- 8. hrm_payrolls
-- ============================================================================
DROP POLICY IF EXISTS "hrm_payrolls_all" ON public.hrm_payrolls;
DROP POLICY IF EXISTS "hrm_payrolls_insert" ON public.hrm_payrolls;
CREATE POLICY "hrm_payrolls_insert" ON public.hrm_payrolls
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_payrolls_update" ON public.hrm_payrolls;
CREATE POLICY "hrm_payrolls_update" ON public.hrm_payrolls
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_payrolls_delete" ON public.hrm_payrolls;
CREATE POLICY "hrm_payrolls_delete" ON public.hrm_payrolls
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));

-- ============================================================================
-- 9. hrm_payroll_items
-- ============================================================================
DROP POLICY IF EXISTS "hrm_payroll_items_all" ON public.hrm_payroll_items;
DROP POLICY IF EXISTS "hrm_payroll_items_insert" ON public.hrm_payroll_items;
CREATE POLICY "hrm_payroll_items_insert" ON public.hrm_payroll_items
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_payroll_items_update" ON public.hrm_payroll_items;
CREATE POLICY "hrm_payroll_items_update" ON public.hrm_payroll_items
  FOR UPDATE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ))
  WITH CHECK (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));
DROP POLICY IF EXISTS "hrm_payroll_items_delete" ON public.hrm_payroll_items;
CREATE POLICY "hrm_payroll_items_delete" ON public.hrm_payroll_items
  FOR DELETE TO authenticated
  USING (organization_id IN (
    SELECT om.organization_id FROM public.organization_members om
    WHERE om.user_id = auth.uid() AND om.status = 'active'
      AND ( om.role = 'owner'
            OR EXISTS (SELECT 1 FROM public.staff_module_permissions smp
                       WHERE smp.organization_member_id = om.id
                         AND smp.module_key = 'hr' AND smp.can_edit = true) )
  ));