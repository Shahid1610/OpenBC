
"use server"
import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

/*
|--------------------------------------------------------------------------
| TYPES
|--------------------------------------------------------------------------
*/

export type EstimateStatus =
  | "draft"
  | "shared"
  | "confirmed"
  | "converted"

export type EstimateCategory =
  | "material"
  | "equipment"
  | "labour"
  | "subcontractor"
  | "other"

export type LabourModel =
  | "direct_workers"
  | "contractor_crews"
  | "hybrid"

export type EstimateListItem = {
  id: string
  estimate_number: string | null
  title: string
  client_id: string | null
  client_name: string
  requested_by: string | null
  project_type: string | null
  status: EstimateStatus
  total_amount: number
  pdf_document_url: string | null
  shared_at: string | null
  confirmed_at: string | null
  converted_project_id: string | null
  notes: string | null
  created_at: string
  updated_at: string
  item_count: number
}

export type ClientOption = {
  id: string
  name: string
  company: string | null
  email: string | null
  phone: string | null
}

/*
|--------------------------------------------------------------------------
| MATERIAL TYPE
|--------------------------------------------------------------------------
|
| Actual materials table:
|
| id
| organization_id
| item_code
| name
| category
| unit_of_measure
| description
| standard_unit_cost
| is_active
|
|--------------------------------------------------------------------------
*/

export type MaterialOption = {
  id: string
  item_code: string
  name: string
  category: string
  unit_of_measure: string
  description: string | null
  standard_unit_cost: number | null
}

export type EstimateDetailItem = {
  id: string
  estimate_id: string
  item_number: number
  description: string
  unit: string
  quantity: number
  rate: number
  category: EstimateCategory
  material_id: string | null
  amount: number
}

export type EstimateDetail = {
  id: string
  organization_id: string

  estimate_number: string | null
  title: string

  client_id: string | null
  client_name: string
  requested_by: string | null

  project_type: string | null
  status: EstimateStatus

  total_amount: number

  pdf_document_url: string | null

  shared_at: string | null
  confirmed_at: string | null

  converted_project_id: string | null

  notes: string | null

  created_by: string | null

  created_at: string
  updated_at: string

  items: EstimateDetailItem[]
}

export type EstimateItemInput = {
  item_number: number
  description: string
  unit: string
  quantity: number
  rate: number
  category: EstimateCategory
  material_id?: string | null
}

export type EstimateItemMutationInput = {
  description: string
  unit: string
  quantity: number
  rate: number
  category: EstimateCategory
}

export type CreateEstimateInput = {
  title: string

  client_id?: string | null
  client_name: string
  requested_by?: string | null

  project_type?: string | null
  notes?: string | null

  items: EstimateItemInput[]
}

export type UpdateEstimateInput = {
  title: string

  client_id?: string | null
  client_name: string
  requested_by?: string | null

  project_type?: string | null
  notes?: string | null

  items: EstimateItemInput[]
}

export type ConvertEstimateInput = {
  name: string

  project_type?: string | null
  budget?: number | null
  manager_name?: string | null
  floor_count?: number | null
  labour_model?: LabourModel | null
}

/*
|--------------------------------------------------------------------------
| OWNER CONTEXT
|--------------------------------------------------------------------------
*/

async function getOwnerContext() {
  const supabase = await createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return {
      supabase,
      user: null,
      organizationId: null,
      error:
        userError?.message ??
        "You are not logged in.",
    }
  }

  const {
    data: membership,
    error: membershipError,
  } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .eq("role", "owner")
    .limit(1)
    .maybeSingle()

  if (membershipError) {
    console.error(
      "Owner membership error:",
      membershipError
    )

    return {
      supabase,
      user,
      organizationId: null,
      error: membershipError.message,
    }
  }

  if (!membership) {
    return {
      supabase,
      user,
      organizationId: null,
      error:
        "Active owner organization not found.",
    }
  }

  return {
    supabase,
    user,
    organizationId:
      membership.organization_id as string,
    error: null,
  }
}

/*
|--------------------------------------------------------------------------
| GET ESTIMATE LIST
|--------------------------------------------------------------------------
*/

