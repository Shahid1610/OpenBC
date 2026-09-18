import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BackToDashboard from "@/components/shared/back-to-dashboard";
import { PayrollClient } from "./payroll-client";
import { getPayrollData } from "../actions";

export default async function HrmPayrollPage() {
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

  // Load previous month payroll by default
  const payrollData = await getPayrollData();

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <BackToDashboard />
      <PayrollClient
        initialTargetMonth={payrollData.targetMonth}
        initialPayroll={payrollData.payroll}
        initialItems={payrollData.items}
        initialStats={payrollData.stats}
        initialSettings={payrollData.settings}
      />
    </div>
  );
}