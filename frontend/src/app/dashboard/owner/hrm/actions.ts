"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationDocumentHeader } from "@/lib/server/organization-header";
import type {
  HrmEmployee,
  HrmEmploymentPeriod,
  HrmSalaryHistory,
  HrmAttendance,
  HrmLeave,
  HrmSettings,
  HrmPayroll,
  HrmPayrollItem,
  EmployeeProfileData,
  HrmAttendanceStatus,
  HrmSalaryCalculationMethod,
  HrmPayrollStatus,
  WorkingDaysSchedule,
} from "./types";

/**
 * Shared helper to verify authenticated user and active organization membership.
 */
async function getAuthContext() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Unauthorized. Please log in.");
  }

  const { data: membership, error: memberError } = await supabase
    .from("organization_members")
    .select("id, organization_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (memberError || !membership) {
    throw new Error("Organization membership not found or inactive.");
  }

  return {
    supabase,
    user,
    membership,
    organizationId: membership.organization_id,
    isOwner: membership.role === "owner",
  };
}

// ============================================================================
// 1. STAFF DIRECTORY ACTIONS
// ============================================================================

export async function getStaffDirectoryData() {
  const { supabase, organizationId } = await getAuthContext();

  const { data: employees, error: empError } = await supabase
    .from("hrm_employees")
    .select("*")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: true });

  if (empError) {
    console.error("Error fetching HRM employees:", empError);
    return {
      activeEmployees: [],
      formerEmployees: [],
      stats: { total: 0, active: 0, designations: 0 },
      nextEmployeeNumber: "EMP001",
    };
  }

  const allEmployees: HrmEmployee[] = (employees || []) as HrmEmployee[];
  const activeEmployees = allEmployees.filter((e) => e.status === "active");
  const formerEmployees = allEmployees.filter((e) => e.status === "former");

  // Determine unique designations
  const uniqueDesignations = new Set(
    activeEmployees.map((e) => e.designation?.trim().toLowerCase()).filter(Boolean)
  );

  // Compute next employee number forecast
  let nextSeq = 1;
  const { data: seqRow } = await supabase
    .from("hrm_employee_sequences")
    .select("current_value")
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (seqRow && typeof seqRow.current_value === "number") {
    nextSeq = seqRow.current_value + 1;
  } else if (allEmployees.length > 0) {
    nextSeq = allEmployees.length + 1;
  }

  const nextEmployeeNumber = `EMP${String(nextSeq).padStart(3, "0")}`;

  return {
    activeEmployees,
    formerEmployees,
    stats: {
      total: allEmployees.length,
      active: activeEmployees.length,
      designations: uniqueDesignations.size,
    },
    nextEmployeeNumber,
  };
}

export async function addEmployeeAction(data: {
  name: string;
  designation: string;
  gender: "male" | "female" | "other";
  date_of_birth: string;
  phone: string;
  email?: string;
  date_of_joining: string;
  current_salary: number;
}) {
  const { supabase, organizationId, user } = await getAuthContext();

  if (
    !data.name?.trim() ||
    !data.designation?.trim() ||
    !data.date_of_joining ||
    !data.date_of_birth ||
    !data.phone?.trim() ||
    data.current_salary === undefined ||
    isNaN(Number(data.current_salary))
  ) {
    return { success: false, error: "Please fill all required employee fields." };
  }

  // Generate sequence atomically
  let empCode = "";
  const { data: rpcCode, error: rpcError } = await supabase.rpc(
    "generate_hrm_employee_code",
    { p_organization_id: organizationId }
  );

  if (!rpcError && rpcCode) {
    empCode = rpcCode;
  } else {
    // Fallback: direct atomic upsert on hrm_employee_sequences
    const { data: currentSeq } = await supabase
      .from("hrm_employee_sequences")
      .select("current_value")
      .eq("organization_id", organizationId)
      .maybeSingle();

    const nextVal = (currentSeq?.current_value || 0) + 1;
    await supabase.from("hrm_employee_sequences").upsert({
      organization_id: organizationId,
      prefix: "EMP",
      current_value: nextVal,
      updated_at: new Date().toISOString(),
    });
    empCode = `EMP${String(nextVal).padStart(3, "0")}`;
  }

  // Insert employee record
  const { data: employee, error: insertError } = await supabase
    .from("hrm_employees")
    .insert({
      organization_id: organizationId,
      employee_number: empCode,
      name: data.name.trim(),
      designation: data.designation.trim(),
      gender: data.gender || "male",
      date_of_birth: data.date_of_birth,
      phone: data.phone.trim(),
      email: data.email?.trim() || null,
      date_of_joining: data.date_of_joining,
      current_salary: Number(data.current_salary),
      status: "active",
    })
    .select()
    .single();

  if (insertError || !employee) {
    console.error("Error creating employee:", insertError);
    return { success: false, error: insertError?.message || "Failed to create employee." };
  }

  // Create initial employment period (Period 1)
  await supabase.from("hrm_employment_periods").insert({
    organization_id: organizationId,
    employee_id: employee.id,
    period_number: 1,
    joining_date: data.date_of_joining,
    last_working_date: null,
    designation: data.designation.trim(),
    initial_salary: Number(data.current_salary),
    is_current: true,
  });

  // Create initial salary history
  await supabase.from("hrm_salary_history").insert({
    organization_id: organizationId,
    employee_id: employee.id,
    effective_from: data.date_of_joining,
    monthly_salary: Number(data.current_salary),
    designation: data.designation.trim(),
    remarks: "Initial joining salary",
  });

  // Log in canonical audit_logs
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    entity_type: "hrm_employee",
    entity_id: employee.id,
    action: "employee.created",
    actor_user_id: user.id,
    metadata: {
      employee_number: empCode,
      name: employee.name,
      designation: employee.designation,
      salary: employee.current_salary,
      joining_date: employee.date_of_joining,
    },
  });

  revalidatePath("/dashboard/owner/hrm/staff-directory");
  return { success: true, employee };
}

