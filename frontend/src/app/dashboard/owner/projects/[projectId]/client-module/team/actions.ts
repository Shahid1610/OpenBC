"use server";

import { createClient } from "@/lib/supabase/server";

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

  return {
    supabase,
    user,
    membership,
    error: null as null,
  };
}

export async function assignMemberToProject(
  projectId: string,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, membership, error: authError } =
    await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };
  if (!user || !membership) {
    return { success: false, error: "Not authorized" };
  }

  if (!userId || userId.trim().length === 0) {
    return { success: false, error: "Site Engineer is required" };
  }

  // A. Target must be an ACTIVE organization member of the same org.
  const { data: targetOrgMember } = await supabase
    .from("organization_members")
    .select("user_id, role, status")
    .eq("organization_id", membership.organization_id)
    .eq("user_id", userId)
    .single();

  if (!targetOrgMember) {
    return {
      success: false,
      error: "Site Engineer is not an active organization member",
    };
  }

  if (targetOrgMember.status !== "active") {
    return {
      success: false,
      error: "Site Engineer is not an active organization member",
    };
  }

  // B. Only Site Engineers may be assigned through this UI.
  if (targetOrgMember.role !== "site_engineer") {
    return {
      success: false,
      error: "Only active Site Engineers can be assigned",
    };
  }

  // C. Prevent duplicate assignment (avoid duplicate rows).
  const { data: existing } = await supabase
    .from("project_members")
    .select("id, status")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing && existing.status === "active") {
    return {
      success: false,
      error: "Site Engineer is already assigned",
    };
  }

  if (existing && existing.status === "inactive") {
    // Reactivate existing membership rather than creating a duplicate row.
    const { error: reactivateError } = await supabase
      .from("project_members")
      .update({ status: "active", assigned_by: user.id })
      .eq("id", existing.id)
      .eq("project_id", projectId);

    if (reactivateError) {
      return {
        success: false,
        error: "Unable to assign member",
      };
    }

    return { success: true };
  }

  // D. Create new project membership.
  const { error: insertError } = await supabase.from("project_members").insert({
    project_id: projectId,
    user_id: userId,
    status: "active",
    assigned_by: user.id,
  });

  if (insertError) {
    return { success: false, error: "Unable to assign member" };
  }

  return { success: true };
}

export async function removeMemberFromProject(
  projectId: string,
  memberId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(
    projectId
  );
  if (authError) return { success: false, error: authError };
  if (!user) {
    return { success: false, error: "Not authorized" };
  }

  if (!memberId || memberId.trim().length === 0) {
    return { success: false, error: "Project member is required" };
  }

  // Verify the project_members row belongs to this project.
  const { data: member } = await supabase
    .from("project_members")
    .select("id, user_id, project_id, status")
    .eq("id", memberId)
    .eq("project_id", projectId)
    .single();

  if (!member) {
    return { success: false, error: "Project member not found" };
  }

  // Prevent the Owner from removing themselves or another Owner.
  if (member.user_id === user.id) {
    return { success: false, error: "You cannot remove the project Owner" };
  }

  // Remove the project_members record to fully unassign.
  const { error: deleteError } = await supabase
    .from("project_members")
    .delete()
    .eq("id", member.id)
    .eq("project_id", projectId);

  if (deleteError) {
    return { success: false, error: "Unable to remove member" };
  }

  return { success: true };
}
