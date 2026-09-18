"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  IconCash,
  IconCheck,
  IconClock,
  IconChartBar,
  IconRefresh,
  IconFileText,
  IconCashBanknote,
  IconLoader2,
  IconAlertCircle,
  IconRotate,
} from "@tabler/icons-react";
import { PayslipDialog } from "./payslip-dialog";
import {
  getPayrollData,
  generatePayrollAction,
  updatePayrollStatusAction,
  markPayrollItemPaidAction,
  updateMonthlyWorkingDaysOverrideAction,
} from "../actions";
import {
  calculateWorkingDaysForMonth,
  getCalendarDaysForMonth,
} from "../utils";
import type { HrmPayroll, HrmPayrollItem, HrmSettings } from "../types";

interface PayrollClientProps {
  initialTargetMonth: string;
  initialPayroll: HrmPayroll | null;
  initialItems: HrmPayrollItem[];
  initialStats: {
    totalAmount: number;
    paidAmount: number;
    pendingAmount: number;
    avgAttendance: number;
    totalEmployees: number;
  };
  initialSettings?: HrmSettings;
}

export function PayrollClient({
  initialTargetMonth,
  initialPayroll,
  initialItems,
  initialStats,
  initialSettings,
}: PayrollClientProps) {
  const [targetMonth, setTargetMonth] = useState(initialTargetMonth);
  const [payroll, setPayroll] = useState<HrmPayroll | null>(initialPayroll);
  const [items, setItems] = useState<HrmPayrollItem[]>(initialItems);
  const [stats, setStats] = useState(initialStats);
  const [settings, setSettings] = useState<HrmSettings | undefined>(initialSettings);

  const [generating, setGenerating] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [selectedPayslipId, setSelectedPayslipId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Mark single item paid modal state
  const [payingItemId, setPayingItemId] = useState<string | null>(null);
  const [paymentRef, setPaymentRef] = useState("BANK_TRANSFER");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  const refreshData = async (monthStr: string) => {
    try {
      const refreshed = await getPayrollData(monthStr);
      setPayroll(refreshed.payroll);
      setItems(refreshed.items);
      setStats(refreshed.stats);
      if (refreshed.settings) {
        setSettings(refreshed.settings);
        const ov = refreshed.settings.monthly_working_days_override?.[monthStr];
        const sched = refreshed.settings.working_days_schedule || {
          mon: true,
          tue: true,
          wed: true,
          thu: true,
          fri: true,
          sat: true,
          sun: false,
        };
        const [y, m] = monthStr.split("-");
        const calc = calculateWorkingDaysForMonth(
          parseInt(y, 10) || new Date().getFullYear(),
          parseInt(m, 10) || new Date().getMonth() + 1,
          sched
        );
        setInlineWorkingDays(ov !== undefined ? String(ov) : String(calc));
      }
    } catch (err) {
      console.error("Failed to load payroll data:", err);
    }
  };

  const handleMonthChange = (newMonth: string) => {
    setTargetMonth(newMonth);
    const ov = settings?.monthly_working_days_override?.[newMonth];
    const sched = settings?.working_days_schedule || {
      mon: true,
      tue: true,
      wed: true,
      thu: true,
      fri: true,
      sat: true,
      sun: false,
    };
    const [y, m] = newMonth.split("-");
    const calc = calculateWorkingDaysForMonth(
      parseInt(y, 10) || new Date().getFullYear(),
      parseInt(m, 10) || new Date().getMonth() + 1,
      sched
    );
    setInlineWorkingDays(ov !== undefined ? String(ov) : String(calc));
    setOverrideError(null);
    setOverrideSuccess(false);
    refreshData(newMonth);
  };

  const handleGeneratePayroll = async () => {
    setError(null);
    setGenerating(true);
    try {
      const res = await generatePayrollAction(targetMonth);
      if (!res.success) {
        setError(res.error || "Failed to generate payroll.");
        return;
      }
      await refreshData(targetMonth);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setError(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusChange = async (
    newStatus: "reviewed" | "approved" | "paid"
  ) => {
    if (!payroll) return;
    setStatusUpdating(true);
    try {
      await updatePayrollStatusAction(
        payroll.id,
        newStatus,
        paymentRef,
        paymentDate
      );
      await refreshData(targetMonth);
    } catch (err) {
      console.error("Failed to update status:", err);
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleMarkItemPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingItemId) return;

    try {
      await markPayrollItemPaidAction(payingItemId, paymentRef, paymentDate);
      await refreshData(targetMonth);
      setPayingItemId(null);
    } catch (err) {
      console.error("Failed to mark item paid:", err);
    }
  };

  // Format month title
  let formattedMonthTitle = targetMonth;
  try {
    const [y, m] = targetMonth.split("-");
    const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
    formattedMonthTitle = d.toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
  } catch {}

  // Calculations for current selected targetMonth
  const [targetYearStr, targetMonthNumStr] = targetMonth.split("-");
  const targetYear = parseInt(targetYearStr, 10) || new Date().getFullYear();
  const targetMonthNum = parseInt(targetMonthNumStr, 10) || new Date().getMonth() + 1;
  const totalCalendarDays = getCalendarDaysForMonth(targetYear, targetMonthNum);

  const currentSchedule = settings?.working_days_schedule || {
    mon: true,
    tue: true,
    wed: true,
    thu: true,
    fri: true,
    sat: true,
    sun: false,
  };

  const calculatedScheduleWorkingDays = calculateWorkingDaysForMonth(
    targetYear,
    targetMonthNum,
    currentSchedule
  );

  const calculationMethod =
    payroll?.calculation_method ||
    settings?.salary_calculation_method ||
    "calendar_days";

  const monthOverride = settings?.monthly_working_days_override?.[targetMonth];
  const hasMonthOverride = monthOverride !== undefined;
  const effectiveWorkingDays = hasMonthOverride
    ? monthOverride
    : calculatedScheduleWorkingDays;

  // Inline working days editor state
  const [inlineWorkingDays, setInlineWorkingDays] = useState<string>(
    String(effectiveWorkingDays)
  );
  const [savingOverride, setSavingOverride] = useState(false);
  const [overrideSuccess, setOverrideSuccess] = useState(false);
  const [overrideError, setOverrideError] = useState<string | null>(null);


  const handleSaveInlineWorkingDays = async () => {
    setOverrideError(null);
    setOverrideSuccess(false);

    const num = Number(inlineWorkingDays.trim());
    if (isNaN(num) || !Number.isInteger(num) || num <= 0) {
      setOverrideError("Working days must be a positive whole number greater than 0.");
      return;
    }

    if (num > totalCalendarDays) {
      setOverrideError(
        `Working days cannot exceed total calendar days (${totalCalendarDays} days) for this month.`
      );
      return;
    }

    setSavingOverride(true);
    try {
      const res = await updateMonthlyWorkingDaysOverrideAction(targetMonth, num);
      if (!res.success) {
        setOverrideError(res.error || "Failed to update working days.");
        return;
      }
      setOverrideSuccess(true);
      await refreshData(targetMonth);
      setTimeout(() => setOverrideSuccess(false), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update working days.";
      setOverrideError(msg);
    } finally {
      setSavingOverride(false);
    }
  };

  const handleResetInlineWorkingDays = async () => {
    setOverrideError(null);
    setOverrideSuccess(false);
    setSavingOverride(true);
    try {
      const res = await updateMonthlyWorkingDaysOverrideAction(targetMonth, null);
      if (!res.success) {
        setOverrideError(res.error || "Failed to reset working days.");
        return;
      }
      setInlineWorkingDays(String(calculatedScheduleWorkingDays));
      setOverrideSuccess(true);
      await refreshData(targetMonth);
      setTimeout(() => setOverrideSuccess(false), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to reset working days.";
      setOverrideError(msg);
    } finally {
      setSavingOverride(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Payroll
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage monthly salaries, attendance-based payouts, and payslips
          </p>
        </div>

        {/* Month Selector & Generate Button */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 bg-card border rounded-xl p-1.5 shadow-xs">
            <span className="text-xs font-semibold text-muted-foreground pl-2">
              Month:
            </span>
            <Input
              type="month"
              value={targetMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="h-8 text-xs w-36 font-semibold"
            />
          </div>

          <Button
            onClick={handleGeneratePayroll}
            disabled={generating}
            className="gap-1.5 text-xs h-9"
          >
            {generating ? (
              <IconLoader2 className="h-4 w-4 animate-spin" />
            ) : (
              <IconRefresh className="h-4 w-4" />
            )}
            {payroll ? "Recalculate Payroll" : "Generate Payroll"}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20 flex items-center gap-2">
          <IconAlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Month Working Days & Salary Calculation Info */}
      <div className="rounded-xl border bg-card p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <div>
              <span className="text-muted-foreground font-medium">Payroll Month: </span>
              <strong className="text-foreground">{formattedMonthTitle}</strong>
            </div>

            <div>
              <span className="text-muted-foreground font-medium">Salary Calculation: </span>
              <Badge
                variant="outline"
                className={`text-[11px] font-semibold capitalize ${
                  calculationMethod === "working_days"
                    ? "bg-primary/10 text-primary border-primary/20"
                    : "bg-muted text-foreground border-border"
                }`}
              >
                {calculationMethod === "calendar_days" ? "Calendar Days" : "Working Days"}
              </Badge>
            </div>

            {calculationMethod === "working_days" ? (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground font-medium">Working Days: </span>
                <span className="font-bold text-foreground text-sm">
                  {effectiveWorkingDays}
                </span>
                <span className="text-muted-foreground">days</span>
                <Badge
                  variant="outline"
                  className={`text-[10px] font-bold uppercase ${
                    hasMonthOverride
                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-300"
                      : "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-300"
                  }`}
                >
                  Source: {hasMonthOverride ? "Monthly Override" : "Weekly Schedule"}
                </Badge>
                {hasMonthOverride && (
                  <span className="text-muted-foreground text-[11px]">
                    (Weekly Schedule: {calculatedScheduleWorkingDays} days)
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground font-medium">Divisor: </span>
                <span className="font-bold text-foreground text-sm">
                  {totalCalendarDays}
                </span>
                <span className="text-muted-foreground text-xs">calendar days</span>
                <span className="text-muted-foreground text-[11px] italic">
                  (Independent of working days)
                </span>
              </div>
            )}
          </div>

          {/* Inline Working Days Editor for Working Days mode */}
          {calculationMethod === "working_days" && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground font-medium">
                  Working Days:
                </span>
                <Input
                  type="number"
                  min={1}
                  max={totalCalendarDays}
                  step={1}
                  value={inlineWorkingDays}
                  onChange={(e) => {
                    setInlineWorkingDays(e.target.value);
                    setOverrideSuccess(false);
                  }}
                  className="h-8 w-20 text-xs font-semibold"
                />
              </div>

              <Button
                size="sm"
                variant="outline"
                disabled={savingOverride}
                onClick={handleSaveInlineWorkingDays}
                className="h-8 text-xs gap-1"
              >
                {savingOverride ? (
                  <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <IconCheck className="h-3.5 w-3.5" />
                )}
                Save
              </Button>

              {hasMonthOverride && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={savingOverride}
                  onClick={handleResetInlineWorkingDays}
                  className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1"
                >
                  <IconRotate className="h-3 w-3" />
                  Use Calculated
                </Button>
              )}
            </div>
          )}
        </div>

        {overrideError && (
          <div className="text-xs text-destructive font-medium border-t pt-2">
            {overrideError}
          </div>
        )}

        {overrideSuccess && (
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium border-t pt-2 flex items-center gap-1.5">
            <IconCheck className="h-3.5 w-3.5" />
            Working days updated for {formattedMonthTitle}. Effective divisor is now {effectiveWorkingDays} days.
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border bg-card p-5 shadow-xs flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <IconCash className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Total Payroll ({formattedMonthTitle})
            </p>
            <p className="text-xl font-bold text-foreground">
              ₹{stats.totalAmount.toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <IconCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Paid</p>
            <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
              ₹{stats.paidAmount.toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <IconClock className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Pending</p>
            <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
              ₹{stats.pendingAmount.toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-xs flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
            <IconChartBar className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Avg Attendance
            </p>
            <p className="text-xl font-bold text-foreground">
              {stats.avgAttendance}%
            </p>
          </div>
        </div>
      </div>

      {/* Payroll Run Status & Progression Bar */}
      {payroll && (
        <div className="rounded-xl border bg-muted/20 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground font-medium">
              Run Status:
            </span>
            <Badge
              variant="outline"
              className={`text-xs font-bold uppercase ${
                payroll.status === "paid"
                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                  : payroll.status === "approved"
                  ? "bg-blue-100 text-blue-800 border-blue-300"
                  : payroll.status === "reviewed"
                  ? "bg-purple-100 text-purple-800 border-purple-300"
                  : "bg-amber-100 text-amber-800 border-amber-300"
              }`}
            >
              {payroll.status}
            </Badge>
            <span className="text-xs text-muted-foreground">
              • Basis:{" "}
              <strong className="capitalize text-foreground">
                {payroll.calculation_method.replace("_", " ")}
              </strong>{" "}
              ({payroll.total_days_in_month} calendar days /{" "}
              {payroll.configured_working_days} working days)
            </span>
          </div>

          {/* Workflow Transitions */}
          <div className="flex items-center gap-2">
            {payroll.status === "generated" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleStatusChange("reviewed")}
                disabled={statusUpdating}
                className="h-8 text-xs"
              >
                Mark as Reviewed
              </Button>
            )}

            {payroll.status === "reviewed" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleStatusChange("approved")}
                disabled={statusUpdating}
                className="h-8 text-xs text-blue-600 border-blue-200 hover:bg-blue-50"
              >
                Approve Payroll
              </Button>
            )}

            {payroll.status === "approved" && (
              <Button
                size="sm"
                onClick={() => handleStatusChange("paid")}
                disabled={statusUpdating}
                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Mark All as Paid
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Payroll Items Table */}
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        {!payroll || items.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground space-y-3">
            <p>
              No payroll generated yet for <strong>{formattedMonthTitle}</strong>.
            </p>
            <Button
              onClick={handleGeneratePayroll}
              disabled={generating}
              size="sm"
              className="text-xs"
            >
              {generating ? "Calculating..." : "Generate Payroll for " + formattedMonthTitle}
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/60 border-b text-muted-foreground font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-3.5">Employee</th>
                  <th className="p-3.5">Designation</th>
                  <th className="p-3.5">Attendance</th>
                  <th className="p-3.5">%</th>
                  <th className="p-3.5">Monthly Salary</th>
                  <th className="p-3.5">Net Payable</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((it) => (
                  <tr key={it.id} className="hover:bg-muted/30 transition-colors">
                    <td className="p-3.5 font-semibold text-foreground">
                      <div>{it.employee_name}</div>
                      <div className="text-[11px] font-normal text-muted-foreground">
                        {it.employee_number}
                      </div>
                    </td>

                    <td className="p-3.5 text-muted-foreground">
                      {it.designation}
                    </td>

                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-emerald-700 font-medium">
                          {it.present_days}P
                        </span>
                        <span>•</span>
                        <span className="text-amber-700 font-medium">
                          {it.half_days}HD
                        </span>
                        <span>•</span>
                        <span className="text-blue-700 font-medium">
                          {it.paid_leave_days}L
                        </span>
                        <span>•</span>
                        <span className="text-red-700 font-medium">
                          {Number(it.unpaid_leave_days) + Number(it.absent_days)}A
                        </span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {it.payable_units} / {it.divisor_days} payable days
                      </div>
                    </td>

                    <td className="p-3.5 font-medium">
                      {it.attendance_percentage}%
                    </td>

                    <td className="p-3.5 text-muted-foreground">
                      ₹{Number(it.base_monthly_salary).toLocaleString("en-IN")}
                    </td>

                    <td className="p-3.5 font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{Number(it.net_salary).toLocaleString("en-IN")}
                    </td>

                    <td className="p-3.5">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-semibold uppercase ${
                          it.status === "paid"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800"
                            : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800"
                        }`}
                      >
                        {it.status}
                      </Badge>
                    </td>

                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                          onClick={() => setSelectedPayslipId(it.id)}
                        >
                          <IconFileText className="h-3.5 w-3.5" />
                          Payslip
                        </Button>

                        {it.status !== "paid" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs gap-1 text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                            onClick={() => setPayingItemId(it.id)}
                          >
                            <IconCashBanknote className="h-3.5 w-3.5" />
                            Pay
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payslip View & Download Dialog */}
      <PayslipDialog
        open={Boolean(selectedPayslipId)}
        onOpenChange={(o) => !o && setSelectedPayslipId(null)}
        payrollItemId={selectedPayslipId}
      />

      {/* Single Employee Payment Dialog */}
      {payingItemId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-xl border bg-card p-5 shadow-xl">
            <h3 className="text-sm font-bold text-foreground mb-3">
              Record Salary Payout
            </h3>
            <form onSubmit={handleMarkItemPaid} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-foreground">
                  Payment Reference
                </label>
                <Input
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="e.g. NEFT1234567, UPI, Cheque"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-foreground">
                  Payment Date
                </label>
                <Input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPayingItemId(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Confirm Paid
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
