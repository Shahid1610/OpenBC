import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ErrorBanner } from "@/components/ui/error-banner";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import CommonAttendanceDashboard, {
  type Project,
  type Worker,
  type Assignment,
  type Crew,
  type WorkerAttendanceRecord,
  type CrewAttendanceRecord,
} from "./common-attendance-dashboard";
import { type CrewProjectAssignment } from "./actions";

export default async function CommonAttendancePage() {
  const supabase = await createClient();

  /* ---------------------------------------------------------
     1. AUTH
  --------------------------------------------------------- */
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  /* ---------------------------------------------------------
     2. OWNER MEMBERSHIP
  --------------------------------------------------------- */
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

  let projects: Project[] = [];
  let workers: Worker[] = [];
  let assignments: Assignment[] = [];
  let crews: Crew[] = [];
  let crewAssignments: CrewProjectAssignment[] = [];
  let today = "";
  let initialWorkerAttendance: WorkerAttendanceRecord[] = [];
  let initialCrewAttendance: CrewAttendanceRecord[] = [];
  let standardHoursPerDay = 8;

  try {
  /* ---------------------------------------------------------
     3. ORGANIZATION PROJECTS
  --------------------------------------------------------- */
  const { data: projectsResult, error: projectsError } = await supabase
    .from("projects")
    .select("id, name, organization_id")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  if (projectsError) {
    throw new Error(friendlyDbError(projectsError, "Failed to load projects."));
  }

  projects = (projectsResult ?? []) as Project[];

  /* ---------------------------------------------------------
     4. ALL ORGANIZATION WORKERS
  --------------------------------------------------------- */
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

  workers = (workersResult ?? []) as Worker[];

  const workerIds = workers.map((w) => w.id);

  /* ---------------------------------------------------------
     5. WORKER ASSIGNMENTS (ACTIVE & HISTORICAL)
  --------------------------------------------------------- */
  if (workerIds.length > 0) {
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
      .in("worker_id", workerIds)
      .order("assigned_at", { ascending: false });

    if (assignmentsError) {
      throw new Error(friendlyDbError(assignmentsError, "Failed to load worker assignments."));
    }

    assignments = (allAssignments ?? []) as Assignment[];
  }

  /* ---------------------------------------------------------
     6. ORGANIZATION CONTRACTOR CREWS
  --------------------------------------------------------- */
  const { data: crewsResult, error: crewsError } = await supabase
    .from("contractor_crews")
    .select(
      `
        id,
        organization_id,
        project_id,
        company_name,
        contact_person,
        contact_phone,
        contracted_headcount,
        default_work_scope,
        status
      `,
    )
    .eq("organization_id", organizationId)
    .order("company_name", { ascending: true });

  if (crewsError) {
    throw new Error(friendlyDbError(crewsError, "Failed to load contractor crews."));
  }

  crews = (crewsResult ?? []) as Crew[];

  const crewIds = crews.map((c) => c.id);

  /* ---------------------------------------------------------
     7. CREW PROJECT ASSIGNMENTS (ACTIVE & HISTORICAL MULTI-PROJECT)
  --------------------------------------------------------- */
  try {
    const { data: ccpaData, error: ccpaError } = await supabase
      .from("contractor_crew_project_assignments")
      .select(
        `
          id,
          crew_id,
          project_id,
          assigned_headcount,
          is_active,
          assigned_at,
          unassigned_at,
          project:projects(id, name)
        `,
      )
      .eq("organization_id", organizationId)
      .order("assigned_at", { ascending: false });

    if (!ccpaError && ccpaData) {
      crewAssignments = ccpaData as unknown as CrewProjectAssignment[];
    }
  } catch {
    // If table not yet migrated, will fallback below
  }

  // Fallback: If no crew assignments loaded from ccpa table but contractor_crews has project_id, synthesize
  if (crewAssignments.length === 0 && crews) {
    for (const c of crews) {
      if (c.project_id) {
        crewAssignments.push({
          id: `fallback-${c.id}`,
          crew_id: c.id,
          project_id: c.project_id,
          assigned_headcount: c.contracted_headcount || 0,
          is_active: true,
          assigned_at: new Date().toISOString(),
          unassigned_at: null,
          project: projects.find((p) => p.id === c.project_id) || null,
        });
      }
    }
  }

  /* ---------------------------------------------------------
     8. LABOUR SETTINGS
  --------------------------------------------------------- */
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

  /* ---------------------------------------------------------
     9. TODAY'S INITIAL ATTENDANCE
  --------------------------------------------------------- */
  try {
    today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    const now = new Date();
    today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  if (workerIds.length > 0) {
    const { data: wa, error: waError } = await supabase
      .from("worker_attendance")
      .select(
        `
          id,
          worker_id,
          project_id,
          attendance_date,
          status,
          hours_worked
        `,
      )
      .in("worker_id", workerIds)
      .eq("attendance_date", today);

    if (waError) {
      throw new Error(friendlyDbError(waError, "Failed to load today's worker attendance."));
    }

    initialWorkerAttendance = (wa ?? []) as WorkerAttendanceRecord[];
  }

  if (crewIds.length > 0) {
    const { data: ca, error: caError } = await supabase
      .from("contractor_crew_attendance")
      .select(
        `
          id,
          crew_id,
          project_id,
          attendance_date,
          present_count,
          work_note
        `,
      )
      .in("crew_id", crewIds)
      .eq("attendance_date", today);

    if (caError) {
      throw new Error(friendlyDbError(caError, "Failed to load today's crew attendance."));
    }

    initialCrewAttendance = (ca ?? []) as CrewAttendanceRecord[];
  }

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

  return (
    <CommonAttendanceDashboard
      projects={projects}
      workers={workers}
      assignments={assignments}
      crews={crews}
      initialCrewAssignments={crewAssignments}
      initialAttendanceDate={today}
      initialWorkerAttendance={initialWorkerAttendance}
      initialCrewAttendance={initialCrewAttendance}
      standardHoursPerDay={standardHoursPerDay}
    />
  );
}
