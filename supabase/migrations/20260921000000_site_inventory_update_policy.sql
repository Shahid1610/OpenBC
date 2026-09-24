DROP POLICY IF EXISTS "site_inventory_update" ON public.site_inventory;
CREATE POLICY "site_inventory_update" ON public.site_inventory FOR UPDATE TO authenticated
USING (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om
  WHERE om.user_id = auth.uid()
    AND om.status = 'active'
    AND (
      om.role = 'owner'
      OR EXISTS (
        SELECT 1 FROM public.staff_module_permissions smp
        WHERE smp.organization_member_id = om.id
          AND smp.module_key IN ('site-inventory', 'material-requests')
          AND smp.can_edit = true
      )
    )
))
WITH CHECK (organization_id IN (
  SELECT om.organization_id FROM public.organization_members om
  WHERE om.user_id = auth.uid()
    AND om.status = 'active'
    AND (
      om.role = 'owner'
      OR EXISTS (
        SELECT 1 FROM public.staff_module_permissions smp
        WHERE smp.organization_member_id = om.id
          AND smp.module_key IN ('site-inventory', 'material-requests')
          AND smp.can_edit = true
      )
    )
));
