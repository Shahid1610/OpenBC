"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";

export type CreateCrewInput = {
  companyName: string;
  contactPerson?: string;
  contactPhone?: string;
  contractedHeadcount?: number;
  defaultWorkScope?: string;
};

export type UpdateCrewInput = {
  id: string;
  companyName: string;
  contactPerson?: string;
  contactPhone?: string;
  contractedHeadcount?: number;
  defaultWorkScope?: string;
  status: "active" | "completed" | "terminated";
};

/**
 * Verifies the caller is an active owner of the organization that owns the
 * given project. Returns an error message, or null when access is granted.
 */
async function requireOwnerProjectAccess(
  projectId: string,
): Promise<string | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return "Unauthorized.";

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .single();

  if (!membership) return "Organization membership not found.";
  if (membership.role !== "owner") return "Only the owner can access this.";

  const { data: project } = await supabase
    .from("projects")
    .select("id, organization_id")
    .eq("id", projectId)
    .single();

  if (!project) return "Project not found.";
  if (project.organization_id !== membership.organization_id) {
    return "You do not have access to this project.";
  }

  return null;
}

export async function createContractorCrew(
  projectId: string,
  input: CreateCrewInput,
) {
  const supabase = await createClient();

  /* =======================================================
     1. AUTHENTICATION
  ======================================================= */

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Unauthorized.",
    };
  }

  /* =======================================================
     2. ORGANIZATION MEMBERSHIP
  ======================================================= */

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .single();

  if (membershipError || !membership) {
    return {
      success: false,
      error: "Organization membership not found.",
    };
  }

  /* =======================================================
     3. OWNER CHECK
  ======================================================= */

  if (membership.role !== "owner") {
    return {
      success: false,
      error: "Only the owner can create contractor crews.",
    };
  }

  /* =======================================================
     4. VERIFY PROJECT
  ======================================================= */

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, organization_id")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return {
      success: false,
      error: "Project not found.",
    };
  }

  if (project.organization_id !== membership.organization_id) {
    return {
      success: false,
      error: "You do not have access to this project.",
    };
  }

  /* =======================================================
     5. VALIDATE INPUT
  ======================================================= */

  const companyName = input.companyName.trim();
  const contactPerson = input.contactPerson?.trim() || null;
  const contactPhone = input.contactPhone?.trim() || null;
  const defaultWorkScope = input.defaultWorkScope?.trim() || null;

  if (!companyName) {
    return {
      success: false,
      error: "Company name is required.",
    };
  }

  const contractedHeadcount =
    typeof input.contractedHeadcount === "number" &&
    Number.isInteger(input.contractedHeadcount) &&
    input.contractedHeadcount >= 0
      ? input.contractedHeadcount
      : 0;

  /* =======================================================
     6. INSERT CREW
  ======================================================= */

  const { data: crew, error: insertError } = await supabase
    .from("contractor_crews")
    .insert({
      organization_id: membership.organization_id,
      project_id: projectId,
      company_name: companyName,
      contact_person: contactPerson,
      contact_phone: contactPhone,
      contracted_headcount: contractedHeadcount,
      default_work_scope: defaultWorkScope,
      status: "active",
    })
    .select()
    .single();

  if (insertError) {
    console.error("Contractor crew creation error:", insertError);

    if (
      insertError.message.includes("uq_contractor_crews_project_company") ||
      (insertError.message.includes("unique") && insertError.message.includes("company_name"))
    ) {
      return {
        success: false,
        error: "A contractor crew with this company name already exists for this project.",
      };
    }

    return {
      success: false,
      error: friendlyDbError(insertError, "Failed to create contractor crew."),
    };
  }

  /* =======================================================
     7. REFRESH PAGE
  ======================================================= */

  revalidatePath(`/dashboard/owner/projects/${projectId}/attendance`);
  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    crew,
  };
}

