"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import type {
  SiteInventoryData,
  InventoryMaterial,
  StockItem,
  ReturnRow,
  GrnDeliveryRow,
  TransactionHistoryRow,
  InventorySummary,
  BoqMaterialLineOption,
} from "./types";

type ProjectContext = {
  organizationId: string;
  projectId: string;
};

async function requireProjectContext(
  projectId: string
): Promise<ProjectContext> {
  const supabase = await createClient();

  // 1. Auth check
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // 2. Organization Membership check
  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    redirect("/dashboard");
  }

  // 3. Project Validation
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, organization_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    redirect("/dashboard/owner/projects");
  }

  if (project.organization_id !== membership.organization_id) {
    redirect("/dashboard/owner");
  }

  return {
    organizationId: membership.organization_id,
    projectId,
  };
}

/*
 * Raw row shapes for embedded (to-one) joins. The client is untyped, so
 * supabase-js types FK joins as arrays; the API returns plain objects at
 * runtime. Mirroring the procurement module's `as unknown as Row[]` pattern.
 */
type RawReturnRow = {
  id: string;
  created_at: string | null;
  quantity: number | null;
  issued_to_name: string | null;
  notes: string | null;
  material: { name: string; unit_of_measure: string } | null;
};

type RawGrnRow = {
  id: string;
  received_date: string | null;
  received_by: string | null;
  purchase_order: { po_number: string; project_id: string } | null;
  items: {
    id: string;
    good_quantity: number | null;
    po_item: {
      id: string;
      unit: string | null;
      material: { id: string; name: string } | null;
    } | null;
  }[];
};

type RawHistoryRow = {
  id: string;
  material_id: string;
  created_at: string | null;
  transaction_type: string;
  quantity: number | null;
  unit_cost: number | null;
  total_cost: number | null;
  balance_after: number | null;
  reference_number: string | null;
  notes: string | null;
  material: {
    unit_of_measure: string;
    standard_unit_cost: number | null;
  } | null;
};

type RawBoqLineRow = {
  id: string;
  item_number: number | null;
  description: string | null;
  material_id: string | null;
  unit: string | null;
  agreed_quantity: number | null;
  material: { name: string; unit_of_measure: string } | null;
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  return value.slice(0, 10);
}

function formatNumber(value: number): string {
  return Number(value.toFixed(2)).toLocaleString("en-IN");
}

