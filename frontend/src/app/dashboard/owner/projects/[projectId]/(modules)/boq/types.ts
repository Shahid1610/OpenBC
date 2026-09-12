export type BoqCategory = "material" | "equipment" | "labour" | "subcontractor" | "other";

export interface Material {
  id: string;
  item_code: string;
  name: string;
  category: string | null;
  unit_of_measure: string;
}

export interface ProjectPhase {
  id: string;
  name: string;
}

export interface BoqItemCurrentProgress {
  boq_item_id: string;
  measured_quantity_to_date: number;
  logged_at: string;
}

export interface BoqItem {
  id: string;
  project_id: string;
  source_estimate_item_id: string | null;
  item_number: number;
  description: string;
  unit: string;
  agreed_quantity: number;
  rate: number;
  category: BoqCategory;
  material_id: string | null;
  phase_id: string | null;
  agreed_amount: number;
  created_at: string;
  updated_at: string;
  material?: Material | null;
  phase?: ProjectPhase | null;
  current_progress?: BoqItemCurrentProgress | null;
  linked_mr_count?: number;
}

export interface BoqMeasurementLog {
  id: string;
  boq_item_id: string;
  measured_quantity_to_date: number;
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
  } | null;
  profile?: {
    id: string;
    full_name?: string | null;
    email?: string | null;
  } | null;
}

export interface BoqDashboardData {
  items: BoqItem[];
  logs: BoqMeasurementLog[];
  materials: Material[];
  phases: ProjectPhase[];
  currentUserId: string;
  isOwner: boolean;
}
