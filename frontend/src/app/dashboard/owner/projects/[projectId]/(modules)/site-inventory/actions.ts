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
  balance_after: number | null;
  reference_number: string | null;
  notes: string | null;
  material: { unit_of_measure: string } | null;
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

  // 3. 'received' transactions — source for LAST DELIVERY and the latest
  //    known per-transaction unit cost used for STOCK VALUE.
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
  const latestUnitCostByMaterial = new Map<string, number>();

  for (const txn of receivedRows ?? []) {
    // newest-first: first occurrence per material is the latest delivery
    if (!lastDeliveryByMaterial.has(txn.material_id)) {
      lastDeliveryByMaterial.set(txn.material_id, txn);
    }
    // newest txn that actually carries a unit cost wins
    if (!latestUnitCostByMaterial.has(txn.material_id) && txn.unit_cost != null) {
      latestUnitCostByMaterial.set(txn.material_id, Number(txn.unit_cost));
    }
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
      id, material_id, created_at, transaction_type, quantity, balance_after,
      reference_number, notes,
      material:materials(unit_of_measure)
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
    unit: row.material?.unit_of_measure ?? "",
    balanceAfter: Number(row.balance_after),
    referenceNumber: row.reference_number ?? null,
    notes: row.notes ?? null,
  }));

  // 7. Compose Stock tab rows
  // NOTE — documented open question (§6): Stock Value is computed from the
  // LATEST KNOWN per-transaction unit cost (total_cost/quantity at the moment
  // of the most recent 'received' movement), falling back to the material's
  // standard_unit_cost when no transaction exists yet. This matches what the
  // inventory_transactions schema was built to support (real costing) instead
  // of a simple standard-rate valuation, and can be revisited freely later.
  const stockItems: StockItem[] = (stockRows ?? []).map((row) => {
    const material = materialById.get(row.material_id);
    const lastDelivery = lastDeliveryByMaterial.get(row.material_id);
    const quantityOnHand = Number(row.quantity_on_hand);
    const unitCost =
      latestUnitCostByMaterial.get(row.material_id) ??
      material?.standardUnitCost ??
      0;

    return {
      materialId: row.material_id,
      name: material?.name ?? "Unknown",
      category: material?.category ?? "Uncategorised",
      quantityOnHand,
      minimumStockLevel: Number(row.minimum_stock_level),
      unit: material?.unitOfMeasure ?? "",
      value: quantityOnHand * unitCost,
      lastDelivery: lastDelivery
        ? `${formatNumber(Number(lastDelivery.quantity))} ${
            material?.unitOfMeasure ?? ""
          } · ${formatDate(lastDelivery.created_at)}`
        : null,
    };
  });

  // 8. Summary cards (live counts, recomputed on every load)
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
  input: MovementInput & { supplier: string }
) {
  const { organizationId } = await requireProjectContext(projectId);
  const supabase = await createClient();

  // Manual Add Stock has no unit-cost field in the UI (screenshot 2). Per the
  // documented decision (§6) we default p_unit_cost to the material's standard
  // unit cost. Flag: a real receiving flow would want to capture actual cost.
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
    p_unit_cost: material?.standard_unit_cost ?? null,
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
  input: MovementInput & { purpose: string }
) {
  const { organizationId } = await requireProjectContext(projectId);
  const supabase = await createClient();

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