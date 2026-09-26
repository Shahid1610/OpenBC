"use client";

import {
  useMemo,
  useState,
  useTransition,
} from "react";

import {
  useRouter,
} from "next/navigation";

import BalanceSheetDialog from "./balance-sheet-dialog";

import {
  updateVendor,
  deleteVendor,
} from "./actions";
/* =========================================================
   TYPES
========================================================= */

type PurchaseOrder = {
  id: string;
  po_number: string | null;

  project_id?:
    string | null;

  project_name?:
    string | null;

  total_amount: number;

  status:
    string | null;

  created_at:
    string;
};

/* =========================================================
   INVOICE
========================================================= */

type VendorInvoice = {
  id: string;

  purchase_order_id?:
    string | null;

  project_id?:
    string | null;

  project_name?:
    string | null;

  invoice_number:
    string | null;

  invoice_date:
    string | null;

  amount:
    number;

  paid_amount:
    number;

  outstanding_amount:
    number;

  status:
    string | null;

  due_date:
    string | null;

  notes?:
    string | null;
};

/* =========================================================
   PAYMENT
========================================================= */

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

/* =========================================================
   LEDGER
========================================================= */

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

/* =========================================================
   VENDOR ROW
========================================================= */

type VendorRow = {
  id: string;

  vendor_code?:
    string | null;

  name:
    string;

  category:
    string | null;

  contact_person:
    string | null;

  contact_email:
    string | null;

  contact_phone:
    string | null;

  gstin:
    string | null;

  

  status:
    string | null;

  created_at:
    string;

  /* ===============================================
     PROCUREMENT TOTALS
  =============================================== */

  totalPurchases:
    number;

  totalInvoiced:
    number;

  totalPaid:
    number;

  invoicePaidTotal?:
    number;

  totalOutstanding:
    number;

  vendorCredit?:
    number;

  projectCount?:
    number;

  paymentState:
    | "outstanding"
    | "settled"
    | "vendor-credit"
    | "no-transactions";

  /* ===============================================
     COUNTS
  =============================================== */

  invoiceCount:
    number;

  purchaseOrderCount:
    number;

  paymentCount?:
    number;

  /* ===============================================
     OLD / LEDGER VALUES
  =============================================== */

  legacyEntryCount?:
    number;

  legacyDebitTotal?:
    number;

  legacyCreditTotal?:
    number;

  ledgerDebitTotal?:
    number;

  ledgerCreditTotal?:
    number;

  ledgerPaymentTotal?:
    number;

  ledgerReturnTotal?:
    number;

  rawLedgerBalance?:
    number;

  ledgerBalance?:
    number;

  /* ===============================================
     DETAILS
  =============================================== */

  purchaseOrders:
    PurchaseOrder[];

  invoices:
    VendorInvoice[];

  payments?:
    VendorPayment[];

  ledgerEntries?:
    LedgerEntry[];
};

/* =========================================================
   HELPERS
========================================================= */

function formatCurrency(
  value: number
) {
  return new Intl.NumberFormat(
    "en-IN",
    {
      style:
        "currency",

      currency:
        "INR",

      maximumFractionDigits:
        0,
    }
  ).format(
    Number(value || 0)
  );
}

/* =========================================================
   FORMAT DATE
========================================================= */

function formatDate(
  value: string | null | undefined
) {
  if (!value) {
    return "—";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-CA",
    {
      year:
        "numeric",

      month:
        "2-digit",

      day:
        "2-digit",
    }
  ).format(
    date
  );
}

/* =========================================================
   COMPONENT
========================================================= */

