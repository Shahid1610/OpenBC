"use client";

import { useEffect, useMemo, useState } from "react";
import { getDailyAttendance, saveDailyAttendance } from "./actions";
import { getCrewAttendance, saveCrewAttendance } from "./crew-actions";
import { isAssignmentEffectiveOnDate } from "@/app/dashboard/owner/(common)/attendance/common-attendance-dashboard";

type Worker = {
  id: string;
  worker_code: string;
  full_name: string;
  trade: string;
  wage_per_day?: number;
};

type Crew = {
  id: string;
  company_name: string;
  contracted_headcount: number;
  default_work_scope: string | null;
  status: "active" | "completed" | "terminated";
};

type WorkerAssignment = {
  id: string;
  worker_id: string;
  project_id: string;
  is_active: boolean;
  assigned_at: string;
  unassigned_at: string | null;
};

type CrewAssignment = {
  crew_id: string;
  project_id: string;
  assigned_headcount: number;
  is_active: boolean;
  assigned_at: string;
  unassigned_at: string | null;
};

type Props = {
  projectId: string;
  workers: Worker[];
  allWorkers?: Worker[];
  assignments?: WorkerAssignment[];
  crews?: Crew[];
  crewAssignments?: CrewAssignment[];
  initialAttendanceDate?: string;
  standardHoursPerDay?: number;
  onNavigateToWorkers?: () => void;
  onNavigateToCrews?: () => void;
};

