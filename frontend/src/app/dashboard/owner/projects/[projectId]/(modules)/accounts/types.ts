export type CostSpendSource = "manual" | "procurement_grn" | "attendance" | "petty_cash";

export type BoqItemKind =
  | "work"
  | "labour"
  | "equipment_hire"
  | "material";

export type BoqSectionCategory =
  | "earthwork"
  | "structural"
  | "masonry"
  | "electrical"
  | "plumbing";

export type ClientPaymentMethod =
  | "bank_transfer"
  | "cheque"
  | "cash"
  | "upi"
  | "other";

/**
 * A single BOQ line with the three-layer profit model:
 *   billed   = what the client pays (rate x agreed qty)
 *   standard = catalog / original cost basis (nullable when unknown)
 *   spent    = what it actually cost us (ledger)
 *   direct   = billed - standard (markup profit)
 *   hidden   = standard - spent (bought below list price)
 *   net      = billed - spent
 */
export interface ProfitLine {
  boq_item_id: string;
  item_number: number | null;
  description: string | null;
  unit: string | null;
  kind: BoqItemKind | null;
  section_id: string | null;
  section_category: BoqSectionCategory | null;
  section_sequence: number | null;
  agreed_quantity: number;
  rate: number;
  billed: number;
  standard: number | null;
  standard_detail: string | null;
  spent: number;
  direct: number | null;
  hidden: number | null;
  net: number;
  measured_quantity: number;
  work_done_pct: number;
}

export interface ProfitSectionGroup {
  section_id: string;
  category: BoqSectionCategory | null;
  sequence: number | null;
  billed: number;
  standard: number | null;
  spent: number;
  direct: number | null;
  hidden: number | null;
  net: number;
  lines: ProfitLine[];
}

/**
 * A realized hidden-profit saving: a purchase-order material line bought below
 * its catalog price, or a negotiated PO-level discount.
 */
export interface HiddenSavingRow {
  key: string;
  kind: "material" | "po_discount";
  title: string;
  purchase_order_id: string | null;
  po_date: string | null;
  quantity: number | null;
  unit: string | null;
  standard_unit: number | null;
  actual_unit: number | null;
  standard_value: number | null;
  actual_value: number | null;
  saving: number;
  linked_to_boq: boolean | null;
}

export interface ProjectLevelSpend {
  source_type: CostSpendSource;
  amount: number;
}

export interface CostSpendEntry {
  id: string;
  boq_item_id: string | null;
  project_id: string;
  amount: number;
  note: string | null;
  entry_date: string;
  source_type: CostSpendSource;
  source_id: string | null;
  recorded_by: string | null;
  created_at: string;
  item?: {
    id: string;
    item_number: number;
    description: string;
    unit: string;
  } | null;
  recorder?: {
    id: string;
    full_name?: string | null;
    email?: string | null;
  } | null;
}

export interface ClientPayment {
  id: string;
  project_id: string;
  amount: number;
  payment_date: string;
  method: ClientPaymentMethod;
  reference: string | null;
  note: string | null;
  recorded_by: string | null;
  created_at: string;
  recorder?: {
    id: string;
    full_name?: string | null;
    email?: string | null;
  } | null;
}

export interface ProfitTotals {
  billed: number;
  standard: number | null;
  spent: number;
  direct: number | null;
  hidden: number | null;
  net: number;
  unattributed: number | null;
  margin_pct: number | null;
  direct_pct: number | null;
  spent_pct_of_billed: number | null;
}

export interface CollectionsSummary {
  billed: number;
  received: number;
  outstanding: number;
  collected_pct: number | null;
}

export type PaceCheckStatus =
  | "on_track"
  | "ahead_of_budget"
  | "cost_overrun"
  | "no_budget";

export interface PaceCheckSummary {
  totalBilled: number;
  budgetSpentPercent: number;
  overallWorkDonePercent: number;
  paceStatus: PaceCheckStatus;
  paceDifference: number;
}

export interface AccountsData {
  lines: ProfitLine[];
  sections: ProfitSectionGroup[];
  projectLevelSpend: ProjectLevelSpend[];
  hiddenSavings: HiddenSavingRow[];
  linkedSavingsTotal: number;
  unallocatedSavingsTotal: number;
  poDiscountsTotal: number;
  totals: ProfitTotals;
  paceCheck: PaceCheckSummary;
  collections: CollectionsSummary;
  clientPayments: ClientPayment[];
  spendEntries: CostSpendEntry[];
  currentUserId: string;
  isOwner: boolean;
}

export interface ManualSpendInput {
  boq_item_id: string;
  amount: number;
  note?: string | null;
  entry_date?: string;
}

export interface ClientPaymentInput {
  amount: number;
  payment_date: string;
  method: ClientPaymentMethod;
  reference?: string;
  note?: string;
}