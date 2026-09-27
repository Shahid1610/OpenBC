"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"

// =========================================================
// OWNER CONTEXT VERIFICATION
// =========================================================

async function getOwnerContext(projectId: string) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: "You must be logged in." }
  }

  const { data: membership } =
    await supabase
      .from("organization_members")
      .select("organization_id, role, status")
      .eq("user_id", user.id)
      .eq("role", "owner")
      .eq("status", "active")
      .maybeSingle()

  if (!membership) {
    return {
      error:
        "Only active organization owners can perform this action.",
    }
  }

  const { data: project } =
    await supabase
      .from("projects")
      .select("id, organization_id")
      .eq("id", projectId)
      .maybeSingle()

  if (
    !project ||
    project.organization_id !==
      membership.organization_id
  ) {
    return {
      error:
        "You do not have access to this project.",
    }
  }

  return { supabase, user }
}

// =========================================================
// ADD PETTY CASH EXPENSE
// =========================================================

export async function addPettyCashExpense(
  projectId: string,
  formData: FormData
) {
  try {
    const result =
      await getOwnerContext(projectId)

    if ("error" in result) {
      return {
        success: false,
        error: result.error,
      }
    }

    const supabase = result.supabase
    const user = result.user

    const expenseDate =
      String(
        formData.get("expense_date") || ""
      ).trim()

    const category =
      String(
        formData.get("category") || ""
      ).trim()

    const description =
      String(
        formData.get("description") || ""
      ).trim()

    const rawAmount =
      String(
        formData.get("amount") || ""
      ).trim()

    const amount =
      Number(rawAmount)

    if (!projectId) {
      return {
        success: false,
        error: "Invalid project.",
      }
    }

    if (!category) {
      return {
        success: false,
        error:
          "Please select an expense category.",
      }
    }

    if (!description) {
      return {
        success: false,
        error:
          "Please enter an expense description.",
      }
    }

    if (
      !rawAmount ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return {
        success: false,
        error:
          "Please enter a valid amount.",
      }
    }

    const finalExpenseDate =
      expenseDate ||
      new Date()
        .toISOString()
        .slice(0, 10)

    // =====================================================
    // DUPLICATE CHECK
    // =====================================================

    const duplicateCutoff =
      new Date(
        Date.now() - 10_000
      ).toISOString()

    const {
      data: duplicateExpense,
      error: duplicateCheckError,
    } = await supabase
      .from("petty_cash_expenses")
      .select("id")
      .eq(
        "project_id",
        projectId
      )
      .eq(
        "expense_date",
        finalExpenseDate
      )
      .eq(
        "category",
        category
      )
      .eq(
        "description",
        description
      )
      .eq(
        "amount",
        amount
      )
      .eq(
        "recorded_by",
        user.id
      )
      .gte(
        "created_at",
        duplicateCutoff
      )
      .limit(1)

    if (duplicateCheckError) {
      console.error(
        "Petty cash duplicate check failed:",
        duplicateCheckError
      )

      return {
        success: false,
        error:
          "Unable to verify the expense. Please try again.",
      }
    }

    if (
      duplicateExpense &&
      duplicateExpense.length > 0
    ) {
      return {
        success: false,
        error:
          "This expense appears to have already been added.",
      }
    }

    // =====================================================
    // INSERT
    // =====================================================

    const {
      error: insertError,
    } = await supabase
      .from(
        "petty_cash_expenses"
      )
      .insert({
        project_id:
          projectId,

        expense_date:
          finalExpenseDate,

        category,

        description,

        amount,

        recorded_by:
          user.id,
      })

    if (insertError) {
      console.error(
        "Failed to add petty cash expense:",
        insertError
      )

      return {
        success: false,
        error:
          "Unable to add the expense. Please try again.",
      }
    }

    revalidatePath(
      `/dashboard/owner/projects/${projectId}/petty-cash`
    )

    return {
      success: true,
      error: null,
    }
  } catch (error) {
    console.error(
      "Unexpected petty cash add error:",
      error
    )

    return {
      success: false,
      error:
        "Something went wrong while adding the expense. Please try again.",
    }
  }
}

