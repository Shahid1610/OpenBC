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
  addSqftEntry,
  changeEstimateStatus,
  removeCategory,
  removeSqftEntry,
  updateCategory,
  updateSqftEntry,
  type EstimateCategoryRow,
  type EstimateDetail,
  type EstimateSqftEntry,
} from "../actions"
import {
  ESTIMATE_STATUS_CLASSES,
  ESTIMATE_STATUS_LABELS,
  initials,
} from "../constants"

import EstimatePdfActions from "./download-estimate-pdf"
import ConvertModal from "./convert-modal"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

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
  const [sqftRows, setSqftRows] = useState<EstimateSqftEntry[]>(
    estimate.sqft_entries
  )
  const [status, setStatus] = useState(estimate.status)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ type: string; message: string } | null>(
    null
  )
  const [convertOpen, setConvertOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<EstimateSqftEntry | null>(
    null
  )

  const locked = status === "confirmed" || status === "converted"

  const categoryTotal = categories.reduce(
    (sum, row) => sum + Number(row.lump_sum),
    0
  )
  const sqftTotal = sqftRows.reduce(
    (sum, row) => sum + Number(row.amount),
    0
  )
  const total = categoryTotal + sqftTotal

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

  async function persistSqftRow(
    entryId: string,
    patch: Partial<
      Pick<EstimateSqftEntry, "description" | "area_sqft" | "rate_per_sqft">
    >
  ) {
    setBusy(true)
    setNotice(null)

    const result = await updateSqftEntry(estimate.id, entryId, patch)

    setBusy(false)

    if (!result.success) {
      setNotice({ type: "error", message: result.error ?? "Update failed." })
      return false
    }

    setSqftRows((prev) =>
      prev.map((row) =>
        row.id === entryId
          ? {
              ...row,
              ...patch,
              amount: Number(
                (
                  Number(patch.area_sqft ?? row.area_sqft) *
                  Number(patch.rate_per_sqft ?? row.rate_per_sqft)
                ).toFixed(2)
              ),
            }
          : row
      )
    )

    router.refresh()

    return true
  }

  async function handleAddSqft() {
    setBusy(true)
    setNotice(null)

    const result = await addSqftEntry(estimate.id, {
      description: "New Sq Ft Line",
      area_sqft: 1,
      rate_per_sqft: 0,
    })

    setBusy(false)

    if (!result.success || !result.entryId) {
      setNotice({
        type: "error",
        message: result.error ?? "Unable to add sq-ft line.",
      })
      return
    }

    const nextItemNumber =
      sqftRows.reduce(
        (max, row) => Math.max(max, Number(row.item_number)),
        0
      ) + 1

    setSqftRows((prev) => [
      ...prev,
      {
        id: result.entryId!,
        estimate_id: estimate.id,
        item_number: nextItemNumber,
        description: "New Sq Ft Line",
        area_sqft: 1,
        rate_per_sqft: 0,
        amount: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ])

    router.refresh()
  }

  async function handleRemoveSqft(entryId: string) {
    setBusy(true)
    setNotice(null)

    const result = await removeSqftEntry(estimate.id, entryId)

    setBusy(false)

    if (!result.success) {
      setNotice({
        type: "error",
        message: result.error ?? "Unable to remove sq-ft line.",
      })
      return
    }

    setSqftRows((prev) => prev.filter((row) => row.id !== entryId))
    setDeleteTarget(null)

    router.refresh()
  }

  function cancelDeleteSqft() {
    if (busy) return
    setDeleteTarget(null)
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
                {categories.length} categories · {sqftRows.length} sq-ft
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
          This estimate is locked. Category amounts, sq-ft lines, and names
          are finalised and cannot be changed.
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

      {/* PER SQ FT */}

      <section className="rounded-xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-gray-200 px-5 py-4 dark:border-zinc-800">
          <h3 className="font-semibold text-gray-950 dark:text-zinc-100">
            Per Sq Ft
          </h3>

          <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">
            Quote a price per sq ft for areas like floors or sections — each
            line becomes a BOQ budget when the estimate is converted.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="w-14 px-5 py-3">#</th>
                <th className="px-3 py-3">Description</th>
                <th className="w-40 px-3 py-3">Area (sq ft)</th>
                <th className="w-44 px-3 py-3">Rate (₹/sq ft)</th>
                <th className="w-44 px-3 py-3 text-right">Amount (₹)</th>
                <th className="w-12 px-3 py-3" />
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
              {sqftRows.map((row) => (
                <SqftRow
                  key={row.id}
                  row={row}
                  locked={locked}
                  removingDisabled={locked || busy}
                  onSave={persistSqftRow}
                  onRemove={() => setDeleteTarget(row)}
                />
              ))}
            </tbody>

            <tfoot>
              <tr className="border-t-2 border-gray-200 dark:border-zinc-700">
                <td className="px-5 py-4" />

                <td className="px-3 py-4 text-sm font-bold text-gray-950 dark:text-zinc-100">
                  Sq Ft Subtotal
                </td>

                <td className="px-3 py-4" />

                <td className="px-3 py-4" />

                <td className="px-3 py-4 text-right text-sm font-bold text-gray-950 dark:text-zinc-100">
                  {currency(sqftTotal)}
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
              onClick={handleAddSqft}
              disabled={busy}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50 dark:text-blue-400"
            >
              <span className="text-base leading-none">+</span>
              Add Sq Ft Line
            </button>
          </div>
        )}
      </section>

      {convertOpen && (
        <ConvertModal
          estimate={estimate}
          onClose={() => setConvertOpen(false)}
        />
      )}

      {/* DELETE SQ FT CONFIRMATION */}

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) cancelDeleteSqft()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Sq Ft Line</AlertDialogTitle>

            <AlertDialogDescription>
              Are you sure you want to delete the sq-ft line{" "}
              <span className="font-semibold">
                {deleteTarget?.description ?? ""}
              </span>
              ? Its amount ({currency(deleteTarget?.amount ?? 0)}) will be
              dropped from the estimate total. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDeleteSqft}>
              Cancel
            </AlertDialogCancel>

            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                deleteTarget && handleRemoveSqft(deleteTarget.id)
              }
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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

