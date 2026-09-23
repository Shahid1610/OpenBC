"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";

type AttendanceStatus = "present" | "absent" | "half_day";

export type CreateWorkerInput = {
  fullName: string;
  trade: string;
  tradeCategory?: string;
  wagePerDay: number;
  phone?: string;
  aadhaarNumber?: string;
};

export type UpdateWorkerInput = {
  id: string;
  fullName: string;
  trade: string;
  tradeCategory?: string;
  wagePerDay: number;
  phone?: string;
  aadhaarNumber?: string;
  status: "active" | "inactive";
};

export type SaveAttendanceRow = {
  workerId: string;
  projectId: string;
  status: AttendanceStatus;
  hoursWorked?: number | null;
  overtimeHours?: number;
};

function isValidDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function getTodayCalendarDate(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
}

function isFutureAttendanceDate(dateString: string): boolean {
  const istToday = getTodayCalendarDate();

  const localNow = new Date();
  const localToday = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, "0")}-${String(localNow.getDate()).padStart(2, "0")}`;

  const currentToday = istToday > localToday ? istToday : localToday;

  return dateString > currentToday;
}

function normalizeOptionalText(value?: string) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function normalizeAadhaar(value?: string | null): string | null {
  if (!value) return null;
  const stripped = value.replace(/[\s-]/g, "").trim();
  if (!stripped) return null;
  if (!/^\d{12}$/.test(stripped)) {
    throw new Error("Aadhaar number must be exactly 12 digits.");
  }
  return stripped;
}

function handleWorkerDbError(error: { message: string }): never {
  const msg = error.message.toLowerCase();
  if (msg.includes("uq_workers_org_phone") || (msg.includes("unique") && msg.includes("phone"))) {
    throw new Error("A worker with this phone number already exists in your organization.");
  }
  if (msg.includes("uq_workers_org_aadhaar") || (msg.includes("unique") && msg.includes("aadhaar"))) {
    throw new Error("A worker with this Aadhaar number already exists in your organization.");
  }
  if (msg.includes("chk_workers_aadhaar_format")) {
    throw new Error("Aadhaar number must be exactly 12 digits.");
  }
  throw new Error(friendlyDbError(error, "Worker operation failed."));
}

async function getOwnerContext(projectId?: string) {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("You must be logged in.");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .maybeSingle();

  if (membershipError) {
    throw new Error(
      friendlyDbError(membershipError, "Failed to verify organization membership."),
    );
  }

  if (!membership) {
    throw new Error("Only organization owners can perform this action.");
  }

  if (!projectId) {
    return {
      supabase,
      user,
      organizationId: membership.organization_id,
    };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, organization_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError) {
    throw new Error(friendlyDbError(projectError, "Failed to verify project."));
  }

  if (!project) {
    throw new Error("Project not found.");
  }

  if (project.organization_id !== membership.organization_id) {
    throw new Error("You do not have access to this project.");
  }

  return {
    supabase,
    user,
    organizationId: membership.organization_id,
    project,
  };
}

/**
 * Generate the next worker code.
 *
 * Example:
 * W001
 * W002
 * W003
 */
async function generateNextWorkerCode(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
) {
  const { data, error } = await supabase
    .from("workers")
    .select("worker_code")
    .eq("organization_id", organizationId)
    .like("worker_code", "W%");

  if (error) {
    throw new Error(friendlyDbError(error, "Failed to generate worker code."));
  }

  let highestNumber = 0;

  for (const row of data ?? []) {
    const code = row.worker_code?.trim();

    if (!code) continue;

    const match = /^W(\d+)$/.exec(code);

    if (!match) continue;

    const number = Number(match[1]);

    if (Number.isFinite(number) && number > highestNumber) {
      highestNumber = number;
    }
  }

  return `W${String(highestNumber + 1).padStart(3, "0")}`;
}

/**
 * Create a worker.
 *
 * Worker code is generated by the server.
 * User does NOT enter the code manually.
 */
export async function createWorker(
  projectId: string,
  input: CreateWorkerInput,
) {
  const { supabase, user, organizationId } = await getOwnerContext(projectId);

  const fullName = input.fullName.trim();
  const trade = input.trade.trim();
  const tradeCategory = normalizeOptionalText(input.tradeCategory);
  const phone = normalizeOptionalText(input.phone);
  const aadhaarNumber = normalizeAadhaar(input.aadhaarNumber);

  if (!fullName) {
    throw new Error("Worker name is required.");
  }

  if (!trade) {
    throw new Error("Trade is required.");
  }

  if (!Number.isFinite(input.wagePerDay) || input.wagePerDay < 0) {
    throw new Error("Wage per day must be 0 or greater.");
  }

  const workerCode = await generateNextWorkerCode(supabase, organizationId);

  const { data: worker, error } = await supabase
    .from("workers")
    .insert({
      organization_id: organizationId,
      worker_code: workerCode,
      full_name: fullName,
      trade,
      trade_category: tradeCategory,
      wage_per_day: input.wagePerDay,
      phone,
      aadhaar_number: aadhaarNumber,
      status: "active",
      created_by: user.id,
    })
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
    .single();

  if (error || !worker) {
    handleWorkerDbError(error || { message: "Failed to create worker." });
  }

  // Automatically assign the created worker to the current project
  const today = new Date().toISOString().slice(0, 10);
  const { error: assignError } = await supabase
    .from("worker_project_assignments")
    .insert({
      worker_id: worker.id,
      project_id: projectId,
      is_active: true,
      assigned_at: today,
      unassigned_at: null,
    });

  if (assignError) {
    // Rollback created worker if assignment fails
    await supabase.from("workers").delete().eq("id", worker.id);
    throw new Error(friendlyDbError(assignError, "Failed to assign worker to project."));
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/attendance`);
  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    worker,
  };
}

