"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/* =========================================================
   TYPES
========================================================= */

type CreateVendorInput = {
  name: string;
  category: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  gstin: string;
  
};

type VendorUpdateInput = {
  name: string;
  category: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  gstin: string;
  
};

type PayInvoiceInput = {
  vendorId: string;
  invoiceId: string;
  purchaseOrderId?: string | null;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber: string;
  notes?: string;
};

type ActionResult = {
  success: boolean;
  error?: string;
  vendorId?: string;
  paymentId?: string;
  newPaidAmount?: number;
  newOutstandingAmount?: number;
  invoiceStatus?: string;
};

/* =========================================================
   HELPERS
========================================================= */

function cleanText(
  value: string | null | undefined
) {
  const result = String(
    value ?? ""
  ).trim();

  return result || null;
}

function generateVendorCode() {
  const now = Date.now()
    .toString()
    .slice(-8);

  const random = Math.floor(
    100 + Math.random() * 900
  );

  return `VEN-${now}-${random}`;
}

/* =========================================================
   OWNER CONTEXT
========================================================= */

async function getOwnerContext() {
  const supabase =
    await createClient();

  const {
    data: { user },
    error: authError,
  } =
    await supabase.auth.getUser();

  if (
    authError ||
    !user
  ) {
    return {
      success: false as const,
      error: "Not authenticated",
      supabase,
    };
  }

  const {
    data: membership,
    error: membershipError,
  } =
    await supabase
      .from("organization_members")
      .select(`
        organization_id,
        role,
        status
      `)
      .eq(
        "user_id",
        user.id
      )
      .eq(
        "role",
        "owner"
      )
      .eq(
        "status",
        "active"
      )
      .single();

  if (
    membershipError ||
    !membership
  ) {
    return {
      success: false as const,
      error: "Owner access required",
      supabase,
    };
  }

  return {
    success: true as const,
    supabase,
    user,
    organizationId:
      membership.organization_id,
  };
}

/* =========================================================
   CREATE VENDOR
========================================================= */

export async function createVendor(
  input: CreateVendorInput
): Promise<ActionResult> {
  try {
    const context =
      await getOwnerContext();

    if (
      !context.success
    ) {
      return {
        success: false,
        error: context.error,
      };
    }

    const {
      supabase,
      organizationId,
    } = context;

    const name =
      cleanText(
        input.name
      );

    const category =
      cleanText(
        input.category
      );

    const contactPerson =
      cleanText(
        input.contactPerson
      );

    if (!name) {
      return {
        success: false,
        error:
          "Vendor name is required",
      };
    }

    if (!category) {
      return {
        success: false,
        error:
          "Category is required",
      };
    }

    if (!contactPerson) {
      return {
        success: false,
        error:
          "Contact person is required",
      };
    }

    /* ===============================================
       OPTIONAL DUPLICATE CHECK
    =============================================== */

    const {
      data: duplicateVendor,
      error: duplicateError,
    } =
      await supabase
        .from("vendors")
        .select("id")
        .eq(
          "organization_id",
          organizationId
        )
        .ilike(
          "name",
          name
        )
        .maybeSingle();

    if (duplicateError) {
      console.error(
        "Vendor duplicate check failed:",
        duplicateError
      );
    }

    if (duplicateVendor) {
      return {
        success: false,
        error:
          "A vendor with this name already exists",
      };
    }

    const vendorCode =
      generateVendorCode();

    const {
      data: vendor,
      error: insertError,
    } =
      await supabase
        .from("vendors")
        .insert({
          organization_id:
            organizationId,

          vendor_code:
            vendorCode,

          name,

          category,

          contact_person:
            contactPerson,

          contact_phone:
            cleanText(
              input.contactPhone
            ),

          contact_email:
            cleanText(
              input.contactEmail
            ),

          gstin:
            cleanText(
              input.gstin
            ),


          status:
            "active",
        })
        .select("id")
        .single();

    if (
      insertError ||
      !vendor
    ) {
      console.error(
        "Vendor create failed:",
        insertError
      );

      return {
        success: false,
        error:
          insertError?.message ||
          "Unable to create vendor",
      };
    }

    revalidatePath(
      "/dashboard/owner/vendors"
    );

    return {
      success: true,
      vendorId:
        vendor.id,
    };
  } catch (error) {
    console.error(
      "createVendor error:",
      error
    );

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to create vendor",
    };
  }
}

