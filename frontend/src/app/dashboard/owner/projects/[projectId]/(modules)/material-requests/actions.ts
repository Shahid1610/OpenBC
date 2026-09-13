"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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
    throw new Error(`Failed to verify organization membership: ${membershipError.message}`);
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
      throw new Error(`Failed to verify project: ${projectError.message}`);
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
      id, project_id, request_number, procurement_path, status, urgency, required_by, notes, requested_by, created_at, updated_at,
      items:material_request_items(
        id, material_request_id, material_id, quantity, unit,
        material:materials(id, item_code, name, category, unit_of_measure, standard_unit_cost)
      )
    `)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (mrError) {
    console.error("Error loading material requests:", mrError);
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
      items:rfq_items(
        id, rfq_id, material_id, quantity, unit,
        material:materials(id, item_code, name, category, unit_of_measure)
      ),
      invitations:rfq_vendor_invitations(
        id, rfq_id, vendor_id, status, invited_at,
        vendor:vendors(id, name, category, contact_person, contact_phone, contact_email)
      ),
      quotes:rfq_quotes!rfq_quotes_rfq_id_fkey(
        id, rfq_id, vendor_id, total_amount, valid_until, notes, submitted_at, entered_by,
        vendor:vendors(id, name, contact_person, contact_phone),
        items:rfq_quote_items(id, quote_id, rfq_item_id, unit_price, line_total)
      )
    `)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (rfqError) {
    console.error("Error loading RFQs:", rfqError);
  }

  // 3. Purchase Orders + items + vendor
  const { data: poData, error: poError } = await supabase
    .from("purchase_orders")
    .select(`
      id, project_id, vendor_id, po_number, source, material_request_id, rfq_id, rfq_quote_id, status, expected_delivery_date, total_amount, notes, created_by, created_at, updated_at,
      vendor:vendors(id, name, contact_person, contact_phone, contact_email),
      items:purchase_order_items(
        id, purchase_order_id, material_id, material_request_item_id, quantity, unit, unit_price, line_total,
        material:materials(id, item_code, name, unit_of_measure)
      )
    `)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (poError) {
    console.error("Error loading Purchase Orders:", poError);
  }

  // 4. Goods Receipt Notes + items
  const { data: grnData, error: grnError } = await supabase
    .from("goods_receipt_notes")
    .select(`
      id, purchase_order_id, grn_number, received_date, status, notes, received_by, created_at, updated_at,
      purchase_order:purchase_orders!inner(id, po_number, project_id),
      items:grn_items(
        id, grn_id, purchase_order_item_id, received_quantity, damaged_quantity, good_quantity, remarks,
        po_item:purchase_order_items(
          id, material_id, quantity, unit,
          material:materials(name, unit_of_measure)
        )
      )
    `)
    .eq("purchase_order.project_id", projectId)
    .order("created_at", { ascending: false });

  if (grnError) {
    console.error("Error loading GRNs:", grnError);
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
    console.error("Error loading vendor invoices:", viError);
  }

  // 6. Organization Vendors
  const { data: vendorData, error: vendorError } = await supabase
    .from("vendors")
    .select("id, organization_id, vendor_code, name, category, contact_person, contact_email, contact_phone, gstin, rating, status, created_at, updated_at")
    .eq("organization_id", organizationId)
    .order("name", { ascending: true });

  if (vendorError) {
    console.error("Error loading vendors:", vendorError);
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
    .select("id, organization_id, item_code, name, category, unit_of_measure, standard_unit_cost, description, is_active, created_at, updated_at")
    .eq("organization_id", organizationId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (materialError) {
    console.error("Error loading materials:", materialError);
  }

  return {
    materialRequests: enrichedMaterialRequests,
    rfqs: (rfqData || []) as unknown as Rfq[],
    purchaseOrders: (poData || []) as unknown as PurchaseOrder[],
    goodsReceiptNotes: (grnData || []) as unknown as GoodsReceiptNote[],
    vendorInvoices: (viData || []) as unknown as VendorInvoice[],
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
    items: { materialId: string; quantity: number; unit: string }[];
  }
) {
  const { supabase, user, isOwner, requesterType, userName, organizationId } =
    await getAuthContext(projectId);

  if (!input.items || input.items.length === 0) {
    throw new Error("At least one material item is required.");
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
      requested_by: user.id,
    })
    .select("id, request_number")
    .single();

  if (mrError) {
    throw new Error(`Failed to create material request: ${mrError.message}`);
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
    throw new Error(`Failed to add material request items: ${itemsError.message}`);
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

  // 4. If Builder & Full Sourcing, automatically create the linked RFQ
  // Note: Staff requests wait for approval before RFQ is created!
  let rfqId: string | null = null;
  let rfqNumber: string | null = null;

  if (isOwner && input.procurementPath === "full_sourcing") {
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

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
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
    "material-requests",
    "approve"
  );
  if (!allowed) {
    throw new Error("You do not have permission to approve or reject Material Requests.");
  }

  // Fetch the MR
  const { data: mr, error: fetchError } = await supabase
    .from("material_requests")
    .select(`
      id, project_id, request_number, procurement_path, status, urgency, required_by, notes,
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

  // Update status to approved
  const { error: updateError } = await supabase
    .from("material_requests")
    .update({ status: "approved", updated_at: new Date().toISOString() })
    .eq("id", requestId);

  if (updateError) {
    throw new Error(`Failed to approve material request: ${updateError.message}`);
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

  // If Full Sourcing, trigger linked RFQ creation if not existing yet
  if (mr.procurement_path === "full_sourcing") {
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

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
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
    "material-requests",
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

  // Update status to rejected
  const { error: updateError } = await supabase
    .from("material_requests")
    .update({ status: "rejected", updated_at: new Date().toISOString() })
    .eq("id", requestId);

  if (updateError) {
    throw new Error(`Failed to reject material request: ${updateError.message}`);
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

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true };
}

/**
 * Action: Update Material Request status (approve, reject, fulfill)
 */
export async function updateMaterialRequestStatus(
  projectId: string,
  requestId: string,
  status: MaterialRequestStatus,
  rejectionReason?: string
) {
  if (status === "approved") {
    return approveMaterialRequestAction(projectId, requestId);
  }
  if (status === "rejected") {
    return rejectMaterialRequestAction(
      projectId,
      requestId,
      rejectionReason || "Rejected by authorized approver"
    );
  }

  const { supabase } = await getOwnerContext(projectId);

  const { error } = await supabase
    .from("material_requests")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("project_id", projectId);

  if (error) {
    throw new Error(`Failed to update request status: ${error.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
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
    throw new Error(`Failed to create RFQ: ${rfqError.message}`);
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
    throw new Error(`Failed to add RFQ items: ${itemsError.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true, rfqId: rfq.id, rfqNumber: rfq.rfq_number };
}

/**
 * Action: Invite Vendors to RFQ
 */
export async function inviteVendorsToRfq(
  projectId: string,
  rfqId: string,
  vendorIds: string[]
) {
  const { supabase } = await getOwnerContext(projectId);

  if (!vendorIds || vendorIds.length === 0) {
    throw new Error("Select at least one vendor.");
  }

  const rows = vendorIds.map((vendorId) => ({
    rfq_id: rfqId,
    vendor_id: vendorId,
    status: "invited",
  }));

  const { error } = await supabase
    .from("rfq_vendor_invitations")
    .upsert(rows, { onConflict: "rfq_id,vendor_id" });

  if (error) {
    throw new Error(`Failed to invite vendors: ${error.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true };
}

/**
 * Action: Record Vendor Quote for an RFQ
 */
export async function recordRfqQuote(
  projectId: string,
  rfqId: string,
  vendorId: string,
  input: {
    validUntil?: string | null;
    notes?: string | null;
    items: { rfqItemId: string; unitPrice: number }[];
  }
) {
  const { supabase, user } = await getOwnerContext(projectId);

  if (!input.items || input.items.length === 0) {
    throw new Error("Quote must include item pricing.");
  }

  // 1. Insert Quote header
  const { data: quote, error: quoteError } = await supabase
    .from("rfq_quotes")
    .upsert(
      {
        rfq_id: rfqId,
        vendor_id: vendorId,
        valid_until: input.validUntil || null,
        notes: input.notes || null,
        entered_by: user.id,
      },
      { onConflict: "rfq_id,vendor_id" }
    )
    .select("id")
    .single();

  if (quoteError) {
    throw new Error(`Failed to record quote: ${quoteError.message}`);
  }

  // 2. Insert Quote items
  const quoteItems = input.items.map((item) => ({
    quote_id: quote.id,
    rfq_item_id: item.rfqItemId,
    unit_price: item.unitPrice,
    line_total: item.unitPrice, // Updated or handled by trigger
  }));

  const { error: itemsError } = await supabase
    .from("rfq_quote_items")
    .upsert(quoteItems, { onConflict: "quote_id,rfq_item_id" });

  if (itemsError) {
    throw new Error(`Failed to record quote items: ${itemsError.message}`);
  }

  // Update invitation status to 'quoted'
  await supabase
    .from("rfq_vendor_invitations")
    .update({ status: "quoted" })
    .eq("rfq_id", rfqId)
    .eq("vendor_id", vendorId);

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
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
        material:materials(id, item_code, name, category, unit_of_measure)
      ),
      invitations:rfq_vendor_invitations(
        id, rfq_id, vendor_id, status, invited_at,
        vendor:vendors(id, name, category, contact_person, contact_phone, contact_email)
      ),
      quotes:rfq_quotes!rfq_quotes_rfq_id_fkey(
        id, rfq_id, vendor_id, total_amount, valid_until, notes, submitted_at, entered_by,
        vendor:vendors(id, name, contact_person, contact_phone),
        items:rfq_quote_items(id, quote_id, rfq_item_id, unit_price, line_total)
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
      id, rfq_id, vendor_id, total_amount,
      rfq:rfqs!rfq_quotes_rfq_id_fkey(id, project_id, material_request_id),
      items:rfq_quote_items(
        id, rfq_item_id, unit_price, line_total,
        rfq_item:rfq_items(id, material_id, quantity, unit)
      )
    `)
    .eq("id", quoteId)
    .single();

  if (quoteError || !quote) {
    throw new Error(`Quote not found: ${quoteError?.message}`);
  }

  // 2. Set awarded_quote_id on RFQ and set status = 'awarded'
  const { error: rfqUpdateError } = await supabase
    .from("rfqs")
    .update({
      awarded_quote_id: quoteId,
      status: "awarded",
      updated_at: new Date().toISOString(),
    })
    .eq("id", rfqId);

  if (rfqUpdateError) {
    throw new Error(`Failed to award RFQ: ${rfqUpdateError.message}`);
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
      status: "pending",
      created_by: user.id,
    })
    .select("id, po_number")
    .single();

  if (poError) {
    throw new Error(`Failed to generate Purchase Order: ${poError.message}`);
  }

  // 4. Generate Purchase Order items from quote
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
      throw new Error(`Failed to add PO items: ${poItemsError.message}`);
    }
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true, poId: po.id, poNumber: po.po_number };
}

/**
 * Action: Create Direct Purchase Order (Simple Purchase)
 */
export async function createPurchaseOrder(
  projectId: string,
  input: {
    vendorId: string;
    materialRequestId?: string | null;
    expectedDeliveryDate?: string | null;
    notes?: string | null;
    items: {
      materialId: string;
      materialRequestItemId?: string | null;
      quantity: number;
      unit: string;
      unitPrice: number;
    }[];
  }
) {
  const { supabase, user } = await getOwnerContext(projectId);

  if (!input.items || input.items.length === 0) {
    throw new Error("At least one purchase order item is required.");
  }

  // 1. Insert PO Header
  const { data: po, error: poError } = await supabase
    .from("purchase_orders")
    .insert({
      project_id: projectId,
      vendor_id: input.vendorId,
      source: "direct",
      material_request_id: input.materialRequestId || null,
      status: "pending",
      expected_delivery_date: input.expectedDeliveryDate || null,
      notes: input.notes || null,
      created_by: user.id,
    })
    .select("id, po_number")
    .single();

  if (poError) {
    throw new Error(`Failed to create Purchase Order: ${poError.message}`);
  }

  // 2. Insert PO items
  const poItems = input.items.map((item) => ({
    purchase_order_id: po.id,
    material_id: item.materialId,
    material_request_item_id: item.materialRequestItemId || null,
    quantity: item.quantity,
    unit: item.unit,
    unit_price: item.unitPrice,
    line_total: Number(item.quantity) * Number(item.unitPrice),
  }));

  const { error: itemsError } = await supabase
    .from("purchase_order_items")
    .insert(poItems);

  if (itemsError) {
    throw new Error(`Failed to add PO items: ${itemsError.message}`);
  }

  // If linked to material request, update its status
  if (input.materialRequestId) {
    await supabase
      .from("material_requests")
      .update({ status: "fulfilled", updated_at: new Date().toISOString() })
      .eq("id", input.materialRequestId);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true, poId: po.id, poNumber: po.po_number };
}

/**
 * Action: Update Purchase Order status (approved, in_transit, delivered, cancelled)
 */
export async function updatePurchaseOrderStatus(
  projectId: string,
  poId: string,
  status: PurchaseOrderStatus
) {
  const { supabase } = await getOwnerContext(projectId);

  const { error } = await supabase
    .from("purchase_orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", poId)
    .eq("project_id", projectId);

  if (error) {
    throw new Error(`Failed to update Purchase Order: ${error.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true };
}

/**
 * Action: Record Goods Receipt Note (GRN) with Damaged vs Good Quantity Split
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
      damagedQuantity: number;
      remarks?: string | null;
    }[];
  }
) {
  const { supabase, user } = await getOwnerContext(projectId);

  if (!input.items || input.items.length === 0) {
    throw new Error("GRN must include received items.");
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
    throw new Error(`Failed to create GRN: ${grnError.message}`);
  }

  // 2. Insert GRN items (good_quantity is generated column)
  const grnItems = input.items.map((item) => ({
    grn_id: grn.id,
    purchase_order_item_id: item.purchaseOrderItemId,
    received_quantity: item.receivedQuantity,
    damaged_quantity: item.damagedQuantity,
    remarks: item.remarks || null,
  }));

  const { error: itemsError } = await supabase
    .from("grn_items")
    .insert(grnItems);

  if (itemsError) {
    throw new Error(`Failed to add GRN items: ${itemsError.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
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
    invoiceNumber: string;
    invoiceDate: string;
    amount: number;
    dueDate?: string | null;
    notes?: string | null;
  }
) {
  const { supabase } = await getOwnerContext(projectId);

  const { data: invoice, error } = await supabase
    .from("vendor_invoices")
    .insert({
      purchase_order_id: input.purchaseOrderId,
      vendor_id: input.vendorId,
      invoice_number: input.invoiceNumber,
      invoice_date: input.invoiceDate,
      amount: input.amount,
      due_date: input.dueDate || null,
      notes: input.notes || null,
      paid_amount: 0,
      status: "unpaid",
    })
    .select("id, invoice_number")
    .single();

  if (error) {
    throw new Error(`Failed to record invoice: ${error.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true, invoiceId: invoice.id };
}

/**
 * Action: Update Vendor Invoice Payment
 */
export async function recordInvoicePayment(
  projectId: string,
  invoiceId: string,
  paidAmount: number,
  status: InvoiceStatus
) {
  const { supabase } = await getOwnerContext(projectId);

  const { error } = await supabase
    .from("vendor_invoices")
    .update({
      paid_amount: paidAmount,
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", invoiceId);

  if (error) {
    throw new Error(`Failed to update invoice payment: ${error.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true };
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
  const { supabase, organizationId } = await getOwnerContext(projectId);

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
    throw new Error(`Failed to create vendor: ${error.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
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
    standardUnitCost?: number | null;
  }
) {
  const { supabase, organizationId } = await getOwnerContext(projectId);

  const name = input.name.trim();
  const unitOfMeasure = input.unitOfMeasure.trim();
  const category = input.category?.trim() || "General Construction";

  if (!name) {
    throw new Error("Material name is required.");
  }
  if (!unitOfMeasure) {
    throw new Error("Unit of measure is required.");
  }

  // Generate material code atomically or from count
  const { data: seqData, error: seqError } = await supabase
    .from("org_sequences")
    .select("current_value")
    .eq("organization_id", organizationId)
    .eq("sequence_type", "material")
    .maybeSingle();

  let nextVal = 1;
  if (!seqError && seqData) {
    nextVal = (seqData.current_value ?? 0) + 1;
    await supabase
      .from("org_sequences")
      .update({ current_value: nextVal })
      .eq("organization_id", organizationId)
      .eq("sequence_type", "material");
  } else {
    const { count } = await supabase
      .from("materials")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId);
    nextVal = (count ?? 0) + 1;
  }

  const itemCode = `MAT-${String(nextVal).padStart(4, "0")}`;

  const { data: newMaterial, error: insertError } = await supabase
    .from("materials")
    .insert({
      organization_id: organizationId,
      item_code: itemCode,
      name,
      category,
      unit_of_measure: unitOfMeasure,
      description: input.description?.trim() || null,
      standard_unit_cost:
        input.standardUnitCost !== undefined && input.standardUnitCost !== null
          ? Number(input.standardUnitCost)
          : null,
      is_active: true,
    })
    .select(
      "id, item_code, name, category, unit_of_measure, standard_unit_cost, description"
    )
    .single();

  if (insertError) {
    throw new Error(`Failed to create material: ${insertError.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return { success: true, material: newMaterial };
}

/**
 * Action: Create Simple Purchase Order directly from Material Request
 * 1-Step flow: Material Request -> Vendor -> Purchase Order with zero intermediate tender/RFQ
 */
export async function createSimplePurchaseOrder(
  projectId: string,
  input: {
    vendorId: string;
    requiredBy?: string | null;
    notes?: string | null;
    items: {
      materialId: string;
      quantity: number;
      unit: string;
      unitPrice?: number;
    }[];
  }
) {
  const { supabase, user, isOwner, userName, organizationId } = await getAuthContext(projectId);

  if (!isOwner) {
    throw new Error("Staff-created requests require approval before a Purchase Order can be issued.");
  }

  if (!input.vendorId) {
    throw new Error("Please select a vendor for simple purchase.");
  }
  if (!input.items || input.items.length === 0) {
    throw new Error("At least one material item is required.");
  }

  // 1. Insert Material Request Header (fulfilled immediately since PO is directly issued)
  const { data: mr, error: mrError } = await supabase
    .from("material_requests")
    .insert({
      project_id: projectId,
      procurement_path: "simple_purchase",
      status: "fulfilled",
      urgency: "medium",
      required_by: input.requiredBy || null,
      notes: input.notes || null,
      requested_by: user.id,
    })
    .select("id, request_number")
    .single();

  if (mrError) {
    throw new Error(`Failed to create material request: ${mrError.message}`);
  }

  // Record auto-approval in canonical audit_logs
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
      action: "Automatically approved upon creation by Builder (Simple Purchase)",
      timestamp: new Date().toISOString(),
    },
  });

  // 2. Insert Material Request Items
  const mrItemsPayload = input.items.map((item) => ({
    material_request_id: mr.id,
    material_id: item.materialId,
    quantity: item.quantity,
    unit: item.unit,
  }));

  const { data: insertedMrItems, error: mrItemsError } = await supabase
    .from("material_request_items")
    .insert(mrItemsPayload)
    .select("id, material_id");

  if (mrItemsError) {
    throw new Error(`Failed to add material request items: ${mrItemsError.message}`);
  }

  // 3. Insert Purchase Order directly
  const { data: po, error: poError } = await supabase
    .from("purchase_orders")
    .insert({
      project_id: projectId,
      vendor_id: input.vendorId,
      source: "direct",
      material_request_id: mr.id,
      status: "pending",
      expected_delivery_date: input.requiredBy || null,
      notes: input.notes || null,
      created_by: user.id,
    })
    .select("id, po_number")
    .single();

  if (poError) {
    throw new Error(`Failed to create Purchase Order: ${poError.message}`);
  }

  // 4. Map and insert Purchase Order Items
  const mrItemMap = new Map((insertedMrItems || []).map((it) => [it.material_id, it.id]));
  const poItemsPayload = input.items.map((item) => {
    const price = Number(item.unitPrice || 0);
    return {
      purchase_order_id: po.id,
      material_id: item.materialId,
      material_request_item_id: mrItemMap.get(item.materialId) || null,
      quantity: item.quantity,
      unit: item.unit,
      unit_price: price,
      line_total: Number(item.quantity) * price,
    };
  });

  const { error: poItemsError } = await supabase
    .from("purchase_order_items")
    .insert(poItemsPayload);

  if (poItemsError) {
    throw new Error(`Failed to add Purchase Order items: ${poItemsError.message}`);
  }

  revalidatePath(`/dashboard/owner/projects/${projectId}/material-requests`);
  return {
    success: true,
    mrId: mr.id,
    mrNumber: mr.request_number,
    poId: po.id,
    poNumber: po.po_number,
  };
}
