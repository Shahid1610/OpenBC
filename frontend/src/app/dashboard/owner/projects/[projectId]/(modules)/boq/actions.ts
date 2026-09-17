"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type {
  BoqDashboardData,
  BoqItem,
  BoqMeasurementLog,
  BoqSection,
  BoqItemProgress,
  BoqMaterial,
  EstimateReference,
  BoqItemType,
  BoqItemKind,
} from "./types";

/* ------------------------------------------------------------------ */
/*  Auth context — mirrors cost-control/getAuthContext pattern         */
/* ------------------------------------------------------------------ */

async function getAuthContext(projectId: string) {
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
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    throw new Error("Active organization membership is required.");
  }

  const organizationId = membership.organization_id;
  const isOwner = membership.role === "owner";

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

/* ------------------------------------------------------------------ */
/*  DB row interfaces                                                  */
/* ------------------------------------------------------------------ */

interface DbBoqItemRow {
  id: string;
  project_id: string;
  section_id: string;
  item_number: number;
  description: string;
  unit: string;
  agreed_quantity: number | string;
  rate: number | string;
  kind: BoqItemKind;
  item_type: BoqItemType;
  material_id: string | null;
  phase_id: string | null;
  agreed_amount: number | string;
  created_at: string;
  updated_at: string;
}

interface DbLogRow {
  id: string;
  boq_item_id: string;
  quantity_measured: number | string;
  note: string | null;
  logged_by: string | null;
  logged_at: string;
}

/* ------------------------------------------------------------------ */
/*  Fetch all BOQ data for the dashboard                               */
/* ------------------------------------------------------------------ */

