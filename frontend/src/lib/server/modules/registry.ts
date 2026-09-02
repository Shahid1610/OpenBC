"use server";

import { createClient } from "@/lib/supabase/server";

export type ModuleScope = "project" | "org";
export type ModuleCategory = "client_module" | "erp" | "addon";

export interface Module {
  id: string;
  key: string;
  name: string;
  description: string | null;
  scope: ModuleScope;
  category: ModuleCategory;
  is_addon: boolean;
  sort_order: number | null;
  created_at: string;
}

export interface EnabledModule extends Module {
  enabled: true;
}

interface ModuleCatalogRow {
  id: string;
  key: string;
  name: string;
  description: string | null;
  scope: ModuleScope;
  category: ModuleCategory;
  is_addon: boolean;
  sort_order: number | null;
  created_at: string;
}

function toEnabledModule(row: ModuleCatalogRow): EnabledModule {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    description: row.description,
    scope: row.scope,
    category: row.category,
    is_addon: row.is_addon,
    sort_order: row.sort_order,
    created_at: row.created_at,
    enabled: true,
  };
}

/**
 * Returns the catalog rows for every module the organization has enabled,
 * filtered to a single module scope.
 *
 * Scope resolution of `organization_modules` rows:
 * - Without `projectId`: org-level entitlements only (`project_id IS NULL`).
 * - With `projectId`: entitlements recorded for that specific project.
 *
 * Only rows where `enabled` is true are returned. Results are ordered by
 * `sort_order` (nulls last), then name.
 */
export async function getEnabledModules(
  orgId: string,
  scope: ModuleScope,
  projectId?: string
): Promise<EnabledModule[]> {
  const supabase = await createClient();

  let query = supabase
    .from("modules")
    .select(
      `*,
       organization_modules!inner (
         organization_id,
         project_id,
         scope,
         enabled
       )`
    )
    .eq("scope", scope)
    .eq("organization_modules.organization_id", orgId)
    .eq("organization_modules.enabled", true);

  if (projectId) {
    query = query.eq("organization_modules.project_id", projectId);
  } else {
    query = query.is("organization_modules.project_id", null);
  }

  query = query.order("sort_order", { ascending: true, nullsFirst: false });

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to load enabled modules: ${error.message}`);
  }

  return (data ?? []).map((row) =>
    toEnabledModule(row as ModuleCatalogRow)
  );
}

/**
 * Returns whether the organization has any enabled entitlement for a module
 * key, regardless of scope or project. An org has access as soon as at least
 * one `organization_modules` row with `enabled = true` exists for the key.
 */
export async function hasModuleAccess(
  orgId: string,
  moduleKey: string
): Promise<boolean> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("organization_modules")
    .select("id")
    .eq("organization_id", orgId)
    .eq("module_key", moduleKey)
    .eq("enabled", true)
    .limit(1);

  if (error) {
    throw new Error(`Failed to check module access: ${error.message}`);
  }

  return (data?.length ?? 0) > 0;
}
