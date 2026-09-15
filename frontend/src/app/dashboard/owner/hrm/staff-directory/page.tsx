import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BackToDashboard from "@/components/shared/back-to-dashboard";

export default async function HrmStaffDirectoryPage() {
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
    .eq("status", "active")
    .single();

  if (!membership) {
    redirect("/dashboard");
  }

  return (
    <div className="p-6">
      <BackToDashboard />
      <div className="mt-4 rounded-xl border bg-card p-8 shadow-sm">
        <h1 className="text-2xl font-bold">
          Staff Directory
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Browse and manage staff records across the organization.
        </p>
        <div className="mt-6 rounded-lg border border-dashed bg-muted/40 p-6 text-center text-sm text-muted-foreground">
          Staff Directory module under construction
        </div>
      </div>
    </div>
  );
}