"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";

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

async function assertDraftDecision(
  supabase: ReturnType<typeof createClient> extends Promise<infer S> ? S : never,
  decisionId: string,
  projectId: string
) {
  const { data: decision } = await supabase
    .from("decisions")
    .select("id, status")
    .eq("id", decisionId)
    .eq("project_id", projectId)
    .single();

  if (!decision) {
    return { decision: null, error: "Decision not found in this project" as const };
  }

  if (decision.status !== "draft") {
    return { decision: null, error: "This decision is no longer editable" as const };
  }

  return { decision, error: null };
}

export async function createDecision(
  projectId: string,
  formData: {
    title: string;
    description?: string;
    due_date?: string;
    options: {
      label: string;
      description?: string;
      price_impact?: number | null;
      schedule_impact_days?: number | null;
    }[];
  }
): Promise<{ success: boolean; error?: string; decision_id?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  if (!formData.title || formData.title.trim().length === 0) {
    return { success: false, error: "Decision title is required" };
  }

  if (!formData.options || formData.options.length === 0) {
    return { success: false, error: "At least one option is required" };
  }

  for (const option of formData.options) {
    if (!option.label || option.label.trim().length === 0) {
      return { success: false, error: "All options must have a label" };
    }
  }

  const { data: decision, error: insertError } = await supabase
    .from("decisions")
    .insert({
      project_id: projectId,
      title: formData.title.trim(),
      description: formData.description || null,
      due_date: formData.due_date || null,
      created_by: user!.id,
      status: "draft",
    })
    .select("id")
    .single();

  if (insertError) {
    return { success: false, error: friendlyDbError(insertError, "Couldn't create the decision. Please try again.") };
  }

  const optionsToInsert = formData.options.map((opt, index) => ({
    decision_id: decision.id,
    label: opt.label.trim(),
    description: opt.description || null,
    price_impact: opt.price_impact ?? null,
    schedule_impact_days: opt.schedule_impact_days ?? null,
    sequence: index + 1,
  }));

  const { error: optionsError } = await supabase
    .from("decision_options")
    .insert(optionsToInsert);

  if (optionsError) {
    return { success: false, error: friendlyDbError(optionsError, "Couldn't save the decision options. Please try again.") };
  }

  return { success: true, decision_id: decision.id };
}

export async function updateDecision(
  decisionId: string,
  projectId: string,
  updates: {
    title?: string;
    description?: string | null;
    due_date?: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { error: decisionError } = await assertDraftDecision(supabase, decisionId, projectId);
  if (decisionError) return { success: false, error: decisionError };

  if (updates.title !== undefined) {
    if (!updates.title || updates.title.trim().length === 0) {
      return { success: false, error: "Decision title is required" };
    }
    updates.title = updates.title.trim();
  }

  const { error: updateError } = await supabase
    .from("decisions")
    .update(updates)
    .eq("id", decisionId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't update the decision. Please try again.") };
  }

  return { success: true };
}

export async function sendDecisionToClient(
  decisionId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: decision } = await supabase
    .from("decisions")
    .select("id, status")
    .eq("id", decisionId)
    .eq("project_id", projectId)
    .single();

  if (!decision) {
    return { success: false, error: "Decision not found in this project" };
  }

  if (decision.status !== "draft") {
    return { success: false, error: "Only draft decisions can be sent to the client" };
  }

  const { count } = await supabase
    .from("decision_options")
    .select("id", { count: "exact", head: true })
    .eq("decision_id", decisionId);

  if (!count || count === 0) {
    return { success: false, error: "Add at least one option before sending to the client" };
  }

  const { error: updateError } = await supabase
    .from("decisions")
    .update({ status: "sent_to_client" })
    .eq("id", decisionId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't send the decision. Please try again.") };
  }

  return { success: true };
}

export async function closeDecision(
  decisionId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: decision } = await supabase
    .from("decisions")
    .select("id, status")
    .eq("id", decisionId)
    .eq("project_id", projectId)
    .single();

  if (!decision) {
    return { success: false, error: "Decision not found in this project" };
  }

  if (decision.status !== "responded") {
    return { success: false, error: "Only responded decisions can be closed" };
  }

  const { error: updateError } = await supabase
    .from("decisions")
    .update({ status: "closed" })
    .eq("id", decisionId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't close the decision. Please try again.") };
  }

  return { success: true };
}

export async function addDecisionOption(
  decisionId: string,
  projectId: string,
  option: {
    label: string;
    description?: string;
    price_impact?: number | null;
    schedule_impact_days?: number | null;
  }
): Promise<{ success: boolean; error?: string; option_id?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { error: decisionError } = await assertDraftDecision(supabase, decisionId, projectId);
  if (decisionError) return { success: false, error: decisionError };

  if (!option.label || option.label.trim().length === 0) {
    return { success: false, error: "Option label is required" };
  }

  const { count } = await supabase
    .from("decision_options")
    .select("id", { count: "exact", head: true })
    .eq("decision_id", decisionId);

  const { data: newOption, error: insertError } = await supabase
    .from("decision_options")
    .insert({
      decision_id: decisionId,
      label: option.label.trim(),
      description: option.description || null,
      price_impact: option.price_impact ?? null,
      schedule_impact_days: option.schedule_impact_days ?? null,
      sequence: (count ?? 0) + 1,
    })
    .select("id")
    .single();

  if (insertError) {
    return { success: false, error: friendlyDbError(insertError, "Couldn't add the option. Please try again.") };
  }

  return { success: true, option_id: newOption.id };
}

export async function updateDecisionOption(
  optionId: string,
  decisionId: string,
  projectId: string,
  updates: {
    label?: string;
    description?: string | null;
    price_impact?: number | null;
    schedule_impact_days?: number | null;
  }
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { error: decisionError } = await assertDraftDecision(supabase, decisionId, projectId);
  if (decisionError) return { success: false, error: decisionError };

  const { data: option } = await supabase
    .from("decision_options")
    .select("id")
    .eq("id", optionId)
    .eq("decision_id", decisionId)
    .single();

  if (!option) {
    return { success: false, error: "Option not found in this decision" };
  }

  if (updates.label !== undefined) {
    if (!updates.label || updates.label.trim().length === 0) {
      return { success: false, error: "Option label is required" };
    }
    updates.label = updates.label.trim();
  }

  const { error: updateError } = await supabase
    .from("decision_options")
    .update(updates)
    .eq("id", optionId)
    .eq("decision_id", decisionId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't update the option. Please try again.") };
  }

  return { success: true };
}

export async function removeDecisionOption(
  optionId: string,
  decisionId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { error: decisionError } = await assertDraftDecision(supabase, decisionId, projectId);
  if (decisionError) return { success: false, error: decisionError };

  const { data: option } = await supabase
    .from("decision_options")
    .select("id")
    .eq("id", optionId)
    .eq("decision_id", decisionId)
    .single();

  if (!option) {
    return { success: false, error: "Option not found in this decision" };
  }

  const { count } = await supabase
    .from("decision_options")
    .select("id", { count: "exact", head: true })
    .eq("decision_id", decisionId);

  if (count !== null && count <= 1) {
    return { success: false, error: "A decision must have at least one option" };
  }

  const { error: deleteError } = await supabase
    .from("decision_options")
    .delete()
    .eq("id", optionId)
    .eq("decision_id", decisionId);

  if (deleteError) {
    return { success: false, error: friendlyDbError(deleteError, "Couldn't remove the option. Please try again.") };
  }

  return { success: true };
}
