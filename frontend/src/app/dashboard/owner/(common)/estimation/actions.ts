"use server"

import { createClient } from "@/lib/supabase/server"
import type { SupabaseClient } from "@supabase/supabase-js"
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

export type LabourModel =
  | "direct_workers"
  | "contractor_crews"
  | "hybrid"

export type ProjectStatus =
  | "planning"
  | "active"
  | "on_hold"
  | "completed"
  | "cancelled"
  | "archived"

export type EstimateCategoryRow = {
  id: string
  estimate_id: string
  item_number: number
  category: string
  lump_sum: number
}

export type EstimateSqftEntry = {
  id: string
  estimate_id: string
  item_number: number
  description: string
  area_sqft: number
  rate_per_sqft: number
  amount: number
  created_at: string
  updated_at: string
}

export type EstimateOtherLineType = "fixed_amount" | "percent_contract"

export type EstimateOtherEntry = {
  id: string
  estimate_id: string
  item_number: number
  line_type: EstimateOtherLineType
  description: string
  amount_value: number | null
  percent_value: number | null
  amount: number
  created_at: string
  updated_at: string
}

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
  category_total: number
  category_filled: number
}

export type EstimateDetail = EstimateListItem & {
  categories: EstimateCategoryRow[]
  sqft_entries: EstimateSqftEntry[]
  other_entries: EstimateOtherEntry[]
}

export type CreateEstimateInput = {
  title: string
  client_name: string
  requested_by?: string | null
  project_type?: string | null
}

export type UpdateCategoryInput = {
  category?: string
  lump_sum?: number
}

export type CreateSqftEntryInput = {
  description: string
  area_sqft: number
  rate_per_sqft: number
}

export type UpdateSqftEntryInput = {
  description?: string
  area_sqft?: number
  rate_per_sqft?: number
}

export type CreateOtherEntryInput = {
  line_type: EstimateOtherLineType
  description?: string
  amount_value?: number
  percent_value?: number
}

export type UpdateOtherEntryInput = {
  description?: string
  amount_value?: number
  percent_value?: number
}

export type ConvertEstimateInput = {
  name: string
  project_type?: string | null
  status?: ProjectStatus | null
  address?: string | null
  manager_name?: string | null
  budget?: number | null
  floor_count?: number | null
  start_date?: string | null
  target_completion_date?: string | null
  labour_model: LabourModel
}

/*
|--------------------------------------------------------------------------
| OWNER / ORG CONTEXT
|--------------------------------------------------------------------------
*/

async function getOrgContext() {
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
      isOwner: false,
      error: userError?.message ?? "You are not logged in.",
    }
  }

  const {
    data: membership,
    error: membershipError,
  } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle()

  if (membershipError) {
    console.error("Member context error:", membershipError)
    return {
      supabase,
      user,
      organizationId: null,
      isOwner: false,
      error: membershipError.message,
    }
  }

  if (!membership) {
    return {
      supabase,
      user,
      organizationId: null,
      isOwner: false,
      error: "Active organization not found.",
    }
  }

  return {
    supabase,
    user,
    organizationId: membership.organization_id as string,
    isOwner: membership.role === "owner",
    error: null,
  }
}

/*
|--------------------------------------------------------------------------
| CATEGORY DISPLAY HELPERS
|--------------------------------------------------------------------------
*/

const STANDARD_CATEGORIES = [
  "Earthwork",
  "Structural",
  "Masonry",
  "Electrical",
  "Plumbing",
]

const STANDARD_LITERAL: Record<string, number> = {
  earthwork: 1,
  structural: 2,
  masonry: 3,
  electrical: 4,
  plumbing: 5,
}

/*
|--------------------------------------------------------------------------
| SCHEMA-RESILIENT CATEGORY HELPERS
|--------------------------------------------------------------------------
|
| The `item_number` column only exists after migration
| 20260917000000_estimation_module.sql is applied. Until then fall back to
| reading/writing the rows without it so the app keeps working.
|
|--------------------------------------------------------------------------
*/

async function ensureItemNumberColumn(
  supabase: SupabaseClient
): Promise<boolean> {
  const { error } = await supabase
    .from("estimate_categories")
    .select("item_number")
    .limit(1)

  return !error
}

type CategoryRowResult = {
  rows: Array<{
    id: string
    estimate_id: string
    item_number: number
    category: string
    lump_sum: number
  }>
  hasItemNumber: boolean
}

