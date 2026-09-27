"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconBox,
  IconPlus,
  IconSearch,
  IconCheck,
  IconX,
  IconFileText,
  IconUsers,
  IconChecklist,
  IconLoader2,
  IconPackage,
  IconPencil,
  IconTrash,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorBanner } from "@/components/ui/error-banner";
import { Pagination } from "@/components/ui/pagination";
import { MaterialRequestDialog } from "./material-request-dialog";
import { RfqDialog } from "./rfq-dialog";
import { PurchaseOrderDialog } from "./purchase-order-dialog";
import { GoodsReceiptDialog } from "./goods-receipt-dialog";
import { VendorInvoiceDialog } from "./vendor-invoice-dialog";
import { VendorCreateDialog } from "./vendor-create-dialog";
import { MaterialCreateDialog } from "./material-create-dialog";
import { RfqViewDialog } from "./rfq-view-dialog";
import { VendorDetailDialog } from "./vendor-detail-dialog";
import { MaterialEditDialog } from "./material-edit-dialog";
import {
  approveMaterialRequestAction,
  rejectMaterialRequestAction,
  deleteMaterialAction,
} from "./actions";
import type {
  ProcurementData,
  Rfq,
  PurchaseOrder,
  Vendor,
  Material,
  MaterialRequest,
  GoodsReceiptNote,
  PoGrnStatus,
  PoInvoiceStatus,
} from "./types";

const grnBadgeVariant: Record<PoGrnStatus, "default" | "secondary" | "outline"> = {
  not_received: "outline",
  partially_received: "secondary",
  received: "default",
};

const invoiceBadgeVariant: Record<PoInvoiceStatus, "default" | "secondary" | "outline"> = {
  unpaid: "outline",
  partially_paid: "secondary",
  paid: "default",
};