export async function getEstimates(): Promise<{
  data: EstimateListItem[]
  error: string | null
}> {
  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      data: [],
      error:
        error ??
        "Unable to find organization.",
    }
  }

  const {
    data,
    error: queryError,
  } = await supabase
    .from("estimates")
    .select(`
      id,
      estimate_number,
      title,
      client_id,
      client_name,
      requested_by,
      project_type,
      status,
      total_amount,
      pdf_document_url,
      shared_at,
      confirmed_at,
      converted_project_id,
      notes,
      created_at,
      updated_at
    `)
    .eq(
      "organization_id",
      organizationId
    )
    .order("created_at", {
      ascending: false,
    })

  if (queryError) {
    console.error(
      "getEstimates error:",
      queryError
    )

    return {
      data: [],
      error: queryError.message,
    }
  }

  const estimateIds =
    (data ?? []).map(
      (estimate) => estimate.id
    )

  const itemCountMap =
    new Map<string, number>()

  if (estimateIds.length > 0) {
    const {
      data: itemRows,
      error: itemCountError,
    } = await supabase
      .from("estimate_items")
      .select("estimate_id")
      .in("estimate_id", estimateIds)

    if (itemCountError) {
      console.error(
        "estimate item count error:",
        itemCountError
      )
    } else {
      for (const row of itemRows ?? []) {
        const estimateId =
          row.estimate_id

        itemCountMap.set(
          estimateId,
          (itemCountMap.get(
            estimateId
          ) ?? 0) + 1
        )
      }
    }
  }

  const estimates: EstimateListItem[] =
    (data ?? []).map((estimate) => ({
      id: estimate.id,

      estimate_number:
        estimate.estimate_number,

      title: estimate.title,

      client_id:
        estimate.client_id,

      client_name:
        estimate.client_name,

      requested_by:
        estimate.requested_by,

      project_type:
        estimate.project_type,

      status:
        estimate.status as EstimateStatus,

      total_amount:
        Number(
          estimate.total_amount ?? 0
        ),

      pdf_document_url:
        estimate.pdf_document_url,

      shared_at:
        estimate.shared_at,

      confirmed_at:
        estimate.confirmed_at,

      converted_project_id:
        estimate.converted_project_id,

      notes:
        estimate.notes,

      created_at:
        estimate.created_at,

      updated_at:
        estimate.updated_at,

      item_count:
        itemCountMap.get(
          estimate.id
        ) ?? 0,
    }))

  return {
    data: estimates,
    error: null,
  }
}

/*
|--------------------------------------------------------------------------
| GET ESTIMATE FORM DATA
|--------------------------------------------------------------------------
|
| This loads:
|
| 1. Clients
| 2. Active Materials
|
|--------------------------------------------------------------------------
*/

export async function getEstimateFormData(): Promise<{
  clients: ClientOption[]
  materials: MaterialOption[]
  organizationId: string | null
  error: string | null
}> {
  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      clients: [],
      materials: [],
      organizationId: null,
      error:
        error ??
        "Unable to find organization.",
    }
  }

  /*
  |--------------------------------------------------------------------------
  | CLIENTS
  |--------------------------------------------------------------------------
  */

  const {
    data: clients,
    error: clientsError,
  } = await supabase
    .from("clients")
    .select(`
      id,
      name,
      company,
      email,
      phone
    `)
    .eq(
      "organization_id",
      organizationId
    )
    .order("name", {
      ascending: true,
    })

  if (clientsError) {
    console.error(
      "Clients loading error:",
      clientsError
    )

    return {
      clients: [],
      materials: [],
      organizationId,
      error: clientsError.message,
    }
  }

  /*
  |--------------------------------------------------------------------------
  | MATERIALS
  |--------------------------------------------------------------------------
  |
  | IMPORTANT:
  |
  | materials table has:
  |
  | unit_of_measure
  |
  | NOT:
  |
  | unit
  |
  |--------------------------------------------------------------------------
  */

  const {
    data: materials,
    error: materialsError,
  } = await supabase
    .from("materials")
    .select(`
      id,
      item_code,
      name,
      category,
      unit_of_measure,
      description,
      standard_unit_cost
    `)
    .eq(
      "organization_id",
      organizationId
    )
    .eq("is_active", true)
    .order("name", {
      ascending: true,
    })

  if (materialsError) {
    console.error(
      "Materials loading error:",
      materialsError
    )

    return {
      clients:
        (clients ?? []) as ClientOption[],

      materials: [],

      organizationId,

      error:
        materialsError.message,
    }
  }

  const materialOptions: MaterialOption[] =
    (materials ?? []).map(
      (material) => ({
        id:
          material.id,

        item_code:
          material.item_code,

        name:
          material.name,

        category:
          material.category,

        unit_of_measure:
          material.unit_of_measure,

        description:
          material.description,

        standard_unit_cost:
          material.standard_unit_cost === null
            ? null
            : Number(
                material.standard_unit_cost
              ),
      })
    )

  return {
    clients:
      (clients ?? []) as ClientOption[],

    materials:
      materialOptions,

    organizationId,

    error: null,
  }
}

/*
|--------------------------------------------------------------------------
| VALIDATE ITEMS
|--------------------------------------------------------------------------
*/