async function getEstimateCategoryRows(
  supabase: SupabaseClient,
  estimateId: string
): Promise<{ data: CategoryRowResult | null; error: string | null }> {
  const ordered = await supabase
    .from("estimate_categories")
    .select("id, estimate_id, item_number, category, lump_sum")
    .eq("estimate_id", estimateId)
    .order("item_number", { ascending: true })
    .order("category", { ascending: true })

  if (!ordered.error) {
    return {
      data: {
        rows: (ordered.data ?? []).map((row, index) => ({
          id: row.id,
          estimate_id: row.estimate_id,
          item_number: Number(row.item_number ?? index + 1),
          category: row.category,
          lump_sum: Number(row.lump_sum ?? 0),
        })),
        hasItemNumber: true,
      },
      error: null,
    }
  }

  const plain = await supabase
    .from("estimate_categories")
    .select("id, estimate_id, category, lump_sum")
    .eq("estimate_id", estimateId)
    .order("category", { ascending: true })

  if (plain.error) {
    console.error("categories error:", plain.error)
    return { data: null, error: plain.error.message }
  }

  return {
    data: {
      rows: (plain.data ?? []).map((row, index) => ({
        id: row.id,
        estimate_id: row.estimate_id,
        item_number: index + 1,
        category: row.category,
        lump_sum: Number(row.lump_sum ?? 0),
      })),
      hasItemNumber: false,
    },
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
  const { supabase, user, organizationId, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { data: [], error: error ?? "Unable to find organization." }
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
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false })

  if (queryError) {
    console.error("getEstimates error:", queryError)
    return { data: [], error: queryError.message }
  }

  const estimateIds = (data ?? []).map((e) => e.id)
  const countMap = new Map<string, { total: number; filled: number }>()

  if (estimateIds.length > 0) {
    estimateIds.forEach((id) => countMap.set(id, { total: 0, filled: 0 }))

    const { data: categoryRows, error: countError } = await supabase
      .from("estimate_categories")
      .select("estimate_id, lump_sum")
      .in("estimate_id", estimateIds)

    if (countError) {
      console.error("category count error:", countError)
    } else {
      for (const row of categoryRows ?? []) {
        const entry = countMap.get(row.estimate_id)
        if (!entry) continue
        entry.total += 1
        if (Number(row.lump_sum) > 0) entry.filled += 1
      }
    }
  }

  const list: EstimateListItem[] = (data ?? []).map((e) => {
    const counts = countMap.get(e.id) ?? { total: 0, filled: 0 }
    return {
      id: e.id,
      estimate_number: e.estimate_number,
      title: e.title,
      client_id: e.client_id,
      client_name: e.client_name,
      requested_by: e.requested_by,
      project_type: e.project_type,
      status: e.status as EstimateStatus,
      total_amount: Number(e.total_amount ?? 0),
      pdf_document_url: e.pdf_document_url,
      shared_at: e.shared_at,
      confirmed_at: e.confirmed_at,
      converted_project_id: e.converted_project_id,
      notes: e.notes,
      created_at: e.created_at,
      updated_at: e.updated_at,
      category_total: counts.total,
      category_filled: counts.filled,
    }
  })

  return { data: list, error: null }
}

/*
|--------------------------------------------------------------------------
| GET ESTIMATE DETAIL
|--------------------------------------------------------------------------
*/

