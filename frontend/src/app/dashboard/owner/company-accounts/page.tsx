import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BackToDashboard from "@/components/shared/back-to-dashboard";

export default async function CompanyAccountsPage() {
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
          Company Accounts
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Track accounts, transactions, and company finances.
        </p>
        <div className="mt-6 rounded-lg border border-dashed bg-muted/40 p-6 text-center text-sm text-muted-foreground">
          Company Accounts module under construction
        </div>
      </div>
    </div>
  );
}