export async function editEmployeeAction(
  employeeId: string,
  data: {
    name: string;
    designation: string;
    gender: "male" | "female" | "other";
    date_of_birth: string;
    phone: string;
    email?: string;
    current_salary: number;
    salary_effective_from?: string;
  }
) {
  const { supabase, organizationId, user } = await getAuthContext();

  const { data: existing, error: fetchError } = await supabase
    .from("hrm_employees")
    .select("*")
    .eq("id", employeeId)
    .eq("organization_id", organizationId)
    .single();

  if (fetchError || !existing) {
    return { success: false, error: "Employee not found." };
  }

  const oldSalary = Number(existing.current_salary);
  const newSalary = Number(data.current_salary);
  const salaryChanged = oldSalary !== newSalary;

  const { error: updateError } = await supabase
    .from("hrm_employees")
    .update({
      name: data.name.trim(),
      designation: data.designation.trim(),
      gender: data.gender || "male",
      date_of_birth: data.date_of_birth,
      phone: data.phone.trim(),
      email: data.email?.trim() || null,
      current_salary: newSalary,
      updated_at: new Date().toISOString(),
    })
    .eq("id", employeeId)
    .eq("organization_id", organizationId);

  if (updateError) {
    console.error("Error updating employee:", updateError);
    return { success: false, error: updateError.message };
  }

  // If salary changed, record in salary history with effective date
  if (salaryChanged) {
    const effectiveDate =
      data.salary_effective_from || new Date().toISOString().split("T")[0];
    await supabase.from("hrm_salary_history").insert({
      organization_id: organizationId,
      employee_id: employeeId,
      effective_from: effectiveDate,
      monthly_salary: newSalary,
      designation: data.designation.trim(),
      remarks: `Salary revision from ₹${oldSalary.toLocaleString("en-IN")} to ₹${newSalary.toLocaleString("en-IN")}`,
    });
  }

  // Audit log
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    entity_type: "hrm_employee",
    entity_id: employeeId,
    action: "employee.updated",
    actor_user_id: user.id,
    metadata: {
      employee_number: existing.employee_number,
      name: data.name,
      salary_changed: salaryChanged,
      old_salary: oldSalary,
      new_salary: newSalary,
    },
  });

  revalidatePath("/dashboard/owner/hrm/staff-directory");
  return { success: true };
}

export async function markEmployeeAsLeftAction(
  employeeId: string,
  lastWorkingDate: string,
  reason?: string
) {
  const { supabase, organizationId, user } = await getAuthContext();

  if (!lastWorkingDate) {
    return { success: false, error: "Last Working Date is required." };
  }

  const { data: employee, error: empError } = await supabase
    .from("hrm_employees")
    .select("*")
    .eq("id", employeeId)
    .eq("organization_id", organizationId)
    .single();

  if (empError || !employee) {
    return { success: false, error: "Employee not found." };
  }

  // Set employee status to 'former' without deleting
  const { error: updateError } = await supabase
    .from("hrm_employees")
    .update({
      status: "former",
      last_working_date: lastWorkingDate,
      leaving_reason: reason?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", employeeId)
    .eq("organization_id", organizationId);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  // Close active employment period
  await supabase
    .from("hrm_employment_periods")
    .update({
      last_working_date: lastWorkingDate,
      leaving_reason: reason?.trim() || null,
      is_current: false,
      updated_at: new Date().toISOString(),
    })
    .eq("employee_id", employeeId)
    .eq("is_current", true);

  // Audit log
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    entity_type: "hrm_employee",
    entity_id: employeeId,
    action: "employee.marked_left",
    actor_user_id: user.id,
    metadata: {
      employee_number: employee.employee_number,
      name: employee.name,
      last_working_date: lastWorkingDate,
      reason,
    },
  });

  revalidatePath("/dashboard/owner/hrm/staff-directory");
  return { success: true };
}