/**
 * Update an existing worker.
 */
export async function updateWorker(
  projectId: string,
  input: UpdateWorkerInput,
) {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  const fullName = input.fullName.trim();
  const trade = input.trade.trim();
  const tradeCategory = normalizeOptionalText(input.tradeCategory);
  const phone = normalizeOptionalText(input.phone);
  const aadhaarNumber = normalizeAadhaar(input.aadhaarNumber);

  if (!fullName) {
    throw new Error("Worker name is required.");
  }

  if (!trade) {
    throw new Error("Trade is required.");
  }

  if (!Number.isFinite(input.wagePerDay) || input.wagePerDay < 0) {
    throw new Error("Wage per day must be 0 or greater.");
  }

  const { data: existingWorker, error: verifyError } = await supabase
    .from("workers")
    .select("id, organization_id")
    .eq("id", input.id)
    .maybeSingle();

  if (verifyError || !existingWorker) {
    throw new Error("Worker not found.");
  }

  if (existingWorker.organization_id !== organizationId) {
    throw new Error("Worker does not belong to your organization.");
  }

  const { data: worker, error } = await supabase
    .from("workers")
    .update({
      full_name: fullName,
      trade,
      trade_category: tradeCategory,
      wage_per_day: input.wagePerDay,
      phone,
      aadhaar_number: aadhaarNumber,
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id)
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
    .single();

  if (error) {
    handleWorkerDbError(error);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/attendance`);
  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    worker,
  };
}

/**
 * Assign a worker to a project.
 *
 * This is the worker's permanent/current project assignment.
 * It does NOT create attendance.
 */
export async function assignWorkerToProject(
  projectId: string,
  workerId: string,
) {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  const { data: worker, error: workerError } = await supabase
    .from("workers")
    .select("id, organization_id, status")
    .eq("id", workerId)
    .maybeSingle();

  if (workerError) {
    throw new Error(friendlyDbError(workerError, "Failed to verify worker."));
  }

  if (!worker) {
    throw new Error("Worker not found.");
  }

  if (worker.organization_id !== organizationId) {
    throw new Error("Worker does not belong to your organization.");
  }

  if (worker.status !== "active") {
    throw new Error("Only active workers can be assigned.");
  }

  const { data: currentActiveAssignment, error: assignmentCheckError } =
    await supabase
      .from("worker_project_assignments")
      .select("id, project_id, is_active")
      .eq("worker_id", workerId)
      .eq("is_active", true)
      .maybeSingle();

  if (assignmentCheckError) {
    throw new Error(
      friendlyDbError(assignmentCheckError, "Failed to check assignment."),
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  if (currentActiveAssignment) {
    if (currentActiveAssignment.project_id === projectId) {
      return {
        success: true,
        message: "Worker is already assigned to this project.",
      };
    }

    // Worker is actively assigned to another project -> atomically reassign
    // 1. Deactivate old assignment
    const { error: deactError } = await supabase
      .from("worker_project_assignments")
      .update({
        is_active: false,
        unassigned_at: today,
      })
      .eq("id", currentActiveAssignment.id);

    if (deactError) {
      throw new Error(friendlyDbError(deactError, "Failed to unassign worker from previous project."));
    }

    // 2. Insert new active assignment to this project
    const { error: insertError } = await supabase
      .from("worker_project_assignments")
      .insert({
        worker_id: workerId,
        project_id: projectId,
        is_active: true,
        assigned_at: today,
        unassigned_at: null,
      });

    if (insertError) {
      // Rollback deactivation on failure to prevent losing assignment state
      await supabase
        .from("worker_project_assignments")
        .update({
          is_active: true,
          unassigned_at: null,
        })
        .eq("id", currentActiveAssignment.id);

      throw new Error(friendlyDbError(insertError, "Failed to assign worker."));
    }

    revalidatePath(`/dashboard/owner/projects/${projectId}/attendance`);
    revalidatePath(`/dashboard/owner/projects/${currentActiveAssignment.project_id}/attendance`);
    revalidatePath("/dashboard/owner/attendance");

    return {
      success: true,
      message: "Worker reassigned successfully.",
    };
  }

  // Worker has no active assignment -> insert new active assignment
  const { error: insertError } = await supabase
    .from("worker_project_assignments")
    .insert({
      worker_id: workerId,
      project_id: projectId,
      is_active: true,
      assigned_at: today,
      unassigned_at: null,
    });

  if (insertError) {
    throw new Error(friendlyDbError(insertError, "Failed to assign worker."));
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/attendance`);
  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    message: "Worker assigned successfully.",
  };
}