export async function getSiteInventoryData(
  projectId: string
): Promise<SiteInventoryData> {
  const { organizationId } = await requireProjectContext(projectId);
  const supabase = await createClient();

  // 1. Active materials in the org's catalog
  const { data: materialRows } = await supabase
    .from("materials")
    .select("id, name, category, unit_of_measure, standard_unit_cost")
    .eq("organization_id", organizationId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  const materials: InventoryMaterial[] = (materialRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category,
    unitOfMeasure: row.unit_of_measure,
    standardUnitCost:
      row.standard_unit_cost == null ? null : Number(row.standard_unit_cost),
  }));

  const materialById = new Map(materials.map((m) => [m.id, m]));

  // 2. Current balances per project + material
  const { data: stockRows } = await supabase
    .from("site_inventory")
    .select(`
      material_id,
      quantity_on_hand,
      minimum_stock_level
    `)
    .eq("project_id", projectId);

  // 3. 'received' transactions — source for LAST DELIVERY only. Stock VALUE
  //    is derived from a full-ledger weighted-average replay below (§6b).
  const { data: receivedRows } = await supabase
    .from("inventory_transactions")
    .select(
      "id, material_id, created_at, quantity, unit_cost, total_cost, notes"
    )
    .eq("project_id", projectId)
    .eq("transaction_type", "received")
    .order("created_at", { ascending: false });

  type ReceivedRow = NonNullable<typeof receivedRows>[number];

  const lastDeliveryByMaterial = new Map<string, ReceivedRow>();

  for (const txn of receivedRows ?? []) {
    // newest-first: first occurrence per material is the latest delivery
    if (!lastDeliveryByMaterial.has(txn.material_id)) {
      lastDeliveryByMaterial.set(txn.material_id, txn);
    }
  }

  // Weighted-average RECEIVED unit cost per material — the ledger price used
  // when a material has no master standard_unit_cost, so the Price/Unit shown
  // here always equals the rate the BOQ "Link inventory material" locks to.
  const receivedValueByMaterial = new Map<string, number>();
  const receivedQtyByMaterial = new Map<string, number>();
  for (const txn of receivedRows ?? []) {
    const qty = Number(txn.quantity ?? 0);
    const cost = txn.unit_cost != null ? Number(txn.unit_cost) : 0;
    if (qty <= 0) continue;
    receivedQtyByMaterial.set(
      txn.material_id,
      (receivedQtyByMaterial.get(txn.material_id) ?? 0) + qty
    );
    if (cost > 0) {
      receivedValueByMaterial.set(
        txn.material_id,
        (receivedValueByMaterial.get(txn.material_id) ?? 0) + qty * cost
      );
    }
  }

  const receivedAvgByMaterial = new Map<string, number>();
  for (const [matId, qty] of receivedQtyByMaterial) {
    const value = receivedValueByMaterial.get(matId) ?? 0;
    if (qty > 0 && value > 0) {
      receivedAvgByMaterial.set(matId, value / qty);
    }
  }

  /* Single effective price per material — standard_unit_cost wins, else the
     received weighted average. Both modules (Inventory Price/Unit and BOQ
     linked-material rate) read this same number. */
  const effectivePriceByMaterial = new Map<string, number | null>();
  for (const m of materials) {
    effectivePriceByMaterial.set(
      m.id,
      m.standardUnitCost ?? receivedAvgByMaterial.get(m.id) ?? null
    );
  }

  // 4. Return movements
  const { data: returnRows } = await supabase
    .from("inventory_transactions")
    .select(`
      id, created_at, quantity, issued_to_name, notes,
      material:materials(name, unit_of_measure)
    `)
    .eq("project_id", projectId)
    .eq("transaction_type", "returned")
    .order("created_at", { ascending: false });

  const returns: ReturnRow[] = ((returnRows ?? []) as unknown as RawReturnRow[]).map((row) => ({
    id: row.id,
    date: formatDate(row.created_at),
    materialName: row.material?.name ?? "Unknown",
    quantity: Number(row.quantity),
    unit: row.material?.unit_of_measure ?? "",
    returnedFrom: row.issued_to_name ?? null,
    reason: row.notes ?? null,
  }));

  // 5. GRN receipts driving the "From Procurement" tab (read-only mirror
  //    of grn_items; every row is inherently Source = "Auto").
  const { data: grnRows } = await supabase
    .from("goods_receipt_notes")
    .select(`
      id, received_date, received_by,
      purchase_order:purchase_orders!inner(po_number, project_id),
      items:grn_items(
        id, good_quantity,
        po_item:purchase_order_items(id, unit, material:materials(id, name))
      )
    `)
    .eq("purchase_order.project_id", projectId)
    .order("received_date", { ascending: false });

  // Resolve received_by -> profile full_name
  const receivedByIds = Array.from(
    new Set((grnRows ?? []).map((g) => g.received_by).filter(Boolean))
  ) as string[];

  const profileNames: Record<string, string> = {};
  if (receivedByIds.length > 0) {
    const { data: profileRows } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", receivedByIds);

    for (const profile of profileRows ?? []) {
      profileNames[profile.id] = profile.full_name;
    }
  }

  const grnDeliveries: GrnDeliveryRow[] = (
    (grnRows ?? []) as unknown as RawGrnRow[]
  ).flatMap((grn) =>
    (grn.items ?? []).map((item) => ({
      id: item.id,
      date: formatDate(grn.received_date),
      poNumber: grn.purchase_order?.po_number ?? "—",
      materialName: item.po_item?.material?.name ?? "Unknown",
      quantity: Number(item.good_quantity),
      unit: item.po_item?.unit ?? "",
      receivedBy: grn.received_by ? (profileNames[grn.received_by] ?? null) : null,
    }))
  );

  // 6. Full ledger for the per-material History view (newest first)
  const { data: historyRows } = await supabase
    .from("inventory_transactions")
    .select(`
      id, material_id, created_at, transaction_type, quantity,
      unit_cost, total_cost, balance_after, reference_number, notes,
      material:materials(unit_of_measure, standard_unit_cost)
    `)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  const history: TransactionHistoryRow[] = (
    (historyRows ?? []) as unknown as RawHistoryRow[]
  ).map((row) => ({
    id: row.id,
    materialId: row.material_id,
    date: formatDate(row.created_at),
    type: row.transaction_type,
    quantity: Number(row.quantity),
    unitCost: (() => {
      const eff = effectivePriceByMaterial.get(row.material_id);
      if (eff != null) return eff;
      return row.unit_cost == null ? null : Number(row.unit_cost);
    })(),
    unit: row.material?.unit_of_measure ?? "",
    balanceAfter: Number(row.balance_after),
    referenceNumber: row.reference_number ?? null,
    notes: row.notes ?? null,
  }));

  // 6b. Moving weighted-average valuation — replay the immutable ledger in
  //     chronological order (the rows above are newest-first, so reverse).
  //     Stock VALUE is the running value per material:
  //       received  value += qty × cost
  //       returned  value += qty × cost (no cost → current average, value-neutral)
  //       issued    value -= qty × current average
  //     A 'received' transaction without a unit cost falls back to the
  //     material's standard unit cost.
  const stockQtyByMaterial = new Map<string, number>();
  const stockValueByMaterial = new Map<string, number>();

  for (const row of [...(historyRows ?? [])].reverse() as unknown as RawHistoryRow[]) {
    const qty = Number(row.quantity);
    if (qty <= 0) continue;
    const stdCost = materialById.get(row.material_id)?.standardUnitCost ?? 0;
    const priorValue = stockValueByMaterial.get(row.material_id) ?? 0;
    const priorQty = stockQtyByMaterial.get(row.material_id) ?? 0;

    if (
      row.transaction_type === "received" ||
      row.transaction_type === "returned"
    ) {
      const cost =
        row.unit_cost != null
          ? Number(row.unit_cost)
          : row.transaction_type === "returned" && priorQty > 0
            ? priorValue / priorQty
            : stdCost;
      stockValueByMaterial.set(row.material_id, priorValue + qty * cost);
      stockQtyByMaterial.set(row.material_id, priorQty + qty);
    } else if (row.transaction_type === "issued") {
      const avg = priorQty > 0 ? priorValue / priorQty : 0;
      stockValueByMaterial.set(row.material_id, Math.max(0, priorValue - qty * avg));
      stockQtyByMaterial.set(row.material_id, Math.max(0, priorQty - qty));
    }
  }

  // 7. Compose Stock tab rows
  // NOTE — Stock Value uses the moving weighted-average valuation replayed
  // from the immutable ledger above (§6b). Materials with no ledger entries
  // yet fall back to quantity_on_hand × standard_unit_cost.
  const stockItems: StockItem[] = (stockRows ?? []).map((row) => {
    const material = materialById.get(row.material_id);
    const lastDelivery = lastDeliveryByMaterial.get(row.material_id);
    const quantityOnHand = Number(row.quantity_on_hand);
    const replayedValue = stockValueByMaterial.get(row.material_id);

    return {
      materialId: row.material_id,
      name: material?.name ?? "Unknown",
      category: material?.category ?? "Uncategorised",
      quantityOnHand,
      minimumStockLevel: Number(row.minimum_stock_level),
      unit: material?.unitOfMeasure ?? "",
      value:
        replayedValue ?? quantityOnHand * (material?.standardUnitCost ?? 0),
      lastDelivery: lastDelivery
        ? `${formatNumber(Number(lastDelivery.quantity))} ${
            material?.unitOfMeasure ?? ""
          } · ${formatDate(lastDelivery.created_at)}`
        : null,
    };
  });

  // 8. BOQ material lines (optional issue target) — Material-used BOQ lines
  //     for this project. "Remaining" = agreed − measured, so the Issue dialog
  //     can only offer lines that still have allowance left.
  const { data: boqItemRows } = await supabase
    .from("boq_items")
    .select(
      `id, item_number, description, material_id, unit, agreed_quantity,
       material:materials(name, unit_of_measure)`
    )
    .eq("project_id", projectId)
    .eq("item_type", "material")
    .not("material_id", "is", null);

  const { data: measuredRows } = await supabase
    .from("boq_item_current_progress")
    .select("boq_item_id, measured_quantity");

  const measuredByItem = new Map<string, number>();
  for (const row of (measuredRows ?? []) as {
    boq_item_id: string | null;
    measured_quantity: number | null;
  }[]) {
    if (row.boq_item_id) {
      measuredByItem.set(row.boq_item_id, Number(row.measured_quantity ?? 0));
    }
  }

  const boqMaterialLines: BoqMaterialLineOption[] = (
    (boqItemRows ?? []) as unknown as RawBoqLineRow[]
  )
    .map((row) => {
      const agreed = Number(row.agreed_quantity ?? 0);
      const measured = measuredByItem.get(row.id) ?? 0;
      const remaining = agreed - measured;
      /* "Remaining" is recorded in the BOQ line's OWN unit (agreed_quantity is
         entered on the line), but the issue quantity is in the material's unit.
         Only offer lines whose unit matches the material's — otherwise the
         quantity would be compared against / logged in the wrong unit. */
      const lineUnit = row.unit?.trim() || (row.material?.unit_of_measure ?? "");
      const materialUnit = row.material?.unit_of_measure ?? "";
      if (
        !(remaining > 0) ||
        !row.material_id ||
        (materialUnit && lineUnit !== materialUnit)
      )
        return null;
      return {
        id: row.id,
        itemNumber: row.item_number,
        description: row.description ?? "Unknown",
        materialId: row.material_id,
        unit: lineUnit,
        agreedQuantity: agreed,
        measuredQuantity: measured,
        remainingQuantity: remaining,
      };
    })
    .filter((x): x is BoqMaterialLineOption => x !== null);

  // 9. Summary cards (live counts, recomputed on every load)
  const summary: InventorySummary = {
    materialsTracked: stockItems.length,
    lowStock: stockItems.filter(
      (item) => item.quantityOnHand <= item.minimumStockLevel
    ).length,
    stockValue: stockItems.reduce((sum, item) => sum + item.value, 0),
    procurementDeliveries: grnDeliveries.length,
    returns: returns.length,
  };

  return {
    materials,
    stockItems,
    returns,
    grnDeliveries,
    history,
    summary,
    boqMaterialLines,
  };
}

