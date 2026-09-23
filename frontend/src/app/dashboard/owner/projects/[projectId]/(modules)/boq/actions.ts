"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import type {
  BoqDashboardData,
  BoqItem,
  BoqMeasurementLog,
  BoqItemCurrentProgress,
  BoqCategory,
  Material,
  ProjectPhase,
} from "./types";

interface DbBoqItemRow {
  id: string;
  project_id: string;
  source_estimate_item_id: string | null;
  item_number: number;
  description: string;
  unit: string;
  agreed_quantity: number | string;
  rate: number | string;
  category: BoqCategory;
  material_id: string | null;
  phase_id: string | null;
  agreed_amount: number | string;
  created_at: string;
  updated_at: string;
  material?: Material | null;
  phase?: ProjectPhase | null;
}

interface DbMeasurementLogRow {
  id: string;
  boq_item_id: string;
  measured_quantity_to_date: number | string;
  note: string | null;
  logged_by: string | null;
  logged_at: string;
  boq_item?: {
    id: string;
    item_number: number;
    description: string;
    unit: string;
    agreed_quantity: number | string;
    rate: number | string;
  } | null;
  profile?: {
    id: string;
    full_name?: string | null;
    email?: string | null;
  } | null;
}

/**
 * Validates user authentication and project access boundaries.
 */
async function getAuthContext(projectId: string) {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("You must be logged in.");
  }

  // Verify active membership in the organization
  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    throw new Error("Active organization membership is required.");
  }

  const organizationId = membership.organization_id;
  const isOwner = membership.role === "owner";

  // Verify project boundary
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name, organization_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    throw new Error("Project not found.");
  }

  if (project.organization_id !== organizationId) {
    throw new Error("You do not have access to this project.");
  }

  return { supabase, user, organizationId, isOwner, project };
}

/**
 * Fetch all project BOQ items, measurement logs, progress view, materials, and phases.
 */
export async function getBoqData(projectId: string): Promise<BoqDashboardData> {
  const { supabase, user, organizationId, isOwner } = await getAuthContext(projectId);

  // 1. Fetch BOQ items with material and phase details
  const { data: itemsData, error: itemsError } = await supabase
    .from("boq_items")
    .select(`
      id, project_id, source_estimate_item_id, item_number, description, unit,
      agreed_quantity, rate, category, material_id, phase_id, agreed_amount,
      created_at, updated_at,
      material:materials(id, item_code, name, category, unit_of_measure),
      phase:phases(id, name)
    `)
    .eq("project_id", projectId)
    .order("item_number", { ascending: true });

  if (itemsError) {
    throw new Error(friendlyDbError(itemsError, "Failed to load BOQ items."));
  }

  // 2. Fetch current progress from the derived view
  const { data: progressData, error: progressError } = await supabase
    .from("boq_item_current_progress")
    .select("boq_item_id, measured_quantity_to_date, logged_at");

  if (progressError) {
    throw new Error(friendlyDbError(progressError, "Failed to load BOQ progress."));
  }

  const progressMap = new Map<string, BoqItemCurrentProgress>();
  for (const p of (progressData as Array<{ boq_item_id: string; measured_quantity_to_date: number | string; logged_at: string }>) ?? []) {
    progressMap.set(p.boq_item_id, {
      boq_item_id: p.boq_item_id,
      measured_quantity_to_date: Number(p.measured_quantity_to_date),
      logged_at: p.logged_at,
    });
  }

  // 3. Fetch linked material requests count per BOQ item
  const { data: mrData } = await supabase
    .from("procurement")
    .select("id, boq_item_id")
    .eq("project_id", projectId)
    .not("boq_item_id", "is", null);

  const mrCountMap = new Map<string, number>();
  for (const mr of (mrData as Array<{ id: string; boq_item_id: string | null }>) ?? []) {
    if (mr.boq_item_id) {
      mrCountMap.set(mr.boq_item_id, (mrCountMap.get(mr.boq_item_id) ?? 0) + 1);
    }
  }

  const typedItemsData = (itemsData as unknown as DbBoqItemRow[]) ?? [];
  const items: BoqItem[] = typedItemsData.map((item) => ({
    ...item,
    agreed_quantity: Number(item.agreed_quantity),
    rate: Number(item.rate),
    agreed_amount: Number(item.agreed_amount),
    current_progress: progressMap.get(item.id) ?? null,
    linked_mr_count: mrCountMap.get(item.id) ?? 0,
  }));

  // 4. Fetch measurement logs
  const { data: logsData, error: logsError } = await supabase
    .from("boq_measurement_logs")
    .select(`
      id, boq_item_id, measured_quantity_to_date, note, logged_by, logged_at,
      boq_item:boq_items(id, item_number, description, unit, agreed_quantity, rate),
      profile:profiles(id, full_name, email)
    `)
    .order("logged_at", { ascending: false });

  if (logsError) {
    throw new Error(friendlyDbError(logsError, "Failed to load measurement history."));
  }

  // Filter logs for this project's BOQ items
  const projectItemIds = new Set(items.map((i) => i.id));
  const typedLogsData = (logsData as unknown as DbMeasurementLogRow[]) ?? [];
  const logs: BoqMeasurementLog[] = typedLogsData
    .filter((l) => projectItemIds.has(l.boq_item_id))
    .map((l) => ({
      ...l,
      measured_quantity_to_date: Number(l.measured_quantity_to_date),
      boq_item: l.boq_item
        ? {
            ...l.boq_item,
            agreed_quantity: Number(l.boq_item.agreed_quantity),
            rate: Number(l.boq_item.rate),
          }
        : null,
    }));

  // 5. Fetch material catalog for dropdowns
  const { data: materialsData } = await supabase
    .from("materials")
    .select("id, item_code, name, category, unit_of_measure")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  const materials: Material[] = (materialsData as Material[]) ?? [];

  // 6. Fetch project phases for dropdowns
  const { data: phasesData } = await supabase
    .from("phases")
    .select("id, name")
    .eq("project_id", projectId)
    .order("name", { ascending: true });

  const phases: ProjectPhase[] = (phasesData as ProjectPhase[]) ?? [];

  return {
    items,
    logs,
    materials,
    phases,
    currentUserId: user.id,
    isOwner,
  };
}

