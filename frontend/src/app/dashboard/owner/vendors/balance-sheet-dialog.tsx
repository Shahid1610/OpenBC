"use client";

import {
  useMemo,
  useState,
} from "react";

/* =========================================================
   TYPES
========================================================= */

type PurchaseOrderItem = {
  id: string;
  material_id?: string | null;
  material_name: string;
  item_code?: string | null;
  quantity: number;
  unit?: string | null;
  unit_price: number;
  line_total: number;
};

type PurchaseOrder = {
  id: string;
  po_number: string | null;
  project_id?: string | null;
  project_name?: string | null;
  total_amount: number;
  status: string | null;
  created_at: string;
  items?: PurchaseOrderItem[];
};

type GoodsReceiptItem = {
  id: string;
  purchase_order_item_id?: string | null;
  material_id?: string | null;
  material_name: string;
  item_code?: string | null;
  good_quantity: number;
  unit?: string | null;
  unit_price: number;
  accepted_amount: number;
  remarks?: string | null;
};

type GoodsReceipt = {
  id: string;
  purchase_order_id: string | null;
  po_number?: string | null;
  project_id?: string | null;
  project_name?: string | null;
  grn_number: string | null;
  received_date: string | null;
  status: string | null;
  notes?: string | null;
  created_at: string | null;
  accepted_amount: number;
  items?: GoodsReceiptItem[];
};

type VendorInvoice = {
  id: string;
  purchase_order_id?: string | null;
  project_id?: string | null;
  project_name?: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  amount: number;
  paid_amount: number;
  outstanding_amount: number;
  status: string | null;
  due_date: string | null;
  notes?: string | null;
};

type VendorPayment = {
  id: string;

  vendor_invoice_id?:
    string | null;

  invoice_number?:
    string | null;

  purchase_order_id?:
    string | null;

  po_number?:
    string | null;

  project_id?:
    string | null;

  project_name?:
    string | null;

  payment_date:
    string | null;

  amount:
    number;

  payment_method:
    string | null;

  reference_number:
    string | null;

  notes?:
    string | null;

  created_at:
    string | null;
};

type LedgerEntry = {
  id: string;

  entry_type:
    | "debit"
    | "credit";

  entry_subtype?:
    | "purchase"
    | "payment"
    | "purchase_return"
    | null;

  entry_date:
    string | null;

  particulars:
    string;

  amount:
    number;

  quantity?:
    number | null;

  unit_rate?:
    number | null;

  mode:
    string | null;

  reference_number:
    string;

  vendor_payment_id:
    string | null;

  purchase_order_id:
    string | null;

  project_id?:
    string | null;

  project_name?:
    string | null;

  boq_item_id?:
    string | null;

  applies_to_entry_id:
    string | null;

  created_at:
    string | null;
};

type Vendor = {
  id: string;

  name: string;

  category?:
    string | null;

  contact_person:
    string | null;

  contact_phone:
    string | null;

  contact_email:
    string | null;

  gstin:
    string | null;

  address?:
    string | null;

  payment_terms?:
    string | null;

  created_at:
    string;

  purchaseOrders?:
    PurchaseOrder[];

  goodsReceipts?:
    GoodsReceipt[];

  invoices?:
    VendorInvoice[];

  payments?:
    VendorPayment[];

  ledgerEntries?:
    LedgerEntry[];
};

/* =========================================================
   PROJECT SUMMARY
========================================================= */

type ProjectSummary = {
  id: string;

  name: string;

  purchases:
    number;

  invoiced:
    number;

  paid:
    number;

  outstanding:
    number;

  poCount:
    number;

  invoiceCount:
    number;
};

/* =========================================================
   JOURNAL
========================================================= */

type JournalRow = {
  id: string;

  date:
    string | null;

  createdAt:
    string | null;

  type:
    | "purchase"
    | "invoice"
    | "payment";

  particulars:
    string;

  ref:
    string;

  debit:
    number;

  credit:
    number;

  balance:
    number;
};

