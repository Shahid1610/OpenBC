"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  IconPlus,
  IconEye,
  IconX,
} from "@tabler/icons-react"

import {
  createEstimate,
  type EstimateListItem,
} from "./actions"
import {
  ESTIMATE_STATUS_CLASSES,
  ESTIMATE_STATUS_LABELS,
  PROJECT_TYPES,
  formatDate,
  formatLakhs,
  initials,
} from "./constants"

type Props = {
  estimates: EstimateListItem[]
}

export default function EstimationList({ estimates }: Props) {
  const router = useRouter()

  const [isOpen, setIsOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [clientName, setClientName] = useState("")
  const [requestedBy, setRequestedBy] = useState("")
  const [projectType, setProjectType] = useState("Residential")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  function closeModal() {
    if (saving) return
    setIsOpen(false)
    setError("")
  }

  function resetForm() {
    setTitle("")
    setClientName("")
    setRequestedBy("")
    setProjectType("Residential")
    setError("")
  }

  function openModal() {
    resetForm()
    setIsOpen(true)
  }

  async function handleCreateDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")

    if (!title.trim()) {
      setError("Estimate title is required.")
      return
    }

    if (!clientName.trim()) {
      setError("Client / Company is required.")
      return
    }

    setSaving(true)

    const result = await createEstimate({
      title: title.trim(),
      client_name: clientName.trim(),
      requested_by: requestedBy.trim() || undefined,
      project_type: projectType.trim() || undefined,
    })

    setSaving(false)

    if (!result.success || !result.estimateId) {
      setError(result.error ?? "Unable to create estimate.")
      return
    }

    setIsOpen(false)
    resetForm()

    router.push(`/dashboard/owner/estimation/${result.estimateId}`)
    router.refresh()
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-zinc-100">
              Estimates
            </h1>

            <p className="mt-1 text-sm text-gray-500 dark:text-zinc-400">
              Company-wide quotations at category level — approved before project kick-off
            </p>
          </div>

          <button
            type="button"
            onClick={openModal}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <IconPlus className="h-4 w-4" />
            New Estimate
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px]">
              <thead className="border-b border-gray-200 bg-gray-50 dark:border-zinc-800 dark:bg-zinc-900">
                <tr className="text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-zinc-400">
                  <th className="px-4 py-3">Estimate</th>
                  <th className="px-4 py-3">Client / Lead</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Categories</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="w-20 px-4 py-3" />
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-200 dark:divide-zinc-800">
                {estimates.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-6 py-14 text-center text-sm text-gray-500 dark:text-zinc-400"
                    >
                      No estimates yet.
                    </td>
                  </tr>
                ) : (
                  estimates.map((estimate) => (
                    <tr
                      key={estimate.id}
                      className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40"
                    >
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-sm font-semibold text-white">
                            {initials(estimate.title)}
                          </div>

                          <div className="max-w-[330px]">
                            <div className="text-sm font-medium leading-5 text-gray-950 dark:text-zinc-100">
                              {estimate.title}
                            </div>
                            <div className="mt-0.5 text-xs text-gray-400 dark:text-zinc-500">
                              {estimate.estimate_number ?? "—"}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="text-sm font-medium text-gray-950 dark:text-zinc-100">
                          {estimate.client_name}
                        </div>

                        {estimate.requested_by && (
                          <div className="mt-0.5 text-xs text-blue-600 dark:text-blue-400">
                            {estimate.requested_by}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span className="inline-flex rounded bg-gray-100 px-2 py-1 text-xs text-gray-600 dark:bg-zinc-800 dark:text-zinc-400">
                          {estimate.project_type || "—"}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-sm text-gray-600 dark:text-zinc-400">
                        {estimate.category_filled}/{estimate.category_total} categories
                      </td>

                      <td className="px-4 py-4 text-sm font-semibold text-gray-950 dark:text-zinc-100">
                        {formatLakhs(estimate.total_amount)}
                      </td>

                      <td className="px-4 py-4 text-sm text-gray-500 dark:text-zinc-400">
                        {formatDate(estimate.created_at)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${ESTIMATE_STATUS_CLASSES[estimate.status]}`}
                        >
                          {ESTIMATE_STATUS_LABELS[estimate.status]}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <Link
                          href={`/dashboard/owner/estimation/${estimate.id}`}
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
                        >
                          <IconEye className="h-4 w-4" />
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal()
            }
          }}
        >
          <div className="w-full max-w-[560px] overflow-hidden rounded-xl bg-white shadow-2xl dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-5 dark:border-zinc-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-zinc-100">
                New Estimate
              </h2>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="flex h-8 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:hover:bg-zinc-800"
                aria-label="Close"
              >
                <IconX className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDraft} className="px-6 py-6">
              {error && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-800 dark:text-zinc-300">
                  Estimate Title *
                </label>

                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Oakwood Villa — New Construction Quotation"
                  className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:text-zinc-100"
                  autoFocus
                />
              </div>

              <div className="mt-4">
                <label className="mb-2 block text-sm font-medium text-gray-800 dark:text-zinc-300">
                  Client / Company
                </label>

                <input
                  value={clientName}
                  onChange={(event) => setClientName(event.target.value)}
                  placeholder="Client or developer"
                  className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:text-zinc-100"
                />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-800 dark:text-zinc-300">
                    Lead / Requested By
                  </label>

                  <input
                    value={requestedBy}
                    onChange={(event) => setRequestedBy(event.target.value)}
                    placeholder="Who asked for the quote"
                    className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-800 dark:text-zinc-300">
                    Project Type
                  </label>

                  <select
                    value={projectType}
                    onChange={(event) => setProjectType(event.target.value)}
                    className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {PROJECT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-9 flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="h-10 rounded-lg border border-gray-300 bg-gray-50 px-5 text-sm font-medium text-gray-900 hover:bg-gray-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || !title.trim() || !clientName.trim()}
                  className="h-10 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300 dark:disabled:bg-blue-900"
                >
                  {saving ? "Creating..." : "Create Draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}