export async function getEstimateById(
  estimateId: string
): Promise<{
  data: EstimateDetail | null
  error: string | null
}> {
  const { supabase, user, organizationId, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { data: null, error: error ?? "Unable to find organization." }
  }

  const {
    data: estimate,
    error: estimateError,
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
    .eq("id", estimateId)
    .eq("organization_id", organizationId)
    .maybeSingle()

  if (estimateError) {
    console.error("getEstimateById error:", estimateError)
    return { data: null, error: estimateError.message }
  }

  if (!estimate) {
    return { data: null, error: "Estimate not found." }
  }

  const {
    data: categoryResult,
    error: categoryError,
  } = await getEstimateCategoryRows(supabase, estimateId)

  if (categoryError || !categoryResult) {
    return { data: null, error: categoryError ?? "Unable to load categories." }
  }

  const categoryRows = categoryResult.rows

  const {
    data: sqftResult,
    error: sqftError,
  } = await supabase
    .from("estimate_sqft_entries")
    .select("*")
    .eq("estimate_id", estimateId)
    .order("item_number", { ascending: true })

  if (sqftError) {
    return { data: null, error: sqftError.message }
  }

  const sqftRows = sqftResult ?? []

  const {
    data: otherResult,
    error: otherError,
  } = await supabase
    .from("estimate_other_entries")
    .select("*")
    .eq("estimate_id", estimateId)
    .order("item_number", { ascending: true })

  if (otherError) {
    return { data: null, error: otherError.message }
  }

  const otherRows = otherResult ?? []

  const total = Number(estimate.total_amount ?? 0)

  const categoryTotal = categoryRows.length
  const categoryFilled = categoryRows.filter(
    (c) => Number(c.lump_sum) > 0
  ).length

  return {
    data: {
      id: estimate.id,
      estimate_number: estimate.estimate_number,
      title: estimate.title,
      client_id: estimate.client_id,
      client_name: estimate.client_name,
      requested_by: estimate.requested_by,
      project_type: estimate.project_type,
      status: estimate.status as EstimateStatus,
      total_amount: total,
      pdf_document_url: estimate.pdf_document_url,
      shared_at: estimate.shared_at,
      confirmed_at: estimate.confirmed_at,
      converted_project_id: estimate.converted_project_id,
      notes: estimate.notes,
      created_at: estimate.created_at,
      updated_at: estimate.updated_at,
      category_total: categoryTotal,
      category_filled: categoryFilled,
      categories: categoryRows.map((row) => ({
        id: row.id,
        estimate_id: row.estimate_id,
        item_number: row.item_number,
        category: row.category,
        lump_sum: row.lump_sum,
      })),
      sqft_entries: sqftRows.map((row) => ({
        id: row.id,
        estimate_id: row.estimate_id,
        item_number: row.item_number,
        description: row.description,
        area_sqft: Number(row.area_sqft),
        rate_per_sqft: Number(row.rate_per_sqft),
        amount: Number(row.amount),
        created_at: row.created_at,
        updated_at: row.updated_at,
      })),
      other_entries: otherRows.map((row) => ({
        id: row.id,
        estimate_id: row.estimate_id,
        item_number: row.item_number,
        line_type: row.line_type as EstimateOtherLineType,
        description: row.description,
        amount_value:
          row.amount_value != null ? Number(row.amount_value) : null,
        percent_value:
          row.percent_value != null ? Number(row.percent_value) : null,
        amount: Number(row.amount),
        created_at: row.created_at,
        updated_at: row.updated_at,
      })),
    },
    error: null,
  }
}

/*
|--------------------------------------------------------------------------
| CREATE ESTIMATE DRAFT
|--------------------------------------------------------------------------
|
| Only the org owner can write. The DB assigns estimate_number and seeds
| the 5 standard categories (draft status, all open for editing).
|
|--------------------------------------------------------------------------
*/

export async function createEstimate(
  input: CreateEstimateInput
): Promise<{
  success: boolean
  estimateId?: string
  error?: string
}> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can create estimates." }
  }

  const title = input.title?.trim()

  const clientName = input.client_name?.trim()

  if (!title) {
    return { success: false, error: "Estimate title is required." }
  }

  if (!clientName) {
    return { success: false, error: "Client / Company is required." }
  }

  const { data, error: insertError } = await supabase
    .from("estimates")
    .insert({
      organization_id: organizationId,
      title,
      client_name: clientName,
      requested_by: input.requested_by?.trim() || null,
      project_type: input.project_type?.trim() || null,
      status: "draft",
      created_by: user.id,
    })
    .select("id")
    .single()

  if (insertError || !data) {
    console.error("createEstimate error:", insertError)
    return { success: false, error: insertError?.message ?? "Unable to create estimate." }
  }

  const estimateId = data.id

  // The DB auto-seeds the 5 standard categories (without item_number). Give
  // them a deterministic display order, and normalize the seeded names to the
  // capitalized display labels. If the trigger ever changes, still end up
  // with the standard 5 defaults.
  await assignStandardCategoryOrder(estimateId)

  revalidatePath("/dashboard/owner/estimation")

  return { success: true, estimateId }
}

