"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import type {
  CostControlDashboardData,
  BoqItemCostSummary,
  CostSpendEntry,
  BoqItemReference,
  PaceCheckSummary,
  PaceCheckStatus,
  ManualSpendInput,
  BoqCategory,
  CostSpendSource,
} from "./types";

interface DbCostSummaryRow {
  boq_item_id: string;
  project_id: string;
  budget: number | string;
  actual: number | string;
  variance: number | string;
  spent_percent: number | string;
}

interface DbBoqItemRow {
  id: string;
  project_id: string;
  item_number: number;
  description: string;
  unit: string;
  category: BoqCategory;
  agreed_quantity: number | string;
  rate: number | string;
  agreed_amount: number | string;
}

interface DbSpendEntryRow {
  id: string;
  boq_item_id: string;
  amount: number | string;
  note: string | null;
  entry_date: string;
  source_type: CostSpendSource;
  source_id: string | null;
  recorded_by: string | null;
  created_at: string;
  boq_item?: {
    id: string;
    project_id: string;
    item_number: number;
    description: string;
    category: BoqCategory;
  } | Array<{
    id: string;
    project_id: string;
    item_number: number;
    description: string;
    category: BoqCategory;
  }> | null;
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
 * Fetch all Cost Control data:
 * - boq_item_cost_summary
 * - boq_items (budget lines)
 * - boq_item_current_progress (for Pace Check calculation)
 * - cost_spend_entries (spend ledger)
 */
export async function getCostControlData(projectId: string): Promise<CostControlDashboardData> {
  const { supabase, user, isOwner } = await getAuthContext(projectId);

  // 1. Fetch BOQ Items (Budget Lines)
  const { data: itemsData, error: itemsError } = await supabase
    .from("boq_items")
    .select("id, project_id, item_number, description, unit, category, agreed_quantity, rate, agreed_amount")
    .eq("project_id", projectId)
    .order("item_number", { ascending: true });

  if (itemsError) {
    throw new Error(friendlyDbError(itemsError, "Failed to load BOQ items."));
  }

  const boqItems: BoqItemReference[] = ((itemsData as DbBoqItemRow[]) ?? []).map((row) => ({
    id: row.id,
    item_number: row.item_number,
    description: row.description,
    unit: row.unit,
    category: row.category,
    agreed_quantity: Number(row.agreed_quantity),
    rate: Number(row.rate),
    agreed_amount: Number(row.agreed_amount),
  }));

  const boqItemsMap = new Map<string, BoqItemReference>();
  for (const item of boqItems) {
    boqItemsMap.set(item.id, item);
  }

  // 2. Fetch latest physical progress from derived view boq_item_current_progress
  const { data: progressData, error: progressError } = await supabase
    .from("boq_item_current_progress")
    .select("boq_item_id, measured_quantity_to_date, logged_at");

  if (progressError) {
    throw new Error(friendlyDbError(progressError, "Failed to load BOQ progress."));
  }

  const progressMap = new Map<string, { measured_quantity_to_date: number; logged_at: string }>();
  for (const p of (progressData as Array<{ boq_item_id: string; measured_quantity_to_date: number | string; logged_at: string }>) ?? []) {
    progressMap.set(p.boq_item_id, {
      measured_quantity_to_date: Number(p.measured_quantity_to_date),
      logged_at: p.logged_at,
    });
  }

  // 3. Fetch BOQ Cost Summary from derived view boq_item_cost_summary
  const { data: summaryData, error: summaryError } = await supabase
    .from("boq_item_cost_summary")
    .select("boq_item_id, project_id, budget, actual, variance, spent_percent")
    .eq("project_id", projectId);

  if (summaryError) {
    throw new Error(friendlyDbError(summaryError, "Failed to load BOQ cost summary."));
  }

  const costSummaries: BoqItemCostSummary[] = ((summaryData as DbCostSummaryRow[]) ?? []).map((row) => {
    const itemRef = boqItemsMap.get(row.boq_item_id) ?? null;
    const prog = progressMap.get(row.boq_item_id);
    const measured = prog ? prog.measured_quantity_to_date : 0;
    const agreedQty = itemRef ? itemRef.agreed_quantity : 0;
    const workDonePercent = agreedQty > 0 ? Math.round((measured / agreedQty) * 1000) / 10 : 0;

    return {
      boq_item_id: row.boq_item_id,
      project_id: row.project_id,
      budget: Number(row.budget),
      actual: Number(row.actual),
      variance: Number(row.variance),
      spent_percent: Number(row.spent_percent),
      boq_item: itemRef,
      measured_quantity_to_date: measured,
      work_done_percent: workDonePercent,
    };
  });

  // Sort cost summaries by item_number matching boqItems
  costSummaries.sort((a, b) => {
    const numA = a.boq_item?.item_number ?? 0;
    const numB = b.boq_item?.item_number ?? 0;
    return numA - numB;
  });

  // 4. Fetch Cost Spend Entries (Financial Spend Ledger)
  const { data: spendData, error: spendError } = await supabase
    .from("cost_spend_entries")
    .select(`
      id, boq_item_id, amount, note, entry_date, source_type, source_id, recorded_by, created_at,
      boq_item:boq_items!cse_boq_item_id_fkey(id, project_id, item_number, description, category)
    `)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (spendError) {
    throw new Error(friendlyDbError(spendError, "Failed to load spend entries."));
  }

  // Filter spend entries to this project in application layer to be safe
  const rawSpendRows = ((spendData as unknown as DbSpendEntryRow[]) ?? []);
  const projectSpendRows = rawSpendRows.filter((row) => {
    const bi = Array.isArray(row.boq_item) ? row.boq_item[0] : row.boq_item;
    return bi && bi.project_id === projectId;
  });

  // Fetch profiles for recorded_by users
  const recorderIds = Array.from(
    new Set(projectSpendRows.map((r) => r.recorded_by).filter((id): id is string => Boolean(id)))
  );

  const profileMap = new Map<string, { id: string; full_name?: string | null; email?: string | null }>();
  if (recorderIds.length > 0) {
    const { data: profileRows } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", recorderIds);

    for (const pr of (profileRows as Array<{ id: string; full_name?: string | null; email?: string | null }>) ?? []) {
      profileMap.set(pr.id, { id: pr.id, full_name: pr.full_name, email: pr.email });
    }
  }

  const spendEntries: CostSpendEntry[] = projectSpendRows.map((row) => {
    const bi = Array.isArray(row.boq_item) ? row.boq_item[0] : row.boq_item;
    return {
      id: row.id,
      boq_item_id: row.boq_item_id,
      amount: Number(row.amount),
      note: row.note,
      entry_date: row.entry_date,
      source_type: row.source_type,
      source_id: row.source_id,
      recorded_by: row.recorded_by,
      created_at: row.created_at,
      boq_item: bi
        ? {
            id: bi.id,
            item_number: bi.item_number,
            description: bi.description,
            category: bi.category,
          }
        : null,
      recorder: row.recorded_by ? profileMap.get(row.recorded_by) ?? null : null,
    };
  });

  // 5. Calculate Pace Check Summary per Master Schema (lines 1559–1564)
  // Total Budget = sum of boq_items agreed_amount
  const totalBudget = boqItems.reduce((sum, item) => sum + item.agreed_amount, 0);
  // Total Actual = sum of spend ledger amounts for this project
  const totalActual = spendEntries.reduce((sum, entry) => sum + entry.amount, 0);
  const totalVariance = totalBudget - totalActual;
  const budgetSpentPercent = totalBudget > 0 ? Math.round((totalActual / totalBudget) * 1000) / 10 : 0;

  // Work Done % = average of per-item measured progress percentages
  let overallWorkDonePercent = 0;
  if (boqItems.length > 0) {
    const totalItemProgress = boqItems.reduce((acc, item) => {
      const prog = progressMap.get(item.id);
      const measured = prog ? prog.measured_quantity_to_date : 0;
      const pct = item.agreed_quantity > 0 ? (measured / item.agreed_quantity) * 100 : 0;
      return acc + Math.min(pct, 100); // capped at 100% per item for average completion
    }, 0);
    overallWorkDonePercent = Math.round((totalItemProgress / boqItems.length) * 10) / 10;
  }

  const paceDifference = Math.round((overallWorkDonePercent - budgetSpentPercent) * 10) / 10;

  let paceStatus: PaceCheckStatus = "on_track";
  if (totalBudget === 0) {
    paceStatus = "no_budget";
  } else if (Math.abs(paceDifference) <= 2) {
    paceStatus = "on_track";
  } else if (paceDifference > 2) {
    paceStatus = "ahead_of_budget";
  } else {
    paceStatus = "cost_overrun";
  }

  const paceCheck: PaceCheckSummary = {
    totalBudget,
    totalActual,
    totalVariance,
    budgetSpentPercent,
    overallWorkDonePercent,
    paceStatus,
    paceDifference,
  };

  return {
    costSummaries,
    spendEntries,
    boqItems,
    paceCheck,
    currentUserId: user.id,
    isOwner,
  };
}

/**
 * Record a Manual Spend Entry (Owner Only).
 * Signed amounts are explicitly supported by the approved schema:
 * Positive numbers = new cost spend.
 * Negative numbers = correction / accounting reversal.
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

    // Validate that the chosen BOQ item belongs to this project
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

    revalidatePath(`/dashboard/owner/projects/${projectId}/cost-control`);
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unexpected error while recording spend.";
    return { success: false, error: msg };
  }
}