export function ProcurementDashboard({
  projectId,
  projectName,
  data,
  canApprove = true,
  initialBoqItemId = null,
  initialMaterialId = null,
  initialQuantity = null,
  initialUnit = null,
}: {
  projectId: string;
  projectName: string;
  data: ProcurementData;
  canApprove?: boolean;
  initialBoqItemId?: string | null;
  initialMaterialId?: string | null;
  initialQuantity?: string | null;
  initialUnit?: string | null;
}) {
  const router = useRouter();

  // Auto-open "Raise Material Request" when arriving from the BOQ Request button.
  useEffect(() => {
    if (initialBoqItemId || initialMaterialId) {
      setRequestDialogOpen(true);
    }
  }, [initialBoqItemId, initialMaterialId]);

  // Active Tab
  const [activeTab, setActiveTab] = useState<
    "requests" | "rfqs" | "pos" | "vendors" | "materials"
  >("requests");

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");

  // Client-side pagination per tab
  const pageSize = 15;
  const [requestsPage, setRequestsPage] = useState(1);
  const [rfqsPage, setRfqsPage] = useState(1);
  const [posPage, setPosPage] = useState(1);
  const [materialsPage, setMaterialsPage] = useState(1);
  const [vendorsPage, setVendorsPage] = useState(1);

  // Dialog Controls
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [rfqDialogOpen, setRfqDialogOpen] = useState(false);
  const [poDialogOpen, setPoDialogOpen] = useState(false);
  const [grnDialogOpen, setGrnDialogOpen] = useState(false);
  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false);
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);
  const [materialDialogOpen, setMaterialDialogOpen] = useState(false);
  const [materialEditOpen, setMaterialEditOpen] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [deletingMaterialId, setDeletingMaterialId] = useState<string | null>(null);
  const [rfqViewDialogOpen, setRfqViewDialogOpen] = useState(false);
  const [vendorDetailOpen, setVendorDetailOpen] = useState(false);

  // Selected entities for manage/view dialogs
  const [selectedRfq, setSelectedRfq] = useState<Rfq | null>(null);
  const [selectedPo, setSelectedPo] = useState<PurchaseOrder | null>(null);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [initialPoIdForInvoice, setInitialPoIdForInvoice] = useState<string | null>(null);
  const [selectedRfqForView, setSelectedRfqForView] = useState<Rfq | null>(null);
  const [initialPoIdForGrn, setInitialPoIdForGrn] = useState<string | null>(null);
  const [selectedGrnForView, setSelectedGrnForView] = useState<GoodsReceiptNote | null>(null);
  const [activeMrIdForRfq, setActiveMrIdForRfq] = useState<string | null>(null);

  // Approval & Rejection dialog states
  const [approvalMr, setApprovalMr] = useState<MaterialRequest | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [rejectionMr, setRejectionMr] = useState<MaterialRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);

  // Inline action error
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleConfirmApprove() {
    if (!approvalMr) return;
    try {
      setIsApproving(true);
      setActionError(null);
      await approveMaterialRequestAction(projectId, approvalMr.id);
      setApprovalMr(null);
      router.refresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to approve request");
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

  async function handleDeleteMaterial(m: Material) {
    if (!confirm(`Delete "${m.name}" (${m.item_code})? It will be archived and hidden from new Material Requests.`)) {
      return;
    }
    try {
      setDeletingMaterialId(m.id);
      setActionError(null);
      await deleteMaterialAction(projectId, m.id);
      router.refresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to delete material");
    } finally {
      setDeletingMaterialId(null);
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
      (m.item_code && m.item_code.toLowerCase().includes(q)) ||
      (m.category && m.category.toLowerCase().includes(q)) ||
      (m.preferred_vendor?.name && m.preferred_vendor.name.toLowerCase().includes(q))
    );
  });

  const requestsTotalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));
  const requestsSafePage = Math.min(requestsPage, requestsTotalPages);
  const visibleRequests = filteredRequests.slice(
    (requestsSafePage - 1) * pageSize,
    requestsSafePage * pageSize
  );

  const rfqsTotalPages = Math.max(1, Math.ceil(filteredRfqs.length / pageSize));
  const rfqsSafePage = Math.min(rfqsPage, rfqsTotalPages);
  const visibleRfqs = filteredRfqs.slice(
    (rfqsSafePage - 1) * pageSize,
    rfqsSafePage * pageSize
  );

  const posTotalPages = Math.max(1, Math.ceil(filteredPOs.length / pageSize));
  const posSafePage = Math.min(posPage, posTotalPages);
  const visiblePOs = filteredPOs.slice(
    (posSafePage - 1) * pageSize,
    posSafePage * pageSize
  );

  const materialsTotalPages = Math.max(1, Math.ceil(filteredMaterials.length / pageSize));
  const materialsSafePage = Math.min(materialsPage, materialsTotalPages);
  const visibleMaterials = filteredMaterials.slice(
    (materialsSafePage - 1) * pageSize,
    materialsSafePage * pageSize
  );

  const vendorsTotalPages = Math.max(1, Math.ceil(filteredVendors.length / pageSize));
  const vendorsSafePage = Math.min(vendorsPage, vendorsTotalPages);
  const visibleVendors = filteredVendors.slice(
    (vendorsSafePage - 1) * pageSize,
    vendorsSafePage * pageSize
  );

  return (
    <div className="space-y-6">
      {actionError && <ErrorBanner>{actionError}</ErrorBanner>}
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

        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("pos")}>
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Vendor Payables</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold">
              ₹{data.vendorInvoices
                .filter((v) => v.status !== "paid")
                .reduce((s, v) => s + Number(v.outstanding_amount || 0), 0)
                .toLocaleString("en-IN", { maximumFractionDigits: 0 })}
            </div>
            <p className="text-xs text-muted-foreground">
              {data.vendorInvoices.filter((v) => v.status !== "paid").length} unpaid across POs
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3. Tab Navigation & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-3 dark:border-zinc-800">
        <div className="flex flex-wrap gap-1">
{[
            { key: "requests", label: "Material Requests", icon: IconChecklist, count: data.materialRequests.length },
            { key: "rfqs", label: "RFQ & Sourcing", icon: IconFileText, count: data.rfqs.length },
            { key: "pos", label: "Purchase Orders", icon: IconBox, count: data.purchaseOrders.length },
            { key: "materials", label: "Materials", icon: IconPackage, count: data.materials.length },
            { key: "vendors", label: "Vendors", icon: IconUsers, count: data.vendors.length },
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
                  setRequestsPage(1);
                  setRfqsPage(1);
                  setPosPage(1);
                  setMaterialsPage(1);
                  setVendorsPage(1);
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
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setRequestsPage(1);
              setRfqsPage(1);
              setPosPage(1);
              setMaterialsPage(1);
              setVendorsPage(1);
            }}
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
            <div className="rounded-lg border overflow-x-auto dark:border-zinc-800">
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
                  {visibleRequests.map((mr) => (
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
                        {mr.required_by ? new Date(mr.required_by).toISOString().split('T')[0] : "—"}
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
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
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

                          {mr.status === "approved" && (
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

          <Pagination
            page={requestsSafePage}
            totalPages={requestsTotalPages}
            onPageChange={setRequestsPage}
          />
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
            <div className="rounded-lg border overflow-x-auto dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">RFQ #</th>
                    <th className="p-3 text-left">Title</th>
                    <th className="p-3 text-left">Due Date</th>
                    <th className="p-3 text-left">Quotes Received</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {visibleRfqs.map((rfq) => (
                    <tr key={rfq.id} className="hover:bg-muted/20">
                      <td className="p-3 font-semibold">{rfq.rfq_number || "RFQ-Pending"}</td>
                      <td className="p-3 font-medium">{rfq.title}</td>
                      <td className="p-3 text-muted-foreground">
                        {rfq.quote_due_date ? new Date(rfq.quote_due_date).toLocaleDateString() : "—"}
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
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setSelectedRfqForView(rfq);
                              setRfqViewDialogOpen(true);
                            }}
                            className="h-7 text-xs gap-1"
                          >
                            <IconFileText className="h-3.5 w-3.5" /> View / PDF
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedRfq(rfq);
                              setRfqDialogOpen(true);
                            }}
                            className="h-7 text-xs"
                          >
                            {rfq.status === "awarded" ? "View Details" : rfq.material_request?.procurement_path === "simple_purchase" ? "Manage" : "Manage & Award"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={rfqsSafePage}
            totalPages={rfqsTotalPages}
            onPageChange={setRfqsPage}
          />
        </div>
      )}

      {/* TAB 3: Purchase Orders */}
      {activeTab === "pos" && (
        <div className="space-y-3">
          {data.purchaseOrders.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconBox className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No Purchase Orders issued yet.</p>
              <p className="text-xs text-muted-foreground mt-1">Approved Simple Purchase requests can be converted into a Purchase Order from the &quot;Material Requests&quot; tab.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-x-auto dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">PO #</th>
                    <th className="p-3 text-left">Vendor</th>
                    <th className="p-3 text-left">Source</th>
                    <th className="p-3 text-left">Expected Delivery</th>
                    <th className="p-3 text-right">Total Amount (₹)</th>
                    <th className="p-3 text-left">Goods (GRN)</th>
                    <th className="p-3 text-left">Invoice</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {visiblePOs.map((po) => (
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
                        <Badge variant={grnBadgeVariant[po.grn_status]} className="capitalize text-[10px]">
                          {po.grn_status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge variant={invoiceBadgeVariant[po.invoice_status]} className="capitalize text-[10px]">
                          {po.invoice_status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setSelectedPo(po); setPoDialogOpen(true); }}
                          className="h-7 text-xs gap-1"
                        >
                          <IconFileText className="h-3.5 w-3.5" /> Open
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={posSafePage}
            totalPages={posTotalPages}
            onPageChange={setPosPage}
          />
        </div>
      )}

      {/* TAB 5: Materials Catalog */}
      {activeTab === "materials" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-xs text-muted-foreground">Reusable materials available across all project Material Requests</p>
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

          {filteredMaterials.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconPackage className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No materials found.</p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-x-auto dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left">Material</th>
                    <th className="p-3 text-left">Code</th>
                    <th className="p-3 text-left">Category</th>
                    <th className="p-3 text-left">Unit</th>
                    <th className="p-3 text-left">Preferred Vendor</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {visibleMaterials.map((m) => (
                    <tr key={m.id} className="hover:bg-muted/20">
                      <td className="p-3 font-semibold text-foreground">{m.name}</td>
                      <td className="p-3 font-mono text-[11px] text-muted-foreground">{m.item_code}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="text-[10px]">{m.category || "General Construction"}</Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">{m.unit_of_measure}</td>
                      <td className="p-3 text-muted-foreground">
                        {m.preferred_vendor?.name ? (
                          <span>
                            {m.preferred_vendor.name}
                            <span className="text-emerald-600 dark:text-emerald-500"> (preferred)</span>
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => { setSelectedMaterial(m); setMaterialEditOpen(true); }}
                            className="h-7 text-xs gap-1"
                          >
                            <IconPencil className="h-3 w-3" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteMaterial(m)}
                            disabled={deletingMaterialId === m.id}
                            className="h-7 text-xs gap-1 text-destructive border-destructive/40 hover:text-destructive hover:bg-destructive/10"
                          >
                            {deletingMaterialId === m.id ? <IconLoader2 className="h-3 w-3 animate-spin" /> : <IconTrash className="h-3 w-3" />}
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={materialsSafePage}
            totalPages={materialsTotalPages}
            onPageChange={setMaterialsPage}
          />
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
            <div className="rounded-lg border overflow-x-auto dark:border-zinc-800">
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
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {visibleVendors.map((v) => (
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
                      <td className="p-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedVendor(v);
                            setVendorDetailOpen(true);
                          }}
                          className="h-7 text-xs"
                        >
                          View Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            page={vendorsSafePage}
            totalPages={vendorsTotalPages}
            onPageChange={setVendorsPage}
          />
        </div>
      )}

      {/* Dialogs */}
      <MaterialRequestDialog
        open={requestDialogOpen}
        onOpenChange={setRequestDialogOpen}
        projectId={projectId}
        materials={data.materials}
        vendors={data.vendors}
        initialBoqItemId={initialBoqItemId}
        initialMaterialId={initialMaterialId}
        initialQuantity={initialQuantity}
        initialUnit={initialUnit}
      />

      <MaterialCreateDialog
        open={materialDialogOpen}
        onOpenChange={setMaterialDialogOpen}
        projectId={projectId}
        vendors={data.vendors}
        onCreated={() => router.refresh()}
      />

      <MaterialEditDialog
        key={selectedMaterial?.id || "material-edit-closed"}
        open={materialEditOpen}
        onOpenChange={setMaterialEditOpen}
        projectId={projectId}
        material={selectedMaterial}
        vendors={data.vendors}
        onUpdated={() => router.refresh()}
      />

      <RfqViewDialog
        open={rfqViewDialogOpen}
        onOpenChange={setRfqViewDialogOpen}
        projectId={projectId}
        projectName={projectName}
        rfq={selectedRfqForView}
      />

      <VendorDetailDialog
        open={vendorDetailOpen}
        onOpenChange={setVendorDetailOpen}
        vendor={selectedVendor}
        purchaseOrders={data.purchaseOrders}
        rfqs={data.rfqs}
        invoices={data.vendorInvoices}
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
        selectedPo={selectedPo}
        grns={data.goodsReceiptNotes}
        invoices={data.vendorInvoices}
        onAddGrn={(poId) => {
          setPoDialogOpen(false);
          setInitialPoIdForGrn(poId);
          setSelectedGrnForView(null);
          setGrnDialogOpen(true);
        }}
        onAddInvoice={(poId) => {
          setPoDialogOpen(false);
          setInitialPoIdForInvoice(poId);
          setInvoiceDialogOpen(true);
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
        goodsReceipts={data.goodsReceiptNotes}
        initialPoId={initialPoIdForGrn}
        selectedGrn={selectedGrnForView}
      />

      <VendorInvoiceDialog
        open={invoiceDialogOpen}
        onOpenChange={setInvoiceDialogOpen}
        projectId={projectId}
        purchaseOrders={data.purchaseOrders}
        initialPoId={initialPoIdForInvoice}
        invoices={data.vendorInvoices}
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
