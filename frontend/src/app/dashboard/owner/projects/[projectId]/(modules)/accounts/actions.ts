"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import type {
  AccountsData,
  BoqItemKind,
  BoqSectionCategory,
  ClientPayment,
  ClientPaymentInput,
  ClientPaymentMethod,
  CostSpendEntry,
  CostSpendSource,
  HiddenSavingRow,
  ManualSpendInput,
  PaceCheckStatus,
  ProfitLine,
  ProfitSectionGroup,
  ProjectLevelSpend,
} from "./types";

interface DbBoqItemRow {
  id: string;
  project_id: string;
  item_number: number;
  description: string;
  unit: string;
  agreed_quantity: number | string;
  rate: number | string;
  agreed_amount: number | string;
  section_id: string;
  kind: BoqItemKind;
  material_id: string | null;
  original_cost_amount: number | string | null;
}

interface DbSectionRow {
  id: string;
  project_id: string;
  sequence: number;
  category: BoqSectionCategory;
}

interface DbMaterialRow {
  id: string;
  name: string;
  standard_unit_cost: number | string | null;
}

interface DbLedgerRow {
  boq_item_id: string | null;
  amount: number | string;
  source_type: CostSpendSource;
}

interface DbProgressRow {
  boq_item_id: string;
  measured_quantity: number | string;
}

interface DbPoLineRow {
  material_id: string;
  quantity: number | string;
  unit: string;
  unit_price: number | string;
  purchase_order: Array<{
    id: string;
    created_at: string;
    discount_amount: number | string;
    material_request: Array<{
      boq_item_id: string | null;
    } | null>;
  } | null>;
}

interface DbPoRow {
  id: string;
  created_at: string;
  discount_amount: number | string;
}

interface DbSpendEntryRow {
  id: string;
  boq_item_id: string | null;
  project_id: string;
  amount: number | string;
  note: string | null;
  entry_date: string;
  source_type: CostSpendSource;
  source_id: string | null;
  recorded_by: string | null;
  created_at: string;
  item: Array<{
    id: string;
    item_number: number;
    description: string;
    unit: string;
  }>;
}

interface DbClientPaymentRow {
  id: string;
  project_id: string;
  amount: number | string;
  payment_date: string;
  method: string;
  reference: string | null;
  note: string | null;
  recorded_by: string | null;
  created_at: string;
}

function asNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const n = typeof value === "number" ? value : parseFloat(value);
  return Number.isFinite(n) ? n : 0;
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

/**
 * Fetch all Cost & Profit data for a project.
 *
 * Reads base tables directly (not the cost_control_summary view) so results
 * survive shape changes to the cost-control SQL view while the team reworks
 * the BOQ / cost-control modules.
 *
 * Profit model per BOQ line:
 *   billed   = agreed amount (rate x quantity) - what the client pays
 *   standard = original_cost_amount override, else catalog cost (std unit cost x qty)
 *              for material lines; null when unknown (labour/work lines)
 *   spent    = ledger spend against the line
 *   direct   = billed - standard        (quote/markup profit)
 *   hidden   = standard - spent         (bought below list price)
 *   net      = billed - spent
 */
