"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { getAccountsData } from "../projects/[projectId]/(modules)/accounts/actions";
import type {
  CompanyAccountsData,
  CompanyTransactionInput,
  ManualTransactionRow,
  PayrollRunRow,
  ProjectProfitRow,
} from "./types";

interface AuthContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  organizationId: string;
  isOwner: boolean;
}

async function getAuthContext(): Promise<AuthContext> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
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

  return {
    supabase,
    userId: user.id,
    organizationId: membership.organization_id,
    isOwner: membership.role === "owner",
  };
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthRange(month: string): { start: string; end: string } {
  const [yearStr, monthStr] = month.split("-");
  const year = parseInt(yearStr, 10);
  const monthNum = parseInt(monthStr, 10);
  const lastDay = new Date(year, monthNum, 0).getDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

/**
 * Load the Company Accounts spreadsheet for a given month.
 *
 * Manual transactions and paid payroll runs are read from storage; project
 * income is a live read of each project's current profit (net = billed - spent,
 * with Direct/Hidden split) so there is a single source of truth per number.
 */
export async function getCompanyAccountsData(month?: string): Promise<CompanyAccountsData> {
  const { supabase, organizationId, isOwner } = await getAuthContext();

  const targetMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : currentMonth();
  const { start, end } = monthRange(targetMonth);

  const [
    manualRes,
    payrollRes,
    projectRes,
  ] = await Promise.all([
    supabase
      .from("company_transactions")
      .select("id, type, amount, entry_date, description, recorded_by, created_at, updated_at")
      .eq("organization_id", organizationId)
      .eq("source", "manual")
      .gte("entry_date", start)
      .lte("entry_date", end)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("hrm_payrolls")
      .select("id, payroll_month, total_amount, total_employees")
      .eq("organization_id", organizationId)
      .eq("payroll_month", targetMonth)
      .eq("status", "paid")
      .order("created_at", { ascending: true }),
    supabase
      .from("projects")
      .select("id, name")
      .eq("organization_id", organizationId)
      .order("name", { ascending: true }),
  ]);

  const manualRows = (manualRes.data ?? []) as ManualTransactionRow[];
  const payrollRows = (payrollRes.data ?? []) as PayrollRunRow[];

  const projectRows: ProjectProfitRow[] = [];
  for (const project of projectRes.data ?? []) {
    try {
      const data = await getAccountsData(project.id);
      const totals = data.totals;
      projectRows.push({
        project_id: project.id,
        project_name: project.name,
        net: totals.net,
        direct: totals.direct,
        hidden: totals.hidden,
      });
    } catch (err) {
      console.error("Failed to load profit for project:", project.id, err);
    }
  }

  return {
    month: targetMonth,
    manualRows,
    projectRows,
    payrollRows,
    isOwner,
  };
}

/**
 * Create a manual company income/expense entry (Owner Only).
 */
export async function createCompanyTransaction(
  input: CompanyTransactionInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, userId, organizationId, isOwner } = await getAuthContext();

    if (!isOwner) {
      return { success: false, error: "Only the organization owner can edit company accounts." };
    }

    if (input.type !== "income" && input.type !== "expense") {
      return { success: false, error: "Please pick a valid entry type." };
    }

    const amount = Number(input.amount);
    if (isNaN(amount) || amount <= 0) {
      return { success: false, error: "Please enter a valid positive amount." };
    }

    const description = input.description?.trim();
    if (!description) {
      return { success: false, error: "Please enter a description for this entry." };
    }

    const entryDate = input.entry_date?.trim();
    if (!entryDate || !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      return { success: false, error: "Please enter a valid date." };
    }

    const { error: insertError } = await supabase
      .from("company_transactions")
      .insert({
        organization_id: organizationId,
        type: input.type,
        amount: amount,
        entry_date: entryDate,
        description: description,
        source: "manual",
        recorded_by: userId,
      });

    if (insertError) {
      return { success: false, error: friendlyDbError(insertError, "Failed to add the entry.") };
    }

    revalidatePath("/dashboard/owner/company-accounts");
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unexpected error while adding the entry.";
    return { success: false, error: msg };
  }
}

export async function updateCompanyTransaction(
  id: string,
  input: CompanyTransactionInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, organizationId, isOwner } = await getAuthContext();

    if (!isOwner) {
      return { success: false, error: "Only the organization owner can edit company accounts." };
    }

    if (input.type !== "income" && input.type !== "expense") {
      return { success: false, error: "Please pick a valid entry type." };
    }

    const amount = Number(input.amount);
    if (isNaN(amount) || amount <= 0) {
      return { success: false, error: "Please enter a valid positive amount." };
    }

    const description = input.description?.trim();
    if (!description) {
      return { success: false, error: "Please enter a description for this entry." };
    }

    const entryDate = input.entry_date?.trim();
    if (!entryDate || !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      return { success: false, error: "Please enter a valid date." };
    }

    const { error: updateError } = await supabase
      .from("company_transactions")
      .update({
        type: input.type,
        amount: amount,
        entry_date: entryDate,
        description: description,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("organization_id", organizationId);

    if (updateError) {
      return { success: false, error: friendlyDbError(updateError, "Failed to update the entry.") };
    }

    revalidatePath("/dashboard/owner/company-accounts");
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unexpected error while updating the entry.";
    return { success: false, error: msg };
  }
}

export async function deleteCompanyTransaction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, organizationId, isOwner } = await getAuthContext();

    if (!isOwner) {
      return { success: false, error: "Only the organization owner can edit company accounts." };
    }

    const { error: deleteError } = await supabase
      .from("company_transactions")
      .delete()
      .eq("id", id)
      .eq("organization_id", organizationId);

    if (deleteError) {
      return { success: false, error: friendlyDbError(deleteError, "Failed to delete the entry.") };
    }

    revalidatePath("/dashboard/owner/company-accounts");
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Unexpected error while deleting the entry.";
    return { success: false, error: msg };
  }
}