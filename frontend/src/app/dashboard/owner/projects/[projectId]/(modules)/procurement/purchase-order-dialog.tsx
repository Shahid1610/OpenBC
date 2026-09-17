"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IconLoader2, IconTruckDelivery, IconReceipt } from "@tabler/icons-react";
import { updatePurchaseOrderStatus } from "./actions";
import type { PurchaseOrder, GoodsReceiptNote, VendorInvoice } from "./types";

interface PurchaseOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  selectedPo: PurchaseOrder | null;
  grns: GoodsReceiptNote[];
  invoices: VendorInvoice[];
  onAddGrn?: (poId: string) => void;
  onAddInvoice?: (poId: string) => void;
}

export function PurchaseOrderDialog({
  open,
  onOpenChange,
  projectId,
  selectedPo,
  grns,
  invoices,
  onAddGrn,
  onAddInvoice,
}: PurchaseOrderDialogProps) {
  const router = useRouter();

  const [loadingAction, setLoadingAction] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !selectedPo) return null;

  const poData = selectedPo;
  const poGrns = grns.filter((g) => g.purchase_order_id === poData.id);
  const poInvoices = invoices.filter((i) => i.purchase_order_id === poData.id);
  const canCancel = poData.status !== "delivered" && poData.status !== "cancelled";

  async function handleCancel() {
    setLoadingAction(true);
    setError(null);
    try {
      await updatePurchaseOrderStatus(projectId, poData.id, "cancelled");
      onOpenChange(false);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to cancel PO.");
    } finally {
      setLoadingAction(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-2xl border shadow-lg dark:border-zinc-800 max-h-[90vh] flex flex-col">
        <CardHeader className="pb-3 border-b dark:border-zinc-800 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CardTitle className="text-base font-semibold">PO — {poData.po_number || "Pending"}</CardTitle>
              <Badge variant={poData.status === "delivered" ? "default" : poData.status === "cancelled" ? "destructive" : "outline"} className="capitalize text-[10px]">{poData.status.replace("_", " ")}</Badge>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="h-8 w-8 p-0">✕</Button>
          </div>
        </CardHeader>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {error && <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="text-[10px] text-muted-foreground uppercase">Vendor</div>
              <div className="font-medium text-foreground">{poData.vendor?.name || "—"}</div>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] text-muted-foreground uppercase">Source</div>
              <Badge variant="outline" className="text-[10px]">{poData.source.toUpperCase()}</Badge>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] text-muted-foreground uppercase">Expected Delivery</div>
              <div className="font-medium text-foreground">{poData.expected_delivery_date ? new Date(poData.expected_delivery_date).toLocaleDateString() : "—"}</div>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] text-muted-foreground uppercase">Invoice Amount (Payable)</div>
              <div className="font-bold text-foreground">₹{Number(poData.total_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
            </div>
            {Number(poData.discount_amount) > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] text-muted-foreground uppercase">Discount</div>
                <div className="font-medium text-foreground">− ₹{Number(poData.discount_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</div>
              </div>
            )}
          </div>

          {poData.items && poData.items.length > 0 && (
            <div className="rounded-md border overflow-hidden dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-2 text-left">Material</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">Unit Price (₹)</th>
                    <th className="p-2 text-right">Line Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {poData.items.map((it) => (
                    <tr key={it.id}>
                      <td className="p-2 font-medium">{it.material?.name || "—"}</td>
                      <td className="p-2 text-right">{it.quantity} {it.unit}</td>
                      <td className="p-2 text-right">₹{Number(it.unit_price).toLocaleString("en-IN")}</td>
                      <td className="p-2 text-right font-semibold">₹{Number(it.line_total).toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {poData.notes && (
            <div className="space-y-1">
              <div className="text-[10px] text-muted-foreground uppercase">Notes</div>
              <p className="text-foreground">{poData.notes}</p>
            </div>
          )}

          {/* GRNs for this PO */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                <IconTruckDelivery className="h-4 w-4" /> Goods Receipts ({poGrns.length})
              </h4>
              {poData.grn_status !== "received" && poData.status !== "cancelled" && onAddGrn && (
                <Button size="sm" variant="outline" onClick={() => onAddGrn(poData.id)} className="h-7 text-[11px] gap-1 text-emerald-600">
                  <IconTruckDelivery className="h-3 w-3" /> Record GRN
                </Button>
              )}
            </div>
            {poGrns.length === 0 ? (
              <p className="text-muted-foreground text-xs">No goods received against this PO yet.</p>
            ) : (
              <div className="rounded-md border overflow-hidden dark:border-zinc-800">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b dark:border-zinc-800">
                    <tr>
                      <th className="p-2 text-left">GRN #</th>
                      <th className="p-2 text-left">Date</th>
                      <th className="p-2 text-left">Delivered (good / ordered)</th>
                      <th className="p-2 text-left">Delivery Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-zinc-800">
                    {poGrns.map((grn) => {
                      const gItems = grn.items || [];
                      const fullyReceived =
                        gItems.length > 0 &&
                        gItems.some((it) => Number(it.good_quantity) > 0) &&
                        gItems.every((it) =>
                          it.po_item
                            ? Number(it.good_quantity) >= Number(it.po_item.quantity)
                            : Number(it.good_quantity) > 0
                        );
                      const anyReceived = gItems.some((it) => Number(it.good_quantity) > 0);
                      return (
                      <tr key={grn.id}>
                        <td className="p-2 font-semibold">{grn.grn_number || "—"}</td>
                        <td className="p-2">{new Date(grn.received_date).toLocaleDateString()}</td>
                        <td className="p-2">
                          {gItems.length === 0 ? (
                            "—"
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              {gItems.map((it) => (
                                <span key={it.id} className="whitespace-nowrap">
                                  <span className={Number(it.good_quantity) >= Number(it.po_item?.quantity || 0) && Number(it.po_item?.quantity || 0) > 0 ? "font-semibold text-emerald-600" : "font-medium"}>{it.good_quantity}</span>
                                  <span className="text-muted-foreground">
                                    {" / "}{it.po_item?.quantity ?? "—"} {it.po_item?.material?.name || "item"}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="p-2">
                          <Badge
                            variant={fullyReceived ? "default" : anyReceived ? "secondary" : "outline"}
                            className="text-[10px] capitalize"
                          >
                            {fullyReceived ? "Fully Delivered" : anyReceived ? "Partial Delivery" : "No Delivery"}
                          </Badge>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Vendor Invoices for this PO */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                <IconReceipt className="h-4 w-4" /> Vendor Invoices ({poInvoices.length})
              </h4>
              {poData.invoice_status !== "paid" && poData.status !== "cancelled" && onAddInvoice && (
                <Button size="sm" variant="outline" onClick={() => onAddInvoice(poData.id)} className="h-7 text-[11px] gap-1 text-blue-600">
                  <IconReceipt className="h-3 w-3" /> Record Invoice
                </Button>
              )}
            </div>
            {poInvoices.length === 0 ? (
              <p className="text-muted-foreground text-xs">No invoices billed against this PO yet.</p>
            ) : (
              <div className="rounded-md border overflow-hidden dark:border-zinc-800">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b dark:border-zinc-800">
                    <tr>
                      <th className="p-2 text-left">Invoice #</th>
                      <th className="p-2 text-left">Date</th>
                      <th className="p-2 text-right">Amount (₹)</th>
                      <th className="p-2 text-right">Paid (₹)</th>
                      <th className="p-2 text-right">Outstanding (₹)</th>
                      <th className="p-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-zinc-800">
                    {poInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="p-2 font-semibold">{inv.invoice_number}</td>
                        <td className="p-2">{new Date(inv.invoice_date).toLocaleDateString()}</td>
                        <td className="p-2 text-right">₹{Number(inv.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                        <td className="p-2 text-right text-emerald-600 font-medium">₹{Number(inv.paid_amount).toFixed(2)}</td>
                        <td className="p-2 text-right text-destructive font-semibold">₹{Number(inv.outstanding_amount).toFixed(2)}</td>
                        <td className="p-2">
                          <Badge
                            variant={
                              inv.status === "paid"
                                ? "default"
                                : inv.status === "overdue"
                                ? "destructive"
                                : "secondary"
                            }
                            className="capitalize text-[10px]"
                          >
                            {inv.status.replace("_", " ")}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 p-4 border-t dark:border-zinc-800 shrink-0">
          {canCancel && (
            <Button
              size="sm"
              variant="destructive"
              onClick={handleCancel}
              disabled={loadingAction}
              className="h-8 text-xs gap-1.5"
            >
              {loadingAction && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
              Cancel PO
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="h-8 text-xs">Close</Button>
        </div>
      </Card>
    </div>
  );
}