export type CostSpendSource =
  | "manual"
  | "procurement_grn"
  | "attendance"
  | "fuel_log"
  | "petty_cash";

export type BoqCategory =
  | "material"
  | "equipment"
  | "labour"
  | "subcontractor"
  | "other"
  | "contingency";

export interface BoqItemReference {
  id: string;
  item_number: number;
  description: string;
  unit: string;
  category: BoqCategory;
  agreed_quantity: number;
  rate: number;
  agreed_amount: number;
}

export interface BoqItemCostSummary {
  boq_item_id: string;
  project_id: string;
  budget: number;
  actual: number;
  variance: number;
  spent_percent: number;
  boq_item?: BoqItemReference | null;
  measured_quantity_to_date?: number | null;
  work_done_percent?: number | null;
}

export interface CostSpendEntry {
  id: string;
  boq_item_id: string;
  amount: number;
  note: string | null;
  entry_date: string;
  source_type: CostSpendSource;
  source_id: string | null;
  recorded_by: string | null;
  created_at: string;
  boq_item?: {
    id: string;
    item_number: number;
    description: string;
    category: BoqCategory;
  } | null;
  recorder?: {
    id: string;
    full_name?: string | null;
    email?: string | null;
  } | null;
}

export type PaceCheckStatus =
  | "on_track"
  | "ahead_of_budget"
  | "cost_overrun"
  | "no_budget";

export interface PaceCheckSummary {
  totalBudget: number;
  totalActual: number;
  totalVariance: number;
  budgetSpentPercent: number;
  overallWorkDonePercent: number;
  paceStatus: PaceCheckStatus;
  paceDifference: number; // overallWorkDonePercent - budgetSpentPercent
}

export interface CostControlDashboardData {
  costSummaries: BoqItemCostSummary[];
  spendEntries: CostSpendEntry[];
  boqItems: BoqItemReference[];
  paceCheck: PaceCheckSummary;
  currentUserId: string;
  isOwner: boolean;
}

export interface ManualSpendInput {
  boq_item_id: string;
  amount: number;
  note?: string | null;
  entry_date?: string;
}