type SqftRowProps = {
  row: EstimateSqftEntry
  locked: boolean
  removingDisabled: boolean
  onSave: (
    entryId: string,
    patch: Partial<
      Pick<EstimateSqftEntry, "description" | "area_sqft" | "rate_per_sqft">
    >
  ) => Promise<boolean>
  onRemove: () => void
}

function SqftRow({
  row,
  locked,
  removingDisabled,
  onSave,
  onRemove,
}: SqftRowProps) {
  const [description, setDescription] = useState(row.description)
  const [area, setArea] = useState(String(row.area_sqft))
  const [rate, setRate] = useState(String(row.rate_per_sqft))

  const amountValue = Number(area || 0) * Number(rate || 0)

  function handleDescriptionBlur() {
    const trimmed = description.trim()

    if (trimmed && trimmed !== row.description) {
      onSave(row.id, { description: trimmed })
    } else {
      setDescription(row.description)
    }
  }

  function handleAreaBlur() {
    const value = Number(area)

    if (Number.isFinite(value) && value > 0 && value !== Number(row.area_sqft)) {
      onSave(row.id, { area_sqft: value })
    } else {
      setArea(String(row.area_sqft))
    }
  }

  function handleRateBlur() {
    const value = Number(rate)

    if (
      Number.isFinite(value) &&
      value >= 0 &&
      value !== Number(row.rate_per_sqft)
    ) {
      onSave(row.id, { rate_per_sqft: value })
    } else {
      setRate(String(row.rate_per_sqft))
    }
  }

  return (
    <tr className="hover:bg-gray-50/60 dark:hover:bg-zinc-800/40">
      <td className="px-5 py-3 text-sm text-gray-400">{row.item_number}</td>

      <td className="px-3 py-3">
        <input
          type="text"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          onBlur={handleDescriptionBlur}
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
          min={0.01}
          step="any"
          value={area}
          onChange={(event) => setArea(event.target.value)}
          onBlur={handleAreaBlur}
          disabled={locked}
          className={`h-8 w-full rounded-lg border bg-transparent px-2.5 text-right text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:text-zinc-100 dark:focus:ring-blue-900 ${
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
          step="any"
          value={rate}
          onChange={(event) => setRate(event.target.value)}
          onBlur={handleRateBlur}
          disabled={locked}
          className={`h-8 w-full rounded-lg border bg-transparent px-2.5 text-right text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:text-zinc-100 dark:focus:ring-blue-900 ${
            locked
              ? "border-transparent text-gray-600 dark:text-zinc-400"
              : "border-gray-300 dark:border-zinc-700"
          }`}
        />
      </td>

      <td className="px-3 py-3 text-right text-sm font-semibold text-gray-900 dark:text-zinc-100">
        {currency(amountValue)}
      </td>

      <td className="px-3 py-3 text-right">
        {!locked && (
          <button
            type="button"
            onClick={onRemove}
            disabled={removingDisabled}
            title="Remove sq-ft line"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-red-950/40"
          >
            <IconTrash className="h-4 w-4" />
          </button>
        )}
      </td>
    </tr>
  )
}