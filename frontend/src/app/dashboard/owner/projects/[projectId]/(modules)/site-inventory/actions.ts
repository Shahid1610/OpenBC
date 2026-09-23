"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import type {
  CreateMaterialInput,
  UpdateMaterialInput,
  ReceiveMaterialInput,
  IssueMaterialInput,
  ReturnMaterialInput,
  Material,
  SiteInventoryItem,
  InventoryTransaction,
  RecipientCrew,
  RecipientWorker,
  ProjectTask,
  ProjectPhase,
} from "./types";

/**
 * Validates owner context and project access boundaries.
 */
async function getOwnerContext(projectId?: string) {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("You must be logged in.");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role, status")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .maybeSingle();

  if (membershipError) {
    throw new Error(friendlyDbError(membershipError, "Failed to verify your organization membership."));
  }

  if (!membership) {
    throw new Error("Only active organization owners can perform this action.");
  }

  const organizationId = membership.organization_id;

  if (!projectId) {
    return { supabase, user, organizationId };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name, organization_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError) {
    throw new Error(friendlyDbError(projectError, "Failed to verify the project."));
  }

  if (!project) {
    throw new Error("Project not found.");
  }

  if (project.organization_id !== organizationId) {
    throw new Error("You do not have access to this project.");
  }

  return { supabase, user, organizationId, project };
}

/**
 * Generate next material code atomically via the DB sequence (e.g. MAT-0001)
 */
async function generateNextMaterialCode(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string
): Promise<string> {
  const { data, error } = await supabase.rpc("generate_material_code", {
    p_organization_id: organizationId,
  });

  if (error || !data) {
    throw new Error("Unable to generate a material code. Please try again.");
  }

  return data as string;
}

/**
 * Fetch all initial data needed for Site Inventory dashboard
 */
export async function getSiteInventoryData(projectId: string): Promise<{
  materials: Material[];
  stockItems: SiteInventoryItem[];
  transactions: InventoryTransaction[];
  transactionCount: number;
  crews: RecipientCrew[];
  workers: RecipientWorker[];
  tasks: ProjectTask[];
  phases: ProjectPhase[];
}> {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  // 1. Fetch materials for org
  const { data: materialsData, error: materialsErr } = await supabase
    .from("materials")
    .select("*")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  if (materialsErr) {
    throw new Error(friendlyDbError(materialsErr, "Failed to load materials."));
  }

  const materials: Material[] = materialsData ?? [];

  // 2. Fetch stock balances for project
  const { data: stockData, error: stockErr } = await supabase
    .from("site_inventory")
    .select(`
      *,
      material:materials(*)
    `)
    .eq("project_id", projectId)
    .order("updated_at", { ascending: false });

  if (stockErr) {
    throw new Error(friendlyDbError(stockErr, "Failed to load site stock."));
  }

  const stockItems: SiteInventoryItem[] = (stockData ?? []).map((s) => ({
    ...s,
    quantity_on_hand: Number(s.quantity_on_hand),
    minimum_stock_level: Number(s.minimum_stock_level),
    reorder_quantity: s.reorder_quantity ? Number(s.reorder_quantity) : null,
  }));

  // 3. Fetch latest transactions for project
  const { data: txnData, error: txnErr } = await supabase
    .from("inventory_transactions")
    .select(`
      *,
      material:materials(*),
      contractor_crew:contractor_crews(id, company_name),
      worker:workers(id, full_name, worker_code),
      task:tasks(id, title),
      phase:phases(id, name)
    `)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(150);

  if (txnErr) {
    throw new Error(friendlyDbError(txnErr, "Failed to load inventory history."));
  }

  const transactions: InventoryTransaction[] = (txnData ?? []).map((t) => ({
    ...t,
    quantity: Number(t.quantity),
    balance_after: Number(t.balance_after),
    unit_cost: t.unit_cost ? Number(t.unit_cost) : null,
    total_cost: t.total_cost ? Number(t.total_cost) : null,
  }));

  // Exact ledger count (the slice above is capped for display only)
  const { count: transactionCount } = await supabase
    .from("inventory_transactions")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);

  // 4. Fetch crews for project/org
  const { data: crewsData } = await supabase
    .from("contractor_crews")
    .select("id, company_name")
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .order("company_name");

  // 5. Fetch workers for org
  const { data: workersData } = await supabase
    .from("workers")
    .select("id, full_name, worker_code")
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .order("full_name");

  // 6. Fetch tasks for project
  const { data: tasksData } = await supabase
    .from("tasks")
    .select("id, title")
    .eq("project_id", projectId)
    .order("title");

  // 7. Fetch phases for project
  const { data: phasesData } = await supabase
    .from("phases")
    .select("id, name")
    .eq("project_id", projectId)
    .order("sequence", { ascending: true });

  return {
    materials,
    stockItems,
    transactions,
    transactionCount: transactionCount ?? 0,
    crews: crewsData ?? [],
    workers: workersData ?? [],
    tasks: tasksData ?? [],
    phases: phasesData ?? [],
  };
}