// =========================================================
// UPDATE PETTY CASH EXPENSE
// =========================================================

export async function updatePettyCashExpense(
  projectId: string,
  expenseId: string,
  formData: FormData
) {
  try {
    const result =
      await getOwnerContext(projectId)

    if ("error" in result) {
      return {
        success: false,
        error: result.error,
      }
    }

    const supabase = result.supabase

    if (
      !projectId ||
      !expenseId
    ) {
      return {
        success: false,
        error:
          "Invalid expense.",
      }
    }

    const expenseDate =
      String(
        formData.get("expense_date") || ""
      ).trim()

    const category =
      String(
        formData.get("category") || ""
      ).trim()

    const description =
      String(
        formData.get("description") || ""
      ).trim()

    const rawAmount =
      String(
        formData.get("amount") || ""
      ).trim()

    const amount =
      Number(rawAmount)

    if (!expenseDate) {
      return {
        success: false,
        error:
          "Please select an expense date.",
      }
    }

    if (!category) {
      return {
        success: false,
        error:
          "Please select an expense category.",
      }
    }

    if (!description) {
      return {
        success: false,
        error:
          "Please enter an expense description.",
      }
    }

    if (
      !rawAmount ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return {
        success: false,
        error:
          "Please enter a valid amount.",
      }
    }

    const {
      data: updatedExpense,
      error: updateError,
    } = await supabase
      .from(
        "petty_cash_expenses"
      )
      .update({
        expense_date:
          expenseDate,

        category,

        description,

        amount,
      })
      .eq(
        "id",
        expenseId
      )
      .eq(
        "project_id",
        projectId
      )
      .select("id")
      .maybeSingle()

    if (updateError) {
      console.error(
        "Failed to update petty cash expense:",
        updateError
      )

      return {
        success: false,
        error:
          "Unable to update the expense. Please try again.",
      }
    }

    if (!updatedExpense) {
      return {
        success: false,
        error:
          "Expense not found or you do not have permission to edit it.",
      }
    }

    revalidatePath(
      `/dashboard/owner/projects/${projectId}/petty-cash`
    )

    return {
      success: true,
      error: null,
    }
  } catch (error) {
    console.error(
      "Unexpected petty cash update error:",
      error
    )

    return {
      success: false,
      error:
        "Something went wrong while updating the expense.",
    }
  }
}

// =========================================================
// DELETE PETTY CASH EXPENSE
// =========================================================

export async function deletePettyCashExpense(
  projectId: string,
  expenseId: string
) {
  try {
    const result =
      await getOwnerContext(projectId)

    if ("error" in result) {
      return {
        success: false,
        error: result.error,
      }
    }

    const supabase = result.supabase

    if (
      !projectId ||
      !expenseId
    ) {
      return {
        success: false,
        error:
          "Invalid expense.",
      }
    }

    const {
      data: deletedExpense,
      error: deleteError,
    } = await supabase
      .from(
        "petty_cash_expenses"
      )
      .delete()
      .eq(
        "id",
        expenseId
      )
      .eq(
        "project_id",
        projectId
      )
      .select("id")
      .maybeSingle()

    if (deleteError) {
      console.error(
        "Failed to delete petty cash expense:",
        deleteError
      )

      return {
        success: false,
        error:
          "Unable to delete the expense. Please try again.",
      }
    }

    if (!deletedExpense) {
      return {
        success: false,
        error:
          "Expense not found or you do not have permission to delete it.",
      }
    }

    revalidatePath(
      `/dashboard/owner/projects/${projectId}/petty-cash`
    )

    return {
      success: true,
      error: null,
    }
  } catch (error) {
    console.error(
      "Unexpected petty cash delete error:",
      error
    )

    return {
      success: false,
      error:
        "Something went wrong while deleting the expense.",
    }
  }
}

// =========================================================
// GET PETTY CASH EXPENSES
// =========================================================