function validateEstimateItems(
  items: EstimateItemInput[]
) {
  if (!items || items.length === 0) {
    return "Add at least one estimate item."
  }

  const allowedCategories:
    EstimateCategory[] = [
      "material",
      "equipment",
      "labour",
      "subcontractor",
      "other",
    ]

  for (
    let index = 0;
    index < items.length;
    index++
  ) {
    const item = items[index]

    if (!item.description?.trim()) {
      return `Item ${
        index + 1
      }: description is required.`
    }

    if (!item.unit?.trim()) {
      return `Item ${
        index + 1
      }: unit is required.`
    }

    if (
      !Number.isFinite(
        Number(item.quantity)
      ) ||
      Number(item.quantity) <= 0
    ) {
      return `Item ${
        index + 1
      }: quantity must be greater than 0.`
    }

    if (
      !Number.isFinite(
        Number(item.rate)
      ) ||
      Number(item.rate) < 0
    ) {
      return `Item ${
        index + 1
      }: rate cannot be negative.`
    }

    if (
      !allowedCategories.includes(
        item.category
      )
    ) {
      return `Item ${
        index + 1
      }: invalid category.`
    }
  }

  return null
}

/*
|--------------------------------------------------------------------------
| CREATE ESTIMATE
|--------------------------------------------------------------------------
*/

export async function createEstimate(
  input: CreateEstimateInput
): Promise<{
  success: boolean
  estimateId?: string
  error?: string
}> {
  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      success: false,
      error:
        error ??
        "Unable to find owner organization.",
    }
  }

  const title =
    input.title?.trim()

  const clientName =
    input.client_name?.trim()

  if (!title) {
    return {
      success: false,
      error:
        "Estimate title is required.",
    }
  }

  if (!clientName) {
    return {
      success: false,
      error:
        "Client name is required.",
    }
  }

  if (input.items.length > 0) {
    const itemValidationError =
      validateEstimateItems(
        input.items
      )

    if (itemValidationError) {
      return {
        success: false,
        error:
          itemValidationError,
      }
    }
  }

  /*
  |--------------------------------------------------------------------------
  | CREATE PARENT ESTIMATE
  |--------------------------------------------------------------------------
  |
  | estimate_number is NOT passed.
  |
  | DB trigger assigns:
  |
  | EST-2026-00001
  |
  |--------------------------------------------------------------------------
  */

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .insert({
      organization_id:
        organizationId,

      title,

      client_id:
        input.client_id || null,

      client_name:
        clientName,

      requested_by:
        input.requested_by
          ?.trim() || null,

      project_type:
        input.project_type
          ?.trim() || null,

      status: "draft",

      notes:
        input.notes?.trim() ||
        null,

      created_by:
        user.id,
    })
    .select("id")
    .single()

  if (
    estimateError ||
    !estimate
  ) {
    console.error(
      "createEstimate error:",
      estimateError
    )

    return {
      success: false,
      error:
        estimateError?.message ??
        "Unable to create estimate.",
    }
  }

  /*
  |--------------------------------------------------------------------------
  | CREATE ITEMS
  |--------------------------------------------------------------------------
  */

  if (input.items.length > 0) {
    const itemRows =
      input.items.map(
        (item, index) => ({
          estimate_id:
            estimate.id,

          item_number:
            index + 1,

          description:
            item.description.trim(),

          unit:
            item.unit.trim(),

          quantity:
            Number(item.quantity),

          rate:
            Number(item.rate),

          category:
            item.category,

          material_id:
            item.material_id ||
            null,
        })
      )

    const {
      error: itemsError,
    } = await supabase
      .from("estimate_items")
      .insert(itemRows)

    if (itemsError) {
      console.error(
        "create estimate items error:",
        itemsError
      )

      await supabase
        .from("estimates")
        .delete()
        .eq("id", estimate.id)
        .eq(
          "organization_id",
          organizationId
        )

      return {
        success: false,
        error:
          itemsError.message,
      }
    }
  }

  /*
  |--------------------------------------------------------------------------
  | TOTAL
  |--------------------------------------------------------------------------
  |
  | DO NOT calculate total here.
  |
  | DB trigger:
  |
  | trg_estimate_items_recompute
  |
  | automatically calculates:
  |
  | quantity × rate
  | and
  | estimates.total_amount
  |
  |--------------------------------------------------------------------------
  */

  revalidatePath(
    "/dashboard/owner/estimation"
  )

  revalidatePath(
    `/dashboard/owner/estimation/${estimate.id}`
  )

  return {
    success: true,
    estimateId:
      estimate.id,
  }
}

/*
|--------------------------------------------------------------------------
| GET SINGLE ESTIMATE
|--------------------------------------------------------------------------
*/

