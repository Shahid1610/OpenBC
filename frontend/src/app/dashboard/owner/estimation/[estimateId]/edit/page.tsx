import Link from "next/link"

import {
  getEstimateById,
  getEstimateFormData,
} from "../../actions"

import EstimateEditForm from "./estimate-edit-form"

type Props = {
  params: Promise<{
    estimateId: string
  }>
}

export default async function EditEstimatePage({
  params,
}: Props) {
  const { estimateId } = await params

  const [estimateResult, formDataResult] =
    await Promise.all([
      getEstimateById(estimateId),
      getEstimateFormData(),
    ])

  const estimate = estimateResult.data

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
            {estimateResult.error ??
              "Estimate not found."}
          </p>
        </div>
      </div>
    )
  }

  if (formDataResult.error) {
    return (
      <div className="p-6">
        <Link
          href={`/dashboard/owner/estimation/${estimate.id}`}
          className="text-sm text-gray-500 hover:text-gray-900"
        >
          ← Back to Estimate
        </Link>

        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5">
          <h2 className="font-semibold text-red-800">
            Unable to load form data
          </h2>

          <p className="mt-1 text-sm text-red-700">
            {formDataResult.error}
          </p>
        </div>
      </div>
    )
  }

  if (estimate.status !== "draft") {
    return (
      <div className="p-6">
        <Link
          href={`/dashboard/owner/estimation/${estimate.id}`}
          className="text-sm text-gray-500 hover:text-gray-900"
        >
          ← Back to Estimate
        </Link>

        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-800">
            Estimate cannot be edited
          </h2>

          <p className="mt-1 text-sm text-amber-700">
            Only draft estimates can be edited.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mx-auto max-w-6xl">

        <Link
          href={`/dashboard/owner/estimation/${estimate.id}`}
          className="text-sm text-gray-500 hover:text-gray-900"
        >
          ← Back to Estimate
        </Link>

        <div className="mt-4">
          <h1 className="text-2xl font-semibold">
            Edit Estimate
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            {estimate.estimate_number}
          </p>
        </div>

        <div className="mt-6">
          <EstimateEditForm
            estimate={estimate}
            clients={formDataResult.clients}
            materials={formDataResult.materials}
          />
        </div>

      </div>
    </div>
  )
}