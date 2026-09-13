"use client"

import {
  useState,
  useTransition,
} from "react"

import {
  deletePettyCashExpense,
  updatePettyCashExpense,
} from "./actions"

type Expense = {
  id: string
  expense_date: string
  category: string
  description: string
  amount: number | string
}

type Props = {
  projectId: string
  expense: Expense
}

const categories = [
  {
    value: "refreshments",
    label: "Refreshments",
  },
  {
    value: "travel",
    label: "Travel",
  },
  {
    value: "office",
    label: "Office",
  },
  {
    value: "site_supplies",
    label: "Site Supplies",
  },
  {
    value: "communication",
    label: "Communication",
  },
]

export default function ExpenseActions({
  projectId,
  expense,
}: Props) {
  const [
    showEdit,
    setShowEdit,
  ] = useState(false)

  const [
    showDelete,
    setShowDelete,
  ] = useState(false)

  const [
    error,
    setError,
  ] = useState<string | null>(
    null
  )

  const [
    isSaving,
    startSaving,
  ] = useTransition()

  const [
    isDeleting,
    startDeleting,
  ] = useTransition()

  function handleEditSubmit(
    formData: FormData
  ) {
    setError(null)

    startSaving(async () => {
      const result =
        await updatePettyCashExpense(
          projectId,
          expense.id,
          formData
        )

      if (!result.success) {
        setError(
          result.error ||
            "Unable to update expense."
        )

        return
      }

      setShowEdit(false)
    })
  }

  function handleDelete() {
    setError(null)

    startDeleting(async () => {
      const result =
        await deletePettyCashExpense(
          projectId,
          expense.id
        )

      if (!result.success) {
        setError(
          result.error ||
            "Unable to delete expense."
        )

        return
      }

      setShowDelete(false)
    })
  }

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setError(null)
            setShowEdit(true)
          }}
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50"
        >
          Edit
        </button>

        <button
          type="button"
          onClick={() => {
            setError(null)
            setShowDelete(true)
          }}
          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
        >
          Delete
        </button>
      </div>

      {/* =====================================================
          EDIT MODAL
      ===================================================== */}

      {showEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="font-semibold text-gray-900">
                  Edit Expense
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Update petty cash
                  expense details.
                </p>
              </div>

              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  setShowEdit(false)
                }
                className="text-xl text-gray-400 hover:text-gray-700 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <form
              action={
                handleEditSubmit
              }
              className="space-y-4 p-5"
            >
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Date
                </label>

                <input
                  type="date"
                  name="expense_date"
                  required
                  defaultValue={
                    expense.expense_date
                  }
                  className="h-11 w-full rounded-lg border border-gray-200 px-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Category
                </label>

                <select
                  name="category"
                  required
                  defaultValue={
                    expense.category
                  }
                  className="h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-blue-500"
                >
                  {categories.map(
                    (category) => (
                      <option
                        key={
                          category.value
                        }
                        value={
                          category.value
                        }
                      >
                        {
                          category.label
                        }
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Amount
                </label>

                <input
                  type="number"
                  name="amount"
                  required
                  min="0.01"
                  step="0.01"
                  defaultValue={
                    String(
                      expense.amount
                    )
                  }
                  className="h-11 w-full rounded-lg border border-gray-200 px-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Description
                </label>

                <input
                  type="text"
                  name="description"
                  required
                  defaultValue={
                    expense.description
                  }
                  className="h-11 w-full rounded-lg border border-gray-200 px-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t pt-4">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    setShowEdit(false)
                  }
                  className="h-10 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving
                    ? "Saving..."
                    : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================
          DELETE CONFIRMATION
      ===================================================== */}

      {showDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
            <div className="border-b px-5 py-4">
              <h2 className="font-semibold text-gray-900">
                Delete Expense
              </h2>
            </div>

            <div className="p-5">
              <p className="text-sm text-gray-600">
                Are you sure you want
                to delete this expense?
              </p>

              <div className="mt-4 rounded-lg bg-gray-50 p-4">
                <p className="font-medium text-gray-900">
                  {
                    expense.description
                  }
                </p>

                <p className="mt-1 text-sm text-gray-500">
                  ₹
                  {Number(
                    expense.amount
                  ).toLocaleString(
                    "en-IN"
                  )}
                </p>
              </div>

              {error && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  disabled={
                    isDeleting
                  }
                  onClick={() =>
                    setShowDelete(
                      false
                    )
                  }
                  className="h-10 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={
                    isDeleting
                  }
                  onClick={
                    handleDelete
                  }
                  className="h-10 rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isDeleting
                    ? "Deleting..."
                    : "Delete Expense"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}