function formatDateDb(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(dateString: string): string {
  try {
    const date = new Date(`${dateString}T00:00:00`);
    return date.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateString;
  }
}

export default function DailyAttendanceForm({
  projectId,
  workers,
  allWorkers = [],
  assignments = [],
  crews = [],
  crewAssignments = [],
  initialAttendanceDate,
  standardHoursPerDay = 8,
  onNavigateToWorkers,
  onNavigateToCrews,
}: Props) {
  const today = useMemo(() => {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
    } catch {
      return formatDateDb(new Date());
    }
  }, []);

  const [attendanceDate, setAttendanceDate] = useState(() => {
    const initial = initialAttendanceDate || today;
    return initial > today ? today : initial;
  });

  const isFuture = attendanceDate > today;

  // Date-eligible active workers for this project on attendanceDate
  const dateEligibleWorkers = useMemo(() => {
    if (assignments) {
      const pool = allWorkers && allWorkers.length > 0 ? allWorkers : workers;
      return pool.filter((w) => {
        return assignments.some(
          (a) =>
            a.worker_id === w.id &&
            a.project_id === projectId &&
            isAssignmentEffectiveOnDate(a.assigned_at, a.unassigned_at, attendanceDate),
        );
      });
    }
    return workers;
  }, [workers, allWorkers, assignments, projectId, attendanceDate]);

  // Date-eligible active crews for this project on attendanceDate
  const dateEligibleCrews = useMemo(() => {
    if (crewAssignments) {
      return crews.filter((c) => {
        if (c.status !== "active") return false;
        return crewAssignments.some(
          (ca) =>
            ca.crew_id === c.id &&
            ca.project_id === projectId &&
            isAssignmentEffectiveOnDate(ca.assigned_at, ca.unassigned_at, attendanceDate),
        );
      });
    }
    return crews;
  }, [crews, crewAssignments, projectId, attendanceDate]);

  // Worker Attendance State: map of workerId -> "present" | "half_day" | "absent" | ""
  const [workerStatuses, setWorkerStatuses] = useState<
    Record<string, "present" | "half_day" | "absent" | "">
  >({});

  // Crew Attendance State: map of crewId -> { presentCount: string, workNote: string }
  const [crewInputs, setCrewInputs] = useState<
    Record<string, { presentCount: string; workNote: string }>
  >({});

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  // Load attendance data for the selected date
  useEffect(() => {
    let active = true;

    async function loadData() {
      setLoading(true);
      setStatusMessage(null);

      try {
        const [workerRes, crewRes] = await Promise.all([
          getDailyAttendance(projectId, attendanceDate),
          getCrewAttendance(projectId, attendanceDate),
        ]);

        if (!active) return;

        // Populate worker statuses
        const newWorkerMap: Record<string, "present" | "half_day" | "absent" | ""> = {};
        for (const w of dateEligibleWorkers) {
          newWorkerMap[w.id] = "";
        }
        if (workerRes?.attendance) {
          for (const att of workerRes.attendance) {
            if (att.worker_id && (att.status === "present" || att.status === "half_day" || att.status === "absent")) {
              newWorkerMap[att.worker_id] = att.status;
            }
          }
        }
        setWorkerStatuses(newWorkerMap);

        // Populate crew inputs
        const newCrewMap: Record<string, { presentCount: string; workNote: string }> = {};
        for (const c of dateEligibleCrews) {
          newCrewMap[c.id] = {
            presentCount: "",
            workNote: c.default_work_scope || "",
          };
        }
        if (crewRes?.attendance) {
          for (const att of crewRes.attendance) {
            if (att.crew_id) {
              newCrewMap[att.crew_id] = {
                presentCount: att.present_count !== null && att.present_count !== undefined ? String(att.present_count) : "",
                workNote: att.work_note ?? (dateEligibleCrews.find((c) => c.id === att.crew_id)?.default_work_scope || ""),
              };
            }
          }
        }
        setCrewInputs(newCrewMap);
      } catch (err: unknown) {
        if (!active) return;
        setStatusMessage({
          text: err instanceof Error ? err.message : "Failed to load attendance for this date.",
          type: "error",
        });
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, [projectId, attendanceDate, dateEligibleWorkers, dateEligibleCrews]);

  // Date navigation helpers
  function handlePrevDay() {
    const d = new Date(`${attendanceDate}T00:00:00`);
    d.setDate(d.getDate() - 1);
    setAttendanceDate(formatDateDb(d));
  }

  function handleNextDay() {
    const d = new Date(`${attendanceDate}T00:00:00`);
    d.setDate(d.getDate() + 1);
    const nextDate = formatDateDb(d);
    if (nextDate <= today) {
      setAttendanceDate(nextDate);
    }
  }

  function handleToday() {
    setAttendanceDate(today);
  }

  // 1-Click Status buttons for workers
  function setWorkerStatus(workerId: string, status: "present" | "half_day" | "absent") {
    setWorkerStatuses((prev) => ({
      ...prev,
      [workerId]: prev[workerId] === status ? "" : status,
    }));
  }

  // Mark all workers as Present
  function handleMarkAllPresent() {
    const updated: Record<string, "present" | "half_day" | "absent" | ""> = {};
    for (const w of dateEligibleWorkers) {
      updated[w.id] = "present";
    }
    setWorkerStatuses(updated);
  }

  // Handle crew headcount and note changes
  function updateCrew(crewId: string, field: "presentCount" | "workNote", val: string) {
    setCrewInputs((prev) => ({
      ...prev,
      [crewId]: {
        ...(prev[crewId] || { presentCount: "", workNote: "" }),
        [field]: val,
      },
    }));
  }

  // Save all attendance (both workers and crews)
  async function handleSaveAll() {
    if (isFuture) {
      setStatusMessage({
        text: "Attendance cannot be recorded for future dates.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    setStatusMessage(null);

    try {
      // 1. Prepare Worker rows (only those marked)
      const workerRows = dateEligibleWorkers
        .filter((w) => Boolean(workerStatuses[w.id]))
        .map((w) => {
          const st = workerStatuses[w.id] as "present" | "half_day" | "absent";
          const hours =
            st === "present"
              ? standardHoursPerDay
              : st === "half_day"
              ? standardHoursPerDay / 2
              : 0;

          return {
            workerId: w.id,
            projectId,
            status: st,
            hoursWorked: hours,
            overtimeHours: 0, // Zero overtime to preserve Cost Control labor trigger
          };
        });

      // 2. Prepare Crew rows (all active crews with input)
      const activeCrews = dateEligibleCrews.filter((c) => c.status === "active");
      const crewRows = activeCrews.map((c) => {
        const inp = crewInputs[c.id];
        const count = inp?.presentCount ? Math.max(0, parseInt(inp.presentCount, 10)) : 0;
        return {
          crewId: c.id,
          presentCount: isNaN(count) ? 0 : count,
          overtimeHours: 0, // Zero overtime
          workNote: inp?.workNote?.trim() || null,
        };
      });

      // Execute saves concurrently
      const promises: Promise<unknown>[] = [];

      if (workerRows.length > 0) {
        promises.push(
          saveDailyAttendance({
            projectId,
            attendanceDate,
            rows: workerRows,
          })
        );
      }

      if (crewRows.length > 0) {
        promises.push(
          saveCrewAttendance(projectId, attendanceDate, crewRows)
        );
      }

      if (promises.length === 0) {
        setStatusMessage({
          text: "No attendance data to save. Mark worker statuses or enter crew headcounts.",
          type: "error",
        });
        setSaving(false);
        return;
      }

      await Promise.all(promises);

      setStatusMessage({
        text: `Daily attendance saved successfully for ${workerRows.length} worker(s) and ${crewRows.length} crew(s).`,
        type: "success",
      });
    } catch (err: unknown) {
      setStatusMessage({
        text: err instanceof Error ? err.message : "Failed to save attendance.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  // Worker counts
  const presentCount = Object.values(workerStatuses).filter((s) => s === "present").length;
  const halfDayCount = Object.values(workerStatuses).filter((s) => s === "half_day").length;
  const absentCount = Object.values(workerStatuses).filter((s) => s === "absent").length;

  // Crew counts
  const totalCrewHeadcount = Object.values(crewInputs).reduce((sum, c) => {
    const val = parseInt(c.presentCount, 10);
    return sum + (isNaN(val) ? 0 : Math.max(0, val));
  }, 0);

  return (
    <div className="space-y-6">
      {/* =========================================================
          DATE SELECTION & QUICK ACTIONS BAR
      ========================================================= */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Date Navigation */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevDay}
            className="inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
            title="Previous Day"
          >
            ← Prev
          </button>

          <div className="relative">
            <input
              type="date"
              value={attendanceDate}
              max={today}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="rounded-md border bg-background px-3 py-1.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <button
            type="button"
            onClick={handleNextDay}
            disabled={attendanceDate >= today}
            className="inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-40"
            title="Next Day"
          >
            Next →
          </button>

          {attendanceDate !== today && (
            <button
              type="button"
              onClick={handleToday}
              className="rounded-md bg-secondary px-3 py-1.5 text-xs font-semibold hover:bg-secondary/80"
            >
              Today
            </button>
          )}

          <span className="ml-2 hidden text-sm font-medium text-muted-foreground md:inline">
            {formatDisplayDate(attendanceDate)}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          {dateEligibleWorkers.length > 0 && (
            <button
              type="button"
              onClick={handleMarkAllPresent}
              disabled={loading || saving}
              className="rounded-md border border-emerald-600/30 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:bg-emerald-950/30 dark:text-emerald-400"
            >
              ✓ Mark All Present
            </button>
          )}

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={loading || saving || isFuture}
            className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Attendance"}
          </button>
        </div>
      </div>

      {/* Status feedback message */}
      {statusMessage && (
        <div
          className={`rounded-lg border p-4 text-sm font-medium ${
            statusMessage.type === "success"
              ? "border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* =========================================================
          SUMMARY METRICS
      ========================================================= */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs text-muted-foreground">Workers Assigned</p>
          <p className="text-xl font-bold">{dateEligibleWorkers.length}</p>
        </div>
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-50/50 p-3 dark:bg-emerald-950/20">
          <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">Present</p>
          <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{presentCount}</p>
        </div>
        <div className="rounded-lg border border-amber-500/20 bg-amber-50/50 p-3 dark:bg-amber-950/20">
          <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">Half Day</p>
          <p className="text-xl font-bold text-amber-700 dark:text-amber-400">{halfDayCount}</p>
        </div>
        <div className="rounded-lg border border-rose-500/20 bg-rose-50/50 p-3 dark:bg-rose-950/20">
          <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">Absent</p>
          <p className="text-xl font-bold text-rose-700 dark:text-rose-400">{absentCount}</p>
        </div>
        <div className="col-span-2 rounded-lg border border-blue-500/20 bg-blue-50/50 p-3 sm:col-span-1 dark:bg-blue-950/20">
          <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">Crew Headcount</p>
          <p className="text-xl font-bold text-blue-700 dark:text-blue-400">{totalCrewHeadcount}</p>
        </div>
      </div>

      {/* =========================================================
          SECTION 1: DIRECT WORKERS ATTENDANCE
      ========================================================= */}
      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h3 className="text-base font-semibold">1. Direct Workers</h3>
            <p className="text-xs text-muted-foreground">
              One-click attendance for workers assigned to this project.
            </p>
          </div>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
            {dateEligibleWorkers.length} Workers
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Loading worker attendance...
          </div>
        ) : dateEligibleWorkers.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No workers were assigned to this project on this date.
            </p>
            {onNavigateToWorkers && (
              <button
                type="button"
                onClick={onNavigateToWorkers}
                className="mt-3 text-sm font-semibold text-primary hover:underline"
              >
                Go to Workers to assign them →
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y">
            {dateEligibleWorkers.map((w) => {
              const currentStatus = workerStatuses[w.id] || "";
              return (
                <div
                  key={w.id}
                  className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
                >
                  {/* Worker Info */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {w.worker_code}
                      </span>
                      <span className="font-medium">{w.full_name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {w.trade}
                      {typeof w.wage_per_day === "number" && ` • ₹${w.wage_per_day}/day`}
                    </p>
                  </div>

                  {/* 1-Click Status Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWorkerStatus(w.id, "present")}
                      className={`min-w-[80px] rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                        currentStatus === "present"
                          ? "bg-emerald-600 text-white shadow"
                          : "border border-emerald-600/30 bg-emerald-50/50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400"
                      }`}
                    >
                      {currentStatus === "present" ? "✓ Present" : "Present"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setWorkerStatus(w.id, "half_day")}
                      className={`min-w-[80px] rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                        currentStatus === "half_day"
                          ? "bg-amber-500 text-black shadow"
                          : "border border-amber-500/30 bg-amber-50/50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/20 dark:text-amber-400"
                      }`}
                    >
                      {currentStatus === "half_day" ? "½ Half Day" : "Half Day"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setWorkerStatus(w.id, "absent")}
                      className={`min-w-[80px] rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                        currentStatus === "absent"
                          ? "bg-rose-600 text-white shadow"
                          : "border border-rose-600/30 bg-rose-50/50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/20 dark:text-rose-400"
                      }`}
                    >
                      {currentStatus === "absent" ? "✕ Absent" : "Absent"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* =========================================================
          SECTION 2: CONTRACTOR CREWS ATTENDANCE
      ========================================================= */}
      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h3 className="text-base font-semibold">2. Contractor Crews</h3>
            <p className="text-xs text-muted-foreground">
              Record present headcount and work note for contractor crews working today.
            </p>
          </div>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
            {dateEligibleCrews.length} Crews
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Loading crew attendance...
          </div>
        ) : dateEligibleCrews.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No contractor crews were assigned to this project on this date.
            </p>
            {onNavigateToCrews && (
              <button
                type="button"
                onClick={onNavigateToCrews}
                className="mt-3 text-sm font-semibold text-primary hover:underline"
              >
                Go to Contractor Crews to add one →
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y">
            {dateEligibleCrews.map((c) => {
              const inp = crewInputs[c.id] || { presentCount: "", workNote: "" };
              const isInactive = c.status !== "active";
              const activeAssignment = crewAssignments?.find(
                (ca) =>
                  ca.crew_id === c.id &&
                  ca.project_id === projectId &&
                  isAssignmentEffectiveOnDate(ca.assigned_at, ca.unassigned_at, attendanceDate),
              );
              const assignedHeadcount = activeAssignment?.assigned_headcount ?? c.contracted_headcount;

              return (
                <div
                  key={c.id}
                  className={`flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between ${
                    isInactive ? "opacity-60 bg-muted/20" : "hover:bg-muted/30"
                  }`}
                >
                  {/* Crew Details */}
                  <div className="lg:w-1/3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{c.company_name}</span>
                      {isInactive && (
                        <span className="rounded bg-muted px-2 py-0.5 text-xs uppercase text-muted-foreground">
                          {c.status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Scope: {c.default_work_scope || "General Work"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Assigned: {assignedHeadcount} workers
                      {activeAssignment?.assigned_headcount !== undefined && (
                        <span className="text-muted-foreground/70"> (Contracted: {c.contracted_headcount})</span>
                      )}
                    </p>
                  </div>

                  {/* Headcount Input */}
                  <div className="flex items-center gap-3 lg:w-1/4">
                    <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                      Today&apos;s Headcount:
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="0"
                      disabled={isInactive}
                      value={inp.presentCount}
                      onChange={(e) => updateCrew(c.id, "presentCount", e.target.value)}
                      className="w-24 rounded-md border bg-background px-3 py-1.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  {/* Work Note Input */}
                  <div className="flex-1 lg:w-5/12">
                    <input
                      type="text"
                      placeholder="Work note / deployment area..."
                      disabled={isInactive}
                      value={inp.workNote}
                      onChange={(e) => updateCrew(c.id, "workNote", e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Save Bar */}
      {(dateEligibleWorkers.length > 0 || dateEligibleCrews.length > 0) && (
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={loading || saving || isFuture}
            className="rounded-md bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? "Saving All Attendance..." : "Save Daily Attendance"}
          </button>
        </div>
      )}
    </div>
  );
}