export default function VendorList({
  vendors,
}: {
  vendors: VendorRow[];
}) {
  const router =
    useRouter();
    const [deletingVendorId, setDeletingVendorId] =
  useState<string | null>(null);

  /* =======================================================
     SEARCH
  ======================================================= */

  const [
    search,
    setSearch,
  ] =
    useState("");

  /* =======================================================
     SELECTED VENDOR

     Store only ID.

     After router.refresh(),
     fresh server data is automatically picked up.
  ======================================================= */

  const [
    selectedVendorId,
    setSelectedVendorId,
  ] =
    useState<
      string | null
    >(null);

  const selectedVendor =
    useMemo(
      () =>
        selectedVendorId
          ? vendors.find(
              (vendor) =>
                vendor.id ===
                selectedVendorId
            ) ??
            null
          : null,
      [
        vendors,
        selectedVendorId,
      ]
    );

  /* =======================================================
     EDIT VENDOR
  ======================================================= */

  const [
    editingVendor,
    setEditingVendor,
  ] =
    useState<
      VendorRow | null
    >(null);

  const [
    editError,
    setEditError,
  ] =
    useState("");

  const [
    isPending,
    startTransition,
  ] =
    useTransition();

  const [
    editForm,
    setEditForm,
  ] =
    useState({
      name:
        "",

      category:
        "",

      contactPerson:
        "",

      contactPhone:
        "",

      contactEmail:
        "",

      gstin:
        "",

      
    });

  /* =======================================================
     FILTER
  ======================================================= */

  const filteredVendors =
    useMemo(
      () => {
        const query =
          search
            .trim()
            .toLowerCase();

        return vendors.filter(
          (vendor) => {
            if (!query) {
              return true;
            }

            return (
              vendor.name
                .toLowerCase()
                .includes(
                  query
                ) ||

              vendor.vendor_code
                ?.toLowerCase()
                .includes(
                  query
                ) ||

              vendor.category
                ?.toLowerCase()
                .includes(
                  query
                ) ||

              vendor.contact_person
                ?.toLowerCase()
                .includes(
                  query
                ) ||

              vendor.contact_phone
                ?.toLowerCase()
                .includes(
                  query
                ) ||

              vendor.contact_email
                ?.toLowerCase()
                .includes(
                  query
                ) ||

              vendor.gstin
                ?.toLowerCase()
                .includes(
                  query
                )
            );
          }
        );
      },
      [
        vendors,
        search,
      ]
    );

  /* =======================================================
     OPEN EDIT
  ======================================================= */

  function openEditVendor(
    vendor: VendorRow
  ) {
    setEditingVendor(
      vendor
    );

    setEditForm({
      name:
        vendor.name ||
        "",

      category:
        vendor.category ||
        "",

      contactPerson:
        vendor.contact_person ||
        "",

      contactPhone:
        vendor.contact_phone ||
        "",

      contactEmail:
        vendor.contact_email ||
        "",

      gstin:
        vendor.gstin ||
        "",

     
    });

    setEditError(
      ""
    );
  }

  /* =======================================================
     UPDATE VENDOR
  ======================================================= */

  function handleUpdateVendor(
    event:
      React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !editingVendor
    ) {
      return;
    }

    setEditError(
      ""
    );

    startTransition(
      async () => {
        const result =
          await updateVendor(
            editingVendor.id,
            editForm
          );

        if (
          !result.success
        ) {
          if (
            result.error ===
            "Not authenticated"
          ) {
            router.push(
              "/login"
            );

            return;
          }

          setEditError(
            result.error ||
              "Unable to update vendor"
          );

          return;
        }

        setEditingVendor(
          null
        );

        router.refresh();
      }
    );
  }

