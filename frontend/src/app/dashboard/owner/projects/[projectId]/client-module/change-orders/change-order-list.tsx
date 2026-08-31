"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CHANGE_ORDER_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  formatCurrency,
  formatDays,
} from "./constants";
import { CreateChangeOrderDialog } from "./create-change-order-dialog";
import { ChangeOrderDetailDialog } from "./change-order-detail-dialog";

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

interface ChangeOrderListProps {
  projectId: string;
  initialOrders: ChangeOrderItem[];
}

export function ChangeOrderList({
  projectId,
  initialOrders,
}: ChangeOrderListProps) {
  const [orders, setOrders] = useState(initialOrders);
  const [filter, setFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<ChangeOrderItem | null>(null);

  const filteredOrders =
    filter === "all" ? orders : orders.filter((o) => o.status === filter);

  const statusCounts = CHANGE_ORDER_STATUSES.reduce(
    (acc, s) => {
      acc[s] = orders.filter((o) => o.status === s).length;
      return acc;
    },
    {} as Record<string, number>
  );

  function handleOrderCreated(newOrder: ChangeOrderItem) {
    setOrders((prev) => [newOrder, ...prev]);
    setCreateOpen(false);
  }

  function handleOrderUpdated(updated: Partial<ChangeOrderItem> & { id: string }) {
    setOrders((list) =>
      list.map((o) => (o.id === updated.id ? { ...o, ...updated } : o))
    );
    setDetailOrder(null);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setFilter("all")}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === "all"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
          >
            All ({orders.length})
          </button>
          {CHANGE_ORDER_STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === s
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {STATUS_LABELS[s]} ({statusCounts[s] ?? 0})
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          New Change Order
        </Button>
      </div>

      {/* Change order list */}
      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">
            {filter === "all"
              ? "No change orders yet. Create one to get started."
              : `No ${STATUS_LABELS[filter as keyof typeof STATUS_LABELS].toLowerCase()} change orders.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-accent/30"
            >
              {/* Main content */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium truncate">
                    {order.title}
                  </span>
                  <Badge
                    variant="secondary"
                    className={`text-xs shrink-0 ${STATUS_COLORS[order.status as keyof typeof STATUS_COLORS] ?? ""}`}
                  >
                    {STATUS_LABELS[order.status as keyof typeof STATUS_LABELS] ?? order.status}
                  </Badge>
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                  {order.cost_impact !== null && order.cost_impact !== 0 && (
                    <span
                      className={
                        order.cost_impact > 0
                          ? "text-amber-600"
                          : "text-emerald-600"
                      }
                    >
                      {formatCurrency(order.cost_impact)}
                    </span>
                  )}
                  {order.schedule_impact_days !== null &&
                    order.schedule_impact_days !== 0 && (
                      <span
                        className={
                          order.schedule_impact_days > 0
                            ? "text-amber-600"
                            : "text-emerald-600"
                        }
                      >
                        {formatDays(order.schedule_impact_days)}
                      </span>
                    )}
                  {order.creator_name && <span>by {order.creator_name}</span>}
                  {order.client_name && (
                    <span>Client: {order.client_name}</span>
                  )}
                  {order.client_response && (
                    <span
                      className={
                        order.client_response === "approved"
                          ? "text-emerald-600"
                          : "text-red-600"
                      }
                    >
                      {order.client_response === "approved"
                        ? "✓ Approved"
                        : "✗ Rejected"}
                    </span>
                  )}
                </div>
                {order.description && (
                  <p className="mt-1 text-xs text-muted-foreground/70 truncate max-w-lg">
                    {order.description}
                  </p>
                )}
              </div>

              {/* View button */}
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs shrink-0"
                onClick={() => setDetailOrder(order)}
              >
                View
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Create dialog */}
      <CreateChangeOrderDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projectId={projectId}
        onOrderCreated={handleOrderCreated}
      />

      {/* Detail dialog */}
      {detailOrder && (
        <ChangeOrderDetailDialog
          order={detailOrder}
          projectId={projectId}
          onClose={() => setDetailOrder(null)}
          onOrderUpdated={handleOrderUpdated}
        />
      )}
    </div>
  );
}