/*
 * ----------------------------------------------------------------------------
 * Write path — the ONLY legal way to move stock is the SECURITY DEFINER RPC
 * `process_inventory_movement`. There is deliberately no INSERT path here:
 * site_inventory has no INSERT policy and inventory_transactions is an
 * append-only ledger enforced by a real DB trigger.
 * ----------------------------------------------------------------------------
 */

type MovementInput = {
  materialId: string;
  quantity: number;
};

export async function addStockAction(
  projectId: string,
  input: MovementInput & { supplier: string; estimatedValue: number | null }
) {
  const { organizationId } = await requireProjectContext(projectId);
  const supabase = await createClient();

  // When the user types an Estimated Value it is submitted as the transaction's
  // per-unit cost (p_unit_cost). An empty input falls back to the material's
  // standard unit cost.
  const { data: material } = await supabase
    .from("materials")
    .select("standard_unit_cost")
    .eq("id", input.materialId)
    .maybeSingle();

  const { data, error } = await supabase.rpc("process_inventory_movement", {
    p_organization_id: organizationId,
    p_project_id: projectId,
    p_material_id: input.materialId,
    p_transaction_type: "received",
    p_quantity: input.quantity,
    p_unit_cost: input.estimatedValue ?? material?.standard_unit_cost ?? null,
    p_supplier_name: input.supplier.trim() || null,
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
  return data;
}

export async function issueStockAction(
  projectId: string,
  input: MovementInput & { purpose: string; boqItemId?: string | null }
) {
  const { organizationId } = await requireProjectContext(projectId);
  const supabase = await createClient();

  // Optional BOQ linkage: when an issue is applied to a "Material used" line,
  // validate against the line's remaining allowance BEFORE moving stock, so a
  // stock-out can never happen without the BOQ recording it too.
  if (input.boqItemId) {
    const { data: boqItem, error: itemError } = await supabase
      .from("boq_items")
      .select(
        "id, project_id, item_type, material_id, agreed_quantity, unit, description, material:materials(unit_of_measure)"
      )
      .eq("id", input.boqItemId)
      .eq("project_id", projectId)
      .maybeSingle();

    if (itemError || !boqItem) {
      throw new Error("Linked BOQ line was not found in this project.");
    }
    if (boqItem.item_type !== "material") {
      throw new Error("Only 'Material used' BOQ lines can receive an issue.");
    }
    if (boqItem.material_id !== input.materialId) {
      throw new Error(
        "The linked BOQ line uses a different material — pick a matching line."
      );
    }

    /* Unit guard: "remaining" on the line is in the line's OWN unit, while the
       issue quantity is in the material's unit. If they differ this issue would
       be measured/logged in the wrong unit — refuse it. */
    const rawMaterial = boqItem.material as
      | { unit_of_measure?: string }
      | { unit_of_measure?: string }[]
      | null;
    const materialUnit = Array.isArray(rawMaterial)
      ? rawMaterial[0]?.unit_of_measure ?? null
      : rawMaterial?.unit_of_measure ?? null;
    const lineUnit = (boqItem.unit as string | null) ?? materialUnit;
    if (materialUnit && lineUnit && lineUnit !== materialUnit) {
      throw new Error(
        `The BOQ line's unit ("${lineUnit}") differs from the material's unit ("${materialUnit}"). Set the line's unit to match the material before linking issues to it.`
      );
    }

    const { data: progress } = await supabase
      .from("boq_item_current_progress")
      .select("measured_quantity")
      .eq("boq_item_id", input.boqItemId)
      .maybeSingle();
    const measured = Number(progress?.measured_quantity ?? 0);
    const agreed = Number(boqItem.agreed_quantity ?? 0);
    const remaining = agreed - measured;
    if (!(input.quantity <= remaining)) {
      throw new Error(
        `Issuing ${input.quantity} would exceed the remaining ${remaining} allowed on "Material used" line "${boqItem.description}". Reduce the quantity or leave the BOQ link blank.`
      );
    }
  }

  // Purpose maps to p_notes. There is no "issued to" field in the UI
  // (screenshot 3), so p_issued_to_name stays NULL (documented decision §6).
  const { data, error } = await supabase.rpc("process_inventory_movement", {
    p_organization_id: organizationId,
    p_project_id: projectId,
    p_material_id: input.materialId,
    p_transaction_type: "issued",
    p_quantity: input.quantity,
    p_notes: input.purpose.trim() || null,
  });

  if (error) {
    throw new Error(error.message);
  }

  // Reflect the issue on the BOQ: log quantity_measured on the linked line.
  // Inserted AFTER the stock movement; on any failure, reverse the stock-out
  // so inventory and BOQ never disagree.
  if (input.boqItemId) {
    const txnId = (data as { transaction_id?: string }).transaction_id;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const note = input.purpose.trim()
      ? `Inventory issue (${txnId ?? "STK"}) — ${input.purpose.trim()}`
      : `Inventory issue (${txnId ?? "STK"})`;

    const { error: logError } = await supabase
      .from("boq_measurement_logs")
      .insert({
        boq_item_id: input.boqItemId,
        quantity_measured: input.quantity,
        note,
        logged_by: user?.id,
      });

    if (logError) {
      // Compensate: reverse the stock-out before surfacing the failure.
      if (!txnId) {
        throw new Error(
          `Stock was issued but the BOQ update failed (${logError.message}) and no transaction id was returned, so the issue could NOT be auto-reversed. Inventory and BOQ are now out of sync — reconcile before further issues.`
        );
      }
      const { error: reverseError } = await supabase.rpc(
        "process_inventory_movement",
        {
          p_organization_id: organizationId,
          p_project_id: projectId,
          p_material_id: input.materialId,
          p_transaction_type: "returned",
          p_quantity: input.quantity,
          p_original_transaction_id: txnId,
          p_notes: "Auto-reversal — BOQ measurement log failed",
        }
      );
      if (reverseError) {
        throw new Error(
          `Stock was issued (transaction ${txnId}) but the BOQ update failed (${logError.message}) AND the automatic reversal also failed (${reverseError.message}). Inventory and BOQ are now out of sync — reconcile before further issues.`
        );
      }
      throw new Error(
        `Stock issued but BOQ update failed; the issue was reversed. ${logError.message}`
      );
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/boq`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
  return data;
}

export async function returnStockAction(
  projectId: string,
  input: MovementInput & { returnedFrom: string; reason: string }
) {
  const { organizationId } = await requireProjectContext(projectId);
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("process_inventory_movement", {
    p_organization_id: organizationId,
    p_project_id: projectId,
    p_material_id: input.materialId,
    p_transaction_type: "returned",
    p_quantity: input.quantity,
    p_issued_to_name: input.returnedFrom.trim() || null,
    p_notes: input.reason.trim() || null,
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/site-inventory`);
  return data;
}