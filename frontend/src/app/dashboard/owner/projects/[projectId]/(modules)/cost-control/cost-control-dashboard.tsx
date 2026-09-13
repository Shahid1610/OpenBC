"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  IconPlus,
  IconCalculator,
  IconCash,
  IconTrendingUp,
  IconTrendingDown,
  IconScale,
  IconSearch,
  IconFilter,
  IconCheck,
  IconInfoCircle,
  IconClock,
  IconFileSpreadsheet,
} from "@tabler/icons-react";
import { ManualSpendDialog } from "./manual-spend-dialog";
import type {
  CostControlDashboardData,
  CostSpendSource,
  BoqCategory,
} from "./types";

interface CostControlDashboardProps {
  projectId: string;
  projectName: string;
  data: CostControlDashboardData;
}

const SOURCE_LABELS: Record<CostSpendSource, { label: string; className: string }> = {
  manual: {
    label: "Manual Entry",
    className: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700",
  },
  procurement_grn: {
    label: "Procurement GRN",
    className: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  },
  attendance: {
    label: "Labour Attendance",
    className: "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800",
  },
  fuel_log: {
    label: "Fuel Log",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  },
  petty_cash: {
    label: "Petty Cash",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  },
};

const CATEGORY_COLORS: Record<BoqCategory, string> = {
  material: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800",
  equipment: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800",
  labour: "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800",
  subcontractor: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  contingency: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800",
  other: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700",
};

