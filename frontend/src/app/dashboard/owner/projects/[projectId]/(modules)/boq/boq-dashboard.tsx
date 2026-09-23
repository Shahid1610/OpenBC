"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/error-banner";
import {
  IconPlus,
  IconCalculator,
  IconCheck,
  IconTrendingUp,
  IconCoin,
  IconEdit,
  IconTrash,
  IconRuler2,
  IconSearch,
  IconFilter,
  IconLayersLinked,
} from "@tabler/icons-react";
import { BoqItemDialog } from "./boq-item-dialog";
import { MeasurementLogDialog } from "./measurement-log-dialog";
import { deleteBoqItem, deleteMeasurementLog } from "./actions";
import type { BoqDashboardData, BoqItem, BoqMeasurementLog, BoqCategory } from "./types";

interface BoqDashboardProps {
  projectId: string;
  projectName: string;
  data: BoqDashboardData;
}

export function BoqDashboard({ projectId, projectName, data }: BoqDashboardProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<"items" | "history">("items");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Dialog states
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BoqItem | null>(null);

  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [loggingItem, setLoggingItem] = useState<BoqItem | null>(null);
  const [editingLog, setEditingLog] = useState<BoqMeasurementLog | null>(null);

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // 1. Calculate Summary Metrics
  const totalItems = data.items.length;
  const totalAgreedValue = data.items.reduce((acc, item) => acc + (item.agreed_amount || 0), 0);

  let itemsDoneCount = 0;
  let totalWorkMeasuredValue = 0;
  let progressSum = 0;

  for (const item of data.items) {
    const measured = item.current_progress?.measured_quantity_to_date || 0;
    const agreed = item.agreed_quantity || 1;
    const pct = (measured / agreed) * 100;

    if (measured >= agreed) {
      itemsDoneCount++;
    }

    progressSum += Math.min(100, Math.max(0, pct));
    totalWorkMeasuredValue += measured * item.rate;
  }

  const averageProgressPct = totalItems > 0 ? (progressSum / totalItems).toFixed(1) : "0.0";

  // 2. Filter BOQ items
  const filteredItems = data.items.filter((item) => {
    const matchesCategory = categoryFilter === "all" || item.category === categoryFilter;
    const matchesSearch =
      searchQuery === "" ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.item_number.toString().includes(searchQuery);
    return matchesCategory && matchesSearch;
  });

  // Handlers
  const handleOpenAddItem = () => {
    setEditingItem(null);
    setItemDialogOpen(true);
  };

  const handleOpenEditItem = (item: BoqItem) => {
    setEditingItem(item);
    setItemDialogOpen(true);
  };

  const handleDeleteItem = async (item: BoqItem) => {
    if (!confirm(`Are you sure you want to delete BOQ Item #${item.item_number} ("${item.description}")?`)) {
      return;
    }
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await deleteBoqItem(projectId, item.id);
      if (!res.success) {
        setActionError(res.error || "Failed to delete BOQ item.");
      } else {
        startTransition(() => {
          router.refresh();
        });
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenLogMeasurement = (item: BoqItem) => {
    setLoggingItem(item);
    setEditingLog(null);
    setLogDialogOpen(true);
  };

  const handleOpenEditLog = (log: BoqMeasurementLog) => {
    setLoggingItem(null);
    setEditingLog(log);
    setLogDialogOpen(true);
  };

  const handleDeleteLog = async (log: BoqMeasurementLog) => {
    if (!confirm("Are you sure you want to delete this measurement log?")) {
      return;
    }
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await deleteMeasurementLog(projectId, log.id);
      if (!res.success) {
        setActionError(res.error || "Failed to delete measurement log.");
      } else {
        startTransition(() => {
          router.refresh();
        });
      }
    } finally {
      setActionLoading(false);
    }
  };

  const refreshData = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const getCategoryBadgeClass = (category: BoqCategory) => {
    switch (category) {
      case "material":
        return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20";
      case "equipment":
        return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
      case "labour":
        return "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20";
      case "subcontractor":
        return "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20";
      default:
        return "bg-zinc-500/10 text-zinc-700 dark:text-zinc-400 border-zinc-500/20";
    }
  };

  return (
    <div className="space-y-6">
      {actionError && <ErrorBanner>{actionError}</ErrorBanner>}
      {/* 1. Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">BOQ &amp; Measurement</h1>
            <Badge variant="outline" className="text-[11px] font-normal">
              {projectName}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage bill of quantities, itemized rates, and cumulative site measurement progress.
          </p>
        </div>

        {data.isOwner && (
          <Button onClick={handleOpenAddItem} size="sm" className="gap-1.5 h-8 text-xs">
            <IconPlus className="h-3.5 w-3.5" />
            Add BOQ Item
          </Button>
        )}
      </div>

      {/* 2. Top Metric Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Total Agreed Value */}
        <Card className="p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Agreed Value</span>
            <IconCoin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-lg font-bold font-mono">
            ₹{totalAgreedValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">{totalItems} line item{totalItems === 1 ? "" : "s"} scheduled</p>
        </Card>

        {/* Items Done */}
        <Card className="p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Items Done</span>
            <IconCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 text-lg font-bold font-mono">
            {itemsDoneCount} <span className="text-xs font-normal text-muted-foreground">/ {totalItems}</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {totalItems > 0 ? ((itemsDoneCount / totalItems) * 100).toFixed(0) : 0}% items fully executed
          </p>
        </Card>

        {/* Average Progress */}
        <Card className="p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Average Progress</span>
            <IconTrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="mt-2 text-lg font-bold font-mono">{averageProgressPct}%</div>
          <div className="w-full bg-muted rounded-full h-1.5 mt-1.5 overflow-hidden">
            <div
              className="bg-indigo-600 dark:bg-indigo-400 h-1.5 rounded-full transition-all"
              style={{ width: `${Math.min(100, parseFloat(averageProgressPct))}%` }}
            />
          </div>
        </Card>

        {/* Total Work Measured */}
        <Card className="p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Work Measured Value</span>
            <IconCalculator className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 text-lg font-bold font-mono">
            ₹{totalWorkMeasuredValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {totalAgreedValue > 0 ? ((totalWorkMeasuredValue / totalAgreedValue) * 100).toFixed(1) : "0.0"}% of contract value
          </p>
        </Card>
      </div>

      {/* 3. Tab Navigation */}
      <div className="flex items-center gap-2 border-b dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setActiveTab("items")}
          className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "items"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Bill of Quantities ({data.items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`pb-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === "history"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Measurement Logs ({data.logs.length})
        </button>
      </div>

      {/* TAB 1: Bill of Quantities */}
      {activeTab === "items" && (
        <div className="space-y-3">
          {/* Controls: Filter & Search */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <div className="relative w-48 sm:w-64">
                <IconSearch className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search item # or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="flex items-center gap-1">
                <IconFilter className="h-3.5 w-3.5 text-muted-foreground" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-8 rounded-md border border-input bg-transparent px-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  <option value="all">All Categories</option>
                  <option value="material">Material</option>
                  <option value="equipment">Equipment</option>
                  <option value="labour">Labour</option>
                  <option value="subcontractor">Subcontractor</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <span className="text-xs text-muted-foreground">
              Showing {filteredItems.length} of {data.items.length} items
            </span>
          </div>

          {/* Table */}
          {filteredItems.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconCalculator className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No BOQ items found.</p>
              {data.isOwner && (
                <p className="text-xs text-muted-foreground mt-1">
                  Click &quot;Add BOQ Item&quot; to schedule your project contract lines.
                </p>
              )}
            </Card>
          ) : (
            <div className="rounded-lg border overflow-x-auto dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left font-medium">Item #</th>
                    <th className="p-3 text-left font-medium">Description</th>
                    <th className="p-3 text-left font-medium">Category</th>
                    <th className="p-3 text-left font-medium">Phase</th>
                    <th className="p-3 text-right font-medium">Agreed Qty</th>
                    <th className="p-3 text-right font-medium">Rate</th>
                    <th className="p-3 text-right font-medium">Amount</th>
                    <th className="p-3 text-right font-medium">Measured To Date</th>
                    <th className="p-3 text-left font-medium min-w-[120px]">Progress</th>
                    <th className="p-3 text-center font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredItems.map((item) => {
                    const measured = item.current_progress?.measured_quantity_to_date || 0;
                    const pct = ((measured / item.agreed_quantity) * 100).toFixed(1);
                    const isDone = measured >= item.agreed_quantity;

                    return (
                      <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                        <td className="p-3 font-mono font-medium">{item.item_number}</td>
                        <td className="p-3">
                          <div className="font-medium text-foreground">{item.description}</div>
                          {item.material && (
                            <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                              <span className="font-mono">{item.material.item_code}</span>
                              <span>•</span>
                              <span>{item.material.name}</span>
                            </div>
                          )}
                          {item.linked_mr_count !== undefined && item.linked_mr_count > 0 && (
                            <div className="mt-1">
                              <Badge variant="outline" className="text-[9px] py-0 px-1 font-normal gap-1">
                                <IconLayersLinked className="h-2.5 w-2.5" />
                                {item.linked_mr_count} MR linked
                              </Badge>
                            </div>
                          )}
                        </td>
                        <td className="p-3">
                          <Badge variant="outline" className={`text-[10px] uppercase font-semibold ${getCategoryBadgeClass(item.category)}`}>
                            {item.category}
                          </Badge>
                        </td>
                        <td className="p-3 text-muted-foreground">
                          {item.phase ? item.phase.name : <span className="text-zinc-400">—</span>}
                        </td>
                        <td className="p-3 text-right font-mono">
                          {item.agreed_quantity} <span className="text-muted-foreground text-[10px]">{item.unit}</span>
                        </td>
                        <td className="p-3 text-right font-mono">
                          ₹{item.rate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="p-3 text-right font-mono font-medium">
                          ₹{item.agreed_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="p-3 text-right font-mono">
                          <span className={isDone ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""}>
                            {measured}
                          </span>{" "}
                          <span className="text-muted-foreground text-[10px]">{item.unit}</span>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-between text-[11px] mb-1 font-mono">
                            <span className={isDone ? "text-emerald-600 dark:text-emerald-400 font-bold" : ""}>
                              {pct}%
                            </span>
                            {isDone && (
                              <span className="text-[9px] uppercase px-1 py-0.2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded font-semibold">
                                Done
                              </span>
                            )}
                          </div>
                          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-1.5 rounded-full transition-all ${
                                isDone ? "bg-emerald-500" : "bg-primary"
                              }`}
                              style={{ width: `${Math.min(100, parseFloat(pct))}%` }}
                            />
                          </div>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {/* Log Measurement button for staff/owner */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenLogMeasurement(item)}
                              className="h-7 text-[11px] gap-1 px-2"
                              title="Log Site Measurement"
                            >
                              <IconRuler2 className="h-3 w-3" />
                              <span className="hidden md:inline">Measure</span>
                            </Button>

                            {/* Owner controls */}
                            {data.isOwner && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleOpenEditItem(item)}
                                  className="h-7 w-7 p-0"
                                  title="Edit Item"
                                  disabled={actionLoading}
                                >
                                  <IconEdit className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteItem(item)}
                                  className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                  title="Delete Item"
                                  disabled={actionLoading}
                                >
                                  <IconTrash className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Measurement Logs */}
      {activeTab === "history" && (
        <div className="space-y-3">
          {data.logs.length === 0 ? (
            <Card className="p-8 text-center text-muted-foreground">
              <IconRuler2 className="mx-auto h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No measurement logs recorded yet.</p>
              <p className="text-xs text-muted-foreground mt-1">
                Go to the Bill of Quantities tab and click &quot;Measure&quot; on any item to log site progress.
              </p>
            </Card>
          ) : (
            <div className="rounded-lg border overflow-x-auto dark:border-zinc-800">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b dark:border-zinc-800">
                  <tr>
                    <th className="p-3 text-left font-medium">Date &amp; Time</th>
                    <th className="p-3 text-left font-medium">BOQ Item</th>
                    <th className="p-3 text-right font-medium">Measured Quantity To Date</th>
                    <th className="p-3 text-left font-medium">Note</th>
                    <th className="p-3 text-left font-medium">Logged By</th>
                    <th className="p-3 text-center font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {data.logs.map((log) => {
                    const isOwnLog = log.logged_by === data.currentUserId;
                    const canManage = isOwnLog || data.isOwner;

                    return (
                      <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                        <td className="p-3 font-mono text-muted-foreground whitespace-nowrap">
                          {new Date(log.logged_at).toLocaleString(undefined, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </td>
                        <td className="p-3">
                          {log.boq_item ? (
                            <div>
                              <span className="font-semibold text-foreground">
                                #{log.boq_item.item_number}
                              </span>{" "}
                              — {log.boq_item.description}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Item #{log.boq_item_id.slice(0, 8)}</span>
                          )}
                        </td>
                        <td className="p-3 text-right font-mono font-bold">
                          {log.measured_quantity_to_date}{" "}
                          <span className="text-muted-foreground text-[10px]">
                            {log.boq_item?.unit || "units"}
                          </span>
                        </td>
                        <td className="p-3 max-w-xs text-muted-foreground">
                          {log.note ? log.note : <span className="text-zinc-400">—</span>}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <div className="font-medium text-foreground">
                            {log.profile?.full_name || log.profile?.email || log.logged_by?.slice(0, 8) || "Unknown"}
                          </div>
                          {isOwnLog && (
                            <span className="text-[9px] bg-primary/10 text-primary px-1 py-0.2 rounded">
                              You
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          {canManage ? (
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenEditLog(log)}
                                className="h-7 w-7 p-0"
                                title="Edit Measurement"
                                disabled={actionLoading}
                              >
                                <IconEdit className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteLog(log)}
                                className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                                title="Delete Measurement"
                                disabled={actionLoading}
                              >
                                <IconTrash className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Item Dialog */}
      <BoqItemDialog
        isOpen={itemDialogOpen}
        onClose={() => setItemDialogOpen(false)}
        projectId={projectId}
        itemToEdit={editingItem}
        materials={data.materials}
        phases={data.phases}
        onSuccess={refreshData}
      />

      {/* Measurement Dialog */}
      <MeasurementLogDialog
        isOpen={logDialogOpen}
        onClose={() => setLogDialogOpen(false)}
        projectId={projectId}
        boqItem={loggingItem}
        logToEdit={editingLog}
        onSuccess={refreshData}
      />
    </div>
  );
}
