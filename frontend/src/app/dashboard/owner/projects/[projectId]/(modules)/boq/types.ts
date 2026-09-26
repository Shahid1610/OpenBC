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
  description: string | null;
  name: string | null;
  note: string | null;
  unit: string | null;
  agreed_quantity: number;
  rate: number;
  kind: BoqItemKind;
  item_type: BoqItemType;
  material_id: string | null;
  material_item_id: string | null;
  phase_id: string | null;
  agreed_amount: number;
  created_at: string;
  updated_at: string;
  section?: BoqSection | null;
  material?: BoqMaterial | null;
  current_progress?: BoqItemProgress | null;
  linked_mr_count?: number;
  linked_material_item?: {
    id: string;
    material_id: string | null;
    description: string;
    unit: string;
    agreed_quantity: number;
    measured_quantity: number;
    material_name: string | null;
  } | null;
}

export interface BoqEquipmentPlan {
  id: string;
  boq_item_id: string;
  equipment_name: string;
  planned_usage: number;
}

export interface BoqItemProgressConfig {
  boq_item_id: string;
  material_enabled: boolean;
  labour_enabled: boolean;
  labour_planned_target: number | null;
  equipment_enabled: boolean;
}

/* BOM component (20261002000000): an inventory material a work item consumes,
   with a required/planned quantity driving per-component tracker progress. */
export interface BoqItemMaterial {
  id: string;
  boq_item_id: string;
  material_id: string;
  required_quantity: number;
  material_name: string | null;
  unit_of_measure: string | null;
  item_code: string | null;
}

export interface BoqLabourLog {
  id: string;
  boq_item_id: string;
  headcount: number;
  log_date: string;
  note: string | null;
  logged_by: string | null;
  created_at: string;
  profile?: {
    id: string;
    full_name?: string | null;
  } | null;
}

export interface BoqEquipmentLog {
  id: string;
  boq_item_id: string;
  machine_name: string;
  usage_quantity: number;
  log_date: string;
  note: string | null;
  logged_by: string | null;
  created_at: string;
  profile?: {
    id: string;
    full_name?: string | null;
  } | null;
}

export interface BoqMaterialIssue {
  id: string;
  transaction_number: string | null;
  material_id: string | null;
  material_name: string | null;
  unit_of_measure: string | null;
  quantity: number;
  notes: string | null;
  issued_to_name: string | null;
  created_at: string;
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
    name: string | null;
    description: string | null;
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
  progressConfigs: Record<string, BoqItemProgressConfig>;
  labourLogs: Record<string, BoqLabourLog[]>;
  equipmentPlan: Record<string, BoqEquipmentPlan[]>;
  itemMaterials: Record<string, BoqItemMaterial[]>;
  materialIssues: Record<string, BoqMaterialIssue[]>;
  milestoneProgress: Record<string, number>;
  milestoneStatuses: Record<string, string>;
  stockMaterials: Record<string, number>;
  estimate: EstimateReference | null;
  currentUserId: string;
  isOwner: boolean;
  captures: BoqMaterialCapture[];
}

export interface BoqCaptureCandidate {
  id: string;
  itemNumber: number;
  description: string | null;
  unit: string | null;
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
    name: string | null;
    description: string | null;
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
  agreedQty: number;
  measuredQty: number;
  progressPct: number;
}
