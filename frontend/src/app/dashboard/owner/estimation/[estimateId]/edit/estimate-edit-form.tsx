"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import {
  updateEstimate,
  type MaterialOption,
  type EstimateDetail,
  type EstimateCategory,
} from "../../actions"

type Props = {
  estimate: EstimateDetail
  materials: MaterialOption[]
}

type ItemState = {
  item_number: number
  description: string
  unit: string
  quantity: number
  rate: number
  category: EstimateCategory
  material_id: string | null
}

const categories: {
  value: EstimateCategory
  label: string
}[] = [
  {
    value: "material",
    label: "Material",
  },
  {
    value: "equipment",
    label: "Equipment",
  },
  {
    value: "labour",
    label: "Labour",
  },
  {
    value: "subcontractor",
    label: "Subcontractor",
  },
  {
    value: "other",
    label: "Other",
  },
]

export default function EstimateEditForm({
  estimate,
  materials,
}: Props) {
  const router = useRouter()

  const [clientName, setClientName] =
    useState(
      estimate.client_name
    )

  const [requestedBy, setRequestedBy] =
    useState(
      estimate.requested_by ?? ""
    )

  const [title, setTitle] =
    useState(
      estimate.title
    )

  const [projectType, setProjectType] =
    useState(
      estimate.project_type ?? ""
    )

  const [notes, setNotes] =
    useState(
      estimate.notes ?? ""
    )

  const [items, setItems] =
    useState<ItemState[]>(
      estimate.items.map(
        (item) => ({
          item_number:
            item.item_number,

          description:
            item.description,

          unit:
            item.unit,

          quantity:
            Number(item.quantity),

          rate:
            Number(item.rate),

          category:
            item.category,

          material_id:
            item.material_id,
        })
      )
    )

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState("")

  /*
  |--------------------------------------------------------------------------
  | TOTAL PREVIEW
  |--------------------------------------------------------------------------
  |
  | Preview only.
  |
  | Database trigger remains authoritative
  | for estimates.total_amount.
  |
  |--------------------------------------------------------------------------
  */

  const estimatedTotal =
    useMemo(() => {
      return items.reduce(
        (sum, item) =>
          sum +
          Number(
            item.quantity || 0
          ) *
            Number(
              item.rate || 0
            ),
        0
      )
    }, [items])

  /*
  |--------------------------------------------------------------------------
  | UPDATE ITEM
  |--------------------------------------------------------------------------
  */

  function updateItem<
    K extends keyof ItemState
  >(
    index: number,
    field: K,
    value: ItemState[K]
  ) {
    setItems((current) =>
      current.map(
        (item, itemIndex) =>
          itemIndex === index
            ? {
                ...item,
                [field]: value,
              }
            : item
      )
    )
  }

  /*
  |--------------------------------------------------------------------------
  | ADD ITEM
  |--------------------------------------------------------------------------
  */

  function addItem() {
    setError("")

    setItems((current) => [
      ...current,
      {
        item_number:
          current.length + 1,

        description: "",

        unit: "",

        quantity: 1,

        rate: 0,

        category: "material",

        material_id: null,
      },
    ])
  }

  /*
  |--------------------------------------------------------------------------
  | REMOVE ITEM
  |--------------------------------------------------------------------------
  */

  function removeItem(
    index: number
  ) {
    setError("")

    if (items.length === 1) {
      setError(
        "At least one estimate item is required."
      )

      return
    }

    setItems((current) =>
      current
        .filter(
          (_, itemIndex) =>
            itemIndex !== index
        )
        .map(
          (item, itemIndex) => ({
            ...item,

            item_number:
              itemIndex + 1,
          })
        )
    )
  }

  /*
  |--------------------------------------------------------------------------
  | MATERIAL SELECT
  |--------------------------------------------------------------------------
  |
  | Actual materials table uses:
  |
  | unit_of_measure
  | standard_unit_cost
  |
  | NOT materials.unit
  |
  |--------------------------------------------------------------------------
  */

  function handleMaterialChange(
    index: number,
    materialId: string
  ) {
    setError("")

    if (!materialId) {
      updateItem(
        index,
        "material_id",
        null
      )

      return
    }

    const material =
      materials.find(
        (item) =>
          item.id === materialId
      )

    if (!material) {
      return
    }

    setItems((current) =>
      current.map(
        (item, itemIndex) => {
          if (
            itemIndex !== index
          ) {
            return item
          }

          return {
            ...item,

            material_id:
              material.id,

            description:
              material.name ||
              item.description,

            unit:
              material.unit_of_measure ||
              item.unit,

            rate:
              material.standard_unit_cost !==
                null &&
              material.standard_unit_cost !==
                undefined
                ? Number(
                    material.standard_unit_cost
                  )
                : item.rate,
          }
        }
      )
    )
  }

  /*
  |--------------------------------------------------------------------------
  | SAVE
  |--------------------------------------------------------------------------
  */

  async function handleSave() {
    setError("")

    if (!clientName.trim()) {
      setError(
        "Client name is required."
      )

      return
    }

    if (!title.trim()) {
      setError(
        "Estimate title is required."
      )

      return
    }

    if (items.length === 0) {
      setError(
        "At least one estimate item is required."
      )

      return
    }

    for (const item of items) {
      if (
        !item.description.trim()
      ) {
        setError(
          `Item ${item.item_number}: description is required.`
        )

        return
      }

      if (!item.unit.trim()) {
        setError(
          `Item ${item.item_number}: unit is required.`
        )

        return
      }

      if (
        !Number.isFinite(
          Number(item.quantity)
        ) ||
        Number(item.quantity) <= 0
      ) {
        setError(
          `${item.description}: quantity must be greater than 0.`
        )

        return
      }

      if (
        !Number.isFinite(
          Number(item.rate)
        ) ||
        Number(item.rate) < 0
      ) {
        setError(
          `${item.description}: rate cannot be negative.`
        )

        return
      }
    }

    setSaving(true)

    const result =
      await updateEstimate(
        estimate.id,
        {
          client_id: null,

          client_name:
            clientName.trim(),

          requested_by:
            requestedBy.trim() ||
            null,

          title:
            title.trim(),

          project_type:
            projectType.trim() ||
            null,

          notes:
            notes.trim() ||
            null,

          items:
            items.map(
              (
                item,
                index
              ) => ({
                item_number:
                  index + 1,

                description:
                  item.description.trim(),

                unit:
                  item.unit.trim(),

                quantity:
                  Number(
                    item.quantity
                  ),

                rate:
                  Number(
                    item.rate
                  ),

                category:
                  item.category,

                material_id:
                  item.material_id,
              })
            ),
        }
      )

    setSaving(false)

    if (!result.success) {
      setError(
        result.error ??
          "Unable to update estimate."
      )

      return
    }

    router.push(
      `/dashboard/owner/estimation/${estimate.id}`
    )

    router.refresh()
  }

  return (
    <div className="space-y-6">

      {/* ERROR */}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* ESTIMATE INFORMATION */}

      <section className="rounded-xl border bg-white p-5">

        <h2 className="text-lg font-semibold">
          Estimate Information
        </h2>

        <div className="mt-5 grid gap-4 md:grid-cols-2">

          <div>
            <label className="text-sm font-medium">
              Estimate Title *
            </label>

            <input
              value={title}
              onChange={(e) =>
                setTitle(
                  e.target.value
                )
              }
              className="mt-1 w-full rounded-lg border px-3 py-2"
              placeholder="Example: Villa Construction Estimate"
            />
          </div>

          <div>
            <label className="text-sm font-medium">
              Project Type
            </label>

            <select
              value={projectType}
              onChange={(e) =>
                setProjectType(
                  e.target.value
                )
              }
              className="mt-1 w-full rounded-lg border bg-white px-3 py-2"
            >
              <option value="">
                Select type
              </option>

              <option value="Residential">
                Residential
              </option>

              <option value="Commercial">
                Commercial
              </option>

              <option value="Industrial">
                Industrial
              </option>

              <option value="Renovation">
                Renovation
              </option>

              <option value="Infrastructure">
                Infrastructure
              </option>

              <option value="Other">
                Other
              </option>
            </select>
          </div>

        </div>
      </section>

      {/* CLIENT INFORMATION */}

      <section className="rounded-xl border bg-white p-5">

        <h2 className="text-lg font-semibold">
          Client Information
        </h2>

        <div className="mt-5 grid gap-4 md:grid-cols-2">

          <div>
            <label className="text-sm font-medium">
              Client / Company *
            </label>

            <input
              value={clientName}
              onChange={(e) =>
                setClientName(
                  e.target.value
                )
              }
              className="mt-1 w-full rounded-lg border px-3 py-2"
              placeholder="Client or company name"
            />
          </div>

          <div>
            <label className="text-sm font-medium">
              Requested By
            </label>

            <input
              value={requestedBy}
              onChange={(e) =>
                setRequestedBy(
                  e.target.value
                )
              }
              className="mt-1 w-full rounded-lg border px-3 py-2"
              placeholder="Contact person"
            />
          </div>

        </div>
      </section>

      {/* ESTIMATE ITEMS */}

      <section className="rounded-xl border bg-white p-5">

        <div className="flex items-center justify-between gap-4">

          <div>
            <h2 className="text-lg font-semibold">
              Estimate Items
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Quantity × Rate is calculated automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={addItem}
            disabled={saving}
            className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            + Add Item
          </button>

        </div>

        <div className="mt-5 space-y-4">

          {items.map(
            (item, index) => (
              <div
                key={index}
                className="rounded-xl border p-4"
              >

                <div className="mb-4 flex items-center justify-between">

                  <p className="font-medium">
                    Item #{item.item_number}
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      removeItem(
                        index
                      )
                    }
                    disabled={saving}
                    className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50"
                  >
                    Remove
                  </button>

                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">

                  {/* CATEGORY */}

                  <div>
                    <label className="text-xs font-medium">
                      Category *
                    </label>

                    <select
                      value={
                        item.category
                      }
                      onChange={(
                        e
                      ) => {
                        const category =
                          e.target
                            .value as EstimateCategory

                        updateItem(
                          index,
                          "category",
                          category
                        )

                        if (
                          category !==
                          "material"
                        ) {
                          updateItem(
                            index,
                            "material_id",
                            null
                          )
                        }
                      }}
                      className="mt-1 w-full rounded-lg border bg-white px-3 py-2"
                    >
                      {categories.map(
                        (
                          category
                        ) => (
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

                  {/* MATERIAL */}

                  {item.category ===
                    "material" && (
                    <div>
                      <label className="text-xs font-medium">
                        Linked Material
                      </label>

                      <select
                        value={
                          item.material_id ??
                          ""
                        }
                        onChange={(
                          e
                        ) =>
                          handleMaterialChange(
                            index,
                            e.target
                              .value
                          )
                        }
                        className="mt-1 w-full rounded-lg border bg-white px-3 py-2"
                      >
                        <option value="">
                          No linked material
                        </option>

                        {materials.map(
                          (
                            material
                          ) => (
                            <option
                              key={
                                material.id
                              }
                              value={
                                material.id
                              }
                            >
                              {material.item_code}
                              {" - "}
                              {material.name}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  )}

                  {/* DESCRIPTION */}

                  <div className="lg:col-span-2">
                    <label className="text-xs font-medium">
                      Description *
                    </label>

                    <input
                      value={
                        item.description
                      }
                      onChange={(
                        e
                      ) =>
                        updateItem(
                          index,
                          "description",
                          e.target
                            .value
                        )
                      }
                      className="mt-1 w-full rounded-lg border px-3 py-2"
                      placeholder="Estimate item description"
                    />
                  </div>

                  {/* UNIT */}

                  <div>
                    <label className="text-xs font-medium">
                      Unit *
                    </label>

                    <input
                      value={
                        item.unit
                      }
                      onChange={(
                        e
                      ) =>
                        updateItem(
                          index,
                          "unit",
                          e.target
                            .value
                        )
                      }
                      className="mt-1 w-full rounded-lg border px-3 py-2"
                      placeholder="Bag, Kg, Sq.ft..."
                    />
                  </div>

                  {/* QUANTITY */}

                  <div>
                    <label className="text-xs font-medium">
                      Quantity *
                    </label>

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={
                        item.quantity
                      }
                      onChange={(
                        e
                      ) =>
                        updateItem(
                          index,
                          "quantity",
                          Number(
                            e.target
                              .value
                          )
                        )
                      }
                      className="mt-1 w-full rounded-lg border px-3 py-2"
                    />
                  </div>

                  {/* RATE */}

                  <div>
                    <label className="text-xs font-medium">
                      Rate *
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={
                        item.rate
                      }
                      onChange={(
                        e
                      ) =>
                        updateItem(
                          index,
                          "rate",
                          Number(
                            e.target
                              .value
                          )
                        )
                      }
                      className="mt-1 w-full rounded-lg border px-3 py-2"
                    />
                  </div>

                  {/* AMOUNT */}

                  <div>
                    <label className="text-xs font-medium">
                      Amount
                    </label>

                    <div className="mt-1 rounded-lg border bg-gray-50 px-3 py-2 font-medium">
                      ₹
                      {(
                        Number(
                          item.quantity
                        ) *
                        Number(
                          item.rate
                        )
                      ).toLocaleString(
                        "en-IN",
                        {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }
                      )}
                    </div>
                  </div>

                </div>

                {item.category ===
                  "material" &&
                  item.material_id && (
                    <p className="mt-3 text-xs text-gray-500">
                      Material master linked. Unit and standard rate were loaded from the material record and can still be adjusted for this estimate.
                    </p>
                  )}

              </div>
            )
          )}

        </div>
      </section>

      {/* NOTES + TOTAL */}

      <section className="rounded-xl border bg-white p-5">

        <div className="grid gap-6 lg:grid-cols-2">

          <div>
            <label className="text-sm font-medium">
              Notes
            </label>

            <textarea
              rows={6}
              value={notes}
              onChange={(e) =>
                setNotes(
                  e.target.value
                )
              }
              className="mt-1 w-full rounded-lg border px-3 py-2"
              placeholder="Additional estimate notes..."
            />
          </div>

          <div>
            <p className="text-sm font-medium">
              Estimate Summary
            </p>

            <div className="mt-2 rounded-xl bg-gray-50 p-5">

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">
                  Items
                </span>

                <span className="font-medium">
                  {items.length}
                </span>
              </div>

              <div className="my-4 border-t" />

              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  Estimated Total
                </span>

                <span className="text-xl font-bold">
                  ₹
                  {estimatedTotal.toLocaleString(
                    "en-IN",
                    {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }
                  )}
                </span>
              </div>

              <p className="mt-3 text-xs leading-5 text-gray-500">
                Preview only. The database recalculates the final estimate total automatically from quantity × rate.
              </p>

            </div>
          </div>

        </div>
      </section>

      {/* ACTIONS */}

      <div className="flex justify-end gap-3">

        <button
          type="button"
          onClick={() =>
            router.back()
          }
          disabled={saving}
          className="rounded-lg border px-5 py-2.5 text-sm font-medium disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-black px-5 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? "Saving..."
            : "Save Changes"}
        </button>

      </div>

    </div>
  )
}