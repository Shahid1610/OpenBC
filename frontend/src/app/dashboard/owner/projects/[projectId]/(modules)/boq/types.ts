export type BoqItemType = "work";
/* 'work' is the only kind left. 'labour' and 'equipment_hire' were retired in
   20261013000000, then the standalone 'material' kind in 20261014000000.
   Note this is NOT the Material PROGRESS TRACKER, which is configured per work
   line (boq_item_progress_config.material_enabled) and reads its usage from the
   work line's BOM plus the stock ledger. */
export type BoqItemKind = "work";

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
  phase_id: string | null;
  agreed_amount: number;
  created_at: string;
  updated_at: string;
  section?: BoqSection | null;
  current_progress?: BoqItemProgress | null;
  linked_mr_count?: number;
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
}

export interface SectionSummary {
  section: BoqSection;
  items: BoqItem[];
  itemCount: number;
  agreedQty: number;
  measuredQty: number;
  progressPct: number;
}