export async function getAccountsData(projectId: string): Promise<AccountsData> {
  const { supabase, user, isOwner } = await getAuthContext(projectId);

  const [sectionRes, boqRes, materialRes, ledgerRes, progressRes, poLineRes, poRes, spendRes, paymentRes] =
    await Promise.all([
      supabase
        .from("boq_sections")
        .select("id, project_id, sequence, category")
        .eq("project_id", projectId)
        .order("sequence", { ascending: true }),
      supabase
        .from("boq_items")
        .select(
          "id, project_id, item_number, description, unit, agreed_quantity, rate, agreed_amount, section_id, kind, material_id, original_cost_amount"
        )
        .eq("project_id", projectId),
      supabase
        .from("materials")
        .select("id, name, standard_unit_cost"),
      supabase
        .from("cost_spend_entries")
        .select("boq_item_id, amount, source_type")
        .eq("project_id", projectId),
      supabase
        .from("boq_item_current_progress")
        .select("boq_item_id, measured_quantity"),
      supabase
        .from("purchase_order_items")
        .select(
          "material_id, quantity, unit, unit_price, purchase_order:purchase_orders!inner(project_id, id, created_at, discount_amount, material_request:material_requests(boq_item_id))"
        )
        .eq("purchase_order.project_id", projectId),
      supabase
        .from("purchase_orders")
        .select("id, created_at, discount_amount")
        .eq("project_id", projectId)
        .gt("discount_amount", 0),
      supabase
        .from("cost_spend_entries")
        .select(`
          id, boq_item_id, project_id, amount, note, entry_date, source_type, source_id, recorded_by, created_at,
          item:boq_items(id, item_number, description, unit)
        `)
        .eq("project_id", projectId)
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("client_payments")
        .select("id, project_id, amount, payment_date, method, reference, note, recorded_by, created_at")
        .eq("project_id", projectId)
        .order("payment_date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

  if (sectionRes.error) {
    throw new Error(friendlyDbError(sectionRes.error, "Failed to load BOQ sections."));
  }
  if (boqRes.error) {
    throw new Error(friendlyDbError(boqRes.error, "Failed to load BOQ items."));
  }
  if (materialRes.error) {
    throw new Error(friendlyDbError(materialRes.error, "Failed to load materials."));
  }
  if (ledgerRes.error) {
    throw new Error(friendlyDbError(ledgerRes.error, "Failed to load spend ledger."));
  }
  if (progressRes.error) {
    throw new Error(friendlyDbError(progressRes.error, "Failed to load measurement progress."));
  }
  if (poLineRes.error) {
    throw new Error(friendlyDbError(poLineRes.error, "Failed to load purchase order lines."));
  }
  if (poRes.error) {
    throw new Error(friendlyDbError(poRes.error, "Failed to load purchase order discounts."));
  }
  if (spendRes.error) {
    throw new Error(friendlyDbError(spendRes.error, "Failed to load spend entries."));
  }
  if (paymentRes.error) {
    throw new Error(friendlyDbError(paymentRes.error, "Failed to load client payments."));
  }

  const sections = (sectionRes.data ?? []) as DbSectionRow[];
  const boqRows = (boqRes.data ?? []) as DbBoqItemRow[];
  const materialByType = new Map<string, DbMaterialRow>(
    ((materialRes.data ?? []) as DbMaterialRow[]).map((m) => [m.id, m])
  );

  // Spend aggregates from the ledger
  const spentByItem = new Map<string, number>();
  const projectBucketTotals = new Map<CostSpendSource, number>();
  for (const row of (ledgerRes.data ?? []) as DbLedgerRow[]) {
    const amount = asNumber(row.amount);
    if (row.boq_item_id) {
      spentByItem.set(row.boq_item_id, (spentByItem.get(row.boq_item_id) ?? 0) + amount);
    } else {
      projectBucketTotals.set(row.source_type, (projectBucketTotals.get(row.source_type) ?? 0) + amount);
    }
  }

  const progressByItem = new Map<string, number>();
  for (const row of (progressRes.data ?? []) as DbProgressRow[]) {
    progressByItem.set(row.boq_item_id, asNumber(row.measured_quantity));
  }

  const sectionById = new Map<string, DbSectionRow>(sections.map((s) => [s.id, s]));

  // Per BOQ line profitability
  const lines: ProfitLine[] = boqRows.map((row) => {
    const agreedQuantity = asNumber(row.agreed_quantity);
    const billed = asNumber(row.agreed_amount);
    const spent = spentByItem.get(row.id) ?? 0;

    let standard: number | null = null;
    let standardDetail: string | null = null;

    if (row.original_cost_amount !== null && row.original_cost_amount !== undefined) {
      standard = asNumber(row.original_cost_amount);
      standardDetail = "Manual override (per line)";
    } else if (row.kind === "material" && row.material_id) {
      const material = materialByType.get(row.material_id);
      const stdCost = material ? asNumber(material.standard_unit_cost) : 0;
      if (material && stdCost > 0) {
        standard = stdCost * agreedQuantity;
        standardDetail = `Catalog @ ₹${stdCost.toFixed(2)}/${row.unit || "unit"} × ${agreedQuantity}`;
      }
    }

    const measuredQuantity = progressByItem.get(row.id) ?? 0;

    return {
      boq_item_id: row.id,
      item_number: row.item_number,
      description: row.description,
      unit: row.unit,
      kind: row.kind,
      section_id: row.section_id,
      section_category: sectionById.get(row.section_id)?.category ?? null,
      section_sequence: sectionById.get(row.section_id)?.sequence ?? null,
      agreed_quantity: agreedQuantity,
      rate: asNumber(row.rate),
      billed,
      standard,
      standard_detail: standardDetail,
      spent,
      direct: standard !== null ? billed - standard : null,
      hidden: standard !== null ? standard - spent : null,
      net: billed - spent,
      measured_quantity: measuredQuantity,
      work_done_pct:
        agreedQuantity > 0
          ? Math.min(Math.round((measuredQuantity / agreedQuantity) * 1000) / 10, 100)
          : 0,
    };
  });

  lines.sort((a, b) => {
    const secA = a.section_sequence ?? Number.MAX_SAFE_INTEGER;
    const secB = b.section_sequence ?? Number.MAX_SAFE_INTEGER;
    if (secA !== secB) return secA - secB;
    return (a.item_number ?? Number.MAX_SAFE_INTEGER) - (b.item_number ?? Number.MAX_SAFE_INTEGER);
  });

  // Section groups
  const sectionGroups: ProfitSectionGroup[] = sections.map((section) =>
    buildSectionGroup(section, lines)
  );

  const ungrouped = lines.filter(
    (item) => !sectionGroups.some((g) => g.section_id === item.section_id)
  );
  if (ungrouped.length > 0) {
    sectionGroups.push({
      section_id: "ungrouped",
      category: null,
      sequence: Number.MAX_SAFE_INTEGER,
      ...aggregateLines(ungrouped),
    });
  }

  // Hidden savings:
  //   - material PO lines below catalog price (linked → realized at line level;
  //     unlinked → added to hidden as an unallocated procurement bucket)
  //   - negotiated PO-level discounts (genuinely incremental savings)
  const poLines = (poLineRes.data ?? []) as DbPoLineRow[];
  const hiddenSavings: HiddenSavingRow[] = [];
  let linkedSavingsTotal = 0;
  let unallocatedSavingsTotal = 0;

  for (const [index, row] of poLines.entries()) {
    const material = row.material_id ? materialByType.get(row.material_id) : undefined;
    if (!material) continue;
    const stdCost = asNumber(material.standard_unit_cost);
    if (stdCost <= 0) continue;

    const quantity = asNumber(row.quantity);
    const actualUnit = asNumber(row.unit_price);
    const standardValue = stdCost * quantity;
    const actualValue = actualUnit * quantity;
    const saving = standardValue - actualValue;

    const po = row.purchase_order?.[0] ?? null;
    const linkedToBoq = Boolean(po?.material_request?.[0]?.boq_item_id);

    if (linkedToBoq) {
      linkedSavingsTotal += saving;
    } else {
      unallocatedSavingsTotal += saving;
    }

    hiddenSavings.push({
      key: `po-line-${index}-${row.material_id}`,
      kind: "material",
      title: material.name,
      purchase_order_id: po?.id ?? null,
      po_date: po?.created_at ?? null,
      quantity,
      unit: row.unit,
      standard_unit: stdCost,
      actual_unit: actualUnit,
      standard_value: standardValue,
      actual_value: actualValue,
      saving,
      linked_to_boq: linkedToBoq,
    });
  }

  let poDiscountsTotal = 0;
  for (const row of (poRes.data ?? []) as DbPoRow[]) {
    const discount = asNumber(row.discount_amount);
    if (discount <= 0) continue;
    poDiscountsTotal += discount;
    hiddenSavings.push({
      key: `po-discount-${row.id}`,
      kind: "po_discount",
      title: "Negotiated PO discount",
      purchase_order_id: row.id,
      po_date: row.created_at,
      quantity: null,
      unit: null,
      standard_unit: null,
      actual_unit: null,
      standard_value: null,
      actual_value: null,
      saving: discount,
      linked_to_boq: null,
    });
  }

  hiddenSavings.sort((a, b) => b.saving - a.saving);

  // Totals
  const billed = lines.reduce((sum, l) => sum + l.billed, 0);
  const itemLevelSpent = lines.reduce((sum, l) => sum + l.spent, 0);
  const projectLevelTotal = Array.from(projectBucketTotals.values()).reduce((s, v) => s + v, 0);

  const standardLines = lines.filter((l) => l.standard !== null);
  const standard = standardLines.length > 0
    ? standardLines.reduce((sum, l) => sum + (l.standard ?? 0), 0)
    : null;
  const direct = standardLines.length > 0
    ? standardLines.reduce((sum, l) => sum + (l.direct ?? 0), 0)
    : null;
  const itemHidden = standardLines.length > 0
    ? standardLines.reduce((sum, l) => sum + (l.hidden ?? 0), 0)
    : null;

  const net = billed - (itemLevelSpent + projectLevelTotal);
  const hidden = itemHidden !== null
    ? itemHidden + unallocatedSavingsTotal + poDiscountsTotal
    : null;
  const unattributed = direct !== null && hidden !== null
    ? net - direct - hidden
    : null;

  const totals = {
    billed,
    standard,
    spent: itemLevelSpent + projectLevelTotal,
    direct,
    hidden,
    net,
    unattributed,
    margin_pct: billed > 0 ? (net / billed) * 100 : null,
    direct_pct: billed > 0 && direct !== null ? (direct / billed) * 100 : null,
    spent_pct_of_billed: billed > 0 ? ((itemLevelSpent + projectLevelTotal) / billed) * 100 : null,
  };

  // Project-level (unallocated) spend buckets
  const projectLevelSpend: ProjectLevelSpend[] = Array.from(projectBucketTotals.entries())
    .map(([source_type, amount]) => ({ source_type, amount }))
    .sort((a, b) => b.amount - a.amount);

  // Recorder profiles for spend entries + client payments (single call)
  const spendRows = (spendRes.data ?? []) as DbSpendEntryRow[];
  const paymentRows = (paymentRes.data ?? []) as DbClientPaymentRow[];

  const recorderIds = Array.from(
    new Set<string>(
      [
        ...spendRows.map((r) => r.recorded_by),
        ...paymentRows.map((r) => r.recorded_by),
      ].filter((id): id is string => Boolean(id))
    )
  );

  const profileMap = new Map<string, { id: string; full_name?: string | null; email?: string | null }>();
  if (recorderIds.length > 0) {
    const { data: profileRows } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", recorderIds);

    for (const pr of (profileRows ?? []) as Array<{ id: string; full_name?: string | null; email?: string | null }>) {
      profileMap.set(pr.id, pr);
    }
  }

  const spendEntries: CostSpendEntry[] = spendRows.map((row) => ({
    id: row.id,
    boq_item_id: row.boq_item_id,
    project_id: row.project_id,
    amount: asNumber(row.amount),
    note: row.note,
    entry_date: row.entry_date,
    source_type: row.source_type,
    source_id: row.source_id,
    recorded_by: row.recorded_by,
    created_at: row.created_at,
    item: (row.item?.[0] ?? null) as CostSpendEntry["item"],
    recorder: row.recorded_by ? profileMap.get(row.recorded_by) ?? null : null,
  }));

  const clientPayments: ClientPayment[] = paymentRows.map((row) => ({
    id: row.id,
    project_id: row.project_id,
    amount: asNumber(row.amount),
    payment_date: row.payment_date,
    method: row.method as ClientPaymentMethod,
    reference: row.reference,
    note: row.note,
    recorded_by: row.recorded_by,
    created_at: row.created_at,
    recorder: row.recorded_by ? profileMap.get(row.recorded_by) ?? null : null,
  }));

  const received = clientPayments.reduce((sum, p) => sum + p.amount, 0);

  // Pace check
  const overallWorkDonePct =
    lines.length > 0
      ? Math.round((lines.reduce((sum, l) => sum + l.work_done_pct, 0) / lines.length) * 10) / 10
      : 0;

  const budgetSpentPercent = billed > 0
    ? Math.round((totals.spent / billed) * 1000) / 10
    : 0;

  const paceDifference = Math.round((overallWorkDonePct - budgetSpentPercent) * 10) / 10;

  let paceStatus: PaceCheckStatus = "on_track";
  if (billed === 0) {
    paceStatus = "no_budget";
  } else if (Math.abs(paceDifference) <= 2) {
    paceStatus = "on_track";
  } else if (paceDifference > 2) {
    paceStatus = "ahead_of_budget";
  } else {
    paceStatus = "cost_overrun";
  }

  return {
    lines,
    sections: sectionGroups,
    projectLevelSpend,
    hiddenSavings,
    linkedSavingsTotal,
    unallocatedSavingsTotal,
    poDiscountsTotal,
    totals,
    paceCheck: {
      totalBilled: billed,
      budgetSpentPercent,
      overallWorkDonePercent: overallWorkDonePct,
      paceStatus,
      paceDifference,
    },
    collections: {
      billed,
      received,
      outstanding: billed - received,
      collected_pct: billed > 0 ? (received / billed) * 100 : null,
    },
    clientPayments,
    spendEntries,
    currentUserId: user.id,
    isOwner,
  };
}

function buildSectionGroup(
  section: DbSectionRow,
  lines: ProfitLine[]
): ProfitSectionGroup {
  const groupItems = lines.filter((line) => line.section_id === section.id);
  return {
    section_id: section.id,
    category: section.category,
    sequence: section.sequence,
    ...aggregateLines(groupItems),
  };
}

function aggregateLines(items: ProfitLine[]) {
  const known = items.filter((l) => l.standard !== null);
  const standard = known.length > 0 ? known.reduce((sum, l) => sum + (l.standard ?? 0), 0) : null;
  const direct = known.length > 0 ? known.reduce((sum, l) => sum + (l.direct ?? 0), 0) : null;
  const hidden = known.length > 0 ? known.reduce((sum, l) => sum + (l.hidden ?? 0), 0) : null;
  return {
    billed: items.reduce((sum, l) => sum + l.billed, 0),
    standard,
    spent: items.reduce((sum, l) => sum + l.spent, 0),
    direct,
    hidden,
    net: items.reduce((sum, l) => sum + l.net, 0),
    lines: items,
  };
}

/**
 * Record a Manual Spend Entry (Owner Only).
 * Signed amounts are explicitly supported:
 * Positive = new cost spend. Negative = correction / accounting reversal.
 */
export async function recordManualSpend(
  projectId: string,
  input: ManualSpendInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, user, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return { success: false, error: "Only project owners can record manual spend entries." };
    }

    if (!input.boq_item_id) {
      return { success: false, error: "Please select a valid BOQ item." };
    }

    const amount = Number(input.amount);
    if (isNaN(amount) || amount === 0) {
      return { success: false, error: "Please enter a valid non-zero spend amount." };
    }

    const { data: boqItem, error: boqError } = await supabase
      .from("boq_items")
      .select("id, project_id")
      .eq("id", input.boq_item_id)
      .eq("project_id", projectId)
      .maybeSingle();

    if (boqError || !boqItem) {
      return { success: false, error: "The selected BOQ item does not belong to this project." };
    }

    const entryDate = input.entry_date && input.entry_date.trim()
      ? input.entry_date
      : new Date().toISOString().split("T")[0];

    const { error: insertError } = await supabase
      .from("cost_spend_entries")
      .insert({
        project_id: projectId,
        boq_item_id: input.boq_item_id,
        amount: amount,
        note: input.note?.trim() || null,
        entry_date: entryDate,
        source_type: "manual",
        source_id: null,
        recorded_by: user.id,
      });

    if (insertError) {
      return { success: false, error: friendlyDbError(insertError, "Failed to record spend entry.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/accounts`);
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unexpected error while recording spend.";
    return { success: false, error: msg };
  }
}

/**
 * Record a client payment received for the project (Owner Only).
 */
export async function recordClientPayment(
  projectId: string,
  input: ClientPaymentInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, user, isOwner } = await getAuthContext(projectId);

    if (!isOwner) {
      return { success: false, error: "Only project owners can record client payments." };
    }

    const amount = Number(input.amount);
    if (isNaN(amount) || amount <= 0) {
      return { success: false, error: "Please enter a valid payment amount." };
    }

    if (
      !input.method ||
      !["bank_transfer", "cheque", "cash", "upi", "other"].includes(input.method)
    ) {
      return { success: false, error: "Please select a valid payment method." };
    }

    const paymentDate = input.payment_date && input.payment_date.trim()
      ? input.payment_date
      : new Date().toISOString().split("T")[0];

    const { error: insertError } = await supabase
      .from("client_payments")
      .insert({
        project_id: projectId,
        amount: amount,
        payment_date: paymentDate,
        method: input.method,
        reference: input.reference?.trim() || null,
        note: input.note?.trim() || null,
        recorded_by: user.id,
      });

    if (insertError) {
      return { success: false, error: friendlyDbError(insertError, "Failed to record client payment.") };
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/accounts`);
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unexpected error while recording client payment.";
    return { success: false, error: msg };
  }
}