import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BackToDashboard from "@/components/shared/back-to-dashboard";
import { SettingsForm } from "./settings-form";

export default async function OwnerSettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .single();

  if (!membership) {
    notFound();
  }

  let orgData: Record<string, unknown> | null = null;
  const { data: extendedOrg, error: extendedError } = await supabase
    .from("organizations")
    .select(
      "name, contact_email, contact_phone, status, branding, website, gstin, pan, registered_address, logo_url, letterhead_url, document_header_preference",
    )
    .eq("id", membership.organization_id)
    .maybeSingle();

  if (!extendedError && extendedOrg) {
    orgData = extendedOrg as Record<string, unknown>;
  } else {
    const { data: baseOrg } = await supabase
      .from("organizations")
      .select("name, contact_email, contact_phone, status, branding")
      .eq("id", membership.organization_id)
      .single();
    orgData = baseOrg as Record<string, unknown> | null;
  }

  if (!orgData) {
    notFound();
  }

  const { data: features } = await supabase
    .from("organization_features")
    .select("site_updates, documents, client_decisions, change_orders, payments")
    .eq("organization_id", membership.organization_id)
    .maybeSingle();

  const branding = (orgData.branding as Record<string, unknown> | null) ?? {};
  const primaryColor =
    typeof branding.primary_color === "string" ? branding.primary_color : null;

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

  const documentHeaderPreference: "logo" | "letterhead" =
    orgData.document_header_preference === "letterhead" ||
    branding.document_header_preference === "letterhead"
      ? "letterhead"
      : "logo";

  let signedLogoUrl: string | null = null;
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

  let signedLetterheadUrl: string | null = null;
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

  return (
    <div className="space-y-6">
      <BackToDashboard />
      <div>
        <h1 className="text-2xl font-bold">Organization Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your organization&apos;s basic information, legal credentials, branding, and document header preference.
        </p>
      </div>
      <SettingsForm
        organization={{
          name: String(orgData.name || ""),
          contactEmail: typeof orgData.contact_email === "string" ? orgData.contact_email : null,
          contactPhone: typeof orgData.contact_phone === "string" ? orgData.contact_phone : null,
          primaryColor,
          status: String(orgData.status || "active"),
          website,
          gstin,
          pan,
          registeredAddress,
          logoUrl: signedLogoUrl,
          letterheadUrl: signedLetterheadUrl,
          documentHeaderPreference,
        }}
        features={
          features
            ? {
                site_updates: features.site_updates,
                documents: features.documents,
                client_decisions: features.client_decisions,
                change_orders: features.change_orders,
                payments: features.payments,
              }
            : null
        }
      />
    </div>
  );
}