"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { isValidTransition } from "./constants";

async function assertProjectOwner(projectId: string) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { supabase, user: null, error: "Not authenticated" as const };
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .single();

  if (!membership) {
    return { supabase, user, error: "Not an owner" as const };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("organization_id", membership.organization_id)
    .single();

  if (!project) {
    return {
      supabase,
      user,
      error: "Project not found or access denied" as const,
    };
  }

  return { supabase, user, error: null };
}

export async function createSiteUpdate(
  projectId: string,
  formData: {
    update_date: string;
    summary?: string;
    work_completed?: string;
    work_in_progress?: string;
    delays?: string;
    issues_text?: string;
    weather?: string;
    worker_count?: number | null;
  }
): Promise<{ success: boolean; error?: string; site_update_id?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  if (!formData.update_date) {
    return { success: false, error: "Update date is required" };
  }

  if (!formData.summary || formData.summary.trim().length === 0) {
    return { success: false, error: "Summary is required" };
  }

  const { data: siteUpdate, error: insertError } = await supabase
    .from("site_updates")
    .insert({
      project_id: projectId,
      author_id: user!.id,
      update_date: formData.update_date,
      summary: formData.summary!.trim(),
      work_completed: formData.work_completed || null,
      work_in_progress: formData.work_in_progress || null,
      delays: formData.delays || null,
      issues_text: formData.issues_text || null,
      weather: formData.weather || null,
      worker_count: formData.worker_count ?? null,
      status: "draft",
      hidden_from_client: false,
    })
    .select("id")
    .single();

  if (insertError) {
    return { success: false, error: friendlyDbError(insertError, "Couldn't create the site update. Please try again.") };
  }

  return { success: true, site_update_id: siteUpdate.id };
}

export async function updateSiteUpdate(
  siteUpdateId: string,
  projectId: string,
  updates: {
    update_date?: string;
    summary?: string;
    work_completed?: string | null;
    work_in_progress?: string | null;
    delays?: string | null;
    issues_text?: string | null;
    weather?: string | null;
    worker_count?: number | null;
  }
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: siteUpdate } = await supabase
    .from("site_updates")
    .select("id, status")
    .eq("id", siteUpdateId)
    .eq("project_id", projectId)
    .single();

  if (!siteUpdate) {
    return { success: false, error: "Site update not found in this project" };
  }

  if (siteUpdate.status !== "draft") {
    return { success: false, error: "Only draft updates can be edited" };
  }

  if (updates.update_date !== undefined && !updates.update_date) {
    return { success: false, error: "Update date is required" };
  }

  if (updates.summary !== undefined) {
    if (!updates.summary || updates.summary.trim().length === 0) {
      return { success: false, error: "Summary is required" };
    }
    updates.summary = updates.summary.trim();
  }

  const payload: Record<string, unknown> = {
    ...updates,
    last_edited_at: new Date().toISOString(),
    last_edited_by: user!.id,
  };

  const { error: updateError } = await supabase
    .from("site_updates")
    .update(payload)
    .eq("id", siteUpdateId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't update the site update. Please try again.") };
  }

  return { success: true };
}

export async function submitSiteUpdate(
  siteUpdateId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: siteUpdate } = await supabase
    .from("site_updates")
    .select("id, status")
    .eq("id", siteUpdateId)
    .eq("project_id", projectId)
    .single();

  if (!siteUpdate) {
    return { success: false, error: "Site update not found in this project" };
  }

  if (!isValidTransition(siteUpdate.status, "submitted")) {
    return { success: false, error: "Only draft updates can be submitted" };
  }

  const { error: updateError } = await supabase
    .from("site_updates")
    .update({
      status: "submitted",
      submitted_at: new Date().toISOString(),
    })
    .eq("id", siteUpdateId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't submit the site update. Please try again.") };
  }

  return { success: true };
}

export async function toggleClientVisibility(
  siteUpdateId: string,
  projectId: string,
  newValue: boolean
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: siteUpdate } = await supabase
    .from("site_updates")
    .select("id")
    .eq("id", siteUpdateId)
    .eq("project_id", projectId)
    .single();

  if (!siteUpdate) {
    return { success: false, error: "Site update not found in this project" };
  }

  const { error: updateError } = await supabase
    .from("site_updates")
    .update({
      hidden_from_client: newValue,
      last_edited_at: new Date().toISOString(),
      last_edited_by: user!.id,
    })
    .eq("id", siteUpdateId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't update the visibility. Please try again.") };
  }

  return { success: true };
}
