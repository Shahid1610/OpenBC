import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();

  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_super_admin")
    .eq("id", session.user.id)
    .single();

  if (profile?.is_super_admin) {
    redirect("/dashboard/admin");
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("user_id", session.user.id)
    .single();

  if (membership?.role === "owner") {
    redirect("/dashboard/owner");
  }

  if (membership?.role === "site_engineer") {
    redirect("/dashboard/engineer");
  }

  redirect("/dashboard/client");
}
