export type BoqItemType = "work" | "material";
export type BoqItemKind =
  | "work"
  | "labour"
  | "equipment_hire"
  | "material";

export interface BoqSection {
  id: string;
  project_id: string;
  name: string;
  category: string;
  sequence: number;
  agreed_amount: number;
  phase_id: string | null;
  created_at: string;
}

export interface BoqProjectPhase {
  id: string;
  name: string;
  description: string | null;
  sequence: number;
}

export interface BoqMaterial {
  id: string;
  item_code: string;
  name: string;
  unit_of_measure: string;
  standard_unit_cost: number | null;
}

export interface BoqItemProgress {
  boq_item_id: string;
  measured_quantity: number;
  last_logged_at: string | null;
}

export interface BoqItem {
  id: string;
  project_id: string;
  section_id: string;
  item_number: number;
  description: string;
  unit: string;
  agreed_quantity: number;
  rate: number;
  kind: BoqItemKind;
  item_type: BoqItemType;
  material_id: string | null;
  phase_id: string | null;
  agreed_amount: number;
  created_at: string;
  updated_at: string;
  section?: BoqSection | null;
  material?: BoqMaterial | null;
  current_progress?: BoqItemProgress | null;
  linked_mr_count?: number;
}

export interface BoqMeasurementLog {
  id: string;
  boq_item_id: string;
  quantity_measured: number;
  note: string | null;
  logged_by: string | null;
  logged_at: string;
  boq_item?: {
    id: string;
    item_number: number;
    description: string;
    unit: string;
    agreed_quantity: number;
    rate: number;
    item_type: BoqItemType;
  } | null;
  profile?: {
    id: string;
    full_name?: string | null;
    email?: string | null;
  } | null;
}

export interface EstimateReference {
  id: string;
  estimate_number: string;
  total_amount: number;
  status: string;
}

export interface BoqDashboardData {
  items: BoqItem[];
  sections: BoqSection[];
  logs: BoqMeasurementLog[];
  materials: BoqMaterial[];
  inventoryMaterials: BoqMaterial[];
  phases: BoqProjectPhase[];
  progressMap: Record<string, BoqItemProgress>;
  estimate: EstimateReference | null;
  currentUserId: string;
  isOwner: boolean;
  captures: BoqMaterialCapture[];
}

export interface BoqCaptureCandidate {
  id: string;
  itemNumber: number;
  description: string;
  unit: string;
  remainingAllowed: number;
}

export interface BoqCaptureApplication {
  id: string;
  quantity: number;
  appliedAt: string;
  measurementLogId: string;
  inventoryTransactionId: string | null;
  boq_item: {
    id: string;
    item_number: number;
    description: string;
    unit: string;
  } | null;
}

export interface BoqMaterialCapture {
  id: string;
  inventoryTransactionId: string;
  materialId: string;
  materialName: string;
  unit: string;
  quantity: number;
  status: "pending" | "applied" | "skipped";
  source: "manual" | "grn";
  referenceNumber: string | null;
  supplierName: string | null;
  transactionNumber: string | null;
  createdAt: string;
  appliedQuantity: number;
  pendingQuantity: number;
  candidates: BoqCaptureCandidate[];
  applications: BoqCaptureApplication[];
}

export interface SectionSummary {
  section: BoqSection;
  items: BoqItem[];
  itemCount: number;
  workCount: number;
  materialCount: number;
  clientPrice: number;
  itemsInBoq: number;
  valueDone: number;
  progressPct: number;
  statusPill: string;
  statusColor: "green" | "red" | "gray";
}
