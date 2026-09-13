"use client"


import {
  useMemo,
  useState,
} from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import {
  createEstimate,
  type EstimateListItem,
} from "./actions"

type Props = {
  estimates: EstimateListItem[]
}

const projectTypes = [
  "Residential",
  "Commercial",
  "Industrial",
  "Renovation",
  "Infrastructure",
  "Other",
]

function formatLakhs(
  value: number
) {
  const amount =
    Number(value || 0)

  if (amount === 0) {
    return "₹0"
  }

  return `₹${(
    amount / 100000
  ).toFixed(2)}L`
}

function formatDate(
  value: string
) {
  return new Intl.DateTimeFormat(
    "en-CA",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).format(new Date(value))
}

function initials(
  title: string
) {
  const words =
    title
      .trim()
      .split(/\s+/)
      .filter(Boolean)

  if (words.length === 0) {
    return "E"
  }

  if (words.length === 1) {
    return words[0]
      .slice(0, 2)
      .toUpperCase()
  }

  return (
    words[0][0] +
    words[1][0]
  ).toUpperCase()
}

function statusLabel(
  status: EstimateListItem["status"]
) {
  switch (status) {
    case "shared":
      return "Shared with Client"

    case "confirmed":
      return "Confirmed"

    case "converted":
      return "Project"

    default:
      return "Draft"
  }
}

function statusClass(
  status: EstimateListItem["status"]
) {
  switch (status) {
    case "shared":
      return "bg-blue-100 text-blue-700"

    case "confirmed":
      return "bg-amber-100 text-amber-700"

    case "converted":
      return "bg-purple-100 text-purple-700"

    default:
      return "bg-emerald-100 text-emerald-700"
  }
}