export async function rejoinEmployeeAction(
  employeeId: string,
  data: {
    newJoiningDate: string;
    newDesignation: string;
    newMonthlySalary: number;
    phone?: string;
    email?: string;
  }
) {
  const { supabase, organizationId, user } = await getAuthContext();

  if (
    !data.newJoiningDate ||
    !data.newDesignation?.trim() ||
    data.newMonthlySalary === undefined ||
    isNaN(Number(data.newMonthlySalary))
  ) {
    return { success: false, error: "Please fill all required rejoin fields." };
  }

  const { data: employee, error: empError } = await supabase
    .from("hrm_employees")
    .select("*")
    .eq("id", employeeId)
    .eq("organization_id", organizationId)
    .single();

  if (empError || !employee) {
    return { success: false, error: "Employee not found." };
  }

  // Find latest period number
  const { data: periods } = await supabase
    .from("hrm_employment_periods")
    .select("period_number")
    .eq("employee_id", employeeId)
    .order("period_number", { ascending: false })
    .limit(1);

  const nextPeriodNumber = (periods?.[0]?.period_number || 1) + 1;

  // 1. Create new employment period
  await supabase.from("hrm_employment_periods").insert({
    organization_id: organizationId,
    employee_id: employeeId,
    period_number: nextPeriodNumber,
    joining_date: data.newJoiningDate,
    last_working_date: null,
    designation: data.newDesignation.trim(),
    initial_salary: Number(data.newMonthlySalary),
    is_current: true,
  });

  // 2. Append new salary history
  await supabase.from("hrm_salary_history").insert({
    organization_id: organizationId,
    employee_id: employeeId,
    effective_from: data.newJoiningDate,
    monthly_salary: Number(data.newMonthlySalary),
    designation: data.newDesignation.trim(),
    remarks: `Rejoined as ${data.newDesignation.trim()} (Period ${nextPeriodNumber})`,
  });

  // 3. Reactivate employee retaining same employee_number
  const updatePayload: Record<string, unknown> = {
    status: "active",
    date_of_joining: data.newJoiningDate,
    designation: data.newDesignation.trim(),
    current_salary: Number(data.newMonthlySalary),
    last_working_date: null,
    leaving_reason: null,
    updated_at: new Date().toISOString(),
  };
  if (data.phone?.trim()) updatePayload.phone = data.phone.trim();
  if (data.email?.trim()) updatePayload.email = data.email.trim();

  const { error: updateError } = await supabase
    .from("hrm_employees")
    .update(updatePayload)
    .eq("id", employeeId)
    .eq("organization_id", organizationId);

  if (updateError) {
    return { success: false, error: updateError.message };
  }

  // Audit log
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    entity_type: "hrm_employee",
    entity_id: employeeId,
    action: "employee.rejoined",
    actor_user_id: user.id,
    metadata: {
      employee_number: employee.employee_number,
      name: employee.name,
      new_joining_date: data.newJoiningDate,
      new_designation: data.newDesignation,
      new_salary: data.newMonthlySalary,
      period_number: nextPeriodNumber,
    },
  });

  revalidatePath("/dashboard/owner/hrm/staff-directory");
  return { success: true };
}

export async function getEmployeeProfile(employeeId: string): Promise<EmployeeProfileData | null> {
  const { supabase, organizationId } = await getAuthContext();

  const { data: employee, error: empError } = await supabase
    .from("hrm_employees")
    .select("*")
    .eq("id", employeeId)
    .eq("organization_id", organizationId)
    .single();

  if (empError || !employee) return null;

  // Periods
  const { data: periods } = await supabase
    .from("hrm_employment_periods")
    .select("*")
    .eq("employee_id", employeeId)
    .order("period_number", { ascending: true });

  // Salary history
  const { data: salaryHistory } = await supabase
    .from("hrm_salary_history")
    .select("*")
    .eq("employee_id", employeeId)
    .order("effective_from", { ascending: false });

  // Attendance summary & recent
  const { data: attendance } = await supabase
    .from("hrm_attendance")
    .select("*")
    .eq("employee_id", employeeId)
    .order("attendance_date", { ascending: false });

  const allAttendance = (attendance || []) as HrmAttendance[];
  const attendanceSummary = {
    totalRecorded: allAttendance.length,
    present: allAttendance.filter((a) => a.status === "present").length,
    halfDay: allAttendance.filter((a) => a.status === "half_day").length,
    absent: allAttendance.filter((a) => a.status === "absent").length,
    leave: allAttendance.filter((a) => a.status === "leave").length,
  };

  // Payroll history
  const { data: payrollHistory } = await supabase
    .from("hrm_payroll_items")
    .select("*")
    .eq("employee_id", employeeId)
    .order("payroll_month", { ascending: false });

  return {
    employee: employee as HrmEmployee,
    periods: (periods || []) as HrmEmploymentPeriod[],
    salaryHistory: (salaryHistory || []) as HrmSalaryHistory[],
    attendanceSummary,
    recentAttendance: allAttendance.slice(0, 30),
    payrollHistory: (payrollHistory || []) as HrmPayrollItem[],
  };
}

// ============================================================================
// 2. ATTENDANCE ACTIONS (Daily, Leave, History, Settings)
// ============================================================================

export async function getDailyAttendanceData(dateStr: string) {
  const { supabase, organizationId } = await getAuthContext();

  // 1. Fetch all employees in org
  const { data: employees } = await supabase
    .from("hrm_employees")
    .select("*")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  const allEmployees = (employees || []) as HrmEmployee[];

  // 2. Filter eligible employees on this calendar date
  // Rule: date_of_joining <= dateStr AND (last_working_date IS NULL OR dateStr <= last_working_date)
  const eligibleEmployees = allEmployees.filter((emp) => {
    if (!emp.date_of_joining) return false;
    const joinedOk = emp.date_of_joining <= dateStr;
    const notLeftOk = !emp.last_working_date || dateStr <= emp.last_working_date;
    return joinedOk && notLeftOk;
  });

  // 3. Fetch attendance records for this date
  const { data: attendanceRecords } = await supabase
    .from("hrm_attendance")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("attendance_date", dateStr);

  const attendanceMap = new Map<string, HrmAttendance>();
  for (const record of (attendanceRecords || []) as HrmAttendance[]) {
    attendanceMap.set(record.employee_id, record);
  }

  // Also check if any approved leave spans this date
  const { data: activeLeaves } = await supabase
    .from("hrm_leaves")
    .select("*")
    .eq("organization_id", organizationId)
    .lte("start_date", dateStr)
    .gte("end_date", dateStr);

  const leaveMap = new Map<string, HrmLeave>();
  for (const leave of (activeLeaves || []) as HrmLeave[]) {
    leaveMap.set(leave.employee_id, leave);
  }

  const rows = eligibleEmployees.map((emp) => {
    const existing = attendanceMap.get(emp.id);
    const onLeave = leaveMap.get(emp.id);
    return {
      employee: emp,
      attendance: existing || null,
      isOnLeave: Boolean(onLeave),
      leaveRecord: onLeave || null,
      leaveType: onLeave?.leave_type || null,
      isPaidLeave: onLeave ? onLeave.is_paid : null,
      status: existing?.status || (onLeave ? "leave" : null),
    };
  });

  const summary = {
    totalEligible: eligibleEmployees.length,
    present: rows.filter((r) => r.status === "present").length,
    halfDay: rows.filter((r) => r.status === "half_day").length,
    absent: rows.filter((r) => r.status === "absent").length,
    leave: rows.filter((r) => r.status === "leave").length,
    unmarked: rows.filter((r) => !r.status).length,
  };

  return {
    dateStr,
    rows,
    summary,
  };
}

