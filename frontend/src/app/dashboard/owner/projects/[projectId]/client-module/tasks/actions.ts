"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";

const VALID_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
const VALID_STATUSES = ["todo", "in_progress", "blocked", "completed", "cancelled"] as const;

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

export async function createTask(
  projectId: string,
  formData: {
    title: string;
    description?: string;
    assignee_id?: string | null;
    priority: string;
    due_date?: string;
    phase_id?: string | null;
    milestone_id?: string | null;
  }
): Promise<{ success: boolean; error?: string; task_id?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  if (!formData.title || formData.title.trim().length === 0) {
    return { success: false, error: "Task title is required" };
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

  if (formData.phase_id) {
    const { data: phase } = await supabase
      .from("phases")
      .select("id")
      .eq("id", formData.phase_id)
      .eq("project_id", projectId)
      .single();

    if (!phase) {
      return { success: false, error: "Phase not found in this project" };
    }
  }

  if (formData.milestone_id) {
    let milestoneQuery = supabase
      .from("milestones")
      .select("id, phase_id")
      .eq("id", formData.milestone_id)
      .eq("project_id", projectId);

    if (formData.phase_id) {
      milestoneQuery = milestoneQuery.eq("phase_id", formData.phase_id);
    }

    const { data: milestone } = await milestoneQuery.single();

    if (!milestone) {
      const msg = formData.phase_id
        ? "Milestone not found in the selected phase"
        : "Milestone not found in this project";
      return { success: false, error: msg };
    }
  }

  const { data: task, error: insertError } = await supabase
    .from("tasks")
    .insert({
      project_id: projectId,
      title: formData.title.trim(),
      description: formData.description || null,
      assignee_id: formData.assignee_id || null,
      priority: formData.priority,
      due_date: formData.due_date || null,
      phase_id: formData.phase_id || null,
      milestone_id: formData.milestone_id || null,
      status: "todo",
      created_by: user!.id,
    })
    .select("id")
    .single();

  if (insertError) {
    return { success: false, error: friendlyDbError(insertError, "Couldn't create the task. Please try again.") };
  }

  return { success: true, task_id: task.id };
}

export async function updateTaskStatus(
  taskId: string,
  projectId: string,
  status: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: existingTask } = await supabase
    .from("tasks")
    .select("id")
    .eq("id", taskId)
    .eq("project_id", projectId)
    .single();

  if (!existingTask) {
    return { success: false, error: "Task not found in this project" };
  }

  if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
    return { success: false, error: "Invalid status" };
  }

  const { error: updateError } = await supabase
    .from("tasks")
    .update({ status })
    .eq("id", taskId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't update the task. Please try again.") };
  }

  return { success: true };
}

export async function reassignTask(
  taskId: string,
  projectId: string,
  assigneeId: string | null
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: existingTask } = await supabase
    .from("tasks")
    .select("id")
    .eq("id", taskId)
    .eq("project_id", projectId)
    .single();

  if (!existingTask) {
    return { success: false, error: "Task not found in this project" };
  }

  if (assigneeId !== null) {
    const { data: member } = await supabase
      .from("project_members")
      .select("user_id")
      .eq("project_id", projectId)
      .eq("user_id", assigneeId)
      .eq("status", "active")
      .single();

    if (!member) {
      return { success: false, error: "Assignee is not a member of this project" };
    }
  }

  const { error: updateError } = await supabase
    .from("tasks")
    .update({ assignee_id: assigneeId })
    .eq("id", taskId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't reassign the task. Please try again.") };
  }

  return { success: true };
}