/* =========================================================
   HELPERS
========================================================= */

function money(
  value: number
) {
  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }
  ).format(
    Number(
      value || 0
    )
  );
}

function dateText(
  value?:
    string | null
) {
  if (!value) {
    return "—";
  }

  const date =
    new Date(
      value
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  ).format(
    date
  );
}

function isPurchaseEntry(
  entry:
    LedgerEntry
) {
  return (
    entry.entry_type ===
      "debit" &&
    (
      !entry.entry_subtype ||
      entry.entry_subtype ===
        "purchase"
    )
  );
}

/* =========================================================
   COMPONENT
========================================================= */

export default function BalanceSheetDialog({
  vendor,
  open,
  onClose,
}: {
  vendor:
    Vendor | null | undefined;

  open:
    boolean;

  onClose:
    () => void;
}) {
  const [
    selectedProjectId,
    setSelectedProjectId,
  ] =
    useState<
      string | null
    >(null);

  /*
   * Defensive fallback.
   *
   * Even if vendor is accidentally undefined,
   * this component will not crash.
   */

  const purchaseOrders =
    vendor?.purchaseOrders ??
    [];

  const goodsReceipts =
    vendor?.goodsReceipts ??
    [];

  const invoices =
    vendor?.invoices ??
    [];

  const payments =
    vendor?.payments ??
    [];

  const ledgerEntries =
    vendor?.ledgerEntries ??
    [];

  /* =======================================================
     PO MAP
  ======================================================= */

  const poMap =
    useMemo(
      () => {
        const map =
          new Map<
            string,
            PurchaseOrder
          >();

        for (
          const po of
          purchaseOrders
        ) {
          map.set(
            po.id,
            po
          );
        }

        return map;
      },
      [
        purchaseOrders,
      ]
    );

  /* =======================================================
     INVOICE MAP
  ======================================================= */

  const invoiceMap =
    useMemo(
      () => {
        const map =
          new Map<
            string,
            VendorInvoice
          >();

        for (
          const invoice of
          invoices
        ) {
          map.set(
            invoice.id,
            invoice
          );
        }

        return map;
      },
      [
        invoices,
      ]
    );

  /* =======================================================
     PROJECTS
  ======================================================= */

  const projects =
    useMemo<
      ProjectSummary[]
    >(
      () => {
        const map =
          new Map<
            string,
            ProjectSummary
          >();

        function ensureProject(
          projectId:
            string,
          projectName:
            string
        ) {
          let project =
            map.get(
              projectId
            );

          if (
            !project
          ) {
            project = {
              id:
                projectId,

              name:
                projectName,

              purchases:
                0,

              invoiced:
                0,

              paid:
                0,

              outstanding:
                0,

              poCount:
                0,

              invoiceCount:
                0,
            };

            map.set(
              projectId,
              project
            );
          }

          return project;
        }

        /* PURCHASE ORDERS - relationship/count only */

        for (
          const po of
          purchaseOrders
        ) {
          if (
            !po.project_id
          ) {
            continue;
          }

          const project =
            ensureProject(
              po.project_id,
              po.project_name ||
                "Unknown Project"
            );

          project.poCount +=
            1;
        }

        /*
         * ACCEPTED DELIVERIES
         *
         * Purchase / Debit is created only after GRN.
         * Amount = good_quantity × unit_price.
         */

        for (
          const grn of
          goodsReceipts
        ) {
          let projectId =
            grn.project_id ??
            null;

          let projectName =
            grn.project_name ??
            null;

          if (
            !projectId &&
            grn.purchase_order_id
          ) {
            const po =
              poMap.get(
                grn.purchase_order_id
              );

            projectId =
              po?.project_id ??
              null;

            projectName =
              po?.project_name ??
              projectName;
          }

          if (
            !projectId
          ) {
            continue;
          }

          const project =
            ensureProject(
              projectId,
              projectName ||
                "Unknown Project"
            );

          project.purchases +=
            Number(
              grn.accepted_amount ??
                0
            );
        }

        /* INVOICES */

        for (
          const invoice of
          invoices
        ) {
          let projectId =
            invoice.project_id ??
            null;

          let projectName =
            invoice.project_name ??
            null;

          if (
            !projectId &&
            invoice.purchase_order_id
          ) {
            const po =
              poMap.get(
                invoice.purchase_order_id
              );

            projectId =
              po?.project_id ??
              null;

            projectName =
              po?.project_name ??
              projectName;
          }

          if (
            !projectId
          ) {
            continue;
          }

          const project =
            ensureProject(
              projectId,
              projectName ||
                "Unknown Project"
            );

          project.invoiced +=
            Number(
              invoice.amount ??
                0
            );

          project.invoiceCount +=
            1;
        }

        /* PAYMENTS */

        for (
          const payment of
          payments
        ) {
          let projectId =
            payment.project_id ??
            null;

          let projectName =
            payment.project_name ??
            null;

          if (
            !projectId &&
            payment.purchase_order_id
          ) {
            const po =
              poMap.get(
                payment.purchase_order_id
              );

            projectId =
              po?.project_id ??
              null;

            projectName =
              po?.project_name ??
              projectName;
          }

          if (
            !projectId &&
            payment.vendor_invoice_id
          ) {
            const invoice =
              invoiceMap.get(
                payment.vendor_invoice_id
              );

            if (
              invoice
            ) {
              projectId =
                invoice.project_id ??
                null;

              projectName =
                invoice.project_name ??
                projectName;

              if (
                !projectId &&
                invoice.purchase_order_id
              ) {
                const po =
                  poMap.get(
                    invoice.purchase_order_id
                  );

                projectId =
                  po?.project_id ??
                  null;

                projectName =
                  po?.project_name ??
                  projectName;
              }
            }
          }

          if (
            !projectId
          ) {
            continue;
          }

          const project =
            ensureProject(
              projectId,
              projectName ||
                "Unknown Project"
            );

          project.paid +=
            Number(
              payment.amount ??
                0
            );
        }

        for (
          const project of
          map.values()
        ) {
          project.outstanding =
            Math.max(
              Number(
                project.purchases ??
                  0
              ) -
                Number(
                  project.paid ??
                    0
                ),
              0
            );
        }

        return Array.from(
          map.values()
        ).sort(
          (
            a,
            b
          ) =>
            a.name.localeCompare(
              b.name
            )
        );
      },
      [
        purchaseOrders,
        goodsReceipts,
        invoices,
        payments,
        poMap,
        invoiceMap,
      ]
    );

  /* =======================================================
     SELECTED PROJECT
  ======================================================= */

  const selectedProject =
    useMemo(
      () =>
        projects.find(
          (
            project
          ) =>
            project.id ===
            selectedProjectId
        ) ??
        null,
      [
        projects,
        selectedProjectId,
      ]
    );

  /* =======================================================
     SELECTED PROJECT POS
  ======================================================= */

  const selectedPOs =
    useMemo(
      () => {
        if (
          !selectedProjectId
        ) {
          return [];
        }

        return purchaseOrders.filter(
          (
            po
          ) =>
            po.project_id ===
            selectedProjectId
        );
      },
      [
        purchaseOrders,
        selectedProjectId,
      ]
    );

  const selectedPOIds =
    useMemo(
      () =>
        new Set(
          selectedPOs.map(
            (
              po
            ) =>
              po.id
          )
        ),
      [
        selectedPOs,
      ]
    );

  /* =======================================================
     SELECTED GOODS RECEIPTS
  ======================================================= */

  const selectedGoodsReceipts =
    useMemo(
      () => {
        if (
          !selectedProjectId
        ) {
          return [];
        }

        return goodsReceipts.filter(
          (
            grn
          ) => {
            if (
              grn.project_id ===
              selectedProjectId
            ) {
              return true;
            }

            return Boolean(
              grn.purchase_order_id &&
                selectedPOIds.has(
                  grn.purchase_order_id
                )
            );
          }
        );
      },
      [
        goodsReceipts,
        selectedProjectId,
        selectedPOIds,
      ]
    );

  /* =======================================================
     SELECTED INVOICES
  ======================================================= */

  const selectedInvoices =
    useMemo(
      () => {
        if (
          !selectedProjectId
        ) {
          return [];
        }

        return invoices.filter(
          (
            invoice
          ) => {
            if (
              invoice.project_id ===
              selectedProjectId
            ) {
              return true;
            }

            return Boolean(
              invoice.purchase_order_id &&
                selectedPOIds.has(
                  invoice.purchase_order_id
                )
            );
          }
        );
      },
      [
        invoices,
        selectedProjectId,
        selectedPOIds,
      ]
    );

  const selectedInvoiceIds =
    useMemo(
      () =>
        new Set(
          selectedInvoices.map(
            (
              invoice
            ) =>
              invoice.id
          )
        ),
      [
        selectedInvoices,
      ]
    );

  /* =======================================================
     SELECTED PAYMENTS
  ======================================================= */

  const selectedPayments =
    useMemo(
      () => {
        if (
          !selectedProjectId
        ) {
          return [];
        }

        return payments.filter(
          (
            payment
          ) => {
            if (
              payment.project_id ===
              selectedProjectId
            ) {
              return true;
            }

            if (
              payment.purchase_order_id &&
              selectedPOIds.has(
                payment.purchase_order_id
              )
            ) {
              return true;
            }

            if (
              payment.vendor_invoice_id &&
              selectedInvoiceIds.has(
                payment.vendor_invoice_id
              )
            ) {
              return true;
            }

            return false;
          }
        );
      },
      [
        payments,
        selectedProjectId,
        selectedPOIds,
        selectedInvoiceIds,
      ]
    );

  /* =======================================================
     PURCHASE ITEMS
  ======================================================= */

  const selectedPurchaseEntries =
    useMemo(
      () => {
        if (
          !selectedProjectId
        ) {
          return [];
        }

        return ledgerEntries.filter(
          (
            entry
          ) => {
            if (
              !isPurchaseEntry(
                entry
              )
            ) {
              return false;
            }

            if (
              entry.project_id ===
              selectedProjectId
            ) {
              return true;
            }

            if (
              entry.purchase_order_id &&
              selectedPOIds.has(
                entry.purchase_order_id
              )
            ) {
              return true;
            }

            return false;
          }
        );
      },
      [
        ledgerEntries,
        selectedProjectId,
        selectedPOIds,
      ]
    );
/* =======================================================
   JOURNAL

   ACCOUNTING SOURCE:
   Debit  = Accepted Goods Delivery (GRN)
   Credit = Actual Vendor Payment

   Purchase amount:
   good_quantity × PO item unit_price
======================================================= */

const journal =
  useMemo<
    JournalRow[]
  >(
    () => {
      const rows:
        Omit<
          JournalRow,
          "balance"
        >[] =
        [];

      /* =============================================
         DEBIT = ACCEPTED DELIVERY
      ============================================= */

      for (
        const grn of
        selectedGoodsReceipts
      ) {
        const po =
          grn.purchase_order_id
            ? poMap.get(
                grn.purchase_order_id
              )
            : null;

        const invoiceForPo =
          grn.purchase_order_id
            ? selectedInvoices.find(
                (
                  invoice
                ) =>
                  invoice.purchase_order_id ===
                  grn.purchase_order_id
              ) ?? null
            : null;

        const validItems =
          (grn.items ?? []).filter(
            (
              item
            ) =>
              Number(
                item.good_quantity ??
                  0
              ) >
                0 &&
              Number(
                item.accepted_amount ??
                  0
              ) >
                0
          );

        for (
          const item of
          validItems
        ) {
          const ref =
            [
              grn.grn_number,
              po?.po_number,
              invoiceForPo?.invoice_number,
            ]
              .filter(
                Boolean
              )
              .join(
                " / "
              ) ||
            "—";

          rows.push({
            id:
              `grn-${grn.id}-${item.id}`,

            date:
              grn.received_date,

            createdAt:
              grn.created_at ||
              grn.received_date,

            type:
              "purchase",

            particulars:
              item.material_name ||
              "Accepted Material",

            ref,

            debit:
              Number(
                item.accepted_amount ??
                  0
              ),

            credit:
              0,
          });
        }

        /*
         * Old/fallback GRN support:
         * If accepted_amount exists but item details do not,
         * still show one debit row.
         */
        if (
          validItems.length ===
            0 &&
          Number(
            grn.accepted_amount ??
              0
          ) >
            0
        ) {
          const materialNames =
            (po?.items ?? [])
              .map(
                (
                  item
                ) =>
                  item.material_name
              )
              .filter(
                Boolean
              );

          const ref =
            [
              grn.grn_number,
              po?.po_number,
              invoiceForPo?.invoice_number,
            ]
              .filter(
                Boolean
              )
              .join(
                " / "
              ) ||
            "—";

          rows.push({
            id:
              `grn-${grn.id}`,

            date:
              grn.received_date,

            createdAt:
              grn.created_at ||
              grn.received_date,

            type:
              "purchase",

            particulars:
              Array.from(
                new Set(
                  materialNames
                )
              ).join(
                ", "
              ) ||
              "Accepted Material",

            ref,

            debit:
              Number(
                grn.accepted_amount ??
                  0
              ),

            credit:
              0,
          });
        }
      }

      /* =============================================
         CREDIT = ACTUAL PAYMENT
      ============================================= */

      for (
        const payment of
        selectedPayments
      ) {
        const invoice =
          payment.vendor_invoice_id
            ? invoiceMap.get(
                payment.vendor_invoice_id
              )
            : null;

        const invoiceNumber =
          payment.invoice_number ||
          invoice?.invoice_number ||
          null;

        const purchaseOrderId =
          payment.purchase_order_id ||
          invoice?.purchase_order_id ||
          null;

        const po =
          purchaseOrderId
            ? poMap.get(
                purchaseOrderId
              )
            : null;

        const ref =
          [
            payment.reference_number,
            po?.po_number,
            invoiceNumber,
          ]
            .filter(
              Boolean
            )
            .join(
              " / "
            ) ||
          "—";

        rows.push({
          id:
            `payment-${payment.id}`,

          date:
            payment.payment_date,

          createdAt:
            payment.created_at ||
            payment.payment_date,

          type:
            "payment",

          particulars:
            payment.notes?.trim() ||
            (
              payment.payment_method
                ? `Vendor Payment (${payment.payment_method})`
                : "Vendor Payment"
            ),

          ref,

          debit:
            0,

          credit:
            Number(
              payment.amount ??
                0
            ),
        });
      }

      /* =============================================
         SORT
      ============================================= */

      rows.sort(
        (
          first,
          second
        ) => {
          const firstDate =
            first.date
              ? new Date(
                  first.date
                ).getTime()
              : 0;

          const secondDate =
            second.date
              ? new Date(
                  second.date
                ).getTime()
              : 0;

          if (
            firstDate !==
            secondDate
          ) {
            return (
              firstDate -
              secondDate
            );
          }

          /*
           * Same day:
           * accepted delivery first,
           * payment second.
           */
          if (
            first.type !==
              "payment" &&
            second.type ===
              "payment"
          ) {
            return -1;
          }

          if (
            first.type ===
              "payment" &&
            second.type !==
              "payment"
          ) {
            return 1;
          }

          const firstCreated =
            first.createdAt
              ? new Date(
                  first.createdAt
                ).getTime()
              : 0;

          const secondCreated =
            second.createdAt
              ? new Date(
                  second.createdAt
                ).getTime()
              : 0;

          return (
            firstCreated -
            secondCreated
          );
        }
      );

      /* =============================================
         RUNNING BALANCE

         Balance =
         Previous Balance + Debit - Credit
      ============================================= */

      let runningBalance =
        0;

      return rows.map(
        (
          row
        ) => {
          runningBalance +=
            Number(
              row.debit
            ) -
            Number(
              row.credit
            );

          return {
            ...row,

            balance:
              runningBalance,
          };
        }
      );
    },
    [
      selectedGoodsReceipts,
      selectedInvoices,
      selectedPayments,
      poMap,
      invoiceMap,
    ]
  );

/* =======================================================
   TOTALS
======================================================= */

const totalDebit =
  journal.reduce(
    (
      total,
      row
    ) =>
      total +
      Number(
        row.debit
      ),
    0
  );

const totalCredit =
  journal.reduce(
    (
      total,
      row
    ) =>
      total +
      Number(
        row.credit
      ),
    0
  );

const closingBalance =
  totalDebit -
  totalCredit;

/* =======================================================
     CLOSE / INVALID
  ======================================================= */

  if (
    !open ||
    !vendor
  ) {
    return null;
  }

  /* =======================================================
     SCREEN 1
     VENDOR -> PROJECTS
  ======================================================= */

  if (
    !selectedProjectId
  ) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

        <div className="max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-xl border bg-background shadow-2xl">

          {/* HEADER */}

          <div className="flex items-start justify-between border-b px-6 py-5">

            <div>

              <p className="text-sm text-muted-foreground">
                Vendor Account
              </p>

              <h2 className="mt-1 text-2xl font-bold">
                {vendor.name}
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Select a project to view its balance sheet
              </p>

            </div>

            <button
              type="button"
              onClick={
                onClose
              }
              className="rounded-md px-3 py-2 text-lg hover:bg-muted"
            >
              ✕
            </button>

          </div>

          {/* PROJECTS */}

          <div className="p-6">

            <div className="overflow-x-auto rounded-xl border">

              <table className="w-full min-w-[900px] text-sm">

                <thead className="border-b bg-muted/40">

                  <tr>

                    <th className="px-5 py-3 text-left">
                      Project
                    </th>


                    <th className="px-5 py-3 text-right">
                      Purchases
                    </th>

                    <th className="px-5 py-3 text-right">
                      Paid
                    </th>

                    <th className="px-5 py-3 text-right">
                      Outstanding
                    </th>

                    <th className="px-5 py-3 text-center">
                      Action
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {projects.length ===
                  0 ? (

                    <tr>

                      <td
                       colSpan={5}
                        className="px-5 py-12 text-center text-muted-foreground"
                      >
                        No project transactions found.
                      </td>

                    </tr>

                  ) : (

                    projects.map(
                      (
                        project
                      ) => (

                        <tr
                          key={
                            project.id
                          }
                          className="border-b last:border-0"
                        >

                          <td className="px-5 py-4 font-semibold">
                            {
                              project.name
                            }
                          </td>

                          

                          <td className="px-5 py-4 text-right">
                            {money(
                              project.purchases
                            )}
                          </td>

                          <td className="px-5 py-4 text-right">
                            {money(
                              project.paid
                            )}
                          </td>

                          <td className="px-5 py-4 text-right">

                            {project.outstanding >
                            0 ? (

                              <span className="font-semibold text-amber-700">
                                {money(
                                  project.outstanding
                                )}
                              </span>

                            ) : (

                              <span className="font-semibold text-green-700">
                                Settled
                              </span>

                            )}

                          </td>

                          <td className="px-5 py-4 text-center">

                            <button
                              type="button"
                              onClick={() =>
                                setSelectedProjectId(
                                  project.id
                                )
                              }
                              className="font-medium text-blue-600 hover:underline"
                            >
                              View Balance Sheet
                            </button>

                          </td>

                        </tr>
                      )
                    )

                  )}

                </tbody>

                {projects.length > 0 && (
                  <tfoot className="border-t-2 bg-muted/30">
                    <tr className="font-semibold">
                      <td className="px-5 py-4 text-left">
                        Total
                      </td>

                    

                      <td className="px-5 py-4 text-right">
                        {money(
                          projects.reduce(
                            (total, project) =>
                              total +
                              Number(
                                project.purchases ||
                                  0
                              ),
                            0
                          )
                        )}
                      </td>

                      <td className="px-5 py-4 text-right text-green-700">
                        {money(
                          projects.reduce(
                            (total, project) =>
                              total +
                              Number(
                                project.paid || 0
                              ),
                            0
                          )
                        )}
                      </td>

                      <td className="px-5 py-4 text-right text-amber-700">
                        {money(
                          projects.reduce(
                            (total, project) =>
                              total +
                              Number(
                                project.outstanding ||
                                  0
                              ),
                            0
                          )
                        )}
                      </td>

                      <td className="px-5 py-4 text-center text-muted-foreground">
                        —
                      </td>
                    </tr>
                  </tfoot>
                )}

              </table>

            </div>

          </div>

          <div className="flex justify-end border-t p-5">

            <button
              type="button"
              onClick={
                onClose
              }
              className="h-10 rounded-md border px-5 hover:bg-muted"
            >
              Close
            </button>

          </div>

        </div>

      </div>
    );
  }

  /* =======================================================
     SCREEN 2
     SIMPLE BALANCE SHEET
  ======================================================= */

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">

      <div className="max-h-[94vh] w-full max-w-6xl overflow-y-auto rounded-xl border bg-background shadow-2xl">

        {/* HEADER */}

        <div className="flex items-start justify-between border-b px-6 py-5">

          <div className="flex items-center gap-4">

            <button
              type="button"
              onClick={() =>
                setSelectedProjectId(
                  null
                )
              }
              className="rounded-md border px-3 py-2 text-sm hover:bg-muted"
            >
              ← Projects
            </button>

            <div>

              <p className="text-sm text-muted-foreground">
                Vendor Balance Sheet
              </p>

              <h2 className="mt-1 text-xl font-bold">
                {vendor.name}
                {" — "}
                {selectedProject?.name}
              </h2>

            </div>

          </div>

          <button
            type="button"
            onClick={
              onClose
            }
            className="rounded-md px-3 py-2 text-lg hover:bg-muted"
          >
            ✕
          </button>

        </div>

        {/* SUMMARY */}

        <div className="grid gap-4 border-b p-6 md:grid-cols-3">

          <SummaryCard
            label="Purchases"
            value={money(
              totalDebit
            )}
          />

          <SummaryCard
            label="Payments"
            value={money(
              totalCredit
            )}
          />

          <SummaryCard
            label="Balance"
            value={money(
              closingBalance
            )}
          />

        </div>

        {/* SIMPLE TABLE */}

        <div className="p-6">

          <div className="overflow-x-auto rounded-xl border">

            <table className="w-full min-w-[900px] text-sm">

              <thead className="border-b bg-muted/40">

                <tr>

                  <th className="px-4 py-3 text-left">
                    Date
                  </th>

                  <th className="px-4 py-3 text-left">
                    Particulars
                  </th>

                  <th className="px-4 py-3 text-left">
                    Ref
                  </th>

                  <th className="px-4 py-3 text-right">
                    Debit (Purchase)
                  </th>

                  <th className="px-4 py-3 text-right">
                    Credit (Payment)
                  </th>

                  <th className="px-4 py-3 text-right">
                    Balance
                  </th>

                </tr>

              </thead>

              <tbody>

                {journal.length ===
                0 ? (

                  <tr>

                    <td
                      colSpan={
                        6
                      }
                      className="px-5 py-14 text-center text-muted-foreground"
                    >
                      No transactions found.
                    </td>

                  </tr>

                ) : (

                  journal.map(
                    (
                      row
                    ) => (

                      <tr
                        key={
                          row.id
                        }
                        className="border-b last:border-0"
                      >

                        {/* DATE */}

                        <td className="whitespace-nowrap px-4 py-4">
                          {dateText(
                            row.date
                          )}
                        </td>

                        {/* PARTICULARS */}

                        <td className="min-w-[260px] px-4 py-4 font-medium">
                          {
                            row.particulars
                          }
                        </td>

                        {/* REF */}

                        <td className="whitespace-nowrap px-4 py-4 text-muted-foreground">
                          {
                            row.ref
                          }
                        </td>

                        {/* DEBIT */}

                        <td className="whitespace-nowrap px-4 py-4 text-right font-medium">

                          {row.debit >
                          0
                            ? money(
                                row.debit
                              )
                            : "—"}

                        </td>

                        {/* CREDIT */}

                        <td className="whitespace-nowrap px-4 py-4 text-right font-medium text-green-700">

                          {row.credit >
                          0
                            ? money(
                                row.credit
                              )
                            : "—"}

                        </td>

                        {/* BALANCE */}

                        <td className="whitespace-nowrap px-4 py-4 text-right font-semibold">

                          {row.balance >
                          0 ? (

                            <span className="text-amber-700">
                              {money(
                                row.balance
                              )}
                            </span>

                          ) : row.balance <
                            0 ? (

                            <span className="text-blue-700">
                              {money(
                                Math.abs(
                                  row.balance
                                )
                              )}
                              {" "}
                              CR
                            </span>

                          ) : (

                            <span className="text-green-700">
                              ₹0
                            </span>

                          )}

                        </td>

                      </tr>
                    )
                  )

                )}

              </tbody>

              {journal.length >
                0 && (

                <tfoot className="border-t-2 bg-muted/30">

                  <tr className="font-semibold">

                    <td
                      colSpan={
                        3
                      }
                      className="px-4 py-4 text-right"
                    >
                      Total
                    </td>

                    <td className="px-4 py-4 text-right">
                      {money(
                        totalDebit
                      )}
                    </td>

                    <td className="px-4 py-4 text-right text-green-700">
                      {money(
                        totalCredit
                      )}
                    </td>

                    <td className="px-4 py-4 text-right">

                      {closingBalance >
                      0
                        ? money(
                            closingBalance
                          )
                        : closingBalance <
                          0
                        ? `${money(
                            Math.abs(
                              closingBalance
                            )
                          )} CR`
                        : "₹0"}

                    </td>

                  </tr>

                </tfoot>

              )}

            </table>

          </div>

        </div>

        {/* FOOTER */}

        <div className="flex items-center justify-between border-t p-5">

          <button
            type="button"
            onClick={() =>
              setSelectedProjectId(
                null
              )
            }
            className="h-10 rounded-md border px-5 hover:bg-muted"
          >
            ← Back to Projects
          </button>

          <button
            type="button"
            onClick={
              onClose
            }
            className="h-10 rounded-md border px-5 hover:bg-muted"
          >
            Close
          </button>

        </div>

      </div>

    </div>
  );
}

/* =========================================================
   SUMMARY
========================================================= */

function SummaryCard({
  label,
  value,
}: {
  label:
    string;

  value:
    string;
}) {
  return (
    <div className="rounded-xl border bg-card p-5">

      <p className="text-sm text-muted-foreground">
        {
          label
        }
      </p>

      <p className="mt-2 text-2xl font-bold">
        {
          value
        }
      </p>

    </div>
  );
}