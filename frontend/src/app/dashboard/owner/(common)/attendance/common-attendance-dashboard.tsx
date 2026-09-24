"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ErrorBanner } from "@/components/ui/error-banner";
import {
  createCommonWorker,
  updateCommonWorker,
  assignCommonWorker,
  unassignCommonWorker,
  createCommonCrew,
  updateCommonCrew,
  assignCrewToProjectsAction,
  unassignCrewAllProjectsAction,
  saveCommonDailyAttendance,
  getCommonDailyAttendance,
  getCommonMonthlyWorkerAttendance,
  getCommonMonthlyCrewAttendance,
  type AttendanceStatus,
  type CrewProjectAssignment,
  type CrewProjectAssignmentInput,
  type CommonWorkerMonthlySummary,
  type CommonCrewMonthlySummary,
} from "./actions";

export type Project = {
  id: string;
  name: string;
  organization_id: string;
};

export type Worker = {
  id: string;
  organization_id: string;
  worker_code: string;
  full_name: string;
  trade: string;
  trade_category: string | null;
  wage_per_day: number;
  phone: string | null;
  aadhaar_number?: string | null;
  status: "active" | "inactive";
};

export type Assignment = {
  id: string;
  worker_id: string;
  project_id: string;
  is_active: boolean;
  assigned_at: string;
  unassigned_at?: string | null;
};

export type Crew = {
  id: string;
  organization_id: string;
  project_id: string | null;
  company_name: string;
  contact_person: string | null;
  contact_phone: string | null;
  contracted_headcount: number;
  default_work_scope: string | null;
  status: "active" | "completed" | "terminated";
};

export type WorkerAttendanceRecord = {
  id: string;
  worker_id: string;
  project_id: string;
  attendance_date: string;
  status: AttendanceStatus;
  hours_worked: number | null;
};

export type CrewAttendanceRecord = {
  id: string;
  crew_id: string;
  project_id: string;
  attendance_date: string;
  present_count: number;
  work_note: string | null;
};

type Props = {
  projects: Project[];
  workers: Worker[];
  assignments: Assignment[];
  crews: Crew[];
  initialCrewAssignments?: CrewProjectAssignment[];
  initialAttendanceDate: string;
  initialWorkerAttendance: WorkerAttendanceRecord[];
  initialCrewAttendance: CrewAttendanceRecord[];
  standardHoursPerDay: number;
};