export async function getBoqData(projectId: string): Promise<BoqDashboardData> {
  const { supabase, user, organizationId, isOwner } = await getAuthContext(projectId);

  /* 1. BOQ items with section + material joins */
  const { data: itemsData, error: itemsError } = await supabase
    .from("boq_items")
    .select(
      `id, project_id, section_id, item_number, description, unit,
       agreed_quantity, rate, kind, item_type,
       material_id, phase_id,
       agreed_amount, created_at, updated_at,
       section:boq_sections(id, project_id, category, sequence, agreed_amount),
       material:materials(id, item_code, name, unit_of_measure)`
    )
    .eq("project_id", projectId)
    .order("item_number", { ascending: true });

  if (itemsError) {
    console.error("Error loading BOQ items:", itemsError);
  }

  const typedItems = ((itemsData as unknown as (DbBoqItemRow & {
    section?: DbBoqSectionRow | DbBoqSectionRow[] | null;
    material?: DbMaterialRow | DbMaterialRow[] | null;
  })[]) ?? []).map((row) => {
    const section = normalizeJoin(row.section);
    return {
      ...row,
      agreed_quantity: Number(row.agreed_quantity),
      rate: Number(row.rate),
      agreed_amount: Number(row.agreed_amount),
      section: section
        ? {
            id: section.id,
            project_id: section.project_id,
            name: sectionCategoryLabel(section.category),
            category: section.category,
            sequence: section.sequence,
            agreed_amount: Number(section.agreed_amount),
            created_at: section.created_at ?? "",
          }
        : null,
      material: normalizeJoin(row.material),
    };
  }) as BoqItem[];

  /* 2. Progress view (SUM of quantity_measured per item) */
  const { data: progressData, error: progressError } = await supabase
    .from("boq_item_current_progress")
    .select("boq_item_id, measured_quantity, last_logged_at");

  if (progressError) {
    console.error("Error loading BOQ progress view:", progressError);
  }

  const progressMap: Record<string, BoqItemProgress> = {};
  for (const p of (progressData as Array<{
    boq_item_id: string;
    measured_quantity: number | string;
    last_logged_at: string | null;
  }>) ?? []) {
    progressMap[p.boq_item_id] = {
      boq_item_id: p.boq_item_id,
      measured_quantity: Number(p.measured_quantity),
      last_logged_at: p.last_logged_at,
    };
  }

  /* 3. Linked material_requests count per BOQ item */
  const { data: mrData } = await supabase
    .from("material_requests")
    .select("id, boq_item_id")
    .eq("project_id", projectId)
    .not("boq_item_id", "is", null);

  const mrCountMap = new Map<string, number>();
  for (const mr of (mrData as Array<{
    id: string;
    boq_item_id: string | null;
  }>) ?? []) {
    if (mr.boq_item_id) {
      mrCountMap.set(
        mr.boq_item_id,
        (mrCountMap.get(mr.boq_item_id) ?? 0) + 1
      );
    }
  }

  for (const item of typedItems) {
    item.current_progress = progressMap[item.id] ?? null;
    item.linked_mr_count = mrCountMap.get(item.id) ?? 0;
  }

  /* 4. Sections */
  const { data: sectionsData } = await supabase
    .from("boq_sections")
    .select("id, project_id, category, sequence, agreed_amount, created_at")
    .eq("project_id", projectId)
    .order("sequence", { ascending: true });

  const sections: BoqSection[] = ((sectionsData as DbBoqSectionRow[] | null) ?? []).map(
    (row) => ({
      id: row.id,
      project_id: row.project_id,
      name: sectionCategoryLabel(row.category),
      category: row.category,
      sequence: row.sequence,
      agreed_amount: Number(row.agreed_amount),
      created_at: row.created_at ?? "",
    })
  );

  /* 5. Measurement logs (newest first) */
  const projectItemIds = new Set(typedItems.map((i) => i.id));

  const { data: logsData, error: logsError } = await supabase
    .from("boq_measurement_logs")
    .select(
      `id, boq_item_id, quantity_measured, note, logged_by, logged_at,
       boq_item:boq_items(id, item_number, description, unit, agreed_quantity, rate, item_type),
       profile:profiles(id, full_name, email)`
    )
    .order("logged_at", { ascending: false });

  if (logsError) {
    console.error("Error loading BOQ measurement logs:", logsError);
  }

  const logs: BoqMeasurementLog[] = ((logsData as unknown as DbLogRow[]) ?? [])
    .filter((l) => projectItemIds.has(l.boq_item_id))
    .map((l) => {
      const raw = l as unknown as DbLogRow & {
        boq_item?: Record<string, unknown> | null;
        profile?: Record<string, unknown> | null;
      };
      return {
        id: raw.id,
        boq_item_id: raw.boq_item_id,
        quantity_measured: Number(raw.quantity_measured),
        note: raw.note,
        logged_by: raw.logged_by,
        logged_at: raw.logged_at,
        boq_item: normalizeJoin(raw.boq_item) as BoqMeasurementLog["boq_item"],
        profile: normalizeJoin(raw.profile) as BoqMeasurementLog["profile"],
      };
    });

  /* 6. Materials catalog (for unit dropdown + material links) */
  const { data: materialsData } = await supabase
    .from("materials")
    .select("id, item_code, name, unit_of_measure")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  const materials: BoqMaterial[] = (materialsData as BoqMaterial[]) ?? [];

  /* 7. Source estimate reference — live schema has no estimate_items /
   *    source_estimate_item_id; the estimate that produced this project is
   *    found via estimates.converted_project_id = project.
   */
  let estimate: EstimateReference | null = null;
  const { data: estData } = await supabase
    .from("estimates")
    .select("id, estimate_number, total_amount, status")
    .eq("converted_project_id", projectId)
    .limit(1)
    .maybeSingle();

  if (estData) {
    estimate = {
      id: estData.id,
      estimate_number: estData.estimate_number,
      total_amount: Number(estData.total_amount),
      status: estData.status,
    };
  }

  return {
    items: typedItems,
    sections,
    logs,
    materials,
    progressMap,
    estimate,
    currentUserId: user.id,
    isOwner,
  };
}