export async function getEstimateById(
  estimateId: string
): Promise<{
  data: EstimateDetail | null
  error: string | null
}> {
  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      data: null,
      error:
        error ??
        "Unable to find owner organization.",
    }
  }

  if (!estimateId) {
    return {
      data: null,
      error:
        "Estimate ID is required.",
    }
  }

  /*
  |--------------------------------------------------------------------------
  | ESTIMATE
  |--------------------------------------------------------------------------
  */

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select(`
      id,
      organization_id,
      estimate_number,
      title,
      client_id,
      client_name,
      requested_by,
      project_type,
      status,
      total_amount,
      pdf_document_url,
      shared_at,
      confirmed_at,
      converted_project_id,
      notes,
      created_by,
      created_at,
      updated_at
    `)
    .eq("id", estimateId)
    .eq(
      "organization_id",
      organizationId
    )
    .maybeSingle()

  if (estimateError) {
    console.error(
      "getEstimateById estimate error:",
      estimateError
    )

    return {
      data: null,
      error:
        estimateError.message,
    }
  }

  if (!estimate) {
    return {
      data: null,
      error:
        "Estimate not found.",
    }
  }

  /*
  |--------------------------------------------------------------------------
  | ITEMS
  |--------------------------------------------------------------------------
  */

  const {
    data: items,
    error: itemsError,
  } = await supabase
    .from("estimate_items")
    .select(`
      id,
      estimate_id,
      item_number,
      description,
      unit,
      quantity,
      rate,
      category,
      material_id,
      amount
    `)
    .eq(
      "estimate_id",
      estimateId
    )
    .order("item_number", {
      ascending: true,
    })

  if (itemsError) {
    console.error(
      "getEstimateById items error:",
      itemsError
    )

    return {
      data: null,
      error:
        itemsError.message,
    }
  }

  const detail: EstimateDetail = {
    id:
      estimate.id,

    organization_id:
      estimate.organization_id,

    estimate_number:
      estimate.estimate_number,

    title:
      estimate.title,

    client_id:
      estimate.client_id,

    client_name:
      estimate.client_name,

    requested_by:
      estimate.requested_by,

    project_type:
      estimate.project_type,

    status:
      estimate.status as EstimateStatus,

    total_amount:
      Number(
        estimate.total_amount ?? 0
      ),

    pdf_document_url:
      estimate.pdf_document_url,

    shared_at:
      estimate.shared_at,

    confirmed_at:
      estimate.confirmed_at,

    converted_project_id:
      estimate.converted_project_id,

    notes:
      estimate.notes,

    created_by:
      estimate.created_by,

    created_at:
      estimate.created_at,

    updated_at:
      estimate.updated_at,

    items:
      (items ?? []).map(
        (item) => ({
          id:
            item.id,

          estimate_id:
            item.estimate_id,

          item_number:
            Number(
              item.item_number
            ),

          description:
            item.description,

          unit:
            item.unit,

          quantity:
            Number(
              item.quantity
            ),

          rate:
            Number(
              item.rate
            ),

          category:
            item.category as EstimateCategory,

          material_id:
            item.material_id,

          amount:
            Number(
              item.amount ?? 0
            ),
        })
      ),
  }

  return {
    data: detail,
    error: null,
  }
}

/*
|--------------------------------------------------------------------------
| UPDATE ESTIMATE
|--------------------------------------------------------------------------
|
| Frontend allows draft estimates to be edited.
|
| DB itself locks:
|
| confirmed
| converted
|
|--------------------------------------------------------------------------
*/

