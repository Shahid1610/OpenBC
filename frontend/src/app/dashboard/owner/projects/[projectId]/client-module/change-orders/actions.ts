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

export async function getProjectClients(
  projectId: string
): Promise<
  { success: boolean; error?: string; clients?: { id: string; name: string }[] }
> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: projectClients } = await supabase
    .from("project_clients")
    .select("client_id")
    .eq("project_id", projectId);

  if (!projectClients || projectClients.length === 0) {
    return { success: true, clients: [] };
  }

  const clientIds = projectClients.map((pc) => pc.client_id);

  const { data: clients } = await supabase
    .from("clients")
    .select("id, name")
    .in("id", clientIds);

  return { success: true, clients: (clients ?? []) as { id: string; name: string }[] };
}

export async function createChangeOrder(
  projectId: string,
  formData: {
    title: string;
    description?: string;
    cost_impact?: number | null;
    schedule_impact_days?: number | null;
    client_id?: string | null;
  }
): Promise<{ success: boolean; error?: string; change_order_id?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  if (!formData.title || formData.title.trim().length === 0) {
    return { success: false, error: "Title is required" };
  }

  const { data: changeOrder, error: insertError } = await supabase
    .from("change_orders")
    .insert({
      project_id: projectId,
      title: formData.title.trim(),
      description: formData.description || null,
      status: "draft",
      cost_impact: formData.cost_impact ?? null,
      schedule_impact_days: formData.schedule_impact_days ?? null,
      created_by: user!.id,
      client_id: formData.client_id || null,
    })
    .select("id")
    .single();

  if (insertError) {
    return { success: false, error: friendlyDbError(insertError, "Couldn't create the change order. Please try again.") };
  }

  return { success: true, change_order_id: changeOrder.id };
}

export async function updateChangeOrder(
  changeOrderId: string,
  projectId: string,
  updates: {
    title?: string;
    description?: string | null;
    cost_impact?: number | null;
    schedule_impact_days?: number | null;
    client_id?: string | null;
  }
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: changeOrder } = await supabase
    .from("change_orders")
    .select("id, status")
    .eq("id", changeOrderId)
    .eq("project_id", projectId)
    .single();

  if (!changeOrder) {
    return { success: false, error: "Change order not found in this project" };
  }

  if (changeOrder.status !== "draft") {
    return { success: false, error: "Only draft change orders can be edited" };
  }

  if (updates.title !== undefined) {
    if (!updates.title || updates.title.trim().length === 0) {
      return { success: false, error: "Title is required" };
    }
    updates.title = updates.title.trim();
  }

  const payload: Record<string, unknown> = {};
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.cost_impact !== undefined) payload.cost_impact = updates.cost_impact;
  if (updates.schedule_impact_days !== undefined) payload.schedule_impact_days = updates.schedule_impact_days;
  if (updates.client_id !== undefined) payload.client_id = updates.client_id || null;

  const { error: updateError } = await supabase
    .from("change_orders")
    .update(payload)
    .eq("id", changeOrderId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't update the change order. Please try again.") };
  }

  return { success: true };
}

export async function sendChangeOrderToClient(
  changeOrderId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: changeOrder } = await supabase
    .from("change_orders")
    .select("id, status, client_id")
    .eq("id", changeOrderId)
    .eq("project_id", projectId)
    .single();

  if (!changeOrder) {
    return { success: false, error: "Change order not found in this project" };
  }

  if (!isValidTransition(changeOrder.status, "pending_client")) {
    return {
      success: false,
      error: "Only draft change orders can be sent to the client",
    };
  }

  if (!changeOrder.client_id) {
    return {
      success: false,
      error: "Assign a client before sending to the client",
    };
  }

  const { error: updateError } = await supabase
    .from("change_orders")
    .update({ status: "pending_client" })
    .eq("id", changeOrderId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't send the change order. Please try again.") };
  }

  return { success: true };
}

export async function cancelChangeOrder(
  changeOrderId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: changeOrder } = await supabase
    .from("change_orders")
    .select("id, status")
    .eq("id", changeOrderId)
    .eq("project_id", projectId)
    .single();

  if (!changeOrder) {
    return { success: false, error: "Change order not found in this project" };
  }

  if (!isValidTransition(changeOrder.status, "cancelled")) {
    return {
      success: false,
      error: "Only draft or pending change orders can be cancelled",
    };
  }

  const { error: updateError } = await supabase
    .from("change_orders")
    .update({ status: "cancelled" })
    .eq("id", changeOrderId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't cancel the change order. Please try again.") };
  }

  return { success: true };
}
