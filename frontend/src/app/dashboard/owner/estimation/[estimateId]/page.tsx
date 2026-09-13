import Link from "next/link"

import {
  getEstimateById,
  type EstimateStatus,
} from "../actions"

import EstimateActions from "./estimate-actions"
import DownloadEstimatePdf from "./download-estimate-pdf"
import EstimateItems from "./estimate-items"

type Props = {
  params: Promise<{
    estimateId: string
  }>
}

function currency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value || 0)
}

function formatDate(value: string | null) {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date)
}

function statusClass(status: EstimateStatus) {
  switch (status) {
    case "draft":
      return "bg-gray-100 text-gray-700"

    case "shared":
      return "bg-blue-50 text-blue-700"

    case "confirmed":
      return "bg-emerald-50 text-emerald-700"

    case "converted":
      return "bg-purple-50 text-purple-700"

    default:
      return "bg-gray-100 text-gray-700"
  }
}

export default async function EstimateDetailPage({
  params,
}: Props) {
  const { estimateId } = await params

  const {
    data: estimate,
    error,
  } = await getEstimateById(estimateId)

  if (!estimate) {
    return (
      <div className="p-6">
        <Link
          href="/dashboard/owner/estimation"
          className="text-sm text-gray-500 hover:text-gray-900"
        >
          ← Back to Estimation
        </Link>

        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5">
          <h2 className="font-semibold text-red-800">
            Unable to load estimate
          </h2>

          <p className="mt-1 text-sm text-red-700">
            {error ?? "Estimate not found."}
          </p>
        </div>
      </div>
    )
  }

  const locked =
    estimate.status === "confirmed" ||
    estimate.status === "converted"

  return (
    <div className="p-6">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* HEADER */}

        <div>
          <Link
            href="/dashboard/owner/estimation"
            className="text-sm text-gray-500 hover:text-gray-900"
          >
            ← Back to Estimation
          </Link>

          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">

            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold">
                  {estimate.estimate_number || "Estimate"}
                </h1>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${statusClass(
                    estimate.status
                  )}`}
                >
                  {estimate.status}
                </span>
              </div>

              <p className="mt-2 text-lg font-medium text-gray-800">
                {estimate.title}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {estimate.client_name}
              </p>
            </div>

            <div className="flex flex-wrap items-start gap-2">

              {estimate.status === "draft" && (
                <Link
                  href={`/dashboard/owner/estimation/${estimate.id}/edit`}
                  className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-50"
                >
                  Edit Estimate
                </Link>
              )}

              <DownloadEstimatePdf
                estimate={estimate}
              />

              <EstimateActions
                estimateId={estimate.id}
                status={estimate.status}
                title={estimate.title}
                projectType={estimate.project_type}
                totalAmount={estimate.total_amount}
              />

              {estimate.status === "converted" &&
                estimate.converted_project_id && (
                  <Link
                    href={`/dashboard/owner/projects/${estimate.converted_project_id}`}
                    className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
                  >
                    View Project
                  </Link>
                )}
            </div>
          </div>
        </div>

        {/* LOCK */}

        {locked && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-medium text-amber-800">
              🔒 This estimate is locked.
            </p>

            <p className="mt-1 text-sm text-amber-700">
              Confirmed or converted estimate items cannot be changed.
            </p>
          </div>
        )}

        {/* INFORMATION */}

        <div className="grid gap-6 lg:grid-cols-3">

          <section className="rounded-xl border bg-white p-5 lg:col-span-2">
            <h2 className="font-semibold">
              Estimate Information
            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">

              <Info
                label="Estimate Title"
                value={estimate.title}
              />

              <Info
                label="Client"
                value={estimate.client_name}
              />

              <Info
                label="Requested By"
                value={estimate.requested_by || "—"}
              />

              <Info
                label="Project Type"
                value={estimate.project_type || "—"}
              />

              <Info
                label="Created Date"
                value={formatDate(estimate.created_at)}
              />

              <Info
                label="Shared Date"
                value={formatDate(estimate.shared_at)}
              />

              <Info
                label="Confirmed Date"
                value={formatDate(estimate.confirmed_at)}
              />

              <Info
                label="Estimate Status"
                value={estimate.status}
              />

            </div>
          </section>

          {/* WORKFLOW */}

          <section className="rounded-xl border bg-white p-5">
            <h2 className="font-semibold">
              Workflow
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Estimate lifecycle
            </p>

            <div className="mt-5 space-y-3">

              <Workflow
                label="Draft"
                active={[
                  "draft",
                  "shared",
                  "confirmed",
                  "converted",
                ].includes(estimate.status)}
              />

              <Workflow
                label="Shared"
                active={[
                  "shared",
                  "confirmed",
                  "converted",
                ].includes(estimate.status)}
              />

              <Workflow
                label="Converted"
                active={
                  estimate.status === "converted"
                }
              />

            </div>
          </section>

        </div>

        {/* BOQ ITEMS */}

        <EstimateItems
          estimateId={estimate.id}
          estimateNumber={estimate.estimate_number}
          status={estimate.status}
          items={estimate.items}
        />

        {/* NOTES + TOTAL */}

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">

          <section className="rounded-xl border bg-white p-5">
            <h2 className="font-semibold">
              Notes
            </h2>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-600">
              {estimate.notes || "No notes added."}
            </p>
          </section>

          <section className="rounded-xl border bg-white p-5">
            <p className="text-sm text-gray-500">
              Total Estimate Amount
            </p>

            <p className="mt-2 text-2xl font-bold text-gray-900">
              {currency(estimate.total_amount)}
            </p>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              Calculated automatically from estimate item quantity × rate.
            </p>
          </section>

        </div>

        {/* CONVERSION */}

        {estimate.converted_project_id && (
          <section className="rounded-xl border bg-white p-5">
            <h2 className="font-semibold">
              Project Conversion
            </h2>

            <p className="mt-2 text-sm text-gray-600">
              This estimate has been converted into a project.
            </p>

            <Link
              href={`/dashboard/owner/projects/${estimate.converted_project_id}`}
              className="mt-4 inline-flex rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-50"
            >
              Open Converted Project →
            </Link>
          </section>
        )}

      </div>
    </div>
  )
}

function Info({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-gray-400">
        {label}
      </p>

      <p className="mt-1 text-sm font-medium capitalize">
        {value}
      </p>
    </div>
  )
}

function Workflow({
  label,
  active,
}: {
  label: string
  active: boolean
}) {
  return (
    <div className="flex items-center gap-3">

      <div
        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
          active
            ? "bg-black text-white"
            : "bg-gray-100 text-gray-400"
        }`}
      >
        {active ? "✓" : ""}
      </div>

      <span
        className={
          active
            ? "text-sm font-medium"
            : "text-sm text-gray-400"
        }
      >
        {label}
      </span>

    </div>
  )
}