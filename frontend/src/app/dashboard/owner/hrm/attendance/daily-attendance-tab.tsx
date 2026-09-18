"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  IconCheck,
  IconClock,
  IconX,
  IconCalendarOff,
  IconLoader2,
  IconCalendarEvent,
} from "@tabler/icons-react";
import {
  recordAttendanceAction,
  applyOrUpdateSingleDayLeaveAction,
} from "../actions";
import type { HrmAttendanceStatus, HrmLeave } from "../types";

interface DailyAttendanceTabProps {
  dateStr: string;
  data: {
    rows: Array<{
      employee: {
        id: string;
        name: string;
        employee_number: string;
        designation: string;
        status: string;
      };
      status: HrmAttendanceStatus | null;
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
  };
  onRefresh: () => void;
}

export function DailyAttendanceTab({
  dateStr,
  data,
  onRefresh,
}: DailyAttendanceTabProps) {
  const [pendingStatus, setPendingStatus] = useState<
    Record<string, HrmAttendanceStatus>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [markAllLoading, setMarkAllLoading] = useState(false);

  // Leave Dialog state
  const [leaveModalState, setLeaveModalState] = useState<{
    isOpen: boolean;
    employee: {
      id: string;
      name: string;
      employee_number: string;
      designation: string;
    } | null;
    existingLeaveId?: string;
    isPaid: boolean;
    leaveType: string;
    reason: string;
  }>({
    isOpen: false,
    employee: null,
    isPaid: true,
    leaveType: "Casual Leave",
    reason: "",
  });
  const [savingLeave, setSavingLeave] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);

  // Status changer for single employee (Present, Half Day, Absent)
  const handleStatusChange = async (
    employeeId: string,
    status: HrmAttendanceStatus
  ) => {
    try {
      setSavingId(employeeId);
      setPendingStatus((prev) => ({ ...prev, [employeeId]: status }));

      const res = await recordAttendanceAction(dateStr, [
        { employeeId, status },
      ]);

      if (res.success) {
        onRefresh();
      }
    } catch (err) {
      console.error("Failed to record attendance:", err);
    } finally {
      setSavingId(null);
    }
  };

  // Open Leave Dialog for single employee
  const handleOpenLeaveModal = (row: (typeof data.rows)[0]) => {
    setLeaveError(null);
    const existing = row.leaveRecord;
    setLeaveModalState({
      isOpen: true,
      employee: row.employee,
      existingLeaveId: existing?.id,
      isPaid: existing ? existing.is_paid : (row.isPaidLeave ?? true),
      leaveType: existing?.leave_type || row.leaveType || "Casual Leave",
      reason: existing?.reason || "",
    });
  };