export async function recordAttendanceAction(
  dateStr: string,
  records: { employeeId: string; status: HrmAttendanceStatus; notes?: string }[]
) {
  const { supabase, organizationId, user } = await getAuthContext();

  if (!dateStr || records.length === 0) {
    return { success: false, error: "Invalid attendance data." };
  }

  for (const rec of records) {
    // When changing status to present, half_day, or absent, clean up ONLY
    // the single-day leave record for that employee on that exact date.
    // Unrelated multi-day leave records remain untouched.
    if (rec.status !== "leave") {
      await supabase
        .from("hrm_leaves")
        .delete()
        .eq("organization_id", organizationId)
        .eq("employee_id", rec.employeeId)
        .eq("start_date", dateStr)
        .eq("end_date", dateStr);
    }

    const { error } = await supabase.from("hrm_attendance").upsert(
      {
        organization_id: organizationId,
        employee_id: rec.employeeId,
        attendance_date: dateStr,
        status: rec.status,
        notes: rec.notes || null,
        created_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "employee_id,attendance_date" }
    );

    if (error) {
      console.error("Error saving attendance:", error);
      return { success: false, error: error.message };
    }
  }

  revalidatePath("/dashboard/owner/hrm/attendance");
  return { success: true };
}

/**
 * Creates or updates a single-day leave from the Quick Mark Attendance dialog.
 * Guarantees no duplicate leave records are created.
 */
export async function applyOrUpdateSingleDayLeaveAction(data: {
  employeeId: string;
  dateStr: string;
  leaveType: string;
  isPaid: boolean;
  reason?: string;
  existingLeaveId?: string;
}) {
  const { supabase, organizationId, user } = await getAuthContext();

  if (!data.employeeId || !data.dateStr || !data.leaveType) {
    return { success: false, error: "Employee, date, and leave type are required." };
  }

  // 1. Identify target leave record if one already exists for this date
  let targetLeaveId = data.existingLeaveId;
  if (!targetLeaveId) {
    const { data: existingLeave } = await supabase
      .from("hrm_leaves")
      .select("id")
      .eq("organization_id", organizationId)
      .eq("employee_id", data.employeeId)
      .lte("start_date", data.dateStr)
      .gte("end_date", data.dateStr)
      .maybeSingle();

    if (existingLeave) {
      targetLeaveId = existingLeave.id;
    }
  }

  if (targetLeaveId) {
    // Update existing leave record
    const { error: updateError } = await supabase
      .from("hrm_leaves")
      .update({
        leave_type: data.leaveType,
        is_paid: data.isPaid,
        reason: data.reason?.trim() || null,
        status: "approved",
        updated_at: new Date().toISOString(),
      })
      .eq("id", targetLeaveId)
      .eq("organization_id", organizationId);

    if (updateError) {
      return { success: false, error: updateError.message };
    }
  } else {
    // Insert new single-day leave record
    const { error: insertError } = await supabase.from("hrm_leaves").insert({
      organization_id: organizationId,
      employee_id: data.employeeId,
      start_date: data.dateStr,
      end_date: data.dateStr,
      leave_type: data.leaveType,
      is_paid: data.isPaid,
      reason: data.reason?.trim() || null,
      status: "approved",
      created_by: user.id,
    });

    if (insertError) {
      return { success: false, error: insertError.message };
    }
  }

  // 2. Set attendance status = 'leave'
  const { error: attError } = await supabase.from("hrm_attendance").upsert(
    {
      organization_id: organizationId,
      employee_id: data.employeeId,
      attendance_date: data.dateStr,
      status: "leave",
      notes: `${data.leaveType} (${data.isPaid ? "Paid" : "Unpaid"})`,
      created_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "employee_id,attendance_date" }
  );

  if (attError) {
    return { success: false, error: attError.message };
  }

  revalidatePath("/dashboard/owner/hrm/attendance");
  return { success: true };
}

