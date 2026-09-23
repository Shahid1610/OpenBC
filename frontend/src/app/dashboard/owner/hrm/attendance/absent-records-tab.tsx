"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
  IconUserX,
  IconAlertCircle,
} from "@tabler/icons-react";
import type { HrmEmployee } from "../types";

export interface AbsentRecord {
  id: string;
  organization_id: string;
  employee_id: string;
  employee_name: string;
  employee_number: string;
  designation: string;
  employee_status: string;
  attendance_date: string;
  status: "absent";
  notes?: string | null;
}

interface AbsentRecordsTabProps {
  records: AbsentRecord[];
  employees: HrmEmployee[];
  selectedMonth: string; // 'YYYY-MM'
  onMonthChange: (month: string) => void;
  selectedEmployeeId: string;
  onEmployeeChange: (empId: string) => void;
}

export function AbsentRecordsTab({
  records,
  employees,
  selectedMonth,
  onMonthChange,
  selectedEmployeeId,
  onEmployeeChange,
}: AbsentRecordsTabProps) {
  const [search, setSearch] = useState("");

  // Month navigation
  const [yearStr, monthStr] = selectedMonth.split("-");
  const year = parseInt(yearStr, 10) || new Date().getFullYear();
  const month = parseInt(monthStr, 10) || new Date().getMonth() + 1;

  const handlePrevMonth = () => {
    const prevDate = new Date(year, month - 2, 1);
    const mStr = `${prevDate.getFullYear()}-${String(
      prevDate.getMonth() + 1
    ).padStart(2, "0")}`;
    onMonthChange(mStr);
  };

  const handleNextMonth = () => {
    const nextDate = new Date(year, month, 1);
    const mStr = `${nextDate.getFullYear()}-${String(
      nextDate.getMonth() + 1
    ).padStart(2, "0")}`;
    onMonthChange(mStr);
  };

  const formattedMonthTitle = new Date(year, month - 1, 1).toLocaleDateString(
    "en-IN",
    {
      month: "long",
      year: "numeric",
    }
  );

  // Filter records
  const filteredRecords = records.filter((r) => {
    // Single staff selector
    if (selectedEmployeeId !== "all" && r.employee_id !== selectedEmployeeId) {
      return false;
    }

    // Text search
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      r.employee_name?.toLowerCase().includes(q) ||
      r.employee_number?.toLowerCase().includes(q) ||
      r.designation?.toLowerCase().includes(q) ||
      r.attendance_date?.includes(q) ||
      r.notes?.toLowerCase().includes(q)
    );
  });

  const uniqueStaffCount = new Set(filteredRecords.map((r) => r.employee_id))
    .size;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            Staff Absence Records
          </h3>
          <p className="text-xs text-muted-foreground">
            Records of unpaid non-attendance where staff did not attend work and had no approved leave.
          </p>
        </div>
      </div>

      {/* Distinction Reminder Banner */}
      <div className="flex items-center gap-2.5 p-3 rounded-xl bg-red-50/50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 text-xs text-red-800 dark:text-red-300">
        <IconAlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
        <span>
          <strong>Absence Policy:</strong> An absence occurs when an employee is unmarked or marked absent without approved leave. Approved leaves (Paid or Unpaid) are tracked exclusively in <strong>Leave Records</strong> and never listed here.
        </span>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-red-200 bg-red-50/50 dark:bg-red-950/20 p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-red-700 dark:text-red-400 uppercase tracking-wider">
            Total Absences
          </p>
          <p className="text-lg font-bold text-red-800 dark:text-red-300 mt-0.5">
            {filteredRecords.length}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            Impacted Staff
          </p>
          <p className="text-lg font-bold text-foreground mt-0.5">
            {uniqueStaffCount}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-3 shadow-xs text-center col-span-2">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            Period
          </p>
          <p className="text-xs font-semibold text-foreground mt-1">
            {formattedMonthTitle}
          </p>
        </div>
      </div>

      {/* Filters: Month navigation + Staff dropdown + Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Month Selector */}
        <div className="flex items-center gap-1.5 bg-card border rounded-xl p-1 shadow-xs">
          <Button
            size="sm"
            variant="ghost"
            onClick={handlePrevMonth}
            className="h-7 px-2 text-xs gap-1"
          >
            <IconChevronLeft className="h-4 w-4" />
            <span className="hidden md:inline">Prev</span>
          </Button>

          <div className="flex items-center gap-2 px-2 border-x">
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) onMonthChange(e.target.value);
              }}
              className="h-7 text-xs w-32 font-semibold"
            />
            <span className="text-xs font-bold text-foreground whitespace-nowrap">
              {formattedMonthTitle}
            </span>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={handleNextMonth}
            className="h-7 px-2 text-xs gap-1"
          >
            <span className="hidden md:inline">Next</span>
            <IconChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Staff & Search */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring max-w-[180px]"
            value={selectedEmployeeId}
            onChange={(e) => onEmployeeChange(e.target.value)}
          >
            <option value="all">All Staff Members</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.employee_number} - {emp.name}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-56">
            <IconSearch className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search absences..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-8"
            />
          </div>
        </div>
      </div>

      {/* Absences Table */}
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            No absence records found for {formattedMonthTitle} matching the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/60 border-b text-muted-foreground font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Employee</th>
                  <th className="p-3.5">Designation</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Notes</th>
                  <th className="p-3.5 text-right">Staff Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRecords.map((rec) => {
                  const formattedDate = new Date(
                    rec.attendance_date + "T00:00:00"
                  ).toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  });

                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <td className="p-3.5 font-medium text-foreground whitespace-nowrap">
                        <div>{formattedDate}</div>
                        <div className="text-[10px] text-muted-foreground font-mono">
                          {rec.attendance_date}
                        </div>
                      </td>
                      <td className="p-3.5 font-semibold text-foreground">
                        <div>{rec.employee_name}</div>
                        <div className="text-[11px] font-normal text-muted-foreground">
                          {rec.employee_number}
                        </div>
                      </td>
                      <td className="p-3.5 text-muted-foreground">
                        {rec.designation}
                      </td>
                      <td className="p-3.5">
                        <Badge
                          variant="outline"
                          className="bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800 text-[10px] font-bold gap-1"
                        >
                          <IconUserX className="h-3 w-3" />
                          Absent
                        </Badge>
                      </td>
                      <td className="p-3.5 text-muted-foreground">
                        {rec.notes || "No approved leave recorded"}
                      </td>
                      <td className="p-3.5 text-right">
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                            rec.employee_status === "active"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          }`}
                        >
                          {rec.employee_status === "active" ? "Active" : "Former"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
