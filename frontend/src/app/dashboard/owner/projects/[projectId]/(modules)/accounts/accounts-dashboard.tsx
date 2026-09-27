"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  IconFileSpreadsheet,
  IconChevronDown,
  IconChevronRight,
  IconWallet,
  IconReportMoney,
  IconArrowUpRight,
  IconDiscount,
  IconPackages,
  IconCoin,
  IconBadge,
} from "@tabler/icons-react";
import { ManualSpendDialog } from "./manual-spend-dialog";
import { ClientPaymentDialog } from "./client-payment-dialog";
import type {
  AccountsData,
  BoqItemKind,
  ClientPaymentMethod,
  CostSpendSource,
  HiddenSavingRow,
  ProfitSectionGroup,
} from "./types";

interface AccountsDashboardProps {
  projectId: string;
  projectName: string;
  data: AccountsData;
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
  petty_cash: {
    label: "Petty Cash",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
  },
};

const PROJECT_LEVEL_TITLES: Record<CostSpendSource, string> = {
  manual: "Manual Project Spend",
  procurement_grn: "Unallocated Procurement",
  attendance: "Unallocated Labour",
  petty_cash: "Petty Cash Expenses",
};

const METHOD_LABELS: Record<ClientPaymentMethod, string> = {
  bank_transfer: "Bank Transfer",
  cheque: "Cheque",
  cash: "Cash",
  upi: "UPI",
  other: "Other",
};

const SECTION_LABELS: Record<string, string> = {
  earthwork: "Earthwork",
  structural: "Structural",
  masonry: "Masonry",
  electrical: "Electrical",
  plumbing: "Plumbing",
};

const KIND_LABELS: Record<BoqItemKind, string> = {
  work: "Work",
  labour: "Labour",
  equipment_hire: "Equipment Hire",
  material: "Material",
};

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

const moneyColor = (value: number) =>
  value >= 0
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-rose-600 dark:text-rose-400";

const fmtDate = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : d.toISOString().slice(0, 10);
};

function ProfitBar({
  label,
  value,
  max,
  className,
  icon,
}: {
  label: string;
  value: number | null;
  max: number;
  className: string;
  icon: ReactNode;
}) {
  const width = value !== null && max > 0 ? Math.max(Math.min((value / max) * 100, 100), 0) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="w-28 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        {icon}
        {label}
      </span>
      <div className="flex-1 h-5 rounded bg-zinc-100 dark:bg-zinc-800/60 overflow-hidden">
        <div
          className={`h-full ${className} transition-all`}
          style={{ width: `${width}%` }}
          title={value !== null ? `₹${money(value)}` : undefined}
        />
      </div>
      <span className="w-28 text-right text-[11px] font-semibold text-foreground">
        {value !== null ? `₹${money(value)}` : "—"}
      </span>
    </div>
  );
}

