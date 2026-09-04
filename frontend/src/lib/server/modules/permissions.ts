"use server";

import { createClient } from "@/lib/supabase/server";

/**
 * Actions that can be checked against `staff_module_permissions`.
 *
 * Each maps 1:1 to a boolean column on the table. `delete` is intentionally
 * absent: the current schema has no `can_delete` column to back it.
 */
export type ModuleAction = "view" | "create" | "edit" | "approve";

type ActionColumn = "can_view" | "can_create" | "can_edit" | "can_approve";

const ACTION_TO_COLUMN: Record<ModuleAction, ActionColumn> = {
  view: "can_view",
  create: "can_create",
  edit: "can_edit",
  approve: "can_approve",
};

/**
 * Determines whether a single organization member may perform `action` on a
 * module, identified by `moduleKey`.
 *
 * Rules:
 * - `memberId` refers to `organization_members.id`.
 * - An unknown or inactive member is denied.
 * - An owner implicitly passes every check — the permission table is never
 *   consulted for owners.
 * - Any other (active) member is granted only if their
 *   `staff_module_permissions` row for `moduleKey` has the backing bool true;
 *   a missing row denies.
 *
 * Throws only on a real database failure; all legitimate "no" cases return
 * `false`.
 */
export async function hasModulePermission(
  memberId: string,
  moduleKey: string,
  action: ModuleAction
): Promise<boolean> {
  const supabase = await createClient();

  const { data: member, error: memberError } = await supabase
    .from("organization_members")
    .select("id, role, status")
    .eq("id", memberId)
    .maybeSingle();

  if (memberError) {
    throw new Error(`Failed to resolve member: ${memberError.message}`);
  }

  if (!member || member.status !== "active") {
    return false;
  }

  if (member.role === "owner") {
    return true;
  }

  const { data: permission, error: permissionError } = await supabase
    .from("staff_module_permissions")
    .select("can_view, can_create, can_edit, can_approve")
    .eq("organization_member_id", memberId)
    .eq("module_key", moduleKey)
    .maybeSingle();

  if (permissionError) {
    throw new Error(
      `Failed to load module permission: ${permissionError.message}`
    );
  }

  if (!permission) {
    return false;
  }

  return Boolean(permission[ACTION_TO_COLUMN[action]]);
}
