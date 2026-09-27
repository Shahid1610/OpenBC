-- Phase 7 (P7): Harden SECURITY DEFINER function search_paths + EXECUTE ACLs.
--
-- Live-verified 2026-09-24 (pg_proc):
--   proconfig = (none) on:  redeem_client_token(p_token text),
--                           trg_assign_petty_cash_number()
--   proacl    = PUBLIC EXECUTE (=X/postgres) on: generate_material_code,
--              generate_hrm_employee_code, next_sequence_number,
--              notify_org_owners, process_inventory_movement,
--              redeem_client_token, trg_assign_petty_cash_number
--
-- Hardening ONLY. No product-scoping decisions here — those belong to the
-- P3/P4/P6 migration. Anon keeps EXECUTE on redeem_client_token because the
-- public portal page  /portal/[token]  calls it pre-auth (role = anon).

-- 1. Pin search_path on the two SECURITY DEFINER functions that lack it.
ALTER FUNCTION public.redeem_client_token(p_token text)
  SET search_path TO 'public';

ALTER FUNCTION public.trg_assign_petty_cash_number()
  SET search_path TO 'public';

-- 2. Remove PUBLIC/anon EXECUTE from SECURITY DEFINER helper functions.
--    Callers (authenticated app RPCs and DB triggers) run as authenticated or
--    service_role/postgres, so both contexts keep working after the change.
REVOKE EXECUTE ON FUNCTION public.generate_material_code(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.generate_hrm_employee_code(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.next_sequence_number(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.notify_org_owners(uuid, uuid, text, text, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.process_inventory_movement(uuid, uuid, uuid, text, numeric, numeric, text, text, uuid, uuid, uuid, uuid, text, text, uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.generate_material_code(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.generate_hrm_employee_code(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.next_sequence_number(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_org_owners(uuid, uuid, text, text, text, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.process_inventory_movement(uuid, uuid, uuid, text, numeric, numeric, text, text, uuid, uuid, uuid, uuid, text, text, uuid) TO authenticated, service_role;