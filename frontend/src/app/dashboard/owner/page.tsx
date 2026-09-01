import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { AnalyticsChart } from "./_components/analytics-chart";

interface DashboardData {
  orgName: string;
}

async function getDashboardData(): Promise<DashboardData> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, organizations(name)")
    .eq("user_id", user.id)
    .single();

  if (membershipError || !membership) {
    console.error("Membership error or not found:", membershipError);
    return { orgName: "" };
  }

  const orgName = (membership.organizations as unknown as { name: string })?.name ?? "";

  return { orgName };
}

export default async function OwnerDashboardPage() {
  const data = await getDashboardData();

  return (
    <div className="space-y-8">
      {/* Analytics header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{data.orgName} Analytics</h2>
          <p className="text-muted-foreground mt-1">
            Task completions, issues, and project performance overview
          </p>
        </div>
      </div>

      {/* Analytics */}
      <AnalyticsChart />
    </div>
  );
}
