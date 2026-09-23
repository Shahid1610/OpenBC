"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";

async function requireActiveOwner() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { supabase, user: null, organizationId: null, error: "Not authenticated" as const };
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .single();

  if (!membership) {
    return {
      supabase,
      user,
      organizationId: null,
      error: "Not an owner of any organization" as const,
    };
  }

  return { supabase, user, organizationId: membership.organization_id, error: null as null };
}

export async function addClient(formData: {
  name: string;
  email?: string;
  company?: string;
  phone?: string;
}): Promise<{ success: boolean; error?: string; client_id?: string }> {
  const { supabase, organizationId, error: authError } = await requireActiveOwner();
  if (authError) return { success: false, error: authError };
  if (!organizationId) return { success: false, error: "Not authorized" };

  if (!formData.name || formData.name.trim().length === 0) {
    return { success: false, error: "Client name is required" };
  }

  const { data, error } = await supabase
    .from("clients")
    .insert({
      organization_id: organizationId,
      name: formData.name.trim(),
      email: formData.email?.trim() || null,
      company: formData.company?.trim() || null,
      phone: formData.phone?.trim() || null,
      status: "active",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { success: false, error: "Unable to add client" };
  }

  return { success: true, client_id: data.id };
}

export async function linkClientToProject(
  clientId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, organizationId, error: authError } = await requireActiveOwner();
  if (authError) return { success: false, error: authError };
  if (!organizationId) return { success: false, error: "Not authorized" };

  if (!clientId || !projectId) {
    return { success: false, error: "Client and project are required" };
  }

  // Verify the project belongs to the owner's org.
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("organization_id", organizationId)
    .single();

  if (!project) {
    return { success: false, error: "Project not found or access denied" };
  }

  // Verify the client belongs to the owner's org.
  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("id", clientId)
    .eq("organization_id", organizationId)
    .single();

  if (!client) {
    return { success: false, error: "Client not found or access denied" };
  }

  // Avoid duplicate active links.
  const { data: existing, error: existingError } = await supabase
    .from("project_clients")
    .select("id, access_status")
    .eq("project_id", projectId)
    .eq("client_id", clientId)
    .limit(1)
    .maybeSingle();

  if (existingError) {
    return { success: false, error: "Unable to link client to project" };
  }

  if (existing && existing.access_status === "active") {
    return { success: false, error: "Client is already linked to this project" };
  }

  if (existing && existing.access_status === "revoked") {
    // Re-activate the existing link instead of creating a duplicate.
    const { error: reactivateError } = await supabase
      .from("project_clients")
      .update({ access_status: "active" })
      .eq("id", existing.id);

    if (reactivateError) {
      return { success: false, error: "Unable to link client to project" };
    }

    return { success: true };
  }

  const { error: insertError } = await supabase.from("project_clients").insert({
    project_id: projectId,
    client_id: clientId,
    access_status: "active",
  });

  if (insertError) {
    return { success: false, error: "Unable to link client to project" };
  }

  return { success: true };
}

export async function generateMagicLink(
  projectClientId: string,
  expiryDays: number = 30
): Promise<{ success: boolean; error?: string; plaintextToken?: string }> {
  const { supabase, user, organizationId, error: authError } = await requireActiveOwner();
  if (authError) return { success: false, error: authError };
  if (!user || !organizationId) return { success: false, error: "Not authorized" };

  if (!projectClientId) {
    return { success: false, error: "Project client link is required" };
  }

  // Verify the project_client belongs to an org-owned project BEFORE calling the RPC.
  // `projects` is a to-one FK embed -> a single object, not an array.
  const { data: link } = await supabase
    .from("project_clients")
    .select("id, projects!project_clients_project_id_fkey(organization_id)")
    .eq("id", projectClientId)
    .single();

  if (!link) {
    return { success: false, error: "Project client link not found or access denied" };
  }
  const linkOrg = (link.projects as unknown as
    | { organization_id: string }
    | null)?.organization_id;
  if (!linkOrg || linkOrg !== organizationId) {
    return { success: false, error: "Project client link not found or access denied" };
  }

  const { data, error } = await supabase.rpc("generate_client_access_token", {
    p_project_client_id: projectClientId,
    p_expiry_days: expiryDays,
  });

  if (error || !data) {
    return {
      success: false,
      error: friendlyDbError(error, "Unable to generate magic link. Please try again."),
    };
  }

  return { success: true, plaintextToken: data as string };
}

export async function revokeMagicLink(
  tokenId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, organizationId, error: authError } = await requireActiveOwner();
  if (authError) return { success: false, error: authError };
  if (!organizationId) return { success: false, error: "Not authorized" };

  if (!tokenId) {
    return { success: false, error: "Token is required" };
  }

  const { error } = await supabase.rpc("revoke_client_access_token", {
    p_token_id: tokenId,
  });

  if (error) {
    return {
      success: false,
      error: friendlyDbError(error, "Unable to revoke magic link. Please try again."),
    };
  }

  return { success: true };
}
