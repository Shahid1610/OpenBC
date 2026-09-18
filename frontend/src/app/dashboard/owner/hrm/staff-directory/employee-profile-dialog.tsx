"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  IconX,
  IconUser,
  IconBriefcase,
  IconCash,
  IconCalendarEvent,
  IconFileText,
  IconLoader2,
} from "@tabler/icons-react";
import { getEmployeeProfile } from "../actions";
import type { EmployeeProfileData } from "../types";

interface EmployeeProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string | null;
}

export function EmployeeProfileDialog({
  open,
  onOpenChange,
  employeeId,
}: EmployeeProfileDialogProps) {
  const [profile, setProfile] = useState<EmployeeProfileData | null>(null);
  const [activeSection, setActiveSection] = useState<
    "overview" | "employment" | "salary" | "attendance" | "payroll"
  >("overview");

  const loading = open && Boolean(employeeId) && (!profile || profile.employee.id !== employeeId);

  useEffect(() => {
    let ignore = false;
    if (open && employeeId) {
      getEmployeeProfile(employeeId)
        .then((data) => {
          if (!ignore) {
            setProfile(data);
            setActiveSection("overview");
          }
        })
        .catch(console.error);
    }
    return () => {
      ignore = true;
    };
  }, [open, employeeId]);

  if (!open) return null;

  const emp = profile?.employee;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl rounded-xl border bg-card p-6 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold text-lg">
              {emp?.name?.charAt(0) || "E"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-foreground">{emp?.name || "Loading..."}</h2>
                {emp && (
                  <Badge
                    variant="outline"
                    className={
                      emp.status === "active"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800"
                        : "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800"
                    }
                  >
                    {emp.status === "active" ? "Active" : "Former Employee"}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {emp?.employee_number} · {emp?.designation} · Joined: {emp?.date_of_joining}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        {/* Section Navigation Tabs */}
        <div className="flex border-b gap-1 pt-2 shrink-0 overflow-x-auto text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveSection("overview")}
            className={`flex items-center gap-1.5 px-3 py-2 border-b-2 transition-all ${
              activeSection === "overview"
                ? "border-primary text-primary font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconUser className="h-4 w-4" /> Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveSection("employment")}
            className={`flex items-center gap-1.5 px-3 py-2 border-b-2 transition-all ${
              activeSection === "employment"
                ? "border-primary text-primary font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconBriefcase className="h-4 w-4" /> Employment Periods ({profile?.periods.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection("salary")}
            className={`flex items-center gap-1.5 px-3 py-2 border-b-2 transition-all ${
              activeSection === "salary"
                ? "border-primary text-primary font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconCash className="h-4 w-4" /> Salary History
          </button>
          <button
            type="button"
            onClick={() => setActiveSection("attendance")}
            className={`flex items-center gap-1.5 px-3 py-2 border-b-2 transition-all ${
              activeSection === "attendance"
                ? "border-primary text-primary font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconCalendarEvent className="h-4 w-4" /> Attendance ({profile?.attendanceSummary.totalRecorded || 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveSection("payroll")}
            className={`flex items-center gap-1.5 px-3 py-2 border-b-2 transition-all ${
              activeSection === "payroll"
                ? "border-primary text-primary font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <IconFileText className="h-4 w-4" /> Payroll History
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto py-4">
          {loading && (
            <div className="flex h-40 items-center justify-center text-muted-foreground">
              <IconLoader2 className="h-6 w-6 animate-spin mr-2" />
              Loading profile details...
            </div>
          )}

          {!loading && emp && activeSection === "overview" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border bg-muted/20 p-3">
                  <span className="text-[11px] text-muted-foreground block">Employee ID</span>
                  <span className="text-sm font-semibold">{emp.employee_number}</span>
                </div>
                <div className="rounded-lg border bg-muted/20 p-3">
                  <span className="text-[11px] text-muted-foreground block">Designation</span>
                  <span className="text-sm font-semibold">{emp.designation}</span>
                </div>
                <div className="rounded-lg border bg-muted/20 p-3">
                  <span className="text-[11px] text-muted-foreground block">Monthly Salary</span>
                  <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                    ₹{Number(emp.current_salary).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="rounded-lg border bg-muted/20 p-3">
                  <span className="text-[11px] text-muted-foreground block">Date of Joining</span>
                  <span className="text-sm font-medium">{emp.date_of_joining}</span>
                </div>
                <div className="rounded-lg border bg-muted/20 p-3">
                  <span className="text-[11px] text-muted-foreground block">Gender</span>
                  <span className="text-sm font-medium capitalize">{emp.gender}</span>
                </div>
                <div className="rounded-lg border bg-muted/20 p-3">
                  <span className="text-[11px] text-muted-foreground block">Date of Birth</span>
                  <span className="text-sm font-medium">{emp.date_of_birth}</span>
                </div>
                <div className="rounded-lg border bg-muted/20 p-3">
                  <span className="text-[11px] text-muted-foreground block">Phone</span>
                  <span className="text-sm font-medium">{emp.phone}</span>
                </div>
                <div className="rounded-lg border bg-muted/20 p-3">
                  <span className="text-[11px] text-muted-foreground block">Email</span>
                  <span className="text-sm font-medium">{emp.email || "—"}</span>
                </div>
              </div>

              {emp.status === "former" && (
                <div className="rounded-lg border border-red-200 bg-red-50/60 dark:bg-red-950/20 p-3 text-xs text-red-900 dark:text-red-300">
                  <span className="font-semibold block">Former Employee Notice:</span>
                  Last Working Date: <strong>{emp.last_working_date || "—"}</strong>
                  {emp.leaving_reason && (
                    <span className="block mt-1">Reason: {emp.leaving_reason}</span>
                  )}
                </div>
              )}
            </div>
          )}

          {!loading && activeSection === "employment" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground mb-2">
                Chronological record of employment periods for this employee:
              </p>
              {(profile?.periods || []).map((period) => (
                <div
                  key={period.id}
                  className="rounded-lg border bg-card p-3.5 space-y-1.5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      Period {period.period_number}: {period.designation}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        period.is_current
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
                          : "bg-zinc-100 text-zinc-700 border-zinc-200 text-[10px]"
                      }
                    >
                      {period.is_current ? "Current Period" : "Completed Period"}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs pt-1">
                    <div>
                      <span className="text-muted-foreground text-[10px] block">Joined</span>
                      <span className="font-medium">{period.joining_date}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground text-[10px] block">Last Working Date</span>
                      <span className="font-medium">{period.last_working_date || "Active"}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground text-[10px] block">Initial Salary</span>
                      <span className="font-medium">
                        ₹{Number(period.initial_salary).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                  {period.leaving_reason && (
                    <p className="text-[11px] text-muted-foreground pt-1 border-t border-dashed">
                      Reason for leaving: {period.leaving_reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {!loading && activeSection === "salary" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground mb-2">
                Full salary revision history with effective dates:
              </p>
              <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted text-muted-foreground font-semibold border-b">
                    <tr>
                      <th className="p-2.5">Effective From</th>
                      <th className="p-2.5">Monthly Salary</th>
                      <th className="p-2.5">Designation</th>
                      <th className="p-2.5">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(profile?.salaryHistory || []).map((sh) => (
                      <tr key={sh.id} className="hover:bg-muted/30">
                        <td className="p-2.5 font-medium">{sh.effective_from}</td>
                        <td className="p-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          ₹{Number(sh.monthly_salary).toLocaleString("en-IN")}
                        </td>
                        <td className="p-2.5">{sh.designation}</td>
                        <td className="p-2.5 text-muted-foreground">{sh.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && activeSection === "attendance" && (
            <div className="space-y-4">
              {/* Summary Cards */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-lg border bg-emerald-50/60 dark:bg-emerald-950/20 p-2 border-emerald-200">
                  <span className="text-[10px] font-semibold text-emerald-700 block">Present</span>
                  <span className="text-base font-bold text-emerald-800 dark:text-emerald-300">
                    {profile?.attendanceSummary.present || 0}
                  </span>
                </div>
                <div className="rounded-lg border bg-amber-50/60 dark:bg-amber-950/20 p-2 border-amber-200">
                  <span className="text-[10px] font-semibold text-amber-700 block">Half Day</span>
                  <span className="text-base font-bold text-amber-800 dark:text-amber-300">
                    {profile?.attendanceSummary.halfDay || 0}
                  </span>
                </div>
                <div className="rounded-lg border bg-red-50/60 dark:bg-red-950/20 p-2 border-red-200">
                  <span className="text-[10px] font-semibold text-red-700 block">Absent</span>
                  <span className="text-base font-bold text-red-800 dark:text-red-300">
                    {profile?.attendanceSummary.absent || 0}
                  </span>
                </div>
                <div className="rounded-lg border bg-blue-50/60 dark:bg-blue-950/20 p-2 border-blue-200">
                  <span className="text-[10px] font-semibold text-blue-700 block">Leave</span>
                  <span className="text-base font-bold text-blue-800 dark:text-blue-300">
                    {profile?.attendanceSummary.leave || 0}
                  </span>
                </div>
              </div>

              {/* Recent Attendance Records */}
              <div className="rounded-lg border overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted text-muted-foreground font-semibold border-b">
                    <tr>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(profile?.recentAttendance || []).map((att) => (
                      <tr key={att.id} className="hover:bg-muted/30">
                        <td className="p-2.5 font-medium">{att.attendance_date}</td>
                        <td className="p-2.5">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                              att.status === "present"
                                ? "bg-emerald-100 text-emerald-800"
                                : att.status === "half_day"
                                ? "bg-amber-100 text-amber-800"
                                : att.status === "absent"
                                ? "bg-red-100 text-red-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {att.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="p-2.5 text-muted-foreground">{att.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!loading && activeSection === "payroll" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground mb-2">
                Monthly salary payouts and slips for this employee:
              </p>
              {(profile?.payrollHistory || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground border rounded-lg border-dashed">
                  No payroll records generated yet for this employee.
                </div>
              ) : (
                <div className="rounded-lg border overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted text-muted-foreground font-semibold border-b">
                      <tr>
                        <th className="p-2.5">Month</th>
                        <th className="p-2.5">Payable Days</th>
                        <th className="p-2.5">Base Salary</th>
                        <th className="p-2.5">Net Pay</th>
                        <th className="p-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(profile?.payrollHistory || []).map((it) => (
                        <tr key={it.id} className="hover:bg-muted/30">
                          <td className="p-2.5 font-medium">{it.payroll_month}</td>
                          <td className="p-2.5">
                            {it.payable_units} / {it.divisor_days} ({it.attendance_percentage}%)
                          </td>
                          <td className="p-2.5">
                            ₹{Number(it.base_monthly_salary).toLocaleString("en-IN")}
                          </td>
                          <td className="p-2.5 font-semibold text-emerald-600 dark:text-emerald-400">
                            ₹{Number(it.net_salary).toLocaleString("en-IN")}
                          </td>
                          <td className="p-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                it.status === "paid"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {it.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t pt-3 shrink-0">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close Profile
          </Button>
        </div>
      </div>
    </div>
  );
}
