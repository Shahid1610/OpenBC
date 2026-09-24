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

/* A BOQ "Material used" line an inventory issue can be applied to. Kept in
   the inventory data so Issue Stock can optionally reflect on the BOQ. */
export interface BoqMaterialLineOption {
  id: string;
  itemNumber: number | null;
  description: string;
  materialId: string;
  unit: string;
  agreedQuantity: number;
  measuredQuantity: number;
  remainingQuantity: number;
}

export interface SiteInventoryData {
  materials: InventoryMaterial[];
  stockItems: StockItem[];
  returns: ReturnRow[];
  grnDeliveries: GrnDeliveryRow[];
  history: TransactionHistoryRow[];
  summary: InventorySummary;
  boqMaterialLines: BoqMaterialLineOption[];
}