/* ------------------------------------------------------------------ */
/*  Create BOQ Item — Owner only                                       */
/* ------------------------------------------------------------------ */

export async function createBoqItem(
  projectId: string,
  input: {
    section_id: string;
    description: string;
    unit: string;
    agreed_quantity: number;
    rate: number;
    item_type: BoqItemType;
    kind: BoqItemKind;
    material_id?: string | null;
  }
): Promise<{ success: boolean; error?: string; item?: BoqItem }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only project owners can add BOQ items.",
      };
    }

    if (!input.description?.trim()) {
      return { success: false, error: "Description is required." };
    }
    if (!input.unit?.trim()) {
      return { success: false, error: "Unit is required." };
    }
    if (typeof input.agreed_quantity !== "number" || input.agreed_quantity <= 0) {
      return {
        success: false,
        error: "Agreed quantity must be greater than 0.",
      };
    }
    if (typeof input.rate !== "number" || input.rate < 0) {
      return { success: false, error: "Rate must be >= 0." };
    }
    if (!input.section_id) {
      return { success: false, error: "Section is required." };
    }

    /* item_number = project-wide max + 1 */
    const { data: maxRow } = await supabase
      .from("boq_items")
      .select("item_number")
      .eq("project_id", projectId)
      .order("item_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextNumber =
      ((maxRow as { item_number?: number } | null)?.item_number ?? 0) + 1;

    const { data: inserted, error: insertError } = await supabase
      .from("boq_items")
      .insert({
        project_id: projectId,
        section_id: input.section_id,
        item_number: nextNumber,
        description: input.description.trim(),
        unit: input.unit.trim(),
        agreed_quantity: input.agreed_quantity,
        rate: input.rate,
        item_type: input.item_type,
        kind: input.kind,
        material_id: input.material_id || null,
      })
      .select("id")
      .maybeSingle();

    if (insertError) {
      console.error("Error creating BOQ item:", insertError);
      return { success: false, error: insertError.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true, item: { id: inserted!.id } as BoqItem };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create BOQ item.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Update BOQ Item — Owner only                                       */
/* ------------------------------------------------------------------ */

export async function updateBoqItem(
  projectId: string,
  boqItemId: string,
  input: {
    section_id?: string;
    description?: string;
    unit?: string;
    agreed_quantity?: number;
    rate?: number;
    item_type?: BoqItemType;
    kind?: BoqItemKind;
    material_id?: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only project owners can edit BOQ items.",
      };
    }

    const updates: Record<string, unknown> = {};
    if (input.description !== undefined) updates.description = input.description.trim();
    if (input.unit !== undefined) updates.unit = input.unit.trim();
    if (input.agreed_quantity !== undefined) updates.agreed_quantity = input.agreed_quantity;
    if (input.rate !== undefined) updates.rate = input.rate;
    if (input.item_type !== undefined) updates.item_type = input.item_type;
    if (input.kind !== undefined) updates.kind = input.kind;
    if (input.section_id !== undefined) updates.section_id = input.section_id;
    if (input.material_id !== undefined) updates.material_id = input.material_id || null;

    if (Object.keys(updates).length === 0) {
      return { success: false, error: "No changes to save." };
    }

    const { error: updateError } = await supabase
      .from("boq_items")
      .update(updates)
      .eq("id", boqItemId)
      .eq("project_id", projectId);

    if (updateError) {
      console.error("Error updating BOQ item:", updateError);
      return { success: false, error: updateError.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update BOQ item.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Delete BOQ Item — Owner only                                       */
/* ------------------------------------------------------------------ */

export async function deleteBoqItem(
  projectId: string,
  boqItemId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only project owners can delete BOQ items.",
      };
    }

    const { error: deleteError } = await supabase
      .from("boq_items")
      .delete()
      .eq("id", boqItemId)
      .eq("project_id", projectId);

    if (deleteError) {
      console.error("Error deleting BOQ item:", deleteError);
      return { success: false, error: deleteError.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete BOQ item.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Log Measurement — Any staff with project access                    */
/* ------------------------------------------------------------------ */

export async function logMeasurement(
  projectId: string,
  input: {
    boq_item_id: string;
    quantity_measured: number;
    note?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, user } = await getAuthContext(projectId);

    if (typeof input.quantity_measured !== "number" || input.quantity_measured <= 0) {
      return { success: false, error: "Quantity must be greater than 0." };
    }

    const { error: insertError } = await supabase
      .from("boq_measurement_logs")
      .insert({
        boq_item_id: input.boq_item_id,
        quantity_measured: input.quantity_measured,
        note: input.note?.trim() || null,
        logged_by: user.id,
      });

    if (insertError) {
      console.error("Error logging measurement:", insertError);
      return { success: false, error: insertError.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to log measurement.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Update Measurement Log — Logger or owner                           */
/* ------------------------------------------------------------------ */

export async function updateMeasurementLog(
  projectId: string,
  logId: string,
  input: {
    quantity_measured?: number;
    note?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, user, isOwner } = await getAuthContext(projectId);

    /* Verify ownership: logged_by === user OR owner override */
    const { data: log } = await supabase
      .from("boq_measurement_logs")
      .select("logged_by")
      .eq("id", logId)
      .maybeSingle();

    if (!log) {
      return { success: false, error: "Log entry not found." };
    }

    if (log.logged_by !== user.id && !isOwner) {
      return {
        success: false,
        error: "You can only edit your own log entries.",
      };
    }

    const updates: Record<string, unknown> = {};
    if (input.quantity_measured !== undefined)
      updates.quantity_measured = input.quantity_measured;
    if (input.note !== undefined) updates.note = input.note?.trim() || null;

    if (Object.keys(updates).length === 0) {
      return { success: false, error: "No changes to save." };
    }

    const { error: updateError } = await supabase
      .from("boq_measurement_logs")
      .update(updates)
      .eq("id", logId);

    if (updateError) {
      console.error("Error updating measurement log:", updateError);
      return { success: false, error: updateError.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update measurement log.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Delete Measurement Log — Logger or owner                           */
/* ------------------------------------------------------------------ */

export async function deleteMeasurementLog(
  projectId: string,
  logId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, user, isOwner } = await getAuthContext(projectId);

    const { data: log } = await supabase
      .from("boq_measurement_logs")
      .select("logged_by")
      .eq("id", logId)
      .maybeSingle();

    if (!log) {
      return { success: false, error: "Log entry not found." };
    }

    if (log.logged_by !== user.id && !isOwner) {
      return {
        success: false,
        error: "You can only delete your own log entries.",
      };
    }

    const { error: deleteError } = await supabase
      .from("boq_measurement_logs")
      .delete()
      .eq("id", logId);

    if (deleteError) {
      console.error("Error deleting measurement log:", deleteError);
      return { success: false, error: deleteError.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to delete measurement log.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

interface DbBoqSectionRow {
  id: string;
  project_id: string;
  category: string;
  sequence: number;
  agreed_amount: number | string;
  created_at?: string;
}

const SECTION_CATEGORY_LABELS: Record<string, string> = {
  earthwork: "Earthwork",
  structural: "Structural",
  masonry: "Masonry",
  electrical: "Electrical",
  plumbing: "Plumbing",
};

function sectionCategoryLabel(category: string): string {
  return SECTION_CATEGORY_LABELS[category] ?? category;
}

interface DbMaterialRow {
  id: string;
  item_code: string;
  name: string;
  unit_of_measure: string;
}

/**
 * Normalize Postgrest join results — Supabase returns a single object or
 * an array depending on the relationship; we always want the object or null.
 */
function normalizeJoin<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  if (Array.isArray(val)) return val[0] ?? null;
  return val;
}
