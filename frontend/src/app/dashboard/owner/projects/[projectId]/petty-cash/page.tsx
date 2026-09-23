import { createClient } from "@/lib/supabase/server"

import {
  addPettyCashExpense,
} from "./actions"

import PettyCashTabs from "./petty-cash-tabs"
import AddExpenseButton from "./add-expense-button"
import ExpenseActions from "./expense-actions"
import {
  categories,
  formatAmount,
} from "./constants"

const PAGE_SIZE = 15

function escapeLike(
  value: string
) {
  return value.replace(
    /[%_\\]/g,
    "\\$&"
  )
}

function buildPageUrl(
  projectId: string,
  search: string,
  category: string,
  toPage: number
) {
  const qs = new URLSearchParams()

  if (search) {
    qs.set(
      "search",
      search
    )
  }

  if (category) {
    qs.set(
      "category",
      category
    )
  }

  qs.set(
    "page",
    String(toPage)
  )

  return `/dashboard/owner/projects/${projectId}/petty-cash?${qs.toString()}`
}

function getCategoryLabel(
  category: string
) {
  return (
    categories.find(
      (item) =>
        item.value ===
        category
    )?.label ||
    category
  )
}

function getCategoryClass(
  category: string
) {
  switch (category) {
    case "refreshments":
      return "bg-amber-50 text-amber-700"

    case "travel":
      return "bg-blue-50 text-blue-700"

    case "office":
      return "bg-violet-50 text-violet-700"

    case "site_supplies":
      return "bg-emerald-50 text-emerald-700"

    case "communication":
      return "bg-cyan-50 text-cyan-700"

    default:
      return "bg-gray-100 text-gray-700"
  }
}

function getCategoryIcon(
  category: string
) {
  switch (category) {
    case "refreshments":
      return "☕"

    case "travel":
      return "🚗"

    case "office":
      return "🏢"

    case "site_supplies":
      return "🧱"

    case "communication":
      return "📱"

    default:
      return "•"
  }
}

type PageProps = {
  params: Promise<{
    projectId: string
  }>

  searchParams: Promise<{
    search?: string
    category?: string
    page?: string
  }>
}