/**
 * Create a new material in organization master catalog
 */
export async function createMaterial(
  projectId: string,
  input: CreateMaterialInput
): Promise<{ success: boolean; material?: Material; error?: string }> {
  try {
    const { supabase, organizationId } = await getOwnerContext(projectId);

    const name = input.name.trim();
    const category = input.category.trim();
    const unitOfMeasure = input.unit_of_measure.trim();

    if (!name) return { success: false, error: "Material name is required." };
    if (!category) return { success: false, error: "Category is required." };
    if (!unitOfMeasure) return { success: false, error: "Unit of measure is required." };

    const itemCode = await generateNextMaterialCode(supabase, organizationId);

    const { data: newMaterial, error: insertError } = await supabase
      .from("materials")
      .insert({
        organization_id: organizationId,
        item_code: itemCode,
        name,
        category,
        unit_of_measure: unitOfMeasure,
        description: input.description?.trim() || null,
        standard_unit_cost: input.standard_unit_cost ?? null,
        is_active: true,
      })
      .select("*")
      .single();

    if (insertError) {
      return { success: false, error: friendlyDbError(insertError, "Failed to create material.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
    return { success: true, material: newMaterial };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to create material." };
  }
}

/**
 * Update material information in organization catalog
 */
export async function updateMaterial(
  projectId: string,
  materialId: string,
  input: UpdateMaterialInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, organizationId } = await getOwnerContext(projectId);

    const updates: Record<string, string | number | boolean | null> = {
      updated_at: new Date().toISOString(),
    };

    if (input.name !== undefined) updates.name = input.name.trim();
    if (input.category !== undefined) updates.category = input.category.trim();
    if (input.unit_of_measure !== undefined) updates.unit_of_measure = input.unit_of_measure.trim();
    if (input.description !== undefined) updates.description = input.description?.trim() || null;
    if (input.standard_unit_cost !== undefined) updates.standard_unit_cost = input.standard_unit_cost;
    if (input.is_active !== undefined) updates.is_active = input.is_active;

    const { error } = await supabase
      .from("materials")
      .update(updates)
      .eq("id", materialId)
      .eq("organization_id", organizationId);

    if (error) {
      return { success: false, error: friendlyDbError(error, "Failed to update material.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update material." };
  }
}

/**
 * Internal movement handler enforcing atomic database RPC
 */
async function executeMovement(
  projectId: string,
  params: {
    materialId: string;
    transactionType: "received" | "issued" | "returned";
    quantity: number;
    unitCost?: number | null;
    referenceNumber?: string | null;
    supplierName?: string | null;
    contractorCrewId?: string | null;
    workerId?: string | null;
    taskId?: string | null;
    phaseId?: string | null;
    issuedToName?: string | null;
    notes?: string | null;
    originalTransactionId?: string | null;
  }
): Promise<{ success: boolean; transactionNumber?: string; newBalance?: number; error?: string }> {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  if (params.quantity <= 0) {
    return { success: false, error: "Quantity must be greater than zero." };
  }

  // Recipient exclusivity check
  if (params.contractorCrewId && params.workerId) {
    return {
      success: false,
      error: "Movement cannot be assigned simultaneously to both a contractor crew and a worker.",
    };
  }

  // All inventory movements flow exclusively through the atomic PostgreSQL RPC process_inventory_movement
  const { data: rpcResult, error: rpcError } = await supabase.rpc("process_inventory_movement", {
    p_organization_id: organizationId,
    p_project_id: projectId,
    p_material_id: params.materialId,
    p_transaction_type: params.transactionType,
    p_quantity: params.quantity,
    p_unit_cost: params.unitCost ?? null,
    p_reference_number: params.referenceNumber ?? null,
    p_supplier_name: params.supplierName ?? null,
    p_contractor_crew_id: params.contractorCrewId ?? null,
    p_worker_id: params.workerId ?? null,
    p_task_id: params.taskId ?? null,
    p_phase_id: params.phaseId ?? null,
    p_issued_to_name: params.issuedToName ?? null,
    p_notes: params.notes ?? null,
    p_original_transaction_id: params.originalTransactionId ?? null,
  });

  if (rpcError) {
    return { success: false, error: friendlyDbError(rpcError, "Failed to record the stock movement.") };
  }

  if (!rpcResult?.success) {
    return { success: false, error: rpcResult?.error || "Movement failed." };
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
  return {
    success: true,
    transactionNumber: rpcResult.transaction_number,
    newBalance: rpcResult.new_balance,
  };
}

/**
 * Record incoming material (Stock IN / Receive)
 */
export async function receiveMaterial(
  projectId: string,
  input: ReceiveMaterialInput
): Promise<{ success: boolean; transactionNumber?: string; newBalance?: number; error?: string }> {
  return executeMovement(projectId, {
    materialId: input.material_id,
    transactionType: "received",
    quantity: input.quantity,
    unitCost: input.unit_cost,
    referenceNumber: input.reference_number?.trim() || null,
    supplierName: input.supplier_name?.trim() || null,
    notes: input.notes?.trim() || null,
  });
}

/**
 * Record outgoing material to site work (Stock OUT / Issue)
 */
export async function issueMaterial(
  projectId: string,
  input: IssueMaterialInput
): Promise<{ success: boolean; transactionNumber?: string; newBalance?: number; error?: string }> {
  return executeMovement(projectId, {
    materialId: input.material_id,
    transactionType: "issued",
    quantity: input.quantity,
    contractorCrewId: input.contractor_crew_id || null,
    workerId: input.worker_id || null,
    taskId: input.task_id || null,
    phaseId: input.phase_id || null,
    issuedToName: input.issued_to_name?.trim() || null,
    notes: input.notes?.trim() || null,
  });
}

/**
 * Record returned material back to store (Stock RETURN)
 */
export async function returnMaterial(
  projectId: string,
  input: ReturnMaterialInput
): Promise<{ success: boolean; transactionNumber?: string; newBalance?: number; error?: string }> {
  return executeMovement(projectId, {
    materialId: input.material_id,
    transactionType: "returned",
    quantity: input.quantity,
    contractorCrewId: input.contractor_crew_id || null,
    workerId: input.worker_id || null,
    originalTransactionId: input.original_transaction_id || null,
    notes: input.notes?.trim() || null,
  });
}

export interface ReturnReferenceIssue {
  id: string;
  transaction_number: string;
  created_at: string;
  quantity: number;
}

/**
 * Fetch ALL issue transactions for a single material so the Return dialog
 * can always link against the original issue, regardless of ledger size.
 */
export async function getReturnReferences(
  projectId: string,
  materialId: string
): Promise<{ success: boolean; references?: ReturnReferenceIssue[]; error?: string }> {
  try {
    const { supabase } = await getOwnerContext(projectId);

    if (!materialId) {
      return { success: true, references: [] };
    }

    const { data, error } = await supabase
      .from("inventory_transactions")
      .select("id, transaction_number, created_at, quantity")
      .eq("project_id", projectId)
      .eq("material_id", materialId)
      .eq("transaction_type", "issued")
      .order("created_at", { ascending: false });

    if (error) {
      return { success: false, error: friendlyDbError(error, "Failed to load issue references.") };
    }

    return { success: true, references: data ?? [] };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to load issue references." };
  }
}

/**
 * Update stock thresholds (minimum stock level, reorder quantity, storage location)
 */
export async function updateStockThresholds(
  projectId: string,
  materialId: string,
  thresholds: {
    minimumStockLevel?: number;
    reorderQuantity?: number | null;
    storageLocation?: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, organizationId } = await getOwnerContext(projectId);

    const updates: Record<string, string | number | boolean | null> = {
      updated_at: new Date().toISOString(),
    };

    if (thresholds.minimumStockLevel !== undefined) {
      updates.minimum_stock_level = thresholds.minimumStockLevel;
    }
    if (thresholds.reorderQuantity !== undefined) {
      updates.reorder_quantity = thresholds.reorderQuantity;
    }
    if (thresholds.storageLocation !== undefined) {
      updates.storage_location = thresholds.storageLocation?.trim() || null;
    }

    const { data, error } = await supabase
      .from("site_inventory")
      .update(updates)
      .eq("project_id", projectId)
      .eq("material_id", materialId)
      .eq("organization_id", organizationId)
      .select("id");

    if (error) {
      return { success: false, error: friendlyDbError(error, "Failed to update stock thresholds.") };
    }

    if (!data || data.length === 0) {
      return { success: false, error: "No matching stock record was updated." };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update stock thresholds." };
  }
}
