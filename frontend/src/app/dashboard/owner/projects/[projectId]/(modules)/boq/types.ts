export type BoqItemType = "work" | "material";
export type BoqItemKind =
  | "work"
  | "labour"
  | "equipment_hire"
  | "material"
  | "consumable";

export interface BoqSection {
  id: string;
  project_id: string;
  name: string;
  category: string;
  sequence: number;
  agreed_amount: number;
  created_at: string;
}

export interface BoqMaterial {
  id: string;
  item_code: string;
  name: string;
  unit_of_measure: string;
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
  quantity_delta: number;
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
  progressMap: Record<string, BoqItemProgress>;
  estimate: EstimateReference | null;
  currentUserId: string;
  isOwner: boolean;
}

export interface SectionSummary {
  section: BoqSection;
  items: BoqItem[];
  itemCount: number;
  workCount: number;
  materialCount: number;
  agreedFromEstimate: number;
  itemsInBoq: number;
  valueDone: number;
  progressPct: number;
  statusPill: string;
  statusColor: "green" | "red" | "gray";
}
