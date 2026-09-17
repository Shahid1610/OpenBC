"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  IconX,
  IconCheck,
} from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { convertEstimate, type EstimateDetail } from "../actions"
import {
  LABOUR_MODEL_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  PROJECT_TYPES,
} from "../constants"

type Props = {
  estimate: EstimateDetail
  onClose: () => void
}

export default function ConvertModal({ estimate, onClose }: Props) {
  const router = useRouter()

  const [name, setName] = useState(estimate.title ?? "")
  const [projectType, setProjectType] = useState(
    estimate.project_type ?? "Residential"
  )
  const [status, setStatus] = useState("planning")
  const [address, setAddress] = useState("")
  const [managerName, setManagerName] = useState("")
  const [budget, setBudget] = useState(String(estimate.total_amount || ""))
  const [floorCount, setFloorCount] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [labourModel, setLabourModel] = useState("")

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  function closeModal() {
    if (saving) return
    onClose()
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")

    if (!name.trim()) {
      setError("Project name is required.")
      return
    }

    if (!labourModel) {
      setError("Select a labour model.")
      return
    }

    setSaving(true)

    const result = await convertEstimate(estimate.id, {
      name: name.trim(),
      project_type: projectType.trim() || undefined,
      status: status as "planning",
      address: address.trim() || undefined,
      manager_name: managerName.trim() || undefined,
      budget: budget ? Number(budget) : undefined,
      floor_count: floorCount ? Number(floorCount) : undefined,
      start_date: startDate || undefined,
      target_completion_date: endDate || undefined,
      labour_model: labourModel as "direct_workers",
    })

    setSaving(false)

    if (!result.success || !result.projectId) {
      setError(result.error ?? "Unable to convert estimate.")
      return
    }

    onClose()
    router.push(`/dashboard/owner/projects/${result.projectId}/overview`)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          closeModal()
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[720px] flex-col overflow-hidden rounded-xl bg-white shadow-2xl dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-5 dark:border-zinc-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-zinc-100">
            Convert Estimate to Project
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

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-6"
        >
          <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
            Creating project from confirmed estimate for{" "}
            <span className="font-semibold">{estimate.client_name}</span>.
            Fields are pre-filled from the estimate — adjust if needed.
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Project Name <span className="text-red-500">*</span>
              </label>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Skyline Tower Residences"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Client
              </label>
              <Input
                value={estimate.client_name ?? ""}
                disabled
                readOnly
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Type
              </label>
              <select
                value={projectType}
                onChange={(event) => setProjectType(event.target.value)}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/50 dark:bg-zinc-950"
              >
                {PROJECT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Status
              </label>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/50 dark:bg-zinc-950"
              >
                {PROJECT_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Location
              </label>
              <Input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Project site address"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Manager
              </label>
              <Input
                value={managerName}
                onChange={(event) => setManagerName(event.target.value)}
                placeholder="Project manager name"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Budget (₹)
              </label>
              <Input
                type="number"
                min={0}
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
                placeholder="0"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Floor Count
              </label>
              <Input
                type="number"
                min={0}
                step={1}
                value={floorCount}
                onChange={(event) => setFloorCount(event.target.value)}
                placeholder="e.g. 12"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                Start Date
              </label>
              <Input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
                End Date
              </label>
              <Input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </div>
          </div>

          <div className="mt-6">
            <label className="text-sm font-medium text-gray-800 dark:text-zinc-300">
              Labour Model <span className="text-red-500">*</span>
            </label>

            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              {LABOUR_MODEL_OPTIONS.map((option) => {
                const selected = labourModel === option.value

                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setLabourModel(option.value)}
                    className={`rounded-lg border p-3 text-left transition ${
                      selected
                        ? "border-blue-500 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/40"
                        : "border-gray-200 hover:border-gray-300 dark:border-zinc-700"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-gray-900 dark:text-zinc-100">
                        {option.label}
                      </span>

                      {selected && (
                        <IconCheck className="h-4 w-4 text-blue-600" />
                      )}
                    </div>

                    <p className="mt-1.5 text-xs leading-4 text-gray-500 dark:text-zinc-400">
                      {option.description}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-8 flex justify-end gap-2 border-t border-gray-200 pt-4 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              onClick={closeModal}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Create Project"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}