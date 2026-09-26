"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { hasModulePermission } from "@/lib/server/modules/permissions";
import type {
  ProcurementData,
  MaterialRequest,
  MaterialRequestAuditEntry,
  Rfq,
  PurchaseOrder,
  GoodsReceiptNote,
  VendorInvoice,
  Vendor,
  Material,
  ProcurementPath,
  PriorityLevel,
  MaterialRequestStatus,
  PurchaseOrderStatus,
  PoGrnStatus,
  PoInvoiceStatus,
  InvoiceStatus,
} from "./types";

/**
 * Resolves user, organization membership, project boundaries, and user roles (Builder vs Staff).
 */
async function getAuthContext(projectId?: string) {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("You must be logged in.");
  }

  const { data: memberships, error: membershipError } = await supabase
    .from("organization_members")
    .select("id, organization_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active");

  if (membershipError) {
    throw new Error(friendlyDbError(membershipError, "Failed to verify organization membership."));
  }

  if (!memberships || memberships.length === 0) {
    throw new Error("You are not a member of an active organization.");
  }

  let membership = memberships[0];
  let project: { id: string; name: string; organization_id: string } | null = null;

  if (projectId) {
    const { data: proj, error: projectError } = await supabase
      .from("projects")
      .select("id, name, organization_id")
      .eq("id", projectId)
      .maybeSingle();

    if (projectError) {
      throw new Error(friendlyDbError(projectError, "Failed to verify the project."));
    }

    if (!proj) {
      throw new Error("Project not found.");
    }

    project = proj;

    const matched = memberships.find((m) => m.organization_id === proj.organization_id);
    if (!matched) {
      throw new Error("You do not have access to this project.");
    }
    membership = matched;
  }

  const organizationId = membership.organization_id;
  const isOwner = membership.role === "owner";
  const requesterType: "Builder" | "Staff" = isOwner ? "Builder" : "Staff";

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("id", user.id)
    .maybeSingle();

  const userName = profile?.full_name || user.email || "User";

  return {
    supabase,
    user,
    membership,
    isOwner,
    requesterType,
    organizationId,
    project,
    userName,
  };
}

/**
 * Validates owner context and project access boundaries.
 */
async function getOwnerContext(projectId?: string) {
  const ctx = await getAuthContext(projectId);
  if (!ctx.isOwner) {
    throw new Error("Only active organization owners can perform this action.");
  }
  return ctx;
}

/**
 * Load all project procurement data, org vendors, and material catalog.
 */
