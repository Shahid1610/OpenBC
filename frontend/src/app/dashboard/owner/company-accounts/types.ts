export type CompanyTransactionType = "income" | "expense";

export interface ManualTransactionRow {
  id: string;
  type: CompanyTransactionType;
  amount: number;
  entry_date: string;
  description: string;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectProfitRow {
  project_id: string;
  project_name: string;
  net: number;
  direct: number | null;
  hidden: number | null;
}

export interface PayrollRunRow {
  id: string;
  payroll_month: string;
  total_amount: number;
  total_employees: number;
}

export interface CompanyAccountsData {
  month: string;
  manualRows: ManualTransactionRow[];
  projectRows: ProjectProfitRow[];
  payrollRows: PayrollRunRow[];
  isOwner: boolean;
}

export interface CompanyTransactionInput {
  type: CompanyTransactionType;
  amount: number;
  entry_date: string;
  description: string;
}