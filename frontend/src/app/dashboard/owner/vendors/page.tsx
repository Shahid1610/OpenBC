import { redirect } from "next/navigation";


import { createClient } from "@/lib/supabase/server";
import BackToDashboard from "@/components/shared/back-to-dashboard";

import AddVendorDialog from "./add-vendor-dialog";
import VendorList from "./vendor-list";

/* =========================================================
   HELPERS
========================================================= */

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function isPurchaseEntry(entry: any) {
  if (entry.entry_type !== "debit") {
    return false;
  }

  return (
    !entry.entry_subtype ||
    entry.entry_subtype === "purchase"
  );
}

function isPaymentEntry(entry: any) {
  if (entry.entry_type !== "credit") {
    return false;
  }

  if (entry.entry_subtype === "payment") {
    return true;
  }

  if (entry.entry_subtype) {
    return false;
  }

  return String(entry.reference_number ?? "")
    .toUpperCase()
    .startsWith("PAY-");
}

function isReturnEntry(entry: any) {
  return (
    entry.entry_subtype === "purchase_return" ||
    String(entry.reference_number ?? "")
      .toUpperCase()
      .startsWith("RET-")
  );
}

/* =========================================================
   PAGE
========================================================= */

export default async function VendorsPage() {
  const supabase = await createClient();
  const db = supabase as any;

  /* =======================================================
     AUTH
  ======================================================= */

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  /* =======================================================
     OWNER ORGANIZATION
  ======================================================= */

  const {
    data: membership,
    error: membershipError,
  } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .single();

  if (membershipError || !membership) {
    redirect("/dashboard");
  }

  const organizationId =
    membership.organization_id;

  /* =======================================================
     VENDORS
  ======================================================= */

  const {
    data: vendorsData,
    error: vendorsError,
  } = await db
    .from("vendors")
    .select(`
      id,
      vendor_code,
      name,
      category,
      contact_person,
      contact_email,
      contact_phone,
      gstin,
      address,
      payment_terms,
      rating,
      status,
      created_at
    `)
    .eq("organization_id", organizationId)
    .order("created_at", {
      ascending: true,
    });

  if (vendorsError) {
    console.error(
      "Unable to load vendors:",
      vendorsError
    );
  }

  const vendors = vendorsData ?? [];

  const vendorIds = vendors.map(
    (vendor: any) => vendor.id
  );

  /* =======================================================
     PROJECTS
  ======================================================= */

  const {
    data: projectsData,
    error: projectsError,
  } = await db
    .from("projects")
    .select(`
      id,
      name
    `)
    .eq("organization_id", organizationId);

  if (projectsError) {
    console.error(
      "Unable to load projects:",
      projectsError
    );
  }

  const projects = projectsData ?? [];

  const projectNameMap =
    new Map<string, string>();

  for (const project of projects) {
    projectNameMap.set(
      project.id,
      project.name || "Unnamed Project"
    );
  }

  /* =======================================================
     TRANSACTION ARRAYS
  ======================================================= */

  let purchaseOrders: any[] = [];
  let invoices: any[] = [];
  let payments: any[] = [];
  let ledgerEntries: any[] = [];
  let goodsReceipts: any[] = [];

  /* =======================================================
     LOAD PROCUREMENT / VENDOR TRANSACTIONS
  ======================================================= */

  if (vendorIds.length > 0) {
    const [
      {
        data: purchaseOrderData,
        error: purchaseOrderError,
      },
      {
        data: invoiceData,
        error: invoiceError,
      },
      {
        data: paymentData,
        error: paymentError,
      },
      {
        data: ledgerData,
        error: ledgerError,
      },
    ] = await Promise.all([
      db
        .from("purchase_orders")
        .select(`
          id,
          vendor_id,
          project_id,
          po_number,
          status,
          total_amount,
          created_at,
          items:purchase_order_items(
            id,
            purchase_order_id,
            material_id,
            quantity,
            unit,
            unit_price,
            line_total,
            material:materials(
              id,
              item_code,
              name,
              unit_of_measure
            )
          )
        `)
        .in("vendor_id", vendorIds),

      db
        .from("vendor_invoices")
        .select(`
          id,
          purchase_order_id,
          vendor_id,
          invoice_number,
          invoice_date,
          amount,
          paid_amount,
          outstanding_amount,
          status,
          due_date,
          notes
        `)
        .in("vendor_id", vendorIds),

      db
        .from("vendor_payments")
        .select(`
          id,
          vendor_id,
          vendor_invoice_id,
          purchase_order_id,
          payment_date,
          amount,
          payment_method,
          reference_number,
          notes,
          created_by,
          created_at
        `)
        .in("vendor_id", vendorIds)
        .order("payment_date", {
          ascending: true,
        }),

      db
        .from("vendor_ledger_entries")
        .select(`
          id,
          vendor_id,
          entry_type,
          entry_subtype,
          entry_date,
          particulars,
          amount,
          quantity,
          unit_rate,
          return_reason,
          mode,
          reference_number,
          vendor_payment_id,
          purchase_order_id,
          project_id,
          boq_item_id,
          applies_to_entry_id,
          created_by,
          created_at
        `)
        .in("vendor_id", vendorIds)
        .order("entry_date", {
          ascending: true,
        }),
    ]);

    if (purchaseOrderError) {
      console.error(
        "Unable to load purchase orders:",
        purchaseOrderError
      );
    }

    if (invoiceError) {
      console.error(
        "Unable to load invoices:",
        invoiceError
      );
    }

    if (paymentError) {
      console.error(
        "Unable to load payments:",
        paymentError
      );
    }

    if (ledgerError) {
      console.error(
        "Unable to load vendor ledger:",
        ledgerError
      );
    }

    purchaseOrders =
      purchaseOrderData ?? [];

    invoices =
      invoiceData ?? [];

    payments =
      paymentData ?? [];

    ledgerEntries =
      ledgerData ?? [];

    /*
     * DELIVERY / GRN DATA
     *
     * Accounting rule:
     * Purchase debit = accepted good quantity × PO unit price.
     *
     * Damaged / short quantity is not payable because GRN stores
     * only good_quantity as accepted quantity.
     */
    const purchaseOrderIds =
      purchaseOrders
        .map((po: any) => po.id)
        .filter(Boolean);

    if (purchaseOrderIds.length > 0) {
      const {
        data: goodsReceiptData,
        error: goodsReceiptError,
      } = await db
        .from("goods_receipt_notes")
        .select(`
          id,
          purchase_order_id,
          grn_number,
          received_date,
          status,
          notes,
          created_at,
          items:grn_items(
            id,
            purchase_order_item_id,
            good_quantity,
            remarks,
            po_item:purchase_order_items(
              id,
              purchase_order_id,
              material_id,
              quantity,
              unit,
              unit_price,
              line_total,
              material:materials(
                id,
                item_code,
                name,
                unit_of_measure
              )
            )
          )
        `)
        .in("purchase_order_id", purchaseOrderIds)
        .order("received_date", {
          ascending: true,
        });

      if (goodsReceiptError) {
        console.error(
          "Unable to load goods receipts:",
          goodsReceiptError
        );
      }

      goodsReceipts =
        goodsReceiptData ?? [];
    }
  }

  /* =======================================================
     PURCHASE ORDER -> PROJECT MAP
  ======================================================= */

  const poProjectMap =
    new Map<string, string>();

  const purchaseOrderMap =
    new Map<string, any>();

  for (const po of purchaseOrders) {
    purchaseOrderMap.set(
      po.id,
      po
    );

    if (po.project_id) {
      poProjectMap.set(
        po.id,
        po.project_id
      );
    }
  }

  /* =======================================================
     INVOICE -> PURCHASE ORDER MAP
  ======================================================= */

  const invoiceMap =
    new Map<string, any>();

  for (const invoice of invoices) {
    invoiceMap.set(
      invoice.id,
      invoice
    );
  }

  /* =======================================================
     INVOICE -> PROJECT MAP

     Invoice itself does not currently contain project_id.
     Project is inherited from its Purchase Order.
  ======================================================= */

  const invoiceProjectMap =
    new Map<string, string>();

  for (const invoice of invoices) {
    if (!invoice.purchase_order_id) {
      continue;
    }

    const projectId =
      poProjectMap.get(
        invoice.purchase_order_id
      );

    if (projectId) {
      invoiceProjectMap.set(
        invoice.id,
        projectId
      );
    }
  }

  /* =======================================================
     LEDGER FIRST PASS

     Ledger is retained for transaction/balance-sheet
     display, but it is NOT the source of truth for the
     owner Vendors & Payables summary totals.
  ======================================================= */

  const firstPassEntries =
    ledgerEntries.map((entry: any) => {
      let resolvedProjectId:
        string | null =
        entry.project_id ?? null;

      if (
        !resolvedProjectId &&
        entry.purchase_order_id
      ) {
        resolvedProjectId =
          poProjectMap.get(
            entry.purchase_order_id
          ) ?? null;
      }

      return {
        ...entry,

        resolved_project_id:
          resolvedProjectId,
      };
    });

  /* =======================================================
     ENTRY MAP
  ======================================================= */

  const entryMap =
    new Map<string, any>();

  for (const entry of firstPassEntries) {
    entryMap.set(
      entry.id,
      entry
    );
  }

  /* =======================================================
     LEDGER SECOND PASS

     Payment can inherit project from the purchase entry
     it applies to.
  ======================================================= */

  const resolvedLedgerEntries =
    firstPassEntries.map((entry: any) => {
      let resolvedProjectId =
        entry.resolved_project_id ??
        null;

      if (
        !resolvedProjectId &&
        entry.applies_to_entry_id
      ) {
        const originalEntry =
          entryMap.get(
            entry.applies_to_entry_id
          );

        if (originalEntry) {
          resolvedProjectId =
            originalEntry.resolved_project_id ??
            originalEntry.project_id ??
            null;

          if (
            !resolvedProjectId &&
            originalEntry.purchase_order_id
          ) {
            resolvedProjectId =
              poProjectMap.get(
                originalEntry.purchase_order_id
              ) ?? null;
          }
        }
      }

      return {
        ...entry,

        resolved_project_id:
          resolvedProjectId,

        project_name:
          resolvedProjectId
            ? projectNameMap.get(
                resolvedProjectId
              ) ??
              "Unknown Project"
            : null,
      };
    });

  /* =======================================================
     BUILD VENDOR ROWS
  ======================================================= */

  const vendorRows =
    vendors.map((vendor: any) => {
      /* ===============================================
         VENDOR PURCHASE ORDERS
      =============================================== */

      const vendorPurchaseOrders =
        purchaseOrders.filter(
          (po) =>
            po.vendor_id ===
            vendor.id
        );

      /* ===============================================
         VENDOR INVOICES
      =============================================== */

      const vendorInvoices =
        invoices.filter(
          (invoice) =>
            invoice.vendor_id ===
            vendor.id
        );

      /* ===============================================
         VENDOR PAYMENTS
      =============================================== */

      const vendorPayments =
        payments.filter(
          (payment) =>
            payment.vendor_id ===
            vendor.id
        );

      const vendorGoodsReceipts =
        goodsReceipts.filter(
          (grn: any) => {
            const po =
              purchaseOrderMap.get(
                grn.purchase_order_id
              );

            return (
              po?.vendor_id ===
              vendor.id
            );
          }
        );

      /* ===============================================
         VENDOR LEDGER

         Used only for history / balance sheet view.
      =============================================== */

      const vendorLedger =
        resolvedLedgerEntries.filter(
          (entry) =>
            entry.vendor_id ===
            vendor.id
        );

      const accountingEntries =
        vendorLedger.filter(
          (entry) =>
            !isReturnEntry(entry) &&
            (
              isPurchaseEntry(entry) ||
              isPaymentEntry(entry)
            )
        );

      /* ===============================================
         1. TOTAL PURCHASES / ACCEPTED DELIVERY

         Source of truth:
         GRN accepted quantity × PO item unit price.

         PO order value alone is NOT treated as payable.
         Damaged / short / rejected quantity is excluded.
      =============================================== */

      const totalPurchases =
        vendorGoodsReceipts.reduce(
          (
            grnTotal: number,
            grn: any
          ) => {
            const grnValue =
              (grn.items ?? []).reduce(
                (
                  itemTotal: number,
                  grnItem: any
                ) => {
                  const poItemRaw =
                    grnItem.po_item;

                  const poItem =
                    Array.isArray(
                      poItemRaw
                    )
                      ? poItemRaw[0] ?? null
                      : poItemRaw ?? null;

                  const goodQuantity =
                    Number(
                      grnItem.good_quantity ??
                        0
                    );

                  const unitPrice =
                    Number(
                      poItem?.unit_price ??
                        0
                    );

                  return (
                    itemTotal +
                    goodQuantity *
                      unitPrice
                  );
                },
                0
              );

            return (
              grnTotal +
              grnValue
            );
          },
          0
        );

      /* ===============================================
         2. TOTAL INVOICED

         Actual vendor bills.
      =============================================== */

      const totalInvoiced =
        vendorInvoices.reduce(
          (
            total: number,
            invoice: any
          ) =>
            total +
            Number(
              invoice.amount ?? 0
            ),
          0
        );

      /* ===============================================
         3. TOTAL PAID

         Prefer actual vendor payment records.

         This prevents manual ledger credit entries from
         affecting procurement vendor totals.
      =============================================== */

      const totalPaid =
        vendorPayments.reduce(
          (
            total: number,
            payment: any
          ) =>
            total +
            Number(
              payment.amount ?? 0
            ),
          0
        );

      /* ===============================================
         4. INVOICE-RECORDED PAID TOTAL

         Kept for checking/debugging and UI if required.
      =============================================== */

      const invoicePaidTotal =
        vendorInvoices.reduce(
          (
            total: number,
            invoice: any
          ) =>
            total +
            Number(
              invoice.paid_amount ?? 0
            ),
          0
        );

      /* ===============================================
         5. OUTSTANDING PAYABLE

         Delivery based:
         accepted delivery - actual payments
      =============================================== */

      const totalOutstanding =
        Math.max(
          totalPurchases -
            totalPaid,
          0
        );

      /* ===============================================
         6. VENDOR CREDIT

         Any payment beyond accepted delivered value
         is treated as vendor advance / credit.
      =============================================== */

      const vendorCredit =
        Math.max(
          totalPaid -
            totalPurchases,
          0
        );

      /* ===============================================
         7. PROJECT COUNT

         Project relationship comes from Purchase Orders.
      =============================================== */

      const projectIds =
        new Set<string>();

      for (
        const po of
        vendorPurchaseOrders
      ) {
        if (po.project_id) {
          projectIds.add(
            po.project_id
          );
        }
      }

      const projectCount =
        projectIds.size;

      /* ===============================================
         8. HAS PROCUREMENT TRANSACTIONS
      =============================================== */

      const hasTransactions =
        vendorPurchaseOrders.length > 0 ||
        vendorGoodsReceipts.length > 0 ||
        vendorInvoices.length > 0 ||
        vendorPayments.length > 0;

      /* ===============================================
         9. PAYMENT STATE
      =============================================== */

      const paymentState:
        | "outstanding"
        | "settled"
        | "vendor-credit"
        | "no-transactions" =
        vendorCredit > 0
          ? "vendor-credit"
          : totalOutstanding > 0
          ? "outstanding"
          : hasTransactions
          ? "settled"
          : "no-transactions";

      /* ===============================================
         10. LEGACY LEDGER INFO

         Keep it for existing VendorList / detail modal.
         It does NOT control procurement totals.
      =============================================== */

      const legacyEntries =
        accountingEntries.filter(
          (entry) =>
            !entry.resolved_project_id
        );

      const legacyDebitTotal =
        legacyEntries
          .filter(isPurchaseEntry)
          .reduce(
            (
              total: number,
              entry: any
            ) =>
              total +
              Number(
                entry.amount ?? 0
              ),
            0
          );

      const legacyCreditTotal =
        legacyEntries
          .filter(isPaymentEntry)
          .reduce(
            (
              total: number,
              entry: any
            ) =>
              total +
              Number(
                entry.amount ?? 0
              ),
            0
          );

      /* ===============================================
         11. PURCHASE ORDER DETAILS
      =============================================== */

      const mappedPurchaseOrders =
        vendorPurchaseOrders.map(
          (po: any) => ({
            id:
              po.id,

            po_number:
              po.po_number,

            project_id:
              po.project_id,

            project_name:
              po.project_id
                ? projectNameMap.get(
                    po.project_id
                  ) ??
                  "Unknown Project"
                : null,

            total_amount:
              Number(
                po.total_amount ??
                0
              ),

            status:
              po.status,

            created_at:
              po.created_at,

            items:
              (po.items ?? []).map(
                (item: any) => {
                  const material =
                    Array.isArray(
                      item.material
                    )
                      ? item.material[0] ??
                        null
                      : item.material ??
                        null;

                  return {
                    id:
                      item.id,

                    material_id:
                      item.material_id,

                    material_name:
                      material?.name ??
                      "Unknown Material",

                    item_code:
                      material?.item_code ??
                      null,

                    quantity:
                      Number(
                        item.quantity ??
                          0
                      ),

                    unit:
                      item.unit ??
                      material?.unit_of_measure ??
                      null,

                    unit_price:
                      Number(
                        item.unit_price ??
                          0
                      ),

                    line_total:
                      Number(
                        item.line_total ??
                          0
                      ),
                  };
                }
              ),
          })
        );

      /* ===============================================
         12. GOODS RECEIPT DETAILS

         accepted_amount =
         good_quantity × unit_price
      =============================================== */

      const mappedGoodsReceipts =
        vendorGoodsReceipts.map(
          (grn: any) => {
            const po =
              purchaseOrderMap.get(
                grn.purchase_order_id
              );

            const items =
              (grn.items ?? []).map(
                (grnItem: any) => {
                  const poItemRaw =
                    grnItem.po_item;

                  const poItem =
                    Array.isArray(
                      poItemRaw
                    )
                      ? poItemRaw[0] ?? null
                      : poItemRaw ?? null;

                  const materialRaw =
                    poItem?.material;

                  const material =
                    Array.isArray(
                      materialRaw
                    )
                      ? materialRaw[0] ?? null
                      : materialRaw ?? null;

                  const goodQuantity =
                    Number(
                      grnItem.good_quantity ??
                        0
                    );

                  const unitPrice =
                    Number(
                      poItem?.unit_price ??
                        0
                    );

                  return {
                    id:
                      grnItem.id,

                    purchase_order_item_id:
                      grnItem.purchase_order_item_id,

                    material_id:
                      poItem?.material_id ??
                      null,

                    material_name:
                      material?.name ??
                      "Unknown Material",

                    item_code:
                      material?.item_code ??
                      null,

                    good_quantity:
                      goodQuantity,

                    unit:
                      poItem?.unit ??
                      material?.unit_of_measure ??
                      null,

                    unit_price:
                      unitPrice,

                    accepted_amount:
                      goodQuantity *
                      unitPrice,

                    remarks:
                      grnItem.remarks ??
                      null,
                  };
                }
              );

            const acceptedAmount =
              items.reduce(
                (
                  total: number,
                  item: any
                ) =>
                  total +
                  Number(
                    item.accepted_amount ??
                      0
                  ),
                0
              );

            return {
              id:
                grn.id,

              purchase_order_id:
                grn.purchase_order_id,

              po_number:
                po?.po_number ??
                null,

              project_id:
                po?.project_id ??
                null,

              project_name:
                po?.project_id
                  ? projectNameMap.get(
                      po.project_id
                    ) ??
                    "Unknown Project"
                  : null,

              grn_number:
                grn.grn_number,

              received_date:
                grn.received_date,

              status:
                grn.status,

              notes:
                grn.notes,

              created_at:
                grn.created_at,

              accepted_amount:
                acceptedAmount,

              items,
            };
          }
        );

      /* ===============================================
         13. INVOICE DETAILS

         Resolve project from Purchase Order.
      =============================================== */

      const mappedInvoices =
        vendorInvoices.map(
          (invoice: any) => {
            const projectId =
              invoiceProjectMap.get(
                invoice.id
              ) ?? null;

            return {
              id:
                invoice.id,

              purchase_order_id:
                invoice.purchase_order_id,

              project_id:
                projectId,

              project_name:
                projectId
                  ? projectNameMap.get(
                      projectId
                    ) ??
                    "Unknown Project"
                  : null,

              invoice_number:
                invoice.invoice_number,

              invoice_date:
                invoice.invoice_date,

              amount:
                Number(
                  invoice.amount ??
                  0
                ),

              paid_amount:
                Number(
                  invoice.paid_amount ??
                  0
                ),

              outstanding_amount:
                invoice.outstanding_amount != null
                  ? Number(
                      invoice.outstanding_amount
                    )
                  : Math.max(
                      Number(
                        invoice.amount ?? 0
                      ) -
                        Number(
                          invoice.paid_amount ??
                          0
                        ),
                      0
                    ),

              status:
                invoice.status,

              due_date:
                invoice.due_date,

              notes:
                invoice.notes,
            };
          }
        );

      /* ===============================================
         14. PAYMENT DETAILS

         Resolve:
         Payment -> Invoice -> PO -> Project

         or:
         Payment -> PO -> Project
      =============================================== */

      const mappedPayments =
        vendorPayments.map(
          (payment: any) => {
            let projectId:
              string | null = null;

            let invoiceNumber:
              string | null = null;

            if (
              payment.vendor_invoice_id
            ) {
              const invoice =
                invoiceMap.get(
                  payment.vendor_invoice_id
                );

              if (invoice) {
                invoiceNumber =
                  invoice.invoice_number ??
                  null;

                projectId =
                  invoiceProjectMap.get(
                    invoice.id
                  ) ?? null;
              }
            }

            if (
              !projectId &&
              payment.purchase_order_id
            ) {
              projectId =
                poProjectMap.get(
                  payment.purchase_order_id
                ) ?? null;
            }

            const purchaseOrder =
              payment.purchase_order_id
                ? purchaseOrders.find(
                    (po: any) =>
                      po.id ===
                      payment.purchase_order_id
                  )
                : null;

            return {
              id:
                payment.id,

              vendor_invoice_id:
                payment.vendor_invoice_id,

              invoice_number:
                invoiceNumber,

              purchase_order_id:
                payment.purchase_order_id,

              po_number:
                purchaseOrder?.po_number ??
                null,

              project_id:
                projectId,

              project_name:
                projectId
                  ? projectNameMap.get(
                      projectId
                    ) ??
                    "Unknown Project"
                  : null,

              payment_date:
                payment.payment_date,

              amount:
                Number(
                  payment.amount ??
                  0
                ),

              payment_method:
                payment.payment_method,

              reference_number:
                payment.reference_number,

              notes:
                payment.notes,

              created_at:
                payment.created_at,
            };
          }
        );

      /* ===============================================
         RETURN VENDOR
      =============================================== */

      return {
        id:
          vendor.id,

        vendor_code:
          vendor.vendor_code,

        name:
          vendor.name,

        category:
          vendor.category,

        contact_person:
          vendor.contact_person,

        contact_email:
          vendor.contact_email,

        contact_phone:
          vendor.contact_phone,

        gstin:
          vendor.gstin,

        address:
          vendor.address,

        payment_terms:
          vendor.payment_terms,

        rating:
          vendor.rating,

        status:
          vendor.status,

        created_at:
          vendor.created_at,

        /* ===========================================
           PROCUREMENT-BASED TOTALS
        =========================================== */

        totalPurchases,

        totalInvoiced,

        totalPaid,

        invoicePaidTotal,

        totalOutstanding,

        vendorCredit,

        projectCount,

        paymentState,

        /* ===========================================
           OLD EXPECTED FIELDS

           Keep these so existing VendorList does
           not break.
        =========================================== */

        ledgerDebitTotal:
          totalPurchases,

        ledgerCreditTotal:
          totalPaid,

        ledgerPaymentTotal:
          totalPaid,

        ledgerReturnTotal:
          0,

        rawLedgerBalance:
          totalPurchases -
          totalPaid,

        ledgerBalance:
          totalOutstanding,

        /* ===========================================
           LEGACY INFO
        =========================================== */

        legacyEntryCount:
          legacyEntries.length,

        legacyDebitTotal,

        legacyCreditTotal,

        /* ===========================================
           COUNTS
        =========================================== */

        invoiceCount:
          vendorInvoices.length,

        purchaseOrderCount:
          vendorPurchaseOrders.length,

        paymentCount:
          vendorPayments.length,

        /* ===========================================
           DETAILS
        =========================================== */

        purchaseOrders:
          mappedPurchaseOrders,

        goodsReceipts:
          mappedGoodsReceipts,

        invoices:
          mappedInvoices,

        payments:
          mappedPayments,

        /* ===========================================
           LEDGER HISTORY

           Keep for Balance Sheet / old UI.
        =========================================== */

        ledgerEntries:
          accountingEntries.map(
            (entry: any) => ({
              id:
                entry.id,

              entry_type:
                entry.entry_type,

              entry_subtype:
                entry.entry_subtype ??
                null,

              entry_date:
                entry.entry_date,

              particulars:
                entry.particulars,

              amount:
                Number(
                  entry.amount ?? 0
                ),

              quantity:
                entry.quantity != null
                  ? Number(
                      entry.quantity
                    )
                  : null,

              unit_rate:
                entry.unit_rate != null
                  ? Number(
                      entry.unit_rate
                    )
                  : null,

              mode:
                entry.mode,

              reference_number:
                entry.reference_number,

              vendor_payment_id:
                entry.vendor_payment_id,

              purchase_order_id:
                entry.purchase_order_id,

              project_id:
                entry.resolved_project_id ??
                null,

              project_name:
                entry.project_name ??
                null,

              boq_item_id:
                entry.boq_item_id ??
                null,

              applies_to_entry_id:
                entry.applies_to_entry_id,

              created_at:
                entry.created_at,
            })
          ),
      };
    });

  /* =======================================================
     PAGE TOTALS
  ======================================================= */

  const totalVendors =
    vendorRows.length;

  const unpaidVendorCount =
    vendorRows.filter(
      (vendor: any) =>
        vendor.totalOutstanding >
        0
    ).length;

  const totalPayables =
    vendorRows.reduce(
      (
        total: number,
        vendor: any
      ) =>
        total +
        Number(
          vendor.totalOutstanding ??
          0
        ),
      0
    );

  const totalVendorCredits =
    vendorRows.reduce(
      (
        total: number,
        vendor: any
      ) =>
        total +
        Number(
          vendor.vendorCredit ??
          0
        ),
      0
    );

  const settledVendorCount =
    vendorRows.filter(
      (vendor: any) =>
        vendor.paymentState ===
        "settled"
    ).length;

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className="p-6">
      <BackToDashboard />

      <div className="mt-4">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Vendors & Payables
            </h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Vendor-wise project accounts and payables
            </p>
          </div>

          <AddVendorDialog />
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard
            label="Vendors"
            value={String(
              totalVendors
            )}
          />

          <SummaryCard
            label="Unpaid Balances"
            value={String(
              unpaidVendorCount
            )}
          />

          <SummaryCard
            label="Total Payables"
            value={formatCurrency(
              totalPayables
            )}
          />

          <SummaryCard
            label="Vendor Credits"
            value={formatCurrency(
              totalVendorCredits
            )}
          />

          <SummaryCard
            label="Settled"
            value={String(
              settledVendorCount
            )}
          />
        </div>

        <VendorList
          vendors={vendorRows}
        />
      </div>
    </div>
  );
}

/* =========================================================
   SUMMARY CARD
========================================================= */

function SummaryCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-sm">
      <p className="text-2xl font-bold">
        {value}
      </p>
      

      <p className="text-sm text-muted-foreground">
        {label}
      </p>
      
    </div>
  );
}