export async function getLeaveRecords(filters?: {
  employeeId?: string;
  month?: string; // 'YYYY-MM'
}) {
  const { supabase, organizationId } = await getAuthContext();

  let query = supabase
    .from("hrm_leaves")
    .select(`
      *,
      hrm_employees:employee_id (name, employee_number, designation)
    `)
    .eq("organization_id", organizationId)
    .order("start_date", { ascending: false });

  if (filters?.employeeId && filters.employeeId !== "all") {
    query = query.eq("employee_id", filters.employeeId);
  }

  if (filters?.month) {
    const startMonth = `${filters.month}-01`;
    const [yearStr, monthStr] = filters.month.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const lastDay = new Date(year, month, 0).getDate();
    const endMonth = `${filters.month}-${String(lastDay).padStart(2, "0")}`;
    query = query.lte("start_date", endMonth).gte("end_date", startMonth);
  }

  const { data: leaves, error } = await query;

  if (error) {
    console.error("Error fetching leaves:", error);
    return [];
  }

  return ((leaves || []) as Array<Record<string, unknown>>).map((l) => {
    const empRel = l.hrm_employees as Record<string, unknown> | null;
    return {
      id: String(l.id || ""),
      organization_id: String(l.organization_id || ""),
      employee_id: String(l.employee_id || ""),
      employee_name: String(empRel?.name || "Unknown"),
      employee_number: String(empRel?.employee_number || ""),
      start_date: String(l.start_date || ""),
      end_date: String(l.end_date || ""),
      leave_type: String(l.leave_type || ""),
      is_paid: Boolean(l.is_paid),
      reason: (l.reason as string) || null,
      status: (l.status as "pending" | "approved" | "rejected") || "approved",
      created_at: (l.created_at as string) || undefined,
    };
  }) as HrmLeave[];
}

/**
 * Fetches only actual absence records (status = 'absent').
 * Leave records (paid or unpaid) will NEVER be returned here.
 */
export async function getAbsentRecords(filters?: {
  employeeId?: string;
  month?: string; // 'YYYY-MM'
}) {
  const { supabase, organizationId } = await getAuthContext();

  let query = supabase
    .from("hrm_attendance")
    .select(`
      *,
      hrm_employees:employee_id (name, employee_number, designation, status)
    `)
    .eq("organization_id", organizationId)
    .eq("status", "absent")
    .order("attendance_date", { ascending: false });

  if (filters?.employeeId && filters.employeeId !== "all") {
    query = query.eq("employee_id", filters.employeeId);
  }

  if (filters?.month) {
    const startMonth = `${filters.month}-01`;
    const [yearStr, monthStr] = filters.month.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const lastDay = new Date(year, month, 0).getDate();
    const endMonth = `${filters.month}-${String(lastDay).padStart(2, "0")}`;
    query = query.gte("attendance_date", startMonth).lte("attendance_date", endMonth);
  }

  const { data, error } = await query;
  if (error) {
    console.error("Error loading absent records:", error);
    return [];
  }

  return ((data || []) as Array<Record<string, unknown>>).map((d) => {
    const empRel = d.hrm_employees as Record<string, unknown> | null;
    return {
      id: String(d.id || ""),
      organization_id: String(d.organization_id || ""),
      employee_id: String(d.employee_id || ""),
      employee_name: String(empRel?.name || "Unknown"),
      employee_number: String(empRel?.employee_number || ""),
      designation: String(empRel?.designation || ""),
      employee_status: String(empRel?.status || "active"),
      attendance_date: String(d.attendance_date || ""),
      status: "absent" as const,
      notes: (d.notes as string) || null,
    };
  });
}

export async function applyLeaveAction(data: {
  employeeId: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  isPaid: boolean;
  reason?: string;
}) {
  const { supabase, organizationId, user } = await getAuthContext();

  if (!data.employeeId || !data.startDate || !data.endDate || !data.leaveType) {
    return { success: false, error: "All leave fields are required." };
  }

  if (data.startDate > data.endDate) {
    return { success: false, error: "Start date cannot be after end date." };
  }

  const { error: insertError } = await supabase.from("hrm_leaves").insert({
    organization_id: organizationId,
    employee_id: data.employeeId,
    start_date: data.startDate,
    end_date: data.endDate,
    leave_type: data.leaveType,
    is_paid: data.isPaid,
    reason: data.reason?.trim() || null,
    status: "approved",
    created_by: user.id,
  });

  if (insertError) {
    return { success: false, error: insertError.message };
  }

  // Populate daily attendance records for this date span as 'leave'
  const start = new Date(data.startDate);
  const end = new Date(data.endDate);
  const cur = new Date(start);

  while (cur <= end) {
    const curStr = cur.toISOString().split("T")[0];
    await supabase.from("hrm_attendance").upsert(
      {
        organization_id: organizationId,
        employee_id: data.employeeId,
        attendance_date: curStr,
        status: "leave",
        notes: `${data.leaveType} (${data.isPaid ? "Paid" : "Unpaid"})`,
        created_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "employee_id,attendance_date" }
    );
    cur.setDate(cur.getDate() + 1);
  }

  revalidatePath("/dashboard/owner/hrm/attendance");
  return { success: true };
}

export async function getAttendanceHistoryData(filters?: {
  employeeId?: string;
  month?: string; // 'YYYY-MM'
}) {
  const { supabase, organizationId } = await getAuthContext();

  let query = supabase
    .from("hrm_attendance")
    .select(`
      *,
      hrm_employees:employee_id (name, employee_number, designation, status)
    `)
    .eq("organization_id", organizationId)
    .order("attendance_date", { ascending: false });

  if (filters?.employeeId && filters.employeeId !== "all") {
    query = query.eq("employee_id", filters.employeeId);
  }

  if (filters?.month) {
    const startMonth = `${filters.month}-01`;
    const [yearStr, monthStr] = filters.month.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const lastDay = new Date(year, month, 0).getDate();
    const endMonth = `${filters.month}-${String(lastDay).padStart(2, "0")}`;
    query = query.gte("attendance_date", startMonth).lte("attendance_date", endMonth);
  }

  const { data, error } = await query;
  if (error) {
    console.error("Error loading attendance history:", error);
    return [];
  }

  return ((data || []) as Array<Record<string, unknown>>).map((d) => {
    const empRel = d.hrm_employees as Record<string, unknown> | null;
    return {
      id: String(d.id || ""),
      organization_id: String(d.organization_id || ""),
      employee_id: String(d.employee_id || ""),
      employee_name: String(empRel?.name || "Unknown"),
      employee_number: String(empRel?.employee_number || ""),
      designation: String(empRel?.designation || ""),
      employee_status: String(empRel?.status || "active"),
      attendance_date: String(d.attendance_date || ""),
      status: String(d.status || ""),
      notes: (d.notes as string) || null,
    };
  });
}

