"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  IconPrinter,
  IconX,
  IconLoader2,
} from "@tabler/icons-react";
import {
  DocumentHeader,
  type OrganizationDocumentHeaderInfo,
} from "@/components/shared/document-header";
import { getEmployeePayslipData } from "../actions";
import type { HrmPayrollItem, HrmEmployee } from "../types";

interface PayslipDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payrollItemId: string | null;
}

export function PayslipDialog({
  open,
  onOpenChange,
  payrollItemId,
}: PayslipDialogProps) {
  const [payslip, setPayslip] = useState<{
    item: HrmPayrollItem;
    employee: HrmEmployee | null;
    organization: OrganizationDocumentHeaderInfo | null;
  } | null>(null);

  const loading = open && Boolean(payrollItemId) && (!payslip || payslip.item.id !== payrollItemId);

  useEffect(() => {
    let ignore = false;
    if (open && payrollItemId) {
      getEmployeePayslipData(payrollItemId)
        .then((data) => {
          if (!ignore) setPayslip(data);
        })
        .catch(console.error);
    }
    return () => {
      ignore = true;
    };
  }, [open, payrollItemId]);

  if (!open) return null;

  const item = payslip?.item;
  const emp = payslip?.employee;
  const org = payslip?.organization;

  // Format month name (e.g. "2026-09" -> "September 2026")
  let formattedMonth = item?.payroll_month || "";
  if (item?.payroll_month) {
    const [y, m] = item.payroll_month.split("-");
    const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
    formattedMonth = d.toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl rounded-xl border bg-card p-6 shadow-2xl max-h-[95vh] flex flex-col">
        {/* Top Dialog Action Bar */}
        <div className="flex items-center justify-between border-b pb-3 mb-4 shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-foreground">Employee Payslip</h2>
            {item && (
              <Badge
                variant="outline"
                className={
                  item.status === "paid"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-xs"
                    : "bg-amber-50 text-amber-700 border-amber-200 text-xs"
                }
              >
                {item.status.toUpperCase()}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="gap-1.5 text-xs h-8"
              disabled={loading || !payslip}
            >
              <IconPrinter className="h-3.5 w-3.5" />
              Print / Save PDF (A4 Portrait)
            </Button>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <IconX className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Payslip Document Body */}
        <div className="flex-1 overflow-y-auto print:overflow-visible">
          {loading && (
            <div className="flex h-64 items-center justify-center text-muted-foreground">
              <IconLoader2 className="h-6 w-6 animate-spin mr-2" />
              Loading payslip details...
            </div>
          )}

          {!loading && item && (
            <div className="printable-document p-6 bg-white dark:bg-zinc-950 rounded-lg border dark:border-zinc-800 shadow-xs space-y-5 text-zinc-900 dark:text-zinc-100 print:p-0 print:border-none print:shadow-none print:text-black">
              {/* 1. CANONICAL ORGANIZATION DOCUMENT HEADER */}
              <DocumentHeader
                organization={
                  org || {
                    name: "OpenBC Construction",
                    documentHeaderPreference: "logo",
                  }
                }
                hideDocumentDetails={true}
              />

              {/* 2. FORMAL DOCUMENT TITLE */}
              <div className="text-center border-b-2 border-zinc-900 dark:border-zinc-100 pb-2 mb-2 print:border-black">
                <h1 className="text-xl font-extrabold tracking-wider text-zinc-900 dark:text-zinc-100 uppercase print:text-black">
                  SALARY PAYSLIP
                </h1>
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 mt-0.5 uppercase tracking-wide print:text-zinc-700">
                  For the period: {formattedMonth}
                </p>
              </div>

              {/* 3. EMPLOYEE & PAYMENT METADATA BOX */}
              <div className="grid grid-cols-2 gap-4 p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 text-xs print:bg-white print:border-zinc-300">
                <div className="space-y-1.5">
                  <div>
                    <span className="text-zinc-500 print:text-zinc-600 font-medium">Employee Name: </span>
                    <strong className="text-zinc-900 dark:text-zinc-100 print:text-black">{item.employee_name}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500 print:text-zinc-600 font-medium">Employee ID: </span>
                    <strong className="text-zinc-900 dark:text-zinc-100 print:text-black">{item.employee_number}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500 print:text-zinc-600 font-medium">Designation: </span>
                    <span>{item.designation}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 print:text-zinc-600 font-medium">Date of Joining: </span>
                    <span>{emp?.date_of_joining || "—"}</span>
                  </div>
                </div>

                <div className="space-y-1.5 text-right sm:text-left">
                  <div>
                    <span className="text-zinc-500 print:text-zinc-600 font-medium">Calculation Basis: </span>
                    <span className="capitalize">{item.calculation_method.replace("_", " ")}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 print:text-zinc-600 font-medium">Payment Status: </span>
                    <strong className="uppercase">{item.status}</strong>
                  </div>
                  {item.payment_date && (
                    <div>
                      <span className="text-zinc-500 print:text-zinc-600 font-medium">Payment Date: </span>
                      <span>{item.payment_date}</span>
                    </div>
                  )}
                  {item.payment_reference && (
                    <div>
                      <span className="text-zinc-500 print:text-zinc-600 font-medium">Reference: </span>
                      <span>{item.payment_reference}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 4. ATTENDANCE & WORKING DAYS BREAKDOWN */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 print:text-black">
                  Attendance & Working Period
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                  <div className="p-2 rounded-md border bg-zinc-50 dark:bg-zinc-900/40">
                    <span className="text-[10px] text-zinc-500 block">Total Days</span>
                    <span className="font-bold">{item.eligible_calendar_days}</span>
                  </div>
                  <div className="p-2 rounded-md border bg-zinc-50 dark:bg-zinc-900/40">
                    <span className="text-[10px] text-zinc-500 block">Working Days</span>
                    <span className="font-bold">{item.eligible_working_days}</span>
                  </div>
                  <div className="p-2 rounded-md border bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200">
                    <span className="text-[10px] text-emerald-700 block">Present</span>
                    <span className="font-bold text-emerald-800 dark:text-emerald-300">{item.present_days}</span>
                  </div>
                  <div className="p-2 rounded-md border bg-amber-50 dark:bg-amber-950/20 border-amber-200">
                    <span className="text-[10px] text-amber-700 block">Half Days</span>
                    <span className="font-bold text-amber-800 dark:text-amber-300">{item.half_days}</span>
                  </div>
                  <div className="p-2 rounded-md border bg-blue-50 dark:bg-blue-950/20 border-blue-200">
                    <span className="text-[10px] text-blue-700 block">Paid Leave</span>
                    <span className="font-bold text-blue-800 dark:text-blue-300">{item.paid_leave_days}</span>
                  </div>
                  <div className="p-2 rounded-md border bg-red-50 dark:bg-red-950/20 border-red-200">
                    <span className="text-[10px] text-red-700 block">Unpaid/Absent</span>
                    <span className="font-bold text-red-800 dark:text-red-300">
                      {Number(item.unpaid_leave_days) + Number(item.absent_days)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 5. EARNINGS & SALARY BREAKDOWN TABLE */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 print:text-black">
                  Salary Details
                </h3>
                <table className="w-full text-xs border border-zinc-200 dark:border-zinc-800">
                  <thead className="bg-zinc-100 dark:bg-zinc-900 border-b">
                    <tr>
                      <th className="p-2.5 text-left">Description</th>
                      <th className="p-2.5 text-center">Basis / Formula</th>
                      <th className="p-2.5 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    <tr>
                      <td className="p-2.5 font-medium">Basic Monthly Salary</td>
                      <td className="p-2.5 text-center text-zinc-500">Monthly Contract</td>
                      <td className="p-2.5 text-right font-semibold">
                        ₹{Number(item.base_monthly_salary).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-medium">Daily Rate</td>
                      <td className="p-2.5 text-center text-zinc-500">
                        ₹{Number(item.base_monthly_salary).toLocaleString("en-IN")} ÷ {item.divisor_days} days
                      </td>
                      <td className="p-2.5 text-right">
                        ₹{Number(item.daily_rate).toFixed(2)}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-medium">Payable Units / Days</td>
                      <td className="p-2.5 text-center text-zinc-500">
                        {item.present_days} + (0.5 × {item.half_days}) + {item.paid_leave_days}
                      </td>
                      <td className="p-2.5 text-right">
                        {item.payable_units} days ({item.attendance_percentage}%)
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-medium">Gross Payable Salary</td>
                      <td className="p-2.5 text-center text-zinc-500">
                        ₹{Number(item.daily_rate).toFixed(2)} × {item.payable_units}
                      </td>
                      <td className="p-2.5 text-right font-semibold">
                        ₹{Number(item.gross_salary).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-medium">Deductions</td>
                      <td className="p-2.5 text-center text-zinc-500">—</td>
                      <td className="p-2.5 text-right text-zinc-500">
                        ₹{Number(item.deductions).toFixed(2)}
                      </td>
                    </tr>
                    <tr className="bg-zinc-100/70 dark:bg-zinc-900/70 font-bold border-t-2 border-zinc-900 dark:border-zinc-100">
                      <td className="p-3 text-sm">NET PAYABLE SALARY</td>
                      <td className="p-3 text-center text-zinc-500 text-xs font-normal">
                        Gross - Deductions
                      </td>
                      <td className="p-3 text-right text-base text-emerald-700 dark:text-emerald-400 print:text-black">
                        ₹{Number(item.net_salary).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 6. SIGNATURE BLOCK */}
              <div className="pt-10 grid grid-cols-2 gap-8 text-center text-xs">
                <div className="space-y-12">
                  <div className="border-b border-zinc-400 dark:border-zinc-600 w-3/4 mx-auto" />
                  <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Authorized Signatory / Builder
                  </p>
                </div>
                <div className="space-y-12">
                  <div className="border-b border-zinc-400 dark:border-zinc-600 w-3/4 mx-auto" />
                  <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Employee Signature / Acknowledgment
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
