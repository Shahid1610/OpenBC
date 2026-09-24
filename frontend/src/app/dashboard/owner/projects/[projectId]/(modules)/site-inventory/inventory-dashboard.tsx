"use client";

import { useMemo, useState } from "react";
import {
  IconPackage,
  IconAlertTriangle,
  IconCurrencyRupee,
  IconTruckDelivery,
  // IconRotate, // Returns (commented pending full proof plan)
  IconBox,
  IconSearch,
  IconHistory,
  IconX,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AddStockDialog } from "./add-stock-dialog";
import { IssueStockDialog } from "./issue-stock-dialog";
// import { ReturnStockDialog } from "./return-stock-dialog"; // pending full proof plan
import type { SiteInventoryData, StockItem } from "./types";

interface InventoryDashboardProps {
  projectId: string;
  projectName: string;
  data: SiteInventoryData;
}

type Tab = "stock" | "returns" | "procurement";

type StockStatus = "in" | "low" | "out";

const TABS: { key: Tab; label: string; icon: typeof IconBox }[] = [
  { key: "stock", label: "Stock", icon: IconBox },
  // { key: "returns", label: "Returns", icon: IconRotate }, // pending full proof plan
  { key: "procurement", label: "From Procurement", icon: IconTruckDelivery },
];

// Indian currency formatting — lakh (`₹92.4L`) / crore (`₹1.25Cr`) notation.
function formatInr(value: number): string {
  if (value >= 1_00_00_000) {
    return `₹${(value / 1_00_00_000).toFixed(2)}Cr`;
  }
  if (value >= 1_00_000) {
    return `₹${(value / 1_00_000).toFixed(1)}L`;
  }
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function formatQuantity(value: number): string {
  return Number(value.toFixed(2)).toLocaleString("en-IN");
}

function getStockStatus(item: StockItem): StockStatus {
  if (item.quantityOnHand <= 0) return "out";
  if (item.quantityOnHand <= item.minimumStockLevel) return "low";
  return "in";
}

const STATUS_LABEL: Record<StockStatus, string> = {
  in: "In Stock",
  low: "Low Stock",
  out: "Out of Stock",
};

const STATUS_BADGE: Record<StockStatus, string> = {
  in: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400",
  low: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400",
  out: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400",
};

const TYPE_LABEL: Record<string, string> = {
  received: "Received",
  issued: "Issued",
  returned: "Returned",
};

export function InventoryDashboard({
  projectId,
  projectName,
  data,
}: InventoryDashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>("stock");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | StockStatus>("all");

  const [addOpen, setAddOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  // const [returnOpen, setReturnOpen] = useState(false); // pending full proof plan

  const [historyMaterialId, setHistoryMaterialId] = useState<string | null>(
    null
  );

  const categories = useMemo(
    () => Array.from(new Set(data.stockItems.map((item) => item.category))).sort(),
    [data.stockItems]
  );

  const filteredStock = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.stockItems.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q)) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter)
        return false;
      if (
        statusFilter !== "all" &&
        getStockStatus(item) !== statusFilter
      )
        return false;
      return true;
    });
  }, [data.stockItems, searchQuery, categoryFilter, statusFilter]);

  const historyForMaterial = historyMaterialId
    ? data.history.filter((row) => row.materialId === historyMaterialId)
    : [];

  const historyMaterial = historyMaterialId
    ? data.materials.find((m) => m.id === historyMaterialId)
    : null;

  const summaryCards = [
    {
      label: "Materials Tracked",
      value: String(data.summary.materialsTracked),
      icon: IconPackage,
      tint: "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400",
    },
    {
      label: "Low Stock",
      value: String(data.summary.lowStock),
      icon: IconAlertTriangle,
      tint: "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400",
    },
    {
      label: "Stock Value",
      value: formatInr(data.summary.stockValue),
      icon: IconCurrencyRupee,
      tint: "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400",
    },
    {
      label: "Procurement Deliveries",
      value: String(data.summary.procurementDeliveries),
      icon: IconTruckDelivery,
      tint: "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400",
    },
    // {
    //   label: "Returns",
    //   value: String(data.summary.returns),
    //   icon: IconRotate,
    //   tint: "bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400",
    // }, // pending full proof plan
  ];

  return (
    <div className="space-y-6">
      {/* ===========================================
          HEADER
      =========================================== */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
          <p className="text-sm text-muted-foreground">{projectName}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            onClick={() => setAddOpen(true)}
          >
            + Add Stock
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIssueOpen(true)}
          >
            − Issue Stock
          </Button>
          {/* Return Stock button — pending full proof plan
          <Button
            type="button"
            variant="outline"
            onClick={() => setReturnOpen(true)}
          >
            ↺ Return Stock
          </Button>
          */}
        </div>
      </div>

      {/* ===========================================
          SUMMARY CARDS
      =========================================== */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center gap-3 rounded-xl border bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${card.tint}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xl font-bold leading-tight">
                  {card.value}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {card.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ===========================================
          TABS
      =========================================== */}
      <div className="flex border-b dark:border-zinc-800">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                active
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ===========================================
          STOCK TAB
      =========================================== */}
      {activeTab === "stock" && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search material..."
                className="w-64 pl-9"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            >
              <option value="all">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | StockStatus)
              }
              className="rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            >
              <option value="all">All Status</option>
              <option value="in">In Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </select>
          </div>

          {/* Table */}
          {filteredStock.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No materials found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground dark:border-zinc-800">
                    <th className="px-4 py-3 font-medium">Material</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Current Stock</th>
                    <th className="px-4 py-3 font-medium">Unit</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Value</th>
                    <th className="px-4 py-3 font-medium">Last Delivery</th>
                    <th className="px-4 py-3 text-right font-medium">History</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStock.map((item) => {
                    const status = getStockStatus(item);
                    return (
                      <tr
                        key={item.materialId}
                        className="border-b last:border-0 dark:border-zinc-800"
                      >
                        <td className="px-4 py-3 font-medium">
                          {item.name}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-zinc-800 dark:text-slate-300">
                            {item.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {formatQuantity(item.quantityOnHand)}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {item.unit}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[status]}`}
                          >
                            {STATUS_LABEL[status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {formatInr(item.value)}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {item.lastDelivery ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryMaterialId(item.materialId)
                            }
                            className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"
                          >
                            <IconHistory className="h-4 w-4" />
                            History
                          </button>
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

      {/* ===========================================
          RETURNS TAB — pending full proof plan
      ===========================================
      {activeTab === "returns" && (
        <div className="space-y-4">
          <p className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600 dark:bg-zinc-800/60 dark:text-slate-300">
            Returned stock (e.g. unused / damaged / surplus material) is
            logged here and its quantity is added back to the main stock.
          </p>

          {data.returns.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No stock returned yet
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground dark:border-zinc-800">
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Material</th>
                    <th className="px-4 py-3 font-medium">Qty</th>
                    <th className="px-4 py-3 font-medium">Returned From</th>
                    <th className="px-4 py-3 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {data.returns.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b last:border-0 dark:border-zinc-800"
                    >
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.date}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {row.materialName}
                      </td>
                      <td className="px-4 py-3">
                        {formatQuantity(row.quantity)}{" "}
                        <span className="text-muted-foreground">
                          {row.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.returnedFrom ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.reason ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      =========================================== */}

      {/* ===========================================
          FROM PROCUREMENT TAB
      =========================================== */}
      {activeTab === "procurement" && (
        <div className="space-y-4">
          <p className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600 dark:bg-zinc-800/60 dark:text-slate-300">
            Materials received from the{" "}
            <strong className="font-semibold">Procurement</strong> module
            appear here automatically when goods are received against a
            Purchase Order (GRN). No manual entry needed.
          </p>

          {data.grnDeliveries.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No procurement deliveries recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground dark:border-zinc-800">
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">PO</th>
                    <th className="px-4 py-3 font-medium">Material</th>
                    <th className="px-4 py-3 font-medium">Qty</th>
                    <th className="px-4 py-3 font-medium">Received By</th>
                    <th className="px-4 py-3 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {data.grnDeliveries.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b last:border-0 dark:border-zinc-800"
                    >
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.date}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {row.poNumber}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {row.materialName}
                      </td>
                      <td className="px-4 py-3">
                        {formatQuantity(row.quantity)}{" "}
                        <span className="text-muted-foreground">
                          {row.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {row.receivedBy ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
                          Auto
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ===========================================
          ACTION MODALS
      =========================================== */}
      <AddStockDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        projectId={projectId}
        materials={data.materials}
      />
      <IssueStockDialog
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        projectId={projectId}
        materials={data.materials}
        stockItems={data.stockItems}
        boqMaterialLines={data.boqMaterialLines}
      />
      {/* ReturnStockDialog — pending full proof plan
      <ReturnStockDialog
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        projectId={projectId}
        materials={data.materials}
      />
      */}

      {/* ===========================================
          HISTORY MODAL
      =========================================== */}
      {historyMaterialId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setHistoryMaterialId(null)}
          />

          <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-lg dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b px-6 py-4 dark:border-zinc-800">
              <div>
                <h3 className="text-lg font-semibold">
                  {historyMaterial?.name ?? "Material"} — History
                </h3>
                <p className="text-xs text-muted-foreground">
                  {historyForMaterial.length} transaction
                  {historyForMaterial.length === 1 ? "" : "s"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryMaterialId(null)}
                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto px-6 py-5">
              {historyForMaterial.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No transactions for this material.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground dark:border-zinc-800">
                      <th className="px-2 py-2 font-medium">Date</th>
                      <th className="px-2 py-2 font-medium">Type</th>
                      <th className="px-2 py-2 font-medium">Qty</th>
                      <th className="px-2 py-2 font-medium">Price/Unit</th>
                      <th className="px-2 py-2 font-medium">Balance</th>
                      <th className="px-2 py-2 font-medium">Reference</th>
                      <th className="px-2 py-2 font-medium">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyForMaterial.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b last:border-0 dark:border-zinc-800"
                      >
                        <td className="px-2 py-2.5 text-muted-foreground">
                          {row.date}
                        </td>
                        <td className="px-2 py-2.5 capitalize">
                          {TYPE_LABEL[row.type] ?? row.type}
                        </td>
                        <td className="px-2 py-2.5">
                          {formatQuantity(row.quantity)}{" "}
                          <span className="text-muted-foreground">
                            {row.unit}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-2 py-2.5">
                          {row.unitCost != null
                            ? `₹${Number(row.unitCost.toFixed(2)).toLocaleString(
                                "en-IN"
                              )}`
                            : "—"}
                        </td>
                        <td className="px-2 py-2.5">
                          {formatQuantity(row.balanceAfter)}
                        </td>
                        <td className="px-2 py-2.5 text-muted-foreground">
                          {row.referenceNumber ?? "—"}
                        </td>
                        <td className="px-2 py-2.5 text-muted-foreground">
                          {row.notes ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}