export async function getHrmSettings(): Promise<HrmSettings> {
  const { supabase, organizationId } = await getAuthContext();

  const { data } = await supabase
    .from("hrm_settings")
    .select("*")
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (data) {
    return data as HrmSettings;
  }

  // Default fallback settings
  return {
    organization_id: organizationId,
    working_days_schedule: {
      mon: true,
      tue: true,
      wed: true,
      thu: true,
      fri: true,
      sat: true,
      sun: false,
    },
    salary_calculation_method: "calendar_days",
  };
}

export async function updateHrmSettingsAction(settings: {
  working_days_schedule: WorkingDaysSchedule;
  salary_calculation_method: HrmSalaryCalculationMethod;
  monthly_working_days_override?: Record<string, number>;
}) {
  const { supabase, organizationId } = await getAuthContext();

  let overrides = settings.monthly_working_days_override;
  if (overrides === undefined) {
    const existing = await getHrmSettings();
    overrides = existing.monthly_working_days_override || {};
  }

  const { error } = await supabase.from("hrm_settings").upsert(
    {
      organization_id: organizationId,
      working_days_schedule: settings.working_days_schedule,
      salary_calculation_method: settings.salary_calculation_method,
      monthly_working_days_override: overrides,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/owner/hrm/attendance");
  revalidatePath("/dashboard/owner/hrm/payroll");
  return { success: true };
}

/**
 * Safely updates or resets a month-specific working days override.
 * Preserves all other month overrides in the monthly_working_days_override JSONB object.
 */
export async function updateMonthlyWorkingDaysOverrideAction(
  monthStr: string,
  customDays: number | null
) {
  const { supabase, organizationId } = await getAuthContext();

  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) {
    return { success: false, error: "Invalid month format. Expected YYYY-MM." };
  }

  if (customDays !== null) {
    if (!Number.isInteger(customDays) || customDays <= 0 || customDays > 31) {
      return {
        success: false,
        error: "Custom working days must be a whole positive number between 1 and 31.",
      };
    }
  }

  const existingSettings = await getHrmSettings();
  const currentOverrides: Record<string, number> = {
    ...(existingSettings.monthly_working_days_override || {}),
  };

  if (customDays === null) {
    delete currentOverrides[monthStr];
  } else {
    currentOverrides[monthStr] = customDays;
  }

  const { error } = await supabase.from("hrm_settings").upsert(
    {
      organization_id: organizationId,
      working_days_schedule: existingSettings.working_days_schedule,
      salary_calculation_method: existingSettings.salary_calculation_method,
      monthly_working_days_override: currentOverrides,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/dashboard/owner/hrm/attendance");
  revalidatePath("/dashboard/owner/hrm/payroll");
  return { success: true, updatedOverrides: currentOverrides };
}

// ============================================================================
// 3. PAYROLL ACTIONS
// ============================================================================

/**
 * Calculates configured working days in a specific month according to org schedule.
 */
function calculateWorkingDaysForMonth(
  year: number,
  month: number, // 1-12
  schedule: WorkingDaysSchedule
): number {
  const totalDays = new Date(year, month, 0).getDate();
  let workingDays = 0;

  for (let day = 1; day <= totalDays; day++) {
    const d = new Date(year, month - 1, day);
    const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
    let isWorkDay = false;
    switch (dayOfWeek) {
      case 0:
        isWorkDay = schedule.sun;
        break;
      case 1:
        isWorkDay = schedule.mon;
        break;
      case 2:
        isWorkDay = schedule.tue;
        break;
      case 3:
        isWorkDay = schedule.wed;
        break;
      case 4:
        isWorkDay = schedule.thu;
        break;
      case 5:
        isWorkDay = schedule.fri;
        break;
      case 6:
        isWorkDay = schedule.sat;
        break;
    }
    if (isWorkDay) workingDays++;
  }

  return workingDays;
}

export async function getPayrollData(monthStr?: string) {
  const { supabase, organizationId } = await getAuthContext();

  // Default to previous month if not specified
  let targetMonth = monthStr;
  if (!targetMonth) {
    const now = new Date();
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    targetMonth = `${prevMonthDate.getFullYear()}-${String(
      prevMonthDate.getMonth() + 1
    ).padStart(2, "0")}`;
  }

  const settings = await getHrmSettings();

  // Load existing payroll run for target month
  const { data: payroll } = await supabase
    .from("hrm_payrolls")
    .select(`
      *,
      hrm_payroll_items (*)
    `)
    .eq("organization_id", organizationId)
    .eq("payroll_month", targetMonth)
    .maybeSingle();

  const payrollRun = payroll as HrmPayroll | null;
  const items: HrmPayrollItem[] = (payroll?.hrm_payroll_items || []) as HrmPayrollItem[];

  // Compute summary metrics
  const totalAmount = items.reduce((acc, it) => acc + Number(it.net_salary || 0), 0);
  const paidAmount = items
    .filter((it) => it.status === "paid")
    .reduce((acc, it) => acc + Number(it.net_salary || 0), 0);
  const pendingAmount = totalAmount - paidAmount;

  const avgAttendance =
    items.length > 0
      ? items.reduce((acc, it) => acc + Number(it.attendance_percentage || 0), 0) /
        items.length
      : 0;

  return {
    targetMonth,
    settings,
    payroll: payrollRun,
    items,
    stats: {
      totalAmount,
      paidAmount,
      pendingAmount,
      avgAttendance: Math.round(avgAttendance * 10) / 10,
      totalEmployees: items.length,
    },
  };
}

export async function generatePayrollAction(monthStr: string) {
  const { supabase, organizationId, user } = await getAuthContext();

  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) {
    return { success: false, error: "Valid payroll month (YYYY-MM) is required." };
  }

  const [yearStr, monthNumStr] = monthStr.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthNumStr, 10);

  const totalCalendarDays = new Date(year, month, 0).getDate();
  const monthStart = `${monthStr}-01`;
  const monthEnd = `${monthStr}-${String(totalCalendarDays).padStart(2, "0")}`;

  const settings = await getHrmSettings();
  const calculationMethod = settings.salary_calculation_method || "calendar_days";

  // Check manual override for this month, or calculate from schedule
  let configuredWorkingDays =
    settings.monthly_working_days_override?.[monthStr] ||
    calculateWorkingDaysForMonth(year, month, settings.working_days_schedule);

  if (configuredWorkingDays <= 0) {
    configuredWorkingDays = 26; // sensible fallback
  }

  // Find all employees eligible during this month:
  // Eligible if: date_of_joining <= monthEnd AND (last_working_date IS NULL OR last_working_date >= monthStart)
  const { data: employees } = await supabase
    .from("hrm_employees")
    .select("*")
    .eq("organization_id", organizationId)
    .lte("date_of_joining", monthEnd);

  const allEmps = (employees || []) as HrmEmployee[];
  const eligibleEmployees = allEmps.filter((emp) => {
    return !emp.last_working_date || emp.last_working_date >= monthStart;
  });

  if (eligibleEmployees.length === 0) {
    return { success: false, error: "No eligible employees found for this month." };
  }

  // Create or upsert parent payroll record
  const { data: parentPayroll, error: payrollError } = await supabase
    .from("hrm_payrolls")
    .upsert(
      {
        organization_id: organizationId,
        payroll_month: monthStr,
        calculation_method: calculationMethod,
        total_days_in_month: totalCalendarDays,
        configured_working_days: configuredWorkingDays,
        status: "generated",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,payroll_month" }
    )
    .select()
    .single();

  if (payrollError || !parentPayroll) {
    return { success: false, error: payrollError?.message || "Failed to create payroll run." };
  }

  // Delete previous items if regenerating
  await supabase
    .from("hrm_payroll_items")
    .delete()
    .eq("payroll_id", parentPayroll.id);

  let totalPayrollAmount = 0;
  const itemsToInsert: Record<string, unknown>[] = [];

  // Divisor days depending on calculation method
  const divisorDays =
    calculationMethod === "calendar_days" ? totalCalendarDays : configuredWorkingDays;

  for (const emp of eligibleEmployees) {
    // 1. Fetch effective salary for this month from hrm_salary_history
    const { data: salaryRows } = await supabase
      .from("hrm_salary_history")
      .select("monthly_salary, designation")
      .eq("employee_id", emp.id)
      .lte("effective_from", monthEnd)
      .order("effective_from", { ascending: false })
      .limit(1);

    const baseSalary =
      salaryRows && salaryRows[0]?.monthly_salary
        ? Number(salaryRows[0].monthly_salary)
        : Number(emp.current_salary || 0);

    const designation = salaryRows && salaryRows[0]?.designation
      ? salaryRows[0].designation
      : emp.designation;

    const dailyRate = divisorDays > 0 ? baseSalary / divisorDays : 0;

    // 2. Fetch employee attendance for this month
    const { data: attendanceRows } = await supabase
      .from("hrm_attendance")
      .select("attendance_date, status")
      .eq("employee_id", emp.id)
      .gte("attendance_date", monthStart)
      .lte("attendance_date", monthEnd);

    // Also fetch leaves to distinguish paid vs unpaid
    const { data: leaveRows } = await supabase
      .from("hrm_leaves")
      .select("start_date, end_date, is_paid")
      .eq("employee_id", emp.id)
      .lte("start_date", monthEnd)
      .gte("end_date", monthStart);

    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let paidLeaveDays = 0;
    let unpaidLeaveDays = 0;

    for (const att of attendanceRows || []) {
      if (att.status === "present") {
        presentDays++;
      } else if (att.status === "half_day") {
        halfDays++;
      } else if (att.status === "absent") {
        absentDays++;
      } else if (att.status === "leave") {
        // Check if day falls within any paid leave
        const isPaid = (leaveRows || []).some(
          (l) => l.is_paid && att.attendance_date >= l.start_date && att.attendance_date <= l.end_date
        );
        if (isPaid) {
          paidLeaveDays++;
        } else {
          unpaidLeaveDays++;
        }
      }
    }

    // Payable units formula:
    // Present (1) + Half Day (0.5) + Paid Leave (1)
    // If no attendance was explicitly marked, and the employee worked the full month,
    // we calculate attendance percentage based on recorded days.
    const totalRecordedDays = presentDays + halfDays + absentDays + paidLeaveDays + unpaidLeaveDays;
    
    // When records exist, use recorded days.
    // If no attendance records were marked at all for the month, default payable units to divisorDays
    let payableUnits = presentDays + 0.5 * halfDays + paidLeaveDays;
    if (totalRecordedDays === 0) {
      payableUnits = divisorDays;
      presentDays = divisorDays;
    }

    const grossSalary = Math.round(dailyRate * payableUnits * 100) / 100;
    const deductions = 0; // standard clean ERP
    const netSalary = Math.max(0, grossSalary - deductions);
    totalPayrollAmount += netSalary;

    const attendancePct =
      divisorDays > 0 ? Math.min(100, Math.round((payableUnits / divisorDays) * 100)) : 100;

    itemsToInsert.push({
      payroll_id: parentPayroll.id,
      organization_id: organizationId,
      employee_id: emp.id,
      payroll_month: monthStr,
      employee_name: emp.name,
      employee_number: emp.employee_number,
      designation: designation,
      base_monthly_salary: baseSalary,
      calculation_method: calculationMethod,
      divisor_days: divisorDays,
      daily_rate: Math.round(dailyRate * 10000) / 10000,
      eligible_calendar_days: totalCalendarDays,
      eligible_working_days: configuredWorkingDays,
      present_days: presentDays,
      half_days: halfDays,
      paid_leave_days: paidLeaveDays,
      unpaid_leave_days: unpaidLeaveDays,
      absent_days: absentDays,
      payable_units: payableUnits,
      gross_salary: grossSalary,
      deductions: deductions,
      net_salary: netSalary,
      attendance_percentage: attendancePct,
      status: "pending",
    });
  }

  // Bulk insert items
  const { error: itemsError } = await supabase
    .from("hrm_payroll_items")
    .insert(itemsToInsert);

  if (itemsError) {
    console.error("Error inserting payroll items:", itemsError);
    return { success: false, error: itemsError.message };
  }

  // Update total in parent
  await supabase
    .from("hrm_payrolls")
    .update({
      total_amount: totalPayrollAmount,
      total_employees: itemsToInsert.length,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parentPayroll.id);

  // Audit log
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    entity_type: "hrm_payroll",
    entity_id: parentPayroll.id,
    action: "payroll.generated",
    actor_user_id: user.id,
    metadata: {
      payroll_month: monthStr,
      total_employees: itemsToInsert.length,
      total_amount: totalPayrollAmount,
      calculation_method: calculationMethod,
      divisor_days: divisorDays,
    },
  });

  revalidatePath("/dashboard/owner/hrm/payroll");
  return { success: true };
}

export async function updatePayrollStatusAction(
  payrollId: string,
  status: HrmPayrollStatus,
  paymentReference?: string,
  paymentDate?: string
) {
  const { supabase, organizationId, user } = await getAuthContext();

  const updateData: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("hrm_payrolls")
    .update(updateData)
    .eq("id", payrollId)
    .eq("organization_id", organizationId);

  if (error) {
    return { success: false, error: error.message };
  }

  // If marked as paid, update all items
  if (status === "paid") {
    await supabase
      .from("hrm_payroll_items")
      .update({
        status: "paid",
        payment_reference: paymentReference?.trim() || "BANK_TRANSFER",
        payment_date: paymentDate || new Date().toISOString().split("T")[0],
        updated_at: new Date().toISOString(),
      })
      .eq("payroll_id", payrollId)
      .eq("organization_id", organizationId);
  }

  // Audit log
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    entity_type: "hrm_payroll",
    entity_id: payrollId,
    action: `payroll.${status}`,
    actor_user_id: user.id,
    metadata: {
      status,
      payment_reference: paymentReference,
      payment_date: paymentDate,
    },
  });

  revalidatePath("/dashboard/owner/hrm/payroll");
  return { success: true };
}

