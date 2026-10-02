"use server";

import { createClient } from "@/lib/supabase/server";

export interface AdminContext {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
}

/**
 * Authenticates the caller and verifies they are a super admin.
 * Throws a friendly error otherwise. Use at the top of every admin
 * server action and data loader.
 */
export async function requireSuperAdmin(): Promise<AdminContext> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("You must be logged in as a Super Admin.");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_super_admin")
    .eq("id", user.id)
    .single();

  if (!profile?.is_super_admin) {
    throw new Error("Super Admin access required.");
  }

  return { supabase, userId: user.id };
}