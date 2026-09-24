"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";

const VALID_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
const VALID_ISSUE_STATUSES = ["open", "in_progress", "resolved", "closed"] as const;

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
    return { supabase, user, error: "Project not found or access denied" as const };
  }

  return { supabase, user, error: null };
}

export async function createIssue(
  projectId: string,
  formData: {
    title: string;
    description?: string;
    priority: string;
    assignee_id?: string | null;
    due_date?: string;
    client_visible?: boolean;
  }
): Promise<{ success: boolean; error?: string; issue_id?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  if (!formData.title || formData.title.trim().length === 0) {
    return { success: false, error: "Issue title is required" };
  }

  if (!VALID_PRIORITIES.includes(formData.priority as (typeof VALID_PRIORITIES)[number])) {
    return { success: false, error: "Invalid priority" };
  }

  if (formData.assignee_id) {
    const { data: member } = await supabase
      .from("project_members")
      .select("user_id")
      .eq("project_id", projectId)
      .eq("user_id", formData.assignee_id)
      .eq("status", "active")
      .single();

    if (!member) {
      return { success: false, error: "Assignee is not a member of this project" };
    }
  }

  const { data: issue, error: insertError } = await supabase
    .from("issues")
    .insert({
      project_id: projectId,
      title: formData.title.trim(),
      description: formData.description || null,
      priority: formData.priority,
      assignee_id: formData.assignee_id || null,
      due_date: formData.due_date || null,
      client_visible: formData.client_visible ?? false,
      reporter_id: user!.id,
      status: "open",
    })
    .select("id")
    .single();

  if (insertError) {
    return { success: false, error: friendlyDbError(insertError, "Couldn't create the issue. Please try again.") };
  }

  return { success: true, issue_id: issue.id };
}

export async function updateIssue(
  issueId: string,
  projectId: string,
  updates: {
    status?: string;
    priority?: string;
    assignee_id?: string | null;
    client_visible?: boolean;
    resolution_notes?: string | null;
    due_date?: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: existingIssue } = await supabase
    .from("issues")
    .select("id")
    .eq("id", issueId)
    .eq("project_id", projectId)
    .single();

  if (!existingIssue) {
    return { success: false, error: "Issue not found in this project" };
  }

  if (updates.status && !VALID_ISSUE_STATUSES.includes(updates.status as (typeof VALID_ISSUE_STATUSES)[number])) {
    return { success: false, error: "Invalid status" };
  }

  if (updates.priority && !VALID_PRIORITIES.includes(updates.priority as (typeof VALID_PRIORITIES)[number])) {
    return { success: false, error: "Invalid priority" };
  }

  if (updates.assignee_id !== undefined && updates.assignee_id !== null) {
    const { data: member } = await supabase
      .from("project_members")
      .select("user_id")
      .eq("project_id", projectId)
      .eq("user_id", updates.assignee_id)
      .eq("status", "active")
      .single();

    if (!member) {
      return { success: false, error: "Assignee is not a member of this project" };
    }
  }

  const { error: updateError } = await supabase
    .from("issues")
    .update(updates)
    .eq("id", issueId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't update the issue. Please try again.") };
  }

  return { success: true };
}
