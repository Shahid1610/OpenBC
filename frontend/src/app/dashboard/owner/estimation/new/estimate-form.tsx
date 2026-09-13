"use client"
import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import {
  createEstimate,
  type ClientOption,
  type MaterialOption,
  type EstimateCategory,
} from "../actions"

type EstimateItem = {
  item_number: number
  description: string
  unit: string
  quantity: number
  rate: number
  category: EstimateCategory
  material_id: string | null
}

type Props = {
  clients: ClientOption[]
  materials: MaterialOption[]
}

const emptyItem = (
  itemNumber: number
): EstimateItem => ({
  item_number: itemNumber,
  description: "",
  unit: "",
  quantity: 1,
  rate: 0,
  category: "material",
  material_id: null,
})

function currency(value: number) {
  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }
  ).format(value || 0)
}

export default function EstimateForm({
  clients,
  materials,
}: Props) {
  const router = useRouter()

  const [clientMode, setClientMode] =
  useState<"existing" | "new">("new")

  const [clientId, setClientId] =
    useState("")

  const [clientName, setClientName] =
    useState("")

  const [requestedBy, setRequestedBy] =
    useState("")

  const [title, setTitle] =
    useState("")

  const [projectType, setProjectType] =
    useState("")

  const [notes, setNotes] =
    useState("")

  const [items, setItems] =
    useState<EstimateItem[]>([
      emptyItem(1),
    ])

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState("")

  /*
  |--------------------------------------------------------------------------
  | ESTIMATE TOTAL PREVIEW
  |--------------------------------------------------------------------------
  |
  | This is UI preview only.
  |
  | Actual estimate_items.amount
  | and estimates.total_amount
  | are calculated by PostgreSQL.
  |
  |--------------------------------------------------------------------------
  */

  const estimatedTotal =
    useMemo(() => {
      return items.reduce(
        (sum, item) =>
          sum +
          (Number(
            item.quantity
          ) || 0) *
            (Number(
              item.rate
            ) || 0),
        0
      )
    }, [items])

  /*
  |--------------------------------------------------------------------------
  | GENERIC ITEM UPDATE
  |--------------------------------------------------------------------------
  */

  function updateItem<
    K extends keyof EstimateItem
  >(
    index: number,
    field: K,
    value: EstimateItem[K]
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
      emptyItem(
        current.length + 1
      ),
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
          (
            item,
            itemIndex
          ) => ({
            ...item,

            item_number:
              itemIndex + 1,
          })
        )
    )
  }

  /*
  |--------------------------------------------------------------------------
  | SELECT EXISTING CLIENT
  |--------------------------------------------------------------------------
  */

  function selectClient(
    id: string
  ) {
    setError("")
    setClientId(id)

    const client =
      clients.find(
        (item) =>
          item.id === id
      )

    if (client) {
      setClientName(
        client.name
      )

      setRequestedBy(
        client.name
      )

      return
    }

    setClientName("")
    setRequestedBy("")
  }

  /*
  |--------------------------------------------------------------------------
  | CHANGE CATEGORY
  |--------------------------------------------------------------------------
  |
  | material_id is only relevant
  | when category = material.
  |
  |--------------------------------------------------------------------------
  */

  function changeCategory(
    index: number,
    category: EstimateCategory
  ) {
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
            category,

            material_id:
              category === "material"
                ? item.material_id
                : null,
          }
        }
      )
    )
  }

  /*
  |--------------------------------------------------------------------------
  | SELECT MATERIAL
  |--------------------------------------------------------------------------
  |
  | Actual materials schema:
  |
  | id
  | item_code
  | name
  | unit_of_measure
  | standard_unit_cost
  |
  | IMPORTANT:
  |
  | materials.unit DOES NOT EXIST.
  |
  |--------------------------------------------------------------------------
  */

  function selectMaterial(
    index: number,
    materialId: string
  ) {
    setError("")

    if (!materialId) {
      setItems((current) =>
        current.map(
          (
            item,
            itemIndex
          ) =>
            itemIndex === index
              ? {
                  ...item,
                  material_id:
                    null,
                }
              : item
        )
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
        (
          item,
          itemIndex
        ) => {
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

            /*
             * Actual material column:
             *
             * unit_of_measure
             */
            unit:
              material.unit_of_measure ||
              item.unit,

            /*
             * Load standard cost
             * as estimate rate.
             *
             * Owner can still modify
             * the rate in this estimate.
             */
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
  | SUBMIT
  |--------------------------------------------------------------------------
  */

  async function handleSubmit(
    event:
      React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    setError("")

    /*
    |--------------------------------------------------------------------------
    | TITLE
    |--------------------------------------------------------------------------
    */

    if (!title.trim()) {
      setError(
        "Estimate title is required."
      )

      return
    }

    /*
    |--------------------------------------------------------------------------
    | CLIENT
    |--------------------------------------------------------------------------
    */

    if (
      clientMode ===
        "existing" &&
      !clientId
    ) {
      setError(
        "Please select a client."
      )

      return
    }

    if (
      !clientName.trim()
    ) {
      setError(
        "Please select or enter a client."
      )

      return
    }

    /*
    |--------------------------------------------------------------------------
    | ITEMS
    |--------------------------------------------------------------------------
    */

    if (
      items.length === 0
    ) {
      setError(
        "At least one estimate item is required."
      )

      return
    }

    for (
      const item of items
    ) {
      if (
        !item.description.trim()
      ) {
        setError(
          `Item ${item.item_number}: description is required.`
        )

        return
      }

      if (
        !item.unit.trim()
      ) {
        setError(
          `Item ${item.item_number}: unit is required.`
        )

        return
      }

      if (
        !Number.isFinite(
          Number(
            item.quantity
          )
        ) ||
        Number(
          item.quantity
        ) <= 0
      ) {
        setError(
          `Item ${item.item_number}: quantity must be greater than 0.`
        )

        return
      }

      if (
        !Number.isFinite(
          Number(item.rate)
        ) ||
        Number(
          item.rate
        ) < 0
      ) {
        setError(
          `Item ${item.item_number}: rate cannot be negative.`
        )

        return
      }
    }

    setSaving(true)

    /*
    |--------------------------------------------------------------------------
    | CREATE ESTIMATE
    |--------------------------------------------------------------------------
    */

    const result =
      await createEstimate({
        title:
          title.trim(),

        client_id:
          clientMode ===
          "existing"
            ? clientId ||
              null
            : null,

        client_name:
          clientName.trim(),

        requested_by:
          requestedBy.trim() ||
          null,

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
                item.material_id ||
                null,
            })
          ),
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

    /*
    |--------------------------------------------------------------------------
    | GO TO DETAIL PAGE
    |--------------------------------------------------------------------------
    */

    router.push(
      `/dashboard/owner/estimation/${result.estimateId}`
    )

    router.refresh()
  }

  return (
    <form
      onSubmit={
        handleSubmit
      }
      className="space-y-6"
    >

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

        <p className="mt-1 text-sm text-gray-500">
          Enter the basic quotation
          information.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">

          {/* TITLE */}

          <div>
            <label className="mb-1 block text-sm font-medium">
              Estimate Title *
            </label>

            <input
              value={title}
              onChange={(
                event
              ) =>
                setTitle(
                  event.target
                    .value
                )
              }
              placeholder="Example: Rahman Residence Estimate"
              className="h-11 w-full rounded-lg border px-3"
              required
            />
          </div>

          {/* PROJECT TYPE */}

          <div>
            <label className="mb-1 block text-sm font-medium">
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
              className="h-11 w-full rounded-lg border bg-white px-3"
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

      {/* CLIENT DETAILS */}

      <section className="rounded-xl border bg-white p-5">

        <h2 className="text-lg font-semibold">
          Client Details
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Select an existing client
          or create the estimate for
          a new client.
        </p>

        {/* CLIENT MODE */}

        <div className="mt-4 flex flex-wrap gap-3">

          <button
            type="button"
            onClick={() => {
              setClientMode(
                "existing"
              )

              setClientId("")
              setClientName("")
              setRequestedBy("")
              setError("")
            }}
            className={`rounded-lg border px-4 py-2 text-sm ${
              clientMode ===
              "existing"
                ? "bg-black text-white"
                : "bg-white hover:bg-gray-50"
            }`}
          >
            Existing Client
          </button>

          <button
            type="button"
            onClick={() => {
              setClientMode(
                "new"
              )

              setClientId("")
              setClientName("")
              setRequestedBy("")
              setError("")
            }}
            className={`rounded-lg border px-4 py-2 text-sm ${
              clientMode ===
              "new"
                ? "bg-black text-white"
                : "bg-white hover:bg-gray-50"
            }`}
          >
            New Client
          </button>

        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">

          {/* EXISTING CLIENT */}

          {clientMode ===
          "existing" ? (
            <div>
              <label className="mb-1 block text-sm font-medium">
                Client *
              </label>

              <select
                value={
                  clientId
                }
                onChange={(
                  event
                ) =>
                  selectClient(
                    event.target
                      .value
                  )
                }
                className="h-11 w-full rounded-lg border bg-white px-3"
                required
              >
                <option value="">
                  Select client
                </option>

                {clients.map(
                  (
                    client
                  ) => (
                    <option
                      key={
                        client.id
                      }
                      value={
                        client.id
                      }
                    >
                      {
                        client.name
                      }

                      {client.company
                        ? ` - ${client.company}`
                        : ""}
                    </option>
                  )
                )}
              </select>
            </div>
          ) : (
            /* NEW CLIENT */

            <div>
              <label className="mb-1 block text-sm font-medium">
                Client / Company
                Name *
              </label>

              <input
                value={
                  clientName
                }
                onChange={(
                  event
                ) =>
                  setClientName(
                    event.target
                      .value
                  )
                }
                placeholder="Enter client or company name"
                className="h-11 w-full rounded-lg border px-3"
                required
              />
            </div>
          )}

          {/* REQUESTED BY */}

          <div>
            <label className="mb-1 block text-sm font-medium">
              Requested By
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
              placeholder="Contact person"
              className="h-11 w-full rounded-lg border px-3"
            />
          </div>

        </div>
      </section>

      {/* ESTIMATE ITEMS */}

      <section className="overflow-hidden rounded-xl border bg-white">

        {/* ITEMS HEADER */}

        <div className="flex flex-col gap-4 border-b p-5 sm:flex-row sm:items-center sm:justify-between">

          <div>
            <h2 className="text-lg font-semibold">
              Estimate Items
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Add material,
              labour, equipment,
              subcontractor or
              other costs.
            </p>
          </div>

          <button
            type="button"
            onClick={
              addItem
            }
            disabled={
              saving
            }
            className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
          >
            + Add Item
          </button>

        </div>

        {/* ITEMS TABLE */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1300px]">

            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">

              <tr>
                <th className="p-3">
                  #
                </th>

                <th className="p-3">
                  Category
                </th>

                <th className="p-3">
                  Material
                </th>

                <th className="p-3">
                  Description
                </th>

                <th className="p-3">
                  Unit
                </th>

                <th className="p-3">
                  Qty
                </th>

                <th className="p-3">
                  Rate
                </th>

                <th className="p-3 text-right">
                  Amount
                </th>

                <th className="p-3" />
              </tr>

            </thead>

            <tbody className="divide-y">

              {items.map(
                (
                  item,
                  index
                ) => {
                  const amount =
                    (Number(
                      item.quantity
                    ) || 0) *
                    (Number(
                      item.rate
                    ) || 0)

                  return (
                    <tr
                      key={
                        index
                      }
                      className="align-top"
                    >

                      {/* NUMBER */}

                      <td className="p-3">

                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-50 text-sm font-medium">
                          {
                            item.item_number
                          }
                        </div>

                      </td>

                      {/* CATEGORY */}

                      <td className="p-3">

                        <select
                          value={
                            item.category
                          }
                          onChange={(
                            event
                          ) =>
                            changeCategory(
                              index,
                              event
                                .target
                                .value as EstimateCategory
                            )
                          }
                          className="h-10 w-40 rounded-lg border bg-white px-2"
                        >
                          <option value="material">
                            Material
                          </option>

                          <option value="equipment">
                            Equipment
                          </option>

                          <option value="labour">
                            Labour
                          </option>

                          <option value="subcontractor">
                            Subcontractor
                          </option>

                          <option value="other">
                            Other
                          </option>
                        </select>

                      </td>

                      {/* MATERIAL */}

                      <td className="p-3">

                        {item.category ===
                        "material" ? (
                          <select
                            value={
                              item.material_id ??
                              ""
                            }
                            onChange={(
                              event
                            ) =>
                              selectMaterial(
                                index,
                                event
                                  .target
                                  .value
                              )
                            }
                            className="h-10 w-56 rounded-lg border bg-white px-2"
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
                                  {
                                    material.item_code
                                  }
                                  {" - "}
                                  {
                                    material.name
                                  }
                                </option>
                              )
                            )}
                          </select>
                        ) : (
                          <span className="inline-flex h-10 items-center text-sm text-gray-400">
                            Not applicable
                          </span>
                        )}

                      </td>

                      {/* DESCRIPTION */}

                      <td className="p-3">

                        <input
                          value={
                            item.description
                          }
                          onChange={(
                            event
                          ) =>
                            updateItem(
                              index,
                              "description",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="Example: OPC Cement 53 Grade"
                          className="h-10 min-w-[240px] rounded-lg border px-3"
                          required
                        />

                      </td>

                      {/* UNIT */}

                      <td className="p-3">

                        <input
                          value={
                            item.unit
                          }
                          onChange={(
                            event
                          ) =>
                            updateItem(
                              index,
                              "unit",
                              event
                                .target
                                .value
                            )
                          }
                          placeholder="Bag"
                          className="h-10 w-28 rounded-lg border px-3"
                          required
                        />

                      </td>

                      {/* QUANTITY */}

                      <td className="p-3">

                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={
                            item.quantity
                          }
                          onChange={(
                            event
                          ) =>
                            updateItem(
                              index,
                              "quantity",
                              Number(
                                event
                                  .target
                                  .value
                              )
                            )
                          }
                          className="h-10 w-28 rounded-lg border px-3"
                          required
                        />

                      </td>

                      {/* RATE */}

                      <td className="p-3">

                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={
                            item.rate
                          }
                          onChange={(
                            event
                          ) =>
                            updateItem(
                              index,
                              "rate",
                              Number(
                                event
                                  .target
                                  .value
                              )
                            )
                          }
                          className="h-10 w-32 rounded-lg border px-3"
                          required
                        />

                      </td>

                      {/* AMOUNT */}

                      <td className="p-3 text-right">

                        <div className="flex h-10 items-center justify-end font-medium">
                          {currency(
                            amount
                          )}
                        </div>

                      </td>

                      {/* REMOVE */}

                      <td className="p-3 text-right">

                        <button
                          type="button"
                          disabled={
                            items.length ===
                              1 ||
                            saving
                          }
                          onClick={() =>
                            removeItem(
                              index
                            )
                          }
                          className="h-10 text-sm font-medium text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          Remove
                        </button>

                      </td>

                    </tr>
                  )
                }
              )}

            </tbody>

          </table>

        </div>
      </section>

      {/* NOTES + TOTAL */}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">

        {/* NOTES */}

        <section className="rounded-xl border bg-white p-5">

          <h2 className="font-semibold">
            Notes
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Add estimate notes,
            exclusions or additional
            information.
          </p>

          <textarea
            value={
              notes
            }
            onChange={(
              event
            ) =>
              setNotes(
                event.target.value
              )
            }
            rows={6}
            placeholder="Estimate notes..."
            className="mt-4 w-full rounded-lg border p-3 text-sm"
          />

        </section>

        {/* TOTAL */}

        <section className="rounded-xl border bg-white p-5">

          <p className="text-sm text-gray-500">
            Estimate Total
          </p>

          <p className="mt-2 text-2xl font-bold">
            {currency(
              estimatedTotal
            )}
          </p>

          <div className="mt-4 border-t pt-4">

            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">
                Total Items
              </span>

              <span className="font-medium">
                {items.length}
              </span>
            </div>

          </div>

          <p className="mt-4 text-xs leading-5 text-gray-500">
            This is a preview.
            The final total is
            calculated automatically
            by the database from the
            saved estimate items.
          </p>

        </section>

      </div>

      {/* ACTIONS */}

      <div className="flex justify-end gap-3 border-t pt-5">

        <button
          type="button"
          onClick={() =>
            router.back()
          }
          disabled={
            saving
          }
          className="rounded-lg border px-5 py-2.5 text-sm font-medium disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={
            saving
          }
          className="rounded-lg bg-black px-5 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? "Saving..."
            : "Save as Draft"}
        </button>

      </div>

    </form>
  )
}