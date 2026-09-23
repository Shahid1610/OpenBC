"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import type { VisibilityCategory } from "./types";

export async function toggleVisibilitySetting(
  projectId: string,
  category: VisibilityCategory,
  newValue: boolean
): Promise<{ success: boolean; error?: string; old_value?: boolean; new_value?: boolean }> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .single();

  if (!membership) {
    return { success: false, error: "Not an owner of any organization" };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("organization_id", membership.organization_id)
    .single();

  if (!project) {
    return { success: false, error: "Project not found or access denied" };
  }

  const { data, error } = await supabase.rpc("toggle_project_visibility", {
    p_project_id: projectId,
    p_category: category,
    p_new_value: newValue,
  });

  if (error) {
    return { success: false, error: friendlyDbError(error, "Couldn't update the visibility setting. Please try again.") };
  }

  return data as { success: boolean; error?: string; old_value?: boolean; new_value?: boolean };
}
