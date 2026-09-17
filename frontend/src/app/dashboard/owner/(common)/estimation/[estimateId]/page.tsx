import Link from "next/link"

import { getEstimateById } from "../actions"

import EstimateDetail from "./estimate-detail"

type Props = {
  params: Promise<{
    estimateId: string
  }>
}

export default async function EstimateDetailPage({ params }: Props) {
  const { estimateId } = await params

  const { data: estimate, error } = await getEstimateById(estimateId)

  if (!estimate) {
    return (
      <div className="p-6">
        <Link
          href="/dashboard/owner/estimation"
          className="text-sm text-gray-500 hover:text-gray-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          ← Back to Estimation
        </Link>

        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 dark:border-red-900 dark:bg-red-950/40">
          <h2 className="font-semibold text-red-800 dark:text-red-300">
            Unable to load estimate
          </h2>

          <p className="mt-1 text-sm text-red-700 dark:text-red-400">
            {error ?? "Estimate not found."}
          </p>
        </div>
      </div>
    )
  }

  return <EstimateDetail estimate={estimate} />
}