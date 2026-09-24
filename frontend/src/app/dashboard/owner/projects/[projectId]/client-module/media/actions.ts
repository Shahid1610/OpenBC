"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, friendlyStorageError } from "@/lib/server/friendly-errors";

const MEDIA_BUCKET = "project-media";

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

export async function toggleMediaVisibility(
  mediaId: string,
  projectId: string,
  visibility: "internal" | "client_visible"
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: media } = await supabase
    .from("media")
    .select("id")
    .eq("id", mediaId)
    .eq("project_id", projectId)
    .single();

  if (!media) {
    return { success: false, error: "Media not found in this project" };
  }

  if (visibility !== "internal" && visibility !== "client_visible") {
    return { success: false, error: "Invalid visibility value" };
  }

  const { error: updateError } = await supabase
    .from("media")
    .update({ visibility })
    .eq("id", mediaId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't update the media visibility. Please try again.") };
  }

  return { success: true };
}

export async function deleteMedia(
  mediaId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: media } = await supabase
    .from("media")
    .select("id, storage_path")
    .eq("id", mediaId)
    .eq("project_id", projectId)
    .single();

  if (!media) {
    return { success: false, error: "Media not found in this project" };
  }

  const { error: deleteError } = await supabase
    .from("media")
    .delete()
    .eq("id", mediaId)
    .eq("project_id", projectId);

  if (deleteError) {
    return { success: false, error: friendlyDbError(deleteError, "Couldn't delete the media. Please try again.") };
  }

  if (media.storage_path) {
    const { error: storageError } = await supabase.storage
      .from(MEDIA_BUCKET)
      .remove([media.storage_path]);

    if (storageError) {
      return {
        success: false,
        error: `Media metadata deleted but storage cleanup failed: ${friendlyStorageError(storageError)}`,
      };
    }
  }

  return { success: true };
}
