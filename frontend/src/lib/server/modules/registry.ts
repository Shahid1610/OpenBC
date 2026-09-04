"use server";

import { createClient } from "@/lib/supabase/server";

export type ModuleScope = "project" | "org";
export type ModuleCategory = "client_module" | "erp" | "addon";

/**
 * Catalog record from the `modules` table.
 */
export interface Module {
  key: string;
  name: string;
  category: ModuleCategory;
  scope: ModuleScope;
  requires_modules: string[];
  is_addon: boolean;
}

export interface EnabledModule extends Module {
  enabled: true;
}

interface ModuleRow {
  key: string;
  name: string;
  category: ModuleCategory;
  scope: ModuleScope;
  requires_modules: string[] | null;
  is_addon: boolean;
}

function toEnabledModule(row: ModuleRow): EnabledModule {
  return {
    key: row.key,
    name: row.name,
    category: row.category,
    scope: row.scope,
    requires_modules: row.requires_modules ?? [],
    is_addon: row.is_addon,
    enabled: true,
  };
}

/**
 * Returns every module the organization has enabled, filtered to a single
 * module scope.
 *
 * Enablement lives in `organization_modules`, keyed by
 * `(organization_id, module_key)`. Only rows with `enabled = true` are
 * considered; modules are matched back to the `modules` catalog by key.
 */
export async function getEnabledModules(
  orgId: string,
  scope: ModuleScope
): Promise<EnabledModule[]> {
  const supabase = await createClient();

  const { data: enabledRows, error: enabledError } = await supabase
    .from("organization_modules")
    .select("module_key")
    .eq("organization_id", orgId)
    .eq("enabled", true);

  if (enabledError) {
    throw new Error(`Failed to load enabled module keys: ${enabledError.message}`);
  }

  const keys = (enabledRows ?? []).map((row) => row.module_key);
  if (keys.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from("modules")
    .select("key, name, category, scope, requires_modules, is_addon")
    .in("key", keys)
    .eq("scope", scope);

  if (error) {
    throw new Error(`Failed to load modules: ${error.message}`);
  }

  return (data ?? []).map((row) =>
    toEnabledModule(row as ModuleRow)
  );
}

/**
 * Returns whether the organization has an enabled entitlement for a module
 * key. Matched on the `organization_modules` primary key
 * `(organization_id, module_key)`; an owner bypasses this at the UI layer.
 */
export async function hasModuleAccess(
  orgId: string,
  moduleKey: string
): Promise<boolean> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_modules")
    .select("module_key")
    .eq("organization_id", orgId)
    .eq("module_key", moduleKey)
    .eq("enabled", true)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to check module access: ${error.message}`);
  }

  return data !== null;
}
