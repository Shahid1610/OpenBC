"use server";

import { createClient } from "@/lib/supabase/server";

async function assertOwner() {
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

  return { supabase, user, error: null };
}

export async function markNotificationAsRead(
  notificationId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, error: authError } = await assertOwner();
  if (authError) return { success: false, error: authError };

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error: updateError } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("recipient_user_id", user.id)
    .eq("recipient_type", "owner");

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  return { success: true };
}

export async function markAllNotificationsAsRead(
  notificationIds: string[]
): Promise<{ success: boolean; error?: string }> {
  const { supabase, user, error: authError } = await assertOwner();
  if (authError) return { success: false, error: authError };

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  if (!notificationIds || notificationIds.length === 0) {
    return { success: true };
  }

  const { data: owned } = await supabase
    .from("notifications")
    .select("id, read_at")
    .in("id", notificationIds)
    .eq("recipient_user_id", user.id)
    .eq("recipient_type", "owner");

  const ownedIds =
    (owned ?? [])
      .filter((n) => !n.read_at)
      .map((n) => n.id);

  if (ownedIds.length === 0) {
    return { success: true };
  }

  const { error: updateError } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .in("id", ownedIds)
    .eq("recipient_user_id", user.id)
    .eq("recipient_type", "owner");

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  return { success: true };
}
