import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import BackToDashboard from "@/components/shared/back-to-dashboard";
import { AttendanceClient } from "./attendance-client";
import {
  getDailyAttendanceData,
  getLeaveRecords,
  getAttendanceHistoryData,
  getAbsentRecords,
  getHrmSettings,
  getStaffDirectoryData,
} from "../actions";

export default async function HrmAttendancePage() {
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

  const todayStr = new Date().toISOString().split("T")[0];
  const thisMonthStr = todayStr.slice(0, 7);

  const [dailyData, leaves, history, absents, settings, staffData] =
    await Promise.all([
      getDailyAttendanceData(todayStr),
      getLeaveRecords(),
      getAttendanceHistoryData({ month: thisMonthStr }),
      getAbsentRecords({ month: thisMonthStr }),
      getHrmSettings(),
      getStaffDirectoryData(),
    ]);

  const allEmployees = [
    ...staffData.activeEmployees,
    ...staffData.formerEmployees,
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <BackToDashboard />
      <AttendanceClient
        initialDate={todayStr}
        initialDailyData={dailyData}
        initialLeaves={leaves}
        initialHistory={history}
        initialAbsents={absents}
        initialSettings={settings}
        allEmployees={allEmployees}
      />
    </div>
  );
}