"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ErrorBanner } from "@/components/ui/error-banner";
import {
  STATUS_LABELS,
  STATUS_COLORS,
  CLIENT_RESPONSE_LABELS,
  formatCurrency,
  formatDays,
} from "./constants";
import {
  updateChangeOrder,
  sendChangeOrderToClient,
  cancelChangeOrder,
  getProjectClients,
} from "./actions";

interface ChangeOrderItem {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: string;
  cost_impact: number | null;
  schedule_impact_days: number | null;
  created_by: string | null;
  creator_name: string | null;
  client_id: string | null;
  client_name: string | null;
  client_response: string | null;
  responded_at: string | null;
  response_notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ClientOption {
  id: string;
  name: string;
}

interface ChangeOrderDetailDialogProps {
  order: ChangeOrderItem;
  projectId: string;
  onClose: () => void;
  onOrderUpdated: (updated: Partial<ChangeOrderItem> & { id: string }) => void;
}

export function ChangeOrderDetailDialog({
  order,
  projectId,
  onClose,
  onOrderUpdated,
}: ChangeOrderDetailDialogProps) {
  const [orderState, setOrderState] = useState(order);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(order.title);
  const [editDescription, setEditDescription] = useState(order.description ?? "");
  const [editCostImpact, setEditCostImpact] = useState(
    order.cost_impact?.toString() ?? ""
  );
  const [editScheduleImpactDays, setEditScheduleImpactDays] = useState(
    order.schedule_impact_days?.toString() ?? ""
  );
  const [editClientId, setEditClientId] = useState(order.client_id ?? "");
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [loadingClients, setLoadingClients] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDraft = orderState.status === "draft";
  const isPendingClient = orderState.status === "pending_client";
  const isApproved = orderState.status === "approved";
  const isRejected = orderState.status === "rejected";
  const isCancelled = orderState.status === "cancelled";
  const canEdit = isDraft;
  const canSendToClient = isDraft;
  const canCancel = isDraft || isPendingClient;
  const hasResponse = orderState.client_response !== null;

  function mergeUpdate(updated: Partial<ChangeOrderItem>) {
    setOrderState((prev) => ({ ...prev, ...updated }));
  }

  async function loadClients() {
    if (clients.length > 0) return;
    setLoadingClients(true);
    const result = await getProjectClients(projectId);
    if (result.success && result.clients) {
      setClients(result.clients);
    }
    setLoadingClients(false);
  }

  async function handleStartEdit() {
    await loadClients();
    setEditTitle(orderState.title);
    setEditDescription(orderState.description ?? "");
    setEditCostImpact(orderState.cost_impact?.toString() ?? "");
    setEditScheduleImpactDays(orderState.schedule_impact_days?.toString() ?? "");
    setEditClientId(orderState.client_id ?? "");
    setEditing(true);
  }

  async function handleSaveEdit() {
    setLoading(true);
    setError(null);

    const result = await updateChangeOrder(orderState.id, projectId, {
      title: editTitle,
      description: editDescription || null,
      cost_impact: editCostImpact ? Number(editCostImpact) : null,
      schedule_impact_days: editScheduleImpactDays
        ? Number(editScheduleImpactDays)
        : null,
      client_id: editClientId || null,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to update");
      return;
    }

    const selectedClient = clients.find((c) => c.id === editClientId) ?? null;

    const updatedFields = {
      title: editTitle.trim(),
      description: editDescription || null,
      cost_impact: editCostImpact ? Number(editCostImpact) : null,
      schedule_impact_days: editScheduleImpactDays
        ? Number(editScheduleImpactDays)
        : null,
      client_id: editClientId || null,
      client_name: selectedClient?.name ?? null,
    };

    mergeUpdate(updatedFields);
    setEditing(false);
    onOrderUpdated({ id: orderState.id, ...updatedFields });
  }

  async function handleSendToClient() {
    setLoading(true);
    setError(null);

    const result = await sendChangeOrderToClient(orderState.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to send to client");
      return;
    }

    mergeUpdate({ status: "pending_client" });
    onOrderUpdated({ id: orderState.id, status: "pending_client" });
  }

  async function handleCancel() {
    setLoading(true);
    setError(null);

    const result = await cancelChangeOrder(orderState.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to cancel");
      return;
    }

    mergeUpdate({ status: "cancelled" });
    onOrderUpdated({ id: orderState.id, status: "cancelled" });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      <div className="relative z-50 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border bg-background p-6 shadow-lg mx-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {editing ? (
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="text-lg font-semibold"
                />
              ) : (
                <h2 className="text-lg font-semibold truncate">
                  {orderState.title}
                </h2>
              )}
              <Badge
                variant="secondary"
                className={`text-xs shrink-0 ${STATUS_COLORS[orderState.status as keyof typeof STATUS_COLORS] ?? ""}`}
              >
                {STATUS_LABELS[orderState.status as keyof typeof STATUS_LABELS] ?? orderState.status}
              </Badge>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground shrink-0"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-5">
          {/* Status-specific banner */}
          {isPendingClient && !hasResponse && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-900/30 dark:bg-blue-950/20">
              <p className="text-sm text-blue-700 dark:text-blue-400">
                Awaiting client response...
              </p>
            </div>
          )}
          {isApproved && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900/30 dark:bg-emerald-950/20">
              <p className="text-sm text-emerald-700 dark:text-emerald-400">
                This change order has been approved.
              </p>
            </div>
          )}
          {isRejected && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900/30 dark:bg-red-950/20">
              <p className="text-sm text-red-700 dark:text-red-400">
                This change order has been rejected.
              </p>
            </div>
          )}
          {isCancelled && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/30 dark:bg-amber-950/20">
              <p className="text-sm text-amber-700 dark:text-amber-400">
                This change order has been cancelled.
              </p>
            </div>
          )}

          {/* Change order info */}
          <div className="space-y-3">
            {editing ? (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Description
                  </label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    rows={3}
                    className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Client
                  </label>
                  {loadingClients ? (
                    <p className="text-sm text-muted-foreground">
                      Loading clients...
                    </p>
                  ) : clients.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No clients assigned to this project yet.
                    </p>
                  ) : (
                    <select
                      value={editClientId}
                      onChange={(e) => setEditClientId(e.target.value)}
                      className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      <option value="">Select a client</option>
                      {clients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Cost Impact ($)
                    </label>
                    <Input
                      type="number"
                      value={editCostImpact}
                      onChange={(e) => setEditCostImpact(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Schedule Impact (days)
                    </label>
                    <Input
                      type="number"
                      value={editScheduleImpactDays}
                      onChange={(e) => setEditScheduleImpactDays(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                {orderState.description && (
                  <p className="text-sm text-muted-foreground">
                    {orderState.description}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                  <div>
                    <span className="font-medium">Cost Impact:</span>{" "}
                    {orderState.cost_impact !== null ? (
                      <span
                        className={
                          orderState.cost_impact > 0
                            ? "text-amber-600"
                            : orderState.cost_impact < 0
                              ? "text-emerald-600"
                              : ""
                        }
                      >
                        {formatCurrency(orderState.cost_impact)}
                      </span>
                    ) : (
                      "Not specified"
                    )}
                  </div>
                  <div>
                    <span className="font-medium">Schedule Impact:</span>{" "}
                    {orderState.schedule_impact_days !== null ? (
                      <span
                        className={
                          orderState.schedule_impact_days > 0
                            ? "text-amber-600"
                            : orderState.schedule_impact_days < 0
                              ? "text-emerald-600"
                              : ""
                        }
                      >
                        {formatDays(orderState.schedule_impact_days)}
                      </span>
                    ) : (
                      "Not specified"
                    )}
                  </div>
                  {orderState.creator_name && (
                    <div>
                      <span className="font-medium">Created by:</span>{" "}
                      {orderState.creator_name}
                    </div>
                  )}
                  {orderState.client_name && (
                    <div>
                      <span className="font-medium">Client:</span>{" "}
                      {orderState.client_name}
                    </div>
                  )}
                  <div>
                    <span className="font-medium">Created:</span>{" "}
                    {new Date(orderState.created_at).toLocaleDateString(
                      "en-US",
                      { month: "short", day: "numeric", year: "numeric" }
                    )}
                  </div>
                  {orderState.updated_at !== orderState.created_at && (
                    <div>
                      <span className="font-medium">Updated:</span>{" "}
                      {new Date(orderState.updated_at).toLocaleDateString(
                        "en-US",
                        { month: "short", day: "numeric", year: "numeric" }
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Client response section */}
          {hasResponse && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Client Response</h3>
              <div className="rounded-lg border bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-2">
                <div className="flex items-center gap-3 text-sm">
                  <Badge
                    variant="secondary"
                    className={
                      orderState.client_response === "approved"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                        : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                    }
                  >
                    {CLIENT_RESPONSE_LABELS[orderState.client_response ?? ""] ?? orderState.client_response}
                  </Badge>
                  {orderState.responded_at && (
                    <span className="text-xs text-muted-foreground">
                      responded{" "}
                      {new Date(orderState.responded_at).toLocaleDateString(
                        "en-US",
                        { month: "long", day: "numeric", year: "numeric" }
                      )}
                    </span>
                  )}
                </div>
                {orderState.response_notes && (
                  <p className="text-sm text-muted-foreground">
                    {orderState.response_notes}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Error */}
          {error && <ErrorBanner>{error}</ErrorBanner>}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2 border-t">
            {editing ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveEdit}
                  disabled={loading || !editTitle.trim()}
                >
                  {loading ? "Saving..." : "Save"}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={onClose}>
                  Close
                </Button>
                {canEdit && (
                  <Button variant="outline" size="sm" onClick={handleStartEdit}>
                    Edit
                  </Button>
                )}
                {canSendToClient && (
                  <Button
                    size="sm"
                    onClick={handleSendToClient}
                    disabled={loading || !orderState.client_id}
                  >
                    Send to Client
                  </Button>
                )}
                {canCancel && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleCancel}
                    disabled={loading}
                  >
                    Cancel Order
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