export async function updateContractorCrew(
  projectId: string,
  input: UpdateCrewInput,
) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Unauthorized.",
    };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .single();

  if (membershipError || !membership || membership.role !== "owner") {
    return {
      success: false,
      error: "Only the owner can update contractor crews.",
    };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, organization_id")
    .eq("id", projectId)
    .single();

  if (projectError || !project || project.organization_id !== membership.organization_id) {
    return {
      success: false,
      error: "You do not have access to this project.",
    };
  }

  const companyName = input.companyName.trim();
  const contactPerson = input.contactPerson?.trim() || null;
  const contactPhone = input.contactPhone?.trim() || null;
  const defaultWorkScope = input.defaultWorkScope?.trim() || null;

  if (!companyName) {
    return {
      success: false,
      error: "Company name is required.",
    };
  }

  const contractedHeadcount =
    typeof input.contractedHeadcount === "number" &&
    Number.isInteger(input.contractedHeadcount) &&
    input.contractedHeadcount >= 0
      ? input.contractedHeadcount
      : 0;

  const { data: crew, error: updateError } = await supabase
    .from("contractor_crews")
    .update({
      company_name: companyName,
      contact_person: contactPerson,
      contact_phone: contactPhone,
      contracted_headcount: contractedHeadcount,
      default_work_scope: defaultWorkScope,
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id)
    .eq("project_id", projectId)
    .select()
    .single();

  if (updateError) {
    if (
      updateError.message.includes("uq_contractor_crews_project_company") ||
      (updateError.message.includes("unique") && updateError.message.includes("company_name"))
    ) {
      return {
        success: false,
        error: "A contractor crew with this company name already exists for this project.",
      };
    }
    return {
      success: false,
      error: friendlyDbError(updateError, "Failed to update contractor crew."),
    };
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/attendance`);
  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    crew,
  };
}

export type SaveCrewAttendanceRow = {
  crewId: string;
  presentCount: number;
  overtimeHours?: number;
  workNote?: string | null;
  phaseId?: string | null;
};

export async function getCrewAttendance(
  projectId: string,
  attendanceDate: string,
) {
  const supabase = await createClient();

  const accessError = await requireOwnerProjectAccess(projectId);

  if (accessError) {
    return { success: false, error: accessError };
  }

  // Query active crew assignments from contractor_crew_project_assignments as well as contractor_crews
  const { data: assignedCrews } = await supabase
    .from("contractor_crew_project_assignments")
    .select("crew_id")
    .eq("project_id", projectId)
    .eq("is_active", true);

  const { data: directCrews } = await supabase
    .from("contractor_crews")
    .select("id")
    .eq("project_id", projectId);

  const allCrewIds = [
    ...new Set([
      ...(assignedCrews ?? []).map((a) => a.crew_id),
      ...(directCrews ?? []).map((c) => c.id),
    ]),
  ];

  if (allCrewIds.length === 0) {
    return { success: true, attendanceDate, attendance: [] };
  }

  const { data: attendance, error: attError } = await supabase
    .from("contractor_crew_attendance")
    .select(
      "id, crew_id, project_id, attendance_date, present_count, overtime_hours, work_note, phase_id, marked_by",
    )
    .in("crew_id", allCrewIds)
    .eq("project_id", projectId)
    .eq("attendance_date", attendanceDate);

  if (attError) {
    return { success: false, error: friendlyDbError(attError, "Failed to load crew attendance.") };
  }

  return {
    success: true,
    attendanceDate,
    attendance: attendance ?? [],
  };
}

export async function saveCrewAttendance(
  projectId: string,
  attendanceDate: string,
  rows: SaveCrewAttendanceRow[],
) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Unauthorized." };
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .single();

  if (!membership || membership.role !== "owner") {
    return {
      success: false,
      error: "Only organization owners can mark crew attendance.",
    };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("organization_id", membership.organization_id)
    .single();

  if (!project) {
    return { success: false, error: "Project not found." };
  }

  const crewIds = [...new Set(rows.map((r) => r.crewId))];
  if (crewIds.length > 0) {
    const { data: validCrews } = await supabase
      .from("contractor_crews")
      .select("id")
      .in("id", crewIds)
      .eq("project_id", projectId);

    if ((validCrews ?? []).length !== crewIds.length) {
      return { success: false, error: "Invalid crew specified." };
    }
  }

  for (const row of rows) {
    const presentCount = Math.max(0, Math.floor(Number(row.presentCount) || 0));
    const overtimeHours = Math.max(0, Number(row.overtimeHours) || 0);
    const workNote = row.workNote?.trim() || null;
    const phaseId = row.phaseId?.trim() || null;

    // Strict project-scoped lookup: never overwrite attendance belonging to another project
    const { data: existing } = await supabase
      .from("contractor_crew_attendance")
      .select("id")
      .eq("crew_id", row.crewId)
      .eq("project_id", projectId)
      .eq("attendance_date", attendanceDate)
      .maybeSingle();

    if (existing) {
      const { error: updateError } = await supabase
        .from("contractor_crew_attendance")
        .update({
          project_id: projectId,
          present_count: presentCount,
          overtime_hours: overtimeHours,
          work_note: workNote,
          phase_id: phaseId,
          marked_by: user.id,
        })
        .eq("id", existing.id);

      if (updateError) {
        return { success: false, error: friendlyDbError(updateError, "Failed to update crew attendance.") };
      }
    } else {
      const { error: insertError } = await supabase
        .from("contractor_crew_attendance")
        .insert({
          crew_id: row.crewId,
          project_id: projectId,
          attendance_date: attendanceDate,
          present_count: presentCount,
          overtime_hours: overtimeHours,
          work_note: workNote,
          phase_id: phaseId,
          marked_by: user.id,
        });

      if (insertError) {
        return { success: false, error: friendlyDbError(insertError, "Failed to save crew attendance.") };
      }
    }
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/attendance`);
  revalidatePath("/dashboard/owner/attendance");

  return {
    success: true,
    message: "Crew attendance saved successfully.",
  };
}

export type CrewMonthlySummary = {
  crewId: string;
  companyName: string;
  workScope: string | null;
  contractedHeadcount: number;
  daysDeployed: number;
  totalManDays: number;
  avgDailyHeadcount: number;
  dailyHeadcount: Record<number, number>;
};

export async function getMonthlyCrewAttendance(
  projectId: string,
  year: number,
  month: number,
) {
  const supabase = await createClient();

  const accessError = await requireOwnerProjectAccess(projectId);

  if (accessError) {
    return { success: false, error: accessError };
  }

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return { success: false, error: "Invalid year." };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { success: false, error: "Invalid month." };
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;

  const { data: crews, error: crewsError } = await supabase
    .from("contractor_crews")
    .select(
      `
        id,
        company_name,
        contracted_headcount,
        default_work_scope
      `
    )
    .eq("project_id", projectId)
    .order("company_name", { ascending: true });

  if (crewsError) {
    return { success: false, error: friendlyDbError(crewsError, "Failed to load contractor crews.") };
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

  const { data: attendance, error: attError } = await supabase
    .from("contractor_crew_attendance")
    .select(
      `
        crew_id,
        attendance_date,
        present_count
      `
    )
    .in("crew_id", crewIds)
    .gte("attendance_date", startDate)
    .lte("attendance_date", endDate);

  if (attError) {
    return { success: false, error: friendlyDbError(attError, "Failed to load crew attendance.") };
  }

  const recordsByCrew = new Map<string, Map<number, number>>();
  for (const rec of attendance ?? []) {
    const day = parseInt(rec.attendance_date.slice(8, 10), 10);
    if (!recordsByCrew.has(rec.crew_id)) {
      recordsByCrew.set(rec.crew_id, new Map());
    }
    recordsByCrew.get(rec.crew_id)!.set(day, Number(rec.present_count || 0));
  }

  const summaries: CrewMonthlySummary[] = (crews ?? []).map((c) => {
    const dayMap = recordsByCrew.get(c.id) ?? new Map();
    let daysDeployed = 0;
    let totalManDays = 0;
    const dailyHeadcount: Record<number, number> = {};

    dayMap.forEach((count, day) => {
      dailyHeadcount[day] = count;
      if (count > 0) {
        daysDeployed++;
        totalManDays += count;
      }
    });

    const avgDailyHeadcount = daysDeployed > 0 ? Math.round((totalManDays / daysDeployed) * 10) / 10 : 0;

    return {
      crewId: c.id,
      companyName: c.company_name,
      workScope: c.default_work_scope,
      contractedHeadcount: c.contracted_headcount,
      daysDeployed,
      totalManDays,
      avgDailyHeadcount,
      dailyHeadcount,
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