/**
 * Remove an active worker assignment.
 *
 * This does not delete attendance history.
 */
export async function unassignWorkerFromProject(
  projectId: string,
  workerId: string,
) {
  const { supabase } = await getOwnerContext(projectId);

  const today = new Date().toISOString().slice(0, 10);

  const { error } = await supabase
    .from("worker_project_assignments")
    .update({
      is_active: false,
      unassigned_at: today,
    })
    .eq("worker_id", workerId)
    .eq("project_id", projectId)
    .eq("is_active", true);

  if (error) {
    throw new Error(friendlyDbError(error, "Failed to unassign worker."));
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/attendance`);
  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
  };
}

/**
 * Get attendance for a particular date.
 *
 * IMPORTANT:
 * The attendance project is NOT required to equal
 * the worker's permanent assignment.
 *
 * Example:
 *
 * Arun permanent assignment -> Project A
 * Attendance on 2026-09-06 -> Project B
 *
 * This is allowed.
 */
export async function getDailyAttendance(
  projectId: string,
  attendanceDate: string,
) {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  if (!isValidDate(attendanceDate)) {
    throw new Error("Invalid attendance date.");
  }

  if (isFutureAttendanceDate(attendanceDate)) {
    throw new Error("Attendance cannot be recorded for future dates.");
  }

  /*
   * First get all active workers assigned to the current
   * attendance/project page.
   */
  const { data: assignments, error: assignmentError } = await supabase
    .from("worker_project_assignments")
    .select("worker_id")
    .eq("project_id", projectId)
    .eq("is_active", true);

  if (assignmentError) {
    throw new Error(
      friendlyDbError(assignmentError, "Failed to load worker assignments."),
    );
  }

  const workerIds = [
    ...new Set((assignments ?? []).map((row) => row.worker_id).filter(Boolean)),
  ];

  /*
   * If there are no assigned workers, return empty data.
   */
  if (workerIds.length === 0) {
    return {
      success: true,
      attendanceDate,
      attendance: [],
    };
  }

  /*
   * Verify workers belong to the same organization.
   */
  const { data: workers, error: workersError } = await supabase
    .from("workers")
    .select("id, organization_id")
    .in("id", workerIds)
    .eq("organization_id", organizationId);

  if (workersError) {
    throw new Error(friendlyDbError(workersError, "Failed to verify workers."));
  }

  const validWorkerIds = (workers ?? []).map((worker) => worker.id);

  if (validWorkerIds.length === 0) {
    return {
      success: true,
      attendanceDate,
      attendance: [],
    };
  }

  /*
   * IMPORTANT:
   *
   * We query attendance by worker + date across the
   * organization, not only projectId.
   *
   * Why?
   *
   * The worker's attendance project can be changed
   * for that particular day.
   */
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
    .in("worker_id", validWorkerIds)
    .eq("attendance_date", attendanceDate);

  if (attendanceError) {
    throw new Error(friendlyDbError(attendanceError, "Failed to load attendance."));
  }

  return {
    success: true,
    attendanceDate,
    attendance: attendance ?? [],
  };
}

/**
 * Save attendance for multiple workers for one day.
 *
 * Attendance project may differ from permanent worker assignment.
 *
 * This function handles:
 *
 * 1. No existing attendance -> INSERT
 * 2. One existing attendance -> UPDATE that record
 *
 * If multiple project attendance records already exist for
 * the same worker/date, we stop instead of silently creating
 * more ambiguity.
 */
export async function saveDailyAttendance(input: {
  projectId: string;
  attendanceDate: string;
  rows: SaveAttendanceRow[];
}) {
  const { supabase, user, organizationId } = await getOwnerContext(
    input.projectId,
  );

  if (!isValidDate(input.attendanceDate)) {
    throw new Error("Invalid attendance date.");
  }

  if (isFutureAttendanceDate(input.attendanceDate)) {
    throw new Error("Attendance cannot be recorded for future dates.");
  }

  if (!Array.isArray(input.rows)) {
    throw new Error("Invalid attendance rows.");
  }

  if (input.rows.length === 0) {
    return {
      success: true,
      message: "Nothing to save.",
    };
  }

  /*
   * Verify all worker IDs are unique in this request.
   */
  const workerIds = input.rows.map((row) => row.workerId);

  const uniqueWorkerIds = [...new Set(workerIds)];

  if (uniqueWorkerIds.length !== workerIds.length) {
    throw new Error(
      "The same worker appears more than once in the attendance form.",
    );
  }

  /*
   * Verify workers belong to this organization.
   */
  const { data: workers, error: workersError } = await supabase
    .from("workers")
    .select("id, organization_id, status")
    .in("id", uniqueWorkerIds);

  if (workersError) {
    throw new Error(friendlyDbError(workersError, "Failed to verify workers."));
  }

  if ((workers ?? []).length !== uniqueWorkerIds.length) {
    throw new Error("One or more workers could not be found.");
  }

  for (const worker of workers ?? []) {
    if (worker.organization_id !== organizationId) {
      throw new Error("A worker does not belong to your organization.");
    }

    if (worker.status !== "active") {
      throw new Error("Inactive workers cannot have new attendance marked.");
    }
  }

  /*
   * Verify every attendance project belongs to this organization.
   */
  const projectIds = [...new Set(input.rows.map((row) => row.projectId))];

  const { data: projects, error: projectsError } = await supabase
    .from("projects")
    .select("id, organization_id")
    .in("id", projectIds);

  if (projectsError) {
    throw new Error(
      friendlyDbError(projectsError, "Failed to verify attendance projects."),
    );
  }

  if ((projects ?? []).length !== projectIds.length) {
    throw new Error(
      "One or more selected attendance projects could not be found.",
    );
  }

  for (const project of projects ?? []) {
    if (project.organization_id !== organizationId) {
      throw new Error(
        "Attendance project does not belong to your organization.",
      );
    }
  }

  /*
   * Load existing attendance for these workers/date.
   *
   * We intentionally load across all projects because the UI
   * allows changing the project for a particular attendance day.
   */
  const { data: existingRows, error: existingError } = await supabase
    .from("worker_attendance")
    .select(
      `
          id,
          worker_id,
          project_id,
          attendance_date
        `,
    )
    .in("worker_id", uniqueWorkerIds)
    .eq("attendance_date", input.attendanceDate);

  if (existingError) {
    throw new Error(
      friendlyDbError(existingError, "Failed to load existing attendance."),
    );
  }

  const existingByWorker = new Map<
    string,
    {
      id: string;
      worker_id: string;
      project_id: string;
      attendance_date: string;
    }[]
  >();

  for (const row of existingRows ?? []) {
    const list = existingByWorker.get(row.worker_id) ?? [];

    list.push(row);

    existingByWorker.set(row.worker_id, list);
  }

  for (const row of input.rows) {
    const hoursWorked =
      row.hoursWorked === null ||
      row.hoursWorked === undefined ||
      Number.isNaN(Number(row.hoursWorked))
        ? null
        : Number(row.hoursWorked);

    const overtimeHours =
      Number.isFinite(Number(row.overtimeHours)) &&
      Number(row.overtimeHours) >= 0
        ? Number(row.overtimeHours)
        : 0;

    if (hoursWorked !== null && (hoursWorked < 0 || hoursWorked > 24)) {
      throw new Error(`Invalid hours worked for worker ${row.workerId}.`);
    }

    if (overtimeHours > 24) {
      throw new Error(`Invalid overtime hours for worker ${row.workerId}.`);
    }

    if (
      row.status !== "present" &&
      row.status !== "absent" &&
      row.status !== "half_day"
    ) {
      throw new Error(`Invalid attendance status for worker ${row.workerId}.`);
    }

    const existing = existingByWorker.get(row.workerId) ?? [];

    /*
     * Existing attendance for this worker/date.
     */
    if (existing.length === 1) {
      const existingAttendance = existing[0];

      const { error: updateError } = await supabase
        .from("worker_attendance")
        .update({
          project_id: row.projectId,
          status: row.status,
          hours_worked: hoursWorked,
          overtime_hours: overtimeHours,
          marked_by: user.id,
        })
        .eq("id", existingAttendance.id);

      if (updateError) {
        throw new Error(friendlyDbError(updateError, "Failed to update attendance."));
      }

      continue;
    }

    /*
     * Multiple attendance projects already exist for this worker/date.
     *
     * We do not silently modify one of them because that could destroy
     * legitimate multi-project attendance history.
     */
    if (existing.length > 1) {
      throw new Error(
        `Worker ${row.workerId} has multiple project attendance records for ${input.attendanceDate}. Use the multi-project attendance option to edit this worker's records.`,
      );
    }

    /*
     * No attendance exists -> INSERT.
     */
    const { error: insertError } = await supabase
      .from("worker_attendance")
      .insert({
        worker_id: row.workerId,
        project_id: row.projectId,
        attendance_date: input.attendanceDate,
        status: row.status,
        hours_worked: hoursWorked,
        overtime_hours: overtimeHours,
        marked_by: user.id,
      });

    if (insertError) {
      throw new Error(friendlyDbError(insertError, "Failed to save attendance."));
    }
  }

  revalidatePath(`/dashboard/owner/projects/${input.projectId}/attendance`);
  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    message: "Attendance saved successfully.",
  };
}

