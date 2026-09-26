"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  IconArrowRight,
  IconBulb,
  IconBuilding,
  IconCircleCheck,
  IconFileTypePdf,
  IconStack2,
  IconSend,
  IconTrash,
  IconUser,
} from "@tabler/icons-react"

import {
  addCategory,
  changeEstimateStatus,
  removeCategory,
  removeBuilderCost,
  saveBuilderCost,
  updateCategory,
  type BuilderCostModel,
  type EstimateBuilderCost,
  type EstimateCategoryRow,
  type EstimateDetail,
  type SaveBuilderCostInput,
} from "../actions"
import {
  ESTIMATE_STATUS_CLASSES,
  ESTIMATE_STATUS_LABELS,
  initials,
} from "../constants"

import EstimatePdfActions from "./download-estimate-pdf"
import ConvertModal from "./convert-modal"

type Props = {
  estimate: EstimateDetail
}

const STEP_LABELS = ["Draft", "Shared", "Confirmed", "Project"]

function currency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

export default function EstimateDetail({ estimate }: Props) {
  const router = useRouter()

  const [categories, setCategories] = useState<EstimateCategoryRow[]>(
    estimate.categories
  )
  const [builderCost, setBuilderCost] = useState<EstimateBuilderCost | null>(
    estimate.builder_cost
  )
  /* Local draft of the single Builder Cost line — nothing is persisted until
     the Apply button commits it. The model pick holds exactly ONE of the three
     pricing models (sq ft / fixed amount / % of contract value); "" means none
     chosen yet. */
  const [builderDraft, setBuilderDraft] = useState<BuilderDraft>(() => {
    const row = estimate.builder_cost
    return {
      model: row?.model ?? "",
      description: row?.description ?? "Builder Cost",
      area: row?.area_sqft != null ? String(row.area_sqft) : "",
      rate: row?.rate_per_sqft != null ? String(row.rate_per_sqft) : "",
      fixed: row?.amount_value != null ? String(row.amount_value) : "",
      percent: row?.percent_value != null ? String(row.percent_value) : "",
    }
  })
  const [builderJustApplied, setBuilderJustApplied] = useState(false)
  const [status, setStatus] = useState(estimate.status)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ type: string; message: string } | null>(
    null
  )
  const [convertOpen, setConvertOpen] = useState(false)

  const locked = status === "confirmed" || status === "converted"

  const categoryTotal = categories.reduce(
    (sum, row) => sum + Number(row.lump_sum),
    0
  )
  /* Builder Cost line (single row, one model). Contract value basis for a %
     model = categories only (never its own amount). */
  const builderBase = categoryTotal
  const builderCommitted = builderCost ? Number(builderCost.amount) : 0
  const total = categoryTotal + builderCommitted

  const builderDraftAmount = (): number => {
    const model = builderDraft.model
    if (model === "sq_ft_line") {
      const area = Number(builderDraft.area)
      const rate = Number(builderDraft.rate)
      if (Number.isFinite(area) && Number.isFinite(rate)) return area * rate
      return 0
    }
    if (model === "fixed_amount") {
      const value = Number(builderDraft.fixed)
      return Number.isFinite(value) ? value : 0
    }
    if (model === "percent_contract") {
      const value = Number(builderDraft.percent)
      return Number.isFinite(value) ? (value / 100) * builderBase : 0
    }
    return builderCommitted
  }

  /* The Apply button is enabled whenever a value is typed fresh or a committed
     line is present (a pending save or removal). Re-applying unchanged values
     is a no-op. */
  const builderDirty =
    builderCost != null ||
    builderDraft.model !== "" ||
    builderDraft.area.trim() !== "" ||
    builderDraft.rate.trim() !== "" ||
    builderDraft.fixed.trim() !== "" ||
    builderDraft.percent.trim() !== ""

  const statusIndex =
    status === "draft" ? 0 : status === "shared" ? 1 : status === "confirmed" ? 2 : 3

  async function persistRow(
    rowId: string,
    patch: Partial<Pick<EstimateCategoryRow, "category" | "lump_sum">>
  ) {
    setBusy(true)
    setNotice(null)

    const result = await updateCategory(estimate.id, rowId, patch)

    setBusy(false)

    if (!result.success) {
      setNotice({ type: "error", message: result.error ?? "Update failed." })
      return false
    }

    setCategories((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, ...patch } : row))
    )

    router.refresh()

    return true
  }

  async function handleShare() {
    setBusy(true)
    setNotice(null)

    const result = await changeEstimateStatus(estimate.id, "shared")

    setBusy(false)

    if (!result.success) {
      setNotice({ type: "error", message: result.error ?? "Unable to share." })
      return
    }

    setStatus("shared")
    router.refresh()
  }

  async function handleConfirm() {
    setBusy(true)
    setNotice(null)

    const result = await changeEstimateStatus(estimate.id, "confirmed")

    setBusy(false)

    if (!result.success) {
      setNotice({ type: "error", message: result.error ?? "Unable to confirm." })
      return
    }

    setStatus("confirmed")
    router.refresh()
  }

  async function handleAddCategory() {
    setBusy(true)
    setNotice(null)

    const result = await addCategory(estimate.id)

    setBusy(false)

    if (!result.success || !result.categoryId) {
      setNotice({ type: "error", message: result.error ?? "Unable to add category." })
      return
    }

    const nextItemNumber =
      categories.reduce(
        (max, row) => Math.max(max, Number(row.item_number)),
        0
      ) + 1

    setCategories((prev) => [
      ...prev,
      {
        id: result.categoryId!,
        estimate_id: estimate.id,
        item_number: nextItemNumber,
        category: "New Category",
        lump_sum: 0,
      },
    ])

    router.refresh()
  }

  async function handleRemoveCategory(rowId: string) {
    if (categories.length <= 1) return

    setBusy(true)
    setNotice(null)

    const result = await removeCategory(estimate.id, rowId)

    setBusy(false)

    if (!result.success) {
      setNotice({ type: "error", message: result.error ?? "Unable to remove category." })
      return
    }

    setCategories((prev) => prev.filter((row) => row.id !== rowId))

    router.refresh()
  }

  function updateBuilderDraft(patch: Partial<BuilderDraft>) {
    setBuilderJustApplied(false)
    setBuilderDraft((prev) => ({ ...prev, ...patch }))
  }

  /* Commits the single Builder Cost line — the picked model decides which
     value is saved; a cleared value removes the committed line. Subtotal +
     Grand Total follow the committed row. */
  async function applyBuilderCost(): Promise<boolean> {
    setBusy(true)
    setNotice(null)

    const model = builderDraft.model
    const hasCommitted = builderCost != null

    const removeDraft = async (message: string | null): Promise<boolean> => {
      if (!hasCommitted) {
        setBusy(false)
        if (message) {
          setNotice({ type: "error", message })
        }
        return true
      }

      const result = await removeBuilderCost(estimate.id)
      setBusy(false)

      if (!result.success) {
        setNotice({
          type: "error",
          message: result.error ?? "Unable to remove Builder Cost.",
        })
        return false
      }

      setBuilderCost(null)
      setBuilderJustApplied(false)
      router.refresh()
      return true
    }

    // No model selected → nothing to commit (only a pending removal exists).
    if (!model) {
      return removeDraft(null)
    }

    let payload: SaveBuilderCostInput
    let amount: number

    if (model === "sq_ft_line") {
      const area = Number(builderDraft.area)
      const rate = Number(builderDraft.rate)

      if (
        !Number.isFinite(area) ||
        area <= 0 ||
        !Number.isFinite(rate) ||
        rate < 0
      ) {
        return removeDraft("Enter a valid area (> 0) and rate per sq ft.")
      }

      payload = {
        model,
        description: builderDraft.description,
        area_sqft: area,
        rate_per_sqft: rate,
      }
      amount = Number((area * rate).toFixed(2))
    } else if (model === "fixed_amount") {
      const value = Number(builderDraft.fixed)

      if (!Number.isFinite(value) || value <= 0) {
        return removeDraft("Enter a valid fixed amount.")
      }

      payload = { model, description: builderDraft.description, amount_value: value }
      amount = value
    } else {
      const value = Number(builderDraft.percent)

      if (!Number.isFinite(value) || value <= 0) {
        return removeDraft("Enter a valid percentage.")
      }

      payload = { model, description: builderDraft.description, percent_value: value }
      amount = Number(((value / 100) * builderBase).toFixed(2))
    }

    const result = await saveBuilderCost(estimate.id, payload)
    setBusy(false)

    if (!result.success) {
      setNotice({
        type: "error",
        message: result.error ?? "Unable to save Builder Cost.",
      })
      return false
    }

    setBuilderCost({
      id: builderCost?.id ?? `local-${Date.now()}`,
      estimate_id: estimate.id,
      model,
      description: payload.description?.trim() || "Builder Cost",
      area_sqft: payload.area_sqft ?? null,
      rate_per_sqft: payload.rate_per_sqft ?? null,
      amount_value: payload.amount_value ?? null,
      percent_value: payload.percent_value ?? null,
      amount,
      created_at: builderCost?.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    setBuilderJustApplied(true)
    router.refresh()

    return true
  }

  const showPdfBox = status === "shared" || status === "confirmed" || status === "converted"

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/owner/estimation"
          className="text-sm text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          ← All Estimates
        </Link>
      </div>

      {/* HEADER */}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-gray-950 dark:text-zinc-100">
            {estimate.estimate_number ?? "Estimate"}
          </h1>

          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${ESTIMATE_STATUS_CLASSES[status]}`}
          >
            {ESTIMATE_STATUS_LABELS[status]}
          </span>
        </div>

        {/* STATUS ACTION BAR */}

        {status === "draft" && (
          <button
            type="button"
            onClick={handleShare}
            disabled={busy}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            <IconSend className="h-4 w-4" />
            {busy ? "Sharing..." : "Share to Client"}
          </button>
        )}

        {status === "shared" && (
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            <IconCircleCheck className="h-4 w-4" />
            {busy ? "Confirming..." : "Mark as Confirmed"}
          </button>
        )}

        {status === "confirmed" && (
          <button
            type="button"
            onClick={() => setConvertOpen(true)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <IconArrowRight className="h-4 w-4" />
            Convert to Project
          </button>
        )}

        {status === "converted" && estimate.converted_project_id && (
          <Link
            href={`/dashboard/owner/projects/${estimate.converted_project_id}/overview`}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 text-sm font-semibold text-white transition hover:bg-gray-800 dark:bg-zinc-50 dark:text-zinc-900"
          >
            View Project
          </Link>
        )}
      </div>

      {/* IDENTITY */}

      <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-base font-semibold text-white">
            {initials(estimate.title)}
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-gray-950 dark:text-zinc-100">
              {estimate.title}
            </h2>

            <ul className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-gray-500 dark:text-zinc-400">
              {estimate.requested_by && (
                <li className="inline-flex items-center gap-1.5">
                  <IconUser className="h-4 w-4 shrink-0" />
                  {estimate.requested_by}
                </li>
              )}

              {estimate.project_type && (
                <li className="inline-flex items-center gap-1.5">
                  <IconBuilding className="h-4 w-4 shrink-0" />
                  {estimate.project_type}
                </li>
              )}

              <li className="inline-flex items-center gap-1.5">
                <IconFileTypePdf className="h-4 w-4 shrink-0" />
                {estimate.client_name}
              </li>

              <li className="inline-flex items-center gap-1.5">
                <IconStack2 className="h-4 w-4 shrink-0" />
                {categories.length} categories
                {builderCost ? " · 1 builder cost" : ""}
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* STEPPER */}

      <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          {STEP_LABELS.map((label, index) => {
            const isProject = index === 3
            const completed = statusIndex > index
            const current = statusIndex === index

            const circleClass = completed
              ? "bg-emerald-500 text-white"
              : current
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-400"

            return (
              <div key={label} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-bold ${circleClass} ${
                      current
                        ? "border-blue-600"
                        : completed
                          ? "border-emerald-500"
                          : "border-gray-200 dark:border-zinc-700"
                    }`}
                  >
                    {completed ? (
                      "✓"
                    ) : isProject ? (
                      <IconArrowRight className="h-4 w-4" />
                    ) : (
                      index + 1
                    )}
                  </div>

                  <span
                    className={`text-xs font-medium ${
                      current
                        ? "text-blue-600 dark:text-blue-400"
                        : completed
                          ? "text-gray-900 dark:text-zinc-100"
                          : "text-gray-400 dark:text-zinc-500"
                    }`}
                  >
                    {label}
                  </span>
                </div>

                {index < STEP_LABELS.length - 1 && (
                  <div
                    className={`mx-2 mb-5 h-0.5 flex-1 rounded ${
                      statusIndex > index
                        ? "bg-emerald-500"
                        : "bg-gray-200 dark:bg-zinc-700"
                    }`}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* INFO BANNER */}

      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/40">
        <IconBulb className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-500" />

        <div className="text-xs leading-5 text-blue-800 dark:text-blue-200">
          <span className="font-semibold">How it works:</span> the client approves
          these category amounts — then on{" "}
          <span className="font-semibold">Convert to Project</span>, each category
          becomes the BOQ budget for that project. The engineer breaks every
          category into detailed line items inside the project&apos;s BOQ.
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === "error"
              ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {notice.message}
        </div>
      )}

      {/* PDF / EXPORT BOX */}

      {showPdfBox && (
        <div className="flex items-center justify-between gap-4 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/30">
          <div className="flex items-center gap-3">
            <IconFileTypePdf className="h-8 w-8 flex-shrink-0 text-blue-600" />

            <div>
              <p className="text-sm font-bold text-gray-900 dark:text-zinc-100">
                {estimate.estimate_number ?? "estimate"}.pdf
              </p>

              <p className="mt-0.5 text-xs text-gray-500 dark:text-zinc-400">
                Estimate shared with the client. Copy the link and send to{" "}
                {estimate.client_name} ({estimate.requested_by || "requested by"})
                outside the software.
              </p>
            </div>
          </div>

          <EstimatePdfActions estimate={estimate} />
        </div>
      )}

      {/* ESTIMATE BY CATEGORY */}

      {locked && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          This estimate is locked. Category amounts, the Builder
          Cost, and names are finalised and cannot be changed.
        </div>
      )}

      <section className="rounded-xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-gray-200 px-5 py-4 dark:border-zinc-800">
          <h3 className="font-semibold text-gray-950 dark:text-zinc-100">
            Estimate by Category
          </h3>

          <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
            Quote the client one amount for each category — add, rename, or
            remove categories as needed.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="w-14 px-5 py-3">#</th>
                <th className="px-3 py-3">Category</th>
                <th className="w-44 px-3 py-3">
                  Amount (₹)
                </th>
                <th className="w-24 px-3 py-3 text-right">Share</th>
                <th className="w-12 px-3 py-3" />
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
              {categories.map((row) => (
                <CategoryRow
                  key={row.id}
                  row={row}
                  locked={locked}
                  total={total}
                  removingDisabled={
                    locked || busy || categories.length <= 1
                  }
                  onSave={persistRow}
                  onRemove={() => handleRemoveCategory(row.id)}
                />
              ))}
            </tbody>

            <tfoot>
              <tr className="border-t-2 border-gray-200 dark:border-zinc-700">
                <td className="px-5 py-4" />

                <td className="px-3 py-4 text-sm font-bold text-gray-950 dark:text-zinc-100">
                  Grand Total
                </td>

                <td className="px-3 py-4 text-sm font-bold text-gray-950 dark:text-zinc-100">
                  {currency(total)}
                </td>

                <td className="px-3 py-4 text-right text-sm font-bold text-gray-950 dark:text-zinc-100">
                  100%
                </td>

                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        {!locked && (
          <div className="border-t border-gray-200 px-5 py-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={handleAddCategory}
              disabled={busy}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50 dark:text-blue-400"
            >
              <span className="text-base leading-none">+</span>
              Add Category
            </button>
          </div>
        )}
      </section>

      {/* BUILDER COST — one line, exactly ONE pricing model */}

      <section className="rounded-xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-gray-200 px-5 py-4 dark:border-zinc-800">
          <h3 className="font-semibold text-gray-950 dark:text-zinc-100">
            Builder Cost
          </h3>

          <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
            The builder&apos;s fee for this estimate, quoted with exactly one
            model — per sq ft, a fixed amount, or a % of the contract value.
            The contract basis is the categories total; a % line is
            never compounded on itself. Pick a model, enter its value, then
            press Apply to fold it into the estimate total. The line becomes a
            BOQ budget when the estimate is converted.
          </p>
        </div>

        {locked ? (
          <div className="px-5 py-4">
            {builderCost ? (
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-950 dark:text-zinc-100">
                    {builderCost.description}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-zinc-400">
                    {builderCostModelLabel(builderCost.model)}
                  </p>
                </div>

                <p className="text-sm font-bold text-gray-950 dark:text-zinc-100">
                  {currency(builderCommitted)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-zinc-400">
                No Builder Cost set.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-4 px-5 py-4">
              {/* Model picker — the "Builder Cost" dropdown */}
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-500 dark:text-zinc-400">
                  Add a Builder Cost by pricing model
                </span>

                <select
                  value={builderDraft.model}
                  onChange={(event) =>
                    updateBuilderDraft({
                      model: event.target.value as BuilderCostModel,
                    })
                  }
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:ring-blue-900"
                >
                  <option value="">Choose a model…</option>

                  {BUILDER_COST_MODELS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              {/* Per-model inputs (only the chosen model is editable) */}
              {builderDraft.model !== "" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-gray-500 dark:text-zinc-400">
                      Description
                    </span>

                    <input
                      type="text"
                      value={builderDraft.description}
                      onChange={(event) =>
                        updateBuilderDraft({ description: event.target.value })
                      }
                      className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:ring-blue-900"
                      placeholder="Builder Cost"
                    />
                  </label>

                  {builderDraft.model === "sq_ft_line" && (
                    <>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-gray-500 dark:text-zinc-400">
                          Built-up area (sq ft)
                        </span>

                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={builderDraft.area}
                          onChange={(event) =>
                            updateBuilderDraft({ area: event.target.value })
                          }
                          className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-right text-sm tabular-nums outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:ring-blue-900"
                          placeholder="e.g. 1200"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-gray-500 dark:text-zinc-400">
                          Rate (₹/sq ft)
                        </span>

                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={builderDraft.rate}
                          onChange={(event) =>
                            updateBuilderDraft({ rate: event.target.value })
                          }
                          className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-right text-sm tabular-nums outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:ring-blue-900"
                          placeholder="e.g. 1500"
                        />
                      </label>
                    </>
                  )}

                  {builderDraft.model === "fixed_amount" && (
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-gray-500 dark:text-zinc-400">
                        Fixed amount (₹)
                      </span>

                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={builderDraft.fixed}
                        onChange={(event) =>
                          updateBuilderDraft({ fixed: event.target.value })
                        }
                        className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-right text-sm tabular-nums outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:ring-blue-900"
                        placeholder="e.g. 250000"
                      />
                    </label>
                  )}

                  {builderDraft.model === "percent_contract" && (
                    <>
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-gray-500 dark:text-zinc-400">
                          % of contract value
                        </span>

                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={builderDraft.percent}
                          onChange={(event) =>
                            updateBuilderDraft({ percent: event.target.value })
                          }
                          className="h-9 w-full rounded-lg border border-gray-300 bg-white px-2.5 text-right text-sm tabular-nums outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:ring-blue-900"
                          placeholder="e.g. 5"
                        />
                      </label>

                      <p className="text-xs text-gray-400 dark:text-zinc-500">
                        Contract basis: {currency(builderBase)}.
                        {builderDraft.percent.trim() !== "" && (
                          <> Builder Cost = {builderDraft.percent}% of it.</>
                        )}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <p className="text-xs text-gray-400 dark:text-zinc-500">
                  Builder Cost total
                </p>

                <p className="text-sm font-bold text-gray-950 dark:text-zinc-100">
                  {currency(builderDraftAmount())}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {builderJustApplied && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Applied to total
                  </span>
                )}

                <button
                  type="button"
                  onClick={applyBuilderCost}
                  disabled={busy || !builderDirty}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600"
                >
                  Apply
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {convertOpen && (
        <ConvertModal
          estimate={estimate}
          onClose={() => setConvertOpen(false)}
        />
      )}
    </div>
  )
}

type RowProps = {
  row: EstimateCategoryRow
  locked: boolean
  total: number
  removingDisabled: boolean
  onSave: (
    rowId: string,
    patch: Partial<Pick<EstimateCategoryRow, "category" | "lump_sum">>
  ) => Promise<boolean>
  onRemove: () => void
}

function CategoryRow({
  row,
  locked,
  total,
  removingDisabled,
  onSave,
  onRemove,
}: RowProps) {
  const [name, setName] = useState(row.category)
  const [amount, setAmount] = useState(String(row.lump_sum || ""))

  const share =
    total > 0 ? ((Number(row.lump_sum) / total) * 100).toFixed(1) : "0.0"

  function handleNameBlur() {
    const trimmed = name.trim()

    if (trimmed && trimmed !== row.category) {
      onSave(row.id, { category: trimmed })
    } else {
      setName(row.category)
    }
  }

  function handleAmountBlur() {
    const value = Number(amount)

    if (Number.isFinite(value) && value >= 0 && value !== Number(row.lump_sum)) {
      onSave(row.id, { lump_sum: value })
    } else {
      setAmount(String(row.lump_sum || ""))
    }
  }

  return (
    <tr className="hover:bg-gray-50/60 dark:hover:bg-zinc-800/40">
      <td className="px-5 py-3 text-sm text-gray-400">{row.item_number}</td>

      <td className="px-3 py-3">
        <input
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={handleNameBlur}
          disabled={locked}
          className={`h-8 w-full rounded-lg border bg-transparent px-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:text-zinc-100 dark:focus:ring-blue-900 ${
            locked
              ? "border-transparent text-gray-600 dark:text-zinc-400"
              : "border-gray-300 dark:border-zinc-700"
          }`}
        />
      </td>

      <td className="px-3 py-3">
        <input
          type="number"
          min={0}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          onBlur={handleAmountBlur}
          disabled={locked}
          className={`h-8 w-full rounded-lg border bg-transparent px-2.5 text-right text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:text-zinc-100 dark:focus:ring-blue-900 ${
            locked
              ? "border-transparent font-semibold text-gray-900 dark:text-zinc-100"
              : "border-gray-300 dark:border-zinc-700"
          }`}
        />
      </td>

      <td className="px-3 py-3 text-right text-sm text-gray-500 dark:text-zinc-400">
        {share}%
      </td>

      <td className="px-3 py-3 text-right">
        {!locked && (
          <button
            type="button"
            onClick={onRemove}
            disabled={removingDisabled}
            title={
              removingDisabled
                ? "Cannot remove while the estimate is locked"
                : "Remove category"
            }
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-red-950/40"
          >
            <IconTrash className="h-4 w-4" />
          </button>
        )}
      </td>
    </tr>
  )
}

type BuilderDraft = {
  model: BuilderCostModel | ""
  description: string
  area: string
  rate: string
  fixed: string
  percent: string
}

const BUILDER_COST_MODELS: { value: BuilderCostModel; label: string }[] = [
  { value: "sq_ft_line", label: "Sq Ft Line" },
  { value: "fixed_amount", label: "Fixed Amount" },
  { value: "percent_contract", label: "% of Contract Value" },
]

function builderCostModelLabel(model: BuilderCostModel): string {
  return (
    BUILDER_COST_MODELS.find((option) => option.value === model)?.label ?? model
  )
}