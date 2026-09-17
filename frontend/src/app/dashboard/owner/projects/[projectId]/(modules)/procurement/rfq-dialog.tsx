"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { IconLoader2, IconPlus, IconX, IconCheck, IconFileText } from "@tabler/icons-react";
import {
  createRfq,
  recordRfqQuote,
  awardRfqQuote,
  getRfqByIdAction,
} from "./actions";
import type {
  Rfq,
  Material,
  Vendor,
  RfqQuote,
  RfqQuoteItem,
  PriorityLevel,
} from "./types";

interface RfqDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  materials: Material[];
  vendors: Vendor[];
  selectedRfq: Rfq | null;
  materialRequestId: string | null;
}

interface RfqLineItem {
  materialId: string;
  quantity: string;
  unit: string;
  material?: Material;
  id?: string;
}

interface QuoteItemInput {
  rfqItemId: string;
  unitPrice: string;
  billPrice: string;
  billTouched: boolean;
}

const URGENCY_OPTIONS: { value: PriorityLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export function RfqDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
  materials,
  vendors,
  selectedRfq,
  materialRequestId,
}: RfqDialogProps) {
  const router = useRouter();

  /* ── Create mode state ── */
  const [title, setTitle] = useState("");
  const [urgency, setUrgency] = useState<PriorityLevel>("medium");
  const [quoteDueDate, setQuoteDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<RfqLineItem[]>([{ materialId: "", quantity: "", unit: "nos" }]);
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* ── Manage mode state ── */
  const [rfqData, setRfqData] = useState<Rfq | null>(selectedRfq);
  const [loadingManage, setLoadingManage] = useState(false);
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteVendorId, setQuoteVendorId] = useState("");
  const [quoteItems, setQuoteItems] = useState<QuoteItemInput[]>([]);
  const [quoteNotes, setQuoteNotes] = useState("");
  const [quoteDiscount, setQuoteDiscount] = useState("");
  const [awardingQuoteId, setAwardingQuoteId] = useState<string | null>(null);

  const isViewMode = !!selectedRfq;
  const isAwarded = rfqData?.status === "awarded";

  useEffect(() => {
    if (selectedRfq?.id) {
      setLoadingManage(true);
      getRfqByIdAction(projectId, selectedRfq.id).then((data) => {
        if (data) setRfqData(data);
        setLoadingManage(false);
      });
    } else {
      setRfqData(null);
    }
    setError(null);
    setShowQuoteForm(false);
    setQuoteItems([]);
  }, [selectedRfq?.id, projectId]);

  const refreshRfq = useCallback(async () => {
    if (!rfqData?.id) return;
    const data = await getRfqByIdAction(projectId, rfqData.id);
    if (data) setRfqData(data);
  }, [rfqData?.id, projectId]);

  if (!open) return null;

  function resetCreateForm() {
    setTitle("");
    setUrgency("medium");
    setQuoteDueDate("");
    setNotes("");
    setItems([{ materialId: "", quantity: "", unit: "nos" }]);
    setError(null);
  }

  function addCreateRow() {
    setItems([...items, { materialId: "", quantity: "", unit: "nos" }]);
  }

  function removeCreateRow(idx: number) {
    setItems(items.filter((_, i) => i !== idx));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const validItems = items.filter((it) => it.materialId && it.quantity && Number(it.quantity) > 0);
    if (!validItems.length) {
      setError("Add at least one material item.");
      return;
    }
    if (!title.trim()) {
      setError("RFQ title is required.");
      return;
    }
    setLoadingCreate(true);
    try {
      await createRfq(projectId, {
        materialRequestId: materialRequestId || null,
        title: title.trim(),
        urgency,
        quoteDueDate: quoteDueDate || null,
        notes: notes || null,
        items: validItems.map((it) => ({
          materialId: it.materialId,
          quantity: Number(it.quantity),
          unit: it.unit,
        })),
      });
      resetCreateForm();
      onOpenChange(false);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create RFQ.");
    } finally {
      setLoadingCreate(false);
    }
  }

  async function handleRecordQuote() {
    if (!rfqData?.id || !quoteVendorId) return;
    const validQuoteItems = quoteItems.filter((qi) => qi.unitPrice && Number(qi.unitPrice) >= 0);
    if (validQuoteItems.length === 0) {
      setError("Enter pricing for at least one item.");
      return;
    }
    const badBill = validQuoteItems.find((qi) => {
      if (qi.billPrice === "" || qi.billPrice == null) return false;
      return Number(qi.billPrice) < Number(qi.unitPrice);
    });
    if (badBill) {
      setError("Bill price cannot be lower than the buy price for any item.");
      return;
    }
    setLoadingManage(true);
    try {
      const result = await recordRfqQuote(projectId, rfqData.id, quoteVendorId, {
        notes: quoteNotes || null,
        discountAmount: Number(quoteDiscount) || 0,
        items: validQuoteItems.map((qi) => ({
          rfqItemId: qi.rfqItemId,
          unitPrice: Number(qi.unitPrice),
          billPrice: qi.billPrice !== "" ? Number(qi.billPrice) : null,
        })),
      });
      setShowQuoteForm(false);
      setQuoteVendorId("");
      setQuoteItems([]);
      setQuoteNotes("");
      setQuoteDiscount("");
      await refreshRfq();
      // For simple purchase, automatically award the single quote and create the PO
      if (isSimplePurchase && result.quoteId) {
        try {
          await awardRfqQuote(projectId, rfqData.id, result.quoteId);
        } catch (e) {
          // Ignore if PO already exists (duplicate prevention in awardRfqQuote)
        }
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record quote.");
    } finally {
      setLoadingManage(false);
    }
  }

  async function handleAward(quoteId: string) {
    if (!rfqData?.id) return;
    setAwardingQuoteId(quoteId);
    setLoadingManage(true);
    try {
      await awardRfqQuote(projectId, rfqData.id, quoteId);
      await refreshRfq();
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to award quote.");
    } finally {
      setLoadingManage(false);
      setAwardingQuoteId(null);
    }
  }

  /* ── Render: CREATE MODE ── */
  if (!isViewMode) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <Card className="w-full max-w-2xl border shadow-lg dark:border-zinc-800 max-h-[90vh] flex flex-col">
          <CardHeader className="pb-3 border-b dark:border-zinc-800 shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">Create New RFQ</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => { resetCreateForm(); onOpenChange(false); }} disabled={loadingCreate} className="h-8 w-8 p-0">✕</Button>
            </div>
            <p className="text-xs text-muted-foreground">Solicit competitive quotes from vendors for <span className="font-medium text-foreground">{projectName}</span></p>
          </CardHeader>

          <form onSubmit={handleCreate} className="flex flex-col flex-1 overflow-hidden">
            <CardContent className="space-y-4 pt-4 text-xs overflow-y-auto flex-1">
              {error && <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>}

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">RFQ Title <span className="text-destructive">*</span></label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Structural Steel Procurement for Phase 1" className="h-8 text-xs" disabled={loadingCreate} autoFocus />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Urgency</label>
                  <select value={urgency} onChange={(e) => setUrgency(e.target.value as PriorityLevel)} className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs dark:border-zinc-800">
                    {URGENCY_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Quote Due Date</label>
                  <Input type="date" value={quoteDueDate} onChange={(e) => setQuoteDueDate(e.target.value)} className="h-8 text-xs" disabled={loadingCreate} />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Notes</label>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Specification notes, delivery instructions, terms..." rows={2} className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-xs dark:border-zinc-800" disabled={loadingCreate} />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">RFQ Items <span className="text-destructive">*</span></label>
                  <Button type="button" variant="outline" size="sm" onClick={addCreateRow} className="h-7 text-[11px] gap-1" disabled={loadingCreate}><IconPlus className="h-3 w-3" /> Add</Button>
                </div>
                {items.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_80px_80px_28px] gap-2 items-end rounded-md border p-2 dark:border-zinc-800">
                    <div className="space-y-0.5">
                      {idx === 0 && <label className="text-[10px] text-muted-foreground">Material</label>}
                      <select value={row.materialId} onChange={(e) => { const updated = items.map((r, i) => i === idx ? { ...r, materialId: e.target.value } : r); setItems(updated); const mat = materials.find((m) => m.id === e.target.value); if (mat) { const u2 = items.map((r, i) => i === idx ? { ...r, unit: mat.unit_of_measure } : r); setItems(u2); } }} className="w-full h-8 rounded-md border border-input bg-transparent px-2 text-xs dark:border-zinc-800">
                        <option value="">Select material...</option>
                        {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.item_code})</option>)}
                      </select>
                    </div>
                    <div className="space-y-0.5">
                      {idx === 0 && <label className="text-[10px] text-muted-foreground">Qty</label>}
                      <Input type="number" min="0" value={row.quantity} onChange={(e) => { const updated = items.map((r, i) => i === idx ? { ...r, quantity: e.target.value } : r); setItems(updated); }} onFocus={(e) => e.currentTarget.select()} placeholder="0" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-0.5">
                      {idx === 0 && <label className="text-[10px] text-muted-foreground">Unit</label>}
                      <Input value={row.unit} onChange={(e) => { const updated = items.map((r, i) => i === idx ? { ...r, unit: e.target.value } : r); setItems(updated); }} className="h-8 text-xs" />
                    </div>
                    <div className="flex items-end justify-center pb-0.5">
                      {items.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => removeCreateRow(idx)} className="h-7 w-7 p-0 text-destructive"><IconX className="h-3.5 w-3.5" /></Button>}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>

            <div className="flex justify-end gap-2 p-4 border-t dark:border-zinc-800 shrink-0">
              <Button type="button" variant="outline" size="sm" onClick={() => { resetCreateForm(); onOpenChange(false); }} disabled={loadingCreate} className="h-8 text-xs">Cancel</Button>
              <Button type="submit" size="sm" disabled={loadingCreate} className="h-8 text-xs gap-1.5">
                {loadingCreate && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
                {loadingCreate ? "Creating..." : "Create RFQ"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  /* ── Render: MANAGE / VIEW MODE ── */
  if (loadingManage && !rfqData) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <Card className="w-full max-w-2xl border shadow-lg dark:border-zinc-800 p-8 text-center">
          <IconLoader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
          <p className="text-xs text-muted-foreground mt-2">Loading RFQ details...</p>
        </Card>
      </div>
    );
  }

  const rfq = rfqData || selectedRfq;
  if (!rfq) return null;

  const rfqItems = rfq.items || [];
  const quotes = rfq.quotes || [];
  const quotedVendorIds = new Set(quotes.map((q) => q.vendor_id));

  // Simple Purchase locks the RFQ to a single vendor chosen at MR time.
  const simpleVendorId =
    rfq.material_request?.procurement_path === "simple_purchase"
      ? (rfq.material_request?.preferred_vendor_id ?? null)
      : null;
  const isSimplePurchase = !!simpleVendorId;
  const simpleVendor = vendors.find((v) => v.id === simpleVendorId);
  const availableVendors = isSimplePurchase
    ? vendors.filter((v) => v.id === simpleVendorId)
    : vendors.filter((v) => !quotedVendorIds.has(v.id));

  // Vendors marked preferred on any material in this RFQ
  const preferredVendorIds = new Set(
    rfqItems
      .map((it) => it.material?.preferred_vendor_id)
      .filter((id): id is string => !!id)
  );

  function handleQuoteUnitChange(rfqItem: (typeof rfqItems)[number], value: string) {
    setQuoteItems(quoteItems.map((qi) => {
      if (qi.rfqItemId !== rfqItem.id) return qi;
      return {
        ...qi,
        unitPrice: value,
        billPrice: qi.billTouched ? qi.billPrice : value,
      };
    }));
  }

  function handleQuoteBillChange(rfqItem: (typeof rfqItems)[number], value: string) {
    setQuoteItems(quoteItems.map((qi) =>
      qi.rfqItemId === rfqItem.id ? { ...qi, billPrice: value, billTouched: true } : qi
    ));
  }

  const quoteTotals = quoteItems.reduce(
    (acc, qi) => {
      const item = rfqItems.find((r) => r.id === qi.rfqItemId);
      const qty = Number(item?.quantity) || 0;
      const unit = Number(qi.unitPrice) || 0;
      const billUnit = (qi.billPrice !== "" ? Number(qi.billPrice) : null) ?? unit;
      const cost = Math.round(unit * qty * 100) / 100;
      const bill = Math.round(billUnit * qty * 100) / 100;
      return { cost: acc.cost + cost, bill: acc.bill + bill };
    },
    { cost: 0, bill: 0 }
  );
  const quoteMargin = Math.round((quoteTotals.bill - quoteTotals.cost) * 100) / 100;
  const hasInvalidBill = quoteItems.some(
    (qi) => qi.billPrice != null && qi.billPrice !== "" && Number(qi.billPrice) < (Number(qi.unitPrice) || 0)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-3xl border shadow-lg dark:border-zinc-800 max-h-[90vh] flex flex-col">
        <CardHeader className="pb-3 border-b dark:border-zinc-800 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CardTitle className="text-base font-semibold">RFQ — {rfq.rfq_number || "Pending"}</CardTitle>
              <Badge variant={isAwarded ? "default" : rfq.status === "open" ? "outline" : "secondary"} className="capitalize text-[10px]">{rfq.status}</Badge>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="h-8 w-8 p-0">✕</Button>
          </div>
          <p className="text-xs text-muted-foreground">{rfq.title}</p>
        </CardHeader>

        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
          {error && <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>}

          {/* RFQ Items */}
          <div>
            <h4 className="font-semibold text-foreground mb-2 flex items-center gap-1.5">
              <IconFileText className="h-4 w-4" /> Items ({rfqItems.length})
            </h4>
            {rfqItems.length === 0 ? (
              <p className="text-muted-foreground text-xs">No items added to this RFQ.</p>
            ) : (
              <div className="rounded-md border overflow-hidden dark:border-zinc-800">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b dark:border-zinc-800">
                    <tr>
                      <th className="p-2 text-left">Material</th>
                      <th className="p-2 text-right">Quantity</th>
                      <th className="p-2 text-left">Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-zinc-800">
                    {rfqItems.map((it) => (
                      <tr key={it.id}>
                        <td className="p-2 font-medium">{it.material?.name || "—"}</td>
                        <td className="p-2 text-right font-semibold">{it.quantity}</td>
                        <td className="p-2">{it.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Quotes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                <IconFileText className="h-4 w-4" /> Quotes Received ({quotes.length})
              </h4>
              {!isAwarded && !showQuoteForm && (
                <Button size="sm" variant="outline" onClick={() => { setShowQuoteForm(true); setQuoteDiscount(""); setQuoteItems(rfqItems.map((it) => ({ rfqItemId: it.id, unitPrice: "", billPrice: "", billTouched: false }))); setQuoteVendorId(simpleVendorId ?? "");}} className="h-7 text-[11px]">
                  Record Quote
                </Button>
              )}
            </div>

            {quotes.length > 0 && (
              <div className="space-y-3 mb-4">
                {quotes.map((q) => {
                  const isWinner = q.id === rfq.awarded_quote_id;
                  const qProfit = (q.items || []).reduce((sum, qi) => {
                    const qty = Number(qi.rfq_item?.quantity) || 0;
                    const unit = Number(qi.unit_price) || 0;
                    const bill = qi.bill_price != null && Number(qi.bill_price) >= 0 ? Number(qi.bill_price) : unit;
                    return sum + Math.round((bill - unit) * qty * 100) / 100;
                  }, 0);
                  return (
                    <div key={q.id} className={`rounded-md border p-3 space-y-2 dark:border-zinc-800 ${isWinner ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20" : ""}`}>
                      <div className="flex items-center justify-between">
                        <div className="font-medium text-foreground">{q.vendor?.name || "Vendor"}</div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            {Number(q.discount_amount) > 0 && <span className="block text-[10px] text-muted-foreground">Discount −₹{Number(q.discount_amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>}
                            {qProfit > 0 && <span className="block text-[10px] font-semibold text-emerald-600 dark:text-emerald-500">+₹{qProfit.toLocaleString("en-IN", { maximumFractionDigits: 2 })} profit</span>}
                            <span className="font-bold">₹{Number(q.total_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                          </div>
                          {isWinner && <Badge className="bg-emerald-600 text-white text-[10px]">Awarded</Badge>}
                          {!isWinner && rfq.status !== "awarded" && !(isSimplePurchase && (rfq.quotes?.length ?? 0) > 0) && (
                            <Button size="sm" variant="outline" onClick={() => handleAward(q.id)} disabled={loadingManage} className="h-7 text-[11px] text-emerald-600 border-emerald-300 gap-1">
                              {awardingQuoteId === q.id ? <IconLoader2 className="h-3 w-3 animate-spin" /> : <IconCheck className="h-3 w-3" />}
                              Award
                            </Button>
                          )}
                        </div>
                      </div>
                      {q.items && q.items.length > 0 && (
                        <div className="rounded bg-muted/40 p-2 text-[11px] space-y-0.5">
                          {q.items.map((qi: RfqQuoteItem) => {
                            const qty = Number(qi.rfq_item?.quantity) || 0;
                            const unit = Number(qi.unit_price) || 0;
                            const bill =
                              qi.bill_price != null && Number(qi.bill_price) >= 0
                                ? Number(qi.bill_price)
                                : unit;
                            const lineMargin = Math.round((bill - unit) * qty * 100) / 100;
                            return (
                              <div key={qi.id}>
                                <div className="flex justify-between">
                                  <span>{qi.rfq_item?.material?.name || "Item"}</span>
                                  <span className="text-right">
                                    Buy ₹{unit.toLocaleString("en-IN")} × {qty || "?"}
                                    {qty > 0 && (
                                      <>
                                        {" = "}
                                        <span className="font-semibold">₹{(Math.round(unit * qty * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                                      </>
                                    )}
                                  </span>
                                </div>
                                {lineMargin > 0 && (
                                  <div className="flex justify-between text-[10px]">
                                    <span className="text-muted-foreground">Bill @ ₹{bill.toLocaleString("en-IN")} + Profit</span>
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-500">+₹{lineMargin.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                                  </div>
                                )}
                                {lineMargin <= 0 && (
                                  <div className="flex justify-between text-[10px]">
                                    <span className="text-muted-foreground">Bill @ ₹{bill.toLocaleString("en-IN")}</span>
                                    <span className="text-muted-foreground">No margin</span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {q.notes && <p className="text-[11px] text-muted-foreground italic">{q.notes}</p>}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Record Quote Form */}
            {showQuoteForm && (
              <div className="rounded-md border p-3 bg-muted/30 space-y-3 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <h5 className="font-medium text-foreground text-xs">Record Vendor Quote</h5>
                  <Button variant="ghost" size="sm" onClick={() => setShowQuoteForm(false)} className="h-6 w-6 p-0"><IconX className="h-3.5 w-3.5" /></Button>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground">Vendor</label>
                  {isSimplePurchase ? (
                    <div className="flex items-center justify-between gap-2 w-full h-8 rounded-md border border-input bg-muted/40 px-2.5 text-xs dark:border-zinc-800">
                      <span className="font-medium text-foreground truncate">{simpleVendor?.name || "Selected vendor"}{(isSimplePurchase && simpleVendor) ? " (preferred)" : ""}</span>
                      <Badge variant="outline" className="shrink-0 text-[10px] capitalize">Simple Purchase</Badge>
                    </div>
                  ) : (
                    <select value={quoteVendorId} onChange={(e) => setQuoteVendorId(e.target.value)} className="w-full h-8 rounded-md border border-input bg-transparent px-2 text-xs dark:border-zinc-800">
                      <option value="">Select vendor...</option>
                      {availableVendors.map((v) => (
                        <option key={v.id} value={v.id}>{v.name} {v.category ? `(${v.category})` : ""}{preferredVendorIds.has(v.id) ? " (preferred)" : ""}</option>
                      ))}
                      {availableVendors.length === 0 && (
                        <option value="" disabled>All vendors have already quoted</option>
                      )}
                    </select>
                  )}
                </div>

                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="truncate">Item</span>
                  <div className="flex gap-2">
                    <span className="w-[110px] text-right">Buy Price (₹)</span>
                    <span className="w-[110px] text-right">Bill Price (₹)</span>
                  </div>
                </div>
                {rfqItems.map((rfqItem, idx) => {
                  const qi = quoteItems.find((x) => x.rfqItemId === rfqItem.id);
                  const unit = Number(qi?.unitPrice) || 0;
                  const qty = Number(rfqItem.quantity) || 0;
                  const billUnit = qi?.billPrice && qi.billPrice !== "" ? Number(qi.billPrice) : unit;
                  const lineMargin = Math.round((billUnit - unit) * qty * 100) / 100;
                  const billTooLow =
                    qi?.billPrice != null && qi.billPrice !== "" && Number(qi.billPrice) < unit;
                  return (
                    <div key={rfqItem.id} className="grid grid-cols-[1fr_110px_110px] gap-2 items-start">
                      <div className="min-w-0 pt-1">
                        <span className="block text-[11px] text-foreground truncate">{rfqItem.material?.name || `Item ${idx + 1}`}</span>
                        <span className="block text-[10px] text-muted-foreground">×{rfqItem.quantity}{rfqItem.unit ? ` ${rfqItem.unit}` : ""}</span>
                      </div>
                      <div className="flex items-center rounded-md border border-input bg-transparent dark:border-zinc-800 focus-within:ring-1 focus-within:ring-ring">
                        <span className="pl-2 text-[11px] text-muted-foreground">₹</span>
                        <Input
                          type="number"
                          min="0"
                          value={qi?.unitPrice || ""}
                          onChange={(e) => handleQuoteUnitChange(rfqItem, e.target.value)}
                          onFocus={(e) => e.currentTarget.select()}
                          placeholder="0.00"
                          className="h-8 flex-1 border-0 bg-transparent px-1 text-right text-xs tabular-nums shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                        />
                      </div>
                      <div>
                        <div className={`flex items-center rounded-md border bg-transparent dark:border-zinc-800 focus-within:ring-1 focus-within:ring-ring ${billTooLow ? "border-red-500 dark:border-red-500" : "border-input"}`}>
                          <span className="pl-2 text-[11px] text-muted-foreground">₹</span>
                          <Input
                            type="number"
                            min="0"
                            value={qi?.billPrice || ""}
                            onChange={(e) => handleQuoteBillChange(rfqItem, e.target.value)}
                            onFocus={(e) => e.currentTarget.select()}
                            placeholder="0.00"
                            className="h-8 flex-1 border-0 bg-transparent px-1 text-right text-xs tabular-nums shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                          />
                        </div>
                        {billTooLow ? (
                          <span className="block text-right text-[10px] font-medium text-red-500">must be ≥ buy price ₹{unit.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                        ) : (
                          lineMargin > 0 && (
                            <span className="block text-right text-[10px] font-semibold text-emerald-600 dark:text-emerald-500">+₹{lineMargin.toLocaleString("en-IN", { maximumFractionDigits: 2 })} profit</span>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
                <p className="text-[10px] text-muted-foreground italic">Buy Price is what you pay the vendor. Bill Price auto-fills from it — raise it to charge the client more; the difference is your profit.</p>
                <div className="rounded-md bg-muted/40 p-2 text-[11px] space-y-0.5 dark:bg-muted/20">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Total Buy (vendor cost)</span>
                    <span className="font-semibold text-foreground tabular-nums">₹{quoteTotals.cost.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Total Bill (client)</span>
                    <span className="font-semibold text-foreground tabular-nums">₹{quoteTotals.bill.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex items-center justify-between border-t pt-0.5 dark:border-zinc-800">
                    <span className="text-muted-foreground">Builder Profit</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-500 tabular-nums">+₹{quoteMargin.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex items-center justify-between border-t pt-1 dark:border-zinc-800">
                    <span className="text-muted-foreground">Vendor Discount (₹)</span>
                    <input
                      type="number"
                      min="0"
                      max={quoteTotals.cost}
                      value={quoteDiscount}
                      onChange={(e) => setQuoteDiscount(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      placeholder="0.00"
                      className="h-6 w-[110px] rounded border border-input bg-transparent px-1.5 text-right text-[11px] tabular-nums dark:border-zinc-800"
                    />
                  </div>
                  <div className="flex items-center justify-between border-t pt-0.5 dark:border-zinc-800">
                    <span className="text-muted-foreground">Invoice Amount (payable)</span>
                    <span className="font-bold text-foreground tabular-nums">
                      ₹{Math.max(quoteTotals.cost - (Number(quoteDiscount) || 0), 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <label className="text-[10px] text-muted-foreground">Notes</label>
                  <Input value={quoteNotes} onChange={(e) => setQuoteNotes(e.target.value)} placeholder="Payment terms, delivery..." className="h-7 text-[11px]" />
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShowQuoteForm(false)} className="h-7 text-[11px]">Cancel</Button>
                  <Button size="sm" onClick={handleRecordQuote} disabled={loadingManage || !quoteVendorId || hasInvalidBill} className="h-7 text-[11px] gap-1">
                    {loadingManage && <IconLoader2 className="h-3 w-3 animate-spin" />}
                    Save Quote
                  </Button>
                </div>
              </div>
            )}

            {quotes.length === 0 && !showQuoteForm && (
              <p className="text-muted-foreground text-xs">No quotes received yet.</p>
            )}
          </div>
        </div>

        <div className="flex justify-end p-4 border-t dark:border-zinc-800 shrink-0">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="h-8 text-xs">Close</Button>
        </div>
      </Card>
    </div>
  );
}