export async function updateEstimate(
  estimateId: string,
  input: UpdateEstimateInput
): Promise<{
  success: boolean
  error?: string
}> {
  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      success: false,
      error:
        error ??
        "Unable to find owner organization.",
    }
  }

  if (!estimateId) {
    return {
      success: false,
      error:
        "Estimate ID is required.",
    }
  }

  const title =
    input.title?.trim()

  const clientName =
    input.client_name?.trim()

  if (!title) {
    return {
      success: false,
      error:
        "Estimate title is required.",
    }
  }

  if (!clientName) {
    return {
      success: false,
      error:
        "Client name is required.",
    }
  }

  const itemValidationError =
    validateEstimateItems(
      input.items
    )

  if (itemValidationError) {
    return {
      success: false,
      error:
        itemValidationError,
    }
  }

  /*
  |--------------------------------------------------------------------------
  | CHECK CURRENT STATUS
  |--------------------------------------------------------------------------
  */

  const {
    data: currentEstimate,
    error: currentError,
  } = await supabase
    .from("estimates")
    .select("id, status")
    .eq("id", estimateId)
    .eq(
      "organization_id",
      organizationId
    )
    .maybeSingle()

  if (currentError) {
    return {
      success: false,
      error:
        currentError.message,
    }
  }

  if (!currentEstimate) {
    return {
      success: false,
      error:
        "Estimate not found.",
    }
  }

  if (
    currentEstimate.status !==
    "draft"
  ) {
    return {
      success: false,
      error:
        "Only draft estimates can be edited.",
    }
  }

  /*
  |--------------------------------------------------------------------------
  | UPDATE ESTIMATE HEADER
  |--------------------------------------------------------------------------
  */

  const {
    error: updateError,
  } = await supabase
    .from("estimates")
    .update({
      title,

      client_id:
        input.client_id || null,

      client_name:
        clientName,

      requested_by:
        input.requested_by
          ?.trim() || null,

      project_type:
        input.project_type
          ?.trim() || null,

      notes:
        input.notes?.trim() ||
        null,
    })
    .eq("id", estimateId)
    .eq(
      "organization_id",
      organizationId
    )

  if (updateError) {
    console.error(
      "updateEstimate error:",
      updateError
    )

    return {
      success: false,
      error:
        updateError.message,
    }
  }

  /*
  |--------------------------------------------------------------------------
  | REPLACE ITEMS
  |--------------------------------------------------------------------------
  */

  const {
    error: deleteError,
  } = await supabase
    .from("estimate_items")
    .delete()
    .eq(
      "estimate_id",
      estimateId
    )

  if (deleteError) {
    console.error(
      "Delete estimate items error:",
      deleteError
    )

    return {
      success: false,
      error:
        deleteError.message,
    }
  }

  const itemRows =
    input.items.map(
      (item, index) => ({
        estimate_id:
          estimateId,

        item_number:
          index + 1,

        description:
          item.description.trim(),

        unit:
          item.unit.trim(),

        quantity:
          Number(item.quantity),

        rate:
          Number(item.rate),

        category:
          item.category,

        material_id:
          item.material_id ||
          null,
      })
    )

  const {
    error: insertError,
  } = await supabase
    .from("estimate_items")
    .insert(itemRows)

  if (insertError) {
    console.error(
      "Insert updated estimate items error:",
      insertError
    )

    return {
      success: false,
      error:
        insertError.message,
    }
  }

  revalidatePath(
    "/dashboard/owner/estimation"
  )

  revalidatePath(
    `/dashboard/owner/estimation/${estimateId}`
  )

  revalidatePath(
    `/dashboard/owner/estimation/${estimateId}/edit`
  )

  return {
    success: true,
  }
}


/*
|--------------------------------------------------------------------------
| ESTIMATE ITEM MUTATIONS
|--------------------------------------------------------------------------
|
| Individual BOQ item add / edit / delete actions used from the estimate
| detail page. Items can only be changed while the estimate is in draft.
| material_id is intentionally saved as null because Linked Material is
| not part of this flow.
|
|--------------------------------------------------------------------------
*/

const allowedEstimateCategories: EstimateCategory[] = [
  "material",
  "equipment",
  "labour",
  "subcontractor",
  "other",
]

function validateEstimateItemMutation(
  input: EstimateItemMutationInput
): string | null {
  if (!input.description?.trim()) {
    return "Description is required."
  }

  if (!input.unit?.trim()) {
    return "Unit is required."
  }

  const quantity = Number(input.quantity)

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return "Quantity must be greater than 0."
  }

  const rate = Number(input.rate)

  if (!Number.isFinite(rate) || rate < 0) {
    return "Rate cannot be negative."
  }

  if (!allowedEstimateCategories.includes(input.category)) {
    return "Invalid category."
  }

  return null
}

async function getDraftEstimateForItemMutation(
  estimateId: string
): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>>
  organizationId: string | null
  success: boolean
  error?: string
}> {
  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      supabase,
      organizationId,
      success: false,
      error:
        error ??
        "Unable to find owner organization.",
    }
  }

  if (!estimateId) {
    return {
      supabase,
      organizationId,
      success: false,
      error: "Estimate ID is required.",
    }
  }

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select("id, status")
    .eq("id", estimateId)
    .eq("organization_id", organizationId)
    .maybeSingle()

  if (estimateError) {
    return {
      supabase,
      organizationId,
      success: false,
      error: estimateError.message,
    }
  }

  if (!estimate) {
    return {
      supabase,
      organizationId,
      success: false,
      error: "Estimate not found.",
    }
  }

  if (estimate.status !== "draft") {
    return {
      supabase,
      organizationId,
      success: false,
      error: "Only draft estimate items can be changed.",
    }
  }

  return {
    supabase,
    organizationId,
    success: true,
  }
}