async function handleDeleteVendor(vendorId: string) {
  if (deletingVendorId) return;

  const confirmed = window.confirm(
    "Are you sure you want to delete this vendor?"
  );

  if (!confirmed) return;

  try {
    setDeletingVendorId(vendorId);

    const result = await deleteVendor(vendorId);

    if (!result.success) {
      alert(result.error || "Unable to delete vendor");
      return;
    }

    alert("Vendor deleted successfully");
    router.refresh();
  } catch (error) {
    console.error("Delete vendor error:", error);
    alert("Something went wrong while deleting the vendor.");
  } finally {
    setDeletingVendorId(null);
  }
}

    

   
 

  
/* =======================================================
   UI
======================================================= */





     

  /* =======================================================
     UI
  ======================================================= */

  return (
    <>
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">

        {/* =================================================
            SEARCH HEADER
        ================================================= */}

        <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">

          <input
            value={
              search
            }
            onChange={(
              event
            ) =>
              setSearch(
                event.target.value
              )
            }
            placeholder="Search vendors..."
            className="h-10 w-full max-w-[320px] rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
          />

          <p className="text-sm text-muted-foreground">
            {
              filteredVendors.length
            }{" "}
            {
              filteredVendors.length ===
              1
                ? "vendor"
                : "vendors"
            }
          </p>

        </div>

        {/* =================================================
            TABLE
        ================================================= */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1250px] text-sm">

            <thead className="border-b bg-muted/40 text-left">

              <tr>

                <th className="px-5 py-3">
                  Vendor
                </th>

                <th className="px-5 py-3">
                  Since
                </th>

                <th className="px-5 py-3">
                  Contact
                </th>

                <th className="px-5 py-3">
                  Projects
                </th>

                <th className="px-5 py-3">
                  Purchases
                </th>

              
                <th className="px-5 py-3">
                  Paid
                </th>

                <th className="px-5 py-3">
                  Payable / Credit
                </th>

                

                <th className="px-5 py-3">
                  Actions
                </th>

              </tr>

            </thead>

            <tbody>

              {filteredVendors.map(
                (
                  vendor
                ) => (
                  <tr
                    key={
                      vendor.id
                    }
                    className="border-b last:border-0 hover:bg-muted/20"
                  >

                    {/* =============================
                        VENDOR
                    ============================= */}

                    <td className="px-5 py-4">

                      <p className="font-semibold">
                        {
                          vendor.name
                        }
                      </p>

                      {vendor.vendor_code && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {
                            vendor.vendor_code
                          }
                        </p>
                      )}

                      {vendor.category && (
                        <p className="text-xs text-muted-foreground">
                          {
                            vendor.category
                          }
                        </p>
                      )}

                      {vendor.gstin && (
                        <p className="text-xs text-muted-foreground">
                          GSTIN:{" "}
                          {
                            vendor.gstin
                          }
                        </p>
                      )}

                    </td>

                    {/* =============================
                        SINCE
                    ============================= */}

                    <td className="px-5 py-4 text-muted-foreground">

                      {formatDate(
                        vendor.created_at
                      )}

                    </td>

                    {/* =============================
                        CONTACT
                    ============================= */}

                    <td className="px-5 py-4">

                      <p>
                        {
                          vendor.contact_person ||
                          "—"
                        }
                      </p>

                      {vendor.contact_phone && (
                        <p className="text-xs text-muted-foreground">
                          {
                            vendor.contact_phone
                          }
                        </p>
                      )}

                      {vendor.contact_email && (
                        <p className="text-xs text-muted-foreground">
                          {
                            vendor.contact_email
                          }
                        </p>
                      )}

                    </td>

                    {/* =============================
                        PROJECTS
                    ============================= */}

                    <td className="px-5 py-4">

                      <span className="font-semibold">
                        {
                          vendor.projectCount ??
                          0
                        }
                      </span>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {
                          vendor.purchaseOrderCount
                        }{" "}
                        {
                          vendor.purchaseOrderCount ===
                          1
                            ? "PO"
                            : "POs"
                        }
                      </p>

                    </td>

                    {/* =============================
                        PURCHASES
                    ============================= */}

                    <td className="px-5 py-4">

                      <p className="font-semibold">
                        {formatCurrency(
                          vendor.totalPurchases
                        )}
                      </p>

                    </td>

                 

                    {/* =============================
                        PAID
                    ============================= */}

                    <td className="px-5 py-4">

                      <p className="font-semibold text-green-700">
                        {formatCurrency(
                          vendor.totalPaid
                        )}
                      </p>

                      {Number(
                        vendor.paymentCount ??
                        0
                      ) > 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {
                            vendor.paymentCount
                          }{" "}
                          {
                            vendor.paymentCount ===
                            1
                              ? "payment"
                              : "payments"
                          }
                        </p>
                      )}

                    </td>

                    {/* =============================
                        PAYABLE / CREDIT
                    ============================= */}

                    <td className="px-5 py-4">

                      {Number(
                        vendor.vendorCredit ||
                        0
                      ) > 0 ? (

                        <span className="inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
                          Vendor Credit{" "}
                          {formatCurrency(
                            Number(
                              vendor.vendorCredit ||
                              0
                            )
                          )}
                        </span>

                      ) : vendor.totalOutstanding >
                        0 ? (

                        <span className="inline-flex rounded-full bg-yellow-100 px-3 py-1 text-xs font-medium text-yellow-800">
                          Due{" "}
                          {formatCurrency(
                            vendor.totalOutstanding
                          )}
                        </span>

                      ) : vendor.paymentState ===
                        "settled" ? (

                        <span className="inline-flex rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                          Settled
                        </span>

                      ) : (

                        <span className="text-sm text-muted-foreground">
                          No transactions
                        </span>

                      )}

                    </td>

                 

                    

                    {/* =============================
                        ACTIONS
                    ============================= */}

                    <td className="px-5 py-4">

                      <div className="flex flex-wrap gap-x-3 gap-y-2">

                        <button
                          type="button"
                          className="font-medium text-blue-600 hover:underline"
                          onClick={() =>
                            setSelectedVendorId(
                              vendor.id
                            )
                          }
                        >
                          View Account
                        </button>

                        <button
                          type="button"
                          className="font-medium text-slate-700 hover:underline"
                          onClick={() =>
                            openEditVendor(
                              vendor
                            )
                          }
                        >
                          Edit
                        </button>

                        
                        
                <button type="button"
  onClick={() => handleDeleteVendor(vendor.id)}
  disabled={deletingVendorId === vendor.id}
  className="font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
>
  {deletingVendorId === vendor.id
    ? "Deleting..."
    : "Delete"}
</button>

                        
                     
                      </div>

                    </td>

                  </tr>
                )
              )}

              {filteredVendors.length ===
                0 && (
                <tr>

                  <td
                    colSpan={
                      9
                    }
                    className="px-5 py-12 text-center text-muted-foreground"
                  >
                    No vendors found.
                  </td>

                </tr>
              )}

            </tbody>

          </table>

        </div>

      </div>

      {/* ===================================================
          VIEW VENDOR ACCOUNT / PROJECTS / BALANCE SHEET
      =================================================== */}

      {selectedVendor && (
        <BalanceSheetDialog
          vendor={
            selectedVendor
          }
          open={
            true
          }
          onClose={() =>
            setSelectedVendorId(
              null
            )
          }
        />
      )}

      {/* ===================================================
          EDIT VENDOR
      =================================================== */}

      {editingVendor && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">

          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border bg-background shadow-2xl">

            {/* ===============================================
                HEADER
            =============================================== */}

            <div className="flex items-center justify-between border-b px-6 py-5">

              <div>
                <h2 className="text-xl font-semibold">
                  Edit Vendor
                </h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Update vendor profile information
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setEditingVendor(
                    null
                  )
                }
                className="rounded-md px-2 py-1 text-lg text-muted-foreground hover:bg-muted"
              >
                ✕
              </button>

            </div>

            {/* ===============================================
                FORM
            =============================================== */}

            <form
              onSubmit={
                handleUpdateVendor
              }
              className="space-y-5 p-6"
            >

              <div className="grid gap-5 md:grid-cols-2">

                {/* VENDOR NAME */}

                <Field label="Vendor Name *">

                  <input
                    required
                    value={
                      editForm.name
                    }
                    onChange={(
                      event
                    ) =>
                      setEditForm(
                        (
                          previous
                        ) => ({
                          ...previous,

                          name:
                            event
                              .target
                              .value,
                        })
                      )
                    }
                    className="h-10 w-full rounded-md border px-3"
                  />

                </Field>

                {/* CATEGORY */}

                <Field label="Category *">

                  <input
                    required
                    value={
                      editForm.category
                    }
                    onChange={(
                      event
                    ) =>
                      setEditForm(
                        (
                          previous
                        ) => ({
                          ...previous,

                          category:
                            event
                              .target
                              .value,
                        })
                      )
                    }
                    className="h-10 w-full rounded-md border px-3"
                  />

                </Field>

                {/* CONTACT PERSON */}

                <Field label="Contact Person *">

                  <input
                    required
                    value={
                      editForm.contactPerson
                    }
                    onChange={(
                      event
                    ) =>
                      setEditForm(
                        (
                          previous
                        ) => ({
                          ...previous,

                          contactPerson:
                            event
                              .target
                              .value,
                        })
                      )
                    }
                    className="h-10 w-full rounded-md border px-3"
                  />

                </Field>

                {/* PHONE */}

                <Field label="Phone">

                  <input
                    inputMode="numeric"
                    maxLength={10}
                    value={
                      editForm.contactPhone
                    }
                    onChange={(
                      event
                    ) =>
                      setEditForm(
                        (
                          previous
                        ) => ({
                          ...previous,

                          contactPhone:
                            event.target.value
                              .replace(
                                /\D/g,
                                ""
                              )
                              .slice(
                                0,
                                10
                              ),
                        })
                      )
                    }
                    className="h-10 w-full rounded-md border px-3"
                  />

                </Field>

                {/* EMAIL */}

                <Field label="Email">

                  <input
                    type="email"
                    value={
                      editForm.contactEmail
                    }
                    onChange={(
                      event
                    ) =>
                      setEditForm(
                        (
                          previous
                        ) => ({
                          ...previous,

                          contactEmail:
                            event
                              .target
                              .value,
                        })
                      )
                    }
                    className="h-10 w-full rounded-md border px-3"
                  />

                </Field>

                {/* GSTIN */}

                <Field label="GSTIN">

                  <input
                    maxLength={15}
                    value={
                      editForm.gstin
                    }
                    onChange={(
                      event
                    ) =>
                      setEditForm(
                        (
                          previous
                        ) => ({
                          ...previous,

                          gstin:
                            event.target.value
                              .toUpperCase()
                              .replace(
                                /\s/g,
                                ""
                              )
                              .slice(
                                0,
                                15
                              ),
                        })
                      )
                    }
                    className="h-10 w-full rounded-md border px-3"
                  />

                </Field>



                    
                  

              </div>

              {/* =============================================
                  ERROR
              ============================================= */}

              {editError && (
                <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">
                  {
                    editError
                  }
                </div>
              )}

              {/* =============================================
                  BUTTONS
              ============================================= */}

              <div className="flex justify-end gap-3 border-t pt-5">

                <button
                  type="button"
                  onClick={() =>
                    setEditingVendor(
                      null
                    )
                  }
                  disabled={
                    isPending
                  }
                  className="h-10 rounded-md border px-4 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    isPending
                  }
                  className="h-10 rounded-md bg-blue-600 px-4 text-white disabled:opacity-50"
                >
                  
                  {isPending
                    ? "Saving..."
                    : "Save Changes"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

    </>
  );
}

/* =========================================================
   FIELD
========================================================= */

function Field({
  label,
  children,
}: {
  label: string;

  children:
    React.ReactNode;


    
}) 


{
  
  return (
    <div>

      <label className="mb-2 block text-sm font-medium">
        {label}
      </label>

      {children}

    </div>
  );
}