export default function EstimationList({
  estimates,
}: Props) {
  const router = useRouter()

  const [isOpen, setIsOpen] =
    useState(false)

  const [title, setTitle] =
    useState("")

  const [
    clientName,
    setClientName,
  ] = useState("")

  const [
    requestedBy,
    setRequestedBy,
  ] = useState("")

  const [
    projectType,
    setProjectType,
  ] = useState("Residential")

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState("")

  const sortedEstimates =
    useMemo(() => {
      return [...estimates]
    }, [estimates])

  function closeModal() {
    if (saving) {
      return
    }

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

  async function handleCreateDraft(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()
    setError("")

    if (!title.trim()) {
      setError(
        "Estimate title is required."
      )
      return
    }

    if (!clientName.trim()) {
      setError(
        "Client / Company is required."
      )
      return
    }

    setSaving(true)

    const result =
      await createEstimate({
        title:
          title.trim(),

        client_id: null,

        client_name:
          clientName.trim(),

        requested_by:
          requestedBy.trim() ||
          null,

        project_type:
          projectType.trim() ||
          null,

        notes: null,

        items: [],
      })

    setSaving(false)

    if (
      !result.success ||
      !result.estimateId
    ) {
      setError(
        result.error ??
          "Unable to create estimate."
      )
      return
    }

    setIsOpen(false)
    resetForm()

    router.push(
      `/dashboard/owner/estimation/${result.estimateId}`
    )
    router.refresh()
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-950">
              Estimates
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Company-wide quotations &amp; BOQ drafting before project kick-off
            </p>
          </div>

          <button
            type="button"
            onClick={openModal}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <span className="mr-2 text-lg leading-none">
              +
            </span>
            New Estimate
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px]">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr className="text-left text-xs font-medium uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3">
                    Estimate
                  </th>

                  <th className="px-4 py-3">
                    Client / Lead
                  </th>

                  <th className="px-4 py-3">
                    Type
                  </th>

                  <th className="px-4 py-3">
                    Items
                  </th>

                  <th className="px-4 py-3">
                    Total
                  </th>

                  <th className="px-4 py-3">
                    Date
                  </th>

                  <th className="px-4 py-3">
                    Status
                  </th>

                  <th className="w-20 px-4 py-3" />
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-200">
                {sortedEstimates.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-6 py-14 text-center text-sm text-gray-500"
                    >
                      No estimates yet.
                    </td>
                  </tr>
                ) : (
                  sortedEstimates.map(
                    (estimate) => (
                      <tr
                        key={estimate.id}
                        className="hover:bg-gray-50/70"
                      >
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-sm font-semibold text-white">
                              {initials(
                                estimate.title
                              )}
                            </div>

                            <div className="max-w-[330px]">
                              <div className="text-sm font-medium leading-5 text-gray-950">
                                {
                                  estimate.title
                                }
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <div className="text-sm font-medium text-gray-950">
                            {
                              estimate.client_name
                            }
                          </div>

                          {estimate.requested_by && (
                            <div className="mt-1 text-xs text-gray-500">
                              {
                                estimate.requested_by
                              }
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-4">
                          <span className="inline-flex rounded bg-gray-100 px-2 py-1 text-xs text-gray-600">
                            {estimate.project_type ||
                              "—"}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-950">
                          <div>
                            {estimate.item_count}
                          </div>
                          <div>
                            {estimate.item_count ===
                            1
                              ? "item"
                              : "items"}
                          </div>
                        </td>

                        <td className="px-4 py-4 text-sm font-semibold text-gray-950">
                          {formatLakhs(
                            Number(
                              estimate.total_amount ??
                                0
                            )
                          )}
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-500">
                          {formatDate(
                            estimate.created_at
                          )}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex max-w-[110px] rounded-full px-3 py-1 text-xs font-medium ${statusClass(
                              estimate.status
                            )}`}
                          >
                            {statusLabel(
                              estimate.status
                            )}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-right">
                          <Link
                            href={`/dashboard/owner/estimation/${estimate.id}`}
                            className="text-sm font-medium text-blue-600 hover:text-blue-700"
                          >
                            Open
                          </Link>
                        </td>
                      </tr>
                    )
                  )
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
            if (
              event.target ===
              event.currentTarget
            ) {
              closeModal()
            }
          }}
        >
          <div className="w-full max-w-[560px] overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-6 py-5">
              <h2 className="text-lg font-semibold text-gray-900">
                New Estimate
              </h2>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="flex h-8 w-8 items-center justify-center rounded-md text-2xl leading-none text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={
                handleCreateDraft
              }
              className="px-6 py-6"
            >
              {error && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-800">
                  Estimate Title *
                </label>

                <input
                  value={title}
                  onChange={(event) =>
                    setTitle(
                      event.target
                        .value
                    )
                  }
                  placeholder="e.g. Oakwood Villa — New Construction Quotation"
                  className="h-11 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  autoFocus
                />
              </div>

              <div className="mt-4">
                <label className="mb-2 block text-sm font-medium text-gray-800">
                  Client / Company
                </label>

                <input
                  value={
                    clientName
                  }
                  onChange={(event) =>
                    setClientName(
                      event.target
                        .value
                    )
                  }
                  placeholder="Client or developer"
                  className="h-11 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-800">
                    Lead / Requested By
                  </label>

                  <input
                    value={
                      requestedBy
                    }
                    onChange={(
                      event
                    ) =>
                      setRequestedBy(
                        event.target
                          .value
                      )
                    }
                    placeholder="Who asked for the quote"
                    className="h-11 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-800">
                    Project Type
                  </label>

                  <select
                    value={
                      projectType
                    }
                    onChange={(
                      event
                    ) =>
                      setProjectType(
                        event.target
                          .value
                      )
                    }
                    className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    {projectTypes.map(
                      (type) => (
                        <option
                          key={type}
                          value={type}
                        >
                          {type}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="mt-9 flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={
                    closeModal
                  }
                  disabled={
                    saving
                  }
                  className="h-10 rounded-lg border border-gray-300 bg-gray-50 px-5 text-sm font-medium text-gray-900 hover:bg-gray-100 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    saving ||
                    !title.trim() ||
                    !clientName.trim()
                  }
                  className="h-10 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
                >
                  {saving
                    ? "Creating..."
                    : "Create Draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
