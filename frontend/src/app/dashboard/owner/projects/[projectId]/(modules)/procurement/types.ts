export type CatalogItemStatus = "active" | "inactive";
export type ProcurementPath = "simple_purchase" | "full_sourcing";
export type MaterialRequestStatus = "pending" | "approved" | "rejected" | "fulfilled";
export type PriorityLevel = "low" | "medium" | "high" | "urgent";
export type RfqStatus = "open" | "quoted" | "awarded" | "cancelled";
export type RfqInvitationStatus = "invited" | "quoted" | "declined";
export type PurchaseOrderSource = "direct" | "rfq";
export type PurchaseOrderStatus = "pending" | "approved" | "in_transit" | "delivered" | "cancelled";

export type PoGrnStatus = "not_received" | "partially_received" | "received";

export type PoInvoiceStatus = "unpaid" | "partially_paid" | "paid";
export type GrnStatus = "pending" | "completed";
export type InvoiceStatus = "unpaid" | "partially_paid" | "paid" | "overdue";

export interface Vendor {
  id: string;
  organization_id: string;
  vendor_code: string | null;
  name: string;
  category: string | null;
  contact_person: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  gstin: string | null;
  rating: number | null;
  status: CatalogItemStatus;
  created_at: string;
  updated_at: string;
  // Computed live metrics
  business_volume?: number;
  open_pos_count?: number;
}

export interface Material {
  id: string;
  organization_id: string;
  item_code: string;
  name: string;
  category: string | null;
  unit_of_measure: string;
  standard_unit_cost: number | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  preferred_vendor_id?: string | null;
  preferred_vendor?: Pick<Vendor, "id" | "name" | "category"> | null;
}

export interface MaterialRequestItem {
  id: string;
  material_request_id: string;
  material_id: string;
  quantity: number;
  unit: string;
  material?: Material;
}

export interface MaterialRequestAuditEntry {
  id: string;
  action: string;
  actor_name: string;
  actor_type?: string;
  created_at: string;
  metadata?: Record<string, unknown>;
}

export interface MaterialRequest {
  id: string;
  project_id: string;
  request_number: string | null;
  procurement_path: ProcurementPath;
  status: MaterialRequestStatus;
  urgency: PriorityLevel;
  required_by: string | null;
  notes: string | null;
  requested_by: string | null;
  preferred_vendor_id?: string | null;
  created_at: string;
  updated_at: string;
  items?: MaterialRequestItem[];
  // Resolved requester and approval metadata
  requested_by_name?: string | null;
  requester_type?: "Builder" | "Staff";
  rejection_reason?: string | null;
  approved_by_name?: string | null;
  approved_at?: string | null;
  rejected_by_name?: string | null;
  rejected_at?: string | null;
  audit_trail?: MaterialRequestAuditEntry[];
}

export interface RfqItem {
  id: string;
  rfq_id: string;
  material_id: string;
  quantity: number;
  unit: string;
  material?: Material;
}

export interface RfqVendorInvitation {
  id: string;
  rfq_id: string;
  vendor_id: string;
  status: RfqInvitationStatus;
  invited_at: string;
  vendor?: Vendor;
}

export interface RfqQuoteItem {
  id: string;
  quote_id: string;
  rfq_item_id: string;
  unit_price: number;
  line_total: number;
  bill_price?: number | null;
  rfq_item?: RfqItem;
}

export interface RfqQuote {
  id: string;
  rfq_id: string;
  vendor_id: string;
  total_amount: number;
  discount_amount: number;
  notes: string | null;
  submitted_at: string;
  entered_by: string | null;
  vendor?: Vendor;
  items?: RfqQuoteItem[];
}

export interface Rfq {
  id: string;
  project_id: string;
  material_request_id: string | null;
  rfq_number: string | null;
  title: string;
  status: RfqStatus;
  urgency: PriorityLevel;
  quote_due_date: string | null;
  notes: string | null;
  requested_by: string | null;
  awarded_quote_id: string | null;
  created_at: string;
  updated_at: string;
  items?: RfqItem[];
  invitations?: RfqVendorInvitation[];
  quotes?: RfqQuote[];
  material_request?: MaterialRequest;
  awarded_quote?: RfqQuote;
}

export interface PurchaseOrderItem {
  id: string;
  purchase_order_id: string;
  material_id: string;
  material_request_item_id: string | null;
  quantity: number;
  unit: string;
  unit_price: number;
  line_total: number;
  material?: Material;
}

export interface PurchaseOrder {
  id: string;
  project_id: string;
  vendor_id: string;
  po_number: string | null;
  source: PurchaseOrderSource;
  material_request_id: string | null;
  rfq_id: string | null;
  rfq_quote_id: string | null;
  status: PurchaseOrderStatus;
  grn_status: PoGrnStatus;
  invoice_status: PoInvoiceStatus;
  expected_delivery_date: string | null;
  total_amount: number;
  discount_amount: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  vendor?: Vendor;
  items?: PurchaseOrderItem[];
}

export interface GrnItem {
  id: string;
  grn_id: string;
  purchase_order_item_id: string;
  good_quantity: number;
  remarks: string | null;
  po_item?: PurchaseOrderItem;
}

export interface GoodsReceiptNote {
  id: string;
  purchase_order_id: string;
  grn_number: string | null;
  received_date: string;
  status: GrnStatus;
  notes: string | null;
  received_by: string | null;
  created_at: string;
  updated_at: string;
  items?: GrnItem[];
  purchase_order?: PurchaseOrder;
}

export interface VendorInvoice {
  id: string;
  purchase_order_id: string;
  vendor_id: string;
  invoice_number: string;
  invoice_date: string;
  amount: number;
  due_date: string | null;
  paid_amount: number;
  outstanding_amount: number;
  status: InvoiceStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  vendor?: Vendor;
  purchase_order?: PurchaseOrder;
}

export interface ProcurementData {
  materialRequests: MaterialRequest[];
  rfqs: Rfq[];
  purchaseOrders: PurchaseOrder[];
  goodsReceiptNotes: GoodsReceiptNote[];
  vendorInvoices: VendorInvoice[];
  vendors: Vendor[];
  materials: Material[];
}
