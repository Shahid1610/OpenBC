export type TransactionType = "received" | "issued" | "returned";

export interface Material {
  id: string;
  organization_id: string;
  item_code: string;
  name: string;
  category: string;
  unit_of_measure: string;
  description: string | null;
  standard_unit_cost: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SiteInventoryItem {
  id: string;
  organization_id: string;
  project_id: string;
  material_id: string;
  quantity_on_hand: number;
  minimum_stock_level: number;
  reorder_quantity: number | null;
  storage_location: string | null;
  last_received_at: string | null;
  last_issued_at: string | null;
  updated_at: string;
  material?: Material;
}

export interface InventoryTransaction {
  id: string;
  organization_id: string;
  project_id: string;
  material_id: string;
  transaction_number: string;
  transaction_type: TransactionType;
  quantity: number;
  unit_cost: number | null;
  total_cost: number | null;
  balance_after: number;
  reference_number: string | null;
  supplier_name: string | null;
  contractor_crew_id: string | null;
  worker_id: string | null;
  task_id: string | null;
  phase_id: string | null;
  issued_to_name: string | null;
  original_transaction_id: string | null;
  material_request_id: string | null;
  notes: string | null;
  created_by: string;
  created_at: string;
  material?: Material;
  contractor_crew?: { id: string; company_name: string } | null;
  worker?: { id: string; full_name: string; worker_code: string } | null;
  task?: { id: string; title: string } | null;
  phase?: { id: string; name: string } | null;
}

export interface CreateMaterialInput {
  name: string;
  category: string;
  unit_of_measure: string;
  description?: string;
  standard_unit_cost?: number | null;
}

export interface UpdateMaterialInput {
  name?: string;
  category?: string;
  unit_of_measure?: string;
  description?: string | null;
  standard_unit_cost?: number | null;
  is_active?: boolean;
}

export interface ReceiveMaterialInput {
  material_id: string;
  quantity: number;
  unit_cost?: number | null;
  reference_number?: string;
  supplier_name?: string;
  notes?: string;
}

export interface IssueMaterialInput {
  material_id: string;
  quantity: number;
  contractor_crew_id?: string | null;
  worker_id?: string | null;
  task_id?: string | null;
  phase_id?: string | null;
  issued_to_name?: string | null;
  notes?: string;
}

export interface ReturnMaterialInput {
  material_id: string;
  quantity: number;
  contractor_crew_id?: string | null;
  worker_id?: string | null;
  original_transaction_id?: string | null;
  notes?: string;
}

export interface RecipientCrew {
  id: string;
  company_name: string;
}

export interface RecipientWorker {
  id: string;
  full_name: string;
  worker_code: string;
}

export interface ProjectTask {
  id: string;
  title: string;
}

export interface ProjectPhase {
  id: string;
  name: string;
}