export type WorkerMonthlySummary = {
  workerId: string;
  workerCode: string;
  fullName: string;
  trade: string;
  wagePerDay: number;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  totalBilledDays: number;
  wageEarned: number;
  dailyStatus: Record<number, "present" | "half_day" | "absent">;
};

export async function getMonthlyWorkerAttendance(
  projectId: string,
  year: number,
  month: number,
) {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new Error("Invalid year.");
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Invalid month.");
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  // 1. Get active workers assigned to this project
  const { data: assignments, error: assignmentError } = await supabase
    .from("worker_project_assignments")
    .select("worker_id")
    .eq("project_id", projectId)
    .eq("is_active", true);

  if (assignmentError) {
    throw new Error(friendlyDbError(assignmentError, "Failed to load assignments."));
  }

  const workerIds = [
    ...new Set((assignments ?? []).map((row) => row.worker_id).filter(Boolean)),
  ];

  if (workerIds.length === 0) {
    return {
      success: true,
      year,
      month,
      daysInMonth,
      summaries: [],
    };
  }

  // 2. Load worker details
  const { data: workers, error: workersError } = await supabase
    .from("workers")
    .select(
      `
        id,
        worker_code,
        full_name,
        trade,
        wage_per_day
      `,
    )
    .in("id", workerIds)
    .eq("organization_id", organizationId)
    .order("full_name", { ascending: true });

  if (workersError) {
    throw new Error(friendlyDbError(workersError, "Failed to load workers."));
  }

  // 3. Load attendance records for the month
  const { data: attendanceRecords, error: attendanceError } = await supabase
    .from("worker_attendance")
    .select(
      `
        worker_id,
        attendance_date,
        status
      `,
    )
    .in("worker_id", workerIds)
    .gte("attendance_date", startDate)
    .lte("attendance_date", endDate);

  if (attendanceError) {
    throw new Error(friendlyDbError(attendanceError, "Failed to load attendance."));
  }

  // Group attendance by worker_id and date
  const recordsByWorker = new Map<string, Map<number, "present" | "half_day" | "absent">>();
  for (const rec of attendanceRecords ?? []) {
    const day = parseInt(rec.attendance_date.slice(8, 10), 10);
    if (!recordsByWorker.has(rec.worker_id)) {
      recordsByWorker.set(rec.worker_id, new Map());
    }
    recordsByWorker.get(rec.worker_id)!.set(day, rec.status as "present" | "half_day" | "absent");
  }

  const summaries: WorkerMonthlySummary[] = (workers ?? []).map((w) => {
    const dayMap = recordsByWorker.get(w.id) ?? new Map();
    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    const dailyStatus: Record<number, "present" | "half_day" | "absent"> = {};

    dayMap.forEach((status, day) => {
      dailyStatus[day] = status;
      if (status === "present") presentDays++;
      else if (status === "half_day") halfDays++;
      else if (status === "absent") absentDays++;
    });

    const totalBilledDays = presentDays + (halfDays * 0.5);
    const wageEarned = Math.round(totalBilledDays * Number(w.wage_per_day || 0) * 100) / 100;

    return {
      workerId: w.id,
      workerCode: w.worker_code,
      fullName: w.full_name,
      trade: w.trade,
      wagePerDay: Number(w.wage_per_day || 0),
      presentDays,
      halfDays,
      absentDays,
      totalBilledDays,
      wageEarned,
      dailyStatus,
    };
  });

  return {
    success: true,
    year,
    month,
    daysInMonth,
    summaries,
  };
}
