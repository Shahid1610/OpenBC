export type HrmGender = "male" | "female" | "other";
export type HrmEmployeeStatus = "active" | "former";
export type HrmAttendanceStatus = "present" | "half_day" | "absent" | "leave";
export type HrmLeaveStatus = "pending" | "approved" | "rejected";
export type HrmSalaryCalculationMethod = "calendar_days" | "working_days";
export type HrmPayrollStatus = "generated" | "reviewed" | "approved" | "paid";
export type HrmPayrollItemStatus = "pending" | "paid";

export interface WorkingDaysSchedule {
  mon: boolean;
  tue: boolean;
  wed: boolean;
  thu: boolean;
  fri: boolean;
  sat: boolean;
  sun: boolean;
}

export interface HrmEmployee {
  id: string;
  organization_id: string;
  employee_number: string;
  name: string;
  designation: string;
  gender: HrmGender;
  date_of_birth: string;
  phone: string;
  email?: string | null;
  date_of_joining: string;
  current_salary: number;
  status: HrmEmployeeStatus;
  last_working_date?: string | null;
  leaving_reason?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface HrmEmploymentPeriod {
  id: string;
  organization_id: string;
  employee_id: string;
  period_number: number;
  joining_date: string;
  last_working_date?: string | null;
  designation: string;
  initial_salary: number;
  leaving_reason?: string | null;
  is_current: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface HrmSalaryHistory {
  id: string;
  organization_id: string;
  employee_id: string;
  effective_from: string;
  monthly_salary: number;
  designation: string;
  remarks?: string | null;
  created_at?: string;
}

export interface HrmAttendance {
  id: string;
  organization_id: string;
  employee_id: string;
  attendance_date: string;
  status: HrmAttendanceStatus;
  notes?: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface HrmLeave {
  id: string;
  organization_id: string;
  employee_id: string;
  employee_name?: string;
  employee_number?: string;
  start_date: string;
  end_date: string;
  leave_type: string;
  is_paid: boolean;
  reason?: string | null;
  status: HrmLeaveStatus;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface HrmSettings {
  id?: string;
  organization_id: string;
  working_days_schedule: WorkingDaysSchedule;
  monthly_working_days_override?: Record<string, number>;
  salary_calculation_method: HrmSalaryCalculationMethod;
  created_at?: string;
  updated_at?: string;
}

export interface HrmPayroll {
  id: string;
  organization_id: string;
  payroll_month: string; // 'YYYY-MM'
  calculation_method: HrmSalaryCalculationMethod;
  total_days_in_month: number;
  configured_working_days: number;
  total_amount: number;
  total_employees: number;
  status: HrmPayrollStatus;
  created_at?: string;
  updated_at?: string;
  items?: HrmPayrollItem[];
}

export interface HrmPayrollItem {
  id: string;
  payroll_id: string;
  organization_id: string;
  employee_id: string;
  payroll_month: string;
  employee_name: string;
  employee_number: string;
  designation: string;
  base_monthly_salary: number;
  calculation_method: string;
  divisor_days: number;
  daily_rate: number;
  eligible_calendar_days: number;
  eligible_working_days: number;
  present_days: number;
  half_days: number;
  paid_leave_days: number;
  unpaid_leave_days: number;
  absent_days: number;
  payable_units: number;
  gross_salary: number;
  deductions: number;
  net_salary: number;
  attendance_percentage: number;
  status: HrmPayrollItemStatus;
  payment_reference?: string | null;
  payment_date?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface EmployeeProfileData {
  employee: HrmEmployee;
  periods: HrmEmploymentPeriod[];
  salaryHistory: HrmSalaryHistory[];
  attendanceSummary: {
    totalRecorded: number;
    present: number;
    halfDay: number;
    absent: number;
    leave: number;
  };
  recentAttendance: HrmAttendance[];
  payrollHistory: HrmPayrollItem[];
}
