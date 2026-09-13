"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconBox,
  IconPlus,
  IconSearch,
  IconCheck,
  IconX,
  IconFileText,
  IconTruckDelivery,
  IconReceipt,
  IconUsers,
  IconChecklist,
  IconCategory,
  IconLoader2,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MaterialRequestDialog } from "./material-request-dialog";
import { RfqDialog } from "./rfq-dialog";
import { PurchaseOrderDialog } from "./purchase-order-dialog";
import { GoodsReceiptDialog } from "./goods-receipt-dialog";
import { VendorInvoiceDialog } from "./vendor-invoice-dialog";
import { VendorCreateDialog } from "./vendor-create-dialog";
import { MaterialCreateDialog } from "./material-create-dialog";
import { MaterialRequestViewDialog } from "./material-request-view-dialog";
import {
  approveMaterialRequestAction,
  rejectMaterialRequestAction,
  getRfqByIdAction,
} from "./actions";
import type {
  ProcurementData,
  Rfq,
  PurchaseOrder,
  VendorInvoice,
  MaterialRequest,
  GoodsReceiptNote,
} from "./types";

export function ProcurementDashboard({
  projectId,
  projectName,
  data,
  canApprove = true,
}: {
  projectId: string;
  projectName: string;
  data: ProcurementData;
  canApprove?: boolean;
}) {
  const router = useRouter();

  // Active Tab
  const [activeTab, setActiveTab] = useState<
    "requests" | "rfqs" | "pos" | "grns" | "invoices" | "vendors" | "materials"
  >("requests");

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");

  // Dialog Controls
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [rfqDialogOpen, setRfqDialogOpen] = useState(false);
  const [poDialogOpen, setPoDialogOpen] = useState(false);
  const [grnDialogOpen, setGrnDialogOpen] = useState(false);
  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false);
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);
  const [materialDialogOpen, setMaterialDialogOpen] = useState(false);
  const [mrViewDialogOpen, setMrViewDialogOpen] = useState(false);

  // Selected entities for manage/view dialogs
  const [selectedRfq, setSelectedRfq] = useState<Rfq | null>(null);
  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<VendorInvoice | null>(null);
  const [selectedMrForView, setSelectedMrForView] = useState<MaterialRequest | null>(null);
  const [initialPoIdForGrn, setInitialPoIdForGrn] = useState<string | null>(null);
  const [selectedGrnForView, setSelectedGrnForView] = useState<GoodsReceiptNote | null>(null);
  const [activeMrIdForPo, setActiveMrIdForPo] = useState<string | null>(null);
  const [activeMrIdForRfq, setActiveMrIdForRfq] = useState<string | null>(null);

  // Approval & Rejection dialog states
  const [approvalMr, setApprovalMr] = useState<MaterialRequest | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [rejectionMr, setRejectionMr] = useState<MaterialRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);

  async function handleConfirmApprove() {
    if (!approvalMr) return;
    try {
      setIsApproving(true);
      await approveMaterialRequestAction(projectId, approvalMr.id);
      setApprovalMr(null);
      router.refresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to approve request");
    } finally {
      setIsApproving(false);
    }
  }

  async function handleConfirmReject() {
    if (!rejectionMr) return;
    const trimmed = rejectionReason.trim();
    if (!trimmed) {
      setRejectionError("Please provide a reason for rejection.");
      return;
    }
    try {
      setIsRejecting(true);
      setRejectionError(null);
      await rejectMaterialRequestAction(projectId, rejectionMr.id, trimmed);
      setRejectionMr(null);
      setRejectionReason("");
      router.refresh();
    } catch (err: unknown) {
      setRejectionError(err instanceof Error ? err.message : "Failed to reject request");
    } finally {
      setIsRejecting(false);
    }
  }

  const q = searchQuery.toLowerCase().trim();

  const filteredRequests = data.materialRequests.filter((mr) => {
    if (!q) return true;
    return (
      (mr.request_number && mr.request_number.toLowerCase().includes(q)) ||
      (mr.notes && mr.notes.toLowerCase().includes(q))
    );
  });

  const filteredRfqs = data.rfqs.filter((rfq) => {
    if (!q) return true;
    return (
      (rfq.rfq_number && rfq.rfq_number.toLowerCase().includes(q)) ||
      (rfq.title && rfq.title.toLowerCase().includes(q))
    );
  });

  const filteredPOs = data.purchaseOrders.filter((po) => {
    if (!q) return true;
    return (
      (po.po_number && po.po_number.toLowerCase().includes(q)) ||
      (po.vendor?.name && po.vendor.name.toLowerCase().includes(q)) ||
      (po.notes && po.notes.toLowerCase().includes(q))
    );
  });

  const filteredGrns = data.goodsReceiptNotes.filter((grn) => {
    if (!q) return true;
    return (
      (grn.grn_number && grn.grn_number.toLowerCase().includes(q)) ||
      (grn.purchase_order?.po_number && grn.purchase_order.po_number.toLowerCase().includes(q)) ||
      (grn.notes && grn.notes.toLowerCase().includes(q))
    );
  });

  const filteredInvoices = data.vendorInvoices.filter((vi) => {
    if (!q) return true;
    return (
      (vi.invoice_number && vi.invoice_number.toLowerCase().includes(q)) ||
      (vi.vendor?.name && vi.vendor.name.toLowerCase().includes(q))
    );
  });

  const filteredVendors = data.vendors.filter((v) => {
    if (!q) return true;
    return (
      v.name.toLowerCase().includes(q) ||
      (v.category && v.category.toLowerCase().includes(q)) ||
      (v.contact_person && v.contact_person.toLowerCase().includes(q))
    );
  });

  const filteredMaterials = data.materials.filter((m) => {
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.item_code.toLowerCase().includes(q) ||
      (m.category && m.category.toLowerCase().includes(q)) ||
      (m.description && m.description.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* 1. Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Procurement & Sourcing</h1>
          <p className="text-sm text-muted-foreground">
            Project: <span className="font-semibold text-foreground">{projectName}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => setRequestDialogOpen(true)}
            className="gap-1.5"
          >
            <IconPlus className="h-4 w-4" />
            Raise Request
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setMaterialDialogOpen(true)}
            className="gap-1.5"
          >
            <IconPlus className="h-4 w-4" />
            Add Material
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedRfq(null);
              setActiveMrIdForRfq(null);
              setRfqDialogOpen(true);
            }}
            className="gap-1.5"
          >
            <IconFileText className="h-4 w-4" />
            New RFQ
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSelectedPo(null);
              setActiveMrIdForPo(null);
              setPoDialogOpen(true);
            }}
            className="gap-1.5"
          >
            <IconBox className="h-4 w-4" />
            Issue PO
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setGrnDialogOpen(true)}
            className="gap-1.5"
          >
            <IconTruckDelivery className="h-4 w-4" />
            Receive GRN
          </Button>
        </div>
      </div>

      {/* 2. Stat Overview Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("requests")}>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Material Requests</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold">{data.materialRequests.length}</div>
            <p className="text-xs text-muted-foreground">
              {data.materialRequests.filter((r) => r.status === "pending").length} pending approval
            </p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("rfqs")}>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">RFQs & Quotes</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold">{data.rfqs.length}</div>
            <p className="text-xs text-muted-foreground">
              {data.rfqs.filter((r) => r.status === "open").length} open for quotes
            </p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("pos")}>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Purchase Orders</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold">{data.purchaseOrders.length}</div>
            <p className="text-xs text-muted-foreground">
              {data.purchaseOrders.filter((p) => p.status !== "delivered" && p.status !== "cancelled").length} active orders
            </p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("invoices")}>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Pending Invoices</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold">
              ₹{data.vendorInvoices
                .filter((v) => v.status !== "paid")
                .reduce((s, v) => s + Number(v.outstanding_amount || 0), 0)
                .toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </div>
            <p className="text-xs text-muted-foreground">
              {data.vendorInvoices.filter((v) => v.status !== "paid").length} unpaid invoices
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3. Tab Navigation & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-3 dark:border-zinc-800">
        <div className="flex flex-wrap gap-1">
          {[
            { key: "requests", label: "Material Requests", icon: IconChecklist, count: data.materialRequests.length },
            { key: "rfqs", label: "RFQs", icon: IconFileText, count: data.rfqs.length },
            { key: "pos", label: "Purchase Orders", icon: IconBox, count: data.purchaseOrders.length },
            { key: "grns", label: "Goods Receipts (GRN)", icon: IconTruckDelivery, count: data.goodsReceiptNotes.length },
            { key: "invoices", label: "Vendor Invoices", icon: IconReceipt, count: data.vendorInvoices.length },
            { key: "vendors", label: "Vendors Directory", icon: IconUsers, count: data.vendors.length },
            { key: "materials", label: "Materials Catalog", icon: IconCategory, count: data.materials.length },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <Button
                key={tab.key}
                variant={active ? "secondary" : "ghost"}
                size="sm"
                onClick={() => {
                  setActiveTab(tab.key as typeof activeTab);
                  setSearchQuery("");
                }}
                className={`gap-1.5 h-9 text-xs font-medium ${active ? "font-semibold shadow-xs" : ""}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
                <span className="ml-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  {tab.count}
                </span>
              </Button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <IconSearch className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={`Search ${activeTab}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-9 text-xs"
          />
        </div>
      </div>

      {/* 4. Tab Contents */}

      {/* TAB 1: Material Requests */}
      {activeTab === "requests" && (
        <div className="space-y-3">
          {data.materialRequests.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconBox className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No material requests raised yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Click &quot;Raise Request&quot; to start.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-hidden dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">Request #</th>
                    <th className="p-3 text-left">Requested By</th>
                    <th className="p-3 text-left">Procurement Path</th>
                    <th className="p-3 text-left">Items Requested</th>
                    <th className="p-3 text-left">Urgency</th>
                    <th className="p-3 text-left">Required By</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredRequests.map((mr) => (
                    <tr key={mr.id} className="hover:bg-muted/20">
                      <td className="p-3 font-semibold text-foreground">
                        {mr.request_number || "MR-Pending"}
                      </td>
                      <td className="p-3">
                        <div className="font-medium text-foreground">
                          {mr.requested_by_name || "—"}
                        </div>
                        <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <span>Type:</span>
                          <Badge
                            variant="outline"
                            className={
                              mr.requester_type === "Builder"
                                ? "text-[9px] px-1 py-0 h-4 border-blue-400/50 text-blue-600 dark:text-blue-400 font-medium"
                                : "text-[9px] px-1 py-0 h-4 border-amber-400/50 text-amber-600 dark:text-amber-400 font-medium"
                            }
                          >
                            {mr.requester_type || "Staff"}
                          </Badge>
                        </div>
                      </td>
                      <td className="p-3">
                        <Badge variant="outline" className="font-normal">
                          {mr.procurement_path === "simple_purchase" ? "Simple Purchase" : "Full Sourcing (RFQ)"}
                        </Badge>
                      </td>
                      <td className="p-3 max-w-xs truncate">
                        {(mr.items || [])
                          .map((it) => `${it.material?.name || "Item"}: ${it.quantity} ${it.unit}`)
                          .join(", ")}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={
                            mr.urgency === "urgent"
                              ? "destructive"
                              : mr.urgency === "high"
                              ? "default"
                              : "secondary"
                          }
                          className="capitalize text-[10px]"
                        >
                          {mr.urgency}
                        </Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {mr.required_by ? new Date(mr.required_by).toLocaleDateString() : "—"}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={
                            mr.status === "approved"
                              ? "default"
                              : mr.status === "fulfilled"
                              ? "secondary"
                              : mr.status === "rejected"
                              ? "destructive"
                              : "outline"
                          }
                          className={
                            mr.status === "pending"
                              ? "border-amber-500 text-amber-600 dark:text-amber-400 font-medium text-[10px]"
                              : mr.status === "approved"
                              ? "bg-emerald-600 hover:bg-emerald-600 text-white font-medium text-[10px]"
                              : "capitalize text-[10px]"
                          }
                        >
                          {mr.status === "pending" ? "Pending Approval" : mr.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setSelectedMrForView(mr);
                              setMrViewDialogOpen(true);
                            }}
                            className="h-7 text-xs gap-1"
                          >
                            <IconFileText className="h-3.5 w-3.5" /> View / PDF
                          </Button>

                          {mr.status === "pending" && canApprove && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setApprovalMr(mr)}
                                className="h-7 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 gap-1"
                              >
                                <IconCheck className="h-3.5 w-3.5" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setRejectionMr(mr);
                                  setRejectionReason("");
                                  setRejectionError(null);
                                }}
                                className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 gap-1"
                              >
                                <IconX className="h-3.5 w-3.5" /> Reject
                              </Button>
                            </>
                          )}

                          {mr.status === "approved" && mr.procurement_path === "simple_purchase" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setActiveMrIdForPo(mr.id);
                                setSelectedPo(null);
                                setPoDialogOpen(true);
                              }}
                              className="h-7 text-xs text-blue-600 gap-1"
                            >
                              <IconBox className="h-3.5 w-3.5" /> Convert to PO
                            </Button>
                          )}

                          {mr.status === "approved" && mr.procurement_path === "full_sourcing" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const linkedRfq = data.rfqs.find((r) => r.material_request_id === mr.id);
                                if (linkedRfq) {
                                  setSelectedRfq(linkedRfq);
                                  setRfqDialogOpen(true);
                                } else {
                                  setActiveMrIdForRfq(mr.id);
                                  setSelectedRfq(null);
                                  setRfqDialogOpen(true);
                                }
                              }}
                              className="h-7 text-xs text-purple-600 gap-1"
                            >
                              <IconFileText className="h-3.5 w-3.5" />
                              {data.rfqs.some((r) => r.material_request_id === mr.id) ? "View RFQ" : "Create RFQ"}
                            </Button>
                          )}

                          {mr.status === "rejected" && mr.rejection_reason && (
                            <span
                              className="text-[11px] text-destructive italic max-w-[140px] truncate inline-block align-middle"
                              title={`Rejection reason: ${mr.rejection_reason}`}
                            >
                              {mr.rejection_reason}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RFQs & Quotes */}
      {activeTab === "rfqs" && (
        <div className="space-y-3">
          {data.rfqs.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconFileText className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No RFQs created yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Click &quot;New RFQ&quot; to solicit quotes from suppliers.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-hidden dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">RFQ #</th>
                    <th className="p-3 text-left">Title</th>
                    <th className="p-3 text-left">Due Date</th>
                    <th className="p-3 text-left">Invited Vendors</th>
                    <th className="p-3 text-left">Quotes Received</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredRfqs.map((rfq) => (
                    <tr key={rfq.id} className="hover:bg-muted/20">
                      <td className="p-3 font-semibold">{rfq.rfq_number || "RFQ-Pending"}</td>
                      <td className="p-3 font-medium">{rfq.title}</td>
                      <td className="p-3 text-muted-foreground">
                        {rfq.quote_due_date ? new Date(rfq.quote_due_date).toLocaleDateString() : "—"}
                      </td>
                      <td className="p-3">
                        {(rfq.invitations || []).length} invited
                      </td>
                      <td className="p-3">
                        {(rfq.quotes || []).length} quotes
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={
                            rfq.status === "awarded"
                              ? "default"
                              : rfq.status === "open"
                              ? "outline"
                              : "secondary"
                          }
                          className="capitalize text-[10px]"
                        >
                          {rfq.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedRfq(rfq);
                            setRfqDialogOpen(true);
                          }}
                          className="h-7 text-xs"
                        >
                          {rfq.status === "awarded" ? "View Details" : "Manage & Award"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Purchase Orders */}
      {activeTab === "pos" && (
        <div className="space-y-3">
          {data.purchaseOrders.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconBox className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No Purchase Orders issued yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Click &quot;Issue PO&quot; to generate a direct purchase order.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-hidden dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">PO #</th>
                    <th className="p-3 text-left">Vendor</th>
                    <th className="p-3 text-left">Source</th>
                    <th className="p-3 text-left">Expected Delivery</th>
                    <th className="p-3 text-right">Total Amount (₹)</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredPOs.map((po) => (
                    <tr key={po.id} className="hover:bg-muted/20">
                      <td className="p-3 font-semibold">{po.po_number || "PO-Pending"}</td>
                      <td className="p-3 font-medium">{po.vendor?.name || "Vendor"}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="text-[10px]">
                          {po.source.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {po.expected_delivery_date ? new Date(po.expected_delivery_date).toLocaleDateString() : "—"}
                      </td>
                      <td className="p-3 text-right font-bold">
                        ₹{Number(po.total_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={
                            po.status === "delivered"
                              ? "default"
                              : po.status === "in_transit"
                              ? "secondary"
                              : po.status === "cancelled"
                              ? "destructive"
                              : "outline"
                          }
                          className="capitalize text-[10px]"
                        >
                          {po.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedPo(po);
                              setPoDialogOpen(true);
                            }}
                            className="h-7 text-xs"
                          >
                            View
                          </Button>
                          {po.status !== "delivered" && po.status !== "cancelled" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setInitialPoIdForGrn(po.id);
                                setSelectedGrnForView(null);
                                setGrnDialogOpen(true);
                              }}
                              className="h-7 text-xs text-emerald-600 gap-1"
                            >
                              <IconTruckDelivery className="h-3.5 w-3.5" /> + GRN
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Goods Receipt Notes (GRN) */}
      {activeTab === "grns" && (
        <div className="space-y-3">
          {data.goodsReceiptNotes.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconTruckDelivery className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No Goods Receipt Notes recorded yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Receive physical deliveries against active POs.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-hidden dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">GRN #</th>
                    <th className="p-3 text-left">PO Reference</th>
                    <th className="p-3 text-left">Received Date</th>
                    <th className="p-3 text-left">Items Breakdown (Good vs Damaged)</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredGrns.map((grn) => (
                    <tr key={grn.id} className="hover:bg-muted/20">
                      <td className="p-3 font-semibold">{grn.grn_number || "GRN-Pending"}</td>
                      <td className="p-3 font-medium">
                        {grn.purchase_order?.po_number || "PO"}
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {new Date(grn.received_date).toLocaleDateString()}
                      </td>
                      <td className="p-3">
                        <div className="space-y-1">
                          {(grn.items || []).map((it) => (
                            <div key={it.id} className="flex items-center gap-2">
                              <span className="font-medium">{it.po_item?.material?.name || "Item"}:</span>
                              <span className="text-emerald-600 font-semibold">{it.good_quantity} Good</span>
                              {Number(it.damaged_quantity) > 0 && (
                                <span className="text-destructive font-semibold">
                                  ({it.damaged_quantity} Damaged)
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="p-3">
                        <Badge variant="outline" className="capitalize text-[10px]">
                          {grn.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedGrnForView(grn);
                            setInitialPoIdForGrn(null);
                            setGrnDialogOpen(true);
                          }}
                          className="h-7 text-xs gap-1"
                        >
                          <IconFileText className="h-3.5 w-3.5" /> View / Print
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Vendor Invoices */}
      {activeTab === "invoices" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-xs text-muted-foreground">Invoices billed against project Purchase Orders</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSelectedInvoice(null);
                setInvoiceDialogOpen(true);
              }}
              className="h-8 gap-1 text-xs"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Record Invoice
            </Button>
          </div>

          {data.vendorInvoices.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconReceipt className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No vendor invoices recorded yet.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-hidden dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">Invoice #</th>
                    <th className="p-3 text-left">Vendor</th>
                    <th className="p-3 text-left">PO #</th>
                    <th className="p-3 text-left">Invoice Date</th>
                    <th className="p-3 text-right">Amount (₹)</th>
                    <th className="p-3 text-right">Paid (₹)</th>
                    <th className="p-3 text-right">Outstanding (₹)</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredInvoices.map((vi) => (
                    <tr key={vi.id} className="hover:bg-muted/20">
                      <td className="p-3 font-semibold">{vi.invoice_number}</td>
                      <td className="p-3 font-medium">{vi.vendor?.name || "Vendor"}</td>
                      <td className="p-3 text-muted-foreground">{vi.purchase_order?.po_number || "PO"}</td>
                      <td className="p-3 text-muted-foreground">
                        {new Date(vi.invoice_date).toLocaleDateString()}
                      </td>
                      <td className="p-3 text-right font-medium">₹{Number(vi.amount).toFixed(2)}</td>
                      <td className="p-3 text-right text-emerald-600 font-medium">₹{Number(vi.paid_amount).toFixed(2)}</td>
                      <td className="p-3 text-right text-destructive font-bold">
                        ₹{Number(vi.outstanding_amount).toFixed(2)}
                      </td>
                      <td className="p-3">
                        <Badge
                          variant={
                            vi.status === "paid"
                              ? "default"
                              : vi.status === "overdue"
                              ? "destructive"
                              : "secondary"
                          }
                          className="capitalize text-[10px]"
                        >
                          {vi.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedInvoice(vi);
                            setInvoiceDialogOpen(true);
                          }}
                          className="h-7 text-xs"
                        >
                          Update Payment
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: Vendors Directory */}
      {activeTab === "vendors" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-xs text-muted-foreground">Organization suppliers and approved vendors</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setVendorDialogOpen(true)}
              className="h-8 gap-1 text-xs"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Add Vendor
            </Button>
          </div>

          {data.vendors.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconUsers className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No vendors registered yet.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-hidden dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">Vendor Name</th>
                    <th className="p-3 text-left">Category</th>
                    <th className="p-3 text-left">Contact Person</th>
                    <th className="p-3 text-left">Phone / Email</th>
                    <th className="p-3 text-left">GSTIN</th>
                    <th className="p-3 text-center">Open POs</th>
                    <th className="p-3 text-right">Total Business (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredVendors.map((v) => (
                    <tr key={v.id} className="hover:bg-muted/20">
                      <td className="p-3 font-semibold text-foreground">{v.name}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="text-[10px]">
                          {v.category || "General"}
                        </Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">{v.contact_person || "—"}</td>
                      <td className="p-3 text-muted-foreground">
                        {v.contact_phone || v.contact_email || "—"}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-muted-foreground">
                        {v.gstin || "—"}
                      </td>
                      <td className="p-3 text-center font-bold">
                        {v.open_pos_count || 0}
                      </td>
                      <td className="p-3 text-right font-bold text-foreground">
                        ₹{(v.business_volume || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 7: Materials Catalog */}
      {activeTab === "materials" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-xs text-muted-foreground">Standard reusable construction materials catalog</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setMaterialDialogOpen(true)}
              className="h-8 gap-1 text-xs"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Add Material
            </Button>
          </div>

          {data.materials.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconCategory className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No materials in catalog yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Click &quot;Add Material&quot; to create reusable materials.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-hidden dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">Item Code</th>
                    <th className="p-3 text-left">Material Name</th>
                    <th className="p-3 text-left">Category</th>
                    <th className="p-3 text-left">Unit of Measure</th>
                    <th className="p-3 text-right">Std Unit Cost (₹)</th>
                    <th className="p-3 text-left">Description</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredMaterials.map((m) => (
                    <tr key={m.id} className="hover:bg-muted/20">
                      <td className="p-3 font-mono font-semibold text-foreground">{m.item_code}</td>
                      <td className="p-3 font-medium text-foreground">{m.name}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="text-[10px]">
                          {m.category || "General"}
                        </Badge>
                      </td>
                      <td className="p-3 font-medium text-muted-foreground">{m.unit_of_measure}</td>
                      <td className="p-3 text-right font-semibold">
                        {m.standard_unit_cost != null ? `₹${Number(m.standard_unit_cost).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "—"}
                      </td>
                      <td className="p-3 text-muted-foreground max-w-xs truncate">
                        {m.description || "—"}
                      </td>
                      <td className="p-3 text-center">
                        <Badge variant={m.is_active ? "secondary" : "outline"} className="text-[10px]">
                          {m.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Dialogs */}
      <MaterialRequestDialog
        open={requestDialogOpen}
        onOpenChange={setRequestDialogOpen}
        projectId={projectId}
        materials={data.materials}
        vendors={data.vendors}
        onPoCreated={(poId) => {
          setRequestDialogOpen(false);
          const newPo = data.purchaseOrders.find((p) => p.id === poId);
          setSelectedPo(newPo || null);
          setPoDialogOpen(true);
        }}
        onRfqCreated={async (rfqId) => {
          setRequestDialogOpen(false);
          const found = data.rfqs.find((r) => r.id === rfqId);
          if (found) {
            setSelectedRfq(found);
            setRfqDialogOpen(true);
          } else {
            const rfq = await getRfqByIdAction(projectId, rfqId);
            if (rfq) {
              setSelectedRfq(rfq);
              setRfqDialogOpen(true);
            }
          }
        }}
      />

      <MaterialRequestViewDialog
        open={mrViewDialogOpen}
        onOpenChange={setMrViewDialogOpen}
        projectId={projectId}
        projectName={projectName}
        request={selectedMrForView}
      />

      <MaterialCreateDialog
        open={materialDialogOpen}
        onOpenChange={setMaterialDialogOpen}
        projectId={projectId}
      />

      <RfqDialog
        key={selectedRfq?.id || (rfqDialogOpen ? "rfq-open" : "rfq-closed")}
        open={rfqDialogOpen}
        onOpenChange={setRfqDialogOpen}
        projectId={projectId}
        projectName={projectName}
        materials={data.materials}
        vendors={data.vendors}
        selectedRfq={selectedRfq}
        materialRequestId={activeMrIdForRfq}
      />

      <PurchaseOrderDialog
        key={selectedPo?.id || (poDialogOpen ? "po-open" : "po-closed")}
        open={poDialogOpen}
        onOpenChange={setPoDialogOpen}
        projectId={projectId}
        projectName={projectName}
        materials={data.materials}
        vendors={data.vendors}
        selectedPo={selectedPo}
        materialRequestId={activeMrIdForPo}
        grns={data.goodsReceiptNotes}
        onAddGrn={(poId) => {
          setPoDialogOpen(false);
          setInitialPoIdForGrn(poId);
          setSelectedGrnForView(null);
          setGrnDialogOpen(true);
        }}
      />

      <GoodsReceiptDialog
        open={grnDialogOpen}
        onOpenChange={(open) => {
          setGrnDialogOpen(open);
          if (!open) {
            setInitialPoIdForGrn(null);
            setSelectedGrnForView(null);
          }
        }}
        projectId={projectId}
        projectName={projectName}
        purchaseOrders={data.purchaseOrders}
        initialPoId={initialPoIdForGrn}
        selectedGrn={selectedGrnForView}
      />

      <VendorInvoiceDialog
        open={invoiceDialogOpen}
        onOpenChange={setInvoiceDialogOpen}
        projectId={projectId}
        purchaseOrders={data.purchaseOrders}
        selectedInvoice={selectedInvoice}
      />

      <VendorCreateDialog
        open={vendorDialogOpen}
        onOpenChange={setVendorDialogOpen}
        projectId={projectId}
      />

      {/* Approve Material Request Confirmation Dialog */}
      {approvalMr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => !isApproving && setApprovalMr(null)}
          />
          <div className="relative z-50 w-full max-w-md rounded-lg border bg-white dark:bg-zinc-900 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 dark:border-zinc-800">
              <h3 className="font-semibold text-base text-foreground">
                Approve Material Request
              </h3>
              <button
                type="button"
                onClick={() => !isApproving && setApprovalMr(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <p className="text-zinc-600 dark:text-zinc-300">
                Are you sure you want to approve Material Request{" "}
                <strong className="text-foreground font-semibold">
                  {approvalMr.request_number || "MR"}
                </strong>
                ?
              </p>

              <div className="rounded-md border p-3 bg-muted/40 text-xs space-y-1">
                <div>
                  <span className="text-muted-foreground">Requested By: </span>
                  <span className="font-medium text-foreground">{approvalMr.requested_by_name || "Staff Member"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Requester Role: </span>
                  <span className="font-medium text-foreground">{approvalMr.requester_type || "Staff"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Procurement Mode: </span>
                  <span className="font-medium text-foreground">
                    {approvalMr.procurement_path === "simple_purchase" ? "Simple Purchase (Direct PO)" : "Full Sourcing (RFQ)"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Items: </span>
                  <span className="font-medium text-foreground">
                    {(approvalMr.items || []).length} item(s) requested
                  </span>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                {approvalMr.procurement_path === "full_sourcing"
                  ? "Approving this request will automatically initiate the RFQ and vendor sourcing workflow."
                  : "Approving this request will allow the team to issue a Purchase Order."}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-zinc-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setApprovalMr(null)}
                disabled={isApproving}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmApprove}
                disabled={isApproving}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              >
                {isApproving ? (
                  <>
                    <IconLoader2 className="h-4 w-4 animate-spin" />
                    Approving...
                  </>
                ) : (
                  <>
                    <IconCheck className="h-4 w-4" />
                    Approve Request
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Material Request Confirmation Dialog */}
      {rejectionMr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => !isRejecting && setRejectionMr(null)}
          />
          <div className="relative z-50 w-full max-w-md rounded-lg border bg-white dark:bg-zinc-900 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 dark:border-zinc-800">
              <h3 className="font-semibold text-base text-destructive">
                Reject Material Request
              </h3>
              <button
                type="button"
                onClick={() => !isRejecting && setRejectionMr(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <p className="text-zinc-600 dark:text-zinc-300">
                Rejecting Material Request{" "}
                <strong className="text-foreground font-semibold">
                  {rejectionMr.request_number || "MR"}
                </strong>{" "}
                will block procurement and record the rejection reason in the audit history.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                  <span>Rejection Reason <span className="text-destructive">*</span></span>
                  <span className="text-[10px] text-muted-foreground">Required</span>
                </label>
                <textarea
                  className="w-full min-h-[90px] rounded-md border p-2 text-xs bg-background focus:ring-1 focus:ring-destructive focus:outline-none dark:border-zinc-700 text-foreground"
                  placeholder="Specify clear reason for rejection (e.g., sufficient stock on site, unapproved brand, specification revised)..."
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value);
                    if (rejectionError) setRejectionError(null);
                  }}
                  autoFocus
                />
                {rejectionError && (
                  <p className="text-[11px] text-destructive font-medium">{rejectionError}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-zinc-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRejectionMr(null)}
                disabled={isRejecting}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={handleConfirmReject}
                disabled={isRejecting || !rejectionReason.trim()}
                className="gap-1.5"
              >
                {isRejecting ? (
                  <>
                    <IconLoader2 className="h-4 w-4 animate-spin" />
                    Rejecting...
                  </>
                ) : (
                  <>
                    <IconX className="h-4 w-4" />
                    Reject Request
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
