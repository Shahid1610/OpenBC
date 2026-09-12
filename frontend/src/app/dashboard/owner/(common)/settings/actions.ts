"use server";

import { createClient } from "@/lib/supabase/server";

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

import { revalidatePath } from "next/cache";

export interface UpdateOrganizationInput {
  name: string;
  contactEmail?: string;
  contactPhone?: string;
  primaryColor?: string;
  website?: string;
  gstin?: string;
  pan?: string;
  registeredAddress?: string;
  documentHeaderPreference?: "logo" | "letterhead";
}

export async function updateOrganization(
  formData: UpdateOrganizationInput,
): Promise<{ success: boolean; error?: string }> {
  const { supabase, organizationId, error: authError } = await requireActiveOwner();
  if (authError) return { success: false, error: authError };
  if (!organizationId) return { success: false, error: "Not authorized" };

  if (!formData.name || formData.name.trim().length === 0) {
    return { success: false, error: "Organization name is required" };
  }

  // Validate website if provided
  let formattedWebsite: string | null = null;
  if (formData.website?.trim()) {
    const rawUrl = formData.website.trim();
    try {
      const validUrl = rawUrl.startsWith("http://") || rawUrl.startsWith("https://")
        ? new URL(rawUrl)
        : new URL(`https://${rawUrl}`);
      formattedWebsite = validUrl.toString().replace(/\/$/, "");
    } catch {
      return { success: false, error: "Please enter a valid website URL" };
    }
  }

  // Validate GSTIN if provided (15 alphanumeric characters)
  const gstinClean = formData.gstin?.trim().toUpperCase() || null;
  if (gstinClean) {
    if (!/^[0-9A-Z]{15}$/.test(gstinClean)) {
      return {
        success: false,
        error: "GSTIN must be 15 alphanumeric characters (e.g. 22AAAAA0000A1Z5)",
      };
    }
  }

  // Validate PAN if provided (10 alphanumeric characters)
  const panClean = formData.pan?.trim().toUpperCase() || null;
  if (panClean) {
    if (!/^[0-9A-Z]{10}$/.test(panClean)) {
      return {
        success: false,
        error: "PAN must be 10 alphanumeric characters (e.g. ABCDE1234F)",
      };
    }
  }

  // Validate documentHeaderPreference
  const documentHeaderPreference: "logo" | "letterhead" =
    formData.documentHeaderPreference === "letterhead" ? "letterhead" : "logo";

  const { data: current } = await supabase
    .from("organizations")
    .select("branding")
    .eq("id", organizationId)
    .maybeSingle();

  const branding = (current?.branding as Record<string, unknown> | null) ?? {};

  if (formData.primaryColor?.trim()) {
    branding.primary_color = formData.primaryColor.trim();
  } else {
    delete branding.primary_color;
  }

  branding.document_header_preference = documentHeaderPreference;
  if (formattedWebsite) branding.website = formattedWebsite;
  if (gstinClean) branding.gstin = gstinClean;
  if (panClean) branding.pan = panClean;
  if (formData.registeredAddress?.trim()) {
    branding.registered_address = formData.registeredAddress.trim();
  }

  const { error } = await supabase
    .from("organizations")
    .update({
      name: formData.name.trim(),
      contact_email: formData.contactEmail?.trim() || null,
      contact_phone: formData.contactPhone?.trim() || null,
      website: formattedWebsite,
      gstin: gstinClean,
      pan: panClean,
      registered_address: formData.registeredAddress?.trim() || null,
      document_header_preference: documentHeaderPreference,
      branding,
    })
    .eq("id", organizationId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/owner/settings");
  return { success: true };
}

/**
 * Upload an organization asset (logo or letterhead) to private storage.
 */
export async function uploadOrganizationAssetAction(
  formData: FormData,
): Promise<{ success: boolean; error?: string; url?: string; storagePath?: string }> {
  const { supabase, organizationId, error: authError } = await requireActiveOwner();
  if (authError) return { success: false, error: authError };
  if (!organizationId) return { success: false, error: "Not authorized" };

  const file = formData.get("file") as File | null;
  const assetType = formData.get("assetType") as string | null;

  if (!file || !file.size) {
    return { success: false, error: "No file provided" };
  }

  if (assetType !== "logo" && assetType !== "letterhead") {
    return { success: false, error: "Invalid asset type (must be logo or letterhead)" };
  }

  // File size limit: 5MB
  if (file.size > 5 * 1024 * 1024) {
    return { success: false, error: "File size exceeds 5MB limit" };
  }

  // Allowed mime types
  const allowedMimeTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml"];
  if (!allowedMimeTypes.includes(file.type)) {
    return {
      success: false,
      error: "Unsupported file type. Please upload a PNG, JPEG, WebP, or SVG image.",
    };
  }

  const extension = file.name.split(".").pop()?.toLowerCase() || "png";
  const baseName = file.name.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
  const sanitizedName = `${Date.now()}-${baseName || "asset"}.${extension}`;
  const storagePath = `${organizationId}/${assetType}/${sanitizedName}`;

  try {
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const { error: uploadError } = await supabase.storage
      .from("organization-assets")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return { success: false, error: uploadError.message };
    }

    // Fetch current branding to update
    const { data: current } = await supabase
      .from("organizations")
      .select("branding")
      .eq("id", organizationId)
      .maybeSingle();

    const branding = (current?.branding as Record<string, unknown> | null) ?? {};

    const updatePayload: Record<string, unknown> = {
      branding,
    };

    if (assetType === "logo") {
      updatePayload.logo_url = storagePath;
      branding.logo_url = storagePath;
    } else {
      updatePayload.letterhead_url = storagePath;
      branding.letterhead_url = storagePath;
    }

    const { error: dbError } = await supabase
      .from("organizations")
      .update(updatePayload)
      .eq("id", organizationId);

    if (dbError) {
      console.error("DB update error after asset upload:", dbError);
      return { success: false, error: dbError.message };
    }

    // Generate signed preview URL (valid for 1 hour)
    const { data: signed } = await supabase.storage
      .from("organization-assets")
      .createSignedUrl(storagePath, 3600);

    revalidatePath("/dashboard/owner/settings");
    return {
      success: true,
      url: signed?.signedUrl,
      storagePath,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to upload file",
    };
  }
}

