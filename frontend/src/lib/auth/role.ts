import { supabaseBrowser } from "../supabase/client"

export type Role = "super_admin" | "owner" | "site_engineer" | "client"

export interface UserMetadata {
  is_super_admin: boolean
  role: "owner" | "site_engineer" | null
  organization_id: string | null
}

export async function determineRole(): Promise<Role> {
  const { data: { user }, error } = await supabaseBrowser.auth.getUser()

  if (error || !user) return "client"

  // Check profiles table for is_super_admin
  const { data: profile, error: profileError } = await supabaseBrowser
    .from("profiles")
    .select("is_super_admin, role, organization_id")
    .eq("id", user.id)
    .single()

  if (profileError || !profile) return "client"

  if (profile.is_super_admin) return "super_admin"

  // Check organization_members for org role
  const { data: membership, error: membershipError } = await supabaseBrowser
    .from("organization_members")
    .select("role")
    .eq("user_id", user.id)
    .single()

  if (!membership || membershipError) return "client"

  if (membership.role === "owner") return "owner"
  if (membership.role === "site_engineer") return "site_engineer"

  return "client"
}

export async function isAuthenticated(): Promise<boolean> {
  const { data: { session }, error } = await supabaseBrowser.auth.getSession()
  return !error && session !== null
}