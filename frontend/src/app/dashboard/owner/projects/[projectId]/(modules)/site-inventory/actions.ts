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
  BoqWorkLineOption,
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

  // 8. BOQ "work done" lines (optional issue target) — a work line is eligible
  //     only when material progress tracking is switched on for it
  //     (boq_item_progress_config.material_enabled = true) AND its BOM
  //     (boq_item_materials) still has material that can be logged against it,
  //     i.e. at least one component with required − issued > 0. The dialog picks
  //     the work line first, then one of its materials.
  //     "issued" is the stock ledger: inventory_transactions rows with
  //     transaction_type = 'issued' and boq_item_id = the work line. This is the
  //     same source the BOQ progress-tracker panel reads, so both agree.
  const { data: workItemRows, error: workItemErr } = await supabase
    .from("boq_items")
    .select("id")
    .eq("project_id", projectId)
    .eq("kind", "work");

  if (workItemErr) {
    console.error("Error loading BOQ work lines:", workItemErr);
  }

  const workItemIds = ((workItemRows ?? []) as Array<{ id: string }>).map(
    (r) => r.id
  );
  const componentsByItem = new Map<
    string,
    Array<{ materialId: string; required: number }>
  >();

  if (workItemIds.length > 0) {
    const { data: componentRows, error: componentErr } = await supabase
      .from("boq_item_materials")
      .select("boq_item_id, material_id, required_quantity")
      .in("boq_item_id", workItemIds);

    if (componentErr) {
      console.error("Error loading BOQ work line materials:", componentErr);
    }

    for (const row of (componentRows ?? []) as Array<{
      boq_item_id: string;
      material_id: string;
      required_quantity: number | string;
    }>) {
      const list = componentsByItem.get(row.boq_item_id) ?? [];
      list.push({
        materialId: row.material_id,
        required: Number(row.required_quantity ?? 0),
      });
      componentsByItem.set(row.boq_item_id, list);
    }
  }

  /* Keep only the work lines that track material progress — a line with the
     tracker off is not a valid issue target, even if it has a BOM. */
  if (workItemIds.length > 0) {
    const { data: cfgRows, error: cfgErr } = await supabase
      .from("boq_item_progress_config")
      .select("boq_item_id")
      .in("boq_item_id", workItemIds)
      .eq("material_enabled", true);

    if (cfgErr) {
      console.error("Error loading BOQ progress-tracker config:", cfgErr);
    } else {
      const tracked = new Set(
        ((cfgRows ?? []) as Array<{ boq_item_id: string }>).map(
          (r) => r.boq_item_id
        )
      );
      for (const id of [...componentsByItem.keys()]) {
        if (!tracked.has(id)) componentsByItem.delete(id);
      }
    }
  }

  let boqWorkLines: BoqWorkLineOption[] = [];

  if (componentsByItem.size > 0) {
    /* Issued totals per work line + material, straight from the ledger. */
    const issuedByPair = new Map<string, number>();
    const { data: issuedRows, error: issuedErr } = await supabase
      .from("inventory_transactions")
      .select("boq_item_id, material_id, quantity")
      .eq("project_id", projectId)
      .eq("transaction_type", "issued")
      .not("boq_item_id", "is", null);

    if (issuedErr) {
      console.error("Error loading issued material totals:", issuedErr);
    } else {
      for (const row of (issuedRows ?? []) as Array<{
        boq_item_id: string | null;
        material_id: string | null;
        quantity: number | string | null;
      }>) {
        if (!row.boq_item_id || !row.material_id) continue;
        const key = `${row.boq_item_id}:${row.material_id}`;
        issuedByPair.set(key, (issuedByPair.get(key) ?? 0) + Number(row.quantity ?? 0));
      }
    }

    /* Names and units for the component materials. */
    const materialIds = [
      ...new Set(
        [...componentsByItem.values()].flatMap((list) =>
          list.map((c) => c.materialId)
        )
      ),
    ];

    const unitByMaterial = new Map<string, { name: string; unit: string }>();
    if (materialIds.length > 0) {
      const { data: materialRows, error: materialErr } = await supabase
        .from("materials")
        .select("id, name, unit_of_measure")
        .in("id", materialIds);

      if (materialErr) {
        console.error("Error loading component materials:", materialErr);
      }
      for (const m of (materialRows ?? []) as Array<{
        id: string;
        name: string;
        unit_of_measure: string | null;
      }>) {
        unitByMaterial.set(m.id, {
          name: m.name,
          unit: m.unit_of_measure ?? "",
        });
      }
    }

    const stockByMaterial = new Map<string, number>();
    for (const item of stockItems) {
      stockByMaterial.set(item.materialId, item.quantityOnHand);
    }

    const { data: workRows, error: workErr } = await supabase
      .from("boq_items")
      .select("id, item_number, name, description")
      .in("id", [...componentsByItem.keys()]);

    if (workErr) {
      console.error("Error loading BOQ work done lines:", workErr);
    }

    boqWorkLines = ((workRows ?? []) as unknown as Array<{
      id: string;
      item_number: number | null;
      name: string | null;
      description: string | null;
    }>)
      .map((row) => {
        const components = (componentsByItem.get(row.id) ?? []).map((c) => {
          const meta = unitByMaterial.get(c.materialId);
          const issued = issuedByPair.get(`${row.id}:${c.materialId}`) ?? 0;
          const remaining = c.required - issued;
          return {
            materialId: c.materialId,
            materialName: meta?.name ?? "Unknown material",
            unit: meta?.unit ?? "",
            requiredQuantity: c.required,
            issuedQuantity: issued,
            remainingQuantity: remaining,
            stockOnHand: stockByMaterial.get(c.materialId) ?? 0,
          };
        });

        /* Only lines with something left to log are offered. */
        if (!components.some((c) => c.remainingQuantity > 0)) return null;

        return {
          id: row.id,
          itemNumber: row.item_number,
          description: row.name ?? row.description ?? "Unnamed work line",
          materials: components.sort(
            (a, b) => b.remainingQuantity - a.remainingQuantity
          ),
        };
      })
      .filter((x): x is BoqWorkLineOption => x !== null)
      .sort((a, b) => (a.itemNumber ?? 0) - (b.itemNumber ?? 0));
  }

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
    boqWorkLines,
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

  // Optional BOQ linkage: an issue applied to a work line must name one of that
  // line's BOM materials and stay within its remaining planned quantity. This cap
  // is deliberate and applies ONLY to the Inventory Issue Stock flow — the BOQ
  // Material progress tracker deliberately allows logging real over-consumption
  // (it calls logMaterialUsage, not this action), so the shared DB RPC cannot
  // enforce an over-issue cap. The RPC still writes the ledger row and refreshes
  // the work line's milestone in the same transaction. We pre-validate membership
  // and remaining here so the user gets a clear message first.
  if (input.boqItemId) {
    const { data: boqItem, error: itemError } = await supabase
      .from("boq_items")
      .select("id, kind, name, description")
      .eq("id", input.boqItemId)
      .eq("project_id", projectId)
      .maybeSingle();

    if (itemError || !boqItem || boqItem.kind !== "work") {
      throw new Error("The selected work line was not found in this project.");
    }

    const { data: component } = await supabase
      .from("boq_item_materials")
      .select("required_quantity")
      .eq("boq_item_id", input.boqItemId)
      .eq("material_id", input.materialId)
      .maybeSingle();

    if (!component) {
      throw new Error(
        "That material is not on this work line's required materials list — pick one of its materials."
      );
    }

    const { data: issuedRows } = await supabase
      .from("inventory_transactions")
      .select("quantity")
      .eq("project_id", projectId)
      .eq("transaction_type", "issued")
      .eq("boq_item_id", input.boqItemId)
      .eq("material_id", input.materialId);

    const issued = ((issuedRows ?? []) as Array<{ quantity: number | string }>)
      .reduce((sum, r) => sum + Number(r.quantity ?? 0), 0);
    const required = Number(component.required_quantity ?? 0);
    const remaining = required - issued;

    if (remaining <= 0) {
      throw new Error(
        `All ${required} planned for this material on "${boqItem.name ?? boqItem.description ?? "this work line"}" has already been issued.`
      );
    }
    if (input.quantity > remaining) {
      throw new Error(
        `Issuing ${input.quantity} exceeds the ${remaining} remaining for this material on "${boqItem.name ?? boqItem.description ?? "this work line"}".`
      );
    }
  }

  // Purpose maps to p_notes. There is no "issued to" field in the UI, so
  // p_issued_to_name stays NULL. p_boq_item_id is the work line, whose BOM
  // component this material is.
  const { data, error } = await supabase.rpc("process_inventory_movement", {
    p_organization_id: organizationId,
    p_project_id: projectId,
    p_material_id: input.materialId,
    p_transaction_type: "issued",
    p_quantity: input.quantity,
    p_notes: input.purpose.trim() || null,
    p_boq_item_id: input.boqItemId ?? null,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (input.boqItemId) {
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