async function assignStandardCategoryOrder(estimateId: string) {
  const { supabase } = await getOrgContext()

  const hasItemNumber = await ensureItemNumberColumn(supabase)

  const { data: rows } = await supabase
    .from("estimate_categories")
    .select("id, category")
    .eq("estimate_id", estimateId)

  if (!rows || rows.length === 0) return

  const remaining: string[] = []

  for (const row of rows) {
    const key = row.category?.toLowerCase()
    const standardIndex =
      key !== undefined ? STANDARD_LITERAL[key] : undefined

    if (standardIndex !== undefined) {
      if (hasItemNumber) {
        await supabase
          .from("estimate_categories")
          .update({ item_number: standardIndex, category: STANDARD_CATEGORIES[standardIndex - 1] })
          .eq("id", row.id)
      } else {
        await supabase
          .from("estimate_categories")
          .update({ category: STANDARD_CATEGORIES[standardIndex - 1] })
          .eq("id", row.id)
      }
    } else {
      remaining.push(row.id)
    }
  }

  if (!hasItemNumber) return

  // Start extras after the standard five.
  let next = remaining.length + STANDARD_CATEGORIES.length + 1

  for (const id of remaining) {
    await supabase
      .from("estimate_categories")
      .update({ item_number: next })
      .eq("id", id)
    next += 1
  }
}

/*
|--------------------------------------------------------------------------
| UPDATE CATEGORY (rename / lump sum)
|--------------------------------------------------------------------------
|
| Auto-saved per row from the detail page. The DB lock trigger enforces the
| confirmed/converted read-only rule; draft + shared stay editable.
|
|--------------------------------------------------------------------------
*/

