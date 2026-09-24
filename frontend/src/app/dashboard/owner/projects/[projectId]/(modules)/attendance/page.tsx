import { redirect, notFound } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { ErrorBanner } from "@/components/ui/error-banner";
import { friendlyDbError } from "@/lib/server/friendly-errors";

import AttendanceDashboard, {
  type Worker,
  type Project,
  type Assignment,
  type Crew,
} from "./attendance-dashboard";

type PageProps = {
  params: Promise<{
    projectId: string;
  }>;
};

export default async function AttendancePage({ params }: PageProps) {
  const { projectId } = await params;

  const supabase = await createClient();

  /*
   * ---------------------------------------------------------
   * AUTH
   * ---------------------------------------------------------
   */

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  /*
   * ---------------------------------------------------------
   * OWNER MEMBERSHIP
   * ---------------------------------------------------------
   */

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .maybeSingle();

  if (membershipError || !membership) {
    redirect("/dashboard");
  }

  const organizationId = membership.organization_id;

  /*
   * ---------------------------------------------------------
   * PROJECT
   * ---------------------------------------------------------
   */

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select(
      `
          id,
          organization_id,
          name
        `,
    )
    .eq("id", projectId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (projectError) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load attendance">
          {friendlyDbError(projectError, "Failed to load the project.")}
        </ErrorBanner>
      </div>
    );
  }

  if (!project) {
    notFound();
  }

  let workers: Worker[] = [];
  let assignments: Assignment[] = [];
  let projects: Project[] = [];
  let crews: Crew[] = [];
  let assignedRows: Array<{
    crew_id: string;
    project_id: string;
    assigned_headcount: number;
    is_active: boolean;
    assigned_at: string;
    unassigned_at: string | null;
    crew: unknown;
  }> = [];
  let existingAttendance: Array<{
    id: string;
    worker_id: string;
    project_id: string;
    phase_id: string | null;
    attendance_date: string;
    status: "present" | "absent" | "half_day";
    hours_worked: number | null;
    overtime_hours: number;
    marked_by: string | null;
  }> = [];
  let today = "";
  let phases: Array<{ id: string; name: string }> = [];
  let standardHoursPerDay = 8;

  try {
  /*
   * ---------------------------------------------------------
   * ALL ORGANIZATION WORKERS
   *
   * Workers are organization-wide.
   * They are not created separately for every project.
   * ---------------------------------------------------------
   */

  const { data: workersResult, error: workersError } = await supabase
    .from("workers")
    .select(
      `
          id,
          organization_id,
          worker_code,
          full_name,
          trade,
          trade_category,
          wage_per_day,
          phone,
          aadhaar_number,
          status
        `,
    )
    .eq("organization_id", organizationId)
    .order("full_name", { ascending: true });

  if (workersError) {
    throw new Error(friendlyDbError(workersError, "Failed to load workers."));
  }

  workers = workersResult ?? [];

  /*
   * ---------------------------------------------------------
   * ACTIVE WORKER ASSIGNMENTS ACROSS PROJECTS
   *
   * A worker can only have one active project assignment at a time.
   * Loading all active assignments allows the UI to display:
   * "Assigned to this project", "Assigned to Project A", or "Not assigned".
   * ---------------------------------------------------------
   */

  const orgWorkerIds = workers.map((w) => w.id);

  if (orgWorkerIds.length > 0) {
    const { data: allAssignments, error: assignmentsError } = await supabase
      .from("worker_project_assignments")
      .select(
        `
            id,
            worker_id,
            project_id,
            is_active,
            assigned_at,
            unassigned_at
          `,
      )
      .in("worker_id", orgWorkerIds)
      .order("assigned_at", { ascending: false });

    if (assignmentsError) {
      throw new Error(
        friendlyDbError(assignmentsError, "Failed to load worker assignments."),
      );
    }

    assignments = (allAssignments ?? []) as Assignment[];
  }

  /*
   * ---------------------------------------------------------
   * ALL ORGANIZATION PROJECTS
   *
   * Attendance can be changed to another project for a
   * particular day.
   * ---------------------------------------------------------
   */

  const { data: projectsResult, error: projectsError } = await supabase
    .from("projects")
    .select(
      `
          id,
          organization_id,
          name
        `,
    )
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  if (projectsError) {
    throw new Error(friendlyDbError(projectsError, "Failed to load projects."));
  }

  projects = projectsResult ?? [];

  /*
   * ---------------------------------------------------------
   * CONTRACTOR CREWS
   *
   * Load active & historical assignments for this project as well as direct crews.
   * Headcount is project-specific (from contractor_crew_project_assignments).
   * ---------------------------------------------------------
   */

  const { data: assignedRowsResult } = await supabase
    .from("contractor_crew_project_assignments")
    .select(`
      crew_id,
      project_id,
      assigned_headcount,
      is_active,
      assigned_at,
      unassigned_at,
      crew:contractor_crews(
        id,
        project_id,
        company_name,
        contact_person,
        contact_phone,
        default_work_scope,
        status
      )
    `)
    .eq("project_id", projectId)
    .order("assigned_at", { ascending: false });

  assignedRows = assignedRowsResult ?? [];

  const { data: directCrews } = await supabase
    .from("contractor_crews")
    .select(`
      id,
      project_id,
      company_name,
      contact_person,
      contact_phone,
      contracted_headcount,
      default_work_scope,
      status
    `)
    .eq("project_id", projectId)
    .order("company_name", { ascending: true });

  const crewMap = new Map<
    string,
    {
      id: string;
      project_id: string | null;
      company_name: string;
      contact_person: string | null;
      contact_phone: string | null;
      contracted_headcount: number;
      default_work_scope: string | null;
      status: "active" | "completed" | "terminated";
    }
  >();

  for (const c of directCrews ?? []) {
    crewMap.set(c.id, {
      ...c,
      status: c.status as "active" | "completed" | "terminated",
    });
  }

  for (const a of assignedRows ?? []) {
    const c = a.crew as unknown as {
      id: string;
      project_id: string | null;
      company_name: string;
      contact_person: string | null;
      contact_phone: string | null;
      default_work_scope: string | null;
      status: "active" | "completed" | "terminated";
    } | null;
    if (c) {
      crewMap.set(c.id, {
        ...c,
        contracted_headcount: a.assigned_headcount,
        status: c.status as "active" | "completed" | "terminated",
      });
    }
  }

  crews = Array.from(crewMap.values()).sort((a, b) =>
    a.company_name.localeCompare(b.company_name),
  );

  /*
   * ---------------------------------------------------------
   * TODAY
   *
   * This is only the initial date.
   *
   * The client-side attendance form can call
   * getDailyAttendance() when < or > is pressed.
   * ---------------------------------------------------------
   */

  today = new Date().toISOString().slice(0, 10);

  /*
   * ---------------------------------------------------------
   * INITIAL ATTENDANCE
   *
   * We load today's records server-side so the page does
   * not initially show an empty form if attendance already
   * exists.
   *
   * We query by worker/date, not only current project,
   * because attendance project can differ from permanent
   * assignment.
   * ---------------------------------------------------------
   */

  const activeWorkerIds = [
    ...new Set(
      assignments
        .filter((a) => a.project_id === projectId)
        .map((assignment) => assignment.worker_id)
        .filter(Boolean),
    ),
  ];

  if (activeWorkerIds.length > 0) {
    const { data: attendance, error: attendanceError } = await supabase
      .from("worker_attendance")
      .select(
        `
            id,
            worker_id,
            project_id,
            phase_id,
            attendance_date,
            status,
            hours_worked,
            overtime_hours,
            marked_by
          `,
      )
      .in("worker_id", activeWorkerIds)
      .eq("attendance_date", today);

    if (attendanceError) {
      throw new Error(
        friendlyDbError(attendanceError, "Failed to load today's attendance."),
      );
    }

    existingAttendance = attendance ?? [];
  }

  /*
   * ---------------------------------------------------------
   * PROJECT PHASES
   * ---------------------------------------------------------
   */

  const { data: phasesResult } = await supabase
    .from("phases")
    .select("id, name")
    .eq("project_id", projectId)
    .order("name", { ascending: true });

  phases = phasesResult ?? [];

  /*
   * ---------------------------------------------------------
   * LABOUR SETTINGS
   * ---------------------------------------------------------
   */

  const { data: labourSettings } = await supabase
    .from("organization_labour_settings")
    .select("standard_hours_per_day")
    .eq("organization_id", organizationId)
    .maybeSingle();

  standardHoursPerDay =
    typeof labourSettings?.standard_hours_per_day === "number" &&
    labourSettings.standard_hours_per_day > 0
      ? labourSettings.standard_hours_per_day
      : 8;

  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load attendance">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  /*
   * ---------------------------------------------------------
   * PASS EVERYTHING TO ATTENDANCE DASHBOARD
   * ---------------------------------------------------------
   */

  return (
    <AttendanceDashboard
      project={project}
      projectId={projectId}
      organizationId={organizationId}
      workers={workers}
      assignments={assignments}
      projects={projects}
      crews={crews}
      crewAssignments={assignedRows.map((r) => ({
        crew_id: r.crew_id,
        project_id: r.project_id,
        assigned_headcount: r.assigned_headcount,
        is_active: r.is_active,
        assigned_at: r.assigned_at,
        unassigned_at: r.unassigned_at,
      }))}
      existingAttendance={existingAttendance}
      initialAttendanceDate={today}
      phases={phases}
      standardHoursPerDay={standardHoursPerDay}
    />
  );
}
