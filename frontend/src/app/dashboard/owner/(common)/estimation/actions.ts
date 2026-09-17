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
| row-level security policy". Live DB thus exposes a SECURITY DEFINER RPC,
| `convert_estimate_to_project(p_estimate_id)`, which performs the
| conversion server-side: requires the estimate to be confirmed, creates
| the client if missing, links project_clients, creates one boq_sections
| row per estimate category (lump_sum -> agreed_amount), and flips the
| estimate to converted with converted_project_id.
|
| Extra modal fields (labour model, manager, budget, ...) are columns on
| projects, but the RPC only accepts the estimate id; we apply them as a
| best-effort UPDATE after conversion and still report success even if the
| UPDATE is blocked by RLS, since the project itself was created.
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
    "convert_estimate_to_project",
    { p_estimate_id: estimateId }
  )

  if (convertError) {
    console.error("convertEstimate RPC error:", convertError)
    return { success: false, error: convertError.message }
  }

  // The RPC return shape is not documented; prefer whatever id it exposes,
  // otherwise fall back to the converted_project_id the live trigger sets.
  const converted = convertData as {
    project_id?: string
    id?: string
  } | null

  let projectId: string | null | undefined =
    converted?.project_id ?? converted?.id ?? null

  if (!projectId) {
    const { data: after } = await supabase
      .from("estimates")
      .select("converted_project_id")
      .eq("id", estimateId)
      .eq("organization_id", organizationId)
      .maybeSingle()

    projectId = after?.converted_project_id
  }

  if (!projectId) {
    return {
      success: false,
      error: "Estimate was converted but the resulting project could not be determined.",
    }
  }

  // Best-effort: apply the modal's optional project fields. The conversion
  // RPC only accepts the estimate id, and these columns sit on projects, so
  // a follow-up UPDATE is needed. If RLS blocks it, the project still
  // exists — don't fail the whole conversion over cosmetic fields.
  const projectPatch: Record<string, unknown> = {
    name: projectName,
    status,
    labour_model: input.labour_model,
  }

  if (input.project_type?.trim()) {
    projectPatch["project_type"] = input.project_type.trim()
  }
  if (input.address?.trim()) {
    projectPatch["address"] = input.address.trim()
  }
  if (input.manager_name?.trim()) {
    projectPatch["manager_name"] = input.manager_name.trim()
  }
  if (budget !== null) {
    projectPatch["budget"] = budget
  }
  if (floorCount !== null) {
    projectPatch["floor_count"] = floorCount
  }
  if (input.start_date) {
    projectPatch["start_date"] = input.start_date
  }
  if (input.target_completion_date) {
    projectPatch["target_completion_date"] = input.target_completion_date
  }

  const { error: patchError } = await supabase
    .from("projects")
    .update(projectPatch)
    .eq("id", projectId)
    .eq("organization_id", organizationId)

  if (patchError) {
    console.warn(
      "convertEstimate: extra project fields could not be applied:",
      patchError.message
    )
  }

  revalidatePath("/dashboard/owner/estimation")
  revalidatePath(`/dashboard/owner/estimation/${estimateId}`)
  revalidatePath("/dashboard/owner/projects")
  revalidatePath(`/dashboard/owner/projects/${projectId}`)

  return { success: true, projectId }
}