export async function addEstimateItem(
  estimateId: string,
  input: EstimateItemMutationInput
): Promise<{
  success: boolean
  error?: string
}> {
  const validationError =
    validateEstimateItemMutation(input)

  if (validationError) {
    return {
      success: false,
      error: validationError,
    }
  }

  const context =
    await getDraftEstimateForItemMutation(
      estimateId
    )

  if (!context.success) {
    return {
      success: false,
      error:
        context.error ??
        "Unable to add estimate item.",
    }
  }

  const { supabase } = context

  const {
    data: lastItem,
    error: lastItemError,
  } = await supabase
    .from("estimate_items")
    .select("item_number")
    .eq("estimate_id", estimateId)
    .order("item_number", {
      ascending: false,
    })
    .limit(1)
    .maybeSingle()

  if (lastItemError) {
    return {
      success: false,
      error: lastItemError.message,
    }
  }

  const nextItemNumber =
    Number(lastItem?.item_number ?? 0) + 1

  const { error: insertError } =
    await supabase
      .from("estimate_items")
      .insert({
        estimate_id: estimateId,
        item_number: nextItemNumber,
        description:
          input.description.trim(),
        unit: input.unit.trim(),
        quantity: Number(input.quantity),
        rate: Number(input.rate),
        category: input.category,
        material_id: null,
      })

  if (insertError) {
    console.error(
      "addEstimateItem error:",
      insertError
    )

    return {
      success: false,
      error: insertError.message,
    }
  }

  revalidatePath(
    "/dashboard/owner/estimation"
  )

  revalidatePath(
    `/dashboard/owner/estimation/${estimateId}`
  )

  return {
    success: true,
  }
}

export async function updateEstimateItem(
  estimateId: string,
  itemId: string,
  input: EstimateItemMutationInput
): Promise<{
  success: boolean
  error?: string
}> {
  const validationError =
    validateEstimateItemMutation(input)

  if (validationError) {
    return {
      success: false,
      error: validationError,
    }
  }

  if (!itemId) {
    return {
      success: false,
      error: "Estimate item ID is required.",
    }
  }

  const context =
    await getDraftEstimateForItemMutation(
      estimateId
    )

  if (!context.success) {
    return {
      success: false,
      error:
        context.error ??
        "Unable to update estimate item.",
    }
  }

  const { supabase } = context

  const {
    data: existingItem,
    error: existingItemError,
  } = await supabase
    .from("estimate_items")
    .select("id")
    .eq("id", itemId)
    .eq("estimate_id", estimateId)
    .maybeSingle()

  if (existingItemError) {
    return {
      success: false,
      error: existingItemError.message,
    }
  }

  if (!existingItem) {
    return {
      success: false,
      error: "Estimate item not found.",
    }
  }

  const { error: updateError } =
    await supabase
      .from("estimate_items")
      .update({
        description:
          input.description.trim(),
        unit: input.unit.trim(),
        quantity: Number(input.quantity),
        rate: Number(input.rate),
        category: input.category,
        material_id: null,
      })
      .eq("id", itemId)
      .eq("estimate_id", estimateId)

  if (updateError) {
    console.error(
      "updateEstimateItem error:",
      updateError
    )

    return {
      success: false,
      error: updateError.message,
    }
  }

  revalidatePath(
    "/dashboard/owner/estimation"
  )

  revalidatePath(
    `/dashboard/owner/estimation/${estimateId}`
  )

  return {
    success: true,
  }
}

export async function deleteEstimateItem(
  estimateId: string,
  itemId: string
): Promise<{
  success: boolean
  error?: string
}> {
  if (!itemId) {
    return {
      success: false,
      error: "Estimate item ID is required.",
    }
  }

  const context =
    await getDraftEstimateForItemMutation(
      estimateId
    )

  if (!context.success) {
    return {
      success: false,
      error:
        context.error ??
        "Unable to delete estimate item.",
    }
  }

  const { supabase } = context

  const { error: deleteError } =
    await supabase
      .from("estimate_items")
      .delete()
      .eq("id", itemId)
      .eq("estimate_id", estimateId)

  if (deleteError) {
    console.error(
      "deleteEstimateItem error:",
      deleteError
    )

    return {
      success: false,
      error: deleteError.message,
    }
  }

  revalidatePath(
    "/dashboard/owner/estimation"
  )

  revalidatePath(
    `/dashboard/owner/estimation/${estimateId}`
  )

  return {
    success: true,
  }
}

/*
|--------------------------------------------------------------------------
| CHANGE ESTIMATE STATUS
|--------------------------------------------------------------------------
|
| Application workflow:
|
| draft
|   ↓
| shared
|   ↓
| confirmed
|
| converted is performed by project conversion trigger.
|
|--------------------------------------------------------------------------
*/