/**
 * Create a new BOQ item (Owner only)
 */
export async function createBoqItem(
  projectId: string,
  input: {
    description: string;
    unit: string;
    agreed_quantity: number;
    rate: number;
    category: BoqCategory;
    material_id?: string | null;
    phase_id?: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return { success: false, error: "Only organization owners can create BOQ items." };
    }

    if (!input.description || !input.description.trim()) {
      return { success: false, error: "Description is required." };
    }
    if (!input.unit || !input.unit.trim()) {
      return { success: false, error: "Unit is required." };
    }
    if (typeof input.agreed_quantity !== "number" || input.agreed_quantity <= 0) {
      return { success: false, error: "Agreed quantity must be greater than 0." };
    }
    if (typeof input.rate !== "number" || input.rate < 0) {
      return { success: false, error: "Rate must be greater than or equal to 0." };
    }

    // Determine the next sequential item_number for this project
    const { data: maxItemData } = await supabase
      .from("boq_items")
      .select("item_number")
      .eq("project_id", projectId)
      .order("item_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextItemNumber = ((maxItemData as { item_number?: number } | null)?.item_number ?? 0) + 1;

    const { error: insertError } = await supabase.from("boq_items").insert({
      project_id: projectId,
      item_number: nextItemNumber,
      description: input.description.trim(),
      unit: input.unit.trim(),
      agreed_quantity: input.agreed_quantity,
      rate: input.rate,
      category: input.category,
      material_id: input.material_id || null,
      phase_id: input.phase_id || null,
    });

    if (insertError) {
      console.error("Error creating BOQ item:", insertError);
      return { success: false, error: friendlyDbError(insertError, "Failed to create BOQ item.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create BOQ item.";
    return { success: false, error: message };
  }
}

/**
 * Edit an existing BOQ item (Owner only)
 */
export async function updateBoqItem(
  projectId: string,
  itemId: string,
  input: {
    description: string;
    unit: string;
    agreed_quantity: number;
    rate: number;
    category: BoqCategory;
    material_id?: string | null;
    phase_id?: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return { success: false, error: "Only organization owners can edit BOQ items." };
    }

    if (!input.description || !input.description.trim()) {
      return { success: false, error: "Description is required." };
    }
    if (!input.unit || !input.unit.trim()) {
      return { success: false, error: "Unit is required." };
    }
    if (typeof input.agreed_quantity !== "number" || input.agreed_quantity <= 0) {
      return { success: false, error: "Agreed quantity must be greater than 0." };
    }
    if (typeof input.rate !== "number" || input.rate < 0) {
      return { success: false, error: "Rate must be greater than or equal to 0." };
    }

    const { error: updateError } = await supabase
      .from("boq_items")
      .update({
        description: input.description.trim(),
        unit: input.unit.trim(),
        agreed_quantity: input.agreed_quantity,
        rate: input.rate,
        category: input.category,
        material_id: input.material_id || null,
        phase_id: input.phase_id || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", itemId)
      .eq("project_id", projectId);

    if (updateError) {
      console.error("Error updating BOQ item:", updateError);
      return { success: false, error: friendlyDbError(updateError, "Failed to update BOQ item.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update BOQ item.";
    return { success: false, error: message };
  }
}

/**
 * Delete a BOQ item (Owner only)
 */
export async function deleteBoqItem(
  projectId: string,
  itemId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return { success: false, error: "Only organization owners can delete BOQ items." };
    }

    const { error: deleteError } = await supabase
      .from("boq_items")
      .delete()
      .eq("id", itemId)
      .eq("project_id", projectId);

    if (deleteError) {
      console.error("Error deleting BOQ item:", deleteError);
      return { success: false, error: friendlyDbError(deleteError, "Failed to delete BOQ item.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete BOQ item.";
    return { success: false, error: message };
  }
}

/**
 * Record a cumulative measurement snapshot (Staff or Owner)
 */
export async function logMeasurement(
  projectId: string,
  boqItemId: string,
  measuredQuantityToDate: number,
  note?: string | null
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, user } = await getAuthContext(projectId);

    if (typeof measuredQuantityToDate !== "number" || measuredQuantityToDate < 0) {
      return { success: false, error: "Measured quantity must be greater than or equal to 0." };
    }

    const { error: insertError } = await supabase.from("boq_measurement_logs").insert({
      boq_item_id: boqItemId,
      measured_quantity_to_date: measuredQuantityToDate,
      note: note ? note.trim() : null,
      logged_by: user.id,
    });

    if (insertError) {
      console.error("Error recording measurement log:", insertError);
      return { success: false, error: friendlyDbError(insertError, "Failed to record measurement.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to record measurement.";
    return { success: false, error: message };
  }
}

/**
 * Update an existing measurement log (Original logger or Owner)
 */
export async function updateMeasurementLog(
  projectId: string,
  logId: string,
  measuredQuantityToDate: number,
  note?: string | null
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase } = await getAuthContext(projectId);

    if (typeof measuredQuantityToDate !== "number" || measuredQuantityToDate < 0) {
      return { success: false, error: "Measured quantity must be greater than or equal to 0." };
    }

    const { error: updateError } = await supabase
      .from("boq_measurement_logs")
      .update({
        measured_quantity_to_date: measuredQuantityToDate,
        note: note ? note.trim() : null,
      })
      .eq("id", logId);

    if (updateError) {
      console.error("Error updating measurement log:", updateError);
      return { success: false, error: friendlyDbError(updateError, "Failed to update measurement.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update measurement.";
    return { success: false, error: message };
  }
}

/**
 * Delete a measurement log (Original logger or Owner)
 */
export async function deleteMeasurementLog(
  projectId: string,
  logId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase } = await getAuthContext(projectId);

    const { error: deleteError } = await supabase
      .from("boq_measurement_logs")
      .delete()
      .eq("id", logId);

    if (deleteError) {
      console.error("Error deleting measurement log:", deleteError);
      return { success: false, error: friendlyDbError(deleteError, "Failed to delete measurement.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete measurement.";
    return { success: false, error: message };
  }
}
