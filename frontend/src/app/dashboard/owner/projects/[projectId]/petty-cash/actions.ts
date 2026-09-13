"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"

// =========================================================
// ADD PETTY CASH EXPENSE
// =========================================================

export async function addPettyCashExpense(
  projectId: string,
  formData: FormData
) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      console.error(
        "Petty cash authentication error:",
        authError
      )

      return {
        success: false,
        error:
          "You must be logged in to add an expense.",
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
    const supabase =
      await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      console.error(
        "Petty cash update authentication error:",
        authError
      )

      return {
        success: false,
        error:
          "You must be logged in to edit an expense.",
      }
    }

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
    const supabase =
      await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      console.error(
        "Petty cash delete authentication error:",
        authError
      )

      return {
        success: false,
        error:
          "You must be logged in to delete an expense.",
      }
    }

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

export async function getPettyCashExpenses(
  projectId: string
) {
  try {
    const supabase =
      await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      console.error(
        "Petty cash authentication error:",
        authError
      )

      return {
        data: [],
        error:
          "You must be logged in to view expenses.",
      }
    }

    if (!projectId) {
      return {
        data: [],
        error:
          "Invalid project.",
      }
    }

    const {
      data,
      error,
    } = await supabase
      .from(
        "petty_cash_expenses"
      )
      .select(`
        id,
        expense_number,
        expense_date,
        category,
        description,
        amount,
        created_at
      `)
      .eq(
        "project_id",
        projectId
      )
      .order(
        "expense_date",
        {
          ascending: false,
        }
      )
      .order(
        "created_at",
        {
          ascending: false,
        }
      )

    if (error) {
      console.error(
        "Failed to load petty cash expenses:",
        error
      )

      return {
        data: [],
        error:
          "Unable to load petty cash expenses. Please try again.",
      }
    }

    return {
      data:
        data ?? [],
      error:
        null,
    }
  } catch (error) {
    console.error(
      "Unexpected petty cash loading error:",
      error
    )

    return {
      data: [],
      error:
        "Something went wrong while loading petty cash expenses.",
    }
  }
}