"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, friendlyStorageError } from "@/lib/server/friendly-errors";
import type { DocumentItem } from "./document-list";

const DOCUMENTS_BUCKET = "project-documents";
const SIGNED_URL_EXPIRY = 3600;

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

export async function uploadDocument(
  projectId: string,
  file: File,
  category: string
): Promise<{ success: boolean; error?: string; document?: DocumentItem }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };
  if (!user) return { success: false, error: "Not authenticated" };

  if (!file || file.size === 0) {
    return { success: false, error: "No file provided" };
  }

  const fileExt = file.name.split(".").pop() ?? "bin";
  const fileName = `${projectId}/${Date.now()}.${fileExt}`;
  const filePath = `documents/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(filePath, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadError) {
    return { success: false, error: `Storage upload failed: ${friendlyStorageError(uploadError)}` };
  }

  const { data, error: insertError } = await supabase
    .from("documents")
    .insert({
      project_id: projectId,
      storage_path: filePath,
      file_name: file.name,
      category,
      uploaded_by: user.id,
      status: "draft",
      version: 1,
    })
    .select()
    .single();

  if (insertError) {
    return { success: false, error: friendlyDbError(insertError, "Failed to save the document. Please try again.") };
  }

  const { data: signed } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(filePath, SIGNED_URL_EXPIRY);

  return {
    success: true,
    document: {
      ...(data as DocumentItem),
      uploader_name: null,
      publisher_name: null,
      signed_url: signed?.signedUrl ?? null,
    },
  };
}

export async function deleteDocument(
  documentId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: document } = await supabase
    .from("documents")
    .select("id, storage_path")
    .eq("id", documentId)
    .eq("project_id", projectId)
    .single();

  if (!document) {
    return { success: false, error: "Document not found in this project" };
  }

  const { error: deleteError } = await supabase
    .from("documents")
    .delete()
    .eq("id", documentId)
    .eq("project_id", projectId);

  if (deleteError) {
    return { success: false, error: friendlyDbError(deleteError, "Couldn't delete the document. Please try again.") };
  }

  if (document.storage_path) {
    const { error: storageError } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .remove([document.storage_path]);

    if (storageError) {
      return {
        success: false,
        error: `Document metadata deleted but storage cleanup failed: ${friendlyStorageError(storageError)}`,
      };
    }
  }

  return { success: true };
}

export async function publishDocument(
  documentId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data: document } = await supabase
    .from("documents")
    .select("id, status")
    .eq("id", documentId)
    .eq("project_id", projectId)
    .single();

  if (!document) {
    return { success: false, error: "Document not found in this project" };
  }

  if (document.status !== "draft") {
    return { success: false, error: "Only draft documents can be published" };
  }

  const { error: updateError } = await supabase
    .from("documents")
    .update({
      status: "published",
      published_at: new Date().toISOString(),
      published_by: user.id,
    })
    .eq("id", documentId)
    .eq("project_id", projectId);

  if (updateError) {
    return { success: false, error: friendlyDbError(updateError, "Couldn't publish the document. Please try again.") };
  }

  return { success: true };
}
