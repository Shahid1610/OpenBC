"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  IconSearch,
  IconChevronLeft,
  IconChevronRight,
  IconUsers,
} from "@tabler/icons-react";
import type { HrmEmployee } from "../types";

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

interface AttendanceHistoryTabProps {
  records: AttendanceHistoryRecord[];
  employees: HrmEmployee[];
  selectedMonth: string; // 'YYYY-MM'
  onMonthChange: (month: string) => void;
  selectedEmployeeId: string;
  onEmployeeChange: (empId: string) => void;
}

export function AttendanceHistoryTab({
  records,
  employees,
  selectedMonth,
  onMonthChange,
  selectedEmployeeId,
  onEmployeeChange,
}: AttendanceHistoryTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "former">(
    "all"
  );

  // Parse Year and Month
  const [yearStr, monthStr] = selectedMonth.split("-");
  const year = parseInt(yearStr, 10) || new Date().getFullYear();
  const month = parseInt(monthStr, 10) || new Date().getMonth() + 1;

  // Dynamic calendar days count for selected month (28, 29, 30, or 31)
  const totalDays = new Date(year, month, 0).getDate();
  const monthStart = `${selectedMonth}-01`;
  const monthEnd = `${selectedMonth}-${String(totalDays).padStart(2, "0")}`;

  // Month navigation handlers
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

  // Day array: [1, 2, 3, ..., totalDays]
  const daysArray = useMemo(() => {
    return Array.from({ length: totalDays }, (_, i) => i + 1);
  }, [totalDays]);

  // Fast attendance lookup: employeeId -> dayNumber -> record
  const attendanceLookup = useMemo(() => {
    const map = new Map<string, Map<number, AttendanceHistoryRecord>>();
    for (const rec of records) {
      if (!rec.attendance_date) continue;
      const parts = rec.attendance_date.split("-");
      const dayNum = parseInt(parts[2], 10);
      if (!map.has(rec.employee_id)) {
        map.set(rec.employee_id, new Map());
      }
      map.get(rec.employee_id)!.set(dayNum, rec);
    }
    return map;
  }, [records]);

  // Eligible employees for this month:
  // Must have joined on or before monthEnd
  // AND must not have left before monthStart (unless they have records in this month)
  const eligibleEmployees = useMemo(() => {
    return employees.filter((emp) => {
      // Joining date check: joined on or before month-end
      if (emp.date_of_joining && emp.date_of_joining > monthEnd) {
        return false;
      }

      // Leaving date check: if left before month-start, only include if they have attendance records
      if (emp.last_working_date && emp.last_working_date < monthStart) {
        const hasRecordsInMonth = attendanceLookup.has(emp.id);
        if (!hasRecordsInMonth) return false;
      }

      // Single staff selector filter
      if (selectedEmployeeId !== "all" && emp.id !== selectedEmployeeId) {
        return false;
      }

      // Active vs Former filter
      if (statusFilter === "active" && emp.status !== "active") return false;
      if (statusFilter === "former" && emp.status !== "former") return false;

      // Text search
      const q = search.toLowerCase().trim();
      if (q) {
        const nameMatch = emp.name.toLowerCase().includes(q);
        const codeMatch = emp.employee_number.toLowerCase().includes(q);
        const desigMatch = emp.designation.toLowerCase().includes(q);
        if (!nameMatch && !codeMatch && !desigMatch) return false;
      }

      return true;
    });
  }, [
    employees,
    monthStart,
    monthEnd,
    attendanceLookup,
    selectedEmployeeId,
    statusFilter,
    search,
  ]);

  // Summary counts for this month across all shown records
  const monthSummary = useMemo(() => {
    let p = 0;
    let h = 0;
    let a = 0;
    let l = 0;
    for (const rec of records) {
      if (rec.status === "present") p++;
      else if (rec.status === "half_day") h++;
      else if (rec.status === "absent") a++;
      else if (rec.status === "leave") l++;
    }
    return { present: p, halfDay: h, absent: a, leave: l };
  }, [records]);

  return (
    <div className="space-y-4">
      {/* Month Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border bg-card p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            Staff in View
          </p>
          <p className="text-lg font-bold text-foreground mt-0.5">
            {eligibleEmployees.length}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
            Present (P)
          </p>
          <p className="text-lg font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
            {monthSummary.present}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
            Half Day (H)
          </p>
          <p className="text-lg font-bold text-amber-800 dark:text-amber-300 mt-0.5">
            {monthSummary.halfDay}
          </p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/50 dark:bg-red-950/20 p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-red-700 dark:text-red-400 uppercase tracking-wider">
            Absent (A)
          </p>
          <p className="text-lg font-bold text-red-800 dark:text-red-300 mt-0.5">
            {monthSummary.absent}
          </p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 p-3 shadow-xs text-center col-span-2 sm:col-span-1">
          <p className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
            Leave (L)
          </p>
          <p className="text-lg font-bold text-blue-800 dark:text-blue-300 mt-0.5">
            {monthSummary.leave}
          </p>
        </div>
      </div>

      {/* Filters Bar: Month navigation + Staff filter + Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b pb-3">
        {/* Month Selector: < Previous [ Month Year ] Next > */}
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
            <span className="text-[11px] text-muted-foreground whitespace-nowrap">
              ({totalDays} days)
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

        {/* Staff & Search Filters */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Employee dropdown */}
          <select
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring max-w-[170px]"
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

          {/* Status filter */}
          <select
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "active" | "former")
            }
          >
            <option value="all">All Status</option>
            <option value="active">Active Staff</option>
            <option value="former">Former Staff</option>
          </select>

          {/* Search */}
          <div className="relative w-full sm:w-48">
            <IconSearch className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search staff..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-8"
            />
          </div>
        </div>
      </div>

      {/* Monthly Employee Summary Grid (1 Row = 1 Employee) */}
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        {eligibleEmployees.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            No employees found for {formattedMonthTitle} matching the current
            filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-muted/60 border-b text-muted-foreground font-semibold text-[11px]">
                <tr>
                  {/* Fixed Left Column: Employee */}
                  <th className="p-3 sticky left-0 bg-muted/90 z-20 min-w-[190px] border-r shadow-xs">
                    Employee
                  </th>

                  {/* Day Columns: 1 .. totalDays */}
                  {daysArray.map((dayNum) => {
                    const dateObj = new Date(year, month - 1, dayNum);
                    const dayLetter = ["S", "M", "T", "W", "T", "F", "S"][
                      dateObj.getDay()
                    ];
                    const isSunday = dateObj.getDay() === 0;

                    return (
                      <th
                        key={dayNum}
                        className={`p-1 text-center min-w-[30px] w-[30px] border-r border-border/40 font-mono ${
                          isSunday
                            ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                            : ""
                        }`}
                        title={`${dayNum} ${formattedMonthTitle}`}
                      >
                        <div className="text-[10px] font-bold">{dayNum}</div>
                        <div className="text-[8px] font-medium opacity-60">
                          {dayLetter}
                        </div>
                      </th>
                    );
                  })}

                  {/* Monthly Summary Columns */}
                  <th className="p-1.5 text-center min-w-[34px] bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-bold border-l">
                    P
                  </th>
                  <th className="p-1.5 text-center min-w-[34px] bg-amber-500/10 text-amber-800 dark:text-amber-300 font-bold border-l">
                    H
                  </th>
                  <th className="p-1.5 text-center min-w-[34px] bg-red-500/10 text-red-800 dark:text-red-300 font-bold border-l">
                    A
                  </th>
                  <th className="p-1.5 text-center min-w-[34px] bg-blue-500/10 text-blue-800 dark:text-blue-300 font-bold border-l">
                    L
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {eligibleEmployees.map((emp) => {
                  const empAttendance = attendanceLookup.get(emp.id);

                  // Row-level counts
                  let pCount = 0;
                  let hCount = 0;
                  let aCount = 0;
                  let lCount = 0;

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      {/* Fixed Left Cell: Employee details */}
                      <td className="p-3 sticky left-0 bg-card z-10 min-w-[190px] border-r shadow-xs">
                        <div className="font-semibold text-foreground flex items-center gap-1.5">
                          <span>{emp.name}</span>
                          {emp.status === "former" && (
                            <Badge
                              variant="outline"
                              className="text-[9px] px-1 py-0 bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 border-zinc-200"
                            >
                              Former
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                          <span>{emp.employee_number}</span>
                          <span>•</span>
                          <span className="truncate max-w-[100px]">
                            {emp.designation}
                          </span>
                        </div>
                      </td>

                      {/* Day Cells (1 .. totalDays) */}
                      {daysArray.map((dayNum) => {
                        const dateString = `${selectedMonth}-${String(
                          dayNum
                        ).padStart(2, "0")}`;

                        // Check employment dates boundary
                        const notYetJoined =
                          Boolean(emp.date_of_joining) &&
                          dateString < emp.date_of_joining;
                        const alreadyLeft =
                          Boolean(emp.last_working_date) &&
                          dateString > emp.last_working_date!;

                        if (notYetJoined || alreadyLeft) {
                          return (
                            <td
                              key={dayNum}
                              className="p-1 text-center border-r border-border/30 bg-muted/20 text-muted-foreground/30 font-mono text-[11px]"
                              title={
                                notYetJoined
                                  ? `Not yet joined (Joined: ${emp.date_of_joining})`
                                  : `Relieved on ${emp.last_working_date}`
                              }
                            >
                              —
                            </td>
                          );
                        }

                        const rec = empAttendance?.get(dayNum);
                        if (!rec || !rec.status) {
                          return (
                            <td
                              key={dayNum}
                              className="p-1 text-center border-r border-border/30 text-muted-foreground/40 font-mono text-[11px]"
                              title={`Unmarked: ${dateString}`}
                            >
                              —
                            </td>
                          );
                        }

                        // Status badge rendering
                        if (rec.status === "present") {
                          pCount++;
                          return (
                            <td
                              key={dayNum}
                              className="p-1 text-center border-r border-border/30"
                              title={`Present: ${dateString}`}
                            >
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-[10px]">
                                P
                              </span>
                            </td>
                          );
                        }

                        if (rec.status === "half_day") {
                          hCount++;
                          return (
                            <td
                              key={dayNum}
                              className="p-1 text-center border-r border-border/30"
                              title={`Half Day: ${dateString}`}
                            >
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold text-[10px]">
                                H
                              </span>
                            </td>
                          );
                        }

                        if (rec.status === "absent") {
                          aCount++;
                          return (
                            <td
                              key={dayNum}
                              className="p-1 text-center border-r border-border/30"
                              title={`Absent: ${dateString}`}
                            >
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-red-500/15 text-red-700 dark:text-red-400 font-bold text-[10px]">
                                A
                              </span>
                            </td>
                          );
                        }

                        if (rec.status === "leave") {
                          lCount++;
                          return (
                            <td
                              key={dayNum}
                              className="p-1 text-center border-r border-border/30"
                              title={
                                rec.notes
                                  ? `${rec.notes} (${dateString})`
                                  : `Leave: ${dateString}`
                              }
                            >
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-400 font-bold text-[10px]">
                                L
                              </span>
                            </td>
                          );
                        }

                        return (
                          <td
                            key={dayNum}
                            className="p-1 text-center border-r border-border/30 text-muted-foreground/40 font-mono text-[11px]"
                          >
                            —
                          </td>
                        );
                      })}

                      {/* Row totals */}
                      <td className="p-1.5 text-center font-bold text-emerald-700 dark:text-emerald-400 border-l bg-emerald-50/20">
                        {pCount}
                      </td>
                      <td className="p-1.5 text-center font-bold text-amber-700 dark:text-amber-400 border-l bg-amber-50/20">
                        {hCount}
                      </td>
                      <td className="p-1.5 text-center font-bold text-red-700 dark:text-red-400 border-l bg-red-50/20">
                        {aCount}
                      </td>
                      <td className="p-1.5 text-center font-bold text-blue-700 dark:text-blue-400 border-l bg-blue-50/20">
                        {lCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Legend & Help Information */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 rounded-xl border bg-card text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-muted-foreground">Legend:</span>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-[10px]">
              P
            </span>
            <span className="text-foreground">Present</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold text-[10px]">
              H
            </span>
            <span className="text-foreground">Half Day</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-red-500/15 text-red-700 dark:text-red-400 font-bold text-[10px]">
              A
            </span>
            <span className="text-foreground">
              Absent (Unpaid non-attendance)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-blue-500/15 text-blue-700 dark:text-blue-400 font-bold text-[10px]">
              L
            </span>
            <span className="text-foreground">Leave (Official approved)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-muted-foreground/60 font-bold">
              —
            </span>
            <span className="text-muted-foreground">
              Unmarked / Non-enrolled
            </span>
          </div>
        </div>

        <div className="text-[11px] text-muted-foreground flex items-center gap-1">
          <IconUsers className="h-3.5 w-3.5" />
          <span>Each employee appears in exactly 1 row for the month.</span>
        </div>
      </div>
    </div>
  );
}