export async function updateCategory(
  estimateId: string,
  categoryId: string,
  input: UpdateCategoryInput
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  if (!estimateId || !categoryId) {
    return { success: false, error: "Category is required." }
  }

  const patch: Record<string, string | number> = {}

  if (input.category !== undefined) {
    const name = input.category.trim()
    if (!name) {
      return { success: false, error: "Category name cannot be empty." }
    }
    patch.category = name
  }

  if (input.lump_sum !== undefined) {
    const raw = input.lump_sum

    if (!Number.isFinite(Number(raw)) || Number(raw) < 0) {
      return { success: false, error: "Lump sum must be a valid positive number." }
    }
    patch.lump_sum = Number(raw)
  }

  if (Object.keys(patch).length === 0) {
    return { success: false, error: "Nothing to update." }
  }

  const { error: updateError } = await supabase
    .from("estimate_categories")
    .update(patch)
    .eq("id", categoryId)
    .eq("estimate_id", estimateId)

  if (updateError) {
    console.error("updateCategory error:", updateError)

    if (String(updateError.message).includes("estimate_categories_unique")) {
      return {
        success: false,
        error: "A category with this name already exists in this estimate.",
      }
    }

    return { success: false, error: updateError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true }
}

/*
|--------------------------------------------------------------------------
| ADD CATEGORY
|--------------------------------------------------------------------------
*/

export async function addCategory(
  estimateId: string,
  name?: string
): Promise<{ success: boolean; categoryId?: string; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select("status")
    .eq("id", estimateId)
    .eq("organization_id", organizationId)
    .maybeSingle()

  if (estimateError) {
    return { success: false, error: estimateError.message }
  }

  if (!estimate) {
    return { success: false, error: "Estimate not found." }
  }

  if (estimate.status === "confirmed" || estimate.status === "converted") {
    return { success: false, error: "This estimate is locked." }
  }

  const hasItemNumber = await ensureItemNumberColumn(supabase)

  let nextItemNumber: number

  if (hasItemNumber) {
    const {
      data: maxRow,
      error: maxError,
    } = await supabase
      .from("estimate_categories")
      .select("item_number")
      .eq("estimate_id", estimateId)
      .order("item_number", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (maxError) {
      return { success: false, error: maxError.message }
    }

    nextItemNumber = (Number(maxRow?.item_number ?? 0)) + 1
  } else {
    const { count, error: countError } = await supabase
      .from("estimate_categories")
      .select("id", { count: "exact", head: true })
      .eq("estimate_id", estimateId)

    if (countError) {
      return { success: false, error: countError.message }
    }

    nextItemNumber = Number(count ?? 0) + 1
  }

  const { data, error: insertError } = await supabase
    .from("estimate_categories")
    .insert({
      estimate_id: estimateId,
      category: name?.trim() || "New Category",
      lump_sum: 0,
      ...(hasItemNumber ? { item_number: nextItemNumber } : {}),
    })
    .select("id")
    .single()

  if (insertError) {
    console.error("addCategory error:", insertError)

    if (String(insertError.message).includes("estimate_categories_unique")) {
      return {
        success: false,
        error: "A category with this name already exists in this estimate.",
      }
    }

    if (
      String(insertError.message).includes("invalid input value for enum")
    ) {
      return {
        success: false,
        error:
          "Categories are still locked to the standard 5 in the database. Run the estimation migration (category column to text) to add custom categories.",
      }
    }

    return { success: false, error: insertError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true, categoryId: data.id }
}

/*
|--------------------------------------------------------------------------
| REMOVE CATEGORY
|--------------------------------------------------------------------------
*/

export async function removeCategory(
  estimateId: string,
  categoryId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select("status")
    .eq("id", estimateId)
    .eq("organization_id", organizationId)
    .maybeSingle()

  if (estimateError) {
    return { success: false, error: estimateError.message }
  }

  if (!estimate) {
    return { success: false, error: "Estimate not found." }
  }

  if (estimate.status === "confirmed" || estimate.status === "converted") {
    return { success: false, error: "This estimate is locked." }
  }

  const {
    count,
    error: countError,
  } = await supabase
    .from("estimate_categories")
    .select("id", { count: "exact", head: true })
    .eq("estimate_id", estimateId)

  if (countError) {
    return { success: false, error: countError.message }
  }

  if (Number(count ?? 0) <= 1) {
    return {
      success: false,
      error: "An estimate must keep at least one category.",
    }
  }

  const { error: deleteError } = await supabase
    .from("estimate_categories")
    .delete()
    .eq("id", categoryId)
    .eq("estimate_id", estimateId)

  if (deleteError) {
    console.error("removeCategory error:", deleteError)
    return { success: false, error: deleteError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true }
}

/*
|--------------------------------------------------------------------------
| ADD SQ FT LINE
|--------------------------------------------------------------------------
*/

export async function addSqftEntry(
  estimateId: string,
  input: CreateSqftEntryInput
): Promise<{ success: boolean; entryId?: string; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  const description = input.description?.trim()

  if (!description) {
    return { success: false, error: "Description is required." }
  }

  const areaSqft = Number(input.area_sqft)

  if (!Number.isFinite(areaSqft) || areaSqft <= 0) {
    return { success: false, error: "Area must be a valid positive number." }
  }

  const ratePerSqft = Number(input.rate_per_sqft)

  if (!Number.isFinite(ratePerSqft) || ratePerSqft < 0) {
    return { success: false, error: "Rate must be a valid positive number." }
  }

  const {
    data: maxRow,
    error: maxError,
  } = await supabase
    .from("estimate_sqft_entries")
    .select("item_number")
    .eq("estimate_id", estimateId)
    .order("item_number", { ascending: false })
    .limit(1)
    .maybeSingle()

  let hasItemNumber = true
  let nextItemNumber = 1

  if (maxError) {
    if (!String(maxError.message).includes("item_number")) {
      return { success: false, error: maxError.message }
    }
    hasItemNumber = false
  } else if (maxRow?.item_number !== undefined) {
    nextItemNumber = Number(maxRow.item_number) + 1
  }

  if (!hasItemNumber) {
    const { count, error: countError } = await supabase
      .from("estimate_sqft_entries")
      .select("id", { count: "exact", head: true })
      .eq("estimate_id", estimateId)

    if (countError) {
      return { success: false, error: countError.message }
    }

    nextItemNumber = Number(count ?? 0) + 1
  }

  const { data, error: insertError } = await supabase
    .from("estimate_sqft_entries")
    .insert({
      estimate_id: estimateId,
      item_number: nextItemNumber,
      description,
      area_sqft: areaSqft,
      rate_per_sqft: ratePerSqft,
    })
    .select("id")
    .single()

  if (insertError) {
    console.error("addSqftEntry error:", insertError)

    if (String(insertError.message).includes("estimate is locked")) {
      return { success: false, error: "This estimate is locked." }
    }

    return { success: false, error: insertError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true, entryId: data.id }
}

/*
|--------------------------------------------------------------------------
| UPDATE SQ FT LINE
|--------------------------------------------------------------------------
*/

export async function updateSqftEntry(
  estimateId: string,
  entryId: string,
  input: UpdateSqftEntryInput
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  if (!estimateId || !entryId) {
    return { success: false, error: "Sq-ft line is required." }
  }

  const patch: Record<string, string | number> = {}

  if (input.description !== undefined) {
    const description = input.description.trim()
    if (!description) {
      return { success: false, error: "Description cannot be empty." }
    }
    patch.description = description
  }

  if (input.area_sqft !== undefined) {
    const areaSqft = Number(input.area_sqft)
    if (!Number.isFinite(areaSqft) || areaSqft <= 0) {
      return { success: false, error: "Area must be a valid positive number." }
    }
    patch.area_sqft = areaSqft
  }

  if (input.rate_per_sqft !== undefined) {
    const ratePerSqft = Number(input.rate_per_sqft)
    if (!Number.isFinite(ratePerSqft) || ratePerSqft < 0) {
      return { success: false, error: "Rate must be a valid positive number." }
    }
    patch.rate_per_sqft = ratePerSqft
  }

  if (Object.keys(patch).length === 0) {
    return { success: false, error: "Nothing to update." }
  }

  const { error: updateError } = await supabase
    .from("estimate_sqft_entries")
    .update(patch)
    .eq("id", entryId)
    .eq("estimate_id", estimateId)

  if (updateError) {
    console.error("updateSqftEntry error:", updateError)

    if (String(updateError.message).includes("estimate is locked")) {
      return { success: false, error: "This estimate is locked." }
    }

    return { success: false, error: updateError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true }
}

/*
|--------------------------------------------------------------------------
| REMOVE SQ FT LINE
|--------------------------------------------------------------------------
*/

export async function removeSqftEntry(
  estimateId: string,
  entryId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select("status")
    .eq("id", estimateId)
    .eq("organization_id", organizationId)
    .maybeSingle()

  if (estimateError) {
    return { success: false, error: estimateError.message }
  }

  if (!estimate) {
    return { success: false, error: "Estimate not found." }
  }

  if (estimate.status === "confirmed" || estimate.status === "converted") {
    return { success: false, error: "This estimate is locked." }
  }

  const { error: deleteError } = await supabase
    .from("estimate_sqft_entries")
    .delete()
    .eq("id", entryId)
    .eq("estimate_id", estimateId)

  if (deleteError) {
    console.error("removeSqftEntry error:", deleteError)
    return { success: false, error: deleteError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true }
}

/*
|--------------------------------------------------------------------------
| ADD OTHER LINE (fixed amount or % of contract value)
|--------------------------------------------------------------------------
*/

export async function addOtherEntry(
  estimateId: string,
  input: CreateOtherEntryInput
): Promise<{
  success: boolean
  entryId?: string
  error?: string
}> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  if (!estimateId) {
    return { success: false, error: "Estimate is required." }
  }

  const description = (input.description ?? "New Line").trim()
  if (!description) {
    return { success: false, error: "Description cannot be empty." }
  }

  let amountValue: number | null = null
  let percentValue: number | null = null

  if (input.line_type === "fixed_amount") {
    amountValue = input.amount_value !== undefined ? Number(input.amount_value) : null
    if (amountValue === null || !Number.isFinite(amountValue) || amountValue < 0) {
      return {
        success: false,
        error: "Fixed amount must be a valid non-negative number.",
      }
    }
  } else {
    percentValue = input.percent_value !== undefined ? Number(input.percent_value) : null
    if (percentValue === null || !Number.isFinite(percentValue) || percentValue < 0) {
      return {
        success: false,
        error: "Percentage must be a valid non-negative number.",
      }
    }
  }

  const {
    data: maxRow,
    error: maxError,
  } = await supabase
    .from("estimate_other_entries")
    .select("item_number")
    .eq("estimate_id", estimateId)
    .order("item_number", { ascending: false })
    .limit(1)
    .maybeSingle()

  let hasItemNumber = true
  let nextItemNumber = 1

  if (maxError) {
    if (!String(maxError.message).includes("item_number")) {
      return { success: false, error: maxError.message }
    }
    hasItemNumber = false
  } else if (maxRow?.item_number !== undefined) {
    nextItemNumber = Number(maxRow.item_number) + 1
  }

  if (!hasItemNumber) {
    const { count, error: countError } = await supabase
      .from("estimate_other_entries")
      .select("id", { count: "exact", head: true })
      .eq("estimate_id", estimateId)

    if (countError) {
      return { success: false, error: countError.message }
    }

    nextItemNumber = Number(count ?? 0) + 1
  }

  const { data, error: insertError } = await supabase
    .from("estimate_other_entries")
    .insert({
      estimate_id: estimateId,
      item_number: nextItemNumber,
      line_type: input.line_type,
      description,
      amount_value: amountValue,
      percent_value: percentValue,
      amount: input.line_type === "fixed_amount" ? amountValue : 0,
    })
    .select("id")
    .single()

  if (insertError) {
    console.error("addOtherEntry error:", insertError)

    if (String(insertError.message).includes("estimate is locked")) {
      return { success: false, error: "This estimate is locked." }
    }

    return { success: false, error: insertError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true, entryId: data.id }
}

/*
|--------------------------------------------------------------------------
| UPDATE OTHER LINE
|--------------------------------------------------------------------------
*/

export async function updateOtherEntry(
  estimateId: string,
  entryId: string,
  input: UpdateOtherEntryInput
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  if (!estimateId || !entryId) {
    return { success: false, error: "Line is required." }
  }

  const {
    data: row,
    error: rowError,
  } = await supabase
    .from("estimate_other_entries")
    .select("line_type")
    .eq("id", entryId)
    .eq("estimate_id", estimateId)
    .maybeSingle()

  if (rowError) {
    return { success: false, error: rowError.message }
  }

  if (!row) {
    return { success: false, error: "Line not found." }
  }

  const patch: Record<string, string | number> = {}

  if (input.description !== undefined) {
    const description = input.description.trim()
    if (!description) {
      return { success: false, error: "Description cannot be empty." }
    }
    patch.description = description
  }

  if (input.amount_value !== undefined) {
    if (row.line_type !== "fixed_amount") {
      return {
        success: false,
        error: "Only fixed amount lines accept an amount.",
      }
    }
    const value = Number(input.amount_value)
    if (!Number.isFinite(value) || value < 0) {
      return {
        success: false,
        error: "Fixed amount must be a valid non-negative number.",
      }
    }
    patch.amount_value = value
  }

  if (input.percent_value !== undefined) {
    if (row.line_type !== "percent_contract") {
      return {
        success: false,
        error: "Only % of contract lines accept a percentage.",
      }
    }
    const value = Number(input.percent_value)
    if (!Number.isFinite(value) || value < 0) {
      return {
        success: false,
        error: "Percentage must be a valid non-negative number.",
      }
    }
    patch.percent_value = value
  }

  if (Object.keys(patch).length === 0) {
    return { success: false, error: "Nothing to update." }
  }

  const { error: updateError } = await supabase
    .from("estimate_other_entries")
    .update(patch)
    .eq("id", entryId)
    .eq("estimate_id", estimateId)

  if (updateError) {
    console.error("updateOtherEntry error:", updateError)

    if (String(updateError.message).includes("estimate is locked")) {
      return { success: false, error: "This estimate is locked." }
    }

    return { success: false, error: updateError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true }
}

/*
|--------------------------------------------------------------------------
| REMOVE OTHER LINE
|--------------------------------------------------------------------------
*/

export async function removeOtherEntry(
  estimateId: string,
  entryId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can edit estimates." }
  }

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select("status")
    .eq("id", estimateId)
    .eq("organization_id", organizationId)
    .maybeSingle()

  if (estimateError) {
    return { success: false, error: estimateError.message }
  }

  if (!estimate) {
    return { success: false, error: "Estimate not found." }
  }

  if (estimate.status === "confirmed" || estimate.status === "converted") {
    return { success: false, error: "This estimate is locked." }
  }

  const { error: deleteError } = await supabase
    .from("estimate_other_entries")
    .delete()
    .eq("id", entryId)
    .eq("estimate_id", estimateId)

  if (deleteError) {
    console.error("removeOtherEntry error:", deleteError)
    return { success: false, error: deleteError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)

  return { success: true }
}

/*
|--------------------------------------------------------------------------
| CHANGE ESTIMATE STATUS (forward-only)
|--------------------------------------------------------------------------
*/

const FORWARD_FLOW: Record<string, string[]> = {
  draft: ["shared"],
  shared: ["confirmed"],
  confirmed: [],
  converted: [],
}

export async function changeEstimateStatus(
  estimateId: string,
  next: EstimateStatus
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can change estimate status." }
  }

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select("status, client_name, requested_by")
    .eq("id", estimateId)
    .eq("organization_id", organizationId)
    .maybeSingle()

  if (estimateError) {
    return { success: false, error: estimateError.message }
  }

  if (!estimate) {
    return { success: false, error: "Estimate not found." }
  }

  const current = estimate.status as EstimateStatus

  if (!FORWARD_FLOW[current]?.includes(next)) {
    return {
      success: false,
      error: `Cannot move an estimate from "${current}" to "${next}".`,
    }
  }

  const patch: Record<string, string> = { status: next }

  if (next === "shared") patch["shared_at"] = new Date().toISOString()
  if (next === "confirmed") patch["confirmed_at"] = new Date().toISOString()

  const { error: updateError } = await supabase
    .from("estimates")
    .update(patch)
    .eq("id", estimateId)
    .eq("organization_id", organizationId)

  if (updateError) {
    console.error("changeEstimateStatus error:", updateError)
    return { success: false, error: updateError.message }
  }

  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)
  revalidatePath("/dashboard/owner/estimation")

  return { success: true }
}

/*
|--------------------------------------------------------------------------
| CONVERT ESTIMATE TO PROJECT
|--------------------------------------------------------------------------
|
| The live `projects` table has RLS enabled and no INSERT policy for the
| authenticated role, so a direct insert fails with "new row violates
| row-level security policy". The live DB also ships a broken
| `convert_estimate_to_project` RPC (it reads estimates.project_id, which
| does not exist — the column is converted_project_id) that cannot carry the
| modal's extra project fields anyway.
|
| We therefore call our own SECURITY DEFINER RPC,
| `convert_estimate_with_details(...)`, which performs the validated insert
| (bypasses RLS) with all modal fields, and lets the live conversion trigger
| on the projects insert finalize everything: create the client, link
| project_clients, create one boq_sections row per estimate category
| (lump_sum -> agreed_amount), and flip the estimate to converted with
| converted_project_id.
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
  const { supabase, user, organizationId, isOwner, error } =
    await getOrgContext()

  if (!user || !organizationId || error) {
    return { success: false, error: error ?? "Not authenticated." }
  }

  if (!isOwner) {
    return { success: false, error: "Only the org owner can convert estimates." }
  }

  const projectName = input.name?.trim()

  if (!projectName) {
    return { success: false, error: "Project name is required." }
  }

  if (!input.labour_model) {
    return { success: false, error: "Select a labour model." }
  }

  let budget: number | null = null
  if (input.budget !== null && input.budget !== undefined) {
    budget = Number(input.budget)
    if (!Number.isFinite(budget) || budget < 0) {
      return { success: false, error: "Budget must be a valid positive number." }
    }
  }

  let floorCount: number | null = null
  if (input.floor_count !== null && input.floor_count !== undefined) {
    floorCount = Number(input.floor_count)
    if (!Number.isInteger(floorCount) || floorCount < 0) {
      return { success: false, error: "Floor count must be a valid whole number." }
    }
  }

  const validStatuses: ProjectStatus[] = [
    "planning",
    "active",
    "on_hold",
    "completed",
    "cancelled",
    "archived",
  ]

  const status = input.status ?? "planning"

  if (!validStatuses.includes(status)) {
    return { success: false, error: "Invalid project status." }
  }

  const {
    data: estimate,
    error: estimateError,
  } = await supabase
    .from("estimates")
    .select("id, status, converted_project_id")
    .eq("id", estimateId)
    .eq("organization_id", organizationId)
    .maybeSingle()

  if (estimateError) {
    return { success: false, error: estimateError.message }
  }

  if (!estimate) {
    return { success: false, error: "Estimate not found." }
  }

  if (estimate.status === "converted") {
    return {
      success: false,
      projectId: estimate.converted_project_id ?? undefined,
      error: "Estimate is already converted.",
    }
  }

  if (estimate.status !== "confirmed") {
    return {
      success: false,
      error: "Only confirmed estimates can be converted.",
    }
  }

  const { data: convertData, error: convertError } = await supabase.rpc(
    "convert_estimate_with_details",
    {
      p_estimate_id: estimateId,
      p_name: projectName,
      p_status: status,
      p_project_type: input.project_type?.trim() || null,
      p_address: input.address?.trim() || null,
      p_manager_name: input.manager_name?.trim() || null,
      p_budget: budget,
      p_floor_count: floorCount,
      p_start_date: input.start_date || null,
      p_target_completion_date: input.target_completion_date || null,
      p_labour_model: input.labour_model,
    }
  )

  if (convertError) {
    console.error("convertEstimate RPC error:", convertError)
    return { success: false, error: convertError.message }
  }

  const projectId =
    typeof convertData === "string"
      ? convertData
      : (convertData as { id?: string } | null)?.id ?? undefined

  if (!projectId) {
    return {
      success: false,
      error: "Estimate was converted but the resulting project could not be determined.",
    }
  }

  revalidatePath("/dashboard/owner/estimation")
  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)
  revalidatePath("/dashboard/owner/projects")
  revalidatePath(`/dashboard/owner/projects/${projectId}`)

  return { success: true, projectId }
}