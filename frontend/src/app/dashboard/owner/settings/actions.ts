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

export async function updateOrganization(formData: {
  name: string;
  contactEmail?: string;
  contactPhone?: string;
  primaryColor?: string;
}): Promise<{ success: boolean; error?: string }> {
  const { supabase, organizationId, error: authError } = await requireActiveOwner();
  if (authError) return { success: false, error: authError };
  if (!organizationId) return { success: false, error: "Not authorized" };

  if (!formData.name || formData.name.trim().length === 0) {
    return { success: false, error: "Organization name is required" };
  }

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

  // Explicit allow-list only. `status` must never be sent here: suspend/reactivate
  // is a Super Admin decision, regardless of what the owner-update RLS policy
  // would technically permit.
  const { error } = await supabase
    .from("organizations")
    .update({
      name: formData.name.trim(),
      contact_email: formData.contactEmail?.trim() || null,
      contact_phone: formData.contactPhone?.trim() || null,
      branding,
    })
    .eq("id", organizationId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}