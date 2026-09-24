"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";

export type AttendanceStatus = "present" | "absent" | "half_day";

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

export type CreateCrewInput = {
  companyName: string;
  contactPerson?: string;
  contactPhone?: string;
  defaultWorkScope?: string;
  projectId?: string | null;
};

export type UpdateCrewInput = {
  id: string;
  companyName: string;
  contactPerson?: string;
  contactPhone?: string;
  defaultWorkScope?: string;
  status: "active" | "completed" | "terminated";
};

export type CrewProjectAssignmentInput = {
  projectId: string;
  assignedHeadcount: number;
};

export type CrewProjectAssignment = {
  id: string;
  crew_id: string;
  project_id: string;
  assigned_headcount: number;
  is_active: boolean;
  assigned_at: string;
  unassigned_at?: string | null;
  project?: { id: string; name: string } | null;
};

export type SaveWorkerDailyRow = {
  workerId: string;
  projectId: string;
  status: AttendanceStatus;
  hoursWorked?: number | null;
};

export type SaveCrewDailyRow = {
  crewId: string;
  projectId: string;
  presentCount: number;
  workNote?: string | null;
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

async function getOwnerContext() {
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

  if (membershipError || !membership) {
    throw new Error("Only organization owners can perform this action.");
  }

  return {
    supabase,
    user,
    organizationId: membership.organization_id,
  };
}

/**
 * Generate the next worker code (e.g. W001, W002)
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
 * Create a worker from Common Attendance.
 * Starts as "Not Assigned" (no insertion into worker_project_assignments).
 */
export async function createCommonWorker(input: CreateWorkerInput) {
  const { supabase, user, organizationId } = await getOwnerContext();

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
    .select()
    .single();

  if (error || !worker) {
    handleWorkerDbError(error || { message: "Failed to create worker." });
  }

  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    worker,
  };
}

/**
 * Update worker details from Common Attendance.
 */
export async function updateCommonWorker(input: UpdateWorkerInput) {
  const { supabase, organizationId } = await getOwnerContext();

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
    .select()
    .single();

  if (error) {
    handleWorkerDbError(error);
  }

  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    worker,
  };
}

/**
 * Assign or reassign a worker to a project.
 * Enforces one active project assignment at a time.
 */
