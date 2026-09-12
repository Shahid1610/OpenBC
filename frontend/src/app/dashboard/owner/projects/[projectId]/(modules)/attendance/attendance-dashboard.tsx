"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import WorkerCreateForm, { type WorkerData } from "./worker-create-form";
import CrewCreateForm, { type CrewData } from "./crew-create-form";
import DailyAttendanceForm from "./daily-attendance-form";
import MonthlyAttendanceHistory from "./monthly-attendance-history";
import { unassignWorkerFromProject } from "./actions";
import { assignWorkerToProject } from "./assignment-actions";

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
  unassigned_at: string | null;
};

export type Project = {
  id: string;
  organization_id: string;
  name: string;
};

export type Crew = {
  id: string;
  project_id: string | null;
  company_name: string;
  contact_person: string | null;
  contact_phone: string | null;
  contracted_headcount: number;
  default_work_scope: string | null;
  status: "active" | "completed" | "terminated";
};

type Attendance = {
  id: string;
  worker_id: string;
  project_id: string;
  phase_id: string | null;
  attendance_date: string;
  status: "present" | "absent" | "half_day";
  hours_worked: number | null;
  overtime_hours: number;
  marked_by: string | null;
};

type Phase = {
  id: string;
  name: string;
};

type CrewProjectAssignment = {
  crew_id: string;
  project_id: string;
  assigned_headcount: number;
  is_active: boolean;
  assigned_at: string;
  unassigned_at: string | null;
};

type AttendanceDashboardProps = {
  project: Project;
  projectId: string;
  organizationId: string;
  workers: Worker[];
  assignments: Assignment[];
  projects: Project[];
  crews: Crew[];
  crewAssignments?: CrewProjectAssignment[];
  existingAttendance: Attendance[];
  initialAttendanceDate: string;
  phases?: Phase[];
  standardHoursPerDay?: number;
};

function maskAadhaar(aadhaar?: string | null): string {
  if (!aadhaar) return "—";
  const clean = aadhaar.replace(/[\s-]/g, "");
  if (clean.length === 12) {
    return `XXXX XXXX ${clean.slice(-4)}`;
  }
  return clean.length >= 4 ? `XXXX ${clean.slice(-4)}` : clean;
}

