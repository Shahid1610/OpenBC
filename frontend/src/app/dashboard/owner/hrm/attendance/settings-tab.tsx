"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  IconCalendarWeek,
  IconCalculator,
  IconCalendarMonth,
  IconRotate,
  IconCheck,
  IconLoader2,
} from "@tabler/icons-react";
import {
  updateHrmSettingsAction,
  updateMonthlyWorkingDaysOverrideAction,
} from "../actions";
import {
  calculateWorkingDaysForMonth,
  getCalendarDaysForMonth,
  formatPayrollMonthTitle,
} from "../utils";
import type {
  HrmSettings,
  WorkingDaysSchedule,
  HrmSalaryCalculationMethod,
} from "../types";

interface SettingsTabProps {
  settings: HrmSettings;
  onRefresh: () => void;
}

export function SettingsTab({ settings, onRefresh }: SettingsTabProps) {
  const [schedule, setSchedule] = useState<WorkingDaysSchedule>(
    settings.working_days_schedule || {
      mon: true,
      tue: true,
      wed: true,
      thu: true,
      fri: true,
      sat: true,
      sun: false,
    }
  );

  const [method, setMethod] = useState<HrmSalaryCalculationMethod>(
    settings.salary_calculation_method || "calendar_days"
  );

  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Month-specific working days state
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  const existingOverride = settings.monthly_working_days_override?.[selectedMonth];
  const [customDaysInput, setCustomDaysInput] = useState<string>(
    existingOverride !== undefined ? String(existingOverride) : ""
  );
  const [savingMonth, setSavingMonth] = useState(false);
  const [monthSavedSuccess, setMonthSavedSuccess] = useState(false);
  const [monthError, setMonthError] = useState<string | null>(null);

  const handleMonthSelect = (newMonth: string) => {
    setSelectedMonth(newMonth);
    const ov = settings.monthly_working_days_override?.[newMonth];
    setCustomDaysInput(ov !== undefined ? String(ov) : "");
    setMonthError(null);
    setMonthSavedSuccess(false);
  };

  // Calculations for the selected month
  const [yStr, mStr] = selectedMonth.split("-");
  const parsedYear = parseInt(yStr, 10) || new Date().getFullYear();
  const parsedMonth = parseInt(mStr, 10) || new Date().getMonth() + 1;
  const totalCalendarDays = getCalendarDaysForMonth(parsedYear, parsedMonth);
  const calculatedWorkingDays = calculateWorkingDaysForMonth(
    parsedYear,
    parsedMonth,
    schedule
  );

  const toggleDay = (day: keyof WorkingDaysSchedule) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: !prev[day],
    }));
    setSavedSuccess(false);
  };

  const handleSaveMonthOverride = async () => {
    setMonthError(null);
    setMonthSavedSuccess(false);

    if (!customDaysInput.trim()) {
      setMonthError("Please enter a custom working-day count or click Reset to Calculated.");
      return;
    }

    const num = Number(customDaysInput.trim());
    if (isNaN(num) || !Number.isInteger(num) || num <= 0) {
      setMonthError("Custom working days must be a positive whole number greater than 0.");
      return;
    }

    if (num > totalCalendarDays) {
      setMonthError(
        `Custom working days cannot exceed total calendar days (${totalCalendarDays} days) for ${formatPayrollMonthTitle(
          selectedMonth
        )}.`
      );
      return;
    }

    setSavingMonth(true);
    try {
      const res = await updateMonthlyWorkingDaysOverrideAction(selectedMonth, num);
      if (!res.success) {
        setMonthError(res.error || "Failed to save month working days.");
        return;
      }
      setMonthSavedSuccess(true);
      onRefresh();
      setTimeout(() => setMonthSavedSuccess(false), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setMonthError(msg);
    } finally {
      setSavingMonth(false);
    }
  };

  const handleResetMonthOverride = async () => {
    setMonthError(null);
    setMonthSavedSuccess(false);
    setSavingMonth(true);
    try {
      const res = await updateMonthlyWorkingDaysOverrideAction(selectedMonth, null);
      if (!res.success) {
        setMonthError(res.error || "Failed to reset month working days.");
        return;
      }
      setCustomDaysInput("");
      setMonthSavedSuccess(true);
      onRefresh();
      setTimeout(() => setMonthSavedSuccess(false), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setMonthError(msg);
    } finally {
      setSavingMonth(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedSuccess(false);

    try {
      const res = await updateHrmSettingsAction({
        working_days_schedule: schedule,
        salary_calculation_method: method,
        monthly_working_days_override: settings.monthly_working_days_override,
      });

      if (!res.success) {
        setError(res.error || "Failed to update settings.");
        return;
      }

      setSavedSuccess(true);
      onRefresh();
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const days: { key: keyof WorkingDaysSchedule; label: string }[] = [
    { key: "mon", label: "Monday" },
    { key: "tue", label: "Tuesday" },
    { key: "wed", label: "Wednesday" },
    { key: "thu", label: "Thursday" },
    { key: "fri", label: "Friday" },
    { key: "sat", label: "Saturday" },
    { key: "sun", label: "Sunday" },
  ];

  return (
    <form onSubmit={handleSave} className="max-w-2xl space-y-6">
      {error && (
        <div className="rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20">
          {error}
        </div>
      )}

      {/* SECTION 1: WORKING DAYS */}
      <div className="rounded-xl border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <IconCalendarWeek className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Working Days Schedule</h3>
            <p className="text-xs text-muted-foreground">
              Select which days of the week are considered working days for attendance & payroll.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {days.map((d) => {
            const isChecked = schedule[d.key];
            return (
              <label
                key={d.key}
                className={`flex items-center justify-between p-3 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                  isChecked
                    ? "border-primary/50 bg-primary/5 text-foreground"
                    : "border-border bg-muted/20 text-muted-foreground hover:bg-muted/40"
                }`}
              >
                <span>{d.label}</span>
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleDay(d.key)}
                  className="rounded border-input text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                />
              </label>
            );
          })}
        </div>

        <p className="text-[11px] text-muted-foreground italic">
          Tip: Construction sites requiring Sunday work can check &quot;Sunday&quot; above to include it as a standard working day.
        </p>
      </div>

      {/* SECTION 2: SALARY CALCULATION METHOD */}
      <div className="rounded-xl border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <IconCalculator className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Salary Calculation Method</h3>
            <p className="text-xs text-muted-foreground">
              Choose the organization&apos;s formula for daily rate and payable salary.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {/* Option 1: Calendar Days */}
          <label
            className={`block p-4 rounded-lg border cursor-pointer transition-all ${
              method === "calendar_days"
                ? "border-primary bg-primary/5 shadow-xs"
                : "border-border bg-card hover:bg-muted/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="salary_method"
                value="calendar_days"
                checked={method === "calendar_days"}
                onChange={() => {
                  setMethod("calendar_days");
                  setSavedSuccess(false);
                }}
                className="mt-1 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
              />
              <div>
                <span className="text-sm font-semibold text-foreground block">
                  Calendar Days
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Monthly salary is divided by the exact number of calendar days in that month (e.g. 31 days in October, 28/29 days in February).
                </p>
                <div className="mt-2 rounded-md bg-muted/50 px-2.5 py-1 text-[11px] font-mono text-muted-foreground inline-block">
                  Daily Rate = Monthly Salary ÷ Calendar Days (31, 30, 28)
                </div>
              </div>
            </div>
          </label>

          {/* Option 2: Working Days */}
          <label
            className={`block p-4 rounded-lg border cursor-pointer transition-all ${
              method === "working_days"
                ? "border-primary bg-primary/5 shadow-xs"
                : "border-border bg-card hover:bg-muted/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="salary_method"
                value="working_days"
                checked={method === "working_days"}
                onChange={() => {
                  setMethod("working_days");
                  setSavedSuccess(false);
                }}
                className="mt-1 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
              />
              <div>
                <span className="text-sm font-semibold text-foreground block">
                  Working Days
                </span>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Monthly salary is divided by the configured working days for that month (e.g. 26 working days if Sundays are off).
                </p>
                <div className="mt-2 rounded-md bg-muted/50 px-2.5 py-1 text-[11px] font-mono text-muted-foreground inline-block">
                  Daily Rate = Monthly Salary ÷ Configured Working Days (e.g. 26)
                </div>
              </div>
            </div>
          </label>
        </div>
      </div>

      {/* SECTION 3: MONTH-SPECIFIC WORKING DAYS */}
      <div className="rounded-xl border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400">
            <IconCalendarMonth className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Month-Specific Working Days</h3>
            <p className="text-xs text-muted-foreground">
              Override the calculated working-day count for an individual month when holidays, site shutdowns, or extra shifts occur.
            </p>
          </div>
        </div>

        {monthError && (
          <div className="rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive border border-destructive/20">
            {monthError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          {/* Month Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Month
            </label>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) {
                  handleMonthSelect(e.target.value);
                }
              }}
              className="h-9 text-xs font-medium"
            />
          </div>

          {/* Calculated Working Days based on weekly schedule */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              Calculated working days
            </label>
            <div className="h-9 flex items-center px-3 rounded-md border bg-muted/30 text-xs font-medium text-foreground">
              <span>{calculatedWorkingDays} days</span>
              <span className="ml-2 text-[11px] text-muted-foreground">
                ({totalCalendarDays} calendar days)
              </span>
            </div>
          </div>

          {/* Custom Working Days Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground flex items-center justify-between">
              <span>Custom working days</span>
              {existingOverride !== undefined && (
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold uppercase">
                  Override Active
                </span>
              )}
            </label>
            <Input
              type="number"
              min={1}
              max={totalCalendarDays}
              step={1}
              placeholder={String(calculatedWorkingDays)}
              value={customDaysInput}
              onChange={(e) => {
                setCustomDaysInput(e.target.value);
                setMonthSavedSuccess(false);
              }}
              className="h-9 text-xs font-medium"
            />
          </div>
        </div>

        {/* Small Notice & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="space-y-0.5">
            <p className="text-[11px] text-muted-foreground">
              Custom working days apply only to the selected month ({formatPayrollMonthTitle(selectedMonth)}).
            </p>
            {existingOverride !== undefined ? (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                Active override for {formatPayrollMonthTitle(selectedMonth)}: {existingOverride} working days
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                No override active for this month. Using weekly schedule ({calculatedWorkingDays} days).
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {existingOverride !== undefined && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={savingMonth}
                onClick={handleResetMonthOverride}
                className="h-8 text-xs gap-1.5"
              >
                <IconRotate className="h-3.5 w-3.5" />
                Reset to Calculated
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              disabled={savingMonth}
              onClick={handleSaveMonthOverride}
              className="h-8 text-xs gap-1.5"
            >
              {savingMonth ? (
                <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <IconCheck className="h-3.5 w-3.5" />
              )}
              Save Month Setting
            </Button>
          </div>
        </div>

        {monthSavedSuccess && (
          <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2">
            <IconCheck className="h-4 w-4 shrink-0" />
            Month-specific setting saved successfully!
          </div>
        )}
      </div>

      {/* Save Button */}
      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={saving} className="px-6 gap-2">
          {saving && <IconLoader2 className="h-4 w-4 animate-spin" />}
          {saving ? "Saving Settings..." : "Save Settings"}
        </Button>

        {savedSuccess && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
            <IconCheck className="h-4 w-4" />
            Settings saved successfully!
          </span>
        )}
      </div>
    </form>
  );
}