export async function changeEstimateStatus(
  estimateId: string,
  nextStatus: EstimateStatus
): Promise<{
  success: boolean
  error?: string
}> {
  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      success: false,
      error:
        error ??
        "Unable to find owner organization.",
    }
  }

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select(`
      id,
      status
    `)
    .eq("id", estimateId)
    .eq(
      "organization_id",
      organizationId
    )
    .maybeSingle()

  if (estimateError) {
    return {
      success: false,
      error:
        estimateError.message,
    }
  }

  if (!estimate) {
    return {
      success: false,
      error:
        "Estimate not found.",
    }
  }

  const currentStatus =
    estimate.status as EstimateStatus

  /*
  |--------------------------------------------------------------------------
  | VALID TRANSITIONS
  |--------------------------------------------------------------------------
  */

  const allowedTransition =
    (currentStatus === "draft" &&
      nextStatus === "shared") ||
    (currentStatus === "shared" &&
      nextStatus === "draft") ||
    (currentStatus === "shared" &&
      nextStatus === "confirmed")

  if (!allowedTransition) {
    return {
      success: false,
      error:
        `Invalid estimate status change: ${currentStatus} → ${nextStatus}`,
    }
  }

  const updateValues: {
    status: EstimateStatus
    shared_at?: string | null
    confirmed_at?: string | null
  } = {
    status:
      nextStatus,
  }

  const now =
    new Date().toISOString()

  if (
    nextStatus === "shared"
  ) {
    updateValues.shared_at =
      now
  }

  if (
    nextStatus === "draft"
  ) {
    // A shared estimate is being revised.
    // Clear the previous share/confirm timestamps so the next
    // Share action records the latest revision date.
    updateValues.shared_at = null
    updateValues.confirmed_at = null
  }

  if (
    nextStatus === "confirmed"
  ) {
    updateValues.confirmed_at =
      now
  }

  const {
    error: updateError,
  } = await supabase
    .from("estimates")
    .update(updateValues)
    .eq("id", estimateId)
    .eq(
      "organization_id",
      organizationId
    )

  if (updateError) {
    console.error(
      "changeEstimateStatus error:",
      updateError
    )

    return {
      success: false,
      error:
        updateError.message,
    }
  }

  revalidatePath(
    "/dashboard/owner/estimation"
  )

  revalidatePath(
    `/dashboard/owner/estimation/${estimateId}`
  )

  return {
    success: true,
  }
}

/*
|--------------------------------------------------------------------------
| SAVE PDF DOCUMENT URL
|--------------------------------------------------------------------------
|
| This only saves an already-created URL.
|
| Storage upload itself is separate.
|
|--------------------------------------------------------------------------
*/

export async function saveEstimatePdfUrl(
  estimateId: string,
  pdfUrl: string
): Promise<{
  success: boolean
  error?: string
}> {
  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      success: false,
      error:
        error ??
        "Unable to find owner organization.",
    }
  }

  if (!pdfUrl?.trim()) {
    return {
      success: false,
      error:
        "PDF URL is required.",
    }
  }

  const {
    error: updateError,
  } = await supabase
    .from("estimates")
    .update({
      pdf_document_url:
        pdfUrl.trim(),
    })
    .eq("id", estimateId)
    .eq(
      "organization_id",
      organizationId
    )

  if (updateError) {
    return {
      success: false,
      error:
        updateError.message,
    }
  }

  revalidatePath(
    `/dashboard/owner/estimation/${estimateId}`
  )

  return {
    success: true,
  }
}

/*
|--------------------------------------------------------------------------
| CONVERT ESTIMATE TO PROJECT
|--------------------------------------------------------------------------
|
| IMPORTANT:
|
| We DO NOT manually update estimate status here.
|
| We insert a project with:
|
| source_estimate_id
|
| Database trigger:
|
| trg_project_from_estimate
|
| automatically:
|
| 1. checks estimate is confirmed
| 2. creates client if estimate was a lead
| 3. links project_clients
| 4. changes estimate to converted
| 5. sets converted_project_id
|
| NO BOQ logic here.
|
|--------------------------------------------------------------------------
*/