export async function markPayrollItemPaidAction(
  itemId: string,
  paymentReference: string,
  paymentDate: string
) {
  const { supabase, organizationId, user } = await getAuthContext();

  const { error } = await supabase
    .from("hrm_payroll_items")
    .update({
      status: "paid",
      payment_reference: paymentReference.trim(),
      payment_date: paymentDate,
      updated_at: new Date().toISOString(),
    })
    .eq("id", itemId)
    .eq("organization_id", organizationId);

  if (error) {
    return { success: false, error: error.message };
  }

  // Audit log
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    entity_type: "hrm_payroll_item",
    entity_id: itemId,
    action: "payroll_item.paid",
    actor_user_id: user.id,
    metadata: {
      payment_reference: paymentReference,
      payment_date: paymentDate,
    },
  });

  revalidatePath("/dashboard/owner/hrm/payroll");
  return { success: true };
}

export async function getEmployeePayslipData(payrollItemId: string) {
  const { supabase, organizationId } = await getAuthContext();

  const { data: item, error: itemError } = await supabase
    .from("hrm_payroll_items")
    .select("*")
    .eq("id", payrollItemId)
    .eq("organization_id", organizationId)
    .single();

  if (itemError || !item) return null;

  const { data: employee } = await supabase
    .from("hrm_employees")
    .select("*")
    .eq("id", item.employee_id)
    .maybeSingle();

  const orgDocHeader = await getOrganizationDocumentHeader(organizationId);

  return {
    item: item as HrmPayrollItem,
    employee: employee as HrmEmployee | null,
    organization: orgDocHeader,
  };
}