export default async function PettyCashPage({
  params,
  searchParams,
}: PageProps) {
  const {
    projectId,
  } = await params

  const queryParams =
    await searchParams

  const search =
    queryParams.search?.trim() ||
    ""

  const selectedCategory =
    queryParams.category?.trim() ||
    ""

  const pageParam =
    Number(
      queryParams.page
    )

  const page =
    Number.isFinite(
      pageParam
    ) &&
    pageParam >= 1
      ? Math.floor(
          pageParam
        )
      : 1

  const supabase =
    await createClient()

  // =========================================================
  // PROJECT
  // =========================================================

  const {
    data: project,
    error: projectError,
  } = await supabase
    .from("projects")
    .select(
      "id, name, code"
    )
    .eq(
      "id",
      projectId
    )
    .single()

  if (projectError) {
    console.error(
      "Failed to load project:",
      projectError
    )
  }

  // =========================================================
  // EXPENSE QUERY
  // =========================================================

  let expenseQuery =
    supabase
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

  if (
    selectedCategory
  ) {
    expenseQuery =
      expenseQuery.eq(
        "category",
        selectedCategory
      )
  }

  if (search) {
    expenseQuery =
      expenseQuery.ilike(
        "description",
        `%${escapeLike(
          search
        )}%`
      )
  }

  expenseQuery =
    expenseQuery.range(
      (page - 1) *
        PAGE_SIZE,
      page * PAGE_SIZE -
        1
    )

  const {
    data: expenses,
    error: expenseError,
  } = await expenseQuery

  if (expenseError) {
    console.error(
      "Failed to load petty cash expenses:",
      expenseError
    )
  }

  // =========================================================
  // COUNT & FILTERED TOTAL
  // =========================================================

  let amountsQuery =
    supabase
      .from(
        "petty_cash_expenses"
      )
      .select(
        "amount"
      )
      .eq(
        "project_id",
        projectId
      )

  if (
    selectedCategory
  ) {
    amountsQuery =
      amountsQuery.eq(
        "category",
        selectedCategory
      )
  }

  if (search) {
    amountsQuery =
      amountsQuery.ilike(
        "description",
        `%${escapeLike(
          search
        )}%`
      )
  }

  const {
    data: amounts,
  } = await amountsQuery

  const reducedExpenseCount =
    amounts?.length ?? 0

  const filteredTotal =
    amounts?.reduce(
      (
        total,
        expense
      ) =>
        total +
        Number(
          expense.amount ||
            0
        ),
      0
    ) || 0

  const totalPages =
    Math.max(
      1,
      Math.ceil(
        reducedExpenseCount /
          PAGE_SIZE
      )
    )

  const startRow =
    reducedExpenseCount ===
    0
      ? 0
      : (page - 1) *
          PAGE_SIZE +
          1

  const endRow = Math.min(
    page * PAGE_SIZE,
    reducedExpenseCount
  )

  const pageQueryUrl =
    (p: number) =>
      buildPageUrl(
        projectId,
        search,
        selectedCategory,
        p
      )

  // =========================================================
  // ALL EXPENSES FOR ANALYSIS
  // =========================================================

  const {
    data: allExpenses,
    error: allExpensesError,
  } = await supabase
    .from(
      "petty_cash_expenses"
    )
    .select(
      "category, amount"
    )
    .eq(
      "project_id",
      projectId
    )

  if (
    allExpensesError
  ) {
    console.error(
      "Failed to load petty cash analysis:",
      allExpensesError
    )
  }

  const totalAmount =
    allExpenses?.reduce(
      (
        total,
        expense
      ) =>
        total +
        Number(
          expense.amount ||
            0
        ),
      0
    ) || 0

  const categorySummary =
    categories.map(
      (category) => {
        const categoryExpenses =
          allExpenses?.filter(
            (expense) =>
              expense.category ===
              category.value
          ) || []

        const categoryTotal =
          categoryExpenses.reduce(
            (
              total,
              expense
            ) =>
              total +
              Number(
                expense.amount ||
                  0
              ),
            0
          )

        return {
          category:
            category.value,

          label:
            category.label,

          entries:
            categoryExpenses.length,

          total:
            categoryTotal,
        }
      }
    )

  // =========================================================
  // ADD EXPENSE
  // =========================================================

  async function handleAddExpense(
    formData: FormData
  ) {
    "use server"

    await addPettyCashExpense(
      projectId,
      formData
    )
  }

  return (
    <div className="space-y-6 p-6">

      {/* HEADER */}

      <div>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-gray-900">
            Petty Cash
          </h1>

          <p className="text-sm text-gray-500">
            Record and manage
            small project
            expenses.
          </p>
        </div>

        {project && (
          <div className="mt-3 flex items-center gap-2 text-sm">
            <span className="font-medium text-gray-700">
              {
                project.name
              }
            </span>

            {project.code && (
              <>
                <span className="text-gray-300">
                  •
                </span>

                <span className="text-gray-500">
                  {
                    project.code
                  }
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* =====================================================
          ADD EXPENSE
      ===================================================== */}

      <section className="rounded-xl border bg-white">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Add Petty Cash
            Expense
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Enter a small
            project expense.
          </p>
        </div>

        <form
          action={
            handleAddExpense
          }
          className="grid gap-4 p-5 md:grid-cols-2 lg:grid-cols-3"
        >
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              Date
            </label>

            <input
              type="date"
              name="expense_date"
              className="h-11 w-full rounded-lg border border-gray-200 px-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              Category *
            </label>

            <select
              name="category"
              required
              className="h-11 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-blue-500"
            >
              <option value="">
                Select category
              </option>

              {categories.map(
                (
                  category
                ) => (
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
              Amount *
            </label>

            <input
              type="number"
              name="amount"
              min="0.01"
              step="0.01"
              required
              placeholder="500"
              className="h-11 w-full rounded-lg border border-gray-200 px-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              Description *
            </label>

            <input
              type="text"
              name="description"
              required
              placeholder="Example: Tea and refreshments for workers"
              className="h-11 w-full rounded-lg border border-gray-200 px-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <AddExpenseButton />
          </div>
        </form>
      </section>

      {/* =====================================================
          TABS
      ===================================================== */}

      <PettyCashTabs
        categories={
          categorySummary
        }
        totalAmount={
          totalAmount
        }
      >
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold text-gray-900">
            Expense History
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            All petty cash
            expenses for this
            project.
          </p>
        </div>

        {/* SEARCH */}

        <div className="border-b p-5">
          <form
            method="GET"
            className="flex flex-col gap-3 md:flex-row"
          >
            <div className="relative w-full md:max-w-sm">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                ⌕
              </span>

              <input
                type="text"
                name="search"
                defaultValue={
                  search
                }
                placeholder="Search expense"
                className="h-10 w-full rounded-lg border border-gray-200 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <select
              name="category"
              defaultValue={
                selectedCategory
              }
              className="h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-blue-500"
            >
              <option value="">
                All Categories
              </option>

              {categories.map(
                (
                  category
                ) => (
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

            <button
              type="submit"
              className="h-10 rounded-lg border border-gray-200 px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Search
            </button>

            {(search ||
              selectedCategory) && (
              <a
                href={`/dashboard/owner/projects/${projectId}/petty-cash`}
                className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-sm text-gray-500 hover:text-gray-900"
              >
                Clear
              </a>
            )}
          </form>
        </div>

        {/* ERROR */}

        {expenseError && (
          <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Unable to load
            petty cash expenses.
            Please try again.
          </div>
        )}

        {/* EMPTY */}

        {!expenseError &&
        (!expenses ||
          expenses.length ===
            0) ? (
          <div className="p-10 text-center">
            <div className="text-sm font-medium text-gray-700">
              No petty cash
              expenses found.
            </div>

            <p className="mt-1 text-sm text-gray-500">
              Add your first
              expense above.
            </p>
          </div>
        ) : (
          !expenseError && (
            <>
              <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-sm">

                <thead className="border-b bg-gray-50">
                  <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                    <th className="px-4 py-3 font-medium">
                      #
                    </th>

                    <th className="px-4 py-3 font-medium">
                      Date
                    </th>

                    <th className="px-4 py-3 font-medium">
                      Description
                    </th>

                    <th className="px-4 py-3 font-medium">
                      Category
                    </th>

                    <th className="px-4 py-3 text-right font-medium">
                      Amount
                    </th>

                    <th className="px-4 py-3 text-right font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {expenses?.map(
                    (
                      expense
                    ) => (
                      <tr
                        key={
                          expense.id
                        }
                        className="border-b last:border-b-0 hover:bg-gray-50/50"
                      >
                        <td className="px-4 py-4 font-mono text-xs text-gray-500">
                          {expense.expense_number == null
                            ? "—"
                            : String(
                                expense.expense_number
                              ).padStart(3, "0")}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-gray-600">
                          {
                            expense.expense_date
                          }
                        </td>

                        <td className="px-4 py-4 font-medium text-gray-900">
                          {
                            expense.description
                          }
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${getCategoryClass(
                              expense.category
                            )}`}
                          >
                            <span>
                              {getCategoryIcon(
                                expense.category
                              )}
                            </span>

                            {getCategoryLabel(
                              expense.category
                            )}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 text-right font-semibold text-gray-900">
                          {formatAmount(
                            Number(
                              expense.amount
                            )
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4">
                          <ExpenseActions
                            projectId={
                              projectId
                            }
                            expense={{
                              id:
                                expense.id,

                              expense_date:
                                expense.expense_date,

                              category:
                                expense.category,

                              description:
                                expense.description,

                              amount:
                                expense.amount,
                            }}
                          />
                        </td>
                      </tr>
                    )
                  )}
                </tbody>

                <tfoot>
                  <tr className="border-t bg-white">
                    <td
                      colSpan={
                        4
                      }
                      className="px-4 py-4 text-right font-semibold text-gray-900"
                    >
                      Total
                    </td>

                    <td className="px-4 py-4 text-right text-base font-bold text-gray-900">
                      {formatAmount(
                        filteredTotal
                      )}
                    </td>

                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-sm">
                <span className="text-sm text-gray-500">
                  Showing{" "}
                  {startRow}–
                  {endRow} of{" "}
                  {reducedExpenseCount}
                </span>

                <div className="flex items-center gap-2">
                  {page > 1 ? (
                    <a
                      href={pageQueryUrl(
                        page - 1
                      )}
                      className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-sm text-gray-500 hover:text-gray-900"
                    >
                      ← Prev
                    </a>
                  ) : (
                    <span className="inline-flex h-10 items-center justify-center px-3 text-sm text-gray-300">
                      ← Prev
                    </span>
                  )}

                  <span className="text-sm text-gray-500">
                    Page {page}{" "}
                    of {totalPages}
                  </span>

                  {page <
                  totalPages ? (
                    <a
                      href={pageQueryUrl(
                        page + 1
                      )}
                      className="inline-flex h-10 items-center justify-center rounded-lg px-3 text-sm text-gray-500 hover:text-gray-900"
                    >
                      Next →
                    </a>
                  ) : (
                    <span className="inline-flex h-10 items-center justify-center px-3 text-sm text-gray-300">
                      Next →
                    </span>
                  )}
                </div>
              </div>
            )}
            </>
          )
        )}
      </PettyCashTabs>
    </div>
  )
}