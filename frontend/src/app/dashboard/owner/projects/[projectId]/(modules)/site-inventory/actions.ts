"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
    throw new Error(`Failed to verify organization membership: ${membershipError.message}`);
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
    throw new Error(`Failed to verify project: ${projectError.message}`);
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
 * Generate next material code atomically using org_sequences (e.g. MAT-0001)
 */
async function generateNextMaterialCode(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string
): Promise<string> {
  // 1. Try advancing org_sequences
  const { data: seqData, error: seqError } = await supabase
    .from("org_sequences")
    .select("current_value")
    .eq("organization_id", organizationId)
    .eq("sequence_type", "material")
    .maybeSingle();

  let nextVal = 1;

  if (!seqError && seqData) {
    nextVal = (seqData.current_value ?? 0) + 1;
    await supabase
      .from("org_sequences")
      .update({ current_value: nextVal })
      .eq("organization_id", organizationId)
      .eq("sequence_type", "material");
  } else {
    // Scan existing materials for highest MAT-XXXX
    const { data: existingMaterials } = await supabase
      .from("materials")
      .select("item_code")
      .eq("organization_id", organizationId)
      .like("item_code", "MAT-%")
      .order("item_code", { ascending: false })
      .limit(100);

    let highest = 0;
    for (const row of existingMaterials ?? []) {
      const match = row.item_code?.match(/^MAT-(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > highest) {
          highest = num;
        }
      }
    }
    nextVal = highest + 1;

    await supabase.from("org_sequences").upsert({
      organization_id: organizationId,
      sequence_type: "material",
      prefix: "MAT-",
      current_value: nextVal,
    });
  }

  return `MAT-${String(nextVal).padStart(4, "0")}`;
}

/**
 * Fetch all initial data needed for Site Inventory dashboard
 */
export async function getSiteInventoryData(projectId: string): Promise<{
  materials: Material[];
  stockItems: SiteInventoryItem[];
  transactions: InventoryTransaction[];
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
    console.error("Error loading materials:", materialsErr);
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
    console.error("Error loading site stock:", stockErr);
  }

  const stockItems: SiteInventoryItem[] = (stockData ?? []).map((s: any) => ({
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
    console.error("Error loading inventory transactions:", txnErr);
  }

  const transactions: InventoryTransaction[] = (txnData ?? []).map((t: any) => ({
    ...t,
    quantity: Number(t.quantity),
    balance_after: Number(t.balance_after),
    unit_cost: t.unit_cost ? Number(t.unit_cost) : null,
    total_cost: t.total_cost ? Number(t.total_cost) : null,
  }));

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
      return { success: false, error: insertError.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
    return { success: true, material: newMaterial };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to create material." };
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

    const updates: Record<string, any> = {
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
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update material." };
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
    return { success: false, error: rpcError.message };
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

    const updates: Record<string, any> = {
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

    const { error } = await supabase
      .from("site_inventory")
      .update(updates)
      .eq("project_id", projectId)
      .eq("material_id", materialId)
      .eq("organization_id", organizationId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Failed to update stock thresholds." };
  }
}
