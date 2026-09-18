"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  IconCalendarPlus,
  IconX,
  IconCalendarEvent,
} from "@tabler/icons-react";
import { applyLeaveAction } from "../actions";
import type { HrmLeave, HrmEmployee } from "../types";

interface LeaveTabProps {
  leaves: HrmLeave[];
  employees: HrmEmployee[];
  onRefresh: () => void;
}

export function LeaveTab({ leaves, employees, onRefresh }: LeaveTabProps) {
  const [openModal, setOpenModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [employeeId, setEmployeeId] = useState(employees[0]?.id || "");
  const [startDate, setStartDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [endDate, setEndDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [leaveType, setLeaveType] = useState("Casual Leave");
  const [isPaid, setIsPaid] = useState(true);
  const [reason, setReason] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!employeeId) {
      setError("Please select an employee.");
      return;
    }
    if (!startDate || !endDate) {
      setError("Please select start and end dates.");
      return;
    }
    if (startDate > endDate) {
      setError("Start date cannot be after end date.");
      return;
    }

    try {
      setLoading(true);
      const res = await applyLeaveAction({
        employeeId,
        startDate,
        endDate,
        leaveType,
        isPaid,
        reason: reason.trim() || undefined,
      });

      if (!res.success) {
        setError(res.error || "Failed to apply leave.");
        return;
      }

      onRefresh();
      setOpenModal(false);
      setReason("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const [search, setSearch] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [compensationFilter, setCompensationFilter] = useState<
    "all" | "paid" | "unpaid"
  >("all");

  const filteredLeaves = leaves.filter((l) => {
    // Month filter: start_date <= monthEnd && end_date >= monthStart
    if (filterMonth) {
      const [y, m] = filterMonth.split("-");
      const lastDay = new Date(parseInt(y, 10), parseInt(m, 10), 0).getDate();
      const mStart = `${filterMonth}-01`;
      const mEnd = `${filterMonth}-${String(lastDay).padStart(2, "0")}`;
      if (l.start_date > mEnd || l.end_date < mStart) return false;
    }

    // Compensation filter
    if (compensationFilter === "paid" && !l.is_paid) return false;
    if (compensationFilter === "unpaid" && l.is_paid) return false;

    // Search query
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      l.employee_name?.toLowerCase().includes(q) ||
      l.employee_number?.toLowerCase().includes(q) ||
      l.leave_type?.toLowerCase().includes(q) ||
      l.reason?.toLowerCase().includes(q) ||
      l.start_date?.includes(q) ||
      l.end_date?.includes(q)
    );
  });

  const totalLeavesCount = filteredLeaves.length;
  const paidCount = filteredLeaves.filter((l) => l.is_paid).length;
  const unpaidCount = filteredLeaves.filter((l) => !l.is_paid).length;

  return (
    <div className="space-y-4">
      {/* Header action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            Staff Leave Records
          </h3>
          <p className="text-xs text-muted-foreground">
            Approved leaves automatically link to daily attendance and payroll calculations.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setOpenModal(true)}
          className="text-xs h-8 gap-1.5 shrink-0"
        >
          <IconCalendarPlus className="h-4 w-4" />
          + Apply Leave
        </Button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border bg-card p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            Total Leaves
          </p>
          <p className="text-lg font-bold text-foreground mt-0.5">
            {totalLeavesCount}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
            Paid Leaves
          </p>
          <p className="text-lg font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
            {paidCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 dark:bg-slate-900/20 p-3 shadow-xs text-center">
          <p className="text-[10px] font-semibold text-slate-700 dark:text-slate-400 uppercase tracking-wider">
            Unpaid Leaves
          </p>
          <p className="text-lg font-bold text-slate-800 dark:text-slate-300 mt-0.5">
            {unpaidCount}
          </p>
        </div>
      </div>

      {/* Filters: Month + Compensation + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Month Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">
              Month:
            </span>
            <Input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="h-8 text-xs w-32"
            />
            {filterMonth && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setFilterMonth("")}
                className="h-7 px-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                Clear
              </Button>
            )}
          </div>

          {/* Compensation Toggle */}
          <select
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
            value={compensationFilter}
            onChange={(e) =>
              setCompensationFilter(e.target.value as "all" | "paid" | "unpaid")
            }
          >
            <option value="all">All Types (Paid & Unpaid)</option>
            <option value="paid">Paid Leave Only</option>
            <option value="unpaid">Unpaid Leave Only</option>
          </select>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-60">
          <Input
            placeholder="Search leaves..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="text-xs h-8"
          />
        </div>
      </div>

      {/* Leaves Table */}
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        {filteredLeaves.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            No leave records found matching the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/60 border-b text-muted-foreground font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">Employee</th>
                  <th className="p-3.5">Leave Type</th>
                  <th className="p-3.5">Dates</th>
                  <th className="p-3.5">Compensation</th>
                  <th className="p-3.5">Reason</th>
                  <th className="p-3.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLeaves.map((l) => (
                  <tr key={l.id} className="hover:bg-muted/30 transition-colors">
                    <td className="p-3.5 font-semibold text-foreground">
                      <div>{l.employee_name}</div>
                      <div className="text-[11px] font-normal text-muted-foreground">
                        {l.employee_number}
                      </div>
                    </td>
                    <td className="p-3.5 font-medium text-foreground">
                      {l.leave_type}
                    </td>
                    <td className="p-3.5 text-muted-foreground">
                      {l.start_date === l.end_date
                        ? l.start_date
                        : `${l.start_date} to ${l.end_date}`}
                    </td>
                    <td className="p-3.5">
                      <Badge
                        variant="outline"
                        className={
                          l.is_paid
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800 text-[10px] font-semibold"
                            : "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 text-[10px] font-semibold"
                        }
                      >
                        {l.is_paid ? "Paid Leave" : "Unpaid Leave"}
                      </Badge>
                    </td>
                    <td className="p-3.5 text-muted-foreground">
                      {l.reason || "—"}
                    </td>
                    <td className="p-3.5 text-right">
                      <Badge
                        variant="outline"
                        className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800 text-[10px]"
                      >
                        Approved
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Apply Leave Modal */}
      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-xl border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <IconCalendarEvent className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">Apply Staff Leave</h2>
                  <p className="text-xs text-muted-foreground">
                    Record planned leave dates for an employee
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Select Employee */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-foreground">
                  Select Employee <span className="text-destructive">*</span>
                </label>
                <select
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  required
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employee_number} - {emp.name} ({emp.designation})
                    </option>
                  ))}
                </select>
              </div>

              {/* Start & End Dates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1 text-foreground">
                    Start Date <span className="text-destructive">*</span>
                  </label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1 text-foreground">
                    End Date <span className="text-destructive">*</span>
                  </label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Leave Type */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-foreground">
                  Leave Type <span className="text-destructive">*</span>
                </label>
                <select
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                >
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Annual Leave">Annual Leave</option>
                  <option value="Maternity / Paternity Leave">Maternity / Paternity Leave</option>
                  <option value="Other Leave">Other</option>
                </select>
              </div>

              {/* Paid / Unpaid Toggle */}
              <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-foreground">
                      Compensation Type
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      Paid leave counts towards salary; unpaid leave deducts.
                    </p>
                  </div>
                  <div className="inline-flex rounded-lg border bg-muted p-0.5">
                    <button
                      type="button"
                      onClick={() => setIsPaid(true)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                        isPaid
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPaid(false)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                        !isPaid
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Unpaid
                    </button>
                  </div>
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-xs font-semibold mb-1 text-foreground">
                  Reason (Optional)
                </label>
                <textarea
                  className="w-full rounded-md border border-input bg-background p-2 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring min-h-[60px]"
                  placeholder="e.g. Family emergency, Medical treatment"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpenModal(false)}
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? "Recording Leave..." : "Apply Leave"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