export default function AttendanceDashboard({
  project,
  projectId,
  workers,
  assignments,
  projects,
  crews,
  crewAssignments = [],
  initialAttendanceDate,
  standardHoursPerDay = 8,
}: AttendanceDashboardProps) {
  const router = useRouter();

  // 4 Top-level Tabs: Daily Attendance is the default!
  const [activeTab, setActiveTab] = useState<
    "daily" | "monthly" | "workers" | "crews"
  >("daily");

  // Worker Management Modals & State
  const [showAddWorkerModal, setShowAddWorkerModal] = useState(false);
  const [editingWorker, setEditingWorker] = useState<WorkerData | null>(null);
  const [reassignConfirmTarget, setReassignConfirmTarget] = useState<{
    worker: Worker;
    fromProjectName: string;
  } | null>(null);

  const [workerSearch, setWorkerSearch] = useState("");
  const [workerFilter, setWorkerFilter] = useState<"all" | "assigned">("all");
  const [unassigningWorkerId, setUnassigningWorkerId] = useState<string | null>(null);
  const [assigningWorkerId, setAssigningWorkerId] = useState<string | null>(null);
  const [workerActionError, setWorkerActionError] = useState("");

  // Crew Management Modals & State
  const [showAddCrewModal, setShowAddCrewModal] = useState(false);
  const [editingCrew, setEditingCrew] = useState<CrewData | null>(null);
  const [crewSearch, setCrewSearch] = useState("");

  // Map of active assignment by workerId (one active project assignment at a time)
  const assignmentByWorkerId = useMemo(() => {
    const map = new Map<string, Assignment>();
    for (const a of assignments) {
      if (a.is_active) {
        map.set(a.worker_id, a);
      }
    }
    return map;
  }, [assignments]);

  // Map of projectName by projectId
  const projectNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      map.set(p.id, p.name);
    }
    return map;
  }, [projects]);

  // Direct Workers assigned to this project (used by Daily Attendance)
  const assignedWorkers = useMemo(() => {
    return workers.filter((w) => {
      const a = assignmentByWorkerId.get(w.id);
      return a && a.project_id === projectId && w.status === "active";
    });
  }, [workers, assignmentByWorkerId, projectId]);

  // Filtered workers for the Worker Management view
  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      const a = assignmentByWorkerId.get(w.id);
      const isAssignedToThisProject = a && a.project_id === projectId;
      if (workerFilter === "assigned" && !isAssignedToThisProject) return false;

      if (!workerSearch.trim()) return true;
      const q = workerSearch.toLowerCase();
      return (
        w.full_name.toLowerCase().includes(q) ||
        w.worker_code.toLowerCase().includes(q) ||
        w.trade.toLowerCase().includes(q) ||
        (w.phone && w.phone.includes(q)) ||
        (w.aadhaar_number && w.aadhaar_number.includes(q))
      );
    });
  }, [workers, assignmentByWorkerId, projectId, workerFilter, workerSearch]);

  // Filtered crews for Crew Management view
  const filteredCrews = useMemo(() => {
    if (!crewSearch.trim()) return crews;
    const q = crewSearch.toLowerCase();
    return crews.filter(
      (c) =>
        c.company_name.toLowerCase().includes(q) ||
        (c.contact_person && c.contact_person.toLowerCase().includes(q)) ||
        (c.default_work_scope && c.default_work_scope.toLowerCase().includes(q))
    );
  }, [crews, crewSearch]);

  // Assign Worker handler (called for unassigned workers, or upon confirmation for reassignment)
  async function handleAssignWorker(workerId: string) {
    setAssigningWorkerId(workerId);
    setWorkerActionError("");
    try {
      const res = await assignWorkerToProject(projectId, workerId);
      if (!res.success) {
        setWorkerActionError(res.error || "Failed to assign worker.");
      } else {
        router.refresh();
      }
    } catch (err: unknown) {
      setWorkerActionError(err instanceof Error ? err.message : "Failed to assign worker.");
    } finally {
      setAssigningWorkerId(null);
    }
  }

  // Unassign Worker handler
  async function handleUnassignWorker(workerId: string) {
    setUnassigningWorkerId(workerId);
    setWorkerActionError("");
    try {
      await unassignWorkerFromProject(projectId, workerId);
      router.refresh();
    } catch (err: unknown) {
      setWorkerActionError(err instanceof Error ? err.message : "Failed to unassign worker.");
    } finally {
      setUnassigningWorkerId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* =========================================================
          MODULE NAVIGATION TABS
      ========================================================= */}
      <div className="flex border-b">
        <nav className="flex space-x-6">
          <button
            type="button"
            onClick={() => setActiveTab("daily")}
            className={`border-b-2 py-3 px-1 text-sm font-semibold transition-colors ${
              activeTab === "daily"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            }`}
          >
            Daily Attendance
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("monthly")}
            className={`border-b-2 py-3 px-1 text-sm font-semibold transition-colors ${
              activeTab === "monthly"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            }`}
          >
            Monthly History
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("workers")}
            className={`border-b-2 py-3 px-1 text-sm font-semibold transition-colors ${
              activeTab === "workers"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            }`}
          >
            Workers ({workers.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("crews")}
            className={`border-b-2 py-3 px-1 text-sm font-semibold transition-colors ${
              activeTab === "crews"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            }`}
          >
            Contractor Crews ({crews.length})
          </button>
        </nav>
      </div>

      {/* =========================================================
          TAB 1: COMMON DAILY ATTENDANCE (DEFAULT)
      ========================================================= */}
      {activeTab === "daily" && (
        <DailyAttendanceForm
          projectId={projectId}
          workers={assignedWorkers}
          allWorkers={workers}
          assignments={assignments}
          crews={crews}
          crewAssignments={crewAssignments}
          initialAttendanceDate={initialAttendanceDate}
          standardHoursPerDay={standardHoursPerDay}
          onNavigateToWorkers={() => setActiveTab("workers")}
          onNavigateToCrews={() => setActiveTab("crews")}
        />
      )}

      {/* =========================================================
          TAB 2: MONTHLY ATTENDANCE HISTORY
      ========================================================= */}
      {activeTab === "monthly" && (
        <MonthlyAttendanceHistory projectId={projectId} />
      )}

      {/* =========================================================
          TAB 3: SEPARATE WORKER MANAGEMENT
      ========================================================= */}
      {activeTab === "workers" && (
        <div className="space-y-6">
          {/* Top Bar: Search, Filters, and Add Worker Button (Assign Worker button removed per requirement) */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Search Input */}
            <div className="flex flex-1 items-center gap-3">
              <input
                type="text"
                placeholder="Search workers by name, code, trade, phone..."
                value={workerSearch}
                onChange={(e) => setWorkerSearch(e.target.value)}
                className="w-full max-w-sm rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />

              {/* Filter */}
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
                  Assigned ({assignedWorkers.length})
                </button>
              </div>
            </div>

            {/* Actions: Add Worker button only */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowAddWorkerModal(true)}
                className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                + Add Worker
              </button>
            </div>
          </div>

          {workerActionError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {workerActionError}
            </div>
          )}

          {/* Add Worker Inline Modal / Form */}
          {showAddWorkerModal && (
            <div className="rounded-xl border bg-muted/10 p-4">
              <WorkerCreateForm
                projectId={projectId}
                onSuccess={() => {
                  setShowAddWorkerModal(false);
                  router.refresh();
                }}
                onCancel={() => setShowAddWorkerModal(false)}
              />
            </div>
          )}

          {/* Edit Worker Inline Modal / Form */}
          {editingWorker && (
            <div className="rounded-xl border bg-muted/10 p-4">
              <WorkerCreateForm
                projectId={projectId}
                worker={editingWorker}
                onSuccess={() => {
                  setEditingWorker(null);
                  router.refresh();
                }}
                onCancel={() => setEditingWorker(null)}
              />
            </div>
          )}

          {/* Reassignment Confirmation Dialog */}
          {reassignConfirmTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-2xl space-y-4">
                <div>
                  <h3 className="text-lg font-bold">Confirm Reassignment</h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    <strong className="text-foreground">{reassignConfirmTarget.worker.full_name}</strong> (
                    <span className="font-mono">{reassignConfirmTarget.worker.worker_code}</span>) is currently assigned to{" "}
                    <strong className="text-foreground">{reassignConfirmTarget.fromProjectName}</strong>.
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Assign <strong className="text-foreground">{reassignConfirmTarget.worker.full_name}</strong> to{" "}
                    <strong className="text-foreground">{project.name}</strong> instead?
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setReassignConfirmTarget(null)}
                    disabled={assigningWorkerId === reassignConfirmTarget.worker.id}
                    className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const workerId = reassignConfirmTarget.worker.id;
                      setReassignConfirmTarget(null);
                      await handleAssignWorker(workerId);
                    }}
                    disabled={assigningWorkerId === reassignConfirmTarget.worker.id}
                    className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {assigningWorkerId === reassignConfirmTarget.worker.id ? "Assigning..." : `Assign to ${project.name}`}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Workers Table */}
          <div className="rounded-xl border bg-card overflow-hidden">
            {filteredWorkers.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                No workers found matching your filter or search.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Worker Code</th>
                      <th className="px-4 py-3">Full Name</th>
                      <th className="px-4 py-3">Trade</th>
                      <th className="px-4 py-3 text-right">Wage/Day</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Aadhaar (Masked)</th>
                      <th className="px-4 py-3 text-center">Project Assignment</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredWorkers.map((w) => {
                      const assignment = assignmentByWorkerId.get(w.id);
                      const isAssignedToThisProject = assignment && assignment.project_id === projectId;
                      const assignedProjectName =
                        assignment && assignment.project_id !== projectId
                          ? projectNameById.get(assignment.project_id) || "another project"
                          : null;

                      return (
                        <tr key={w.id} className="hover:bg-muted/20">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                            {w.worker_code}
                          </td>
                          <td className="px-4 py-3 font-medium">{w.full_name}</td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {w.trade}
                            {w.trade_category && (
                              <span className="ml-1 text-xs opacity-75">
                                ({w.trade_category})
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">₹{w.wage_per_day.toFixed(2)}</td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {w.phone || "—"}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {maskAadhaar(w.aadhaar_number)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {isAssignedToThisProject ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                                Assigned to this project
                              </span>
                            ) : assignedProjectName ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
                                Assigned to {assignedProjectName}
                              </span>
                            ) : (
                              <span className="inline-block px-2.5 py-0.5 text-xs text-muted-foreground">
                                Not assigned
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
                                onClick={() => setEditingWorker(w)}
                                className="rounded px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                              >
                                Edit
                              </button>

                              {isAssignedToThisProject ? (
                                <button
                                  type="button"
                                  onClick={() => handleUnassignWorker(w.id)}
                                  disabled={unassigningWorkerId === w.id}
                                  className="rounded px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
                                >
                                  {unassigningWorkerId === w.id ? "..." : "Unassign"}
                                </button>
                              ) : assignedProjectName ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReassignConfirmTarget({
                                      worker: w,
                                      fromProjectName: assignedProjectName,
                                    })
                                  }
                                  disabled={assigningWorkerId === w.id}
                                  className="rounded px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
                                >
                                  Assign
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleAssignWorker(w.id)}
                                  disabled={assigningWorkerId === w.id}
                                  className="rounded px-2.5 py-1 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 disabled:opacity-50"
                                >
                                  {assigningWorkerId === w.id ? "..." : "Assign"}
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
        </div>
      )}

      {/* =========================================================
          TAB 4: SEPARATE CONTRACTOR CREW MANAGEMENT
      ========================================================= */}
      {activeTab === "crews" && (
        <div className="space-y-6">
          {/* Top Bar: Search and Add Crew Button */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              placeholder="Search crews by company, contact, or scope..."
              value={crewSearch}
              onChange={(e) => setCrewSearch(e.target.value)}
              className="w-full max-w-sm rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />

            <button
              type="button"
              onClick={() => setShowAddCrewModal(true)}
              className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              + Add Contractor Crew
            </button>
          </div>

          {/* Add Crew Inline Modal / Form */}
          {showAddCrewModal && (
            <div className="rounded-xl border bg-muted/10 p-4">
              <CrewCreateForm
                projectId={projectId}
                onSuccess={() => {
                  setShowAddCrewModal(false);
                  router.refresh();
                }}
                onCancel={() => setShowAddCrewModal(false)}
              />
            </div>
          )}

          {/* Edit Crew Inline Modal / Form */}
          {editingCrew && (
            <div className="rounded-xl border bg-muted/10 p-4">
              <CrewCreateForm
                projectId={projectId}
                crew={editingCrew}
                onSuccess={() => {
                  setEditingCrew(null);
                  router.refresh();
                }}
                onCancel={() => setEditingCrew(null)}
              />
            </div>
          )}

          {/* Crews Table */}
          <div className="rounded-xl border bg-card overflow-hidden">
            {filteredCrews.length === 0 ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                No contractor crews registered for this project yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Company Name</th>
                      <th className="px-4 py-3">Contact Person</th>
                      <th className="px-4 py-3">Contact Phone</th>
                      <th className="px-4 py-3 text-center">Contracted Headcount</th>
                      <th className="px-4 py-3">Default Work Scope</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredCrews.map((c) => (
                      <tr key={c.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-semibold">{c.company_name}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {c.contact_person || "—"}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                          {c.contact_phone || "—"}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold">
                          {c.contracted_headcount}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {c.default_work_scope || "—"}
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
                          <button
                            type="button"
                            onClick={() => setEditingCrew(c)}
                            className="rounded px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
