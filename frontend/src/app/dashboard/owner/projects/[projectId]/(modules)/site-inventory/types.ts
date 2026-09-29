export interface InventoryMaterial {
  id: string;
  name: string;
  category: string;
  unitOfMeasure: string;
  standardUnitCost: number | null;
}

export interface StockItem {
  materialId: string;
  name: string;
  category: string;
  quantityOnHand: number;
  minimumStockLevel: number;
  unit: string;
  value: number;
  lastDelivery: string | null;
}

export interface ReturnRow {
  id: string;
  date: string;
  materialName: string;
  quantity: number;
  unit: string;
  returnedFrom: string | null;
  reason: string | null;
}

export interface GrnDeliveryRow {
  id: string;
  date: string;
  poNumber: string;
  materialName: string;
  quantity: number;
  unit: string;
  receivedBy: string | null;
}

export interface TransactionHistoryRow {
  id: string;
  materialId: string;
  date: string;
  type: string;
  quantity: number;
  unitCost: number | null;
  unit: string;
  balanceAfter: number;
  referenceNumber: string | null;
  notes: string | null;
}

export interface InventorySummary {
  materialsTracked: number;
  lowStock: number;
  stockValue: number;
  procurementDeliveries: number;
  returns: number;
}

/* One material a BOQ work line consumes, from its BOM (boq_item_materials).
   required_quantity is the planned cap; issued is the sum of the stock ledger
   rows (inventory_transactions, transaction_type = 'issued') recorded against
   the work line for this material, so remaining = required − issued. */
export interface BoqWorkLineMaterial {
  materialId: string;
  materialName: string;
  unit: string;
  requiredQuantity: number;
  issuedQuantity: number;
  remainingQuantity: number;
  stockOnHand: number;
}

/* A BOQ work line an inventory issue can be applied to. Eligible when it has
   at least one BOM material with remaining > 0 — i.e. material that can still
   be logged against it. The dialog picks the work line first, then one of its
   materials, mirroring the BOQ progress-tracker's own BOM flow. */
export interface BoqWorkLineOption {
  id: string;
  itemNumber: number | null;
  description: string;
  materials: BoqWorkLineMaterial[];
}

export interface SiteInventoryData {
  materials: InventoryMaterial[];
  stockItems: StockItem[];
  returns: ReturnRow[];
  grnDeliveries: GrnDeliveryRow[];
  history: TransactionHistoryRow[];
  summary: InventorySummary;
  boqWorkLines: BoqWorkLineOption[];
}