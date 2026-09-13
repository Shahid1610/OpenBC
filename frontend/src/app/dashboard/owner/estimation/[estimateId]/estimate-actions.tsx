"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import {
  changeEstimateStatus,
  convertEstimate,
  type EstimateStatus,
} from "../actions"

type Props = {
  estimateId: string
  status: EstimateStatus
  title: string
  projectType: string | null
  totalAmount: number
}

export default function EstimateActions({
  estimateId,
  status,
  title,
  projectType,
  totalAmount,
}: Props) {
  const router = useRouter()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // =========================================================
  // DRAFT -> SHARED
  // =========================================================

  async function handleShare() {
    setLoading(true)
    setError("")

    const result = await changeEstimateStatus(
      estimateId,
      "shared"
    )

    setLoading(false)

    if (!result.success) {
      setError(
        result.error ??
          "Unable to share estimate."
      )
      return
    }

    router.refresh()
  }

  // =========================================================
  // SHARED -> DRAFT
  // =========================================================

  async function handleRevise() {
    const shouldRevise = window.confirm(
      "Move this shared estimate back to Draft so you can edit it?"
    )

    if (!shouldRevise) return

    setLoading(true)
    setError("")

    const result = await changeEstimateStatus(
      estimateId,
      "draft"
    )

    setLoading(false)

    if (!result.success) {
      setError(
        result.error ??
          "Unable to revise estimate."
      )
      return
    }

    router.refresh()
  }

  // =========================================================
  // SHARED -> CONFIRMED -> AUTO CONVERT PROJECT
  // =========================================================

  async function handleConfirm() {
    const shouldConfirm = window.confirm(
      "Confirm this estimate? A project will be created automatically."
    )

    if (!shouldConfirm) return

    setLoading(true)
    setError("")

    // ---------------------------------------------------------
    // STEP 1: SHARED -> CONFIRMED
    // ---------------------------------------------------------

    const confirmResult =
      await changeEstimateStatus(
        estimateId,
        "confirmed"
      )

    if (!confirmResult.success) {
      setLoading(false)

      setError(
        confirmResult.error ??
          "Unable to confirm estimate."
      )

      return
    }

    // ---------------------------------------------------------
    // STEP 2: CONFIRMED -> CREATE PROJECT
    // ---------------------------------------------------------

    const convertResult =
      await convertEstimate(
        estimateId,
        {
          name: title,

          project_type:
            projectType || null,

          budget:
            Number(totalAmount),

          manager_name:
            null,

          floor_count:
            null,

          labour_model:
            null,
        }
      )

    setLoading(false)

    if (
      !convertResult.success ||
      !convertResult.projectId
    ) {
      setError(
        convertResult.error ??
          "Estimate confirmed, but project creation failed."
      )

      router.refresh()
      return
    }

    // ---------------------------------------------------------
    // STEP 3: OPEN CREATED PROJECT
    // ---------------------------------------------------------

    router.push(
      `/dashboard/owner/projects/${convertResult.projectId}`
    )

    router.refresh()
  }

  // =========================================================
  // RETRY CONVERSION
  // Only useful if confirmation succeeded but conversion failed
  // =========================================================

  async function handleRetryConvert() {
    setLoading(true)
    setError("")

    const convertResult =
      await convertEstimate(
        estimateId,
        {
          name: title,

          project_type:
            projectType || null,

          budget:
            Number(totalAmount),

          manager_name:
            null,

          floor_count:
            null,

          labour_model:
            null,
        }
      )

    setLoading(false)

    if (
      !convertResult.success ||
      !convertResult.projectId
    ) {
      setError(
        convertResult.error ??
          "Unable to create project."
      )

      return
    }

    router.push(
      `/dashboard/owner/projects/${convertResult.projectId}`
    )

    router.refresh()
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">

        {/* =====================================================
            DRAFT
        ===================================================== */}

        {status === "draft" && (
          <button
            type="button"
            onClick={handleShare}
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? "Sharing..."
              : "Share Estimate"}
          </button>
        )}

        {/* =====================================================
            SHARED
        ===================================================== */}

        {status === "shared" && (
          <>
            <button
              type="button"
              onClick={handleRevise}
              disabled={loading}
              className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Updating..."
                : "Revise Estimate"}
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              disabled={loading}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Creating Project..."
                : "Confirm Estimate"}
            </button>
          </>
        )}

        {/* =====================================================
            CONFIRMED
            Normally this status is very temporary because
            project gets created automatically.

            If project creation failed, owner can retry.
        ===================================================== */}

        {status === "confirmed" && (
          <button
            type="button"
            onClick={handleRetryConvert}
            disabled={loading}
            className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? "Creating Project..."
              : "Retry Project Creation"}
          </button>
        )}

        {/* =====================================================
            CONVERTED
        ===================================================== */}

        {status === "converted" && (
          <span className="inline-flex items-center rounded-lg bg-purple-50 px-4 py-2 text-sm font-medium text-purple-700">
            Converted
          </span>
        )}

      </div>

      {/* ERROR */}

      {error && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-700">
            {error}
          </p>
        </div>
      )}
    </>
  )
}