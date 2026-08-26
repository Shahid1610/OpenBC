"use server";

import { createClient } from "@/lib/supabase/server";

export async function createProject(formData: {
  name: string;
  code: string;
  description?: string;
  address?: string;
  start_date?: string;
  target_completion_date?: string;
}): Promise<{ success: boolean; error?: string; project_id?: string }> {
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

  const { data, error } = await supabase.rpc("create_project", {
    p_name: formData.name,
    p_code: formData.code,
    p_description: formData.description || null,
    p_address: formData.address || null,
    p_start_date: formData.start_date || null,
    p_target_completion_date: formData.target_completion_date || null,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return data as { success: boolean; error?: string; project_id?: string };
}
