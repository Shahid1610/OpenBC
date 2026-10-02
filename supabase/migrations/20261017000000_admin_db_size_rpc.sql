-- Super Admin: total DB size estimate for the Maintenance page.
-- Guarded like the other admin_* RPCs (SECURITY DEFINER + is_super_admin()).
CREATE OR REPLACE FUNCTION public.admin_estimate_total_db_size()
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO public
AS $$
begin
  if not is_super_admin() then
    raise exception 'Only Super Admin can read platform stats';
  end if;

  return (
    select coalesce(sum(pg_database_size(datname)), 0)
    from pg_catalog.pg_database d
    where d.datallowconn
  );
end;
$$;

REVOKE ALL ON FUNCTION public.admin_estimate_total_db_size() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_estimate_total_db_size() TO authenticated, service_role;

-- Verify:
--   select public.admin_estimate_total_db_size();