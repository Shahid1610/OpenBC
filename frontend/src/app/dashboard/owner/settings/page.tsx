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

  const { data: org } = await supabase
    .from("organizations")
    .select("name, contact_email, contact_phone, status, branding")
    .eq("id", membership.organization_id)
    .single();

  if (!org) {
    notFound();
  }

  const { data: features } = await supabase
    .from("organization_features")
    .select("site_updates, documents, client_decisions, change_orders, payments")
    .eq("organization_id", membership.organization_id)
    .maybeSingle();

  const branding = (org.branding as Record<string, unknown> | null) ?? {};
  const primaryColor =
    typeof branding.primary_color === "string" ? branding.primary_color : null;

  return (
    <div className="space-y-6">
      <BackToDashboard />
      <div>
        <h1 className="text-2xl font-bold">Organization Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your organization&apos;s basic information.
        </p>
      </div>
      <SettingsForm
        organization={{
          name: org.name,
          contactEmail: org.contact_email,
          contactPhone: org.contact_phone,
          primaryColor,
          status: org.status,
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