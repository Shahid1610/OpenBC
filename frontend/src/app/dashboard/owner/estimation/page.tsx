import EstimationList from "./estimation-list"
import { getEstimates } from "./actions"

export default async function EstimationPage() {
  const { data, error } = await getEstimates()

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5">
          <h2 className="font-semibold text-red-800">
            Unable to load estimates
          </h2>

          <p className="mt-1 text-sm text-red-700">
            {error}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <EstimationList estimates={data} />
    </div>
  )
}