export async function getProcurementData(projectId: string): Promise<ProcurementData> {
  const { supabase, organizationId } = await getAuthContext(projectId);

  // 1. Material Requests + items + material details
  const { data: mrData, error: mrError } = await supabase
    .from("material_requests")
    .select(`
      id, project_id, request_number, procurement_path, status, urgency, required_by, notes, requested_by, preferred_vendor_id, created_at, updated_at,
      items:material_request_items(
        id, material_request_id, material_id, quantity, unit,
        material:materials(id, item_code, name, category, unit_of_measure, standard_unit_cost)
      )
    `)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (mrError) {
    throw new Error(friendlyDbError(mrError, "Failed to load material requests."));
  }

  const rawMrs = mrData || [];
  const requesterUserIds = [
    ...new Set(rawMrs.map((m) => m.requested_by).filter(Boolean)),
  ] as string[];

  // Fetch profiles for requesters
  const profileNameMap = new Map<string, string>();
  if (requesterUserIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", requesterUserIds);
    (profiles || []).forEach((p) => {
      if (p.full_name) profileNameMap.set(p.id, p.full_name);
    });
  }

  // Fetch organization memberships for requesters to determine role (Builder vs Staff)
  const memberRoleMap = new Map<string, string>();
  if (requesterUserIds.length > 0) {
    const { data: members } = await supabase
      .from("organization_members")
      .select("user_id, role")
      .eq("organization_id", organizationId)
      .in("user_id", requesterUserIds);
    (members || []).forEach((m) => {
      if (m.user_id) memberRoleMap.set(m.user_id, m.role);
    });
  }

  // Fetch audit logs for material requests
  const mrIds = rawMrs.map((m) => m.id);
  const auditLogsByMrId = new Map<
    string,
    {
      id: string;
      entity_id: string;
      action: string;
      actor_user_id: string | null;
      metadata: Record<string, unknown> | null;
      created_at: string;
    }[]
  >();

  if (mrIds.length > 0) {
    const { data: auditLogs } = await supabase
      .from("audit_logs")
      .select("id, entity_id, action, actor_user_id, metadata, created_at")
      .eq("organization_id", organizationId)
      .eq("entity_type", "material_request")
      .in("entity_id", mrIds)
      .order("created_at", { ascending: true });

    (auditLogs || []).forEach((log) => {
      if (log.entity_id) {
        const existing = auditLogsByMrId.get(log.entity_id) || [];
        existing.push(
          log as {
            id: string;
            entity_id: string;
            action: string;
            actor_user_id: string | null;
            metadata: Record<string, unknown> | null;
            created_at: string;
          }
        );
        auditLogsByMrId.set(log.entity_id, existing);
      }
    });
  }

  // Resolve actor names for all audit logs
  const allActorIds = new Set<string>();
  auditLogsByMrId.forEach((logs) => {
    logs.forEach((l) => {
      if (l.actor_user_id) allActorIds.add(l.actor_user_id);
    });
  });

  const actorNameMap = new Map<string, string>();
  if (allActorIds.size > 0) {
    const { data: actorProfiles } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", Array.from(allActorIds));
    (actorProfiles || []).forEach((p) => {
      if (p.full_name) actorNameMap.set(p.id, p.full_name);
    });
  }

  // Enrich each material request
  const enrichedMaterialRequests: MaterialRequest[] = rawMrs.map((mr) => {
    const requestedById = mr.requested_by;
    const requestedByName = requestedById
      ? profileNameMap.get(requestedById) || "Unknown User"
      : "Unknown User";
    const orgRole = requestedById ? memberRoleMap.get(requestedById) : null;
    const requesterType: "Builder" | "Staff" =
      orgRole === "owner" ? "Builder" : "Staff";

    const logs = auditLogsByMrId.get(mr.id) || [];

    let rejectionReason: string | null = null;
    let rejectedByName: string | null = null;
    let rejectedAt: string | null = null;
    let approvedByName: string | null = null;
    let approvedAt: string | null = null;

    for (const log of logs) {
      const meta = (log.metadata as Record<string, unknown>) || {};
      if (log.action === "material_request.rejected") {
        rejectionReason = (meta.rejection_reason as string) || null;
        rejectedByName =
          (meta.approver_name as string) ||
          (log.actor_user_id ? actorNameMap.get(log.actor_user_id) : null) ||
          "Approver";
        rejectedAt = log.created_at;
      } else if (log.action === "material_request.approved") {
        approvedByName =
          (meta.approver_name as string) ||
          (log.actor_user_id ? actorNameMap.get(log.actor_user_id) : null) ||
          "Approver";
        approvedAt = log.created_at;
      } else if (log.action === "material_request.auto_approved") {
        approvedByName = "Automatically Approved (Builder)";
        approvedAt = log.created_at;
      }
    }

    // Fallbacks if status is approved/rejected but no specific audit log found
    if (mr.status === "approved" && !approvedAt) {
      if (requesterType === "Builder") {
        approvedByName = "Automatically Approved (Builder)";
      } else {
        approvedByName = "Authorized Approver";
      }
      approvedAt = mr.created_at;
    }

    if (mr.status === "rejected" && !rejectionReason) {
      rejectionReason = "Rejected by authorized approver";
      rejectedByName = "Authorized Approver";
      rejectedAt = mr.updated_at || mr.created_at;
    }

    const auditTrail: MaterialRequestAuditEntry[] = logs.map((l) => {
      const meta = (l.metadata as Record<string, unknown>) || {};
      const actorName =
        (meta.approver_name as string) ||
        (meta.requested_by_name as string) ||
        (l.actor_user_id ? actorNameMap.get(l.actor_user_id) : null) ||
        "System";
      return {
        id: l.id,
        action: l.action,
        actor_name: actorName,
        actor_type:
          (meta.requester_type as string) ||
          (meta.approver_role as string) ||
          undefined,
        created_at: l.created_at,
        metadata: meta,
      };
    });

    return {
      ...(mr as unknown as MaterialRequest),
      requested_by_name: requestedByName,
      requester_type: requesterType,
      rejection_reason: rejectionReason,
      approved_by_name: approvedByName,
      approved_at: approvedAt,
      rejected_by_name: rejectedByName,
      rejected_at: rejectedAt,
      audit_trail: auditTrail,
    };
  });

  // 2. RFQs + items + invitations + quotes + quote items
  const { data: rfqData, error: rfqError } = await supabase
    .from("rfqs")
    .select(`
      id, project_id, material_request_id, rfq_number, title, status, urgency, quote_due_date, notes, requested_by, awarded_quote_id, created_at, updated_at,
      material_request:material_requests(id, request_number, procurement_path),
      items:rfq_items(
        id, rfq_id, material_id, quantity, unit,
        material:materials(id, item_code, name, category, unit_of_measure, preferred_vendor_id)
      ),
      invitations:rfq_vendor_invitations(
        id, rfq_id, vendor_id, status, invited_at,
        vendor:vendors(id, name, category, contact_person, contact_phone, contact_email)
      ),
      quotes:rfq_quotes!rfq_quotes_rfq_id_fkey(
        id, rfq_id, vendor_id, total_amount, notes, submitted_at, entered_by,
        vendor:vendors(id, name, contact_person, contact_phone),
        items:rfq_quote_items(id, quote_id, rfq_item_id, unit_price, line_total, bill_price, rfq_item:rfq_items(id, material_id, quantity, unit, material:materials(name)))
      )
    `)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (rfqError) {
    throw new Error(friendlyDbError(rfqError, "Failed to load RFQs."));
  }

  // 3. Purchase Orders + items + vendor
  const { data: poData, error: poError } = await supabase
    .from("purchase_orders")
    .select(`
      id, project_id, vendor_id, po_number, source, material_request_id, rfq_id, rfq_quote_id, status, grn_status, invoice_status, expected_delivery_date, total_amount, discount_amount, notes, created_by, created_at, updated_at,
      vendor:vendors(id, name, contact_person, contact_phone, contact_email),
      items:purchase_order_items(
        id, purchase_order_id, material_id, material_request_item_id, quantity, unit, unit_price, line_total,
        material:materials(id, item_code, name, unit_of_measure)
      )
    `)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (poError) {
    throw new Error(friendlyDbError(poError, "Failed to load purchase orders."));
  }

  // 4. Goods Receipt Notes + items
  const { data: grnData, error: grnError } = await supabase
    .from("goods_receipt_notes")
    .select(`
      id, purchase_order_id, grn_number, received_date, status, notes, received_by, created_at, updated_at,
      purchase_order:purchase_orders!inner(id, po_number, project_id),
      items:grn_items(
        id, grn_id, purchase_order_item_id, good_quantity, remarks,
        po_item:purchase_order_items(
          id, material_id, quantity, unit,
          material:materials(name, unit_of_measure)
        )
      )
    `)
    .eq("purchase_order.project_id", projectId)
    .order("created_at", { ascending: false });

  if (grnError) {
    throw new Error(friendlyDbError(grnError, "Failed to load goods receipt notes."));
  }

  // 5. Vendor Invoices + vendor + PO
  const { data: viData, error: viError } = await supabase
    .from("vendor_invoices")
    .select(`
      id, purchase_order_id, vendor_id, invoice_number, invoice_date, amount, due_date, paid_amount, outstanding_amount, status, notes, created_at, updated_at,
      vendor:vendors(id, name),
      purchase_order:purchase_orders!inner(id, po_number, project_id)
    `)
    .eq("purchase_order.project_id", projectId)
    .order("invoice_date", { ascending: false });

  if (viError) {
    throw new Error(friendlyDbError(viError, "Failed to load vendor invoices."));
  }

  // 6. Organization Vendors
  const { data: vendorData, error: vendorError } = await supabase
    .from("vendors")
    .select("id, organization_id, vendor_code, name, category, contact_person, contact_email, contact_phone, gstin, rating, status, created_at, updated_at")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  if (vendorError) {
    throw new Error(friendlyDbError(vendorError, "Failed to load vendors."));
  }

  // Compute live metrics on vendors (business_volume, open_pos_count) per Master Schema line 204
  const vendorsWithMetrics: Vendor[] = (vendorData || []).map((v) => {
    const vPOs = (poData || []).filter((p) => p.vendor_id === v.id);
    const businessVolume = vPOs.reduce((sum, p) => sum + Number(p.total_amount || 0), 0);
    const openPOs = vPOs.filter((p) => p.status !== "delivered" && p.status !== "cancelled").length;
    return {
      ...v,
      business_volume: businessVolume,
      open_pos_count: openPOs,
    };
  });

  // 7. Organization Materials Catalog
  const { data: materialData, error: materialError } = await supabase
    .from("materials")
    .select(`id, organization_id, item_code, name, category, unit_of_measure, standard_unit_cost, description, is_active, created_at, updated_at, preferred_vendor_id,
       preferred_vendor:vendors(id, name, category)`)
    .eq("organization_id", organizationId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (materialError) {
    throw new Error(friendlyDbError(materialError, "Failed to load materials."));
  }

  const today = new Date().toISOString().slice(0, 10);
  const vendorInvoices: VendorInvoice[] = (viData || []).map((inv) => {
    const raw = inv as unknown as VendorInvoice;
    const isOverdue =
      raw.status !== "paid" &&
      raw.status !== "overdue" &&
      !!raw.due_date &&
      raw.due_date < today;
    return isOverdue ? { ...raw, status: "overdue" as InvoiceStatus } : raw;
  });

  return {
    materialRequests: enrichedMaterialRequests,
    rfqs: (rfqData || []) as unknown as Rfq[],
    purchaseOrders: (poData || []) as unknown as PurchaseOrder[],
    goodsReceiptNotes: (grnData || []) as unknown as GoodsReceiptNote[],
    vendorInvoices,
    vendors: vendorsWithMetrics,
    materials: (materialData || []) as unknown as Material[],
  };
}

/**
 * Action: Create Material Request with line items
 */
export async function createMaterialRequest(
  projectId: string,
  input: {
    procurementPath: ProcurementPath;
    urgency: PriorityLevel;
    requiredBy?: string | null;
    notes?: string | null;
    preferredVendorId?: string | null;
    boqItemId?: string | null;
    items: { materialId: string; quantity: number; unit: string }[];
  }
) {
  const { supabase, user, isOwner, requesterType, userName, organizationId } =
    await getAuthContext(projectId);

  if (!input.items || input.items.length === 0) {
    throw new Error("At least one material item is required.");
  }

  // Simple Purchase fixes a single vendor at request time (no quote comparison);
  // Full Sourcing selects the best quote later via RFQ.
  if (input.procurementPath === "simple_purchase" && !input.preferredVendorId) {
    throw new Error("Please select the vendor for this Simple Purchase.");
  }

  // RULE 1: Builder -> Immediately approved
  // RULE 2: Staff -> Pending approval
  const initialStatus: MaterialRequestStatus = isOwner ? "approved" : "pending";

  // 1. Insert header
  const { data: mr, error: mrError } = await supabase
    .from("material_requests")
    .insert({
      project_id: projectId,
      procurement_path: input.procurementPath,
      status: initialStatus,
      urgency: input.urgency,
      required_by: input.requiredBy || null,
      notes: input.notes || null,
      preferred_vendor_id: input.procurementPath === "simple_purchase" ? input.preferredVendorId : null,
      // BOQ "Request" hands off the originating BOQ item (material-only, enforced by DB trigger)
      boq_item_id: input.boqItemId || null,
      requested_by: user.id,
    })
    .select("id, request_number")
    .single();

  if (mrError) {
    throw new Error(friendlyDbError(mrError, "Failed to create material request."));
  }

  // 2. Insert line items
  const lineItems = input.items.map((item) => ({
    material_request_id: mr.id,
    material_id: item.materialId,
    quantity: item.quantity,
    unit: item.unit,
  }));

  const { error: itemsError } = await supabase
    .from("material_request_items")
    .insert(lineItems);

  if (itemsError) {
    throw new Error(friendlyDbError(itemsError, "Failed to add material request items."));
  }

  // 3. Record in canonical audit_logs
  if (isOwner) {
    await supabase.from("audit_logs").insert({
      organization_id: organizationId,
      project_id: projectId,
      entity_type: "material_request",
      entity_id: mr.id,
      action: "material_request.auto_approved",
      actor_user_id: user.id,
      metadata: {
        request_number: mr.request_number,
        requested_by: user.id,
        requested_by_name: userName,
        requester_type: "Builder",
        action: "Automatically approved upon creation by Builder",
        timestamp: new Date().toISOString(),
      },
    });
  } else {
    await supabase.from("audit_logs").insert({
      organization_id: organizationId,
      project_id: projectId,
      entity_type: "material_request",
      entity_id: mr.id,
      action: "material_request.created",
      actor_user_id: user.id,
      metadata: {
        request_number: mr.request_number,
        requested_by: user.id,
        requested_by_name: userName,
        requester_type: "Staff",
        action: "Created - Pending Approval",
        timestamp: new Date().toISOString(),
      },
    });
  }

  // 4. If Builder & either sourcing path, automatically create the linked RFQ
  // Note: Staff requests wait for approval before RFQ is created!
  let rfqId: string | null = null;
  let rfqNumber: string | null = null;

  if (isOwner && (input.procurementPath === "full_sourcing" || input.procurementPath === "simple_purchase")) {
    // Avoid duplicate RFQ if retried
    const { data: existingRfq } = await supabase
      .from("rfqs")
      .select("id, rfq_number")
      .eq("material_request_id", mr.id)
      .maybeSingle();

    if (existingRfq) {
      rfqId = existingRfq.id;
      rfqNumber = existingRfq.rfq_number;
    } else {
      const { data: newRfq, error: rfqError } = await supabase
        .from("rfqs")
        .insert({
          project_id: projectId,
          material_request_id: mr.id,
          title: input.notes?.trim()
            ? `RFQ: ${input.notes.trim().slice(0, 50)}`
            : `Sourcing for ${mr.request_number || "MR"}`,
          status: "open",
          urgency: input.urgency,
          quote_due_date: input.requiredBy || null,
          notes: input.notes || null,
          requested_by: user.id,
        })
        .select("id, rfq_number")
        .single();

      if (!rfqError && newRfq) {
        rfqId = newRfq.id;
        rfqNumber = newRfq.rfq_number;

        // Copy material request items to RFQ items
        const rfqItems = input.items.map((item) => ({
          rfq_id: newRfq.id,
          material_id: item.materialId,
          quantity: item.quantity,
          unit: item.unit,
        }));

        await supabase.from("rfq_items").insert(rfqItems);
      }
    }
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return {
    success: true,
    requestId: mr.id,
    requestNumber: mr.request_number,
    status: initialStatus,
    requesterType,
    rfqId,
    rfqNumber,
  };
}

/**
 * Action: Approve a Material Request (Owner or Authorized Staff)
 */
export async function approveMaterialRequestAction(
  projectId: string,
  requestId: string
) {
  const { supabase, user, membership, organizationId, userName } =
    await getAuthContext(projectId);

  // Check authorization
  const allowed = await hasModulePermission(
    membership.id,
    "procurement",
    "approve"
  );
  if (!allowed) {
    throw new Error("You do not have permission to approve or reject Material Requests.");
  }

  // Fetch the MR
  const { data: mr, error: fetchError } = await supabase
    .from("material_requests")
    .select(`
      id, project_id, request_number, procurement_path, status, urgency, required_by, notes, preferred_vendor_id,
      items:material_request_items(material_id, quantity, unit)
    `)
    .eq("id", requestId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (fetchError || !mr) {
    throw new Error("Material request not found.");
  }

  if (mr.status === "approved") {
    return { success: true, message: "Request is already approved." };
  }

  if (mr.status !== "pending") {
    throw new Error(`Cannot approve request in '${mr.status}' status. Only pending requests can be approved.`);
  }

  // Update status to approved (conditional so concurrent approvals cannot both pass)
  const { data: approvedRows, error: updateError } = await supabase
    .from("material_requests")
    .update({ status: "approved", updated_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("project_id", projectId)
    .eq("status", "pending")
    .select("id");

  if (updateError) {
    throw new Error(friendlyDbError(updateError, "Failed to approve material request."));
  }

  if (!approvedRows || approvedRows.length === 0) {
    return { success: true, message: "Request was already approved." };
  }

  // Log audit action
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    project_id: projectId,
    entity_type: "material_request",
    entity_id: requestId,
    action: "material_request.approved",
    actor_user_id: user.id,
    metadata: {
      request_number: mr.request_number,
      approver_id: user.id,
      approver_name: userName,
      approver_role: membership.role,
      action: "Approved",
      timestamp: new Date().toISOString(),
    },
  });

  // Any approved sourcing path triggers linked RFQ creation if not existing yet
  if (mr.procurement_path === "full_sourcing" || mr.procurement_path === "simple_purchase") {
    const { data: existingRfq } = await supabase
      .from("rfqs")
      .select("id")
      .eq("material_request_id", requestId)
      .maybeSingle();

    if (!existingRfq) {
      const { data: newRfq, error: rfqError } = await supabase
        .from("rfqs")
        .insert({
          project_id: projectId,
          material_request_id: requestId,
          title: mr.notes?.trim()
            ? `RFQ: ${mr.notes.trim().slice(0, 50)}`
            : `Sourcing for ${mr.request_number || "MR"}`,
          status: "open",
          urgency: mr.urgency,
          quote_due_date: mr.required_by || null,
          notes: mr.notes || null,
          requested_by: user.id,
        })
        .select("id")
        .single();

      if (!rfqError && newRfq && mr.items && mr.items.length > 0) {
        const rfqItems = mr.items.map((item: { material_id: string; quantity: number; unit: string }) => ({
          rfq_id: newRfq.id,
          material_id: item.material_id,
          quantity: item.quantity,
          unit: item.unit,
        }));
        await supabase.from("rfq_items").insert(rfqItems);
      }
    }
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true };
}

/**
 * Action: Reject a Material Request with mandatory rejection reason
 */
export async function rejectMaterialRequestAction(
  projectId: string,
  requestId: string,
  rejectionReason: string
) {
  const trimmedReason = rejectionReason?.trim();
  if (!trimmedReason) {
    throw new Error("A rejection reason is required.");
  }

  const { supabase, user, membership, organizationId, userName } =
    await getAuthContext(projectId);

  // Check authorization
  const allowed = await hasModulePermission(
    membership.id,
    "procurement",
    "approve"
  );
  if (!allowed) {
    throw new Error("You do not have permission to approve or reject Material Requests.");
  }

  // Fetch the MR
  const { data: mr, error: fetchError } = await supabase
    .from("material_requests")
    .select("id, project_id, request_number, status")
    .eq("id", requestId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (fetchError || !mr) {
    throw new Error("Material request not found.");
  }

  if (mr.status === "rejected") {
    return { success: true, message: "Request is already rejected." };
  }

  if (mr.status !== "pending") {
    throw new Error(`Cannot reject request in '${mr.status}' status. Only pending requests can be rejected.`);
  }

  // Update status to rejected (conditional so concurrent rejections cannot both pass)
  const { data: rejectedRows, error: updateError } = await supabase
    .from("material_requests")
    .update({ status: "rejected", updated_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("project_id", projectId)
    .eq("status", "pending")
    .select("id");

  if (updateError) {
    throw new Error(friendlyDbError(updateError, "Failed to reject material request."));
  }

  if (!rejectedRows || rejectedRows.length === 0) {
    return { success: true, message: "Request was already rejected." };
  }

  // Log audit action with reason
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    project_id: projectId,
    entity_type: "material_request",
    entity_id: requestId,
    action: "material_request.rejected",
    actor_user_id: user.id,
    metadata: {
      request_number: mr.request_number,
      approver_id: user.id,
      approver_name: userName,
      approver_role: membership.role,
      action: "Rejected",
      rejection_reason: trimmedReason,
      timestamp: new Date().toISOString(),
    },
  });

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true };
}

/**
 * Action: Create RFQ from Material Request or standalone
 */
export async function createRfq(
  projectId: string,
  input: {
    materialRequestId?: string | null;
    title: string;
    urgency: PriorityLevel;
    quoteDueDate?: string | null;
    notes?: string | null;
    items: { materialId: string; quantity: number; unit: string }[];
  }
) {
  const { supabase, user } = await getOwnerContext(projectId);

  if (!input.items || input.items.length === 0) {
    throw new Error("At least one material item is required.");
  }

  if (input.materialRequestId) {
    const { data: linkedMr } = await supabase
      .from("material_requests")
      .select("id")
      .eq("id", input.materialRequestId)
      .eq("project_id", projectId)
      .maybeSingle();
    if (!linkedMr) {
      throw new Error("Material request not found in this project.");
    }
  }

  // 1. Insert RFQ header
  const { data: rfq, error: rfqError } = await supabase
    .from("rfqs")
    .insert({
      project_id: projectId,
      material_request_id: input.materialRequestId || null,
      title: input.title,
      status: "open",
      urgency: input.urgency,
      quote_due_date: input.quoteDueDate || null,
      notes: input.notes || null,
      requested_by: user.id,
    })
    .select("id, rfq_number")
    .single();

  if (rfqError) {
    throw new Error(friendlyDbError(rfqError, "Failed to create RFQ."));
  }

  // 2. Insert RFQ items
  const rfqItems = input.items.map((item) => ({
    rfq_id: rfq.id,
    material_id: item.materialId,
    quantity: item.quantity,
    unit: item.unit,
  }));

  const { error: itemsError } = await supabase
    .from("rfq_items")
    .insert(rfqItems);

  if (itemsError) {
    throw new Error(friendlyDbError(itemsError, "Failed to add RFQ items."));
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true, rfqId: rfq.id, rfqNumber: rfq.rfq_number };
}

/**
 * Action: Invite Vendors to RFQ
 */
/**
 * Action: Record Vendor Quote for an RFQ
 */
export async function recordRfqQuote(
  projectId: string,
  rfqId: string,
  vendorId: string,
  input: {
    notes?: string | null;
    discountAmount?: number;
    items: { rfqItemId: string; unitPrice: number; billPrice?: number | null }[];
  }
) {
  const { supabase, user, organizationId } = await getOwnerContext(projectId);

  if (!input.items || input.items.length === 0) {
    throw new Error("Quote must include item pricing.");
  }

  const { data: quoteRfq } = await supabase
    .from("rfqs")
    .select("id")
    .eq("id", rfqId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!quoteRfq) {
    throw new Error("RFQ not found in this project.");
  }

  const { data: quoteVendor } = await supabase
    .from("vendors")
    .select("id")
    .eq("id", vendorId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (!quoteVendor) {
    throw new Error("Vendor not found in your organization.");
  }

  // Resolve RFQ item quantities so line totals can be computed
  const { data: rfqItems, error: rfqItemsError } = await supabase
    .from("rfq_items")
    .select("id, quantity")
    .eq("rfq_id", rfqId);

  if (rfqItemsError) {
    throw new Error(friendlyDbError(rfqItemsError, "Failed to load RFQ items."));
  }

  const qtyById = new Map(
    (rfqItems || []).map((ri) => [ri.id, Number(ri.quantity) || 1])
  );

  // Cost basis drives line_total and total_amount (the vendor commitment);
  // bill_price is the per-unit client billing price used for margin/profitability.
  // Invoice amount (total_amount) = subtotal - vendor discount.
  let subtotal = 0;
  const itemsPayload = input.items.map((item) => {
    const unitPrice = Math.round((Number(item.unitPrice) || 0) * 100) / 100;
    const qty = qtyById.get(item.rfqItemId) ?? 1;
    const lineTotal = Math.round(unitPrice * qty * 100) / 100;
    let billPrice = unitPrice;
    if (item.billPrice != null && !Number.isNaN(Number(item.billPrice)) && Number(item.billPrice) >= 0) {
      billPrice = Math.round(Number(item.billPrice) * 100) / 100;
    }
    // Bill price must never be lower than the buy price
    if (billPrice < unitPrice) {
      throw new Error("Bill price cannot be lower than the buy price.");
    }
    subtotal += lineTotal;
    return {
      quote_id: "" as string,
      rfq_item_id: item.rfqItemId,
      unit_price: unitPrice,
      bill_price: billPrice,
      line_total: lineTotal,
    };
  });

  const discount = Math.min(Math.max(0, Number(input.discountAmount) || 0), subtotal);
  const totalAmount = Math.max(0, subtotal - discount);

  // 1. Insert Quote header
  const { data: quote, error: quoteError } = await supabase
    .from("rfq_quotes")
    .upsert(
      {
        rfq_id: rfqId,
        vendor_id: vendorId,
        total_amount: Math.round(totalAmount * 100) / 100,
        discount_amount: Math.round(discount * 100) / 100,
        notes: input.notes || null,
        entered_by: user.id,
      },
      { onConflict: "rfq_id,vendor_id" }
    )
    .select("id")
    .single();

  if (quoteError) {
    throw new Error(friendlyDbError(quoteError, "Failed to record quote."));
  }

  // 2. Insert Quote items
  const quoteItems = itemsPayload.map((item) => ({ ...item, quote_id: quote.id }));
  const { error: itemsError } = await supabase
    .from("rfq_quote_items")
    .upsert(quoteItems, { onConflict: "quote_id,rfq_item_id" });

  if (itemsError) {
    throw new Error(friendlyDbError(itemsError, "Failed to record quote items."));
  }

  // Update invitation status to 'quoted'
  await supabase
    .from("rfq_vendor_invitations")
    .update({ status: "quoted" })
    .eq("rfq_id", rfqId)
    .eq("vendor_id", vendorId);

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true, quoteId: quote.id };
}

/**
 * Action: Load a single RFQ with nested items, invitations, and quotes
 */
export async function getRfqByIdAction(
  projectId: string,
  rfqId: string
): Promise<Rfq | null> {
  const { supabase } = await getOwnerContext(projectId);

  const { data, error } = await supabase
    .from("rfqs")
    .select(`
      id, project_id, material_request_id, rfq_number, title, status, urgency, quote_due_date, notes, requested_by, awarded_quote_id, created_at, updated_at,
      items:rfq_items(
        id, rfq_id, material_id, quantity, unit,
        material:materials(id, item_code, name, category, unit_of_measure, preferred_vendor_id)
      ),
      material_request:material_requests(id, request_number, procurement_path, preferred_vendor_id),
      invitations:rfq_vendor_invitations(
        id, rfq_id, vendor_id, status, invited_at,
        vendor:vendors(id, name, category, contact_person, contact_phone, contact_email)
      ),
      quotes:rfq_quotes!rfq_quotes_rfq_id_fkey(
        id, rfq_id, vendor_id, total_amount, discount_amount, notes, submitted_at, entered_by,
        vendor:vendors(id, name, contact_person, contact_phone),
        items:rfq_quote_items(id, quote_id, rfq_item_id, unit_price, line_total, bill_price, rfq_item:rfq_items(id, material_id, quantity, unit, material:materials(name)))
      )
    `)
    .eq("id", rfqId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as unknown as Rfq;
}

/**
 * Action: Award RFQ Quote and Generate Purchase Order
 * Master Schema Lines 191-192: "the winning quote sets rfqs.awarded_quote_id and generates a purchase_orders row"
 */
export async function awardRfqQuote(
  projectId: string,
  rfqId: string,
  quoteId: string
) {
  const { supabase, user } = await getOwnerContext(projectId);

  // 1. Fetch Quote + RFQ details using explicit FK constraint to avoid ambiguity
  const { data: quote, error: quoteError } = await supabase
    .from("rfq_quotes")
    .select(`
      id, rfq_id, vendor_id, total_amount, discount_amount,
      rfq:rfqs!rfq_quotes_rfq_id_fkey(id, project_id, material_request_id),
      items:rfq_quote_items(
        id, rfq_item_id, unit_price, line_total,
        rfq_item:rfq_items(id, material_id, quantity, unit)
      )
    `)
    .eq("id", quoteId)
    .eq("rfq_id", rfqId)
    .single();

  if (quoteError || !quote) {
    throw new Error(friendlyDbError(quoteError, "Quote not found."));
  }

  if ((quote.rfq as unknown as { project_id?: string } | null)?.project_id !== projectId) {
    throw new Error("Quote does not belong to this project.");
  }

  // 2. Atomically claim the award; only the first caller creates the PO.
  const { data: awardedRfq, error: rfqUpdateError } = await supabase
    .from("rfqs")
    .update({
      awarded_quote_id: quoteId,
      status: "awarded",
      updated_at: new Date().toISOString(),
    })
    .eq("id", rfqId)
    .eq("project_id", projectId)
    .is("awarded_quote_id", null)
    .select("id");

  if (rfqUpdateError) {
    throw new Error(friendlyDbError(rfqUpdateError, "Failed to award RFQ."));
  }

  if (!awardedRfq || awardedRfq.length === 0) {
    const { data: existingPo } = await supabase
      .from("purchase_orders")
      .select("id, po_number")
      .eq("rfq_id", rfqId)
      .maybeSingle();
    if (existingPo && existingPo.id) {
      revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
      return { success: true, poId: existingPo.id, poNumber: existingPo.po_number };
    }
    throw new Error("This RFQ has already been awarded.");
  }

  // 3. Generate Purchase Order
  const { data: po, error: poError } = await supabase
    .from("purchase_orders")
    .insert({
      project_id: projectId,
      vendor_id: quote.vendor_id,
      source: "rfq",
      material_request_id: (quote.rfq as unknown as { material_request_id?: string | null })?.material_request_id || null,
      rfq_id: rfqId,
      rfq_quote_id: quoteId,
      status: "approved",
      total_amount: quote.total_amount,
      discount_amount: Number(quote.discount_amount) || 0,
      created_by: user.id,
    })
    .select("id, po_number")
    .single();

  if (poError) {
    throw new Error(friendlyDbError(poError, "Failed to generate purchase order."));
  }

  // 4. Generate Purchase Order items from quote (cost basis)
  const poItems = ((quote.items || []) as unknown as {
    unit_price: number;
    rfq_item: { material_id: string; quantity: number; unit: string };
  }[]).map((item) => ({
    purchase_order_id: po.id,
    material_id: item.rfq_item.material_id,
    quantity: item.rfq_item.quantity,
    unit: item.rfq_item.unit,
    unit_price: item.unit_price,
    line_total: Number(item.rfq_item.quantity) * Number(item.unit_price),
  }));

  if (poItems.length > 0) {
    const { error: poItemsError } = await supabase
      .from("purchase_order_items")
      .insert(poItems);

    if (poItemsError) {
      throw new Error(friendlyDbError(poItemsError, "Failed to add purchase order items."));
    }
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true, poId: po.id, poNumber: po.po_number };
}
/**
 * Action: Update Purchase Order status (approved, in_transit, delivered, cancelled)
 */
const PO_STATUS_TRANSITIONS: Record<PurchaseOrderStatus, PurchaseOrderStatus[]> = {
  pending: ["approved", "cancelled"],
  approved: ["in_transit", "delivered", "cancelled"],
  in_transit: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export async function updatePurchaseOrderStatus(
  projectId: string,
  poId: string,
  status: PurchaseOrderStatus
) {
  const { supabase } = await getOwnerContext(projectId);

  const { data: po, error: fetchError } = await supabase
    .from("purchase_orders")
    .select("status")
    .eq("id", poId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (fetchError || !po) {
    throw new Error("Purchase order not found in this project.");
  }

  const current = po.status as PurchaseOrderStatus;
  if (current === status) {
    return { success: true };
  }

  if (!(PO_STATUS_TRANSITIONS[current] ?? []).includes(status)) {
    throw new Error(`Cannot change purchase order status from '${current}' to '${status}'.`);
  }

  const { data: updated, error } = await supabase
    .from("purchase_orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", poId)
    .eq("project_id", projectId)
    .eq("status", current)
    .select("id");

  if (error) {
    throw new Error(friendlyDbError(error, "Failed to update purchase order."));
  }

  if (!updated || updated.length === 0) {
    throw new Error("Purchase order status changed by someone else. Please refresh and try again.");
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true };
}

/**
 * Recompute grn_status + invoice_status rollups for a Purchase Order from its
 * GRN items and vendor invoice amounts.
 */
async function syncPurchaseOrderStatuses(projectId: string, poId: string) {
  const { supabase } = await getOwnerContext(projectId);

  const { data: poItems } = await supabase
    .from("purchase_order_items")
    .select("quantity, goods:grn_items(good_quantity)")
    .eq("purchase_order_id", poId);

  const ordered = (poItems || []).reduce((s, i) => s + Number(i.quantity || 0), 0);
  const received = (poItems || []).reduce(
    (s, i) => s + (i.goods || []).reduce((a, g) => a + Number(g.good_quantity || 0), 0),
    0
  );

  const grn_status: PoGrnStatus =
    ordered <= 0
      ? "not_received"
      : received >= ordered
        ? "received"
        : received > 0
          ? "partially_received"
          : "not_received";

  const { data: poRow } = await supabase
    .from("purchase_orders")
    .select("total_amount")
    .eq("id", poId)
    .single();
  const poTotal = Number(poRow?.total_amount) || 0;

  const { data: invoices } = await supabase
    .from("vendor_invoices")
    .select("paid_amount")
    .eq("purchase_order_id", poId);

  const paid = (invoices || []).reduce((s, v) => s + Number(v.paid_amount || 0), 0);

  const invoice_status: PoInvoiceStatus =
    poTotal <= 0
      ? "unpaid"
      : paid >= poTotal
        ? "paid"
        : paid > 0
          ? "partially_paid"
          : "unpaid";

  await supabase
    .from("purchase_orders")
    .update({ grn_status, invoice_status, updated_at: new Date().toISOString() })
    .eq("id", poId);
}

/**
 * Action: Record Goods Receipt Note (GRN). Builder enters only the quantity
 * received in good condition; shortfalls are returned/received later via
 * separate GRNs.
 */
export async function recordGoodsReceipt(
  projectId: string,
  input: {
    purchaseOrderId: string;
    receivedDate: string;
    notes?: string | null;
    items: {
      purchaseOrderItemId: string;
      receivedQuantity: number;
      remarks?: string | null;
    }[];
  }
) {
  const { supabase, user } = await getOwnerContext(projectId);

  if (!input.items || input.items.length === 0) {
    throw new Error("GRN must include received items.");
  }

  const { data: grnPo } = await supabase
    .from("purchase_orders")
    .select("id")
    .eq("id", input.purchaseOrderId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!grnPo) {
    throw new Error("Purchase order not found in this project.");
  }

  // Guard: received quantity cannot exceed what's still outstanding on the PO item
  for (const item of input.items) {
    const qty = Number(item.receivedQuantity);
    if (!qty || qty <= 0) continue;

    const { data: poiRow } = await supabase
      .from("purchase_order_items")
      .select("quantity, material_id")
      .eq("id", item.purchaseOrderItemId)
      .eq("purchase_order_id", input.purchaseOrderId)
      .maybeSingle();

    if (!poiRow) {
      throw new Error("Received item does not belong to this purchase order.");
    }

    const ordered = Number(poiRow?.quantity) || 0;
    const { data: grnForItem } = await supabase
      .from("grn_items")
      .select("good_quantity")
      .eq("purchase_order_item_id", item.purchaseOrderItemId);
    const alreadyReceived = (grnForItem || []).reduce(
      (s, g) => s + Number(g.good_quantity || 0),
      0
    );
    const remaining = Math.max(ordered - alreadyReceived, 0);

    if (remaining <= 0) {
      throw new Error(`This PO item is already fully received (${alreadyReceived}/${ordered}).`);
    }
    if (qty > remaining) {
      throw new Error(
        `Only ${remaining} can still be received for this item (already recorded ${alreadyReceived} of ${ordered}).`
      );
    }
  }

  // 1. Insert GRN header
  const { data: grn, error: grnError } = await supabase
    .from("goods_receipt_notes")
    .insert({
      purchase_order_id: input.purchaseOrderId,
      received_date: input.receivedDate,
      status: "completed",
      notes: input.notes || null,
      received_by: user.id,
    })
    .select("id, grn_number")
    .single();

  if (grnError) {
    throw new Error(friendlyDbError(grnError, "Failed to create GRN."));
  }

  // 2. Insert GRN items
  const grnItems = input.items
    .filter((item) => Number(item.receivedQuantity) > 0)
    .map((item) => ({
      grn_id: grn.id,
      purchase_order_item_id: item.purchaseOrderItemId,
      good_quantity: Number(item.receivedQuantity),
      remarks: item.remarks || null,
    }));

  const { error: itemsError } = await supabase
    .from("grn_items")
    .insert(grnItems);
    if (itemsError) {
        console.error("GRN ITEMS INSERT ERROR:", itemsError);

  throw new Error("Failed to add GRN items.");
}

  if (itemsError) {
    throw new Error(friendlyDbError(itemsError, "Failed to add GRN items."));
  }

  await syncPurchaseOrderStatuses(projectId, input.purchaseOrderId);

  // Goods received => PO is delivered automatically (no manual status step).
  await supabase
    .from("purchase_orders")
    .update({ status: "delivered", updated_at: new Date().toISOString() })
    .eq("id", input.purchaseOrderId)
    .eq("project_id", projectId);

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true, grnId: grn.id, grnNumber: grn.grn_number };
}

/**
 * Action: Record Vendor Invoice against Purchase Order
 */
export async function recordVendorInvoice(
  projectId: string,
  input: {
    purchaseOrderId: string;
    vendorId: string;
    invoiceNumber?: string;
    autoInvoiceNumber?: boolean;
    invoiceDate: string;
    amount?: number;
    paidAmount?: number;
    dueDate?: string | null;
    notes?: string | null;
  }
) {
const { supabase, organizationId, user } =
  await getOwnerContext(projectId);
  const { data: poRow } = await supabase
    .from("purchase_orders")
    .select("total_amount")
    .eq("id", input.purchaseOrderId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!poRow) {
    throw new Error("Purchase order not found in this project.");
  }

  const { data: vendorRow } = await supabase
    .from("vendors")
    .select("id, name")
    .eq("id", input.vendorId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (!vendorRow) {
    throw new Error("Vendor not found in your organization.");
  }

  // Auto-generate a unique invoice number atomically via the DB sequence
  let invoiceNumber = input.invoiceNumber?.trim() || "";
  if (!invoiceNumber && input.autoInvoiceNumber) {
    const { data: generated, error: numError } = await supabase.rpc(
      "next_sequence_number",
      { p_org_id: organizationId, p_type: "invoice" }
    );

    if (numError || !generated) {
      throw new Error("Unable to generate an invoice number. Please try again.");
    }

    invoiceNumber = generated as string;
  }

  // Vendor bills for the full value of the goods; default the invoice amount to
  // the PO total when it isn't supplied from the UI.
  let invoiceAmount = Number(input.amount);
  if (!invoiceAmount || invoiceAmount <= 0) {
    invoiceAmount = Number(poRow.total_amount) || 0;
  }

  if (invoiceAmount <= 0) {
    throw new Error("Unable to determine the invoice amount for this Purchase Order.");
  }

  const paidAmount = Math.max(0, Number(input.paidAmount) || 0);
  if (paidAmount > invoiceAmount) {
    throw new Error(
      `Payment of ₹${paidAmount.toLocaleString("en-IN")} exceeds the invoice amount ` +
        `of ₹${invoiceAmount.toLocaleString("en-IN")}.`
    );
  }

  const { data: invoice, error } = await supabase
    .from("vendor_invoices")
    .insert({
      purchase_order_id: input.purchaseOrderId,
      vendor_id: input.vendorId,
      invoice_number: invoiceNumber,
      invoice_date: input.invoiceDate,
      amount: invoiceAmount,
      paid_amount: paidAmount,
      due_date: input.dueDate || null,
      notes: input.notes || null,
      status: "unpaid",
    })
    .select("id, invoice_number")
    .single();

  if (error) {
    throw new Error(friendlyDbError(error, "Failed to record invoice."));
  }
  if (paidAmount > 0) {
  const { error: paymentError } = await supabase
    .from("vendor_payments")
    .insert({
      vendor_id: input.vendorId,
      vendor_invoice_id: invoice.id,
      purchase_order_id: input.purchaseOrderId,
      payment_date: input.invoiceDate,
      amount: paidAmount,
      payment_method: "Invoice Entry",
      reference_number: `PAY-${invoice.id.replace(/-/g, "").slice(0, 12).toUpperCase()}`,
      notes: `Initial payment recorded with invoice ${invoice.invoice_number}`,
      created_by: user.id,
    });

  if (paymentError) {
    throw new Error(
      friendlyDbError(paymentError, "Failed to record vendor payment.")
    );
  }
}

  await syncPurchaseOrderStatuses(projectId, input.purchaseOrderId);

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true, invoiceId: invoice.id };
}

/**
 * Action: Create Vendor in Organization Directory
 */
export async function createVendor(
  projectId: string,
  input: {
    name: string;
    category?: string | null;
    contactPerson?: string | null;
    contactEmail?: string | null;
    contactPhone?: string | null;
    gstin?: string | null;
    rating?: number | null;
  }
) {
const { supabase, organizationId, user } =
  await getOwnerContext(projectId);
  const { data: vendor, error } = await supabase
    .from("vendors")
    .insert({
      organization_id: organizationId,
      name: input.name,
      category: input.category || null,
      contact_person: input.contactPerson || null,
      contact_email: input.contactEmail || null,
      contact_phone: input.contactPhone || null,
      gstin: input.gstin || null,
      rating: input.rating !== undefined && input.rating !== null ? Number(input.rating) : null,
      status: "active",
    })
    .select("id, name")
    .single();

  if (error) {
    throw new Error(friendlyDbError(error, "Failed to create vendor."));
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true, vendorId: vendor.id };
}

/**
 * Action: Create a reusable Material in the Organization Master Catalog
 */
export async function createMaterialAction(
  projectId: string,
  input: {
    name: string;
    unitOfMeasure: string;
    category?: string | null;
    description?: string | null;
    preferredVendorId?: string | null;
  }
) {
const { supabase, organizationId, user } =
  await getOwnerContext(projectId);
  const name = input.name.trim();
  const unitOfMeasure = input.unitOfMeasure.trim();
  const category = input.category?.trim() || "General Construction";

  if (!name) {
    throw new Error("Material name is required.");
  }
  if (!unitOfMeasure) {
    throw new Error("Unit of measure is required.");
  }

  // Generate material code atomically via the DB sequence
  const { data: itemCode, error: codeError } = await supabase.rpc(
    "generate_material_code",
    { p_organization_id: organizationId }
  );

  if (codeError || !itemCode) {
    throw new Error("Unable to generate a material code. Please try again.");
  }

  const { data: newMaterial, error: insertError } = await supabase
    .from("materials")
    .insert({
      organization_id: organizationId,
      item_code: itemCode,
      name,
      category,
      unit_of_measure: unitOfMeasure,
      description: input.description?.trim() || null,
      preferred_vendor_id: input.preferredVendorId?.trim() ? input.preferredVendorId : null,
      is_active: true,
    })
    .select(
      `id, item_code, name, category, unit_of_measure, standard_unit_cost, description, preferred_vendor_id,
       preferred_vendor:vendors(id, name, category)`
    )
    .single();

  if (insertError) {
    throw new Error(friendlyDbError(insertError, "Failed to create material."));
  }

  const rawVendor = Array.isArray(newMaterial.preferred_vendor)
    ? newMaterial.preferred_vendor[0]
    : newMaterial.preferred_vendor;
  const material: Material = {
    id: newMaterial.id,
    organization_id: organizationId,
    item_code: newMaterial.item_code,
    name: newMaterial.name,
    category: newMaterial.category ?? null,
    unit_of_measure: newMaterial.unit_of_measure,
    standard_unit_cost: newMaterial.standard_unit_cost ?? null,
    description: newMaterial.description ?? null,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    preferred_vendor_id: newMaterial.preferred_vendor_id ?? null,
    preferred_vendor: rawVendor ?? null,
  };

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true, material };
}

/**
 * Action: Update a Material in the Organization Master Catalog
 */
export async function updateMaterialAction(
  projectId: string,
  materialId: string,
  input: {
    name: string;
    unitOfMeasure: string;
    category?: string | null;
    description?: string | null;
    preferredVendorId?: string | null;
    isActive?: boolean;
  }
) {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  const name = input.name.trim();
  const unitOfMeasure = input.unitOfMeasure.trim();

  if (!name) {
    throw new Error("Material name is required.");
  }
  if (!unitOfMeasure) {
    throw new Error("Unit of measure is required.");
  }

  const { error } = await supabase
    .from("materials")
    .update({
      name,
      unit_of_measure: unitOfMeasure,
      category: input.category?.trim() || "General Construction",
      description: input.description?.trim() || null,
      preferred_vendor_id: input.preferredVendorId?.trim() ? input.preferredVendorId : null,
      is_active: input.isActive ?? true,
    })
    .eq("id", materialId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(friendlyDbError(error, "Failed to update material."));
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true };
}

/**
 * Action: Soft-delete (archive) a Material so it no longer appears in new requests.
 * Keeps historical MRs/POs that reference it intact.
 */
export async function deleteMaterialAction(projectId: string, materialId: string) {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  const { error } = await supabase
    .from("materials")
    .update({ is_active: false })
    .eq("id", materialId)
    .eq("organization_id", organizationId);

  if (error) {
    throw new Error(friendlyDbError(error, "Failed to delete material."));
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/procurement`);
  return { success: true };
}