/**
 * Remove an existing logo or letterhead asset from storage and database.
 */
export async function removeOrganizationAssetAction(
  assetType: "logo" | "letterhead",
): Promise<{ success: boolean; error?: string }> {
  const { supabase, organizationId, error: authError } = await requireActiveOwner();
  if (authError) return { success: false, error: authError };
  if (!organizationId) return { success: false, error: "Not authorized" };

  try {
    const { data: org } = await supabase
      .from("organizations")
      .select("logo_url, letterhead_url, branding")
      .eq("id", organizationId)
      .maybeSingle();

    const currentPath =
      assetType === "logo" ? org?.logo_url : org?.letterhead_url;

    // Delete from storage if a path exists
    if (currentPath && !currentPath.startsWith("http://") && !currentPath.startsWith("https://")) {
      await supabase.storage.from("organization-assets").remove([currentPath]);
    }

    const branding = (org?.branding as Record<string, unknown> | null) ?? {};

    const updatePayload: Record<string, unknown> = {
      branding,
    };

    if (assetType === "logo") {
      updatePayload.logo_url = null;
      delete branding.logo_url;
    } else {
      updatePayload.letterhead_url = null;
      delete branding.letterhead_url;
    }

    const { error: dbError } = await supabase
      .from("organizations")
      .update(updatePayload)
      .eq("id", organizationId);

    if (dbError) {
      return { success: false, error: dbError.message };
    }

    revalidatePath("/dashboard/owner/settings");
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to remove asset",
    };
  }
}