export async function assignCommonWorker(workerId: string, targetProjectId: string) {
  const { supabase, organizationId } = await getOwnerContext();

  const { data: worker, error: workerError } = await supabase
    .from("workers")
    .select("id, organization_id, status")
    .eq("id", workerId)
    .maybeSingle();

  if (workerError || !worker) {
    throw new Error("Worker not found.");
  }

  if (worker.organization_id !== organizationId) {
    throw new Error("Worker does not belong to your organization.");
  }

  if (worker.status !== "active") {
    throw new Error("Only active workers can be assigned.");
  }

  // Verify target project
  const { data: targetProject, error: projectError } = await supabase
    .from("projects")
    .select("id, name, organization_id")
    .eq("id", targetProjectId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (projectError || !targetProject) {
    throw new Error("Target project not found in your organization.");
  }

  // Check current active assignment
  const { data: currentActive, error: assignmentError } = await supabase
    .from("worker_project_assignments")
    .select("id, project_id, is_active")
    .eq("worker_id", workerId)
    .eq("is_active", true)
    .maybeSingle();

  if (assignmentError) {
    throw new Error(friendlyDbError(assignmentError, "Failed to check existing assignment."));
  }

  const today = getTodayCalendarDate();

  if (currentActive) {
    if (currentActive.project_id === targetProjectId) {
      return {
        success: true,
        message: "Worker is already assigned to this project.",
      };
    }

    // Reassign: deactivate old assignment
    const { error: deactError } = await supabase
      .from("worker_project_assignments")
      .update({
        is_active: false,
        unassigned_at: today,
      })
      .eq("id", currentActive.id);

    if (deactError) {
      throw new Error(friendlyDbError(deactError, "Failed to unassign worker from current project."));
    }

    // Insert new assignment
    const { error: insertError } = await supabase
      .from("worker_project_assignments")
      .insert({
        worker_id: workerId,
        project_id: targetProjectId,
        is_active: true,
        assigned_at: today,
        unassigned_at: null,
      });

    if (insertError) {
      // Rollback
      await supabase
        .from("worker_project_assignments")
        .update({
          is_active: true,
          unassigned_at: null,
        })
        .eq("id", currentActive.id);

      throw new Error(friendlyDbError(insertError, "Failed to assign worker."));
    }

    revalidatePath("/dashboard/owner/attendance");
    revalidatePath(`/dashboard/owner/projects/${targetProjectId}/attendance`);
    revalidatePath(`/dashboard/owner/projects/${currentActive.project_id}/attendance`);

    const { data: updatedAssignments } = await supabase
      .from("worker_project_assignments")
      .select("id, worker_id, project_id, is_active, assigned_at, unassigned_at")
      .eq("worker_id", workerId)
      .order("assigned_at", { ascending: false });

    return {
      success: true,
      message: `Worker reassigned to ${targetProject.name} successfully.`,
      assignments: updatedAssignments ?? [],
    };
  }

  // No active assignment -> insert new
  const { error: insertError } = await supabase
    .from("worker_project_assignments")
    .insert({
      worker_id: workerId,
      project_id: targetProjectId,
      is_active: true,
      assigned_at: today,
      unassigned_at: null,
    });

  if (insertError) {
    throw new Error(friendlyDbError(insertError, "Failed to assign worker."));
  }

  revalidatePath("/dashboard/owner/attendance");
  revalidatePath(`/dashboard/owner/projects/${targetProjectId}/attendance`);

  const { data: updatedAssignments } = await supabase
    .from("worker_project_assignments")
    .select("id, worker_id, project_id, is_active, assigned_at, unassigned_at")
    .eq("worker_id", workerId)
    .order("assigned_at", { ascending: false });

  return {
    success: true,
    message: `Worker assigned to ${targetProject.name} successfully.`,
    assignments: updatedAssignments ?? [],
  };
}

/**
 * Unassign worker from their currently assigned project.
 */
export async function unassignCommonWorker(workerId: string) {
  const { supabase, organizationId } = await getOwnerContext();

  const { data: worker, error: workerError } = await supabase
    .from("workers")
    .select("id, organization_id")
    .eq("id", workerId)
    .maybeSingle();

  if (workerError || !worker || worker.organization_id !== organizationId) {
    throw new Error("Worker not found.");
  }

  const today = getTodayCalendarDate();

  const { data: activeAssignment } = await supabase
    .from("worker_project_assignments")
    .select("id, project_id")
    .eq("worker_id", workerId)
    .eq("is_active", true)
    .maybeSingle();

  if (!activeAssignment) {
    return {
      success: true,
      message: "Worker is not currently assigned to any project.",
    };
  }

  const { error } = await supabase
    .from("worker_project_assignments")
    .update({
      is_active: false,
      unassigned_at: today,
    })
    .eq("id", activeAssignment.id);

  if (error) {
    throw new Error(friendlyDbError(error, "Failed to unassign worker."));
  }

  revalidatePath("/dashboard/owner/attendance");
  revalidatePath(`/dashboard/owner/projects/${activeAssignment.project_id}/attendance`);

  const { data: updatedAssignments } = await supabase
    .from("worker_project_assignments")
    .select("id, worker_id, project_id, is_active, assigned_at, unassigned_at")
    .eq("worker_id", workerId)
    .order("assigned_at", { ascending: false });

  return {
    success: true,
    message: "Worker unassigned successfully.",
    assignments: updatedAssignments ?? [],
  };
}

/**
 * Create contractor crew at organization level.
 * Can be created "Not Assigned" (project_id = null) or assigned to a project.
 * Does NOT require or accept contracted_headcount from UI (stored as 0).
 */
export async function createCommonCrew(input: CreateCrewInput) {
  const { supabase, organizationId } = await getOwnerContext();

  const companyName = input.companyName.trim();
  const contactPerson = normalizeOptionalText(input.contactPerson);
  const contactPhone = normalizeOptionalText(input.contactPhone);
  const defaultWorkScope = normalizeOptionalText(input.defaultWorkScope);

  if (!companyName) {
    throw new Error("Company name is required.");
  }

  let targetProjectId: string | null = null;
  if (input.projectId) {
    const { data: proj, error: projError } = await supabase
      .from("projects")
      .select("id")
      .eq("id", input.projectId)
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (projError || !proj) {
      throw new Error("Selected project does not belong to your organization.");
    }
    targetProjectId = proj.id;
  }

  const { data: crew, error: insertError } = await supabase
    .from("contractor_crews")
    .insert({
      organization_id: organizationId,
      project_id: targetProjectId,
      company_name: companyName,
      contact_person: contactPerson,
      contact_phone: contactPhone,
      contracted_headcount: 0,
      default_work_scope: defaultWorkScope,
      status: "active",
    })
    .select()
    .single();

  if (insertError) {
    if (
      insertError.message.includes("uq_contractor_crews_project_company") ||
      (insertError.message.includes("unique") && insertError.message.includes("company_name"))
    ) {
      throw new Error("A contractor crew with this company name already exists for this project.");
    }
    throw new Error(friendlyDbError(insertError, "Failed to create crew."));
  }

  // Also create initial assignment record if project was provided
  if (targetProjectId && crew) {
    try {
      await supabase.from("contractor_crew_project_assignments").insert({
        organization_id: organizationId,
        crew_id: crew.id,
        project_id: targetProjectId,
        assigned_headcount: 0,
        is_active: true,
        assigned_at: new Date().toISOString(),
      });
    } catch {
      // Non-fatal if table not yet migrated
    }
  }

  revalidatePath("/dashboard/owner/attendance");
  if (targetProjectId) {
    revalidatePath(`/dashboard/owner/projects/${targetProjectId}/attendance`);
  }

  return {
    success: true,
    crew,
  };
}

/**
 * Update contractor crew details.
 */
export async function updateCommonCrew(input: UpdateCrewInput) {
  const { supabase, organizationId } = await getOwnerContext();

  const companyName = input.companyName.trim();
  const contactPerson = normalizeOptionalText(input.contactPerson);
  const contactPhone = normalizeOptionalText(input.contactPhone);
  const defaultWorkScope = normalizeOptionalText(input.defaultWorkScope);

  if (!companyName) {
    throw new Error("Company name is required.");
  }

  const { data: existingCrew, error: checkError } = await supabase
    .from("contractor_crews")
    .select("id, organization_id, project_id")
    .eq("id", input.id)
    .maybeSingle();

  if (checkError || !existingCrew) {
    throw new Error("Contractor crew not found.");
  }

  if (existingCrew.organization_id !== organizationId) {
    throw new Error("Crew does not belong to your organization.");
  }

  const { data: crew, error: updateError } = await supabase
    .from("contractor_crews")
    .update({
      company_name: companyName,
      contact_person: contactPerson,
      contact_phone: contactPhone,
      default_work_scope: defaultWorkScope,
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id)
    .select()
    .single();

  if (updateError) {
    if (
      updateError.message.includes("uq_contractor_crews_project_company") ||
      (updateError.message.includes("unique") && updateError.message.includes("company_name"))
    ) {
      throw new Error("A contractor crew with this company name already exists for this project.");
    }
    throw new Error(friendlyDbError(updateError, "Failed to update crew."));
  }

  revalidatePath("/dashboard/owner/attendance");
  if (existingCrew.project_id) {
    revalidatePath(`/dashboard/owner/projects/${existingCrew.project_id}/attendance`);
  }

  return {
    success: true,
    crew,
  };
}

/**
 * Assign or reassign a crew to a project (Single-project legacy/compat helper).
 */
export async function assignCommonCrew(crewId: string, targetProjectId: string) {
  return assignCrewToProjectsAction(crewId, [{ projectId: targetProjectId, assignedHeadcount: 0 }]);
}

/**
 * Unassign a crew from all projects (Legacy/compat helper).
 */
export async function unassignCommonCrew(crewId: string) {
  return unassignCrewAllProjectsAction(crewId);
}

/**
 * Multi-project contractor crew assignment.
 * Supports assigning a crew to 1..N projects with independent headcounts.
 */
export async function assignCrewToProjectsAction(
  crewId: string,
  assignments: CrewProjectAssignmentInput[],
) {
  const { supabase, organizationId } = await getOwnerContext();

  const { data: crew, error: crewError } = await supabase
    .from("contractor_crews")
    .select("id, organization_id, company_name")
    .eq("id", crewId)
    .maybeSingle();

  if (crewError || !crew || crew.organization_id !== organizationId) {
    throw new Error("Contractor crew not found in your organization.");
  }

  // If empty assignments array, unassign all
  if (assignments.length === 0) {
    return await unassignCrewAllProjectsAction(crewId);
  }

  // Validate no duplicate projects
  const projectIds = assignments.map((a) => a.projectId);
  if (new Set(projectIds).size !== projectIds.length) {
    throw new Error("Each project can only be selected once.");
  }

  // Validate all projects belong to organization
  const { data: validProjects, error: pError } = await supabase
    .from("projects")
    .select("id, name")
    .eq("organization_id", organizationId)
    .in("id", projectIds);

  if (pError || (validProjects ?? []).length !== projectIds.length) {
    throw new Error("One or more selected projects are invalid or do not belong to your organization.");
  }

  // Validate headcounts >= 0
  for (const a of assignments) {
    if (!Number.isFinite(a.assignedHeadcount) || a.assignedHeadcount < 0) {
      throw new Error("Assigned headcount must be 0 or greater.");
    }
  }

  const now = new Date().toISOString();

  // Try to update contractor_crew_project_assignments
  try {
    const incomingProjectIds = new Set(assignments.map((a) => a.projectId));
    const { data: existingActive } = await supabase
      .from("contractor_crew_project_assignments")
      .select("id, project_id, assigned_headcount")
      .eq("crew_id", crewId)
      .eq("is_active", true);

    const existingActiveList = existingActive ?? [];
    const existingActiveMap = new Map(existingActiveList.map((row) => [row.project_id, row]));

    // 1. Deactivate projects that were REMOVED from the crew
    const toDeactivate = existingActiveList.filter((row) => !incomingProjectIds.has(row.project_id));
    if (toDeactivate.length > 0) {
      await supabase
        .from("contractor_crew_project_assignments")
        .update({
          is_active: false,
          unassigned_at: now,
          updated_at: now,
        })
        .in("id", toDeactivate.map((r) => r.id));
    }

    // 2. Update headcount for projects that remain active
    for (const a of assignments) {
      const existing = existingActiveMap.get(a.projectId);
      if (existing && existing.assigned_headcount !== Math.round(a.assignedHeadcount)) {
        await supabase
          .from("contractor_crew_project_assignments")
          .update({
            assigned_headcount: Math.round(a.assignedHeadcount),
            updated_at: now,
          })
          .eq("id", existing.id);
      }
    }

    // 3. Insert newly assigned projects
    const toInsert = assignments
      .filter((a) => !existingActiveMap.has(a.projectId))
      .map((a) => ({
        organization_id: organizationId,
        crew_id: crewId,
        project_id: a.projectId,
        assigned_headcount: Math.round(a.assignedHeadcount),
        is_active: true,
        assigned_at: now,
        updated_at: now,
      }));

    if (toInsert.length > 0) {
      const { error: insError } = await supabase
        .from("contractor_crew_project_assignments")
        .insert(toInsert);

      if (insError) {
        console.warn("contractor_crew_project_assignments insert warning:", insError.message);
      }
    }
  } catch (err) {
    console.warn("contractor_crew_project_assignments operation error:", err);
  }

  // Sync contractor_crews for backward compatibility
  const singleProjectId = assignments.length === 1 ? assignments[0].projectId : null;
  const singleHeadcount = assignments.length === 1 ? Math.round(assignments[0].assignedHeadcount) : 0;

  const { error: crewUpdError } = await supabase
    .from("contractor_crews")
    .update({
      project_id: singleProjectId,
      contracted_headcount: singleHeadcount,
      updated_at: now,
    })
    .eq("id", crewId);

  if (crewUpdError) {
    console.warn("Failed to update contractor_crews compat fields:", crewUpdError.message);
  }

  revalidatePath("/dashboard/owner/attendance");
  for (const pid of projectIds) {
    revalidatePath(`/dashboard/owner/projects/${pid}/attendance`);
  }

  const { data: updatedCrewAssns } = await supabase
    .from("contractor_crew_project_assignments")
    .select(`
      id,
      crew_id,
      project_id,
      assigned_headcount,
      is_active,
      assigned_at,
      unassigned_at,
      project:projects(id, name)
    `)
    .eq("crew_id", crewId)
    .order("assigned_at", { ascending: false });

  return {
    success: true,
    message: `Crew assigned to ${assignments.length} project(s) successfully.`,
    crewAssignments: (updatedCrewAssns ?? []) as unknown as CrewProjectAssignment[],
  };
}

/**
 * Unassign contractor crew from all projects.
 */
export async function unassignCrewAllProjectsAction(crewId: string) {
  const { supabase, organizationId } = await getOwnerContext();

  const { data: crew, error: crewError } = await supabase
    .from("contractor_crews")
    .select("id, organization_id, project_id")
    .eq("id", crewId)
    .maybeSingle();

  if (crewError || !crew || crew.organization_id !== organizationId) {
    throw new Error("Crew not found in your organization.");
  }

  const now = new Date().toISOString();
  const affectedProjectIds: string[] = [];
  if (crew.project_id) affectedProjectIds.push(crew.project_id);

  try {
    const { data: activeAssignments } = await supabase
      .from("contractor_crew_project_assignments")
      .select("project_id")
      .eq("crew_id", crewId)
      .eq("is_active", true);

    if (activeAssignments) {
      for (const a of activeAssignments) {
        affectedProjectIds.push(a.project_id);
      }
    }

    await supabase
      .from("contractor_crew_project_assignments")
      .update({
        is_active: false,
        unassigned_at: now,
        updated_at: now,
      })
      .eq("crew_id", crewId)
      .eq("is_active", true);
  } catch (err) {
    console.warn("unassignCrewAllProjectsAction warning:", err);
  }

  await supabase
    .from("contractor_crews")
    .update({
      project_id: null,
      updated_at: now,
    })
    .eq("id", crewId);

  revalidatePath("/dashboard/owner/attendance");
  for (const pid of new Set(affectedProjectIds)) {
    revalidatePath(`/dashboard/owner/projects/${pid}/attendance`);
  }

  const { data: updatedCrewAssns } = await supabase
    .from("contractor_crew_project_assignments")
    .select(`
      id,
      crew_id,
      project_id,
      assigned_headcount,
      is_active,
      assigned_at,
      unassigned_at,
      project:projects(id, name)
    `)
    .eq("crew_id", crewId)
    .order("assigned_at", { ascending: false });

  return {
    success: true,
    message: "Crew unassigned from all projects successfully.",
    crewAssignments: (updatedCrewAssns ?? []) as unknown as CrewProjectAssignment[],
  };
}

/**
 * Get active project assignments for contractor crews.
 */
export async function getCrewProjectAssignments(crewId?: string) {
  const { supabase, organizationId } = await getOwnerContext();

  try {
    let query = supabase
      .from("contractor_crew_project_assignments")
      .select(`
        id,
        crew_id,
        project_id,
        assigned_headcount,
        is_active,
        assigned_at,
        unassigned_at,
        project:projects(id, name)
      `)
      .eq("organization_id", organizationId)
      .eq("is_active", true);

    if (crewId) {
      query = query.eq("crew_id", crewId);
    }

    const { data, error } = await query;
    if (error) {
      return { success: false, assignments: [] };
    }
    return { success: true, assignments: (data ?? []) as unknown as CrewProjectAssignment[] };
  } catch {
    return { success: false, assignments: [] };
  }
}

/**
 * Save daily attendance for both Workers and Contractor Crews in one call.
 * Supports Worker Split Attendance across multiple projects on the same date.
 * Supports Multi-Project Contractor Crew attendance on the same date.
 * Uses overtime_hours = 0 everywhere to keep Cost Control triggers safe.
 */
export async function saveCommonDailyAttendance(input: {
  attendanceDate: string;
  workerRows: SaveWorkerDailyRow[];
  crewRows: SaveCrewDailyRow[];
}) {
  const { supabase, user, organizationId } = await getOwnerContext();

  if (!isValidDate(input.attendanceDate)) {
    throw new Error("Invalid attendance date.");
  }

  if (isFutureAttendanceDate(input.attendanceDate)) {
    throw new Error("Attendance cannot be recorded for future dates.");
  }

  const affectedProjectIds = new Set<string>();

  // Get organization labor settings for standard hours
  const { data: labourSettings } = await supabase
    .from("organization_labour_settings")
    .select("standard_hours_per_day")
    .eq("organization_id", organizationId)
    .maybeSingle();

  const standardHours =
    typeof labourSettings?.standard_hours_per_day === "number" &&
    labourSettings.standard_hours_per_day > 0
      ? labourSettings.standard_hours_per_day
      : 8;

  /* -----------------------------------------------------------
     1. WORKERS ATTENDANCE (SPLIT ATTENDANCE SUPPORT)
  ----------------------------------------------------------- */
  if (input.workerRows.length > 0) {
    // Check no duplicate (workerId, projectId)
    const workerProjectPairs = new Set<string>();
    for (const row of input.workerRows) {
      const key = `${row.workerId}:${row.projectId}`;
      if (workerProjectPairs.has(key)) {
        throw new Error("Duplicate project assignment found for the same worker on this date.");
      }
      workerProjectPairs.add(key);
    }

    const workerIds = input.workerRows.map((r) => r.workerId);
    const uniqueWorkerIds = [...new Set(workerIds)];

    // Verify workers belong to org
    const { data: workers, error: workersError } = await supabase
      .from("workers")
      .select("id, full_name, organization_id, status")
      .in("id", uniqueWorkerIds);

    if (workersError || (workers ?? []).length !== uniqueWorkerIds.length) {
      throw new Error("One or more workers could not be found.");
    }

    const workerMap = new Map<string, { full_name: string; status: string }>();
    for (const w of workers ?? []) {
      if (w.organization_id !== organizationId) {
        throw new Error("Worker does not belong to your organization.");
      }
      if (w.status !== "active") {
        throw new Error(`Cannot mark attendance for inactive worker: ${w.full_name}`);
      }
      workerMap.set(w.id, { full_name: w.full_name, status: w.status });
    }

    // Group rows by worker to validate total daily hours
    const rowsByWorker = new Map<string, SaveWorkerDailyRow[]>();
    for (const row of input.workerRows) {
      if (!rowsByWorker.has(row.workerId)) {
        rowsByWorker.set(row.workerId, []);
      }
      rowsByWorker.get(row.workerId)!.push(row);
    }

    // Validate each worker's total hours and discard 0-hour rows if split
    const validWorkerRows: SaveWorkerDailyRow[] = [];
    for (const [wId, wRows] of rowsByWorker.entries()) {
      const wInfo = workerMap.get(wId);
      if (wRows.length > 1) {
        // Split attendance across multiple projects
        let totalDailyHours = 0;
        for (const row of wRows) {
          const hrs = Number(row.hoursWorked) || 0;
          if (hrs <= 0) {
            // Discard 0-hour rows in split attendance
            continue;
          }
          totalDailyHours += hrs;
          validWorkerRows.push({
            ...row,
            hoursWorked: hrs,
            status: hrs >= standardHours ? "present" : hrs > 0 ? "half_day" : "absent",
          });
        }
        if (totalDailyHours > standardHours) {
          throw new Error(
            `Total hours for worker ${wInfo?.full_name || wId} (${totalDailyHours}h) cannot exceed standard hours (${standardHours}h) on ${input.attendanceDate}.`,
          );
        }
      } else {
        // Single row non-split attendance
        const row = wRows[0];
        const hrs =
          row.hoursWorked !== null && row.hoursWorked !== undefined && !Number.isNaN(Number(row.hoursWorked))
            ? Number(row.hoursWorked)
            : row.status === "present"
            ? standardHours
            : row.status === "half_day"
            ? standardHours / 2
            : 0;

        validWorkerRows.push({
          ...row,
          hoursWorked: hrs,
        });
      }
    }

    // Load existing worker attendance for this date
    const { data: existingWorkerRows, error: exWError } = await supabase
      .from("worker_attendance")
      .select("id, worker_id, project_id")
      .in("worker_id", uniqueWorkerIds)
      .eq("attendance_date", input.attendanceDate);

    if (exWError) {
      throw new Error(friendlyDbError(exWError, "Failed to load existing worker attendance."));
    }

    const exWMap = new Map<string, string>(); // `${worker_id}:${project_id}` -> record id
    for (const r of existingWorkerRows ?? []) {
      exWMap.set(`${r.worker_id}:${r.project_id}`, r.id);
    }

    // Upsert valid worker rows
    for (const row of validWorkerRows) {
      affectedProjectIds.add(row.projectId);
      const pairKey = `${row.workerId}:${row.projectId}`;
      const existingRecordId = exWMap.get(pairKey);

      if (existingRecordId) {
        const { error: updErr } = await supabase
          .from("worker_attendance")
          .update({
            status: row.status,
            hours_worked: row.hoursWorked,
            overtime_hours: 0,
            marked_by: user.id,
          })
          .eq("id", existingRecordId);

        if (updErr) {
          throw new Error(friendlyDbError(updErr, "Failed to update worker attendance."));
        }
      } else {
        const { error: insErr } = await supabase
          .from("worker_attendance")
          .insert({
            worker_id: row.workerId,
            project_id: row.projectId,
            attendance_date: input.attendanceDate,
            status: row.status,
            hours_worked: row.hoursWorked,
            overtime_hours: 0,
            marked_by: user.id,
          });

        if (insErr) {
          throw new Error(friendlyDbError(insErr, "Failed to record worker attendance."));
        }
      }
    }

    // Delete unreferenced split records for these workers on this date,
    // scoped to the projects included in this submission so a concurrent
    // save for another project never drops the other project's rows.
    const submittedProjectIds = new Set(validWorkerRows.map((r) => r.projectId));
    const submittedKeys = new Set(validWorkerRows.map((r) => `${r.workerId}:${r.projectId}`));
    const recordsToDelete: string[] = [];
    for (const r of existingWorkerRows ?? []) {
      if (
        submittedProjectIds.has(r.project_id) &&
        !submittedKeys.has(`${r.worker_id}:${r.project_id}`)
      ) {
        recordsToDelete.push(r.id);
      }
    }
    if (recordsToDelete.length > 0) {
      await supabase.from("worker_attendance").delete().in("id", recordsToDelete);
    }
  }

  /* -----------------------------------------------------------
     2. CREWS ATTENDANCE (MULTI-PROJECT SUPPORT)
  ----------------------------------------------------------- */
  if (input.crewRows.length > 0) {
    // Check no duplicate (crewId, projectId)
    const crewProjectPairs = new Set<string>();
    for (const row of input.crewRows) {
      const key = `${row.crewId}:${row.projectId}`;
      if (crewProjectPairs.has(key)) {
        throw new Error("Duplicate project attendance found for the same crew on this date.");
      }
      crewProjectPairs.add(key);
    }

    const crewIds = input.crewRows.map((r) => r.crewId);
    const uniqueCrewIds = [...new Set(crewIds)];

    const { data: crews, error: crewsError } = await supabase
      .from("contractor_crews")
      .select("id, organization_id, status")
      .in("id", uniqueCrewIds);

    if (crewsError || (crews ?? []).length !== uniqueCrewIds.length) {
      throw new Error("One or more contractor crews could not be found.");
    }

    for (const c of crews ?? []) {
      if (c.organization_id !== organizationId) {
        throw new Error("Contractor crew does not belong to your organization.");
      }
    }

    // Load existing crew attendance records for this date
    const { data: existingCrewRows, error: exCError } = await supabase
      .from("contractor_crew_attendance")
      .select("id, crew_id, project_id")
      .in("crew_id", uniqueCrewIds)
      .eq("attendance_date", input.attendanceDate);

    if (exCError) {
      throw new Error(friendlyDbError(exCError, "Failed to load existing crew attendance."));
    }

    const exCMap = new Map<string, string>(); // `${crew_id}:${project_id}` -> record id
    for (const r of existingCrewRows ?? []) {
      exCMap.set(`${r.crew_id}:${r.project_id}`, r.id);
    }

    for (const row of input.crewRows) {
      affectedProjectIds.add(row.projectId);
      const presentCount = Math.max(0, Math.floor(Number(row.presentCount) || 0));
      const workNote = normalizeOptionalText(row.workNote || undefined);

      const pairKey = `${row.crewId}:${row.projectId}`;
      const existingRecordId = exCMap.get(pairKey);

      if (existingRecordId) {
        const { error: updErr } = await supabase
          .from("contractor_crew_attendance")
          .update({
            present_count: presentCount,
            overtime_hours: 0,
            work_note: workNote,
            marked_by: user.id,
          })
          .eq("id", existingRecordId);

        if (updErr) {
          throw new Error(friendlyDbError(updErr, "Failed to update crew attendance."));
        }
      } else {
        const { error: insErr } = await supabase
          .from("contractor_crew_attendance")
          .insert({
            crew_id: row.crewId,
            project_id: row.projectId,
            attendance_date: input.attendanceDate,
            present_count: presentCount,
            overtime_hours: 0,
            work_note: workNote,
            marked_by: user.id,
          });

        if (insErr) {
          throw new Error(friendlyDbError(insErr, "Failed to record crew attendance."));
        }
      }
    }
  }

  revalidatePath("/dashboard/owner/attendance");
  for (const pid of affectedProjectIds) {
    revalidatePath(`/dashboard/owner/projects/${pid}/attendance`);
  }

  return {
    success: true,
    message: "Daily attendance saved successfully.",
  };
}

/**
 * Fetch daily attendance records for a specific date from the client.
 */
export async function getCommonDailyAttendance(attendanceDate: string) {
  const { supabase, organizationId } = await getOwnerContext();

  if (!isValidDate(attendanceDate)) {
    throw new Error("Invalid attendance date.");
  }

  // 1. Get all workers
  const { data: workers } = await supabase
    .from("workers")
    .select("id")
    .eq("organization_id", organizationId);

  const workerIds = (workers ?? []).map((w) => w.id);

  // 2. Get all crews
  const { data: crews } = await supabase
    .from("contractor_crews")
    .select("id")
    .eq("organization_id", organizationId);

  const crewIds = (crews ?? []).map((c) => c.id);

  // 3. Query worker attendance
  let workerAttendance: Array<{
    id: string;
    worker_id: string;
    project_id: string;
    attendance_date: string;
    status: AttendanceStatus;
    hours_worked: number | null;
  }> = [];

  if (workerIds.length > 0) {
    const { data: wa } = await supabase
      .from("worker_attendance")
      .select("id, worker_id, project_id, attendance_date, status, hours_worked")
      .in("worker_id", workerIds)
      .eq("attendance_date", attendanceDate);

    workerAttendance = (wa ?? []) as typeof workerAttendance;
  }

  // 4. Query crew attendance
  let crewAttendance: Array<{
    id: string;
    crew_id: string;
    project_id: string;
    attendance_date: string;
    present_count: number;
    work_note: string | null;
  }> = [];

  if (crewIds.length > 0) {
    const { data: ca } = await supabase
      .from("contractor_crew_attendance")
      .select("id, crew_id, project_id, attendance_date, present_count, work_note")
      .in("crew_id", crewIds)
      .eq("attendance_date", attendanceDate);

    crewAttendance = (ca ?? []) as typeof crewAttendance;
  }

  return {
    success: true,
    attendanceDate,
    workerAttendance,
    crewAttendance,
  };
}

export type WorkerMonthlyDailyRecord = {
  status: AttendanceStatus;
  projectId: string;
  projectName: string;
  hoursWorked: number | null;
  dayFraction: number;
};

export type CommonWorkerMonthlySummary = {
  workerId: string;
  workerCode: string;
  fullName: string;
  trade: string;
  wagePerDay: number;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  splitDays: number;
  totalHours: number;
  totalBilledDays: number;
  wageEarned: number;
  projectBilledDays: Record<string, number>;
  dailyRecords: Record<number, WorkerMonthlyDailyRecord[]>;
};

/**
 * Organization-wide Monthly Worker Attendance History.
 * Returns monthly summary and daily matrix with historical project attribution and split-day support.
 */
export async function getCommonMonthlyWorkerAttendance(year: number, month: number) {
  const { supabase, organizationId } = await getOwnerContext();

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new Error("Invalid year.");
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Invalid month.");
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  // Labor settings for standard hours
  const { data: labourSettings } = await supabase
    .from("organization_labour_settings")
    .select("standard_hours_per_day")
    .eq("organization_id", organizationId)
    .maybeSingle();

  const standardHours =
    typeof labourSettings?.standard_hours_per_day === "number" &&
    labourSettings.standard_hours_per_day > 0
      ? labourSettings.standard_hours_per_day
      : 8;

  // 1. Projects map
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name")
    .eq("organization_id", organizationId);

  const projectNameMap = new Map<string, string>();
  for (const p of projects ?? []) {
    projectNameMap.set(p.id, p.name);
  }

  // 2. All organization workers
  const { data: workers, error: workersError } = await supabase
    .from("workers")
    .select("id, worker_code, full_name, trade, wage_per_day, status")
    .eq("organization_id", organizationId)
    .order("full_name", { ascending: true });

  if (workersError) {
    throw new Error(friendlyDbError(workersError, "Failed to load workers."));
  }

  const workerIds = (workers ?? []).map((w) => w.id);
  if (workerIds.length === 0) {
    return {
      success: true,
      year,
      month,
      daysInMonth,
      standardHours,
      summaries: [],
    };
  }

  // 3. Attendance across all projects for this month (including hours_worked)
  const { data: attendanceRecords, error: attError } = await supabase
    .from("worker_attendance")
    .select("worker_id, project_id, attendance_date, status, hours_worked")
    .in("worker_id", workerIds)
    .gte("attendance_date", startDate)
    .lte("attendance_date", endDate);

  if (attError) {
    throw new Error(friendlyDbError(attError, "Failed to load worker attendance."));
  }

  // Group records by worker_id -> day (1..31) -> array of records
  const recordsByWorker = new Map<
    string,
    Map<number, Array<{ status: AttendanceStatus; projectId: string; projectName: string; hoursWorked: number | null }>>
  >();

  for (const rec of attendanceRecords ?? []) {
    const day = parseInt(rec.attendance_date.slice(8, 10), 10);
    if (!recordsByWorker.has(rec.worker_id)) {
      recordsByWorker.set(rec.worker_id, new Map());
    }
    const dayMap = recordsByWorker.get(rec.worker_id)!;
    if (!dayMap.has(day)) {
      dayMap.set(day, []);
    }
    const projName = projectNameMap.get(rec.project_id) || "Unknown Project";
    dayMap.get(day)!.push({
      status: rec.status as AttendanceStatus,
      projectId: rec.project_id,
      projectName: projName,
      hoursWorked: rec.hours_worked !== null ? Number(rec.hours_worked) : null,
    });
  }

  const summaries: CommonWorkerMonthlySummary[] = (workers ?? []).map((w) => {
    const dayMap =
      recordsByWorker.get(w.id) ??
      new Map<
        number,
        Array<{ status: AttendanceStatus; projectId: string; projectName: string; hoursWorked: number | null }>
      >();
    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let splitDays = 0;
    let totalHours = 0;
    let totalBilledDays = 0;
    const projectBilledDays: Record<string, number> = {};
    const dailyRecords: Record<number, WorkerMonthlyDailyRecord[]> = {};

    dayMap.forEach((records, day) => {
      if (records.length > 1) {
        // Split day across multiple projects
        splitDays++;
        let dayHours = 0;
        for (const r of records) {
          const hrs =
            r.hoursWorked !== null ? r.hoursWorked : r.status === "half_day" ? standardHours / 2 : standardHours;
          dayHours += hrs;
        }
        totalHours += dayHours;

        // Day fraction capped at 1.0
        const dayFraction = Math.min(1.0, Math.round((dayHours / standardHours) * 100) / 100);
        totalBilledDays += dayFraction;

        dailyRecords[day] = records.map((r) => {
          const hrs =
            r.hoursWorked !== null ? r.hoursWorked : r.status === "half_day" ? standardHours / 2 : standardHours;
          const frac = Math.round((hrs / standardHours) * 100) / 100;
          projectBilledDays[r.projectName] =
            Math.round(((projectBilledDays[r.projectName] || 0) + frac) * 100) / 100;
          return {
            status: r.status,
            projectId: r.projectId,
            projectName: r.projectName,
            hoursWorked: r.hoursWorked,
            dayFraction: frac,
          };
        });
      } else if (records.length === 1) {
        const r = records[0];
        let frac = 0;
        let hrs = 0;
        if (r.status === "present") {
          presentDays++;
          frac = 1.0;
          hrs = r.hoursWorked !== null ? r.hoursWorked : standardHours;
        } else if (r.status === "half_day") {
          halfDays++;
          frac = 0.5;
          hrs = r.hoursWorked !== null ? r.hoursWorked : standardHours / 2;
        } else if (r.status === "absent") {
          absentDays++;
          frac = 0;
          hrs = 0;
        }
        totalHours += hrs;
        totalBilledDays += frac;
        if (frac > 0) {
          projectBilledDays[r.projectName] =
            Math.round(((projectBilledDays[r.projectName] || 0) + frac) * 100) / 100;
        }
        dailyRecords[day] = [
          {
            status: r.status,
            projectId: r.projectId,
            projectName: r.projectName,
            hoursWorked: r.hoursWorked,
            dayFraction: frac,
          },
        ];
      }
    });

    totalBilledDays = Math.round(totalBilledDays * 100) / 100;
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
      splitDays,
      totalHours,
      totalBilledDays,
      wageEarned,
      projectBilledDays,
      dailyRecords,
    };
  });

  return {
    success: true,
    year,
    month,
    daysInMonth,
    standardHours,
    summaries,
  };
}

export type CrewMonthlyDailyRecord = {
  projectId: string;
  projectName: string;
  presentCount: number;
  workNote: string | null;
};

export type CommonCrewMonthlySummary = {
  crewId: string;
  companyName: string;
  workScope: string | null;
  daysDeployed: number;
  totalManDays: number;
  avgDailyHeadcount: number;
  projectManDays: Record<string, number>;
  dailyRecords: Record<number, CrewMonthlyDailyRecord[]>;
};

/**
 * Organization-wide Monthly Contractor Crew Attendance History.
 * Preserves historical project attribution per attendance day and supports multi-project crews.
 */
export async function getCommonMonthlyCrewAttendance(year: number, month: number) {
  const { supabase, organizationId } = await getOwnerContext();

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new Error("Invalid year.");
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Invalid month.");
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  // 1. Projects map
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name")
    .eq("organization_id", organizationId);

  const projectNameMap = new Map<string, string>();
  for (const p of projects ?? []) {
    projectNameMap.set(p.id, p.name);
  }

  // 2. All organization crews
  const { data: crews, error: crewsError } = await supabase
    .from("contractor_crews")
    .select("id, company_name, default_work_scope, status")
    .eq("organization_id", organizationId)
    .order("company_name", { ascending: true });

  if (crewsError) {
    throw new Error(friendlyDbError(crewsError, "Failed to load crews."));
  }

  const crewIds = (crews ?? []).map((c) => c.id);
  if (crewIds.length === 0) {
    return {
      success: true,
      year,
      month,
      daysInMonth,
      summaries: [],
    };
  }

  // 3. Crew attendance records across all projects for the month
  const { data: attendance, error: attError } = await supabase
    .from("contractor_crew_attendance")
    .select("crew_id, project_id, attendance_date, present_count, work_note")
    .in("crew_id", crewIds)
    .gte("attendance_date", startDate)
    .lte("attendance_date", endDate);

  if (attError) {
    throw new Error(friendlyDbError(attError, "Failed to load crew attendance."));
  }

  const recordsByCrew = new Map<
    string,
    Map<number, Array<{ presentCount: number; projectId: string; projectName: string; workNote: string | null }>>
  >();

  for (const rec of attendance ?? []) {
    const day = parseInt(rec.attendance_date.slice(8, 10), 10);
    if (!recordsByCrew.has(rec.crew_id)) {
      recordsByCrew.set(rec.crew_id, new Map());
    }
    const dayMap = recordsByCrew.get(rec.crew_id)!;
    if (!dayMap.has(day)) {
      dayMap.set(day, []);
    }
    const projName = projectNameMap.get(rec.project_id) || "Unknown Project";
    dayMap.get(day)!.push({
      presentCount: Number(rec.present_count || 0),
      projectId: rec.project_id,
      projectName: projName,
      workNote: rec.work_note,
    });
  }

  const summaries: CommonCrewMonthlySummary[] = (crews ?? []).map((c) => {
    const dayMap =
      recordsByCrew.get(c.id) ??
      new Map<
        number,
        Array<{ presentCount: number; projectId: string; projectName: string; workNote: string | null }>
      >();
    let daysDeployed = 0;
    let totalManDays = 0;
    const projectManDays: Record<string, number> = {};
    const dailyRecords: Record<
      number,
      Array<{ presentCount: number; projectId: string; projectName: string; workNote: string | null }>
    > = {};

    dayMap.forEach((records, day) => {
      dailyRecords[day] = records;
      let dayTotalHeadcount = 0;
      for (const r of records) {
        if (r.presentCount > 0) {
          dayTotalHeadcount += r.presentCount;
          totalManDays += r.presentCount;
          projectManDays[r.projectName] = (projectManDays[r.projectName] || 0) + r.presentCount;
        }
      }
      if (dayTotalHeadcount > 0) {
        daysDeployed++;
      }
    });

    const avgDailyHeadcount = daysDeployed > 0 ? Math.round((totalManDays / daysDeployed) * 10) / 10 : 0;

    return {
      crewId: c.id,
      companyName: c.company_name,
      workScope: c.default_work_scope,
      daysDeployed,
      totalManDays,
      avgDailyHeadcount,
      projectManDays,
      dailyRecords,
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
