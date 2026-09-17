"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IconPrinter, IconX, IconAward } from "@tabler/icons-react";
import {
  DocumentHeader,
  type OrganizationDocumentHeaderInfo,
} from "@/components/shared/document-header";
import { getProjectOrganizationHeaderAction } from "@/lib/server/organization-header";
import type { Rfq } from "./types";

export function RfqViewDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
  rfq,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  rfq?: Rfq | null;
}) {
  const [orgHeader, setOrgHeader] =
    useState<OrganizationDocumentHeaderInfo | null>(null);

  useEffect(() => {
    if (open && projectId) {
      getProjectOrganizationHeaderAction(projectId)
        .then((info) => {
          if (info) setOrgHeader(info);
        })
        .catch(console.error);
    }
  }, [open, projectId]);

  if (!open || !rfq) return null;

  const items = rfq.items || [];
  const quotes = rfq.quotes || [];
  const totalQty = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);

  const statusStyle = {
    open: "border-blue-500 bg-blue-50 text-blue-700",
    quoted: "border-amber-500 bg-amber-50 text-amber-700",
    awarded: "border-emerald-600 bg-emerald-50 text-emerald-700",
    cancelled: "border-red-600 bg-red-50 text-red-700",
  }[rfq.status] || "border-zinc-400 bg-zinc-50 text-zinc-700";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs no-print"
        onClick={() => onOpenChange(false)}
      />

      <div className="relative z-50 w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg border bg-white dark:bg-zinc-900 p-6 shadow-xl space-y-4 printable-document-container">
        {/* Modal Controls (Hidden in Print) */}
        <div className="flex items-center justify-between border-b pb-3 no-print dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-base text-foreground">
              Request for Quotation: {rfq.rfq_number || "RFQ"}
            </h3>
            <Badge
              variant="outline"
              className={`uppercase text-[10px] ${statusStyle}`}
            >
              {rfq.status}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="gap-1.5 text-xs h-8"
            >
              <IconPrinter className="h-3.5 w-3.5" />
              Print / Save PDF (A4 Portrait)
            </Button>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="text-muted-foreground hover:text-foreground ml-1"
            >
              <IconX className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Formal A4 Portrait Business Document */}
        <div className="printable-document p-6 bg-white dark:bg-zinc-950 rounded-lg border dark:border-zinc-800 shadow-xs space-y-5 text-zinc-900 dark:text-zinc-100 print:p-0 print:border-none print:shadow-none">
          {/* 1. Organization Document Header */}
          <DocumentHeader
            organization={
              orgHeader || {
                name: "OpenBC Organization",
                documentHeaderPreference: "logo",
              }
            }
            hideDocumentDetails={true}
          />

          {/* 2. Formal Document Title */}
          <div className="text-center border-b-2 border-zinc-900 pb-2.5 mb-3 print:mb-2">
            <h1 className="text-xl font-extrabold tracking-wider text-zinc-900 uppercase print:text-black">
              REQUEST FOR QUOTATION
            </h1>
            <p className="text-xs text-zinc-600 font-medium mt-0.5">
              Official Supplier Sourcing & Competitive Quotation Invitation
            </p>
          </div>

          {/* 3. Document Meta & Project Details */}
          <div className="grid grid-cols-2 gap-4 text-xs border border-zinc-300 rounded-sm p-3 bg-zinc-50/60 print:bg-transparent print:border-zinc-400">
            <div className="space-y-1.5">
              <div>
                <span className="text-zinc-500 uppercase font-semibold text-[10px] tracking-wider block">
                  RFQ Reference
                </span>
                <span className="text-sm font-bold font-mono text-zinc-900 print:text-black">
                  {rfq.rfq_number || "RFQ-DRAFT"}
                </span>
              </div>
              <div className="text-zinc-600">
                <span>RFQ Title: </span>
                <strong className="text-zinc-900 font-semibold">{rfq.title}</strong>
              </div>
              <div className="text-zinc-600">
                <span>Date Raised: </span>
                <strong className="text-zinc-900 font-semibold">
                  {new Date(rfq.created_at).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </strong>
              </div>
              <div className="text-zinc-600">
                <span>Qualification / Urgency: </span>
                <span className="font-semibold uppercase text-[11px] px-1.5 py-0.5 rounded border border-zinc-300 text-zinc-900 print:border-zinc-400">
                  {rfq.urgency}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div>
                <span className="text-zinc-500 uppercase font-semibold text-[10px] tracking-wider block">
                  Site / Project
                </span>
                <span className="text-sm font-bold text-zinc-900 print:text-black">
                  {projectName}
                </span>
              </div>
              {rfq.material_request?.request_number && (
                <div className="text-zinc-600">
                  <span>Source Requisition: </span>
                  <strong className="text-zinc-900 font-semibold font-mono">
                    {rfq.material_request.request_number}
                  </strong>
                </div>
              )}
              <div className="text-zinc-600">
                <span>Quotes Due By: </span>
                <strong className="text-zinc-900 font-semibold">
                  {rfq.quote_due_date
                    ? new Date(rfq.quote_due_date).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })
                    : "Not specified"}
                </strong>
              </div>
              <div className="text-zinc-600">
                <span>Quotation Status: </span>
                <span className="font-semibold uppercase text-[10px] px-1.5 py-0.5 rounded border border-zinc-300 text-zinc-900">
                  {quotes.length === 0 && rfq.status === "open"
                    ? "Awaiting Quotes"
                    : rfq.status}
                </span>
              </div>
            </div>
          </div>

          {/* 4. Itemized Materials Table */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase text-zinc-700 tracking-wider">
              Items for Quotation
            </div>
            <div className="border border-zinc-300 rounded-sm overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-zinc-100 border-b-2 border-zinc-400 print:bg-zinc-100">
                    <th className="p-2 text-left font-bold text-zinc-900 w-10">#</th>
                    <th className="p-2 text-left font-bold text-zinc-900">Item Code</th>
                    <th className="p-2 text-left font-bold text-zinc-900">Material Specification</th>
                    <th className="p-2 text-left font-bold text-zinc-900">Category</th>
                    <th className="p-2 text-right font-bold text-zinc-900">Quantity</th>
                    <th className="p-2 text-left font-bold text-zinc-900 w-20">Unit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {items.map((it, idx) => (
                    <tr key={it.id}>
                      <td className="p-2 text-zinc-500 font-mono text-center">{idx + 1}</td>
                      <td className="p-2 font-mono font-medium text-zinc-700">
                        {it.material?.item_code || "—"}
                      </td>
                      <td className="p-2 font-medium text-zinc-900">
                        {it.material?.name || "Material Item"}
                        {it.material?.description && (
                          <span className="block text-[11px] text-zinc-500 font-normal">
                            {it.material.description}
                          </span>
                        )}
                      </td>
                      <td className="p-2 text-zinc-600">
                        {it.material?.category || "General"}
                      </td>
                      <td className="p-2 text-right font-bold text-zinc-900 font-mono">
                        {it.quantity}
                      </td>
                      <td className="p-2 text-zinc-700 font-medium">
                        {it.unit || it.material?.unit_of_measure || "Units"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-zinc-400 bg-zinc-50 font-semibold print:bg-transparent">
                  <tr>
                    <td colSpan={4} className="p-2 text-right text-zinc-600 uppercase text-[11px]">
                      Total Quotation Lines: {items.length}
                    </td>
                    <td className="p-2 text-right font-bold text-zinc-900 font-mono">
                      {totalQty}
                    </td>
                    <td className="p-2 text-zinc-600 text-[11px]">
                      Units Total
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* 5. Quotes Received / Award */}
          {quotes.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase text-zinc-700 tracking-wider">
                Quotations Received ({quotes.length})
              </div>
              <div className="border border-zinc-300 rounded-sm overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-zinc-100 border-b-2 border-zinc-400 print:bg-zinc-100">
                      <th className="p-2 text-left font-bold text-zinc-900 w-10">#</th>
                      <th className="p-2 text-left font-bold text-zinc-900">Vendor</th>
                      <th className="p-2 text-left font-bold text-zinc-900">Submitted</th>
                      <th className="p-2 text-right font-bold text-zinc-900">Buy Total (₹)</th>
                      <th className="p-2 text-right font-bold text-zinc-900">Profit (₹)</th>
                      <th className="p-2 text-left font-bold text-zinc-900 w-16">Awarded</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {quotes.map((quote, idx) => (
                      <tr key={quote.id} className={rfq.awarded_quote_id === quote.id ? "bg-emerald-50/70 print:bg-emerald-50" : ""}>
                        <td className="p-2 text-zinc-500 font-mono text-center">{idx + 1}</td>
                        <td className="p-2 font-medium text-zinc-900">
                          {quote.vendor?.name || "Vendor"}
                          {quote.notes && (
                            <span className="block text-[11px] text-zinc-500 font-normal">{quote.notes}</span>
                          )}
                        </td>
                        <td className="p-2 text-zinc-600">
                          {new Date(quote.submitted_at).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="p-2 text-right font-bold text-zinc-900 font-mono">
                          ₹{Number(quote.total_amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-2 text-right font-bold text-zinc-700 font-mono">
                          {(() => {
                            const profit = (quote.items || []).reduce((sum, il) => {
                              const qty = Number(il.rfq_item?.quantity) || 0;
                              const unit = Number(il.unit_price) || 0;
                              const bill = il.bill_price != null && Number(il.bill_price) >= 0 ? Number(il.bill_price) : unit;
                              return sum + Math.round((bill - unit) * qty * 100) / 100;
                            }, 0);
                            return profit > 0
                              ? `+₹${profit.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
                              : `₹${profit.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
                          })()}
                        </td>
                        <td className="p-2 text-center">
                          {rfq.awarded_quote_id === quote.id && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-700">
                              <IconAward className="h-3.5 w-3.5" /> Awarded
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. Purpose & Site Notes */}
          {rfq.notes && (
            <div className="p-2.5 rounded-sm border border-zinc-300 text-xs bg-zinc-50/60 print:bg-transparent space-y-0.5">
              <span className="font-bold text-zinc-900 uppercase tracking-wider text-[10px]">
                Scope & Special Instructions:
              </span>
              <p className="text-zinc-700 leading-relaxed">{rfq.notes}</p>
            </div>
          )}

          <p className="text-[11px] text-zinc-600 leading-relaxed">
            Quotations must be submitted in writing quoting the above RFQ Reference. Suppliers are invited to quote the lowest competitive rate with
            full GST breakup, delivery schedule, and warranty terms. The organization reserves the right
            to accept or reject any quotation without assigning reasons.
          </p>

          {/* 7. Formal 3-Part Signatures Block */}
          <div className="avoid-break break-inside-avoid pt-8 grid grid-cols-3 gap-6 text-xs text-zinc-700">
            <div className="space-y-1">
              <div className="border-b border-zinc-400 pb-12" />
              <div className="font-bold text-zinc-900">Procurement Officer</div>
              <div className="text-[10px] text-zinc-500">Issued By & Date</div>
            </div>
            <div className="space-y-1">
              <div className="border-b border-zinc-400 pb-12" />
              <div className="font-bold text-zinc-900">Vendor Authorized Signatory</div>
              <div className="text-[10px] text-zinc-500">Quotation Submitted & Date</div>
            </div>
            <div className="space-y-1 text-right">
              <div className="border-b border-zinc-400 pb-12" />
              <div className="font-bold text-zinc-900">Project Manager / Owner</div>
              <div className="text-[10px] text-zinc-500">Award & Authorization Stamp</div>
            </div>
          </div>

          {/* 8. Official ERP Footer */}
          <footer className="erp-document-footer pt-4 text-center text-[10px] text-zinc-400 border-t border-zinc-200">
            OpenBC ERP System • Formal Request for Quotation Document • Strictly A4 Portrait
          </footer>
        </div>

        {/* Modal Footer (Hidden in Print) */}
        <div className="flex justify-end pt-2 border-t no-print dark:border-zinc-800">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}