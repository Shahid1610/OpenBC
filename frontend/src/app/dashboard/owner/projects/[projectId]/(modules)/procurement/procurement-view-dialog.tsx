"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IconPrinter, IconX, IconCheck, IconClock } from "@tabler/icons-react";
import {
  DocumentHeader,
  type OrganizationDocumentHeaderInfo,
} from "@/components/shared/document-header";
import { getProjectOrganizationHeaderAction } from "@/lib/server/organization-header";
import type { MaterialRequest } from "./types";

export function MaterialRequestViewDialog({
  open,
  onOpenChange,
  projectId,
  projectName,
  request,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  request?: MaterialRequest | null;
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

  if (!open || !request) return null;

  const items = request.items || [];
  const totalQty = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);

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
              Material Request: {request.request_number || "MR"}
            </h3>
            <Badge
              variant={
                request.status === "approved"
                  ? "default"
                  : request.status === "rejected"
                  ? "destructive"
                  : "outline"
              }
              className={
                request.status === "approved"
                  ? "bg-emerald-600 text-white uppercase text-[10px]"
                  : request.status === "pending"
                  ? "border-amber-500 text-amber-600 uppercase text-[10px]"
                  : "uppercase text-[10px]"
              }
            >
              {request.status === "pending" ? "Pending Approval" : request.status}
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
              MATERIAL REQUISITION NOTE
            </h1>
            <p className="text-xs text-zinc-600 font-medium mt-0.5">
              Official Site Material Requisition & Procurement Allocation
            </p>
          </div>

          {/* 3. Document Meta & Project Details */}
          <div className="grid grid-cols-2 gap-4 text-xs border border-zinc-300 rounded-sm p-3 bg-zinc-50/60 print:bg-transparent print:border-zinc-400">
            <div className="space-y-1.5">
              <div>
                <span className="text-zinc-500 uppercase font-semibold text-[10px] tracking-wider block">
                  Requisition Reference
                </span>
                <span className="text-sm font-bold font-mono text-zinc-900 print:text-black">
                  {request.request_number || "MR-DRAFT"}
                </span>
              </div>
              <div className="text-zinc-600">
                <span>Date Raised: </span>
                <strong className="text-zinc-900 font-semibold">
                  {new Date(request.created_at).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </strong>
              </div>
              <div className="text-zinc-600">
                <span>Procurement Mode: </span>
                <strong className="text-zinc-900 capitalize font-medium">
                  {request.procurement_path === "simple_purchase"
                    ? "Simple Purchase (Direct PO)"
                    : "Full Sourcing (RFQ & Tender)"}
                </strong>
              </div>
              <div className="text-zinc-600">
                <span>Requested By: </span>
                <strong className="text-zinc-900 font-semibold">
                  {request.requested_by_name || "Authorized User"}
                </strong>
              </div>
              <div className="text-zinc-600 flex items-center gap-1.5">
                <span>Requester Type: </span>
                <span className="font-semibold px-1.5 py-0.2 rounded border text-[10px] text-zinc-900 border-zinc-300">
                  {request.requester_type || "Staff"}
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
              <div className="text-zinc-600">
                <span>Priority / Urgency: </span>
                <span className="font-semibold uppercase text-[11px] px-1.5 py-0.5 rounded border border-zinc-300 text-zinc-900 print:border-zinc-400">
                  {request.urgency}
                </span>
              </div>
              <div className="text-zinc-600 flex items-center gap-1.5">
                <span>Approval Status: </span>
                <span
                  className={`font-semibold uppercase text-[10px] px-1.5 py-0.5 rounded border ${
                    request.status === "approved"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : request.status === "rejected"
                      ? "border-red-600 bg-red-50 text-red-700"
                      : request.status === "fulfilled"
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-amber-600 bg-amber-50 text-amber-700"
                  }`}
                >
                  {request.status === "pending" ? "Pending Approval" : request.status}
                </span>
              </div>
              {request.required_by && (
                <div className="text-zinc-600">
                  <span>Required On Site By: </span>
                  <strong className="text-zinc-900 font-semibold">
                    {new Date(request.required_by).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {/* Rejection Reason Notice */}
          {request.status === "rejected" && (
            <div className="p-3 rounded-sm border-2 border-red-500 bg-red-50/80 dark:bg-red-950/30 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-red-700 dark:text-red-400 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <IconX className="h-4 w-4" /> Requisition Rejected
                </span>
                {request.rejected_at && (
                  <span className="text-[10px] text-red-600 dark:text-red-400 font-medium">
                    {new Date(request.rejected_at).toLocaleString("en-IN")}
                  </span>
                )}
              </div>
              <div className="text-zinc-800 dark:text-zinc-200 mt-1">
                <span className="font-bold text-red-900 dark:text-red-300">Reason for Rejection: </span>
                <span className="font-medium">{request.rejection_reason || "No specific reason provided."}</span>
              </div>
              {request.rejected_by_name && (
                <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  <span>Rejected by: </span>
                  <span className="font-medium text-zinc-800 dark:text-zinc-300">{request.rejected_by_name}</span>
                </div>
              )}
            </div>
          )}

          {/* Approval Notice */}
          {request.status === "approved" && (
            <div className="p-2.5 rounded-sm border border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/20 text-xs text-emerald-900 dark:text-emerald-300 flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-medium">
                <IconCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {request.requester_type === "Builder"
                    ? "Automatically approved upon creation (Builder Request)"
                    : `Approved by: ${request.approved_by_name || "Authorized Approver"}`}
                </span>
              </div>
              {request.approved_at && (
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                  {new Date(request.approved_at).toLocaleString("en-IN")}
                </span>
              )}
            </div>
          )}

          {/* Pending Notice */}
          {request.status === "pending" && (
            <div className="p-2.5 rounded-sm border border-amber-500 bg-amber-50/60 dark:bg-amber-950/20 text-xs text-amber-900 dark:text-amber-300 flex items-center gap-1.5 font-medium">
              <IconClock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Pending Review & Approval by Authorized Organization Approver</span>
            </div>
          )}

          {/* 4. Itemized Materials Table */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase text-zinc-700 tracking-wider">
              Requisitioned Items Breakdown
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
                      Total Requisitioned Lines: {items.length}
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

          {/* 5. Purpose & Site Notes */}
          {request.notes && (
            <div className="p-2.5 rounded-sm border border-zinc-300 text-xs bg-zinc-50/60 print:bg-transparent space-y-0.5">
              <span className="font-bold text-zinc-900 uppercase tracking-wider text-[10px]">
                Site Justification / Special Instructions:
              </span>
              <p className="text-zinc-700 leading-relaxed">{request.notes}</p>
            </div>
          )}

          {/* 6. Formal 3-Part Signatures Block */}
          <div className="avoid-break break-inside-avoid pt-8 grid grid-cols-3 gap-6 text-xs text-zinc-700">
            <div className="space-y-1">
              <div className="border-b border-zinc-400 pb-12" />
              <div className="font-bold text-zinc-900">Site Engineer / Supervisor</div>
              <div className="text-[10px] text-zinc-500">Requisitioned By & Date</div>
            </div>
            <div className="space-y-1">
              <div className="border-b border-zinc-400 pb-12" />
              <div className="font-bold text-zinc-900">Store In-Charge</div>
              <div className="text-[10px] text-zinc-500">Stock Verified & Recorded</div>
            </div>
            <div className="space-y-1 text-right">
              <div className="border-b border-zinc-400 pb-12" />
              <div className="font-bold text-zinc-900">Project Manager / Owner</div>
              <div className="text-[10px] text-zinc-500">Authorized Approval Stamp</div>
            </div>
          </div>

          {/* 7. Official ERP Footer */}
          <footer className="erp-document-footer pt-4 text-center text-[10px] text-zinc-400 border-t border-zinc-200">
            OpenBC ERP System • Formal Material Requisition Document • Strictly A4 Portrait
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
