"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import {
  addEstimateItem,
  updateEstimateItem,
  deleteEstimateItem,
  type EstimateCategory,
  type EstimateDetailItem,
  type EstimateStatus,
} from "../actions"

type Props = {
  estimateId: string
  estimateNumber: string | null
  status: EstimateStatus
  items: EstimateDetailItem[]
}

type ModalMode = "add" | "edit"

type ItemFormState = {
  description: string
  unit: string
  category: EstimateCategory
  quantity: string
  rate: string
}

const emptyForm: ItemFormState = {
  description: "",
  unit: "",
  category: "material",
  quantity: "1",
  rate: "0",
}

const categories: {
  value: EstimateCategory
  label: string
}[] = [
  { value: "material", label: "Material" },
  { value: "labour", label: "Labour" },
  { value: "equipment", label: "Equipment" },
  {
    value: "subcontractor",
    label: "Subcontractor",
  },
  { value: "other", label: "Other" },
]

const units = [
  "Nos",
  "Kg",
  "Bag",
  "Ton",
  "Sq.ft",
  "Sq.m",
  "Cft",
  "Cum",
  "Meter",
  "Litre",
  "Day",
  "Hour",
  "LS",
]

function currency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value || 0)
}

export default function EstimateItems({
  estimateId,
  estimateNumber,
  status,
  items,
}: Props) {
  const router = useRouter()

  const editable = status === "draft"

  const [showModal, setShowModal] =
    useState(false)

  const [modalMode, setModalMode] =
    useState<ModalMode>("add")

  const [editingItemId, setEditingItemId] =
    useState<string | null>(null)

  const [form, setForm] =
    useState<ItemFormState>(emptyForm)

  const [saving, setSaving] =
    useState(false)

  const [deletingId, setDeletingId] =
    useState<string | null>(null)

  const [error, setError] =
    useState("")

  function openAddModal() {
    setError("")
    setModalMode("add")
    setEditingItemId(null)
    setForm(emptyForm)
    setShowModal(true)
  }

  function openEditModal(
    item: EstimateDetailItem
  ) {
    setError("")
    setModalMode("edit")
    setEditingItemId(item.id)

    setForm({
      description: item.description,
      unit: item.unit,
      category: item.category,
      quantity: String(item.quantity),
      rate: String(item.rate),
    })

    setShowModal(true)
  }

  function closeModal() {
    if (saving) return

    setShowModal(false)
    setEditingItemId(null)
    setError("")
    setForm(emptyForm)
  }

  function updateForm<
    K extends keyof ItemFormState
  >(
    field: K,
    value: ItemFormState[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  async function handleSave() {
    setError("")

    const description =
      form.description.trim()

    const unit = form.unit.trim()

    const quantity =
      Number(form.quantity)

    const rate =
      Number(form.rate)

    if (!description) {
      setError(
        "Description is required."
      )
      return
    }

    if (!unit) {
      setError("Unit is required.")
      return
    }

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setError(
        "Quantity must be greater than 0."
      )
      return
    }

    if (
      !Number.isFinite(rate) ||
      rate < 0
    ) {
      setError(
        "Rate cannot be negative."
      )
      return
    }

    setSaving(true)

    const input = {
      description,
      unit,
      category: form.category,
      quantity,
      rate,
    }

    const result =
      modalMode === "add"
        ? await addEstimateItem(
            estimateId,
            input
          )
        : editingItemId
          ? await updateEstimateItem(
              estimateId,
              editingItemId,
              input
            )
          : {
              success: false,
              error:
                "Estimate item ID is missing.",
            }

    setSaving(false)

    if (!result.success) {
      setError(
        result.error ??
          "Unable to save item."
      )
      return
    }

    setShowModal(false)
    setEditingItemId(null)
    setForm(emptyForm)
    setError("")

    router.refresh()
  }

  async function handleDelete(
    item: EstimateDetailItem
  ) {
    if (!editable) return

    const confirmed =
      window.confirm(
        `Delete "${item.description}"?`
      )

    if (!confirmed) return

    setError("")
    setDeletingId(item.id)

    const result =
      await deleteEstimateItem(
        estimateId,
        item.id
      )

    setDeletingId(null)

    if (!result.success) {
      setError(
        result.error ??
          "Unable to delete item."
      )
      return
    }

    router.refresh()
  }

  return (
    <>
      <section className="overflow-hidden rounded-xl border bg-white">
        <div className="border-b p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">
                BOQ Items
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {items.length}{" "}
                {items.length === 1
                  ? "item"
                  : "items"}
              </p>
            </div>

            {editable ? (
              <button
                type="button"
                onClick={openAddModal}
                className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
              >
                + Add Item
              </button>
            ) : (
              <span className="w-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                Locked
              </span>
            )}
          </div>

          {error && !showModal && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px]">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">
                  #
                </th>

                <th className="px-4 py-3">
                  Description
                </th>

                <th className="px-4 py-3">
                  Category
                </th>

                <th className="px-4 py-3">
                  Unit
                </th>

                <th className="px-4 py-3 text-right">
                  Quantity
                </th>

                <th className="px-4 py-3 text-right">
                  Rate
                </th>

                <th className="px-4 py-3 text-right">
                  Amount
                </th>

                {editable && (
                  <th className="px-4 py-3 text-right">
                    Actions
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-gray-50"
                >
                  <td className="px-4 py-4 text-sm text-gray-500">
                    {item.item_number}
                  </td>

                  <td className="px-4 py-4">
                    <p className="font-medium text-gray-900">
                      {item.description}
                    </p>
                  </td>

                  <td className="px-4 py-4">
                    <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium capitalize text-gray-700">
                      {item.category}
                    </span>
                  </td>

                  <td className="px-4 py-4 text-sm text-gray-600">
                    {item.unit}
                  </td>

                  <td className="px-4 py-4 text-right text-sm">
                    {item.quantity}
                  </td>

                  <td className="px-4 py-4 text-right text-sm">
                    {currency(item.rate)}
                  </td>

                  <td className="px-4 py-4 text-right font-medium">
                    {currency(item.amount)}
                  </td>

                  {editable && (
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openEditModal(
                              item
                            )
                          }
                          className="rounded-lg border px-3 py-1.5 text-sm font-medium hover:bg-gray-50"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          disabled={
                            deletingId ===
                            item.id
                          }
                          onClick={() =>
                            handleDelete(
                              item
                            )
                          }
                          className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deletingId ===
                          item.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}

              {items.length === 0 && (
                <tr>
                  <td
                    colSpan={
                      editable ? 8 : 7
                    }
                    className="px-4 py-12 text-center text-sm text-gray-500"
                  >
                    No items yet. Add cost
                    items to build this
                    estimate.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeModal()
            }
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-6 py-5">
              <h2 className="text-lg font-semibold">
                {modalMode === "add"
                  ? "Add Item"
                  : "Edit Item"}{" "}
                —{" "}
                {estimateNumber ??
                  "Estimate"}
              </h2>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="text-2xl leading-none text-gray-400 hover:text-gray-900 disabled:opacity-50"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 p-6">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Description *
                </label>

                <input
                  value={form.description}
                  onChange={(event) =>
                    updateForm(
                      "description",
                      event.target.value
                    )
                  }
                  placeholder="Example: OPC Cement 53 Grade"
                  className="h-11 w-full rounded-lg border px-3 outline-none focus:ring-2 focus:ring-black/10"
                  autoFocus
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Unit *
                  </label>

                  <input
                    list="estimate-unit-options"
                    value={form.unit}
                    onChange={(event) =>
                      updateForm(
                        "unit",
                        event.target.value
                      )
                    }
                    placeholder="Example: Bag"
                    className="h-11 w-full rounded-lg border px-3 outline-none focus:ring-2 focus:ring-black/10"
                  />

                  <datalist id="estimate-unit-options">
                    {units.map((unit) => (
                      <option
                        key={unit}
                        value={unit}
                      />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Category *
                  </label>

                  <select
                    value={form.category}
                    onChange={(event) =>
                      updateForm(
                        "category",
                        event.target
                          .value as EstimateCategory
                      )
                    }
                    className="h-11 w-full rounded-lg border bg-white px-3 outline-none focus:ring-2 focus:ring-black/10"
                  >
                    {categories.map(
                      (category) => (
                        <option
                          key={
                            category.value
                          }
                          value={
                            category.value
                          }
                        >
                          {
                            category.label
                          }
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Quantity *
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.quantity}
                    onChange={(event) =>
                      updateForm(
                        "quantity",
                        event.target.value
                      )
                    }
                    className="h-11 w-full rounded-lg border px-3 outline-none focus:ring-2 focus:ring-black/10"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium">
                    Rate (₹) *
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.rate}
                    onChange={(event) =>
                      updateForm(
                        "rate",
                        event.target.value
                      )
                    }
                    className="h-11 w-full rounded-lg border px-3 outline-none focus:ring-2 focus:ring-black/10"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t px-6 py-5">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : modalMode === "add"
                    ? "Add Item"
                    : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
