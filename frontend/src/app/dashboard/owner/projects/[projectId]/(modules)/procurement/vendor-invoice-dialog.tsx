"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { IconLoader2 } from "@tabler/icons-react";
import { recordVendorInvoice } from "./actions";
import type { PurchaseOrder, VendorInvoice } from "./types";

interface VendorInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  purchaseOrders: PurchaseOrder[];
  initialPoId?: string | null;
  invoices?: VendorInvoice[];
}

export function VendorInvoiceDialog({
  open,
  onOpenChange,
  projectId,
  purchaseOrders,
  initialPoId,
  invoices,
}: VendorInvoiceDialogProps) {
  const router = useRouter();

  const [poId, setPoId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [autoNum, setAutoNum] = useState(true);
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split("T")[0]);
  const [paidAmount, setPaidAmount] = useState("");
  const [dueDate, setDueDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const selectedPo = purchaseOrders.find((p) => p.id === poId);

  const autoPreview = autoNum
    ? (() => {
        const code =
          (selectedPo?.vendor?.name || "VND").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6) || "VND";
        const used = new Set(
          (invoices || [])
            .filter((i) => i.vendor_id === selectedPo?.vendor_id)
            .map((i) => i.invoice_number)
        );
        let seq = 1;
        let candidate = `INV-${code}-${String(seq).padStart(3, "0")}`;
        while (used.has(candidate)) {
          seq += 1;
          candidate = `INV-${code}-${String(seq).padStart(3, "0")}`;
        }
        return candidate;
      })()
    : "";

  useEffect(() => {
    setPoId(initialPoId || "");
    setInvoiceNumber("");
    setAutoNum(true);
    setInvoiceDate(new Date().toISOString().split("T")[0]);
    setPaidAmount("");
    setDueDate(new Date().toISOString().split("T")[0]);
    setNotes("");
    setError(null);
    setSuccess(false);
  }, [open, initialPoId]);

  if (!open) return null;

  const poTotal = Number(selectedPo?.total_amount) || 0;
  const alreadyPaid = (invoices || [])
    .filter((i) => i.purchase_order_id === poId)
    .reduce((s, i) => s + (Number(i.paid_amount) || 0), 0);
  const invoiceAmt = Math.max(poTotal - alreadyPaid, 0);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const paidAmt = Number(paidAmount) || 0;

    if (!poId) { setError("Select a Purchase Order."); return; }
    if (!autoNum && !invoiceNumber.trim()) { setError("Invoice number is required."); return; }
    if (invoiceAmt <= 0) { setError("Nothing is left to pay on this Purchase Order."); return; }
    if (paidAmt > invoiceAmt) {
      setError(
        `Total outstanding is only ₹${invoiceAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}. ` +
          `Already paid ₹${alreadyPaid.toLocaleString("en-IN", { minimumFractionDigits: 2 })} of ₹${poTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}.`
      );
      return;
    }

    const po = purchaseOrders.find((p) => p.id === poId);
    if (!po) { setError("Selected PO not found."); return; }

    setLoading(true);
    try {
      await recordVendorInvoice(projectId, {
        purchaseOrderId: poId,
        vendorId: po.vendor_id,
        invoiceNumber: invoiceNumber.trim(),
        autoInvoiceNumber: autoNum,
        invoiceDate,
        amount: invoiceAmt,
        paidAmount: paidAmt,
        dueDate: dueDate || null,
        notes: notes || null,
      });
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onOpenChange(false);
        router.refresh();
      }, 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record invoice.");
    } finally {
      setLoading(false);
    }
  }

  const typedPaid = paidAmount === "" ? 0 : Number(paidAmount) || 0;
  const plannedOutstanding = Math.max(invoiceAmt - typedPaid, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg border shadow-lg dark:border-zinc-800">
        <CardHeader className="pb-3 border-b dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Record Vendor Invoice</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={loading} className="h-8 w-8 p-0">✕</Button>
          </div>
          <p className="text-xs text-muted-foreground">Log a vendor invoice against a project Purchase Order and record the payment made now</p>
        </CardHeader>

        <form onSubmit={handleCreate}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>}
            {success && (
              <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 p-2.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">Invoice recorded successfully.</div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Purchase Order <span className="text-destructive">*</span></label>
              <select
                value={poId}
                onChange={(e) => setPoId(e.target.value)}
                className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs dark:border-zinc-800"
              >
                <option value="">-- Select PO --</option>
                {purchaseOrders.map((p) => (
                  <option key={p.id} value={p.id}>{p.po_number || "Pending"} — {p.vendor?.name || "Vendor"} (₹{Number(p.total_amount).toLocaleString("en-IN")})</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Invoice Number {!autoNum && <span className="text-destructive">*</span>}</label>
                <Input
                  value={autoNum ? autoPreview : invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder={autoNum ? "Auto-generated on save" : "Number from vendor's bill"}
                  className="h-8 text-xs"
                  disabled={loading || autoNum}
                />
                <label className="flex items-center gap-1.5 pt-0.5 cursor-pointer">
                  <input type="checkbox" checked={autoNum} onChange={(e) => setAutoNum(e.target.checked)} disabled={loading} className="h-3.5 w-3.5 accent-primary" />
                  <span className="text-[11px] text-muted-foreground">Auto-generate invoice number (recommended)</span>
                </label>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Paid Amount (₹)</label>
              <Input type="number" min="0" max={invoiceAmt || undefined} value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} onFocus={(e) => e.currentTarget.select()} placeholder="0.00" className="h-8 text-xs" disabled={loading} />
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPaidAmount(String(Math.round(invoiceAmt * 0.5 * 100) / 100))}
                  disabled={loading}
                  className="h-7 text-[11px]"
                >
                  50% Advance
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPaidAmount(String(invoiceAmt))}
                  disabled={loading}
                  className="h-7 text-[11px]"
                >
                  Balance Payment
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground">
                Balance remaining after this: ₹{plannedOutstanding.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Invoice Date</label>
                <Input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className="h-8 text-xs" disabled={loading} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Payment Due Date</label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="h-8 text-xs" disabled={loading} />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Invoice description, payment terms, etc." rows={2} className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-xs dark:border-zinc-800" disabled={loading} />
            </div>

            {selectedPo && (
              <div className="rounded-md bg-muted/40 p-2.5 text-[11px] dark:border dark:border-zinc-800">
                <span className="text-muted-foreground">PO total: </span>
                <span className="font-bold text-foreground">₹{poTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                <span className="text-muted-foreground"> · Already paid: </span>
                <span className="font-bold text-foreground">₹{alreadyPaid.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                <span className="text-muted-foreground"> · Invoice amount (auto, remaining): </span>
                <span className="font-bold text-emerald-600">₹{invoiceAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                <span className="text-muted-foreground"> · Balance after this: </span>
                <span className="font-bold text-foreground">₹{plannedOutstanding.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-zinc-800">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={loading} className="h-8 text-xs">Cancel</Button>
              <Button type="submit" size="sm" disabled={loading || success} className="h-8 text-xs gap-1.5">
                {loading && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
                {loading ? "Saving..." : success ? "Saved" : "Record Invoice"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}