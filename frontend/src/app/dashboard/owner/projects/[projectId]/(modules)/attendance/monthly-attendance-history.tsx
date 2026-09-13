"use client";

import { useEffect, useState } from "react";
import { getMonthlyWorkerAttendance, type WorkerMonthlySummary } from "./actions";
import { getMonthlyCrewAttendance, type CrewMonthlySummary } from "./crew-actions";

type Props = {
  projectId: string;
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function MonthlyAttendanceHistory({ projectId }: Props) {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1); // 1-12
  const [activeSubTab, setActiveSubTab] = useState<"workers" | "crews">("workers");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [workerSummaries, setWorkerSummaries] = useState<WorkerMonthlySummary[]>([]);
  const [crewSummaries, setCrewSummaries] = useState<CrewMonthlySummary[]>([]);
  const [daysInMonth, setDaysInMonth] = useState<number>(() =>
    new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  );

  useEffect(() => {
    let isCancelled = false;

    async function loadMonthlyData() {
      setLoading(true);
      setError("");

      try {
        const [wRes, cRes] = await Promise.all([
          getMonthlyWorkerAttendance(projectId, selectedYear, selectedMonth),
          getMonthlyCrewAttendance(projectId, selectedYear, selectedMonth),
        ]);

        if (isCancelled) return;

        if (wRes?.success) {
          setWorkerSummaries(wRes.summaries);
          setDaysInMonth(wRes.daysInMonth);
        } else {
          setError("Failed to load worker monthly attendance.");
        }

        if (cRes?.success && cRes.summaries) {
          setCrewSummaries(cRes.summaries);
        } else if (cRes?.error) {
          setError(cRes.error);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : "Failed to load monthly attendance history.");
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    loadMonthlyData();

    return () => {
      isCancelled = true;
    };
  }, [projectId, selectedYear, selectedMonth]);

  function handlePrevMonth() {
    if (selectedMonth === 1) {
      setSelectedYear((y) => y - 1);
      setSelectedMonth(12);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (selectedMonth === 12) {
      setSelectedYear((y) => y + 1);
      setSelectedMonth(1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  }

  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Aggregated Worker Metrics
  const totalWorkerDays = workerSummaries.reduce((acc, w) => acc + w.totalBilledDays, 0);
  const totalWorkerWages = workerSummaries.reduce((acc, w) => acc + w.wageEarned, 0);

  // Aggregated Crew Metrics
  const totalCrewManDays = crewSummaries.reduce((acc, c) => acc + c.totalManDays, 0);

  return (
    <div className="space-y-6">
      {/* =========================================================
          MONTH NAVIGATION & SUB-TABS
      ========================================================= */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Month Selector */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
          >
            ← Prev
          </button>

          <div className="text-base font-bold">
            {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
          </div>

          <button
            type="button"
            onClick={handleNextMonth}
            className="inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
          >
            Next →
          </button>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex rounded-lg border bg-muted/30 p-1">
          <button
            type="button"
            onClick={() => setActiveSubTab("workers")}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-all ${
              activeSubTab === "workers"
                ? "bg-background text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Direct Workers ({workerSummaries.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("crews")}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-all ${
              activeSubTab === "crews"
                ? "bg-background text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Contractor Crews ({crewSummaries.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">
          Loading monthly attendance history...
        </div>
      ) : activeSubTab === "workers" ? (
        /* =========================================================
            WORKERS MONTHLY VIEW
        ========================================================= */
        <div className="space-y-6">
          {/* Summary Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Assigned Workers</p>
              <p className="text-xl font-bold">{workerSummaries.length}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Total Billed Days</p>
              <p className="text-xl font-bold">{totalWorkerDays.toFixed(1)}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Total Wages Earned</p>
              <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                ₹{totalWorkerWages.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Legend</p>
              <div className="mt-1 flex items-center gap-2 text-xs">
                <span className="font-semibold text-emerald-600">P = Present</span>
                <span className="font-semibold text-amber-600">½ = Half</span>
                <span className="font-semibold text-rose-600">A = Absent</span>
              </div>
            </div>
          </div>

          {/* Workers Table with Monthly Totals */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="border-b px-5 py-3">
              <h3 className="text-sm font-semibold">Worker Monthly Breakdown</h3>
            </div>

            {workerSummaries.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No active workers assigned to this project for {MONTH_NAMES[selectedMonth - 1]} {selectedYear}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Worker Code</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Trade</th>
                      <th className="px-4 py-3 text-right">Wage/Day</th>
                      <th className="px-4 py-3 text-center">Present (P)</th>
                      <th className="px-4 py-3 text-center">Half Day (½)</th>
                      <th className="px-4 py-3 text-center">Absent (A)</th>
                      <th className="px-4 py-3 text-center font-bold">Total Billed Days</th>
                      <th className="px-4 py-3 text-right font-bold text-emerald-600">Wage Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {workerSummaries.map((w) => (
                      <tr key={w.workerId} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                          {w.workerCode}
                        </td>
                        <td className="px-4 py-3 font-medium">{w.fullName}</td>
                        <td className="px-4 py-3 text-muted-foreground">{w.trade}</td>
                        <td className="px-4 py-3 text-right">₹{w.wagePerDay.toFixed(2)}</td>
                        <td className="px-4 py-3 text-center font-semibold text-emerald-600">
                          {w.presentDays}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-amber-600">
                          {w.halfDays}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-rose-600">
                          {w.absentDays}
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-foreground">
                          {w.totalBilledDays.toFixed(1)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-600">
                          ₹{w.wageEarned.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Compact 31-Day Attendance Matrix */}
          {workerSummaries.length > 0 && (
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="border-b px-5 py-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Day-by-Day Attendance Matrix</h3>
                  <p className="text-xs text-muted-foreground">
                    P (Present), ½ (Half Day), A (Absent), — (Unrecorded)
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto p-2">
                <table className="w-full text-center text-xs">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="sticky left-0 bg-card px-3 py-2 text-left font-semibold">Worker</th>
                      {daysArray.map((day) => (
                        <th key={day} className="min-w-[28px] px-1 py-2 font-medium">
                          {day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {workerSummaries.map((w) => (
                      <tr key={w.workerId} className="hover:bg-muted/30">
                        <td className="sticky left-0 bg-card px-3 py-2 text-left font-medium whitespace-nowrap">
                          <span className="font-mono text-[11px] text-muted-foreground mr-1">{w.workerCode}</span>
                          {w.fullName}
                        </td>
                        {daysArray.map((day) => {
                          const status = w.dailyStatus[day];
                          let label = "—";
                          let colorClass = "text-muted-foreground/40";

                          if (status === "present") {
                            label = "P";
                            colorClass = "bg-emerald-100 text-emerald-800 font-bold dark:bg-emerald-950 dark:text-emerald-300 rounded";
                          } else if (status === "half_day") {
                            label = "½";
                            colorClass = "bg-amber-100 text-amber-800 font-bold dark:bg-amber-950 dark:text-amber-300 rounded";
                          } else if (status === "absent") {
                            label = "A";
                            colorClass = "bg-rose-100 text-rose-800 font-bold dark:bg-rose-950 dark:text-rose-300 rounded";
                          }

                          return (
                            <td key={day} className="p-1">
                              <span className={`inline-block w-6 py-0.5 text-center ${colorClass}`}>
                                {label}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* =========================================================
            CONTRACTOR CREWS MONTHLY VIEW
        ========================================================= */
        <div className="space-y-6">
          {/* Crew Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Contractor Crews</p>
              <p className="text-xl font-bold">{crewSummaries.length}</p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Total Crew Man-Days</p>
              <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                {totalCrewManDays}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Average Daily Deployment</p>
              <p className="text-xl font-bold">
                {crewSummaries.length > 0
                  ? (totalCrewManDays / Math.max(1, daysInMonth)).toFixed(1) + " workers/day"
                  : "0"}
              </p>
            </div>
          </div>

          {/* Crews Table with Monthly Totals */}
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="border-b px-5 py-3">
              <h3 className="text-sm font-semibold">Contractor Crew Monthly Breakdown</h3>
            </div>

            {crewSummaries.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No contractor crews found for this project in {MONTH_NAMES[selectedMonth - 1]} {selectedYear}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Crew / Company</th>
                      <th className="px-4 py-3">Default Work Scope</th>
                      <th className="px-4 py-3 text-center">Contracted Headcount</th>
                      <th className="px-4 py-3 text-center">Days Deployed</th>
                      <th className="px-4 py-3 text-center font-bold text-blue-600">Total Man-Days</th>
                      <th className="px-4 py-3 text-center font-bold">Avg Daily Headcount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {crewSummaries.map((c) => (
                      <tr key={c.crewId} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-medium">{c.companyName}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {c.workScope || "General Work"}
                        </td>
                        <td className="px-4 py-3 text-center">{c.contractedHeadcount}</td>
                        <td className="px-4 py-3 text-center font-semibold">{c.daysDeployed}</td>
                        <td className="px-4 py-3 text-center font-bold text-blue-600">
                          {c.totalManDays}
                        </td>
                        <td className="px-4 py-3 text-center font-bold">
                          {c.avgDailyHeadcount.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Day-by-Day Headcount Matrix */}
          {crewSummaries.length > 0 && (
            <div className="rounded-xl border bg-card overflow-hidden">
              <div className="border-b px-5 py-3">
                <h3 className="text-sm font-semibold">Day-by-Day Headcount Matrix</h3>
                <p className="text-xs text-muted-foreground">
                  Shows present worker headcount for each day of the month.
                </p>
              </div>

              <div className="overflow-x-auto p-2">
                <table className="w-full text-center text-xs">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="sticky left-0 bg-card px-3 py-2 text-left font-semibold">Crew Company</th>
                      {daysArray.map((day) => (
                        <th key={day} className="min-w-[28px] px-1 py-2 font-medium">
                          {day}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {crewSummaries.map((c) => (
                      <tr key={c.crewId} className="hover:bg-muted/30">
                        <td className="sticky left-0 bg-card px-3 py-2 text-left font-medium whitespace-nowrap">
                          {c.companyName}
                        </td>
                        {daysArray.map((day) => {
                          const count = c.dailyHeadcount[day];
                          return (
                            <td key={day} className="p-1">
                              {count && count > 0 ? (
                                <span className="inline-block w-6 rounded bg-blue-100 py-0.5 font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                  {count}
                                </span>
                              ) : (
                                <span className="text-muted-foreground/30">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