  // Submit Leave Dialog
  const handleApplyLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveModalState.employee) return;
    setSavingLeave(true);
    setLeaveError(null);

    try {
      const res = await applyOrUpdateSingleDayLeaveAction({
        employeeId: leaveModalState.employee.id,
        dateStr,
        leaveType: leaveModalState.leaveType,
        isPaid: leaveModalState.isPaid,
        reason: leaveModalState.reason,
        existingLeaveId: leaveModalState.existingLeaveId,
      });

      if (!res.success) {
        setLeaveError(res.error || "Failed to apply leave.");
        return;
      }

      setLeaveModalState((prev) => ({ ...prev, isOpen: false }));
      onRefresh();
    } catch (err: unknown) {
      setLeaveError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setSavingLeave(false);
    }
  };

  // Quick mark all remaining/eligible as Present
  const handleMarkAllPresent = async () => {
    try {
      setMarkAllLoading(true);
      const records = data.rows.map((r) => ({
        employeeId: r.employee.id,
        status: (r.status === "leave" ? "leave" : "present") as HrmAttendanceStatus,
      }));

      await recordAttendanceAction(dateStr, records);
      onRefresh();
    } catch (err) {
      console.error("Failed to mark all present:", err);
    } finally {
      setMarkAllLoading(false);
    }
  };

  const formattedDate = new Date(dateStr + "T00:00:00").toLocaleDateString(
    "en-IN",
    {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border bg-card p-3.5 shadow-xs text-center">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            Total Staff
          </p>
          <p className="text-xl font-bold text-foreground mt-0.5">
            {data.summary.totalEligible}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 shadow-xs text-center">
          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
            Present
          </p>
          <p className="text-xl font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
            {data.summary.present}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 shadow-xs text-center">
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
            Half Day
          </p>
          <p className="text-xl font-bold text-amber-800 dark:text-amber-300 mt-0.5">
            {data.summary.halfDay}
          </p>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50/50 dark:bg-red-950/20 p-3.5 shadow-xs text-center">
          <p className="text-[11px] font-semibold text-red-700 dark:text-red-400 uppercase tracking-wider">
            Absent
          </p>
          <p className="text-xl font-bold text-red-800 dark:text-red-300 mt-0.5">
            {data.summary.absent}
          </p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 p-3.5 shadow-xs text-center col-span-2 sm:col-span-1">
          <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
            Leave
          </p>
          <p className="text-xl font-bold text-blue-800 dark:text-blue-300 mt-0.5">
            {data.summary.leave}
          </p>
        </div>
      </div>

      {/* Clear Guidance Banner: Absent vs Leave distinction */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3.5 py-2.5 rounded-xl bg-muted/40 border text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">Rule Distinction:</span>
        <span className="flex items-center gap-1">
          <strong className="text-red-600 dark:text-red-400">Absent:</strong>
          Employee did not attend and has no approved leave (unpaid non-attendance).
        </span>
        <span className="hidden sm:inline">•</span>
        <span className="flex items-center gap-1">
          <strong className="text-blue-600 dark:text-blue-400">Leave:</strong>
          Employee is officially on approved leave (select Paid or Unpaid).
        </span>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between py-1">
        <p className="text-xs text-muted-foreground">
          Marking attendance for <strong>{formattedDate}</strong> (
          {data.summary.unmarked} unmarked)
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={handleMarkAllPresent}
          disabled={markAllLoading || data.rows.length === 0}
          className="text-xs h-8 gap-1.5"
        >
          {markAllLoading && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
          Mark All Present
        </Button>
      </div>

      {/* Attendance Table */}
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        {data.rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            No employees were actively employed on this date ({dateStr}).
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/60 border-b text-muted-foreground font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">Employee</th>
                  <th className="p-3.5">Designation</th>
                  <th className="p-3.5">Current Status</th>
                  <th className="p-3.5 text-right">Quick Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.rows.map((row) => {
                  const currentStatus =
                    pendingStatus[row.employee.id] !== undefined
                      ? pendingStatus[row.employee.id]
                      : row.status;
                  const isSaving = savingId === row.employee.id;

                  return (
                    <tr
                      key={row.employee.id}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      {/* Name & EMP Code */}
                      <td className="p-3.5">
                        <div className="font-semibold text-foreground">
                          {row.employee.name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {row.employee.employee_number}
                        </div>
                      </td>

                      {/* Designation */}
                      <td className="p-3.5 text-foreground font-medium">
                        {row.employee.designation}
                      </td>

                      {/* Status indicator */}
                      <td className="p-3.5">
                        {currentStatus ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-semibold capitalize ${
                                currentStatus === "present"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800"
                                  : currentStatus === "half_day"
                                  ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800"
                                  : currentStatus === "absent"
                                  ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800"
                                  : row.isPaidLeave === false
                                  ? "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                                  : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800"
                              }`}
                            >
                              {currentStatus === "leave"
                                ? row.isPaidLeave === false
                                  ? "Leave - Unpaid"
                                  : "Leave - Paid"
                                : currentStatus.replace("_", " ")}
                            </Badge>
                            {currentStatus === "leave" && row.leaveType && (
                              <span className="text-[10px] text-muted-foreground">
                                ({row.leaveType})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-[11px] italic">
                            Unmarked
                          </span>
                        )}
                      </td>

                      {/* 1-Click Status Controls */}
                      <td className="p-3.5 text-right">
                        <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 gap-1">
                          {/* Present */}
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              handleStatusChange(row.employee.id, "present")
                            }
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-all flex items-center gap-1 ${
                              currentStatus === "present"
                                ? "bg-emerald-600 text-white shadow-xs"
                                : "text-muted-foreground hover:text-foreground hover:bg-background/80"
                            }`}
                          >
                            <IconCheck className="h-3 w-3" />
                            Present
                          </button>

                          {/* Half Day */}
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              handleStatusChange(row.employee.id, "half_day")
                            }
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-all flex items-center gap-1 ${
                              currentStatus === "half_day"
                                ? "bg-amber-500 text-white shadow-xs"
                                : "text-muted-foreground hover:text-foreground hover:bg-background/80"
                            }`}
                          >
                            <IconClock className="h-3 w-3" />
                            Half Day
                          </button>

                          {/* Absent - Direct mark, no leave record */}
                          <button
                            type="button"
                            disabled={isSaving}
                            title="Employee did not attend and has no approved leave."
                            onClick={() =>
                              handleStatusChange(row.employee.id, "absent")
                            }
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-all flex items-center gap-1 ${
                              currentStatus === "absent"
                                ? "bg-red-600 text-white shadow-xs"
                                : "text-muted-foreground hover:text-foreground hover:bg-background/80"
                            }`}
                          >
                            <IconX className="h-3 w-3" />
                            Absent
                          </button>

                          {/* Leave - Opens Apply Leave / Leave Details Dialog */}
                          <button
                            type="button"
                            disabled={isSaving}
                            title="Employee is officially on approved leave (click to open details)."
                            onClick={() => handleOpenLeaveModal(row)}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-all flex items-center gap-1 ${
                              currentStatus === "leave"
                                ? "bg-blue-600 text-white shadow-xs"
                                : "text-muted-foreground hover:text-foreground hover:bg-background/80"
                            }`}
                          >
                            <IconCalendarOff className="h-3 w-3" />
                            Leave
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Apply Leave / Leave Details Dialog */}
      {leaveModalState.isOpen && leaveModalState.employee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-xl border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <IconCalendarEvent className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    {leaveModalState.existingLeaveId
                      ? "Edit Staff Leave"
                      : "Apply Staff Leave"}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Record approved leave for this date
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setLeaveModalState((prev) => ({ ...prev, isOpen: false }))
                }
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>

            {leaveError && (
              <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20">
                {leaveError}
              </div>
            )}

            <form onSubmit={handleApplyLeaveSubmit} className="space-y-4">
              {/* Employee & Date Summary */}
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                <div className="text-xs font-semibold text-foreground">
                  {leaveModalState.employee.name}
                </div>
                <div className="text-[11px] text-muted-foreground flex items-center gap-2">
                  <span>{leaveModalState.employee.employee_number}</span>
                  <span>•</span>
                  <span>{leaveModalState.employee.designation}</span>
                  <span>•</span>
                  <span className="font-semibold text-foreground">
                    {formattedDate}
                  </span>
                </div>
              </div>

              {/* Compensation Selection: Paid vs Unpaid */}
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-foreground">
                  Leave Type (Compensation) <span className="text-destructive">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label
                    className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${
                      leaveModalState.isPaid
                        ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300 shadow-xs"
                        : "border-border bg-card hover:bg-muted/30 text-muted-foreground"
                    }`}
                  >
                    <input
                      type="radio"
                      name="quick_mark_compensation"
                      checked={leaveModalState.isPaid}
                      onChange={() =>
                        setLeaveModalState((p) => ({ ...p, isPaid: true }))
                      }
                      className="mt-0.5 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                    />
                    <div>
                      <span className="text-xs font-semibold block text-foreground">
                        Paid Leave
                      </span>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        Salary protected / payable
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${
                      !leaveModalState.isPaid
                        ? "border-amber-500 bg-amber-50/60 dark:bg-amber-950/20 text-amber-900 dark:text-amber-300 shadow-xs"
                        : "border-border bg-card hover:bg-muted/30 text-muted-foreground"
                    }`}
                  >
                    <input
                      type="radio"
                      name="quick_mark_compensation"
                      checked={!leaveModalState.isPaid}
                      onChange={() =>
                        setLeaveModalState((p) => ({ ...p, isPaid: false }))
                      }
                      className="mt-0.5 text-amber-600 focus:ring-amber-500 h-4 w-4"
                    />
                    <div>
                      <span className="text-xs font-semibold block text-foreground">
                        Unpaid Leave
                      </span>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        Salary deducted
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Leave Category Dropdown */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-foreground">
                  Leave Category <span className="text-destructive">*</span>
                </label>
                <select
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
                  value={leaveModalState.leaveType}
                  onChange={(e) =>
                    setLeaveModalState((p) => ({
                      ...p,
                      leaveType: e.target.value,
                    }))
                  }
                >
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Annual Leave">Annual Leave</option>
                  <option value="Maternity / Paternity Leave">
                    Maternity / Paternity Leave
                  </option>
                  <option value="Other Leave">Other Leave</option>
                </select>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-foreground">
                  Reason (Optional)
                </label>
                <textarea
                  className="w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring min-h-[60px]"
                  placeholder="e.g. Doctor appointment, Family emergency"
                  value={leaveModalState.reason}
                  onChange={(e) =>
                    setLeaveModalState((p) => ({
                      ...p,
                      reason: e.target.value,
                    }))
                  }
                />
              </div>

              {/* Dialog Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setLeaveModalState((prev) => ({ ...prev, isOpen: false }))
                  }
                  disabled={savingLeave}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingLeave}>
                  {savingLeave
                    ? "Saving..."
                    : leaveModalState.existingLeaveId
                    ? "Update Leave"
                    : "Apply Leave"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