export async function convertEstimate(
  estimateId: string,
  input: ConvertEstimateInput
): Promise<{
  success: boolean
  projectId?: string
  error?: string
}> {
  // ---------------------------------------------
  // GET LOGGED-IN OWNER + ORGANIZATION
  // ---------------------------------------------

  const {
    supabase,
    user,
    organizationId,
    error,
  } = await getOwnerContext()

  if (!user || !organizationId || error) {
    return {
      success: false,
      error:
        error ??
        "Unable to find owner organization.",
    }
  }

  // ---------------------------------------------
  // VALIDATE ESTIMATE ID
  // ---------------------------------------------

  if (!estimateId) {
    return {
      success: false,
      error: "Estimate ID is required.",
    }
  }

  // ---------------------------------------------
  // VALIDATE PROJECT NAME
  // ---------------------------------------------

  const projectName = input.name?.trim()

  if (!projectName) {
    return {
      success: false,
      error: "Project name is required.",
    }
  }

  // ---------------------------------------------
  // VERIFY OWNER MEMBERSHIP
  // ---------------------------------------------

  const {
    data: ownerMembership,
    error: ownerError,
  } = await supabase
    .from("organization_members")
    .select(`
      organization_id,
      role,
      status
    `)
    .eq("organization_id", organizationId)
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .maybeSingle()

  if (ownerError) {
    console.error(
      "Owner verification error:",
      ownerError
    )

    return {
      success: false,
      error: ownerError.message,
    }
  }

  if (!ownerMembership) {
    return {
      success: false,
      error:
        "You are not an active owner of this organization.",
    }
  }

  // ---------------------------------------------
  // GET / VERIFY ESTIMATE
  // ---------------------------------------------

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select(`
      id,
      organization_id,
      status,
      converted_project_id,
      total_amount
    `)
    .eq("id", estimateId)
    .eq(
      "organization_id",
      organizationId
    )
    .maybeSingle()

  if (estimateError) {
    console.error(
      "Estimate verification error:",
      estimateError
    )

    return {
      success: false,
      error: estimateError.message,
    }
  }

  if (!estimate) {
    return {
      success: false,
      error:
        "Estimate not found or does not belong to this organization.",
    }
  }

  // ---------------------------------------------
  // CHECK IF ALREADY CONVERTED
  // ---------------------------------------------

  if (estimate.status === "converted") {
    return {
      success: false,
      projectId:
        estimate.converted_project_id ??
        undefined,
      error:
        "Estimate is already converted.",
    }
  }

  // ---------------------------------------------

// ONLY CONFIRMED ESTIMATE CAN CONVERT

if (estimate.status !== "confirmed") {
  return {
    success: false,
    error: "Only confirmed estimates can be converted.",
  }
}
  // ---------------------------------------------
  // VALIDATE BUDGET
  // ---------------------------------------------

  let budget: number | null = null

  if (
    input.budget !== null &&
    input.budget !== undefined
  ) {
    budget = Number(input.budget)

    if (
      !Number.isFinite(budget) ||
      budget < 0
    ) {
      return {
        success: false,
        error:
          "Budget must be a valid positive number.",
      }
    }
  }

  // If project budget not entered,
  // use estimate total.
  if (budget === null) {
    budget = Number(
      estimate.total_amount ?? 0
    )
  }

  // ---------------------------------------------
  // VALIDATE FLOOR COUNT
  // ---------------------------------------------

  let floorCount: number | null = null

  if (
    input.floor_count !== null &&
    input.floor_count !== undefined
  ) {
    floorCount = Number(
      input.floor_count
    )

    if (
      !Number.isInteger(floorCount) ||
      floorCount < 0
    ) {
      return {
        success: false,
        error:
          "Floor count must be a valid whole number.",
      }
    }
  }

  // ---------------------------------------------
  // VALIDATE LABOUR MODEL
  // ---------------------------------------------

  const validLabourModels: LabourModel[] = [
    "direct_workers",
    "contractor_crews",
    "hybrid",
  ]

  const labourModel =
    input.labour_model ?? null

  if (
    labourModel &&
    !validLabourModels.includes(
      labourModel
    )
  ) {
    return {
      success: false,
      error: "Invalid labour model.",
    }
  }

  // ---------------------------------------------
  // CREATE PROJECT
  // ---------------------------------------------

  const {
    data: project,
    error: projectError,
  } = await supabase
    .from("projects")
    .insert({
      organization_id:
        organizationId,

      name:
        projectName,

      status:
        "planning",

      project_type:
        input.project_type?.trim() ||
        null,

      budget:
        budget,

      manager_name:
        input.manager_name?.trim() ||
        null,

      floor_count:
        floorCount,

      labour_model:
        labourModel,

      source_estimate_id:
        estimateId,
    })
    .select("id")
    .single()

  // ---------------------------------------------
  // PROJECT INSERT ERROR
  // ---------------------------------------------

  if (
    projectError ||
    !project
  ) {
    console.error(
      "convertEstimate project error:",
      projectError
    )

    return {
      success: false,
      error:
        projectError?.message ??
        "Unable to convert estimate to project.",
    }
  }

  // ---------------------------------------------
  // REFRESH ESTIMATION PAGES
  // ---------------------------------------------

  revalidatePath(
    "/dashboard/owner/estimation"
  )

  revalidatePath(
    `/dashboard/owner/estimation/${estimateId}`
  )

  // ---------------------------------------------
  // REFRESH PROJECT PAGES
  // ---------------------------------------------

  revalidatePath(
    "/dashboard/owner/projects"
  )

  revalidatePath(
    `/dashboard/owner/projects/${project.id}`
  )

  // ---------------------------------------------
  // SUCCESS
  // ---------------------------------------------

  return {
    success: true,
    projectId: project.id,
  }
}