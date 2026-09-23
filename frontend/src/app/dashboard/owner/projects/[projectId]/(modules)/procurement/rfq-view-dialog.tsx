"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IconPrinter, IconX } from "@tabler/icons-react";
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
  const units = Array.from(
    new Set(items.map((it) => it.unit || it.material?.unit_of_measure || "Units"))
  );
  const hasMixedUnits = units.length > 1;
  const totalQty = hasMixedUnits
    ? null
    : items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);

  const generatedDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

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
                <span>Date: </span>
                <strong className="text-zinc-900 font-semibold">
                  {generatedDate}
                </strong>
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
                      {hasMixedUnits ? "—" : totalQty}
                    </td>
                    <td className="p-2 text-zinc-600 text-[11px]">
                      {hasMixedUnits ? "Mixed units" : "Units Total"}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* 5. Scope & Special Instructions */}
          {rfq.notes && (
            <div className="p-2.5 rounded-sm border border-zinc-300 text-xs bg-zinc-50/60 print:bg-transparent space-y-0.5">
              <span className="font-bold text-zinc-900 uppercase tracking-wider text-[10px]">
                Special Instructions:
              </span>
              <p className="text-zinc-700 leading-relaxed">{rfq.notes}</p>
            </div>
          )}

          <p className="text-[11px] text-zinc-600 leading-relaxed">
            Please submit your quotation in writing quoting the above RFQ reference. Rates should include all
            applicable taxes with a full GST breakup, along with the delivery schedule and warranty terms.
            The organization reserves the right to accept or reject any quotation without assigning reasons.
          </p>

          {/* 7. Signature Block */}
          <div className="avoid-break break-inside-avoid pt-8 grid grid-cols-2 gap-10 text-xs text-zinc-700">
            <div className="space-y-1">
              <div className="border-b border-zinc-400 pb-12" />
              <div className="font-bold text-zinc-900">Procurement Officer</div>
              <div className="text-[10px] text-zinc-500">Issued By, Name & Date</div>
            </div>
            <div className="space-y-1">
              <div className="border-b border-zinc-400 pb-12" />
              <div className="font-bold text-zinc-900">Vendor Authorized Signatory</div>
              <div className="text-[10px] text-zinc-500">Quotation Submitted, Name & Date</div>
            </div>
          </div>

          <footer className="pt-4 text-center text-[10px] text-zinc-400 border-t border-zinc-200">
            This Request for Quotation is computer-generated. Please quote the RFQ reference in all correspondence.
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