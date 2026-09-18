"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  IconChevronLeft,
  IconChevronRight,
  IconCalendarEvent,
  IconCalendarOff,
  IconHistory,
  IconSettings,
  IconUserX,
} from "@tabler/icons-react";
import { DailyAttendanceTab } from "./daily-attendance-tab";
import { LeaveTab } from "./leave-tab";
import { AttendanceHistoryTab } from "./attendance-history-tab";
import { AbsentRecordsTab, type AbsentRecord } from "./absent-records-tab";
import { SettingsTab } from "./settings-tab";
import {
  getDailyAttendanceData,
  getLeaveRecords,
  getAttendanceHistoryData,
  getAbsentRecords,
  getHrmSettings,
} from "../actions";
import type { HrmSettings, HrmLeave, HrmEmployee } from "../types";

interface AttendanceHistoryRecord {
  id: string;
  organization_id: string;
  employee_id: string;
  employee_name: string;
  employee_number: string;
  designation: string;
  employee_status: string;
  attendance_date: string;
  status: string;
  notes?: string | null;
}

interface DailyAttendancePayload {
  rows: Array<{
    employee: HrmEmployee;
    status: "present" | "half_day" | "absent" | "leave" | null;
    isOnLeave: boolean;
    leaveRecord?: HrmLeave | null;
    leaveType: string | null;
    isPaidLeave: boolean | null;
  }>;
  summary: {
    totalEligible: number;
    present: number;
    halfDay: number;
    absent: number;
    leave: number;
    unmarked: number;
  };
}

interface AttendanceClientProps {
  initialDate: string;
  initialDailyData: DailyAttendancePayload;
  initialLeaves: HrmLeave[];
  initialHistory: AttendanceHistoryRecord[];
  initialAbsents: AbsentRecord[];
  initialSettings: HrmSettings;
  allEmployees: HrmEmployee[];
}