/* =========================================================
   UPDATE VENDOR
========================================================= */

export async function updateVendor(
  vendorId: string,
  input: VendorUpdateInput
): Promise<ActionResult> {
  try {
    const context =
      await getOwnerContext();

    if (
      !context.success
    ) {
      return {
        success: false,
        error: context.error,
      };
    }

    const {
      supabase,
      organizationId,
    } = context;

    const vendorName =
      cleanText(
        input.name
      );

    const category =
      cleanText(
        input.category
      );

    const contactPerson =
      cleanText(
        input.contactPerson
      );

    if (!vendorName) {
      return {
        success: false,
        error:
          "Vendor name is required",
      };
    }

    if (!category) {
      return {
        success: false,
        error:
          "Category is required",
      };
    }

    if (!contactPerson) {
      return {
        success: false,
        error:
          "Contact person is required",
      };
    }

    const {
      data: existingVendor,
      error: vendorError,
    } =
      await supabase
        .from("vendors")
        .select(`
          id,
          organization_id
        `)
        .eq(
          "id",
          vendorId
        )
        .eq(
          "organization_id",
          organizationId
        )
        .single();

    if (
      vendorError ||
      !existingVendor
    ) {
      return {
        success: false,
        error:
          "Vendor not found",
      };
    }

    const {
      error: updateError,
    } =
      await supabase
        .from("vendors")
        .update({
          name:
            vendorName,

          category,

          contact_person:
            contactPerson,

          contact_phone:
            cleanText(
              input.contactPhone
            ),

          contact_email:
            cleanText(
              input.contactEmail
            ),

          gstin:
            cleanText(
              input.gstin
            ),

         
        })
        .eq(
          "id",
          vendorId
        )
        .eq(
          "organization_id",
          organizationId
        );

    if (updateError) {
      console.error(
        "Vendor update failed:",
        updateError
      );

      return {
        success: false,
        error:
          updateError.message ||
          "Unable to update vendor",
      };
    }

    revalidatePath(
      "/dashboard/owner/vendors"
    );

    return {
      success: true,
    };
  } catch (error) {
    console.error(
      "updateVendor error:",
      error
    );

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to update vendor",
    };
  }
}
export async function deleteVendor(
  vendorId: string
): Promise<ActionResult> {
  try {
    const context = await getOwnerContext();

    if (!context.success) {
      return {
        success: false,
        error: context.error,
      };
    }

    // IMPORTANT
    const { supabase, organizationId } = context;

    const { data: vendor, error: vendorError } =
      await supabase
        .from("vendors")
        .select("id")
        .eq("id", vendorId)
        .eq("organization_id", organizationId)
        .single();

    if (vendorError || !vendor) {
      return {
        success: false,
        error: "Vendor not found",
      };
    }

    const { error: deleteError } =
      await supabase
        .from("vendors")
        .delete()
        .eq("id", vendorId)
        .eq("organization_id", organizationId);

    if (deleteError) {
      console.error(
        "Vendor delete failed:",
        deleteError
      );

      return {
        success: false,
        error: deleteError.message,
      };
    }

    revalidatePath(
      "/dashboard/owner/vendors"
    );

    return {
      success: true,
    };
  } catch (error) {
    console.error(
      "deleteVendor error:",
      error
    );

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to delete vendor",
    };
  }
}

/* =========================================================
   UPDATE VENDOR STATUS
========================================================= */

export async function updateVendorStatus(
  vendorId: string,
  status: string
): Promise<ActionResult> {
  try {
    const context =
      await getOwnerContext();

    if (
      !context.success
    ) {
      return {
        success: false,
        error: context.error,
      };
    }

    const {
      supabase,
      organizationId,
    } = context;

    if (
      status !== "active" &&
      status !== "inactive"
    ) {
      return {
        success: false,
        error:
          "Invalid vendor status",
      };
    }

    const {
      data: vendor,
      error: vendorError,
    } =
      await supabase
        .from("vendors")
        .select("id")
        .eq(
          "id",
          vendorId
        )
        .eq(
          "organization_id",
          organizationId
        )
        .single();

    if (
      vendorError ||
      !vendor
    ) {
      return {
        success: false,
        error:
          "Vendor not found",
      };
    }

    const {
      error: updateError,
    } =
      await supabase
        .from("vendors")
        .update({
          status,
        })
        .eq(
          "id",
          vendorId
        )
        .eq(
          "organization_id",
          organizationId
        );

    if (updateError) {
      console.error(
        "Vendor status update failed:",
        updateError
      );

      return {
        success: false,
        error:
          updateError.message ||
          "Unable to update vendor status",
      };
    }

    revalidatePath(
      "/dashboard/owner/vendors"
    );

    return {
      success: true,
    };
  } catch (error) {
    console.error(
      "updateVendorStatus error:",
      error
    );

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to update vendor status",
    };
  }
}

