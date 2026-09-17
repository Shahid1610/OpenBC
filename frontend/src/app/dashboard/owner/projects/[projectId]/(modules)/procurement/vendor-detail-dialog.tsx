"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  IconX,
  IconBox,
  IconFileText,
  IconReceipt,
  IconPhone,
  IconMail,
  IconUser,
  IconBuildingStore,
} from "@tabler/icons-react";
import type {
  Vendor,
  PurchaseOrder,
  Rfq,
  VendorInvoice,
} from "./types";

export function VendorDetailDialog({
  open,
  onOpenChange,
  vendor,
  purchaseOrders,
  rfqs,
  invoices,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendor?: Vendor | null;
  purchaseOrders: PurchaseOrder[];
  rfqs: Rfq[];
  invoices: VendorInvoice[];
}) {
  if (!open || !vendor) return null;

  const vendorPos = purchaseOrders.filter((p) => p.vendor_id === vendor.id);
  const openPos = vendorPos.filter((p) => p.status !== "delivered" && p.status !== "cancelled");
  const vendorQuotes = rfqs
    .flatMap((r) => (r.quotes || []).filter((q) => q.vendor_id === vendor.id).map((q) => ({ rfq: r, quote: q })))
    .sort((a, b) => new Date(b.quote.submitted_at).getTime() - new Date(a.quote.submitted_at).getTime());
  const vendorInvoices = invoices
    .filter((i) => i.vendor_id === vendor.id)
    .sort((a, b) => new Date(b.invoice_date).getTime() - new Date(a.invoice_date).getTime());
  const businessVolume = vendorPos.reduce((s, p) => s + Number(p.total_amount || 0), 0);
  const outstanding = vendorInvoices.reduce((s, i) => s + Number(i.outstanding_amount || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={() => onOpenChange(false)} />
      <div className="relative z-50 w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg border bg-white dark:bg-zinc-900 shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b dark:border-zinc-800 sticky top-0 bg-white dark:bg-zinc-900 z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
              <IconBuildingStore className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-base text-foreground">{vendor.name}</h3>
                <Badge variant="outline" className="text-[10px]">
                  {vendor.category || "General"}
                </Badge>
                <Badge
                  variant={vendor.status === "active" ? "default" : "outline"}
                  className="text-[10px] capitalize"
                >
                  {vendor.status}
                </Badge>
              </div>
              {vendor.vendor_code && (
                <p className="text-[11px] text-muted-foreground font-mono">
                  {vendor.vendor_code}
                </p>
              )}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="h-8 w-8 p-0">
            <IconX className="h-5 w-5" />
          </Button>
        </div>

        <div className="p-4 space-y-5 text-xs">
          {/* Contact details */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-lg border p-3 dark:border-zinc-800">
              <div className="text-[10px] text-muted-foreground uppercase mb-2">Contact Person</div>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <IconUser className="h-4 w-4 text-muted-foreground" />
                {vendor.contact_person || "—"}
              </div>
            </div>
            <div className="rounded-lg border p-3 dark:border-zinc-800">
              <div className="text-[10px] text-muted-foreground uppercase mb-2">Phone</div>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <IconPhone className="h-4 w-4 text-muted-foreground" />
                {vendor.contact_phone || "—"}
              </div>
            </div>
            <div className="rounded-lg border p-3 dark:border-zinc-800">
              <div className="text-[10px] text-muted-foreground uppercase mb-2">Email</div>
              <div className="flex items-center gap-2 font-medium text-foreground break-all">
                <IconMail className="h-4 w-4 text-muted-foreground shrink-0" />
                {vendor.contact_email || "—"}
              </div>
            </div>
            <div className="rounded-lg border p-3 dark:border-zinc-800">
              <div className="text-[10px] text-muted-foreground uppercase mb-2">GSTIN</div>
              <div className="font-medium text-foreground font-mono">{vendor.gstin || "—"}</div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border bg-muted/20 p-3 dark:border-zinc-800">
              <div className="text-[10px] text-muted-foreground uppercase">Total Business</div>
              <div className="mt-1 text-lg font-bold text-foreground">
                ₹{(businessVolume || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </div>
            </div>
            <div className="rounded-lg border bg-muted/20 p-3 dark:border-zinc-800">
              <div className="text-[10px] text-muted-foreground uppercase">Open Purchase Orders</div>
              <div className="mt-1 text-lg font-bold text-foreground">{openPos.length}</div>
            </div>
            <div className="rounded-lg border bg-muted/20 p-3 dark:border-zinc-800">
              <div className="text-[10px] text-muted-foreground uppercase">Quotes Submitted</div>
              <div className="mt-1 text-lg font-bold text-foreground">{vendorQuotes.length}</div>
            </div>
            <div className="rounded-lg border bg-muted/20 p-3 dark:border-zinc-800">
              <div className="text-[10px] text-muted-foreground uppercase">Outstanding Payables</div>
              <div className="mt-1 text-lg font-bold text-foreground">
                ₹{(outstanding || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </div>
            </div>
          </div>

          {/* Purchase Orders */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <IconBox className="h-4 w-4" /> Purchase Orders ({vendorPos.length})
            </div>
            {vendorPos.length === 0 ? (
              <p className="text-muted-foreground">No purchase orders placed with this vendor yet.</p>
            ) : (
              <div className="rounded-md border overflow-hidden dark:border-zinc-800">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b dark:border-zinc-800">
                    <tr>
                      <th className="p-2 text-left">PO #</th>
                      <th className="p-2 text-left">Date</th>
                      <th className="p-2 text-right">Total (₹)</th>
                      <th className="p-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-zinc-800">
                    {vendorPos.map((p) => (
                      <tr key={p.id}>
                        <td className="p-2 font-semibold">{p.po_number || "PO"}</td>
                        <td className="p-2 text-muted-foreground">
                          {new Date(p.created_at).toLocaleDateString()}
                        </td>
                        <td className="p-2 text-right font-medium">
                          ₹{Number(p.total_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-2">
                          <Badge
                            variant={
                              p.status === "delivered"
                                ? "default"
                                : p.status === "cancelled"
                                ? "destructive"
                                : "outline"
                            }
                            className="capitalize text-[10px]"
                          >
                            {p.status.replace("_", " ")}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Quotes submitted */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <IconFileText className="h-4 w-4" /> Quotations Submitted ({vendorQuotes.length})
            </div>
            {vendorQuotes.length === 0 ? (
              <p className="text-muted-foreground">No quotations submitted by this vendor yet.</p>
            ) : (
              <div className="rounded-md border overflow-hidden dark:border-zinc-800">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b dark:border-zinc-800">
                    <tr>
                      <th className="p-2 text-left">RFQ #</th>
                      <th className="p-2 text-left">Title</th>
                      <th className="p-2 text-left">Submitted</th>
                      <th className="p-2 text-right">Quote Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-zinc-800">
                    {vendorQuotes.map(({ rfq, quote }) => (
                      <tr key={quote.id}>
                        <td className="p-2 font-semibold">{rfq.rfq_number || "RFQ"}</td>
                        <td className="p-2 text-muted-foreground truncate max-w-[180px]">{rfq.title}</td>
                        <td className="p-2 text-muted-foreground">
                          {new Date(quote.submitted_at).toLocaleDateString()}
                        </td>
                        <td className="p-2 text-right font-medium">
                          ₹{Number(quote.total_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Invoices */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <IconReceipt className="h-4 w-4" /> Invoices ({vendorInvoices.length})
            </div>
            {vendorInvoices.length === 0 ? (
              <p className="text-muted-foreground">No invoices billed by this vendor yet.</p>
            ) : (
              <div className="rounded-md border overflow-hidden dark:border-zinc-800">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b dark:border-zinc-800">
                    <tr>
                      <th className="p-2 text-left">Invoice #</th>
                      <th className="p-2 text-left">PO #</th>
                      <th className="p-2 text-right">Amount (₹)</th>
                      <th className="p-2 text-right">Outstanding (₹)</th>
                      <th className="p-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-zinc-800">
                    {vendorInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="p-2 font-semibold">{inv.invoice_number}</td>
                        <td className="p-2 text-muted-foreground">{inv.purchase_order?.po_number || "PO"}</td>
                        <td className="p-2 text-right font-medium">
                          ₹{Number(inv.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-2 text-right font-semibold text-destructive">
                          ₹{Number(inv.outstanding_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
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

          <div className="flex justify-end pt-2 border-t dark:border-zinc-800">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="h-8 text-xs">
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}