export function CostControlDashboard({
  projectId,
  projectName,
  data,
}: CostControlDashboardProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<"summary" | "ledger">("summary");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedSource, setSelectedSource] = useState<string>("all");
  const [spendDialogOpen, setSpendDialogOpen] = useState(false);
  const [preselectedItemId, setPreselectedItemId] = useState<string | null>(null);

  const {
    costSummaries,
    spendEntries,
    boqItems,
    paceCheck,
    isOwner,
  } = data;

  const handleRefresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const openSpendDialogForItem = (boqItemId: string) => {
    setPreselectedItemId(boqItemId);
    setSpendDialogOpen(true);
  };

  // Filter BOQ Cost Summary Lines
  const filteredSummaries = costSummaries.filter((summary) => {
    const item = summary.boq_item;
    const matchesSearch =
      searchQuery === "" ||
      item?.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item?.item_number.toString().includes(searchQuery);

    const matchesCategory =
      selectedCategory === "all" || item?.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Filter Spend Ledger Entries
  const filteredEntries = spendEntries.filter((entry) => {
    const matchesSearch =
      searchQuery === "" ||
      entry.note?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.boq_item?.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.boq_item?.item_number.toString().includes(searchQuery);

    const matchesSource =
      selectedSource === "all" || entry.source_type === selectedSource;

    return matchesSearch && matchesSource;
  });

  // Pace Check Badge Styling
  const getPaceBadge = () => {
    switch (paceCheck.paceStatus) {
      case "ahead_of_budget":
        return {
          label: "Ahead of Budget",
          badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300",
          icon: <IconTrendingUp className="h-3.5 w-3.5 text-emerald-600" />,
          description: `Work done progress (+${paceCheck.overallWorkDonePercent}%) exceeds budget spent (+${paceCheck.budgetSpentPercent}%).`,
        };
      case "on_track":
        return {
          label: "On Track",
          badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300",
          icon: <IconCheck className="h-3.5 w-3.5 text-blue-600" />,
          description: "Physical progress closely matches expenditure pace within ±2%.",
        };
      case "cost_overrun":
        return {
          label: "Cost Overrun Alert",
          badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300",
          icon: <IconTrendingDown className="h-3.5 w-3.5 text-rose-600" />,
          description: `Budget spent (${paceCheck.budgetSpentPercent}%) is pacing ahead of work completed (${paceCheck.overallWorkDonePercent}%).`,
        };
      default:
        return {
          label: "No Budget Set",
          badgeClass: "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-300",
          icon: <IconInfoCircle className="h-3.5 w-3.5 text-zinc-500" />,
          description: "No BOQ lines or budget figures defined for this project.",
        };
    }
  };

  const paceInfo = getPaceBadge();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <IconCash className="h-6 w-6 text-primary" />
            Project Cost Control
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {projectName} • Contract budget vs actual spend ledger and pace check
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isOwner && (
            <Button
              size="sm"
              onClick={() => {
                setPreselectedItemId(null);
                setSpendDialogOpen(true);
              }}
              disabled={boqItems.length === 0}
              className="h-8 text-xs font-medium gap-1.5"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Record Spend
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {/* Total Budget */}
        <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Total Budget</span>
            <IconCalculator className="h-3.5 w-3.5" />
          </div>
          <p className="text-base font-bold text-foreground">
            ₹{paceCheck.totalBudget.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <span className="text-[10px] text-muted-foreground">From BOQ contract items</span>
        </Card>

        {/* Total Actual Spend */}
        <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Total Actual Spend</span>
            <IconCash className="h-3.5 w-3.5" />
          </div>
          <p className="text-base font-bold text-foreground">
            ₹{paceCheck.totalActual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <span className="text-[10px] text-muted-foreground">Ledger spend to date</span>
        </Card>

        {/* Total Variance */}
        <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Budget Variance</span>
            <IconScale className="h-3.5 w-3.5" />
          </div>
          <p className={`text-base font-bold ${paceCheck.totalVariance >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
            ₹{paceCheck.totalVariance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <span className="text-[10px] text-muted-foreground">
            {paceCheck.totalVariance >= 0 ? "Under budget" : "Over budget"}
          </span>
        </Card>

        {/* Budget Spent % */}
        <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Budget Spent</span>
            <span className="text-[10px] font-semibold text-foreground">{paceCheck.budgetSpentPercent}%</span>
          </div>
          <div className="mt-1">
            <Progress
              value={Math.min(paceCheck.budgetSpentPercent, 100)}
              className="h-1.5"
            />
          </div>
          <span className="text-[10px] text-muted-foreground mt-1.5 block">
            {paceCheck.totalActual > paceCheck.totalBudget ? "Over 100% budget" : "Of agreed contract"}
          </span>
        </Card>

        {/* Work Done % */}
        <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Work Done</span>
            <span className="text-[10px] font-semibold text-foreground">{paceCheck.overallWorkDonePercent}%</span>
          </div>
          <div className="mt-1">
            <Progress
              value={Math.min(paceCheck.overallWorkDonePercent, 100)}
              className="h-1.5"
            />
          </div>
          <span className="text-[10px] text-muted-foreground mt-1.5 block">Avg measured completion</span>
        </Card>

        {/* Pace Check Status */}
        <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[11px] font-medium">Pace Check</span>
            {paceInfo.icon}
          </div>
          <Badge variant="outline" className={`text-[10px] font-semibold px-1.5 py-0.5 mt-0.5 ${paceInfo.badgeClass}`}>
            {paceInfo.label}
          </Badge>
          <p className="text-[10px] text-muted-foreground mt-1 line-clamp-1">
            Δ {paceCheck.paceDifference >= 0 ? `+${paceCheck.paceDifference}%` : `${paceCheck.paceDifference}%`}
          </p>
        </Card>
      </div>

      {/* Pace Explanation Alert */}
      {paceCheck.totalBudget > 0 && (
        <div className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-muted/40 px-3.5 py-2.5 text-xs dark:border-zinc-800">
          <IconInfoCircle className="h-4 w-4 shrink-0 text-primary" />
          <div className="flex-1 text-muted-foreground">
            <strong className="text-foreground">Pace Analysis: </strong>
            {paceInfo.description}
          </div>
        </div>
      )}

      {/* Tabs & Search Filter */}
      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b dark:border-zinc-800 pb-2">
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setActiveTab("summary");
                setSearchQuery("");
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                activeTab === "summary"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <IconFileSpreadsheet className="h-3.5 w-3.5" />
                BOQ Cost Summary ({costSummaries.length})
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab("ledger");
                setSearchQuery("");
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                activeTab === "ledger"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <IconClock className="h-3.5 w-3.5" />
                Spend Ledger ({spendEntries.length})
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-64">
              <IconSearch className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === "summary" ? "Search BOQ lines..." : "Search spend ledger..."}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Tab 1: BOQ Cost Summary */}
        {activeTab === "summary" && (
          <div className="space-y-3">
            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <span className="text-muted-foreground text-[11px] font-medium flex items-center gap-1 mr-1">
                <IconFilter className="h-3 w-3" /> Category:
              </span>
              {["all", "material", "labour", "equipment", "subcontractor", "contingency", "other"].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize transition-colors border ${
                    selectedCategory === cat
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent"
                      : "bg-background text-muted-foreground hover:bg-muted border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Table */}
            {filteredSummaries.length === 0 ? (
              <Card className="flex flex-col items-center justify-center p-8 text-center border-dashed border-zinc-200 dark:border-zinc-800">
                <IconCalculator className="h-10 w-10 text-muted-foreground mb-2" />
                <h3 className="text-sm font-semibold text-foreground">No BOQ Cost Lines Found</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  {boqItems.length === 0
                    ? "Establish project budget lines by adding items in the BOQ & Measurement module."
                    : "No BOQ lines match the current filter or search criteria."}
                </p>
              </Card>
            ) : (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-muted/60 text-[11px] text-muted-foreground font-medium border-b dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3">Item #</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Contract Qty & Rate</th>
                        <th className="py-2.5 px-3 text-right">Budget (₹)</th>
                        <th className="py-2.5 px-3 text-right">Actual Spend (₹)</th>
                        <th className="py-2.5 px-3 text-right">Variance (₹)</th>
                        <th className="py-2.5 px-3 text-center">Spent %</th>
                        <th className="py-2.5 px-3 text-center">Work Done %</th>
                        {isOwner && <th className="py-2.5 px-3 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 bg-background">
                      {filteredSummaries.map((summary) => {
                        const item = summary.boq_item;
                        const isOver = summary.actual > summary.budget && summary.budget > 0;
                        const isUnder = summary.actual <= summary.budget;

                        return (
                          <tr key={summary.boq_item_id} className="hover:bg-muted/40 transition-colors">
                            <td className="py-2.5 px-3 font-semibold text-foreground">
                              #{item?.item_number ?? "—"}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-foreground max-w-[220px] truncate" title={item?.description}>
                              {item?.description ?? "—"}
                            </td>
                            <td className="py-2.5 px-3">
                              {item?.category ? (
                                <Badge variant="outline" className={`text-[10px] capitalize px-1.5 py-0.5 ${CATEGORY_COLORS[item.category]}`}>
                                  {item.category}
                                </Badge>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground">
                              {item ? `${item.agreed_quantity.toLocaleString()} ${item.unit} @ ₹${item.rate.toLocaleString()}` : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                              ₹{summary.budget.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                              ₹{summary.actual.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className={`py-2.5 px-3 text-right font-semibold ${isUnder ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                              ₹{summary.variance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                isOver
                                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                  : summary.spent_percent >= 80
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              }`}>
                                {summary.spent_percent}%
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-medium text-foreground">
                              {summary.work_done_percent !== null && summary.work_done_percent !== undefined
                                ? `${summary.work_done_percent}%`
                                : "—"}
                            </td>
                            {isOwner && (
                              <td className="py-2.5 px-3 text-right">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openSpendDialogForItem(summary.boq_item_id)}
                                  className="h-7 text-[11px] px-2 gap-1 text-primary hover:text-primary"
                                >
                                  <IconPlus className="h-3 w-3" />
                                  Spend
                                </Button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Spend Ledger (Append-Only) */}
        {activeTab === "ledger" && (
          <div className="space-y-3">
            {/* Source Type Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <span className="text-muted-foreground text-[11px] font-medium flex items-center gap-1 mr-1">
                <IconFilter className="h-3 w-3" /> Source:
              </span>
              {["all", "manual", "procurement_grn", "attendance", "fuel_log", "petty_cash"].map((src) => (
                <button
                  key={src}
                  onClick={() => setSelectedSource(src)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium capitalize transition-colors border ${
                    selectedSource === src
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent"
                      : "bg-background text-muted-foreground hover:bg-muted border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  {src.replace("_", " ")}
                </button>
              ))}
            </div>

            {/* Ledger Audit Banner */}
            <div className="rounded-md border border-zinc-200 bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground flex items-center gap-2 dark:border-zinc-800">
              <IconInfoCircle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>
                <strong>Append-Only Audit Policy:</strong> Spend entries are immutable and cannot be updated or deleted. Signed entries with negative values represent approved accounting reversals or corrections.
              </span>
            </div>

            {/* Table */}
            {filteredEntries.length === 0 ? (
              <Card className="flex flex-col items-center justify-center p-8 text-center border-dashed border-zinc-200 dark:border-zinc-800">
                <IconCash className="h-10 w-10 text-muted-foreground mb-2" />
                <h3 className="text-sm font-semibold text-foreground">No Spend Entries Recorded</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  Spend records are posted automatically upon GRN fulfillment and direct worker attendance, or can be recorded manually using the &quot;Record Spend&quot; button.
                </p>
              </Card>
            ) : (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-muted/60 text-[11px] text-muted-foreground font-medium border-b dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Target BOQ Item</th>
                        <th className="py-2.5 px-3">Source Type</th>
                        <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                        <th className="py-2.5 px-3">Note / Reference</th>
                        <th className="py-2.5 px-3">Recorded By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 bg-background">
                      {filteredEntries.map((entry) => {
                        const isReversal = entry.amount < 0;
                        const sourceConfig = SOURCE_LABELS[entry.source_type] || {
                          label: entry.source_type,
                          className: "bg-zinc-100 text-zinc-700",
                        };

                        return (
                          <tr key={entry.id} className="hover:bg-muted/40 transition-colors">
                            <td className="py-2.5 px-3 font-medium text-foreground whitespace-nowrap">
                              {entry.entry_date}
                            </td>
                            <td className="py-2.5 px-3">
                              {entry.boq_item ? (
                                <span className="font-semibold text-foreground">
                                  #{entry.boq_item.item_number} — <span className="font-normal text-muted-foreground">{entry.boq_item.description}</span>
                                </span>
                              ) : (
                                <span className="text-muted-foreground italic">BOQ Item #{entry.boq_item_id.slice(0, 8)}</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0.5 ${sourceConfig.className}`}>
                                {sourceConfig.label}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <span className={`font-semibold ${isReversal ? "text-amber-600 dark:text-amber-400" : "text-foreground"}`}>
                                {isReversal ? `-₹${Math.abs(entry.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `₹${entry.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                              </span>
                              {isReversal && (
                                <Badge variant="outline" className="ml-1 text-[9px] bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 px-1 py-0">
                                  Reversal
                                </Badge>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground max-w-xs truncate" title={entry.note ?? ""}>
                              {entry.note || "—"}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                              {entry.recorder?.full_name || entry.recorder?.email || "System / Staff"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Manual Spend Dialog */}
      <ManualSpendDialog
        isOpen={spendDialogOpen}
        onClose={() => setSpendDialogOpen(false)}
        projectId={projectId}
        boqItems={boqItems}
        preselectedBoqItemId={preselectedItemId}
        onSuccess={handleRefresh}
      />
    </div>
  );
}
