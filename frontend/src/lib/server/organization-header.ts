"use server";

import { createClient } from "@/lib/supabase/server";
import type { OrganizationDocumentHeaderInfo } from "@/components/shared/document-header";

/**
 * Verifies the current user is an active member of the given organization.
 */
async function requireActiveMember(
  organizationId: string,
): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return false;

  const { data: membership } = await supabase
    .from("organization_members")
    .select("id")
    .eq("user_id", user.id)
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .maybeSingle();

  return Boolean(membership);
}

/**
 * Server helper to load organization branding and document header settings.
 * Generates signed URLs for private storage assets (logo and letterhead).
 */
export async function getOrganizationDocumentHeader(
  organizationId: string,
): Promise<OrganizationDocumentHeaderInfo | null> {
  if (!organizationId) return null;

  if (!(await requireActiveMember(organizationId))) return null;

  const supabase = await createClient();

  let orgData: Record<string, unknown> | null = null;
  const { data: extendedOrg, error } = await supabase
    .from("organizations")
    .select(
      "name, website, gstin, pan, registered_address, contact_email, contact_phone, logo_url, letterhead_url, document_header_preference, branding",
    )
    .eq("id", organizationId)
    .maybeSingle();

  if (!error && extendedOrg) {
    orgData = extendedOrg as Record<string, unknown>;
  } else {
    const { data: baseOrg } = await supabase
      .from("organizations")
      .select("name, contact_email, contact_phone, branding")
      .eq("id", organizationId)
      .maybeSingle();
    orgData = baseOrg as Record<string, unknown> | null;
  }

  if (!orgData) {
    return null;
  }

  const branding = (orgData.branding as Record<string, unknown> | null) ?? {};

  const website =
    typeof orgData.website === "string"
      ? orgData.website
      : typeof branding.website === "string"
      ? branding.website
      : null;

  const gstin =
    typeof orgData.gstin === "string"
      ? orgData.gstin
      : typeof branding.gstin === "string"
      ? branding.gstin
      : null;

  const pan =
    typeof orgData.pan === "string"
      ? orgData.pan
      : typeof branding.pan === "string"
      ? branding.pan
      : null;

  const registeredAddress =
    typeof orgData.registered_address === "string"
      ? orgData.registered_address
      : typeof branding.registered_address === "string"
      ? branding.registered_address
      : null;

  const rawLogoPath =
    typeof orgData.logo_url === "string"
      ? orgData.logo_url
      : typeof branding.logo_url === "string"
      ? branding.logo_url
      : null;

  const rawLetterheadPath =
    typeof orgData.letterhead_url === "string"
      ? orgData.letterhead_url
      : typeof branding.letterhead_url === "string"
      ? branding.letterhead_url
      : null;

  const documentHeaderPreference =
    orgData.document_header_preference === "letterhead" ||
    branding.document_header_preference === "letterhead"
      ? "letterhead"
      : "logo";

  let signedLogoUrl: string | null = null;
  let signedLetterheadUrl: string | null = null;

  // Resolve signed URL for logo if stored as path
  if (rawLogoPath) {
    if (rawLogoPath.startsWith("http://") || rawLogoPath.startsWith("https://") || rawLogoPath.startsWith("data:")) {
      signedLogoUrl = rawLogoPath;
    } else {
      const { data: signed } = await supabase.storage
        .from("organization-assets")
        .createSignedUrl(rawLogoPath, 3600);
      signedLogoUrl = signed?.signedUrl ?? null;
    }
  }

  // Resolve signed URL for letterhead if stored as path
  if (rawLetterheadPath) {
    if (rawLetterheadPath.startsWith("http://") || rawLetterheadPath.startsWith("https://") || rawLetterheadPath.startsWith("data:")) {
      signedLetterheadUrl = rawLetterheadPath;
    } else {
      const { data: signed } = await supabase.storage
        .from("organization-assets")
        .createSignedUrl(rawLetterheadPath, 3600);
      signedLetterheadUrl = signed?.signedUrl ?? null;
    }
  }

  return {
    name: String(orgData.name || "Organization"),
    website,
    gstin,
    pan,
    registeredAddress,
    contactEmail: typeof orgData.contact_email === "string" ? orgData.contact_email : null,
    contactPhone: typeof orgData.contact_phone === "string" ? orgData.contact_phone : null,
    logoUrl: signedLogoUrl,
    letterheadUrl: signedLetterheadUrl,
    documentHeaderPreference,
  };
}

/**
 * Server action to get organization document header for a project.
 */
export async function getProjectOrganizationHeaderAction(
  projectId: string,
): Promise<OrganizationDocumentHeaderInfo | null> {
  if (!projectId) return null;

  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select("organization_id")
    .eq("id", projectId)
    .maybeSingle();

  if (!project?.organization_id) return null;

  if (!(await requireActiveMember(project.organization_id))) return null;

  return getOrganizationDocumentHeader(project.organization_id);
}