/* =========================================================
   PAY VENDOR INVOICE
========================================================= */

export async function payVendorInvoice(
  input: PayInvoiceInput
): Promise<ActionResult> {
  try {
    const context =
      await getOwnerContext();

    if (
      !context.success
    ) {
      return {
        success: false,
        error: context.error,
      };
    }

    const {
      supabase,
      user,
      organizationId,
    } = context;

    if (!input.vendorId) {
      return {
        success: false,
        error:
          "Vendor is required",
      };
    }

    if (!input.invoiceId) {
      return {
        success: false,
        error:
          "Invoice is required",
      };
    }

    const paymentAmount =
      Number(
        input.amount
      );

    if (
      !Number.isFinite(
        paymentAmount
      ) ||
      paymentAmount <= 0
    ) {
      return {
        success: false,
        error:
          "Enter a valid payment amount",
      };
    }

    if (!input.paymentDate) {
      return {
        success: false,
        error:
          "Payment date is required",
      };
    }

    if (
      !cleanText(
        input.paymentMethod
      )
    ) {
      return {
        success: false,
        error:
          "Payment method is required",
      };
    }

    if (
      !cleanText(
        input.referenceNumber
      )
    ) {
      return {
        success: false,
        error:
          "Payment reference is required",
      };
    }

    /* ===============================================
       VERIFY VENDOR
    =============================================== */

    const {
      data: vendor,
      error: vendorError,
    } =
      await supabase
        .from("vendors")
        .select(`
          id,
          organization_id,
          name
        `)
        .eq(
          "id",
          input.vendorId
        )
        .eq(
          "organization_id",
          organizationId
        )
        .single();

    if (
      vendorError ||
      !vendor
    ) {
      return {
        success: false,
        error:
          "Vendor not found",
      };
    }

    /* ===============================================
       LOAD INVOICE
    =============================================== */

    const {
      data: invoice,
      error: invoiceError,
    } =
      await supabase
        .from("vendor_invoices")
        .select(`
          id,
          vendor_id,
          purchase_order_id,
          invoice_number,
          amount,
          paid_amount,
          outstanding_amount,
          status
        `)
        .eq(
          "id",
          input.invoiceId
        )
        .eq(
          "vendor_id",
          input.vendorId
        )
        .single();

    if (
      invoiceError ||
      !invoice
    ) {
      return {
        success: false,
        error:
          "Invoice not found",
      };
    }

    if (
      !invoice.purchase_order_id
    ) {
      return {
        success: false,
        error:
          "Invoice is not linked to a purchase order",
      };
    }

    /* ===============================================
       LOAD PO
    =============================================== */

    const {
      data: purchaseOrder,
      error: poError,
    } =
      await supabase
        .from("purchase_orders")
        .select(`
          id,
          vendor_id,
          project_id,
          po_number
        `)
        .eq(
          "id",
          invoice.purchase_order_id
        )
        .eq(
          "vendor_id",
          input.vendorId
        )
        .single();

    if (
      poError ||
      !purchaseOrder
    ) {
      return {
        success: false,
        error:
          "Purchase order not found",
      };
    }

    /* ===============================================
       VERIFY PROJECT
    =============================================== */

    if (
      purchaseOrder.project_id
    ) {
      const {
        data: project,
        error: projectError,
      } =
        await supabase
          .from("projects")
          .select(`
            id,
            organization_id
          `)
          .eq(
            "id",
            purchaseOrder.project_id
          )
          .eq(
            "organization_id",
            organizationId
          )
          .single();

      if (
        projectError ||
        !project
      ) {
        return {
          success: false,
          error:
            "Project access denied",
        };
      }
    }

    /* ===============================================
       CURRENT INVOICE BALANCE
    =============================================== */

    const invoiceAmount =
      Number(
        invoice.amount ??
        0
      );

    const alreadyPaid =
      Number(
        invoice.paid_amount ??
        0
      );

    const currentOutstanding =
      invoice.outstanding_amount !=
      null
        ? Math.max(
            Number(
              invoice.outstanding_amount
            ),
            0
          )
        : Math.max(
            invoiceAmount -
              alreadyPaid,
            0
          );

    if (
      currentOutstanding <= 0
    ) {
      return {
        success: false,
        error:
          "This invoice is already fully paid",
      };
    }

    if (
      paymentAmount >
      currentOutstanding
    ) {
      return {
        success: false,
        error:
          `Payment cannot exceed outstanding amount ₹${currentOutstanding.toFixed(
            2
          )}`,
      };
    }

    /* ===============================================
       DUPLICATE PAYMENT REF
    =============================================== */

    const paymentReference =
      cleanText(
        input.referenceNumber
      )!;

    const {
      data: duplicatePayment,
      error: duplicateError,
    } =
      await supabase
        .from("vendor_payments")
        .select("id")
        .eq(
          "vendor_id",
          input.vendorId
        )
        .eq(
          "reference_number",
          paymentReference
        )
        .maybeSingle();

    if (duplicateError) {
      console.error(
        "Payment duplicate check failed:",
        duplicateError
      );

      return {
        success: false,
        error:
          duplicateError.message,
      };
    }

    if (duplicatePayment) {
      return {
        success: false,
        error:
          "This payment reference already exists",
      };
    }

    /* ===============================================
       NEW TOTALS
    =============================================== */

    const newPaidAmount =
      alreadyPaid +
      paymentAmount;

    const newOutstandingAmount =
      Math.max(
        invoiceAmount -
          newPaidAmount,
        0
      );

    const invoiceStatus =
      newOutstandingAmount <= 0
        ? "paid"
        : "partially_paid";

    /* ===============================================
       INSERT PAYMENT
    =============================================== */

    const {
      data: payment,
      error: paymentError,
    } =
      await supabase
        .from("vendor_payments")
        .insert({
          vendor_id:
            input.vendorId,

          vendor_invoice_id:
            invoice.id,

          purchase_order_id:
            invoice.purchase_order_id,

          payment_date:
            input.paymentDate,

          amount:
            paymentAmount,

          payment_method:
            cleanText(
              input.paymentMethod
            ),

          reference_number:
            paymentReference,

          notes:
            cleanText(
              input.notes
            ),

          created_by:
            user.id,
        })
        .select("id")
        .single();

    if (
      paymentError ||
      !payment
    ) {
      console.error(
        "Payment insert failed:",
        paymentError
      );

      return {
        success: false,
        error:
          paymentError?.message ||
          "Unable to create payment",
      };
    }

    /* ===============================================
       UPDATE INVOICE
    =============================================== */

    const {
      error: invoiceUpdateError,
    } =
      await supabase
        .from("vendor_invoices")
        .update({
          paid_amount:
            newPaidAmount,

          outstanding_amount:
            newOutstandingAmount,

          status:
            invoiceStatus,
        })
        .eq(
          "id",
          invoice.id
        )
        .eq(
          "vendor_id",
          input.vendorId
        );

    if (
      invoiceUpdateError
    ) {
      console.error(
        "Invoice update failed:",
        invoiceUpdateError
      );

      /*
       * Roll back the payment if invoice update fails.
       */
      await supabase
        .from("vendor_payments")
        .delete()
        .eq(
          "id",
          payment.id
        );

      return {
        success: false,
        error:
          invoiceUpdateError.message ||
          "Unable to update invoice balance",
      };
    }

    /*
     * IMPORTANT:
     * No manual vendor_ledger_entries payment insert here.
     *
     * The new balance sheet already reads payments directly
     * from vendor_payments.
     *
     * This also avoids duplicate payment rows if your DB
     * already has a payment -> ledger trigger.
     */

    revalidatePath(
      "/dashboard/owner/vendors"
    );

    if (
      purchaseOrder.project_id
    ) {
      revalidatePath(
        `/dashboard/owner/projects/${purchaseOrder.project_id}`
      );
    }

    return {
      success: true,

      paymentId:
        payment.id,

      newPaidAmount,

      newOutstandingAmount,

      invoiceStatus,
    };
  } catch (error) {
    console.error(
      "payVendorInvoice error:",
      error
    );

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unable to record payment",
    };
  }
}