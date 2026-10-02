import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BackToDashboard from "@/components/shared/back-to-dashboard";
import { getCompanyAccountsData } from "./actions";
import { CompanyAccountsClient } from "./company-accounts-client";

interface CompanyAccountsPageProps {
  searchParams: Promise<{ month?: string }>;
}

export default async function CompanyAccountsPage({ searchParams }: CompanyAccountsPageProps) {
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
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("status", "active")
    .single();

  if (!membership) {
    redirect("/dashboard");
  }

  if (membership.role !== "owner") {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const month = params.month?.match(/^\d{4}-\d{2}$/) ? params.month : undefined;
  const data = await getCompanyAccountsData(month);

  return (
    <div className="p-6">
      <BackToDashboard />
      <div className="mt-4">
        <CompanyAccountsClient month={data.month} data={data} />
      </div>
    </div>
  );
}