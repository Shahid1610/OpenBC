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
  BoqProjectPhase,
  EstimateReference,
  BoqItemType,
  BoqItemKind,
  BoqMaterialCapture,
  BoqCaptureCandidate,
  BoqCaptureApplication,
} from "./types";
import type { Material, Vendor } from "../procurement/types";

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
    .select("id, project_id, category, sequence, agreed_amount, phase_id, created_at")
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
      phase_id: row.phase_id,
      created_at: row.created_at ?? "",
    })
  );

  /* 4b. Project phases (for the per-section phase mapping control) */
  const { data: phasesData } = await supabase
    .from("phases")
    .select("id, name, description, sequence")
    .eq("project_id", projectId)
    .order("sequence", { ascending: true });

  const phases: BoqProjectPhase[] =
    ((phasesData as Array<{
      id: string;
      name: string;
      description: string | null;
      sequence: number;
    }> | null) ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      sequence: row.sequence,
    }));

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
    .select("id, item_code, name, unit_of_measure, standard_unit_cost")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  const materials: BoqMaterial[] = (materialsData as BoqMaterial[]) ?? [];

  /* 6b. Effective inventory price — the "Link inventory material" rate must
   *     match what the Inventory module shows. Master standard_unit_cost is
   *     authoritative; when absent (often NULL for real materials), fall back
   *     to the project's weighted-average RECEIVED unit cost — exactly the
   *     ledger value Inventory prices stock at — so every linked material
   *     carries a real rate instead of a blank/uncertain one. */
  const { data: priceTxRows } = await supabase
    .from("inventory_transactions")
    .select("material_id, quantity, unit_cost")
    .eq("project_id", projectId)
    .eq("transaction_type", "received");

  const receivedValueByMaterial = new Map<string, number>();
  const receivedQtyByMaterial = new Map<string, number>();
  for (const r of ((priceTxRows ?? []) as Array<{
    material_id: string | null;
    quantity: number | null;
    unit_cost: number | null;
  }>)) {
    if (!r.material_id) continue;
    const qty = Number(r.quantity ?? 0);
    const cost = r.unit_cost != null ? Number(r.unit_cost) : 0;
    if (qty <= 0) continue;
    receivedQtyByMaterial.set(
      r.material_id,
      (receivedQtyByMaterial.get(r.material_id) ?? 0) + qty
    );
    if (cost > 0) {
      receivedValueByMaterial.set(
        r.material_id,
        (receivedValueByMaterial.get(r.material_id) ?? 0) + qty * cost
      );
    }
  }

  const effectiveInventoryPrice = (
    matId: string,
    std: number | null
  ): number | null => {
    if (std != null) return std;
    const qty = receivedQtyByMaterial.get(matId) ?? 0;
    const value = receivedValueByMaterial.get(matId) ?? 0;
    return qty > 0 && value > 0 ? value / qty : null;
  };

  /* 6c. Inventory materials = catalog subset that actually appears in this
   *     project's site_inventory (i.e. "materials on the inventory module").
   *     The link-material picker limits choices to these; the full catalog
   *     (materials) stays available for the unit dropdown. */
  const { data: stockRows } = await supabase
    .from("site_inventory")
    .select("material_id")
    .eq("project_id", projectId);

  const stockMaterialIds = new Set(
    ((stockRows as Array<{ material_id: string }> | null) ?? []).map(
      (r) => r.material_id
    )
  );
  const inventoryMaterials: BoqMaterial[] = materials
    .filter((m) => stockMaterialIds.has(m.id))
    .map((m) => ({
      ...m,
      standard_unit_cost: effectiveInventoryPrice(m.id, m.standard_unit_cost),
    }));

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

  /* 8. Stock -> BOQ captures (pending material deliveries). Fails soft if the
   *    migration table is not applied yet. */
  let captures: BoqMaterialCapture[] = [];

  const { data: captureData, error: captureError } = await supabase
    .from("boq_material_captures")
    .select(
      `id, inventory_transaction_id, project_id, material_id, quantity,
       status, source, reference_number, supplier_name, created_at,
       material:materials(name, unit_of_measure),
       inventory_transaction:inventory_transactions(transaction_number)`
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (captureError) {
    console.error("Error loading BOQ material captures:", captureError);
  } else {
    const captureRows = ((captureData as unknown as Array<{
      id: string;
      inventory_transaction_id: string;
      material_id: string;
      quantity: number | string;
      status: string;
      source: string;
      reference_number: string | null;
      supplier_name: string | null;
      created_at: string;
      material:
        | { name: string; unit_of_measure: string }
        | { name: string; unit_of_measure: string }[]
        | null;
      inventory_transaction:
        | { transaction_number: string }
        | { transaction_number: string }[]
        | null;
    }>) ?? []);

    const captureIds = captureRows.map((r) => r.id);

    const applicationsByCapture = new Map<string, BoqCaptureApplication[]>();

    if (captureIds.length > 0) {
      const { data: appData } = await supabase
        .from("boq_capture_applications")
        .select(
          `id, capture_id, quantity, measurement_log_id,
           inventory_transaction_id, applied_at,
           boq_item:boq_items(id, item_number, description, unit)`
        )
        .in("capture_id", captureIds);

      for (const appRow of ((appData as unknown as Array<{
        id: string;
        capture_id: string;
        quantity: number | string;
        measurement_log_id: string;
        inventory_transaction_id: string | null;
        applied_at: string;
        boq_item:
          | Record<string, unknown>
          | Record<string, unknown>[]
          | null;
      }>) ?? [])) {
        const item = normalizeJoin(appRow.boq_item) as {
          id: string;
          item_number: number;
          description: string;
          unit: string;
        } | null;

        const entry: BoqCaptureApplication = {
          id: appRow.id,
          quantity: Number(appRow.quantity),
          appliedAt: appRow.applied_at,
          measurementLogId: appRow.measurement_log_id,
          inventoryTransactionId: appRow.inventory_transaction_id ?? null,
          boq_item: item,
        };

        const arr = applicationsByCapture.get(appRow.capture_id) ?? [];
        arr.push(entry);
        applicationsByCapture.set(appRow.capture_id, arr);
      }
    }

    const materialItemsByMaterial = new Map<string, BoqItem[]>();
    for (const item of typedItems) {
      if (item.item_type !== "material" || !item.material_id) continue;
      const arr = materialItemsByMaterial.get(item.material_id) ?? [];
      arr.push(item);
      materialItemsByMaterial.set(item.material_id, arr);
    }

    captures = captureRows.map((row) => {
      const material = normalizeJoin(row.material);
      const txn = normalizeJoin(row.inventory_transaction);
      const applications = applicationsByCapture.get(row.id) ?? [];
      const appliedQuantity = applications.reduce(
        (sum, a) => sum + a.quantity,
        0
      );
      const quantity = Number(row.quantity);

      const candidates: BoqCaptureCandidate[] = (
        materialItemsByMaterial.get(row.material_id) ?? []
      )
        .filter((item) => {
          const measured = progressMap[item.id]?.measured_quantity ?? 0;
          return item.agreed_quantity - measured > 0;
        })
        .map((item) => ({
          id: item.id,
          itemNumber: item.item_number,
          description: item.description,
          unit: item.unit,
          remainingAllowed: Math.max(
            0,
            item.agreed_quantity - (progressMap[item.id]?.measured_quantity ?? 0)
          ),
        }));

      return {
        id: row.id,
        inventoryTransactionId: row.inventory_transaction_id,
        materialId: row.material_id,
        materialName: material?.name ?? "Unknown",
        unit: material?.unit_of_measure ?? "",
        quantity,
        status: (row.status as BoqMaterialCapture["status"]) ?? "pending",
        source: (row.source as BoqMaterialCapture["source"]) ?? "manual",
        referenceNumber: row.reference_number,
        supplierName: row.supplier_name,
        transactionNumber: txn?.transaction_number ?? null,
        createdAt: row.created_at,
        appliedQuantity,
        pendingQuantity: Math.max(0, quantity - appliedQuantity),
        candidates,
        applications,
      };
    });
  }

  return {
    items: typedItems,
    sections,
    logs,
    materials,
    inventoryMaterials,
    phases,
    progressMap,
    estimate,
    currentUserId: user.id,
    isOwner,
    captures,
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

    /* Guard: a line that has consumed stock cannot simply vanish. Its capture
       applications (and the issued inventory transactions that paid for the
       material) would be cascade-deleted while the stock stays consumed —
       Inventory and BOQ would silently diverge and allow double stock-outs. */
    const { data: appRows } = await supabase
      .from("boq_capture_applications")
      .select("id")
      .eq("boq_item_id", boqItemId);

    const { data: logRows } = await supabase
      .from("boq_measurement_logs")
      .select("id, note")
      .eq("boq_item_id", boqItemId);

    const stockLinkedCount =
      (appRows?.length ?? 0) +
      (logRows ?? []).filter((l) =>
        l.note?.startsWith("Inventory issue (")
      ).length;

    if (stockLinkedCount > 0) {
      return {
        success: false,
        error: `Cannot delete: this line is linked to ${stockLinkedCount} inventory movement(s) that consumed stock. Undo them first — undo any stock applications on the Stock Receipts card, and return linked issues in Site Inventory — then delete the item.`,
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
/*  Map a section to a phase — Owner only                             */
/* ------------------------------------------------------------------ */
/* Phase mapping is the input that makes BOQ work items become         */
/* milestones. A plain UPDATE; the DB trigger (trg_sync_boq_section_   */
/* phase) cascades it to every item in the section — no frontend       */
/* writes to boq_items or milestones for this action.                  */

export async function setSectionPhase(
  projectId: string,
  sectionId: string,
  phaseId: string | null
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only project owners can map sections to phases.",
      };
    }

    const { error } = await supabase
      .from("boq_sections")
      .update({ phase_id: phaseId })
      .eq("id", sectionId)
      .eq("project_id", projectId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    revalidatePath(`/dashboard/owner/projects/${projectId}/phases-milestones`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to map section to phase.";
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
      .select("logged_by, note")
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

    /* Stock-link guard: rewriting this entry would reset BOQ progress while
       the inventory movement that created it stays in the ledger — inventory
       and BOQ would silently diverge. */
    const stockLinkError = await stockLinkErrorMessage(supabase, logId, log.note);
    if (stockLinkError) {
      return { success: false, error: stockLinkError };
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
      .select("logged_by, note")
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

    /* Stock-link guard: deleting this entry drops the BOQ record while the
       inventory movement that created it stays in the ledger. For capture
       applications the FK ON DELETE CASCADE would also silently delete the
       application, reopening the receipt as "pending" and letting its stock be
       double-consumed — inventory and BOQ must never diverge this way. */
    const stockLinkError = await stockLinkErrorMessage(supabase, logId, log.note);
    if (stockLinkError) {
      return { success: false, error: stockLinkError };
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
/*  Stock-link guard for measurement-log edit/delete ("no data loss"   */
/*  contract):                                                         */
/*    1. A log referenced by a capture application — the FK ON DELETE  */
/*       CASCADE (20260918040000) silently deletes the application,    */
/*       reopening the receipt as pending so its stock could be applied */
/*       twice.                                                        */
/*    2. A log created by Issue Stock (note "Inventory issue (... )") — */
/*       the issued movement stays in the ledger unless a compensating  */
/*       'returned' transaction already linked to it exists.            */
/*  Returns an error message when the operation must be blocked.       */
/* ------------------------------------------------------------------ */

type ClientLike = Awaited<ReturnType<typeof createClient>>;

async function stockLinkErrorMessage(
  supabase: ClientLike,
  logId: string,
  note: string | null
): Promise<string | null> {
  if (!note?.startsWith("Inventory issue (")) {
    const { data: linkedApp } = await supabase
      .from("boq_capture_applications")
      .select("id")
      .eq("measurement_log_id", logId)
      .maybeSingle();
    if (linkedApp) {
      return "This entry is tied to a stock receipt application and cannot be edited or deleted directly — use Undo on the Stock Receipts card instead, which reverses the stock movement first.";
    }
    return null;
  }

  /* Manual Issue Stock log: blocked unless the issued movement was already
     compensated by a 'returned' transaction linked back to it. */
  const txnId = /^Inventory issue \(([^)]+)\)/.exec(note)?.[1] ?? null;
  if (txnId && txnId !== "STK") {
    const { data: returned } = await supabase
      .from("inventory_transactions")
      .select("id")
      .eq("transaction_type", "returned")
      .eq("original_transaction_id", txnId)
      .maybeSingle();
    if (returned) return null;
  }
  return "This entry was created by an inventory issue that is still consuming stock; editing or deleting it here would leave Inventory and the BOQ out of sync. Return the stock in Site Inventory → Return Stock first, then retry.";
}

/* ------------------------------------------------------------------ */
/*  Stock -> BOQ — owner applies a received delivery to a material     */
/*  line item. Creates a measurement log (progress auto-updates) and   */
/*  records the application. Caps at the line's remaining allowed      */
/*  quantity so the DB hard-cap trigger is never violated; the rest    */
/*  stays pending for a later or split apply.                          */
/* ------------------------------------------------------------------ */

export async function applyMaterialCapture(
  projectId: string,
  captureId: string,
  boqItemId: string,
  quantity: number
): Promise<{
  success: boolean;
  applied?: number;
  forLater?: number;
  error?: string;
}> {
  try {
    const { supabase, user, organizationId, isOwner } =
      await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only the owner can apply stock to the BOQ.",
      };
    }

    const requested = Number(quantity);

    if (!Number.isFinite(requested) || requested <= 0) {
      return { success: false, error: "Quantity must be greater than 0." };
    }

    const { data: capture } = await supabase
      .from("boq_material_captures")
      .select("id, project_id, material_id, quantity, reference_number")
      .eq("id", captureId)
      .eq("project_id", projectId)
      .single();

    if (!capture) {
      return {
        success: false,
        error: "Stock receipt not found for this project.",
      };
    }

    const { data: appRows } = await supabase
      .from("boq_capture_applications")
      .select("quantity")
      .eq("capture_id", captureId);

    const appliedAlready = (appRows ?? []).reduce(
      (sum, r) => sum + Number(r.quantity),
      0
    );
    const remainingCaptureQty =
      Number(capture.quantity) - appliedAlready;

    if (requested > remainingCaptureQty + 0.0001) {
      return {
        success: false,
        error: `Only ${remainingCaptureQty} remain unapplied on this receipt.`,
      };
    }

    const { data: item } = await supabase
      .from("boq_items")
      .select(
        "id, item_type, material_id, agreed_quantity, unit, material:materials(unit_of_measure)"
      )
      .eq("id", boqItemId)
      .eq("project_id", projectId)
      .single();

    if (!item) {
      return {
        success: false,
        error: "BOQ line item not found in this project.",
      };
    }

    if (item.item_type !== "material") {
      return {
        success: false,
        error: "Stock can only be applied to material line items.",
      };
    }

    if (item.material_id !== capture.material_id) {
      return {
        success: false,
        error: "The BOQ line item must use the received material.",
      };
    }

    /* Unit guard: the agreed/remaining quantity on the line is in the line's
       OWN unit, while the capture quantity is in the material's unit. Applying
       across a unit mismatch would measure the line in the wrong unit. */
    const rawMaterial = item.material as
      | { unit_of_measure?: string }
      | { unit_of_measure?: string }[]
      | null;
    const materialUnit = Array.isArray(rawMaterial)
      ? rawMaterial[0]?.unit_of_measure ?? null
      : rawMaterial?.unit_of_measure ?? null;
    const lineUnit = (item.unit as string | null) ?? materialUnit;
    if (materialUnit && lineUnit && lineUnit !== materialUnit) {
      return {
        success: false,
        error: `The BOQ line's unit ("${lineUnit}") differs from the material's unit ("${materialUnit}"). Set the line's unit to match the material before applying stock to it.`,
      };
    }

    const { data: progress } = await supabase
      .from("boq_item_current_progress")
      .select("measured_quantity")
      .eq("boq_item_id", boqItemId)
      .maybeSingle();

    const measured = progress ? Number(progress.measured_quantity) : 0;
    const remainingOnLine = Number(item.agreed_quantity) - measured;

    if (remainingOnLine <= 0) {
      return {
        success: false,
        error: "This BOQ line is already fully measured.",
      };
    }

    const toApply = Math.min(requested, remainingOnLine);
    const forLater = Math.max(0, requested - toApply);

    const note = capture.reference_number
      ? `From stock receipt ${capture.reference_number}`
      : "From stock receipt";

    const { data: logData, error: logError } = await supabase
      .from("boq_measurement_logs")
      .insert({
        boq_item_id: boqItemId,
        quantity_measured: toApply,
        note,
        logged_by: user.id,
      })
      .select("id")
      .single();

    if (logError) {
      return { success: false, error: logError.message };
    }

    /* Stock-out: applying a stock delivery to the BOQ consumes it from site
       inventory, so post an 'issued' movement to keep Inventory's on-hand
       balance in sync with BOQ usage. The transaction id is recorded on the
       application row so an undo can link its reversal back to this issue. */
    const issueNote = capture.reference_number
      ? `Applied to BOQ — from stock receipt ${capture.reference_number}`
      : "Applied to BOQ — from stock receipt";

    const { data: issueData, error: issueError } = await supabase.rpc(
      "process_inventory_movement",
      {
        p_organization_id: organizationId,
        p_project_id: projectId,
        p_material_id: capture.material_id,
        p_transaction_type: "issued",
        p_quantity: toApply,
        p_unit_cost: null,
        p_supplier_name: null,
        p_issued_to_name: null,
        p_notes: issueNote,
      }
    );

    if (issueError) {
      await supabase
        .from("boq_measurement_logs")
        .delete()
        .eq("id", logData.id);
      return { success: false, error: issueError.message };
    }

    const issuedTxnId =
      (issueData as { transaction_id?: string | null } | null)
        ?.transaction_id ?? null;

    const { error: appInsertError } = await supabase
      .from("boq_capture_applications")
      .insert({
        capture_id: captureId,
        boq_item_id: boqItemId,
        quantity: toApply,
        measurement_log_id: logData.id,
        inventory_transaction_id: issuedTxnId,
        applied_by: user.id,
      });

    if (appInsertError) {
      /* compensate: remove the log (the application row doesn't exist yet)
         and reverse the stock-out linked to the issued transaction */
      await supabase
        .from("boq_measurement_logs")
        .delete()
        .eq("id", logData.id);

      if (!issuedTxnId) {
        return {
          success: false,
          error: `Stock was applied to the BOQ but the application record failed (${appInsertError.message}) and there is no issued transaction id to reverse. Inventory and BOQ are now out of sync — reconcile before continuing.`,
        };
      }

      const { error: reverseError } = await supabase.rpc(
        "process_inventory_movement",
        {
          p_organization_id: organizationId,
          p_project_id: projectId,
          p_material_id: capture.material_id,
          p_transaction_type: "returned",
          p_quantity: toApply,
          p_notes: "Compensated failed BOQ apply",
          p_original_transaction_id: issuedTxnId,
        }
      );
      if (reverseError) {
        return {
          success: false,
          error: `Stock was applied to the BOQ (transaction ${issuedTxnId}) but the application record failed (${appInsertError.message}) AND the automatic reversal also failed (${reverseError.message}). Inventory and BOQ are now out of sync — reconcile before continuing.`,
        };
      }

      return { success: false, error: appInsertError.message };
    }

    const newApplied = appliedAlready + toApply;
    const fullyApplied =
      newApplied >= Number(capture.quantity) - 0.0001;

    await supabase
      .from("boq_material_captures")
      .update({ status: fullyApplied ? "applied" : "pending" })
      .eq("id", captureId);

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);

    return { success: true, applied: toApply, forLater };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to apply stock to BOQ.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Skip / un-skip a stock receipt (e.g. no matching BOQ line yet)     */
/* ------------------------------------------------------------------ */

export async function skipMaterialCapture(
  projectId: string,
  captureId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only the owner can skip stock deliveries.",
      };
    }

    const { error } = await supabase
      .from("boq_material_captures")
      .update({ status: "skipped" })
      .eq("id", captureId)
      .eq("project_id", projectId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to skip stock receipt.";
    return { success: false, error: message };
  }
}

export async function unskipMaterialCapture(
  projectId: string,
  captureId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only the owner can restore stock deliveries.",
      };
    }

    const { error } = await supabase
      .from("boq_material_captures")
      .update({ status: "pending" })
      .eq("id", captureId)
      .eq("project_id", projectId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to restore stock receipt.";
    return { success: false, error: message };
  }
}

/* ------------------------------------------------------------------ */
/*  Undo an application — remove the auto-created measurement log and  */
/*  the application row; the capture reopens for re-application.       */
/* ------------------------------------------------------------------ */

export async function undoCaptureApplication(
  projectId: string,
  applicationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, organizationId, isOwner } =
      await getAuthContext(projectId);

    if (!isOwner) {
      return {
        success: false,
        error: "Only the owner can undo stock applications.",
      };
    }

    const { data: app } = await supabase
      .from("boq_capture_applications")
      .select(
        "id, capture_id, measurement_log_id, quantity, inventory_transaction_id"
      )
      .eq("id", applicationId)
      .single();

    if (!app) {
      return { success: false, error: "Application not found." };
    }

    const { data: capture } = await supabase
      .from("boq_material_captures")
      .select("id, project_id, quantity, material_id")
      .eq("id", app.capture_id)
      .eq("project_id", projectId)
      .maybeSingle();

    if (!capture) {
      return {
        success: false,
        error: "Stock receipt not found for this project.",
      };
    }

    /* Reverse the stock-out posted on apply: the inventory ledger is
       immutable (no DELETE), so bring the consumed quantity back onto site
       inventory with a 'returned' movement — the supported reversal. It is
       linked to the original issued transaction via original_transaction_id,
       so the audit trail reads as a reversal, not a physical material return. */
    const { error: returnError } = await supabase.rpc(
      "process_inventory_movement",
      {
        p_organization_id: organizationId,
        p_project_id: projectId,
        p_material_id: capture.material_id,
        p_transaction_type: "returned",
        p_quantity: Number(app.quantity),
        p_unit_cost: null,
        p_supplier_name: null,
        p_issued_to_name: null,
        p_notes: "Undo of BOQ application",
        p_original_transaction_id: app.inventory_transaction_id ?? null,
      }
    );

    if (returnError) {
      return { success: false, error: returnError.message };
    }

    const { error: logDeleteError } = await supabase
      .from("boq_measurement_logs")
      .delete()
      .eq("id", app.measurement_log_id);

    if (logDeleteError) {
      return { success: false, error: logDeleteError.message };
    }

    const { error: appDeleteError } = await supabase
      .from("boq_capture_applications")
      .delete()
      .eq("id", applicationId);

    if (appDeleteError) {
      return { success: false, error: appDeleteError.message };
    }

    const { data: remaining } = await supabase
      .from("boq_capture_applications")
      .select("quantity")
      .eq("capture_id", capture.id);

    const appliedNow = (remaining ?? []).reduce(
      (sum, r) => sum + Number(r.quantity),
      0
    );

    await supabase
      .from("boq_material_captures")
      .update({
        status:
          appliedNow > 0
            ? Number(capture.quantity) - appliedNow <= 0.0001
              ? "applied"
              : "pending"
            : "pending",
      })
      .eq("id", capture.id);

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);

    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to undo stock application.";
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
  phase_id: string | null;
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

/* ------------------------------------------------------------------ */
/*  §8 handoff — context for the embedded Procurement Request dialog   */
/* ------------------------------------------------------------------ */

export async function getBoqRequestContext(projectId: string): Promise<{
  materials: Material[];
  vendors: Vendor[];
}> {
  const { supabase, organizationId } = await getAuthContext(projectId);

  const [{ data: vendorData }, { data: materialData }] = await Promise.all([
    supabase
      .from("vendors")
      .select(
        "id, organization_id, vendor_code, name, category, contact_person, contact_email, contact_phone, gstin, rating, status, created_at, updated_at"
      )
      .eq("organization_id", organizationId)
      .order("name", { ascending: true }),
    supabase
      .from("materials")
      .select(
        `id, organization_id, item_code, name, category, unit_of_measure, standard_unit_cost, description, is_active, created_at, updated_at, preferred_vendor_id,
         preferred_vendor:vendors(id, name, category)`
      )
      .eq("organization_id", organizationId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  return {
    vendors: (vendorData ?? []) as Vendor[],
    materials: (materialData ?? []) as unknown as Material[],
  };
}