export function AttendanceClient({
  initialDate,
  initialDailyData,
  initialLeaves,
  initialHistory,
  initialAbsents,
  initialSettings,
  allEmployees,
}: AttendanceClientProps) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [activeTab, setActiveTab] = useState<
    "daily" | "history" | "leave" | "absent" | "settings"
  >("daily");

  const [dailyData, setDailyData] =
    useState<DailyAttendancePayload>(initialDailyData);
  const [leaves, setLeaves] = useState<HrmLeave[]>(initialLeaves);
  const [history, setHistory] =
    useState<AttendanceHistoryRecord[]>(initialHistory);
  const [absents, setAbsents] = useState<AbsentRecord[]>(initialAbsents);
  const [settings, setSettings] = useState<HrmSettings>(initialSettings);

  const [historyMonth, setHistoryMonth] = useState(
    initialDate.slice(0, 7) // 'YYYY-MM'
  );
  const [historyEmployeeId, setHistoryEmployeeId] = useState("all");

  const [absentMonth, setAbsentMonth] = useState(
    initialDate.slice(0, 7) // 'YYYY-MM'
  );
  const [absentEmployeeId, setAbsentEmployeeId] = useState("all");

  // Refresh daily attendance when date changes or after saving
  const loadDailyDataForDate = async (newDateStr: string) => {
    setSelectedDate(newDateStr);
    try {
      const data = await getDailyAttendanceData(newDateStr);
      setDailyData(data as unknown as DailyAttendancePayload);
    } catch (err) {
      console.error("Failed to load daily attendance for date:", err);
    }
  };

  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    const prevStr = d.toISOString().split("T")[0];
    loadDailyDataForDate(prevStr);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    const nextStr = d.toISOString().split("T")[0];
    loadDailyDataForDate(nextStr);
  };

  const refreshAll = async () => {
    try {
      const [dData, lData, hData, aData, sData] = await Promise.all([
        getDailyAttendanceData(selectedDate),
        getLeaveRecords(),
        getAttendanceHistoryData({
          employeeId: historyEmployeeId,
          month: historyMonth,
        }),
        getAbsentRecords({
          employeeId: absentEmployeeId,
          month: absentMonth,
        }),
        getHrmSettings(),
      ]);
      setDailyData(dData as unknown as DailyAttendancePayload);
      setLeaves(lData);
      setHistory(hData as unknown as AttendanceHistoryRecord[]);
      setAbsents(aData);
      setSettings(sData);
    } catch (err) {
      console.error("Failed to refresh attendance:", err);
    }
  };

  const handleHistoryFilterChange = async (month?: string, empId?: string) => {
    const targetMonth = month !== undefined ? month : historyMonth;
    const targetEmpId = empId !== undefined ? empId : historyEmployeeId;
    if (month !== undefined) setHistoryMonth(targetMonth);
    if (empId !== undefined) setHistoryEmployeeId(targetEmpId);

    try {
      const hData = await getAttendanceHistoryData({
        employeeId: targetEmpId,
        month: targetMonth,
      });
      setHistory(hData as unknown as AttendanceHistoryRecord[]);
    } catch (err) {
      console.error("Failed to update history filter:", err);
    }
  };

  const handleAbsentFilterChange = async (month?: string, empId?: string) => {
    const targetMonth = month !== undefined ? month : absentMonth;
    const targetEmpId = empId !== undefined ? empId : absentEmployeeId;
    if (month !== undefined) setAbsentMonth(targetMonth);
    if (empId !== undefined) setAbsentEmployeeId(targetEmpId);

    try {
      const aData = await getAbsentRecords({
        employeeId: targetEmpId,
        month: targetMonth,
      });
      setAbsents(aData);
    } catch (err) {
      console.error("Failed to update absent records filter:", err);
    }
  };

  // Format display date
  const formattedDate = new Date(selectedDate + "T00:00:00").toLocaleDateString(
    "en-IN",
    {
      weekday: "short",
      day: "2-digit",
      month: "long",
      year: "numeric",
    }
  );

  return (
    <div className="space-y-6">
      {/* Top Bar with Title & Date Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Attendance
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track daily attendance, manage leave, review absences, and configure working calendar
          </p>
        </div>

        {/* Date Selector for Daily View: < Previous Day [ Date ] Next Day > */}
        {activeTab === "daily" && (
          <div className="flex items-center gap-2 bg-card border rounded-xl p-1.5 shadow-xs">
            <Button
              size="sm"
              variant="ghost"
              onClick={handlePrevDay}
              className="h-8 px-2.5 text-xs gap-1"
            >
              <IconChevronLeft className="h-4 w-4" />
              Previous Day
            </Button>

            <div className="flex items-center gap-2 px-2 border-x">
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => loadDailyDataForDate(e.target.value)}
                className="h-8 text-xs w-36 font-semibold"
              />
              <span className="hidden md:inline text-xs font-medium text-muted-foreground whitespace-nowrap">
                {formattedDate}
              </span>
            </div>

            <Button
              size="sm"
              variant="ghost"
              onClick={handleNextDay}
              className="h-8 px-2.5 text-xs gap-1"
            >
              Next Day
              <IconChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* 5 Internal Sub-tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border bg-muted p-1">
        <button
          type="button"
          onClick={() => setActiveTab("daily")}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
            activeTab === "daily"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconCalendarEvent className="h-4 w-4" />
          Daily Attendance
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
            activeTab === "history"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconHistory className="h-4 w-4" />
          Attendance History
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("leave")}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
            activeTab === "leave"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconCalendarOff className="h-4 w-4" />
          Leave Records ({leaves.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("absent")}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
            activeTab === "absent"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconUserX className="h-4 w-4" />
          Absent Records ({absents.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
            activeTab === "settings"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconSettings className="h-4 w-4" />
          Attendance Settings
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "daily" && (
        <DailyAttendanceTab
          dateStr={selectedDate}
          data={dailyData}
          onRefresh={() => loadDailyDataForDate(selectedDate)}
        />
      )}

      {activeTab === "history" && (
        <AttendanceHistoryTab
          records={history}
          employees={allEmployees}
          selectedMonth={historyMonth}
          onMonthChange={(m) => handleHistoryFilterChange(m, undefined)}
          selectedEmployeeId={historyEmployeeId}
          onEmployeeChange={(id) => handleHistoryFilterChange(undefined, id)}
        />
      )}

      {activeTab === "leave" && (
        <LeaveTab
          leaves={leaves}
          employees={allEmployees.filter((e) => e.status === "active")}
          onRefresh={refreshAll}
        />
      )}

      {activeTab === "absent" && (
        <AbsentRecordsTab
          records={absents}
          employees={allEmployees}
          selectedMonth={absentMonth}
          onMonthChange={(m) => handleAbsentFilterChange(m, undefined)}
          selectedEmployeeId={absentEmployeeId}
          onEmployeeChange={(id) => handleAbsentFilterChange(undefined, id)}
        />
      )}

      {activeTab === "settings" && (
        <SettingsTab settings={settings} onRefresh={refreshAll} />
      )}
    </div>
  );
}

