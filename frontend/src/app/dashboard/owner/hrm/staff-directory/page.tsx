import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BackToDashboard from "@/components/shared/back-to-dashboard";
import { StaffDirectoryClient } from "./staff-directory-client";
import { getStaffDirectoryData } from "../actions";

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

  const initialData = await getStaffDirectoryData();

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <BackToDashboard />
      <StaffDirectoryClient initialData={initialData} />
    </div>
  );
}