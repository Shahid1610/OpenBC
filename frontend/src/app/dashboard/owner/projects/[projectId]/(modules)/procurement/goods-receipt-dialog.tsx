"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { IconLoader2 } from "@tabler/icons-react";
import { recordGoodsReceipt } from "./actions";
import type { PurchaseOrder, GoodsReceiptNote } from "./types";

interface GoodsReceiptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  purchaseOrders: PurchaseOrder[];
  goodsReceipts?: GoodsReceiptNote[];
  initialPoId: string | null;
  selectedGrn: GoodsReceiptNote | null;
}

interface GrnLineItem {
  poItemId: string;
  receivedQty: string;
  remarks: string;
}

export function GoodsReceiptDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
  purchaseOrders,
  goodsReceipts,
  initialPoId,
  selectedGrn,
}: GoodsReceiptDialogProps) {
  const router = useRouter();
  const isViewMode = !!selectedGrn;

  /* ── Create mode state ── */
  const [poId, setPoId] = useState(initialPoId || "");
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [grnItems, setGrnItems] = useState<GrnLineItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePo = purchaseOrders.find((p) => p.id === poId);

  const deliveredByItem = new Map<string, number>();
  (goodsReceipts || [])
    .filter((g) => g.purchase_order_id === poId)
    .forEach((g) =>
      (g.items || []).forEach((it) => {
        const current = deliveredByItem.get(it.purchase_order_item_id) || 0;
        deliveredByItem.set(it.purchase_order_item_id, current + (Number(it.good_quantity) || 0));
      })
    );

  useEffect(() => {
    if (initialPoId) {
      setPoId(initialPoId);
    } else {
      setPoId("");
    }
    setReceivedDate(new Date().toISOString().split("T")[0]);
    setNotes("");
    setGrnItems([]);
    setError(null);
  }, [open, initialPoId]);

  useEffect(() => {
    if (activePo?.items && activePo.items.length > 0) {
      setGrnItems(
        activePo.items.map((it) => ({
          poItemId: it.id,
          receivedQty: "",
          remarks: "",
        }))
      );
    } else {
      setGrnItems([]);
    }
  }, [activePo?.id]);

  if (!open) return null;

  function updateGrnItem(idx: number, field: keyof GrnLineItem, value: string) {
    setGrnItems(grnItems.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!poId) {
      setError("Select a Purchase Order.");
      return;
    }

    const validItems = grnItems.filter((it) => {
      const received = Number(it.receivedQty) || 0;
      return received > 0;
    });

    if (validItems.length === 0) {
      setError("At least one item must have a received quantity greater than 0.");
      return;
    }

    for (const it of validItems) {
      const poItem = activePo?.items?.find((x) => x.id === it.poItemId);
      const ordered = Number(poItem?.quantity) || 0;
      const delivered = deliveredByItem.get(it.poItemId) || 0;
      const remaining = Math.max(ordered - delivered, 0);
      const entering = Number(it.receivedQty);
      if (remaining <= 0) {
        setError(`${poItem?.material?.name || "This item"} is already fully received (${delivered}/${ordered}).`);
        return;
      }
      if (entering > remaining) {
        setError(
          `Only ${remaining} ${poItem?.unit || ""} remaining for ${poItem?.material?.name || "this item"}. ` +
            `Already recorded ${delivered} of ${ordered}.`
        );
        return;
      }
    }

    setLoading(true);
    try {
      await recordGoodsReceipt(projectId, {
        purchaseOrderId: poId,
        receivedDate,
        notes: notes || null,
        items: validItems.map((it) => ({
          purchaseOrderItemId: it.poItemId,
          receivedQuantity: Number(it.receivedQty),
          remarks: it.remarks || null,
        })),
      });
      onOpenChange(false);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record GRN.");
    } finally {
      setLoading(false);
    }
  }

  /* ── RENDER: VIEW MODE ── */
  if (isViewMode && selectedGrn) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <Card className="w-full max-w-lg border shadow-lg dark:border-zinc-800">
          <CardHeader className="pb-3 border-b dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">GRN — {selectedGrn.grn_number || "—"}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="h-8 w-8 p-0">✕</Button>
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="text-[10px] text-muted-foreground uppercase">PO Reference</div>
                <div className="font-medium text-foreground">{selectedGrn.purchase_order?.po_number || "—"}</div>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] text-muted-foreground uppercase">Received Date</div>
                <div className="font-medium text-foreground">{new Date(selectedGrn.received_date).toLocaleDateString()}</div>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] text-muted-foreground uppercase">Status</div>
                <Badge variant="outline" className="text-[10px] capitalize">{selectedGrn.status}</Badge>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] text-muted-foreground uppercase">Received By</div>
                <div className="font-medium text-foreground">{selectedGrn.received_by || "—"}</div>
              </div>
            </div>

            {selectedGrn.items && selectedGrn.items.length > 0 && (
              <div className="rounded-md border overflow-hidden dark:border-zinc-800">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b dark:border-zinc-800">
                    <tr>
                      <th className="p-2 text-left">Material</th>
                      <th className="p-2 text-right"> Received</th>
                      <th className="p-2 text-left">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-zinc-800">
                    {selectedGrn.items.map((it) => (
                      <tr key={it.id}>
                        <td className="p-2 font-medium">{it.po_item?.material?.name || "—"}</td>
                        <td className="p-2 text-right text-emerald-600 font-semibold">{it.good_quantity}</td>
                        <td className="p-2 text-muted-foreground">{it.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {selectedGrn.notes && (
              <div className="space-y-1">
                <div className="text-[10px] text-muted-foreground uppercase">Notes</div>
                <p className="text-foreground">{selectedGrn.notes}</p>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t dark:border-zinc-800">
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="h-8 text-xs">Close</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ── RENDER: CREATE MODE ── */
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-2xl border shadow-lg dark:border-zinc-800 max-h-[90vh] flex flex-col">
        <CardHeader className="pb-3 border-b dark:border-zinc-800 shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Record Goods Receipt (GRN)</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={loading} className="h-8 w-8 p-0">✕</Button>
          </div>
          <p className="text-xs text-muted-foreground">Receive physical delivery against a Purchase Order for <span className="font-medium text-foreground">{projectName}</span></p>
        </CardHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <CardContent className="space-y-4 pt-4 text-xs overflow-y-auto flex-1">
            {error && <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Purchase Order <span className="text-destructive">*</span></label>
                <select value={poId} onChange={(e) => setPoId(e.target.value)} className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs dark:border-zinc-800">
                  <option value="">-- Select PO --</option>
                  {purchaseOrders.filter((p) => p.status !== "cancelled" && p.grn_status !== "received").map((p) => (
                    <option key={p.id} value={p.id}>{p.po_number || "Pending"} — {p.vendor?.name || "Vendor"}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Received Date</label>
                <Input type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} className="h-8 text-xs" disabled={loading} />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery condition, vehicle details, etc." rows={2} className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-xs dark:border-zinc-800" disabled={loading} />
            </div>

            {activePo && activePo.items && activePo.items.length > 0 && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-foreground">Received Items</label>
                <div className="rounded-md border overflow-hidden dark:border-zinc-800">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50 border-b dark:border-zinc-800">
                      <tr>
                        <th className="p-2 text-left">Material</th>
                        <th className="p-2 text-right">Ordered Qty</th>
                        <th className="p-2 text-right">Received Qty</th>
                        <th className="p-2 text-left">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-zinc-800">
                      {grnItems.map((gri, idx) => {
                        const poItem = activePo.items?.find((it) => it.id === gri.poItemId);
                        const ordered = Number(poItem?.quantity) || 0;
                        const delivered = deliveredByItem.get(gri.poItemId) || 0;
                        const remaining = Math.max(ordered - delivered, 0);
                        return (
                          <tr key={gri.poItemId}>
                            <td className="p-2 font-medium">{poItem?.material?.name || "—"}</td>
                            <td className="p-2 text-right text-muted-foreground whitespace-nowrap">
                              {ordered} {poItem?.unit}
                              <span className={remaining > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}>
                                {" · "}{remaining > 0 ? `${remaining} left` : "received"}
                              </span>
                            </td>
                            <td className="p-2">
                              <Input type="number" min="0" max={remaining || undefined} value={gri.receivedQty} onChange={(e) => updateGrnItem(idx, "receivedQty", e.target.value)} onFocus={(e) => e.currentTarget.select()} className="h-7 text-[11px] text-right" placeholder="0" />
                            </td>
                            <td className="p-2 pl-6">
                              <Input value={gri.remarks} onChange={(e) => updateGrnItem(idx, "remarks", e.target.value)} className="h-7 text-[11px]" placeholder="Optional" />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {poId && (!activePo || !activePo.items || activePo.items.length === 0) && (
              <p className="text-xs text-muted-foreground">Selected PO has no line items. Cannot record GRN.</p>
            )}
          </CardContent>

          <div className="flex justify-end gap-2 p-4 border-t dark:border-zinc-800 shrink-0">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={loading} className="h-8 text-xs">Cancel</Button>
            <Button type="submit" size="sm" disabled={loading || !poId} className="h-8 text-xs gap-1.5">
              {loading && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
              {loading ? "Saving..." : "Record GRN"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