function maskAadhaar(aadhaar?: string | null): string {
  if (!aadhaar) return "—";
  const clean = aadhaar.replace(/[\s-]/g, "");
  if (clean.length === 12) {
    return `XXXX XXXX ${clean.slice(-4)}`;
  }
  return clean.length >= 4 ? `XXXX ${clean.slice(-4)}` : clean;
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * Extract calendar date string in YYYY-MM-DD format using Asia/Kolkata timezone.
 */
export function extractCalendarDate(val: string | null | undefined): string | null {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  try {
    const d = new Date(s);
    if (isNaN(d.getTime())) return s.slice(0, 10);
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    return s.slice(0, 10);
  }
}

/**
 * Date-wise assignment effectiveness rule:
 * An assignment is effective on the calendar date of assigned_at
 * and remains effective through the calendar date BEFORE unassigned_at.
 */
export function isAssignmentEffectiveOnDate(
  assignedAt: string | null | undefined,
  unassignedAt: string | null | undefined,
  targetDate: string,
): boolean {
  const startDate = extractCalendarDate(assignedAt);
  const endDate = extractCalendarDate(unassignedAt);

  if (!startDate) return false;
  // Assignment starts on or before targetDate
  if (startDate > targetDate) return false;
  // If unassigned, effective through the calendar date BEFORE unassigned_at
  if (endDate && targetDate >= endDate) return false;

  return true;
}

export default function CommonAttendanceDashboard({
  projects,
  workers,
  assignments,
  crews,
  initialCrewAssignments = [],
  initialAttendanceDate,
  initialWorkerAttendance,
  initialCrewAttendance,
  standardHoursPerDay,
}: Props) {
  const router = useRouter();

  const [actionError, setActionError] = useState<string | null>(null);

  // 4 Main Tabs: Default is Daily Attendance
  const [activeTab, setActiveTab] = useState<"daily" | "monthly" | "workers" | "crews">("daily");

  // Project lookup maps
  const projectNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      map.set(p.id, p.name);
    }
    return map;
  }, [projects]);

  // Worker assignments state (all active and historical assignments)
  const [workerAssignments, setWorkerAssignments] = useState<Assignment[]>(assignments);

  // Crew assignments state (all active and historical assignments)
  const [crewAssignments, setCrewAssignments] = useState<CrewProjectAssignment[]>(initialCrewAssignments);

  // Worker current active assignment map: worker_id -> Assignment (for Workers tab)
  const activeAssignmentByWorkerId = useMemo(() => {
    const map = new Map<string, Assignment>();
    for (const a of workerAssignments) {
      if (a.is_active) {
        map.set(a.worker_id, a);
      }
    }
    return map;
  }, [workerAssignments]);

  // Crew current active assignments mapped by crew_id (for Crews tab)
  const crewAssignmentsByCrewId = useMemo(() => {
    const map = new Map<string, CrewProjectAssignment[]>();
    for (const a of crewAssignments) {
      if (a.is_active) {
        if (!map.has(a.crew_id)) {
          map.set(a.crew_id, []);
        }
        map.get(a.crew_id)!.push(a);
      }
    }
    return map;
  }, [crewAssignments]);

  // Fallback project ID for attendance if worker/crew is unassigned
  const defaultProjectId = projects.length > 0 ? projects[0].id : "";

  /* =========================================================================
     TAB 1: DAILY ATTENDANCE STATE
  ========================================================================= */
  const today = useMemo(() => {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
    } catch {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    }
  }, []);

  const [attendanceDate, setAttendanceDate] = useState(() => {
    const init = initialAttendanceDate || today;
    return init > today ? today : init;
  });

  const isFuture = attendanceDate > today;

  // Date-wise worker assignment: worker_id -> Assignment effective on attendanceDate
  const dateEffectiveAssignmentByWorkerId = useMemo(() => {
    const map = new Map<string, Assignment>();
    for (const a of workerAssignments) {
      if (isAssignmentEffectiveOnDate(a.assigned_at, a.unassigned_at, attendanceDate)) {
        if (!map.has(a.worker_id)) {
          map.set(a.worker_id, a);
        }
      }
    }
    return map;
  }, [workerAssignments, attendanceDate]);

  // Date-eligible active workers who had an effective project assignment on attendanceDate
  const dateEligibleWorkers = useMemo(() => {
    return workers.filter((w) => w.status === "active" && dateEffectiveAssignmentByWorkerId.has(w.id));
  }, [workers, dateEffectiveAssignmentByWorkerId]);

  // Date-effective crew assignments mapped by crew_id for attendanceDate
  const dateEffectiveCrewAssignmentsByCrewId = useMemo(() => {
    const map = new Map<string, CrewProjectAssignment[]>();
    for (const a of crewAssignments) {
      if (isAssignmentEffectiveOnDate(a.assigned_at, a.unassigned_at, attendanceDate)) {
        if (!map.has(a.crew_id)) {
          map.set(a.crew_id, []);
        }
        map.get(a.crew_id)!.push(a);
      }
    }
    return map;
  }, [crewAssignments, attendanceDate]);

  // Date-eligible active crews with at least one effective assignment on attendanceDate
  const dateEligibleCrews = useMemo(() => {
    return crews.filter((c) => {
      if (c.status !== "active") return false;
      const effectiveAssignments = dateEffectiveCrewAssignmentsByCrewId.get(c.id) || [];
      return effectiveAssignments.length > 0;
    });
  }, [crews, dateEffectiveCrewAssignmentsByCrewId]);

  // Standard (non-split) Worker daily states: workerId -> status
  const [workerStatuses, setWorkerStatuses] = useState<Record<string, AttendanceStatus | "">>(() => {
    const map: Record<string, AttendanceStatus | ""> = {};
    for (const w of workers) {
      map[w.id] = "";
    }
    for (const r of initialWorkerAttendance) {
      map[r.worker_id] = r.status;
    }
    return map;
  });

  // Standard Worker attendance project overrides: workerId -> projectId
  const [workerProjectOverrides, setWorkerProjectOverrides] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const w of workers) {
      const assigned = dateEffectiveAssignmentByWorkerId.get(w.id);
      map[w.id] = assigned?.project_id || defaultProjectId;
    }
    for (const r of initialWorkerAttendance) {
      map[r.worker_id] = r.project_id;
    }
    return map;
  });

  // Split Worker states: workerId -> Array<{ projectId: string; hoursWorked: string }>
  const [splitWorkerRows, setSplitWorkerRows] = useState<
    Record<string, Array<{ projectId: string; hoursWorked: string }>>
  >(() => {
    const map: Record<string, Array<{ projectId: string; hoursWorked: string }>> = {};
    const workerRecs = new Map<string, WorkerAttendanceRecord[]>();
    for (const r of initialWorkerAttendance) {
      if (!workerRecs.has(r.worker_id)) workerRecs.set(r.worker_id, []);
      workerRecs.get(r.worker_id)!.push(r);
    }
    workerRecs.forEach((recs, wId) => {
      if (recs.length > 1) {
        map[wId] = recs.map((r) => ({
          projectId: r.project_id,
          hoursWorked: String(r.hours_worked ?? (r.status === "half_day" ? standardHoursPerDay / 2 : standardHoursPerDay)),
        }));
      }
    });
    return map;
  });

  // Crew daily inputs: keyed by `${crewId}:${projectId}` -> { presentCount: string, workNote: string }
  const [crewDailyInputs, setCrewDailyInputs] = useState<
    Record<string, { presentCount: string; workNote: string }>
  >(() => {
    const map: Record<string, { presentCount: string; workNote: string }> = {};
    for (const r of initialCrewAttendance) {
      map[`${r.crew_id}:${r.project_id}`] = {
        presentCount: String(r.present_count ?? 0),
        workNote: r.work_note || "",
      };
    }
    return map;
  });

  // Unassigned crews are strictly excluded from Daily Attendance

  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailySaving, setDailySaving] = useState(false);
  const [dailyFeedback, setDailyFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Reload daily attendance when date changes
  useEffect(() => {
    let active = true;

    async function fetchDateAttendance() {
      setDailyLoading(true);
      setDailyFeedback(null);
      try {
        const res = await getCommonDailyAttendance(attendanceDate);
        if (!active) return;

        // Group worker attendance by worker
        const wRecsByWorker = new Map<string, WorkerAttendanceRecord[]>();
        for (const r of res.workerAttendance || []) {
          if (!wRecsByWorker.has(r.worker_id)) wRecsByWorker.set(r.worker_id, []);
          wRecsByWorker.get(r.worker_id)!.push(r as WorkerAttendanceRecord);
        }

        const newStatuses: Record<string, AttendanceStatus | ""> = {};
        const newProjOverrides: Record<string, string> = {};
        const newSplitRows: Record<string, Array<{ projectId: string; hoursWorked: string }>> = {};

        for (const w of workers) {
          const assigned = dateEffectiveAssignmentByWorkerId.get(w.id);
          const defaultP = assigned?.project_id || defaultProjectId;
          const recs = wRecsByWorker.get(w.id);

          if (recs && recs.length > 1) {
            // Split day
            newSplitRows[w.id] = recs.map((r) => ({
              projectId: r.project_id,
              hoursWorked: String(r.hours_worked ?? (r.status === "half_day" ? standardHoursPerDay / 2 : standardHoursPerDay)),
            }));
            newStatuses[w.id] = "";
            newProjOverrides[w.id] = defaultP;
          } else if (recs && recs.length === 1) {
            newStatuses[w.id] = recs[0].status;
            newProjOverrides[w.id] = recs[0].project_id;
          } else {
            newStatuses[w.id] = "";
            newProjOverrides[w.id] = defaultP;
          }
        }

        setWorkerStatuses(newStatuses);
        setWorkerProjectOverrides(newProjOverrides);
        setSplitWorkerRows(newSplitRows);

        // Populate crew inputs
        const newCrewInputs: Record<string, { presentCount: string; workNote: string }> = {};
        for (const r of res.crewAttendance || []) {
          newCrewInputs[`${r.crew_id}:${r.project_id}`] = {
            presentCount: String(r.present_count ?? 0),
            workNote: r.work_note || "",
          };
        }
        setCrewDailyInputs(newCrewInputs);
      } catch (err: unknown) {
        if (!active) return;
        setDailyFeedback({
          text: err instanceof Error ? err.message : "Failed to load attendance for this date.",
          type: "error",
        });
      } finally {
        if (active) setDailyLoading(false);
      }
    }

    fetchDateAttendance();
    return () => {
      active = false;
    };
  }, [attendanceDate, workers, dateEffectiveAssignmentByWorkerId, defaultProjectId, standardHoursPerDay]);

  function handlePrevDay() {
    const d = new Date(`${attendanceDate}T00:00:00`);
    d.setDate(d.getDate() - 1);
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    setAttendanceDate(`${yr}-${mo}-${da}`);
  }

  function handleNextDay() {
    const d = new Date(`${attendanceDate}T00:00:00`);
    d.setDate(d.getDate() + 1);
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    const nextDate = `${yr}-${mo}-${da}`;
    if (nextDate <= today) {
      setAttendanceDate(nextDate);
    }
  }

  function handleWorkerStatusClick(workerId: string, status: AttendanceStatus) {
    setWorkerStatuses((prev) => ({
      ...prev,
      [workerId]: prev[workerId] === status ? "" : status,
    }));
  }

  function handleMarkAllWorkersPresent() {
    const updated: Record<string, AttendanceStatus | ""> = { ...workerStatuses };
    for (const w of dateEligibleWorkers) {
      if (!splitWorkerRows[w.id]) {
        updated[w.id] = "present";
      }
    }
    setWorkerStatuses(updated);
  }

  // Toggle worker into split mode
  function handleToggleWorkerSplit(workerId: string) {
    if (splitWorkerRows[workerId]) {
      // Remove split mode
      const next = { ...splitWorkerRows };
      delete next[workerId];
      setSplitWorkerRows(next);
    } else {
      // Activate split mode: default to primary project (4h) and a secondary project (4h)
      const assigned = dateEffectiveAssignmentByWorkerId.get(workerId);
      const p1 = assigned?.project_id || defaultProjectId;
      const otherProj = projects.find((p) => p.id !== p1)?.id || p1;
      const halfH = String(standardHoursPerDay / 2);

      setSplitWorkerRows((prev) => ({
        ...prev,
        [workerId]: [
          { projectId: p1, hoursWorked: halfH },
          { projectId: otherProj, hoursWorked: halfH },
        ],
      }));
      // Clear standard status
      setWorkerStatuses((prev) => ({ ...prev, [workerId]: "" }));
    }
  }

  // Update a slot inside a worker's split configuration
  function handleUpdateWorkerSplitSlot(
    workerId: string,
    slotIndex: number,
    field: "projectId" | "hoursWorked",
    value: string,
  ) {
    setSplitWorkerRows((prev) => {
      const slots = prev[workerId] ? [...prev[workerId]] : [];
      if (!slots[slotIndex]) return prev;
      slots[slotIndex] = { ...slots[slotIndex], [field]: value };
      return { ...prev, [workerId]: slots };
    });
  }

  // Add an additional project slot to a worker's split configuration
  function handleAddWorkerSplitSlot(workerId: string) {
    setSplitWorkerRows((prev) => {
      const slots = prev[workerId] ? [...prev[workerId]] : [];
      const usedProjects = new Set(slots.map((s) => s.projectId));
      const nextProj = projects.find((p) => !usedProjects.has(p.id))?.id || defaultProjectId;
      slots.push({ projectId: nextProj, hoursWorked: "2" });
      return { ...prev, [workerId]: slots };
    });
  }

  // Remove a split slot
  function handleRemoveWorkerSplitSlot(workerId: string, slotIndex: number) {
    setSplitWorkerRows((prev) => {
      const slots = prev[workerId] ? [...prev[workerId]] : [];
      if (slots.length <= 2) {
        // Minimum 2 slots for split, otherwise return to standard mode
        const next = { ...prev };
        delete next[workerId];
        return next;
      }
      slots.splice(slotIndex, 1);
      return { ...prev, [workerId]: slots };
    });
  }

  async function handleSaveDailyAttendance() {
    if (isFuture) {
      setDailyFeedback({ text: "Attendance cannot be recorded for future dates.", type: "error" });
      return;
    }

    setDailySaving(true);
    setDailyFeedback(null);

    try {
      const workerRows: Array<{
        workerId: string;
        projectId: string;
        status: AttendanceStatus;
        hoursWorked?: number | null;
      }> = [];

      // 1. Process Worker rows (only active workers eligible on attendanceDate)
      for (const w of dateEligibleWorkers) {
        const assigned = dateEffectiveAssignmentByWorkerId.get(w.id);
        if (!assigned) continue;

        const splitSlots = splitWorkerRows[w.id];
        if (splitSlots && splitSlots.length > 0) {
          // Split mode: validate no duplicate projects
          const usedP = new Set<string>();
          let totalH = 0;
          for (const s of splitSlots) {
            if (usedP.has(s.projectId)) {
              throw new Error(`Worker ${w.full_name} has duplicate project assignments in split attendance.`);
            }
            usedP.add(s.projectId);
            const h = parseFloat(s.hoursWorked) || 0;
            if (h <= 0) continue; // ignore zero hours
            totalH += h;
            workerRows.push({
              workerId: w.id,
              projectId: s.projectId,
              status: h >= standardHoursPerDay ? "present" : "half_day",
              hoursWorked: h,
            });
          }
          if (totalH > standardHoursPerDay) {
            throw new Error(
              `Worker ${w.full_name} total split hours (${totalH}h) cannot exceed standard daily limit (${standardHoursPerDay}h).`,
            );
          }
        } else {
          // Standard single row
          const st = workerStatuses[w.id] as AttendanceStatus;
          if (st) {
            const hrs = st === "present" ? standardHoursPerDay : st === "half_day" ? standardHoursPerDay / 2 : 0;
            const projId = workerProjectOverrides[w.id] || assigned.project_id;

            workerRows.push({
              workerId: w.id,
              projectId: projId,
              status: st,
              hoursWorked: hrs,
            });
          }
        }
      }

      // 2. Process Crew rows (only active crews eligible on attendanceDate)
      const crewRows: Array<{
        crewId: string;
        projectId: string;
        presentCount: number;
        workNote?: string | null;
      }> = [];

      for (const c of dateEligibleCrews) {
        const effectiveAssigned = dateEffectiveCrewAssignmentsByCrewId.get(c.id) || [];
        for (const a of effectiveAssigned) {
          const key = `${c.id}:${a.project_id}`;
          const inp = crewDailyInputs[key];
          const count = inp?.presentCount ? Math.max(0, parseInt(inp.presentCount, 10)) : 0;
          crewRows.push({
            crewId: c.id,
            projectId: a.project_id,
            presentCount: isNaN(count) ? 0 : count,
            workNote: inp?.workNote?.trim() || null,
          });
        }
      }

      if (workerRows.length === 0 && crewRows.every((c) => c.presentCount === 0 && !c.workNote)) {
        setDailyFeedback({
          text: "No attendance data to save. Mark worker statuses or enter crew headcounts.",
          type: "error",
        });
        setDailySaving(false);
        return;
      }

      await saveCommonDailyAttendance({
        attendanceDate,
        workerRows,
        crewRows,
      });

      setDailyFeedback({
        text: `Daily attendance successfully saved for ${workerRows.length} worker record(s) and ${crewRows.length} crew assignment(s).`,
        type: "success",
      });
      router.refresh();
    } catch (err: unknown) {
      setDailyFeedback({
        text: err instanceof Error ? err.message : "Failed to save daily attendance.",
        type: "error",
      });
    } finally {
      setDailySaving(false);
    }
  }

  // Daily statistics
  const workerPresentCount = Object.values(workerStatuses).filter((s) => s === "present").length;
  const workerHalfDayCount = Object.values(workerStatuses).filter((s) => s === "half_day").length;
  const workerAbsentCount = Object.values(workerStatuses).filter((s) => s === "absent").length;
  const workerSplitCount = Object.keys(splitWorkerRows).length;
  const totalCrewHeadcount = Object.values(crewDailyInputs).reduce((acc, c) => {
    const val = parseInt(c.presentCount, 10);
    return acc + (isNaN(val) ? 0 : Math.max(0, val));
  }, 0);

  /* =========================================================================
     TAB 2: MONTHLY REPORT STATE
  ========================================================================= */
  const now = new Date();
  const [monthlyYear, setMonthlyYear] = useState(now.getFullYear());
  const [monthlyMonth, setMonthlyMonth] = useState(now.getMonth() + 1); // 1-12
  const [monthlySubTab, setMonthlySubTab] = useState<"workers" | "crews">("workers");
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [monthlyError, setMonthlyError] = useState("");
  const [daysInMonth, setDaysInMonth] = useState(() => new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());

  const [workerMonthlySummaries, setWorkerMonthlySummaries] = useState<CommonWorkerMonthlySummary[]>([]);
  const [crewMonthlySummaries, setCrewMonthlySummaries] = useState<CommonCrewMonthlySummary[]>([]);

  // Drilldown modals
  const [selectedWorkerDrilldown, setSelectedWorkerDrilldown] = useState<CommonWorkerMonthlySummary | null>(null);
  const [selectedCrewDrilldown, setSelectedCrewDrilldown] = useState<CommonCrewMonthlySummary | null>(null);

  useEffect(() => {
    if (activeTab !== "monthly") return;
    let isCancelled = false;

    async function loadMonthlyData() {
      setMonthlyLoading(true);
      setMonthlyError("");
      try {
        const [wRes, cRes] = await Promise.all([
          getCommonMonthlyWorkerAttendance(monthlyYear, monthlyMonth),
          getCommonMonthlyCrewAttendance(monthlyYear, monthlyMonth),
        ]);

        if (isCancelled) return;
        if (wRes?.success) {
          setWorkerMonthlySummaries(wRes.summaries);
          setDaysInMonth(wRes.daysInMonth);
        } else {
          setMonthlyError("Failed to load worker monthly attendance.");
        }

        if (cRes?.success) {
          setCrewMonthlySummaries(cRes.summaries);
        } else {
          setMonthlyError("Failed to load crew monthly attendance.");
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          setMonthlyError(err instanceof Error ? err.message : "Failed to load monthly attendance history.");
        }
      } finally {
        if (!isCancelled) {
          setMonthlyLoading(false);
        }
      }
    }

    loadMonthlyData();
    return () => {
      isCancelled = true;
    };
  }, [activeTab, monthlyYear, monthlyMonth]);

  /* =========================================================================
     TAB 3: WORKERS MANAGEMENT STATE
  ========================================================================= */
  const [workerSearch, setWorkerSearch] = useState("");
  const [workerFilter, setWorkerFilter] = useState<"all" | "assigned" | "unassigned">("all");
  const [showAddWorkerModal, setShowAddWorkerModal] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [assignWorkerModal, setAssignWorkerModal] = useState<{
    worker: Worker;
    currentProjectId: string | null;
  } | null>(null);
  const [selectedTargetProjectId, setSelectedTargetProjectId] = useState<string>("");
  const [isSplitDayEnabled, setIsSplitDayEnabled] = useState(false);
  const [splitDayDate, setSplitDayDate] = useState<string>(today);
  const [modalSplitSlots, setModalSplitSlots] = useState<Array<{ projectId: string; hoursWorked: string }>>([]);

  function openAssignWorkerModal(w: Worker, currentProjId: string | null) {
    setAssignWorkerModal({
      worker: w,
      currentProjectId: currentProjId,
    });
    const targetProj = currentProjId || (projects.length > 0 ? projects[0].id : "");
    setSelectedTargetProjectId(targetProj);
    setWorkerModalError("");
    setSplitDayDate(attendanceDate <= today ? attendanceDate : today);

    // If the worker already has split rows in Daily Attendance, pre-populate them
    const existingSplit = splitWorkerRows[w.id];
    if (existingSplit && existingSplit.length > 1) {
      setIsSplitDayEnabled(true);
      setModalSplitSlots(existingSplit.map((s) => ({ ...s })));
    } else {
      setIsSplitDayEnabled(false);
      const halfH = String(standardHoursPerDay / 2);
      const otherP = projects.find((p) => p.id !== targetProj)?.id || targetProj;
      setModalSplitSlots([
        { projectId: targetProj, hoursWorked: halfH },
        { projectId: otherP, hoursWorked: halfH },
      ]);
    }
  }

  const [workerFormName, setWorkerFormName] = useState("");
  const [workerFormTrade, setWorkerFormTrade] = useState("");
  const [workerFormTradeCategory, setWorkerFormTradeCategory] = useState("");
  const [workerFormWage, setWorkerFormWage] = useState("850");
  const [workerFormPhone, setWorkerFormPhone] = useState("");
  const [workerFormAadhaar, setWorkerFormAadhaar] = useState("");
  const [workerFormStatus, setWorkerFormStatus] = useState<"active" | "inactive">("active");
  const [workerModalError, setWorkerModalError] = useState("");
  const [workerModalSaving, setWorkerModalSaving] = useState(false);

  function openAddWorkerModal() {
    setEditingWorker(null);
    setWorkerFormName("");
    setWorkerFormTrade("");
    setWorkerFormTradeCategory("");
    setWorkerFormWage("850");
    setWorkerFormPhone("");
    setWorkerFormAadhaar("");
    setWorkerFormStatus("active");
    setWorkerModalError("");
    setShowAddWorkerModal(true);
  }

  function openEditWorkerModal(worker: Worker) {
    setEditingWorker(worker);
    setWorkerFormName(worker.full_name);
    setWorkerFormTrade(worker.trade);
    setWorkerFormTradeCategory(worker.trade_category || "");
    setWorkerFormWage(String(worker.wage_per_day));
    setWorkerFormPhone(worker.phone || "");
    setWorkerFormAadhaar(worker.aadhaar_number || "");
    setWorkerFormStatus(worker.status);
    setWorkerModalError("");
    setShowAddWorkerModal(false);
  }

  async function handleSaveWorkerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setWorkerModalSaving(true);
    setWorkerModalError("");

    try {
      const wage = parseFloat(workerFormWage);
      if (isNaN(wage) || wage < 0) {
        throw new Error("Wage per day must be a valid number (0 or higher).");
      }

      if (editingWorker) {
        await updateCommonWorker({
          id: editingWorker.id,
          fullName: workerFormName,
          trade: workerFormTrade,
          tradeCategory: workerFormTradeCategory || undefined,
          wagePerDay: wage,
          phone: workerFormPhone || undefined,
          aadhaarNumber: workerFormAadhaar || undefined,
          status: workerFormStatus,
        });
      } else {
        await createCommonWorker({
          fullName: workerFormName,
          trade: workerFormTrade,
          tradeCategory: workerFormTradeCategory || undefined,
          wagePerDay: wage,
          phone: workerFormPhone || undefined,
          aadhaarNumber: workerFormAadhaar || undefined,
        });
      }

      setShowAddWorkerModal(false);
      setEditingWorker(null);
      router.refresh();
    } catch (err: unknown) {
      setWorkerModalError(err instanceof Error ? err.message : "Failed to save worker.");
    } finally {
      setWorkerModalSaving(false);
    }
  }

  async function handleAssignWorkerSubmit() {
    if (!assignWorkerModal || !selectedTargetProjectId) return;
    setWorkerModalSaving(true);
    setWorkerModalError("");

    try {
      // 1. Validate Split Day if enabled
      if (isSplitDayEnabled) {
        if (modalSplitSlots.length < 2) {
          throw new Error("Split attendance requires at least 2 distinct project allocations.");
        }
        const usedProjects = new Set<string>();
        let totalHours = 0;
        for (const slot of modalSplitSlots) {
          if (!slot.projectId) {
            throw new Error("Please select a project for all split slots.");
          }
          if (usedProjects.has(slot.projectId)) {
            throw new Error("Duplicate project selected in split attendance. Each allocation must be for a different project.");
          }
          usedProjects.add(slot.projectId);
          const h = parseFloat(slot.hoursWorked) || 0;
          if (h <= 0) {
            throw new Error("Each split project must have hours greater than 0.");
          }
          totalHours += h;
        }

        if (totalHours > standardHoursPerDay) {
          throw new Error(
            `Total split hours (${totalHours}h) cannot exceed the standard daily limit (${standardHoursPerDay}h).`
          );
        }
      }

      // 2. Perform Permanent Project Assignment (only if changed or initially unassigned)
      if (assignWorkerModal.currentProjectId !== selectedTargetProjectId) {
        const res = await assignCommonWorker(assignWorkerModal.worker.id, selectedTargetProjectId);
        if (res.assignments) {
          setWorkerAssignments((prev) => [
            ...prev.filter((a) => a.worker_id !== assignWorkerModal.worker.id),
            ...res.assignments,
          ]);
        }
      }

      // 3. Save Split Day Attendance if enabled
      if (isSplitDayEnabled) {
        const workerRows = modalSplitSlots.map((s) => {
          const h = parseFloat(s.hoursWorked) || 0;
          return {
            workerId: assignWorkerModal.worker.id,
            projectId: s.projectId,
            status: (h >= standardHoursPerDay ? "present" : "half_day") as AttendanceStatus,
            hoursWorked: h,
          };
        });

        await saveCommonDailyAttendance({
          attendanceDate: splitDayDate,
          workerRows,
          crewRows: [],
        });

        // Update local state if the split date matches current viewing date
        if (splitDayDate === attendanceDate) {
          setSplitWorkerRows((prev) => ({
            ...prev,
            [assignWorkerModal.worker.id]: modalSplitSlots.map((s) => ({ ...s })),
          }));
          setWorkerStatuses((prev) => ({
            ...prev,
            [assignWorkerModal.worker.id]: "",
          }));
        }
      }

      setAssignWorkerModal(null);
      router.refresh();
    } catch (err: unknown) {
      setWorkerModalError(err instanceof Error ? err.message : "Failed to assign worker.");
    } finally {
      setWorkerModalSaving(false);
    }
  }

  async function handleUnassignWorkerClick(workerId: string) {
    if (!confirm("Are you sure you want to unassign this worker from their project? Historical attendance records will remain preserved.")) {
      return;
    }
    setActionError(null);
    try {
      const res = await unassignCommonWorker(workerId);
      if (res.assignments) {
        setWorkerAssignments((prev) => [
          ...prev.filter((a) => a.worker_id !== workerId),
          ...res.assignments,
        ]);
      }
      router.refresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to unassign worker.");
    }
  }

  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      const assigned = activeAssignmentByWorkerId.get(w.id);
      if (workerFilter === "assigned" && !assigned) return false;
      if (workerFilter === "unassigned" && assigned) return false;

      if (!workerSearch.trim()) return true;
      const q = workerSearch.toLowerCase();
      const codeMatch = w.worker_code?.toLowerCase().includes(q);
      const nameMatch = w.full_name?.toLowerCase().includes(q);
      const tradeMatch = w.trade?.toLowerCase().includes(q);
      const phoneMatch = w.phone?.toLowerCase().includes(q);
      const aadhaarMatch = w.aadhaar_number?.includes(q);
      return codeMatch || nameMatch || tradeMatch || phoneMatch || aadhaarMatch;
    });
  }, [workers, workerFilter, workerSearch, activeAssignmentByWorkerId]);

  /* =========================================================================
     TAB 4: CONTRACTOR CREWS MANAGEMENT STATE (MULTI-PROJECT SUPPORT)
  ========================================================================= */
  const [crewSearch, setCrewSearch] = useState("");
  const [crewFilter, setCrewFilter] = useState<"all" | "assigned" | "unassigned">("all");
  const [showAddCrewModal, setShowAddCrewModal] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);

  // Multi-Project Crew Assignment Modal State
  const [assignCrewModal, setAssignCrewModal] = useState<{
    crew: Crew;
  } | null>(null);

  // Selected project count for multi-project assignment (1..N)
  const [assignProjectCount, setAssignProjectCount] = useState<number>(1);
  // Assignments rows: Array<{ projectId: string; assignedHeadcount: string }>
  const [crewAssignmentSlots, setCrewAssignmentSlots] = useState<
    Array<{ projectId: string; assignedHeadcount: string }>
  >([{ projectId: defaultProjectId, assignedHeadcount: "10" }]);

  const [crewFormCompany, setCrewFormCompany] = useState("");
  const [crewFormContactPerson, setCrewFormContactPerson] = useState("");
  const [crewFormContactPhone, setCrewFormContactPhone] = useState("");
  const [crewFormWorkScope, setCrewFormWorkScope] = useState("");
  const [crewFormProjectId, setCrewFormProjectId] = useState("");
  const [crewFormStatus, setCrewFormStatus] = useState<"active" | "completed" | "terminated">("active");
  const [crewModalError, setCrewModalError] = useState("");
  const [crewModalSaving, setCrewModalSaving] = useState(false);

  function openAddCrewModal() {
    setEditingCrew(null);
    setCrewFormCompany("");
    setCrewFormContactPerson("");
    setCrewFormContactPhone("");
    setCrewFormWorkScope("");
    setCrewFormProjectId("");
    setCrewFormStatus("active");
    setCrewModalError("");
    setShowAddCrewModal(true);
  }

  function openEditCrewModal(crew: Crew) {
    setEditingCrew(crew);
    setCrewFormCompany(crew.company_name);
    setCrewFormContactPerson(crew.contact_person || "");
    setCrewFormContactPhone(crew.contact_phone || "");
    setCrewFormWorkScope(crew.default_work_scope || "");
    setCrewFormStatus(crew.status);
    setCrewModalError("");
    setShowAddCrewModal(false);
  }

  // Open multi-project assignment modal for a crew
  function openAssignCrewModal(crew: Crew) {
    const existing = crewAssignmentsByCrewId.get(crew.id) || [];
    const count = Math.max(1, Math.min(projects.length, existing.length || 1));
    setAssignProjectCount(count);

    if (existing.length > 0) {
      setCrewAssignmentSlots(
        existing.map((a) => ({
          projectId: a.project_id,
          assignedHeadcount: String(a.assigned_headcount),
        })),
      );
    } else {
      // Initialize with 1 default slot
      setCrewAssignmentSlots([
        {
          projectId: crew.project_id || defaultProjectId,
          assignedHeadcount: String(crew.contracted_headcount || 10),
        },
      ]);
    }

    setCrewModalError("");
    setAssignCrewModal({ crew });
  }

  // Change project count (1..N)
  function handleSelectProjectCount(targetCount: number) {
    setAssignProjectCount(targetCount);
    setCrewAssignmentSlots((prev) => {
      const updated = [...prev];
      if (updated.length < targetCount) {
        // Add more slots picking distinct projects
        while (updated.length < targetCount) {
          const used = new Set(updated.map((s) => s.projectId));
          const nextProj = projects.find((p) => !used.has(p.id))?.id || defaultProjectId;
          updated.push({ projectId: nextProj, assignedHeadcount: "10" });
        }
      } else if (updated.length > targetCount) {
        updated.splice(targetCount);
      }
      return updated;
    });
  }

  function handleUpdateAssignmentSlot(index: number, field: "projectId" | "assignedHeadcount", value: string) {
    setCrewAssignmentSlots((prev) => {
      const next = [...prev];
      if (!next[index]) return prev;
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  }

  async function handleSaveCrewAssignmentSubmit() {
    if (!assignCrewModal) return;
    setCrewModalSaving(true);
    setCrewModalError("");

    try {
      // Validate no duplicate projects
      const projectIds = crewAssignmentSlots.map((s) => s.projectId);
      if (new Set(projectIds).size !== projectIds.length) {
        throw new Error("Each project can only be selected once.");
      }

      const assignmentsPayload: CrewProjectAssignmentInput[] = crewAssignmentSlots.map((s) => {
        const hc = parseInt(s.assignedHeadcount, 10);
        if (isNaN(hc) || hc < 0) {
          throw new Error("Assigned headcount must be a valid positive number.");
        }
        return {
          projectId: s.projectId,
          assignedHeadcount: hc,
        };
      });

      const res = await assignCrewToProjectsAction(assignCrewModal.crew.id, assignmentsPayload);

      if (res.crewAssignments) {
        setCrewAssignments((prev) => [
          ...prev.filter((a) => a.crew_id !== assignCrewModal.crew.id),
          ...res.crewAssignments,
        ]);
      }

      setAssignCrewModal(null);
      router.refresh();
    } catch (err: unknown) {
      setCrewModalError(err instanceof Error ? err.message : "Failed to assign crew.");
    } finally {
      setCrewModalSaving(false);
    }
  }

  async function handleUnassignCrewClick(crewId: string) {
    if (
      !confirm(
        "Are you sure you want to unassign this contractor crew from all projects? Historical attendance recorded for any project will remain permanently preserved.",
      )
    ) {
      return;
    }
    setActionError(null);
    try {
      const res = await unassignCrewAllProjectsAction(crewId);
      if (res.crewAssignments) {
        setCrewAssignments((prev) => [
          ...prev.filter((a) => a.crew_id !== crewId),
          ...res.crewAssignments,
        ]);
      }
      router.refresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to unassign crew.");
    }
  }

  async function handleSaveCrewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCrewModalSaving(true);
    setCrewModalError("");

    try {
      if (editingCrew) {
        await updateCommonCrew({
          id: editingCrew.id,
          companyName: crewFormCompany,
          contactPerson: crewFormContactPerson || undefined,
          contactPhone: crewFormContactPhone || undefined,
          defaultWorkScope: crewFormWorkScope || undefined,
          status: crewFormStatus,
        });
      } else {
        await createCommonCrew({
          companyName: crewFormCompany,
          contactPerson: crewFormContactPerson || undefined,
          contactPhone: crewFormContactPhone || undefined,
          defaultWorkScope: crewFormWorkScope || undefined,
          projectId: crewFormProjectId || null,
        });
      }

      setShowAddCrewModal(false);
      setEditingCrew(null);
      router.refresh();
    } catch (err: unknown) {
      setCrewModalError(err instanceof Error ? err.message : "Failed to save contractor crew.");
    } finally {
      setCrewModalSaving(false);
    }
  }

  const filteredCrews = useMemo(() => {
    return crews.filter((c) => {
      const activeAssignments = crewAssignmentsByCrewId.get(c.id) || [];
      const hasAssignments = activeAssignments.length > 0 || Boolean(c.project_id);

      if (crewFilter === "assigned" && !hasAssignments) return false;
      if (crewFilter === "unassigned" && hasAssignments) return false;

      if (!crewSearch.trim()) return true;
      const q = crewSearch.toLowerCase();
      const compMatch = c.company_name?.toLowerCase().includes(q);
      const personMatch = c.contact_person?.toLowerCase().includes(q);
      const phoneMatch = c.contact_phone?.toLowerCase().includes(q);
      const scopeMatch = c.default_work_scope?.toLowerCase().includes(q);
      return compMatch || personMatch || phoneMatch || scopeMatch;
    });
  }, [crews, crewFilter, crewSearch, crewAssignmentsByCrewId]);

  return (
    <div className="space-y-6">
      {actionError && <ErrorBanner>{actionError}</ErrorBanner>}

      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Common Attendance</h1>
          <p className="text-sm text-muted-foreground">
            Organization-level attendance ERP for direct workers and multi-project contractor crews.
          </p>
        </div>

        {/* 4 Main Tabs Navigation */}
        <div className="flex rounded-lg border bg-muted/50 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("daily")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-all ${
              activeTab === "daily"
                ? "bg-background text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Daily Attendance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("monthly")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-all ${
              activeTab === "monthly"
                ? "bg-background text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Monthly Report
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("workers")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-all ${
              activeTab === "workers"
                ? "bg-background text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Workers ({workers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("crews")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-all ${
              activeTab === "crews"
                ? "bg-background text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Contractor Crews ({crews.length})
          </button>
        </div>
      </div>

      {/* =========================================================
          TAB 1: DAILY ATTENDANCE
      ========================================================= */}
      {activeTab === "daily" && (
        <div className="space-y-6">
          {/* Top Bar: Date Navigator & Global Save */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex items-center rounded-lg border bg-background shadow-sm">
                <button
                  type="button"
                  onClick={handlePrevDay}
                  className="px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-l-lg"
                  title="Previous Day"
                >
                  &larr; Prev
                </button>
                <input
                  type="date"
                  max={today}
                  value={attendanceDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && val <= today) setAttendanceDate(val);
                  }}
                  className="border-x bg-background px-3 py-1.5 text-sm font-semibold text-foreground outline-none focus:ring-2 focus:ring-ring"
                />
                <button
                  type="button"
                  onClick={handleNextDay}
                  disabled={attendanceDate >= today}
                  className="px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-30 rounded-r-lg"
                  title="Next Day"
                >
                  Next &rarr;
                </button>
              </div>

              {attendanceDate === today && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                  Today
                </span>
              )}
            </div>

            {/* Daily Stats Overview */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="rounded-md border bg-muted/30 px-2.5 py-1 text-muted-foreground">
                Workers: <strong className="text-emerald-600 font-mono">{workerPresentCount}</strong> Present,{" "}
                <strong className="text-amber-600 font-mono">{workerHalfDayCount}</strong> Half,{" "}
                <strong className="text-blue-600 font-mono">{workerSplitCount}</strong> Split,{" "}
                <strong className="text-rose-600 font-mono">{workerAbsentCount}</strong> Absent
              </span>
              <span className="rounded-md border bg-muted/30 px-2.5 py-1 text-muted-foreground">
                Crew Headcount: <strong className="text-foreground font-mono">{totalCrewHeadcount}</strong>
              </span>

              <button
                type="button"
                onClick={handleSaveDailyAttendance}
                disabled={dailySaving || dailyLoading || isFuture}
                className="rounded-lg bg-primary px-5 py-2 text-sm font-bold text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {dailySaving ? "Saving Attendance..." : "Save All Attendance"}
              </button>
            </div>
          </div>

          {/* Feedback banner */}
          {dailyFeedback && (
            <div
              className={`rounded-lg border p-4 text-sm font-medium ${
                dailyFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              }`}
            >
              {dailyFeedback.text}
            </div>
          )}

          {/* 1. DIRECT WORKERS SECTION */}
          <div className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-foreground">Direct Workers Attendance</h2>
                <p className="text-xs text-muted-foreground">
                  Record daily attendance for organization workers. Use <strong>[+ Split Day]</strong> to split hours across multiple projects.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleMarkAllWorkersPresent}
                  disabled={dailyLoading || isFuture}
                  className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  Mark All Present
                </button>
              </div>
            </div>

            {dateEligibleWorkers.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                <p className="font-semibold text-foreground">No workers were assigned to a project on this date.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Only workers who were assigned to a project on {attendanceDate} appear in Daily Attendance. Go to the{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("workers")}
                    className="font-semibold text-primary underline"
                  >
                    Workers
                  </button>{" "}
                  tab to assign workers to a project.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Worker</th>
                      <th className="px-4 py-3">Trade</th>
                      <th className="px-4 py-3">Assigned Project</th>
                      <th className="px-4 py-3">Attendance & Project Allocation</th>
                      <th className="px-4 py-3 text-right">Split Mode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {dateEligibleWorkers.map((w) => {
                      const assigned = dateEffectiveAssignmentByWorkerId.get(w.id)!;
                      const isSplit = Boolean(splitWorkerRows[w.id]);
                      const currentStatus = workerStatuses[w.id];
                      const selectedProjectId = workerProjectOverrides[w.id] || assigned.project_id;

                      return (
                        <tr
                          key={w.id}
                          className={`transition-colors ${
                            isSplit ? "bg-blue-50/40 dark:bg-blue-950/20" : "hover:bg-muted/10"
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="font-semibold text-foreground">{w.full_name}</div>
                            <div className="font-mono text-xs text-muted-foreground">{w.worker_code}</div>
                          </td>

                          <td className="px-4 py-3 text-muted-foreground text-xs font-medium">
                            {w.trade}
                          </td>

                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                              {projectNameById.get(assigned.project_id) || "Assigned Project"}
                            </span>
                          </td>

                          {/* Attendance Controls */}
                          <td className="px-4 py-3">
                            {isSplit ? (
                              /* SPLIT ATTENDANCE ROWS */
                              <div className="space-y-2.5 py-1">
                                {splitWorkerRows[w.id].map((slot, sIdx) => (
                                  <div key={sIdx} className="flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-bold text-muted-foreground w-16">
                                      Project {sIdx + 1}:
                                    </span>
                                    <select
                                      value={slot.projectId}
                                      onChange={(e) =>
                                        handleUpdateWorkerSplitSlot(w.id, sIdx, "projectId", e.target.value)
                                      }
                                      className="rounded-md border bg-background px-2.5 py-1 text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
                                    >
                                      {projects.map((p) => (
                                        <option key={p.id} value={p.id}>
                                          {p.name}
                                        </option>
                                      ))}
                                    </select>

                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        min="0.5"
                                        max="24"
                                        step="0.5"
                                        value={slot.hoursWorked}
                                        onChange={(e) =>
                                          handleUpdateWorkerSplitSlot(w.id, sIdx, "hoursWorked", e.target.value)
                                        }
                                        className="w-16 rounded-md border bg-background px-2 py-1 text-xs font-mono text-center outline-none focus:ring-2 focus:ring-ring"
                                      />
                                      <span className="text-xs text-muted-foreground font-semibold">hours</span>
                                    </div>

                                    {splitWorkerRows[w.id].length > 2 && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveWorkerSplitSlot(w.id, sIdx)}
                                        className="rounded px-2 py-0.5 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                ))}

                                {/* Live Split Summary Badge */}
                                {(() => {
                                  const totalH = splitWorkerRows[w.id].reduce(
                                    (acc, s) => acc + (parseFloat(s.hoursWorked) || 0),
                                    0,
                                  );
                                  const dayEq = Math.round((totalH / standardHoursPerDay) * 100) / 100;
                                  const isValid = totalH <= standardHoursPerDay;

                                  return (
                                    <div className="flex items-center gap-3 pt-1">
                                      <span
                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                                          isValid
                                            ? totalH === standardHoursPerDay
                                              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                                              : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300"
                                            : "bg-destructive/10 text-destructive border-destructive/20"
                                        }`}
                                      >
                                        Total: {totalH}h ({dayEq} Day Equivalent)
                                      </span>

                                      {splitWorkerRows[w.id].length < projects.length && (
                                        <button
                                          type="button"
                                          onClick={() => handleAddWorkerSplitSlot(w.id)}
                                          className="text-xs font-semibold text-primary hover:underline"
                                        >
                                          + Add Project
                                        </button>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                            ) : (
                              /* STANDARD ATTENDANCE CONTROLS */
                              <div className="flex flex-wrap items-center gap-3">
                                <div className="flex rounded-md border bg-muted/30 p-0.5 shadow-sm">
                                  <button
                                    type="button"
                                    onClick={() => handleWorkerStatusClick(w.id, "present")}
                                    className={`rounded px-3 py-1 text-xs font-bold transition-all ${
                                      currentStatus === "present"
                                        ? "bg-emerald-600 text-white shadow"
                                        : "text-muted-foreground hover:text-emerald-600"
                                    }`}
                                  >
                                    Present
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleWorkerStatusClick(w.id, "half_day")}
                                    className={`rounded px-3 py-1 text-xs font-bold transition-all ${
                                      currentStatus === "half_day"
                                        ? "bg-amber-500 text-white shadow"
                                        : "text-muted-foreground hover:text-amber-600"
                                    }`}
                                  >
                                    Half Day
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleWorkerStatusClick(w.id, "absent")}
                                    className={`rounded px-3 py-1 text-xs font-bold transition-all ${
                                      currentStatus === "absent"
                                        ? "bg-rose-600 text-white shadow"
                                        : "text-muted-foreground hover:text-rose-600"
                                    }`}
                                  >
                                    Absent
                                  </button>
                                </div>

                                {/* Project Selector for the day */}
                                <select
                                  value={selectedProjectId}
                                  onChange={(e) =>
                                    setWorkerProjectOverrides((prev) => ({
                                      ...prev,
                                      [w.id]: e.target.value,
                                    }))
                                  }
                                  className="rounded-md border bg-background px-2.5 py-1 text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
                                >
                                  {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} {p.id === assigned?.project_id ? "(Primary)" : ""}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </td>

                          {/* Split Toggle */}
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleWorkerSplit(w.id)}
                              className={`rounded px-2.5 py-1 text-xs font-bold transition-colors ${
                                isSplit
                                  ? "bg-muted text-muted-foreground hover:bg-muted/80"
                                  : "border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
                              }`}
                            >
                              {isSplit ? "Cancel Split" : "+ Split Day"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 2. CONTRACTOR CREWS SECTION (MULTI-PROJECT ROWS) */}
          <div className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-foreground">Contractor Crews Attendance</h2>
                <p className="text-xs text-muted-foreground">
                  Record daily headcount per project for assigned contractor crews. Multi-project crews have a dedicated row for each assigned project.
                </p>
              </div>
            </div>

            {dateEligibleCrews.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                <p className="font-semibold text-foreground">No contractor crews were assigned to a project on this date.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Only contractor crews who were assigned to a project on {attendanceDate} appear in Daily Attendance. Go to the{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("crews")}
                    className="font-semibold text-primary underline"
                  >
                    Contractor Crews
                  </button>{" "}
                  tab to assign crews to projects.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Contractor Crew</th>
                      <th className="px-4 py-3">Project Assignment</th>
                      <th className="px-4 py-3 text-center">Assigned Target</th>
                      <th className="px-4 py-3 text-center">Today&apos;s Present Headcount</th>
                      <th className="px-4 py-3">Work Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {dateEligibleCrews.flatMap((c) => {
                      const effectiveAssigned = dateEffectiveCrewAssignmentsByCrewId.get(c.id) || [];

                      return effectiveAssigned.map((a, aIdx) => {
                        const key = `${c.id}:${a.project_id}`;
                        const inp = crewDailyInputs[key] || { presentCount: "", workNote: "" };

                        return (
                          <tr key={key} className="hover:bg-muted/10">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-foreground">{c.company_name}</div>
                              {effectiveAssigned.length > 1 && (
                                <span className="inline-block text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                                  Project {aIdx + 1} of {effectiveAssigned.length}
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-3">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                                {projectNameById.get(a.project_id) || "Assigned Project"}
                              </span>
                            </td>

                            <td className="px-4 py-3 text-center font-mono text-xs font-bold text-muted-foreground">
                              {a.assigned_headcount}
                            </td>

                            <td className="px-4 py-3 text-center">
                              <input
                                type="number"
                                min="0"
                                placeholder="0"
                                value={inp.presentCount}
                                onChange={(e) =>
                                  setCrewDailyInputs((prev) => ({
                                    ...prev,
                                    [key]: {
                                      ...prev[key],
                                      presentCount: e.target.value,
                                      workNote: prev[key]?.workNote || "",
                                    },
                                  }))
                                }
                                className="w-20 rounded-md border bg-background px-2 py-1 text-sm font-mono text-center outline-none focus:ring-2 focus:ring-ring"
                              />
                            </td>

                            <td className="px-4 py-3">
                              <input
                                type="text"
                                placeholder="Work note..."
                                value={inp.workNote}
                                onChange={(e) =>
                                  setCrewDailyInputs((prev) => ({
                                    ...prev,
                                    [key]: {
                                      ...prev[key],
                                      presentCount: prev[key]?.presentCount || "",
                                      workNote: e.target.value,
                                    },
                                  }))
                                }
                                className="w-full max-w-sm rounded-md border bg-background px-3 py-1 text-xs outline-none focus:ring-2 focus:ring-ring"
                              />
                            </td>
                          </tr>
                        );
                      });
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          TAB 2: MONTHLY REPORT
      ========================================================= */}
      {activeTab === "monthly" && (
        <div className="space-y-6">
          {/* Month Navigator & Subtabs */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (monthlyMonth === 1) {
                    setMonthlyMonth(12);
                    setMonthlyYear(monthlyYear - 1);
                  } else {
                    setMonthlyMonth(monthlyMonth - 1);
                  }
                }}
                className="rounded-md border px-3 py-1.5 text-xs font-bold hover:bg-muted"
              >
                &larr; Prev Month
              </button>

              <span className="font-bold text-sm min-w-32 text-center text-foreground">
                {MONTH_NAMES[monthlyMonth - 1]} {monthlyYear}
              </span>

              <button
                type="button"
                onClick={() => {
                  if (monthlyMonth === 12) {
                    setMonthlyMonth(1);
                    setMonthlyYear(monthlyYear + 1);
                  } else {
                    setMonthlyMonth(monthlyMonth + 1);
                  }
                }}
                className="rounded-md border px-3 py-1.5 text-xs font-bold hover:bg-muted"
              >
                Next Month &rarr;
              </button>
            </div>

            {/* Sub-tab toggle: Workers / Crews */}
            <div className="flex rounded-lg border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => setMonthlySubTab("workers")}
                className={`rounded-md px-4 py-1.5 text-xs font-bold transition-all ${
                  monthlySubTab === "workers"
                    ? "bg-background text-foreground shadow"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Workers History
              </button>
              <button
                type="button"
                onClick={() => setMonthlySubTab("crews")}
                className={`rounded-md px-4 py-1.5 text-xs font-bold transition-all ${
                  monthlySubTab === "crews"
                    ? "bg-background text-foreground shadow"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Contractor Crews History
              </button>
            </div>
          </div>

          {monthlyError && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive font-medium">
              {monthlyError}
            </div>
          )}

          {monthlyLoading ? (
            <div className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">
              Loading monthly attendance data...
            </div>
          ) : monthlySubTab === "workers" ? (
            /* WORKERS MONTHLY TABLE */
            <div className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <h3 className="text-base font-bold">Worker Attendance Matrix ({MONTH_NAMES[monthlyMonth - 1]})</h3>
                  <p className="text-xs text-muted-foreground">
                    Shows billed days, wage calculations, and split-day project attribution. Click <strong>View Detail</strong> on any worker for daily breakdown.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5">Worker</th>
                      <th className="px-3 py-2.5">Trade</th>
                      <th className="px-2 py-2.5 text-center">Wage/Day</th>
                      <th className="px-2 py-2.5 text-center text-emerald-600">Present</th>
                      <th className="px-2 py-2.5 text-center text-amber-600">Half</th>
                      <th className="px-2 py-2.5 text-center text-blue-600">Split</th>
                      <th className="px-2 py-2.5 text-center text-rose-600">Absent</th>
                      <th className="px-2 py-2.5 text-center font-bold">Billed Days</th>
                      <th className="px-2 py-2.5 text-right font-bold text-foreground">Wages Earned</th>
                      {/* Day 1..N columns */}
                      {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                        <th key={d} className="px-1 py-2 text-center font-mono w-6">
                          {d}
                        </th>
                      ))}
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {workerMonthlySummaries.map((w) => (
                      <tr key={w.workerId} className="hover:bg-muted/10">
                        <td className="px-3 py-2 font-semibold text-foreground">
                          {w.fullName}
                          <span className="block font-mono text-[10px] text-muted-foreground">{w.workerCode}</span>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{w.trade}</td>
                        <td className="px-2 py-2 text-center font-mono">₹{w.wagePerDay}</td>
                        <td className="px-2 py-2 text-center font-bold text-emerald-600">{w.presentDays}</td>
                        <td className="px-2 py-2 text-center font-bold text-amber-600">{w.halfDays}</td>
                        <td className="px-2 py-2 text-center font-bold text-blue-600">{w.splitDays}</td>
                        <td className="px-2 py-2 text-center font-bold text-rose-600">{w.absentDays}</td>
                        <td className="px-2 py-2 text-center font-extrabold text-foreground">{w.totalBilledDays}</td>
                        <td className="px-2 py-2 text-right font-bold text-emerald-700 dark:text-emerald-300">
                          ₹{w.wageEarned.toLocaleString()}
                        </td>

                        {/* Day 1..N cells */}
                        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                          const records = w.dailyRecords[d] || [];
                          if (records.length === 0) {
                            return (
                              <td key={d} className="px-1 py-1 text-center font-mono text-zinc-300 dark:text-zinc-700">
                                —
                              </td>
                            );
                          }
                          if (records.length > 1) {
                            // Split day
                            return (
                              <td key={d} className="px-0.5 py-1 text-center">
                                <span
                                  className="inline-block rounded px-1 py-0.5 text-[9px] font-extrabold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 cursor-pointer"
                                  title={records.map((r) => `${r.projectName}: ${r.hoursWorked}h`).join(" + ")}
                                  onClick={() => setSelectedWorkerDrilldown(w)}
                                >
                                  S
                                </span>
                              </td>
                            );
                          }
                          const r = records[0];
                          if (r.status === "present") {
                            return (
                              <td key={d} className="px-0.5 py-1 text-center font-bold text-emerald-600">
                                P
                              </td>
                            );
                          }
                          if (r.status === "half_day") {
                            return (
                              <td key={d} className="px-0.5 py-1 text-center font-bold text-amber-600">
                                ½
                              </td>
                            );
                          }
                          return (
                            <td key={d} className="px-0.5 py-1 text-center font-bold text-rose-600">
                              A
                            </td>
                          );
                        })}

                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedWorkerDrilldown(w)}
                            className="rounded px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10"
                          >
                            View Detail
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* CREWS MONTHLY TABLE */
            <div className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between border-b pb-3">
                <div>
                  <h3 className="text-base font-bold">Contractor Crew Headcount Matrix ({MONTH_NAMES[monthlyMonth - 1]})</h3>
                  <p className="text-xs text-muted-foreground">
                    Shows deployed days, total man-days, and project breakdowns. Click <strong>View Detail</strong> on any crew for daily breakdown.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5">Contractor Crew</th>
                      <th className="px-3 py-2.5">Work Scope</th>
                      <th className="px-2 py-2.5 text-center font-bold">Days Deployed</th>
                      <th className="px-2 py-2.5 text-center font-bold">Total Man-Days</th>
                      <th className="px-2 py-2.5 text-center">Avg Headcount</th>
                      {/* Day 1..N columns */}
                      {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                        <th key={d} className="px-1 py-2 text-center font-mono w-6">
                          {d}
                        </th>
                      ))}
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {crewMonthlySummaries.map((c) => (
                      <tr key={c.crewId} className="hover:bg-muted/10">
                        <td className="px-3 py-2 font-semibold text-foreground">{c.companyName}</td>
                        <td className="px-3 py-2 text-muted-foreground">{c.workScope || "—"}</td>
                        <td className="px-2 py-2 text-center font-bold">{c.daysDeployed}</td>
                        <td className="px-2 py-2 text-center font-extrabold text-emerald-700 dark:text-emerald-300">
                          {c.totalManDays}
                        </td>
                        <td className="px-2 py-2 text-center font-mono">{c.avgDailyHeadcount}</td>

                        {/* Day 1..N cells */}
                        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                          const records = c.dailyRecords[d] || [];
                          const dayHeadcount = records.reduce((acc, r) => acc + r.presentCount, 0);

                          if (dayHeadcount === 0) {
                            return (
                              <td key={d} className="px-1 py-1 text-center font-mono text-zinc-300 dark:text-zinc-700">
                                —
                              </td>
                            );
                          }

                          return (
                            <td key={d} className="px-0.5 py-1 text-center">
                              <span
                                className="inline-block rounded px-1 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 cursor-pointer"
                                title={records.map((r) => `${r.projectName}: ${r.presentCount}`).join(" + ")}
                                onClick={() => setSelectedCrewDrilldown(c)}
                              >
                                {dayHeadcount}
                              </span>
                            </td>
                          );
                        })}

                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedCrewDrilldown(c)}
                            className="rounded px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10"
                          >
                            View Detail
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* WORKER DRILLDOWN MODAL */}
          {selectedWorkerDrilldown && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-2xl rounded-xl border bg-card p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-start justify-between border-b pb-3">
                  <div>
                    <h3 className="text-lg font-bold">Worker Attendance Detail: {selectedWorkerDrilldown.fullName}</h3>
                    <p className="text-xs text-muted-foreground">
                      {selectedWorkerDrilldown.workerCode} • {selectedWorkerDrilldown.trade} • ₹
                      {selectedWorkerDrilldown.wagePerDay}/day • {MONTH_NAMES[monthlyMonth - 1]} {monthlyYear}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedWorkerDrilldown(null)}
                    className="rounded-md border p-1 text-muted-foreground hover:text-foreground"
                  >
                    ✕
                  </button>
                </div>

                {/* Project-wise Breakdown */}
                <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                  <h4 className="text-xs font-bold text-foreground">Project Allocation Breakdown:</h4>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {Object.entries(selectedWorkerDrilldown.projectBilledDays).map(([proj, days]) => (
                      <div key={proj} className="rounded-md border bg-background p-2 text-xs">
                        <div className="font-semibold text-foreground truncate">{proj}</div>
                        <div className="text-muted-foreground font-mono">
                          {days} day(s) • ₹{Math.round(days * selectedWorkerDrilldown.wagePerDay).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Daily Breakdown Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Day</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Project(s) & Hours</th>
                        <th className="px-3 py-2 text-right">Billed Fraction</th>
                        <th className="px-3 py-2 text-right">Day Wage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                        const recs = selectedWorkerDrilldown.dailyRecords[d] || [];
                        if (recs.length === 0) return null;

                        const isSplit = recs.length > 1;
                        const dayFrac = recs.reduce((acc, r) => acc + r.dayFraction, 0);

                        return (
                          <tr key={d}>
                            <td className="px-3 py-2 font-bold font-mono">{d} {MONTH_NAMES[monthlyMonth - 1].slice(0, 3)}</td>
                            <td className="px-3 py-2">
                              {isSplit ? (
                                <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                  Split Day
                                </span>
                              ) : recs[0].status === "present" ? (
                                <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                  Present
                                </span>
                              ) : recs[0].status === "half_day" ? (
                                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                  Half Day
                                </span>
                              ) : (
                                <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                                  Absent
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {recs.map((r, idx) => (
                                <div key={idx} className="font-medium text-foreground">
                                  {r.projectName} {r.hoursWorked ? `(${r.hoursWorked}h)` : ""}
                                </div>
                              ))}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold">
                              {Math.min(1.0, Math.round(dayFrac * 100) / 100)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700 dark:text-emerald-300">
                              ₹{Math.round(Math.min(1.0, dayFrac) * selectedWorkerDrilldown.wagePerDay).toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedWorkerDrilldown(null)}
                    className="rounded-md border px-4 py-2 text-xs font-semibold hover:bg-muted"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* CREW DRILLDOWN MODAL */}
          {selectedCrewDrilldown && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-2xl rounded-xl border bg-card p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-start justify-between border-b pb-3">
                  <div>
                    <h3 className="text-lg font-bold">Crew Attendance Detail: {selectedCrewDrilldown.companyName}</h3>
                    <p className="text-xs text-muted-foreground">
                      Scope: {selectedCrewDrilldown.workScope || "—"} • {MONTH_NAMES[monthlyMonth - 1]} {monthlyYear}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCrewDrilldown(null)}
                    className="rounded-md border p-1 text-muted-foreground hover:text-foreground"
                  >
                    ✕
                  </button>
                </div>

                {/* Project-wise Breakdown */}
                <div className="rounded-lg border bg-muted/20 p-3 space-y-2">
                  <h4 className="text-xs font-bold text-foreground">Project Man-Days Breakdown:</h4>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {Object.entries(selectedCrewDrilldown.projectManDays).map(([proj, manDays]) => (
                      <div key={proj} className="rounded-md border bg-background p-2 text-xs">
                        <div className="font-semibold text-foreground truncate">{proj}</div>
                        <div className="text-muted-foreground font-mono">{manDays} man-days</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Daily Breakdown Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">Day</th>
                        <th className="px-3 py-2">Project</th>
                        <th className="px-3 py-2 text-center">Headcount</th>
                        <th className="px-3 py-2">Work Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                        const recs = selectedCrewDrilldown.dailyRecords[d] || [];
                        if (recs.length === 0) return null;

                        return recs.map((r, rIdx) => (
                          <tr key={`${d}-${rIdx}`}>
                            <td className="px-3 py-2 font-bold font-mono">{d} {MONTH_NAMES[monthlyMonth - 1].slice(0, 3)}</td>
                            <td className="px-3 py-2 font-medium text-foreground">{r.projectName}</td>
                            <td className="px-3 py-2 text-center font-mono font-bold text-emerald-700 dark:text-emerald-300">
                              {r.presentCount}
                            </td>
                            <td className="px-3 py-2 text-muted-foreground">{r.workNote || "—"}</td>
                          </tr>
                        ));
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCrewDrilldown(null)}
                    className="rounded-md border px-4 py-2 text-xs font-semibold hover:bg-muted"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 3: WORKERS DIRECTORY
      ========================================================= */}
      {activeTab === "workers" && (
        <div className="space-y-6">
          {/* Top Bar */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-3">
              <input
                type="text"
                placeholder="Search workers by code, name, trade, phone, aadhaar..."
                value={workerSearch}
                onChange={(e) => setWorkerSearch(e.target.value)}
                className="w-full max-w-sm rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />

              <div className="flex rounded-md border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setWorkerFilter("all")}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    workerFilter === "all"
                      ? "bg-background shadow text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All ({workers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerFilter("assigned")}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    workerFilter === "assigned"
                      ? "bg-background shadow text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Assigned
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerFilter("unassigned")}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    workerFilter === "unassigned"
                      ? "bg-background shadow text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Unassigned
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={openAddWorkerModal}
              className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              + Add Worker
            </button>
          </div>

          {/* Workers Table */}
          <div className="rounded-xl border bg-card overflow-hidden shadow-sm">
            {filteredWorkers.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                No workers found matching your search or filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Worker Code</th>
                      <th className="px-4 py-3">Full Name</th>
                      <th className="px-4 py-3">Trade</th>
                      <th className="px-4 py-3">Wage/Day</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Masked Aadhaar</th>
                      <th className="px-4 py-3 text-center">Primary Project</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredWorkers.map((w) => {
                      const assigned = activeAssignmentByWorkerId.get(w.id);
                      const projectName = assigned ? projectNameById.get(assigned.project_id) : null;

                      return (
                        <tr key={w.id} className="hover:bg-muted/10">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-muted-foreground">
                            {w.worker_code}
                          </td>
                          <td className="px-4 py-3 font-semibold text-foreground">{w.full_name}</td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {w.trade}
                            {w.trade_category && (
                              <span className="ml-1.5 text-[11px] text-muted-foreground/80">({w.trade_category})</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">₹{w.wage_per_day}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{w.phone || "—"}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {maskAadhaar(w.aadhaar_number)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {assigned ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                                {projectName || "Assigned"}
                              </span>
                            ) : (
                              <span className="inline-block rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                                Not Assigned
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                w.status === "active"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {w.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditWorkerModal(w)}
                                className="rounded px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                              >
                                Edit
                              </button>

                              {assigned ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openAssignWorkerModal(w, assigned.project_id)}
                                    className="rounded px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                                  >
                                    Reassign
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUnassignWorkerClick(w.id)}
                                    className="rounded px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                  >
                                    Unassign
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openAssignWorkerModal(w, null)}
                                  className="rounded px-2.5 py-1 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                                >
                                  Assign
                                </button>
                              )}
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

          {/* ADD / EDIT WORKER MODAL */}
          {(showAddWorkerModal || editingWorker) && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <form
                onSubmit={handleSaveWorkerSubmit}
                className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-2xl space-y-4"
              >
                <div>
                  <h3 className="text-lg font-bold">
                    {editingWorker ? `Edit Worker (${editingWorker.worker_code})` : "Add New Worker"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {editingWorker
                      ? "Update worker details and trade information."
                      : "Create a worker at organization level. Initially created as 'Not Assigned'."}
                  </p>
                </div>

                {workerModalError && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                    {workerModalError}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 text-sm">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-medium text-xs">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ramesh Kumar"
                      value={workerFormName}
                      onChange={(e) => setWorkerFormName(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-xs">Trade *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Mason / Carpenter"
                      value={workerFormTrade}
                      onChange={(e) => setWorkerFormTrade(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-xs">Trade Category</label>
                    <input
                      type="text"
                      placeholder="e.g. Skilled / Semi-skilled"
                      value={workerFormTradeCategory}
                      onChange={(e) => setWorkerFormTradeCategory(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-xs">Wage per Day (₹) *</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      placeholder="850"
                      value={workerFormWage}
                      onChange={(e) => setWorkerFormWage(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-xs">Phone Number</label>
                    <input
                      type="tel"
                      placeholder="10 digits"
                      value={workerFormPhone}
                      onChange={(e) => setWorkerFormPhone(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-medium text-xs">Aadhaar Card Number (12 Digits)</label>
                    <input
                      type="text"
                      maxLength={14}
                      placeholder="12-digit numeric Aadhaar"
                      value={workerFormAadhaar}
                      onChange={(e) => setWorkerFormAadhaar(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring font-mono"
                    />
                  </div>

                  {editingWorker && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="font-medium text-xs">Status</label>
                      <select
                        value={workerFormStatus}
                        onChange={(e) => setWorkerFormStatus(e.target.value as "active" | "inactive")}
                        className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddWorkerModal(false);
                      setEditingWorker(null);
                    }}
                    disabled={workerModalSaving}
                    className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={workerModalSaving}
                    className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {workerModalSaving ? "Saving..." : editingWorker ? "Update Worker" : "Create Worker"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ASSIGN WORKER TO PROJECT MODAL (WITH SPLIT DAY OPTION) */}
          {assignWorkerModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm overflow-y-auto">
              <div className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-2xl space-y-4 my-8">
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    {assignWorkerModal.currentProjectId ? "Assign Worker to Project (Reassign)" : "Assign Worker to Project"}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Worker: <strong className="text-foreground">{assignWorkerModal.worker.full_name}</strong> (
                    <span className="font-mono">{assignWorkerModal.worker.worker_code}</span>) &bull; Trade: {assignWorkerModal.worker.trade}
                  </p>

                  {assignWorkerModal.currentProjectId ? (
                    <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      <strong>Reassignment Notice:</strong> This worker is currently active on{" "}
                      <strong>{projectNameById.get(assignWorkerModal.currentProjectId) || "another project"}</strong>.
                      Assigning them to a new project updates their permanent assignment while preserving all prior attendance history.
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">
                      This worker is currently <strong>Not Assigned</strong>. Assigning them establishes their permanent project assignment.
                    </p>
                  )}
                </div>

                {workerModalError && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                    {workerModalError}
                  </div>
                )}

                {/* Section 1: Permanent Target Project */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Target Project (Permanent Assignment) *
                  </label>
                  <select
                    value={selectedTargetProjectId}
                    onChange={(e) => {
                      const nextP = e.target.value;
                      setSelectedTargetProjectId(nextP);
                      setModalSplitSlots((prev) => {
                        if (prev.length === 0) return prev;
                        const copy = [...prev];
                        copy[0] = { ...copy[0], projectId: nextP };
                        return copy;
                      });
                    }}
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">-- Select Project --</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.id === assignWorkerModal.currentProjectId ? "(Current Permanent)" : ""}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-muted-foreground">
                    Sets permanent record in <code>worker_project_assignments</code>. Worker remains assigned here across working days.
                  </p>
                </div>

                {/* Section 2: Split Day Option */}
                <div className="rounded-lg border bg-muted/20 p-3.5 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id="modal-split-day-toggle"
                      checked={isSplitDayEnabled}
                      onChange={(e) => setIsSplitDayEnabled(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <div>
                      <label htmlFor="modal-split-day-toggle" className="text-xs font-bold text-foreground cursor-pointer">
                        Configure Split Day Attendance (Optional)
                      </label>
                      <p className="text-[11px] text-muted-foreground">
                        Allocate hours across multiple projects for a single working day without altering the worker&apos;s permanent project assignment.
                      </p>
                    </div>
                  </div>

                  {isSplitDayEnabled && (
                    <div className="space-y-3 pt-2.5 border-t">
                      {/* Split Date */}
                      <div className="flex items-center gap-3">
                        <label className="text-xs font-semibold text-muted-foreground whitespace-nowrap">
                          Split Date:
                        </label>
                        <input
                          type="date"
                          max={today}
                          value={splitDayDate}
                          onChange={(e) => setSplitDayDate(e.target.value)}
                          className="rounded-md border bg-background px-2.5 py-1 text-xs outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>

                      {/* Split Slots */}
                      <div className="space-y-2">
                        {modalSplitSlots.map((slot, sIdx) => (
                          <div key={sIdx} className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-muted-foreground w-16">
                              {sIdx === 0 ? "Project 1 (Base):" : `Project ${sIdx + 1}:`}
                            </span>
                            <select
                              value={slot.projectId}
                              onChange={(e) => {
                                const val = e.target.value;
                                setModalSplitSlots((prev) => {
                                  const copy = [...prev];
                                  copy[sIdx] = { ...copy[sIdx], projectId: val };
                                  return copy;
                                });
                              }}
                              className="flex-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
                            >
                              {projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} {p.id === selectedTargetProjectId ? "(Permanent Base)" : ""}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0.5"
                                max="24"
                                step="0.5"
                                value={slot.hoursWorked}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setModalSplitSlots((prev) => {
                                    const copy = [...prev];
                                    copy[sIdx] = { ...copy[sIdx], hoursWorked: val };
                                    return copy;
                                  });
                                }}
                                className="w-16 rounded-md border bg-background px-2 py-1 text-xs font-mono text-center outline-none focus:ring-2 focus:ring-ring"
                              />
                              <span className="text-xs text-muted-foreground font-semibold">hours</span>
                            </div>

                            {modalSplitSlots.length > 2 && sIdx > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setModalSplitSlots((prev) => prev.filter((_, idx) => idx !== sIdx));
                                }}
                                className="rounded px-2 py-0.5 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Summary & Add Project */}
                      {(() => {
                        const totalH = modalSplitSlots.reduce(
                          (acc, s) => acc + (parseFloat(s.hoursWorked) || 0),
                          0,
                        );
                        const dayEq = Math.round((totalH / standardHoursPerDay) * 100) / 100;
                        const isValid = totalH <= standardHoursPerDay;

                        return (
                          <div className="flex items-center justify-between pt-1">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                                isValid
                                  ? totalH === standardHoursPerDay
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                                    : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300"
                                  : "bg-destructive/10 text-destructive border-destructive/20"
                              }`}
                            >
                              Total: {totalH}h ({dayEq} Day Equivalent)
                            </span>

                            {modalSplitSlots.length < projects.length && (
                              <button
                                type="button"
                                onClick={() => {
                                  const used = new Set(modalSplitSlots.map((s) => s.projectId));
                                  const nextP = projects.find((p) => !used.has(p.id))?.id || defaultProjectId;
                                  setModalSplitSlots((prev) => [...prev, { projectId: nextP, hoursWorked: "2" }]);
                                }}
                                className="text-xs font-semibold text-primary hover:underline"
                              >
                                + Add Project
                              </button>
                            )}
                          </div>
                        );
                      })()}

                      {/* Architecture Safety Alert */}
                      <div className="rounded-md border border-blue-200 bg-blue-50/60 p-2.5 text-[11px] text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200 space-y-1">
                        <div className="font-semibold flex items-center gap-1">
                          <span>ℹ️</span> Architecture Safety Guarantee
                        </div>
                        <p>
                          Permanent assignment will remain <strong>{projectNameById.get(selectedTargetProjectId) || "Selected Project"}</strong>.
                          The split hours apply strictly to <strong>{splitDayDate}</strong> in attendance records.
                          The worker remains permanently assigned to the target project on subsequent days.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="flex justify-end gap-3 pt-2 border-t">
                  <button
                    type="button"
                    onClick={() => setAssignWorkerModal(null)}
                    disabled={workerModalSaving}
                    className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAssignWorkerSubmit}
                    disabled={workerModalSaving || !selectedTargetProjectId}
                    className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {workerModalSaving ? "Saving..." : "Confirm Assignment"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 4: CONTRACTOR CREWS DIRECTORY (MULTI-PROJECT SUPPORT)
      ========================================================= */}
      {activeTab === "crews" && (
        <div className="space-y-6">
          {/* Top Bar */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-3">
              <input
                type="text"
                placeholder="Search contractor crews by company, contact, scope, phone..."
                value={crewSearch}
                onChange={(e) => setCrewSearch(e.target.value)}
                className="w-full max-w-sm rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />

              <div className="flex rounded-md border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setCrewFilter("all")}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    crewFilter === "all"
                      ? "bg-background shadow text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All ({crews.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCrewFilter("assigned")}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    crewFilter === "assigned"
                      ? "bg-background shadow text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Assigned
                </button>
                <button
                  type="button"
                  onClick={() => setCrewFilter("unassigned")}
                  className={`rounded px-3 py-1 text-xs font-semibold ${
                    crewFilter === "unassigned"
                      ? "bg-background shadow text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Unassigned
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={openAddCrewModal}
              className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              + Add Contractor Crew
            </button>
          </div>

          {/* Crews Table */}
          <div className="rounded-xl border bg-card overflow-hidden shadow-sm">
            {filteredCrews.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                No contractor crews found matching your search or filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Company Name</th>
                      <th className="px-4 py-3">Contact Person</th>
                      <th className="px-4 py-3">Contact Phone</th>
                      <th className="px-4 py-3">Default Work Scope</th>
                      <th className="px-4 py-3">Active Project Assignments</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredCrews.map((c) => {
                      const activeAssigned = crewAssignmentsByCrewId.get(c.id) || [];
                      const hasAssignments = activeAssigned.length > 0 || Boolean(c.project_id);

                      return (
                        <tr key={c.id} className="hover:bg-muted/10">
                          <td className="px-4 py-3 font-semibold text-foreground">{c.company_name}</td>
                          <td className="px-4 py-3 text-muted-foreground">{c.contact_person || "—"}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {c.contact_phone || "—"}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{c.default_work_scope || "—"}</td>

                          {/* Multi-Project Assignments Badges */}
                          <td className="px-4 py-3">
                            {activeAssigned.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {activeAssigned.map((a) => (
                                  <span
                                    key={a.id}
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                                  >
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                                    {projectNameById.get(a.project_id) || "Project"} ({a.assigned_headcount})
                                  </span>
                                ))}
                              </div>
                            ) : c.project_id ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                                {projectNameById.get(c.project_id) || "Project"} ({c.contracted_headcount || 0})
                              </span>
                            ) : (
                              <span className="inline-block rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                                Not Assigned
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-center">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                c.status === "active"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditCrewModal(c)}
                                className="rounded px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => openAssignCrewModal(c)}
                                className={`rounded px-2.5 py-1 text-xs font-semibold ${
                                  hasAssignments
                                    ? "text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                                    : "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                                }`}
                              >
                                {hasAssignments ? "Assign Projects" : "Assign"}
                              </button>

                              {hasAssignments && (
                                <button
                                  type="button"
                                  onClick={() => handleUnassignCrewClick(c.id)}
                                  className="rounded px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                >
                                  Unassign
                                </button>
                              )}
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

          {/* ADD / EDIT CREW MODAL */}
          {(showAddCrewModal || editingCrew) && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <form
                onSubmit={handleSaveCrewSubmit}
                className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-2xl space-y-4"
              >
                <div>
                  <h3 className="text-lg font-bold">
                    {editingCrew ? `Edit Contractor Crew (${editingCrew.company_name})` : "Add Contractor Crew"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {editingCrew
                      ? "Update contractor crew details and scope."
                      : "Create a crew at organization level. Headcount and projects will be configured via Assign."}
                  </p>
                </div>

                {crewModalError && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                    {crewModalError}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 text-sm">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-medium text-xs">Company Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ABC Construction"
                      value={crewFormCompany}
                      onChange={(e) => setCrewFormCompany(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-xs">Contact Person</label>
                    <input
                      type="text"
                      placeholder="e.g. Ramesh Kumar"
                      value={crewFormContactPerson}
                      onChange={(e) => setCrewFormContactPerson(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-xs">Contact Phone</label>
                    <input
                      type="tel"
                      placeholder="10 digits"
                      value={crewFormContactPhone}
                      onChange={(e) => setCrewFormContactPhone(e.target.value)}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="font-medium text-xs">Default Work Scope</label>
                    <textarea
                      placeholder="e.g. Masonry, brickwork, and plastering"
                      rows={2}
                      value={crewFormWorkScope}
                      onChange={(e) => setCrewFormWorkScope(e.target.value)}
                      className="w-full resize-none rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  {editingCrew && (
                    <div className="space-y-1 sm:col-span-2">
                      <label className="font-medium text-xs">Status</label>
                      <select
                        value={crewFormStatus}
                        onChange={(e) =>
                          setCrewFormStatus(e.target.value as "active" | "completed" | "terminated")
                        }
                        className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="active">Active</option>
                        <option value="completed">Completed</option>
                        <option value="terminated">Terminated</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddCrewModal(false);
                      setEditingCrew(null);
                    }}
                    disabled={crewModalSaving}
                    className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={crewModalSaving}
                    className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {crewModalSaving ? "Saving..." : editingCrew ? "Update Crew" : "Create Crew"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* DYNAMIC MULTI-PROJECT CREW ASSIGNMENT MODAL */}
          {assignCrewModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-xl rounded-xl border bg-card p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
                <div>
                  <h3 className="text-lg font-bold">Assign Crew to Projects</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Contractor Crew: <strong className="text-foreground">{assignCrewModal.crew.company_name}</strong>
                  </p>
                </div>

                {/* Question: How many projects should this crew be assigned to? */}
                <div className="space-y-2 rounded-lg border bg-muted/20 p-4">
                  <label className="text-xs font-bold text-foreground block">
                    How many projects should this crew be assigned to?
                  </label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {Array.from({ length: Math.min(projects.length, 5) }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleSelectProjectCount(n)}
                        className={`h-9 w-9 rounded-lg text-sm font-bold transition-all ${
                          assignProjectCount === n
                            ? "bg-primary text-primary-foreground shadow"
                            : "border bg-background text-foreground hover:bg-muted"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground pt-1">
                    Select a number from 1 to {Math.min(projects.length, 5)} active projects in your organization.
                  </p>
                </div>

                {crewModalError && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive font-medium">
                    {crewModalError}
                  </div>
                )}

                {/* Project Assignment Slots */}
                <div className="space-y-3">
                  {crewAssignmentSlots.map((slot, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border bg-card p-3.5 space-y-2 shadow-sm relative"
                    >
                      <span className="text-xs font-bold text-muted-foreground">
                        Project {idx + 1} Assignment:
                      </span>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Select Project *
                          </label>
                          <select
                            value={slot.projectId}
                            onChange={(e) =>
                              handleUpdateAssignmentSlot(idx, "projectId", e.target.value)
                            }
                            className="w-full rounded-md border bg-background px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
                          >
                            {projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Assigned Headcount *
                          </label>
                          <input
                            type="number"
                            min="0"
                            required
                            placeholder="e.g. 12"
                            value={slot.assignedHeadcount}
                            onChange={(e) =>
                              handleUpdateAssignmentSlot(idx, "assignedHeadcount", e.target.value)
                            }
                            className="w-full rounded-md border bg-background px-3 py-2 text-xs font-mono outline-none focus:ring-2 focus:ring-ring"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                  <strong>Historical Preservation:</strong> Reassigning a crew updates its current project assignments. All historical attendance recorded for previous dates and projects remains permanently preserved.
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t">
                  <button
                    type="button"
                    onClick={() => setAssignCrewModal(null)}
                    disabled={crewModalSaving}
                    className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCrewAssignmentSubmit}
                    disabled={crewModalSaving}
                    className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {crewModalSaving ? "Saving..." : "Save Project Assignments"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