export function AccountsDashboard({
  projectId,
  projectName,
  data,
}: AccountsDashboardProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<"overview" | "spend" | "payments">("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [selectedSource, setSelectedSource] = useState<string>("all");
  const [spendDialogOpen, setSpendDialogOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [preselectedItemId, setPreselectedItemId] = useState<string | null>(null);

  const {
    lines,
    sections,
    projectLevelSpend,
    hiddenSavings,
    linkedSavingsTotal,
    unallocatedSavingsTotal,
    poDiscountsTotal,
    totals,
    paceCheck,
    collections,
    clientPayments,
    spendEntries,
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

  const toggleSection = (sectionId: string) => {
    const next = new Set(collapsedSections);
    if (next.has(sectionId)) next.delete(sectionId);
    else next.add(sectionId);
    setCollapsedSections(next);
  };

  const q = searchQuery.toLowerCase().trim();

  const filteredSections: ProfitSectionGroup[] = q
    ? sections
        .map((group) => ({
          ...group,
          lines: group.lines.filter(
            (line) =>
              line.description?.toLowerCase().includes(q) ||
              String(line.item_number).includes(q)
          ),
        }))
        .filter((group) => group.lines.length > 0)
    : sections;

  const filteredEntries = spendEntries.filter((entry) => {
    const matchesSearch =
      !q ||
      (entry.note?.toLowerCase().includes(q) ?? false) ||
      (entry.item?.description.toLowerCase().includes(q) ?? false) ||
      (entry.item ? String(entry.item.item_number).includes(q) : false);
    const matchesSource =
      selectedSource === "all" || entry.source_type === selectedSource;
    return matchesSearch && matchesSource;
  });

  const maxBar = Math.max(
    totals.billed,
    totals.standard ?? 0,
    totals.spent,
    totals.net > 0 ? totals.net : 0
  );

  const totalUnallocated = projectLevelSpend.reduce((sum, p) => sum + p.amount, 0);

  const getPaceBadge = () => {
    switch (paceCheck.paceStatus) {
      case "ahead_of_budget":
        return {
          label: "Ahead of Budget",
          badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300",
          icon: <IconTrendingUp className="h-3.5 w-3.5 text-emerald-600" />,
          description: `Work done progress (+${paceCheck.overallWorkDonePercent}%) exceeds budget spent (${paceCheck.budgetSpentPercent}%).`,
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
            Cost &amp; Profit
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {projectName} • Billed vs cost vs actual spend, plus client collections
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
              disabled={lines.length === 0}
              className="h-8 text-xs font-medium gap-1.5"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Record Spend
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b dark:border-zinc-800 pb-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setActiveTab("overview");
              setSearchQuery("");
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === "overview"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <IconReportMoney className="h-3.5 w-3.5" />
              Overview
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab("spend");
              setSearchQuery("");
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === "spend"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <IconFileSpreadsheet className="h-3.5 w-3.5" />
              Spend ({spendEntries.length})
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab("payments");
              setSearchQuery("");
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === "payments"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <IconWallet className="h-3.5 w-3.5" />
              Payments ({clientPayments.length})
            </span>
          </button>
        </div>

        {activeTab === "spend" && (
          <div className="relative w-full sm:w-64">
            <IconSearch className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search BOQ lines / ledger..."
              className="h-8 pl-8 text-xs"
            />
          </div>
        )}
      </div>

      {/* =========================================================
          TAB 1: OVERVIEW
      ========================================================= */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* KPI Cards Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Total Billed</span>
                <IconCalculator className="h-3.5 w-3.5" />
              </div>
              <p className="text-base font-bold text-foreground">₹{money(totals.billed)}</p>
              <span className="text-[10px] text-muted-foreground">As-per-client (BOQ agreed)</span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Standard Cost</span>
                <IconScale className="h-3.5 w-3.5" />
              </div>
              <p className="text-base font-bold text-foreground">
                {totals.standard !== null ? `₹${money(totals.standard)}` : "—"}
              </p>
              <span className="text-[10px] text-muted-foreground">Catalog / cost basis</span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Total Spent</span>
                <IconCash className="h-3.5 w-3.5" />
              </div>
              <p className="text-base font-bold text-foreground">₹{money(totals.spent)}</p>
              <span className="text-[10px] text-muted-foreground">
                Ledger + project-level ({money(totalUnallocated)})
              </span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Net Profit</span>
                <IconTrendingUp className="h-3.5 w-3.5" />
              </div>
              <p className={`text-base font-bold ${moneyColor(totals.net)}`}>
                ₹{money(totals.net)}
              </p>
              <span className="text-[10px] text-muted-foreground">
                {totals.margin_pct !== null ? `Margin ${totals.margin_pct.toFixed(1)}%` : "Billed − spent"}
              </span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Direct Profit</span>
                <IconArrowUpRight className="h-3.5 w-3.5" />
              </div>
              <p className={`text-base font-bold ${totals.direct === null ? "text-foreground/60" : moneyColor(totals.direct)}`}>
                {totals.direct !== null ? `₹${money(totals.direct)}` : "—"}
              </p>
              <span className="text-[10px] text-muted-foreground">
                {totals.direct_pct !== null ? `${totals.direct_pct.toFixed(1)}% of billed` : "Billed − standard"}
              </span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Hidden Profit</span>
                <IconDiscount className="h-3.5 w-3.5" />
              </div>
              <p className={`text-base font-bold ${totals.hidden === null ? "text-foreground/60" : moneyColor(totals.hidden)}`}>
                {totals.hidden !== null ? `₹${money(totals.hidden)}` : "—"}
              </p>
              <span className="text-[10px] text-muted-foreground">Bought below list price</span>
            </Card>
          </div>

          {/* Pace + Collections strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Pace Check */}
            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-muted-foreground">Pace Check</span>
                {paceInfo.icon}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={`text-[10px] font-semibold px-1.5 py-0.5 ${paceInfo.badgeClass}`}>
                  {paceInfo.label}
                </Badge>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">
                Spent {paceCheck.budgetSpentPercent}% · Done {paceCheck.overallWorkDonePercent}% — {paceInfo.description}
              </p>
            </Card>

            {/* Collections summary */}
            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-muted-foreground">Collections</span>
                <IconCoin className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Received</span>
                <span className="font-bold text-foreground">₹{money(collections.received)}</span>
              </div>
              <div className="flex items-center justify-between text-xs mt-1">
                <span className="text-muted-foreground">Outstanding</span>
                <span className={`font-bold ${collections.outstanding > 0 ? "text-amber-600 dark:text-amber-400" : moneyColor(collections.outstanding)}`}>
                  ₹{money(collections.outstanding)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs mt-1">
                <span className="text-muted-foreground">Collection Rate</span>
                <span className="font-bold text-foreground">
                  {collections.collected_pct !== null ? `${collections.collected_pct.toFixed(1)}%` : "—"}
                </span>
              </div>
            </Card>
          </div>

          {/* Margin Waterfall */}
          {(totals.billed > 0 || totals.spent > 0) && (
            <Card className="p-4 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <h3 className="text-xs font-semibold text-foreground mb-3 flex items-center gap-2">
                <IconTrendingUp className="h-3.5 w-3.5 text-primary" />
                Profit Waterfall
              </h3>
              <div className="space-y-2">
                <ProfitBar label="Billed" value={totals.billed} max={maxBar} className="bg-zinc-300 dark:bg-zinc-600" icon={<IconCalculator className="h-3 w-3" />} />
                <ProfitBar label="Standard Cost" value={totals.standard} max={maxBar} className="bg-blue-400 dark:bg-blue-600" icon={<IconScale className="h-3 w-3" />} />
                <ProfitBar label="Actual Spent" value={totals.spent} max={maxBar} className="bg-rose-400 dark:bg-rose-600" icon={<IconCash className="h-3 w-3" />} />
                <ProfitBar label="Net Profit" value={totals.net} max={maxBar} className="bg-emerald-400 dark:bg-emerald-600" icon={<IconTrendingUp className="h-3 w-3" />} />
              </div>
              {totals.direct !== null && totals.hidden !== null && totals.unattributed !== null && (
                <div className="mt-3 pt-3 border-t border-dashed dark:border-zinc-800 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted-foreground">
                  <span>Direct <strong className="text-foreground">₹{money(totals.direct)}</strong></span>
                  <span>Hidden <strong className="text-foreground">₹{money(totals.hidden)}</strong></span>
                  <span>Unattributed <strong className={moneyColor(totals.unattributed)}>₹{money(totals.unattributed)}</strong></span>
                </div>
              )}
            </Card>
          )}

          {/* Hidden-savings summary KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Total Savings</span>
                <IconDiscount className="h-3.5 w-3.5" />
              </div>
              <p className={`text-base font-bold ${moneyColor(linkedSavingsTotal + unallocatedSavingsTotal + poDiscountsTotal)}`}>
                ₹{money(linkedSavingsTotal + unallocatedSavingsTotal + poDiscountsTotal)}
              </p>
              <span className="text-[10px] text-muted-foreground">List − actual purchase</span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Linked to BOQ</span>
                <IconReportMoney className="h-3.5 w-3.5" />
              </div>
              <p className={`text-base font-bold ${moneyColor(linkedSavingsTotal)}`}>
                ₹{money(linkedSavingsTotal)}
              </p>
              <span className="text-[10px] text-muted-foreground">Realized in line-level hidden profit</span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Unallocated</span>
                <IconPackages className="h-3.5 w-3.5" />
              </div>
              <p className={`text-base font-bold ${moneyColor(unallocatedSavingsTotal)}`}>
                ₹{money(unallocatedSavingsTotal)}
              </p>
              <span className="text-[10px] text-muted-foreground">Procurement not tied to a BOQ line</span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">PO Discounts</span>
                <IconCoin className="h-3.5 w-3.5" />
              </div>
              <p className={`text-base font-bold ${moneyColor(poDiscountsTotal)}`}>
                ₹{money(poDiscountsTotal)}
              </p>
              <span className="text-[10px] text-muted-foreground">Negotiated off-invoice</span>
            </Card>
          </div>

          {/* Empty state hint */}
          {lines.length === 0 && (
            <Card className="flex flex-col items-center justify-center p-8 text-center border-dashed border-zinc-200 dark:border-zinc-800">
              <IconReportMoney className="h-10 w-10 text-muted-foreground mb-2" />
              <h3 className="text-sm font-semibold text-foreground">No BOQ Lines Found</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Add items in the BOQ &amp; Measurement module to start analyzing cost &amp; profit.
              </p>
            </Card>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 2: SPEND
      ========================================================= */}
      {activeTab === "spend" && (
        <div className="space-y-4">
          {/* Section cost table */}
          {filteredSections.length === 0 ? (
            <Card className="flex flex-col items-center justify-center p-8 text-center border-dashed border-zinc-200 dark:border-zinc-800">
              <IconCalculator className="h-10 w-10 text-muted-foreground mb-2" />
              <h3 className="text-sm font-semibold text-foreground">No BOQ Cost Lines Found</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Establish project budget lines by adding items in the BOQ &amp; Measurement module.
              </p>
            </Card>
          ) : (
            filteredSections.map((group) => {
              const isCollapsed = collapsedSections.has(group.section_id);
              return (
                <div
                  key={group.section_id}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs"
                >
                  {/* Section header */}
                  <button
                    type="button"
                    onClick={() => toggleSection(group.section_id)}
                    className="w-full flex items-center justify-between gap-3 bg-muted/60 px-3.5 py-2.5 text-left hover:bg-muted/80 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      {isCollapsed ? (
                        <IconChevronRight className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <IconChevronDown className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className="text-xs font-semibold text-foreground">
                        {group.category ? SECTION_LABELS[group.category] ?? group.category : "Ungrouped"}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {group.lines.length} lines
                      </span>
                    </div>
                    <div className="hidden sm:flex items-center gap-4 text-[11px]">
                      <span className="text-muted-foreground">
                        Billed <strong className="text-foreground">₹{money(group.billed)}</strong>
                      </span>
                      <span className="text-muted-foreground">
                        Spent <strong className="text-foreground">₹{money(group.spent)}</strong>
                      </span>
                      <span className={`font-semibold ${moneyColor(group.net)}`}>
                        ₹{money(group.net)}
                      </span>
                    </div>
                  </button>

                  {!isCollapsed && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-muted/40 text-[11px] text-muted-foreground font-medium border-b dark:border-zinc-800">
                          <tr>
                            <th className="py-2.5 px-3">Item #</th>
                            <th className="py-2.5 px-3">Description</th>
                            <th className="py-2.5 px-3">Kind</th>
                            <th className="py-2.5 px-3 text-right">Billed (₹)</th>
                            <th className="py-2.5 px-3 text-right">Standard (₹)</th>
                            <th className="py-2.5 px-3 text-right">Spent (₹)</th>
                            <th className="py-2.5 px-3 text-right">Direct (₹)</th>
                            <th className="py-2.5 px-3 text-right">Hidden (₹)</th>
                            <th className="py-2.5 px-3 text-right">Net (₹)</th>
                            <th className="py-2.5 px-3 text-center">Done %</th>
                            {isOwner && <th className="py-2.5 px-3 text-right">Action</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 bg-background">
                          {group.lines.map((item) => (
                            <tr key={item.boq_item_id} className="hover:bg-muted/40 transition-colors">
                              <td className="py-2.5 px-3 font-semibold text-foreground">
                                #{item.item_number ?? "—"}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-foreground max-w-[220px] truncate" title={item.description ?? undefined}>
                                {item.description ?? "—"}
                              </td>
                              <td className="py-2.5 px-3">
                                {item.kind ? (
                                  <Badge variant="outline" className="text-[10px] capitalize px-1.5 py-0.5">
                                    {KIND_LABELS[item.kind] ?? item.kind}
                                  </Badge>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                                ₹{money(item.billed)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-foreground" title={item.standard_detail ?? undefined}>
                                {item.standard !== null ? `₹${money(item.standard)}` : "—"}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                                ₹{money(item.spent)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold">
                                {item.direct === null ? (
                                  <span className="text-muted-foreground/60">—</span>
                                ) : (
                                  <span className={moneyColor(item.direct)}>₹{money(item.direct)}</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold">
                                {item.hidden === null ? (
                                  <span className="text-muted-foreground/60">—</span>
                                ) : (
                                  <span className={moneyColor(item.hidden)}>₹{money(item.hidden)}</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right font-semibold">
                                <span className={moneyColor(item.net)}>₹{money(item.net)}</span>
                              </td>
                              <td className="py-2.5 px-3 text-center font-medium text-foreground">
                                {item.work_done_pct}%
                              </td>
                              {isOwner && (
                                <td className="py-2.5 px-3 text-right">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => openSpendDialogForItem(item.boq_item_id)}
                                    className="h-7 text-[11px] px-2 gap-1 text-primary hover:text-primary"
                                  >
                                    <IconPlus className="h-3 w-3" />
                                    Spend
                                  </Button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Unallocated project spend */}
          {projectLevelSpend.length > 0 && (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-background overflow-hidden shadow-xs">
              <div className="px-3.5 py-2.5">
                <div className="flex items-center gap-2 mb-2">
                  <IconBadge className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold text-foreground">
                    Unallocated Project Spend
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    Auto-posted spend not tied to a BOQ line (reduces net profit)
                  </span>
                </div>
                <div className="space-y-1.5">
                  {projectLevelSpend.map((p) => {
                    const cfg =
                      SOURCE_LABELS[p.source_type] || {
                        label: p.source_type,
                        className: "border-zinc-200 dark:border-zinc-800",
                      };
                    return (
                      <div
                        key={p.source_type}
                        className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                      >
                        <span className="text-xs font-medium text-foreground flex items-center gap-2">
                          <Badge variant="outline" className={`text-[10px] px-1.5 py-0.5 ${cfg.className}`}>
                            {cfg.label}
                          </Badge>
                          {PROJECT_LEVEL_TITLES[p.source_type] ?? p.source_type}
                        </span>
                        <span className="text-xs font-bold text-foreground">
                          ₹{money(p.amount)}
                        </span>
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-t border-dashed dark:border-zinc-800">
                    <span className="text-[11px] text-muted-foreground">Total unallocated</span>
                    <span className="text-xs font-bold text-foreground">
                      ₹{money(totalUnallocated)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Spend Ledger (Append-Only) */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <span className="text-muted-foreground text-[11px] font-medium flex items-center gap-1 mr-1">
                <IconFilter className="h-3 w-3" /> Source:
              </span>
              {["all", "manual", "procurement_grn", "attendance", "petty_cash"].map((src) => (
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

            <div className="rounded-md border border-zinc-200 bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground flex items-center gap-2 dark:border-zinc-800">
              <IconInfoCircle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>
                <strong>Append-Only Audit Policy:</strong> Spend entries are immutable and cannot be updated or deleted. Signed negative entries represent approved accounting reversals or corrections.
              </span>
            </div>

            {filteredEntries.length === 0 ? (
              <Card className="flex flex-col items-center justify-center p-8 text-center border-dashed border-zinc-200 dark:border-zinc-800">
                <IconCash className="h-10 w-10 text-muted-foreground mb-2" />
                <h3 className="text-sm font-semibold text-foreground">No Spend Entries Recorded</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  Spend records are posted automatically upon GRN fulfilment, attendance, and petty cash, or can be recorded manually using the &quot;Record Spend&quot; button.
                </p>
              </Card>
            ) : (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-muted/60 text-[11px] text-muted-foreground font-medium border-b dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Target</th>
                        <th className="py-2.5 px-3">Source Type</th>
                        <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                        <th className="py-2.5 px-3">Note / Reference</th>
                        <th className="py-2.5 px-3">Recorded By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 bg-background">
                      {filteredEntries.map((entry) => {
                        const isReversal = entry.amount < 0;
                        const isProjectLevel = !entry.boq_item_id;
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
                              {entry.item ? (
                                <span className="font-semibold text-foreground">
                                  #{entry.item.item_number} — <span className="font-normal text-muted-foreground">{entry.item.description}</span>
                                </span>
                              ) : isProjectLevel ? (
                                <span className="text-muted-foreground italic">
                                  {PROJECT_LEVEL_TITLES[entry.source_type] ?? "Project level"}
                                </span>
                              ) : (
                                <span className="text-muted-foreground italic">Deleted BOQ item</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge variant="outline" className={`text-[10px] px-1.5 py-0.5 ${sourceConfig.className}`}>
                                {sourceConfig.label}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <span className={`font-semibold ${isReversal ? "text-amber-600 dark:text-amber-400" : "text-foreground"}`}>
                                {isReversal ? `-₹${money(Math.abs(entry.amount))}` : `₹${money(entry.amount)}`}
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

          {/* Hidden Savings detail */}
          <div className="space-y-3">
            <div className="rounded-md border border-zinc-200 bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground flex items-center gap-2 dark:border-zinc-800">
              <IconInfoCircle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>
                <strong>Hidden profit</strong> is the gap between catalog listed cost and what we actually
                paid (procurement negotiation, bulk pricing). It compounds on top of direct quotation profit.
              </span>
            </div>

            {hiddenSavings.length === 0 ? (
              <Card className="flex flex-col items-center justify-center p-8 text-center border-dashed border-zinc-200 dark:border-zinc-800">
                <IconDiscount className="h-10 w-10 text-muted-foreground mb-2" />
                <h3 className="text-sm font-semibold text-foreground">No Hidden Savings Found</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  Savings appear automatically when a purchase order buys a material below its catalog
                  standard unit cost, or negotiates a PO-level discount.
                </p>
              </Card>
            ) : (
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-muted/60 text-[11px] text-muted-foreground font-medium border-b dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3">Source</th>
                        <th className="py-2.5 px-3">PO Date</th>
                        <th className="py-2.5 px-3 text-right">Qty</th>
                        <th className="py-2.5 px-3 text-right">List / Unit</th>
                        <th className="py-2.5 px-3 text-right">Paid / Unit</th>
                        <th className="py-2.5 px-3 text-right">List Value (₹)</th>
                        <th className="py-2.5 px-3 text-right">Paid Value (₹)</th>
                        <th className="py-2.5 px-3 text-right">Saving (₹)</th>
                        <th className="py-2.5 px-3 text-center">Link</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 bg-background">
                      {hiddenSavings.map((row: HiddenSavingRow) => {
                        const savingPct =
                          row.standard_value !== null && row.standard_value > 0
                            ? Math.round((row.saving / row.standard_value) * 1000) / 10
                            : null;
                        return (
                          <tr key={row.key} className="hover:bg-muted/40 transition-colors">
                            <td className="py-2.5 px-3 font-medium text-foreground">
                              {row.title}
                              {row.kind === "po_discount" && (
                                <span className="ml-1.5 text-[10px] text-muted-foreground">(PO level)</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                              {fmtDate(row.po_date)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-muted-foreground">
                              {row.quantity !== null ? `${row.quantity} ${row.unit ?? ""}` : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-right text-muted-foreground">
                              {row.standard_unit !== null ? `₹${money(row.standard_unit)}` : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-right text-muted-foreground">
                              {row.actual_unit !== null ? `₹${money(row.actual_unit)}` : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                              {row.standard_value !== null ? `₹${money(row.standard_value)}` : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                              {row.actual_value !== null ? `₹${money(row.actual_value)}` : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold">
                              <span className={moneyColor(row.saving)}>
                                ₹{money(row.saving)}
                              </span>
                              {savingPct !== null && (
                                <span className="ml-1 text-[9px] text-muted-foreground">({savingPct}%)</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {row.linked_to_boq === null ? (
                                <span className="text-muted-foreground/60">—</span>
                              ) : row.linked_to_boq ? (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300">
                                  BOQ
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950/50 dark:text-blue-300">
                                  Unallocated
                                </Badge>
                              )}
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
        </div>
      )}

      {/* =========================================================
          TAB 3: PAYMENTS
      ========================================================= */}
      {activeTab === "payments" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Total Billed</span>
                <IconCalculator className="h-3.5 w-3.5" />
              </div>
              <p className="text-base font-bold text-foreground">₹{money(collections.billed)}</p>
              <span className="text-[10px] text-muted-foreground">As-per-client</span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Collected</span>
                <IconWallet className="h-3.5 w-3.5" />
              </div>
              <p className="text-base font-bold text-foreground">₹{money(collections.received)}</p>
              <span className="text-[10px] text-muted-foreground">
                {clientPayments.length} payment{clientPayments.length === 1 ? "" : "s"} received
              </span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Outstanding</span>
                <IconCoin className="h-3.5 w-3.5" />
              </div>
              <p className={`text-base font-bold ${collections.outstanding > 0 ? "text-amber-600 dark:text-amber-400" : moneyColor(collections.outstanding)}`}>
                ₹{money(collections.outstanding)}
              </p>
              <span className="text-[10px] text-muted-foreground">Billed − collected</span>
            </Card>

            <Card className="p-3 border-zinc-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between text-muted-foreground mb-1">
                <span className="text-[11px] font-medium">Collection Rate</span>
                <IconTrendingUp className="h-3.5 w-3.5" />
              </div>
              <p className="text-base font-bold text-foreground">
                {collections.collected_pct !== null ? `${collections.collected_pct.toFixed(1)}%` : "—"}
              </p>
              <span className="text-[10px] text-muted-foreground">Collected ÷ billed</span>
            </Card>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Payments received from the client toward this project&apos;s billed amount.
            </p>
            {isOwner && (
              <Button
                size="sm"
                onClick={() => setPaymentDialogOpen(true)}
                className="h-8 text-xs font-medium gap-1.5"
              >
                <IconPlus className="h-3.5 w-3.5" />
                Record Client Payment
              </Button>
            )}
          </div>

          {clientPayments.length === 0 ? (
            <Card className="flex flex-col items-center justify-center p-8 text-center border-dashed border-zinc-200 dark:border-zinc-800">
              <IconWallet className="h-10 w-10 text-muted-foreground mb-2" />
              <h3 className="text-sm font-semibold text-foreground">No Client Payments Recorded</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Record payments received from the client as they come in to track collections against billed amounts.
              </p>
            </Card>
          ) : (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-muted/60 text-[11px] text-muted-foreground font-medium border-b dark:border-zinc-800">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                      <th className="py-2.5 px-3">Method</th>
                      <th className="py-2.5 px-3">Reference</th>
                      <th className="py-2.5 px-3">Note</th>
                      <th className="py-2.5 px-3">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 bg-background">
                    {clientPayments.map((payment) => (
                      <tr key={payment.id} className="hover:bg-muted/40 transition-colors">
                        <td className="py-2.5 px-3 font-medium text-foreground whitespace-nowrap">
                          {payment.payment_date}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-foreground whitespace-nowrap">
                          ₹{money(payment.amount)}
                        </td>
                        <td className="py-2.5 px-3">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0.5">
                            {METHOD_LABELS[payment.method] ?? payment.method}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                          {payment.reference || "—"}
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground max-w-xs truncate" title={payment.note ?? ""}>
                          {payment.note || "—"}
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                          {payment.recorder?.full_name || payment.recorder?.email || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manual Spend Dialog */}
      <ManualSpendDialog
        isOpen={spendDialogOpen}
        onClose={() => setSpendDialogOpen(false)}
        projectId={projectId}
        boqItems={lines}
        preselectedBoqItemId={preselectedItemId}
        onSuccess={handleRefresh}
      />

      {/* Client Payments Dialog */}
      <ClientPaymentDialog
        isOpen={paymentDialogOpen}
        onClose={() => setPaymentDialogOpen(false)}
        projectId={projectId}
        onSuccess={handleRefresh}
      />
    </div>
  );
}