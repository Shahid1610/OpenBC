"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconBox,
  IconArrowDownLeft,
  IconArrowUpRight,
  IconRotateClockwise,
  IconPlus,
  IconSearch,
  IconFilter,
  IconAlertTriangle,
  IconHistory,
  IconBuildingStore,
  IconFileText,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorBanner } from "@/components/ui/error-banner";
import { Pagination } from "@/components/ui/pagination";
import { MaterialReceiveDialog } from "./material-receive-dialog";
import { MaterialIssueDialog } from "./material-issue-dialog";
import { MaterialReturnDialog } from "./material-return-dialog";
import { MaterialCreateDialog } from "./material-create-dialog";
import { updateMaterial } from "./actions";
import type {
  Material,
  SiteInventoryItem,
  InventoryTransaction,
  RecipientCrew,
  RecipientWorker,
  ProjectTask,
  ProjectPhase,
} from "./types";

export function InventoryDashboard({
  projectId,
  projectName,
  materials,
  stockItems,
  transactions,
  transactionCount,
  crews,
  workers,
  tasks,
  phases,
}: {
  projectId: string;
  projectName: string;
  materials: Material[];
  stockItems: SiteInventoryItem[];
  transactions: InventoryTransaction[];
  transactionCount: number;
  crews: RecipientCrew[];
  workers: RecipientWorker[];
  tasks: ProjectTask[];
  phases: ProjectPhase[];
}) {
  const router = useRouter();

  // Active Tab: 'stock' | 'transactions' | 'catalog'
  const [activeTab, setActiveTab] = useState<"stock" | "transactions" | "catalog">("stock");

  // Dialog Controls
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [createMaterialOpen, setCreateMaterialOpen] = useState(false);

  // Inline action error
  const [actionError, setActionError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [txnTypeFilter, setTxnTypeFilter] = useState<string>("ALL");

  const [txnPage, setTxnPage] = useState(1);
  const TXNS_PER_PAGE = 15;

  // Handle success callback
  function handleActionSuccess() {
    router.refresh();
  }

  // Categories list
  const allCategories = Array.from(new Set(materials.map((m) => m.category))).sort();

  // KPI Calculations
  const totalStockedItems = stockItems.filter((s) => s.quantity_on_hand > 0).length;
  const lowStockCount = stockItems.filter(
    (s) => s.quantity_on_hand > 0 && s.quantity_on_hand <= s.minimum_stock_level
  ).length;
  const totalMovements = transactionCount;

  // Filtered Stock Items
  const filteredStock = stockItems.filter((item) => {
    const mat = item.material;
    if (!mat) return false;

    const matchesSearch =
      mat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mat.item_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.storage_location && item.storage_location.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = selectedCategory === "ALL" || mat.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Filtered Transactions
  const filteredTransactions = transactions.filter((t) => {
    const mat = t.material;
    const matchesSearch =
      (mat && mat.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      t.transaction_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.reference_number && t.reference_number.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.supplier_name && t.supplier_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.issued_to_name && t.issued_to_name.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesType = txnTypeFilter === "ALL" || t.transaction_type === txnTypeFilter;

    return matchesSearch && matchesType;
  });

  const txnTotalPages = Math.max(1, Math.ceil(filteredTransactions.length / TXNS_PER_PAGE));
  const safeTxnPage = Math.min(txnPage, txnTotalPages);
  const visibleTransactions = filteredTransactions.slice(
    (safeTxnPage - 1) * TXNS_PER_PAGE,
    safeTxnPage * TXNS_PER_PAGE
  );

  // Filtered Catalog Materials
  const filteredMaterials = materials.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.item_code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "ALL" || m.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Toggle material active status
  async function handleToggleActive(material: Material) {
    setActionError(null);
    try {
      const res = await updateMaterial(projectId, material.id, {
        is_active: !material.is_active,
      });
      if (res.success) {
        router.refresh();
      } else {
        setActionError(res.error || "Failed to update material.");
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update material.");
    }
  }

  return (
    <div className="space-y-6">
      {actionError && <ErrorBanner>{actionError}</ErrorBanner>}
      {/* Header & Quick Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Site Inventory</h1>
            <Badge variant="outline" className="text-xs font-normal">
              {projectName}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Manage on-site material stock, physical receipts, issues to crews/workers, and immutable ledger history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => setReceiveOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 h-9"
          >
            <IconArrowDownLeft className="h-4 w-4" />
            <span>Receive (Stock IN)</span>
          </Button>

          <Button
            onClick={() => setIssueOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 h-9"
          >
            <IconArrowUpRight className="h-4 w-4" />
            <span>Issue (Stock OUT)</span>
          </Button>

          <Button
            onClick={() => setReturnOpen(true)}
            variant="outline"
            className="gap-1.5 h-9"
          >
            <IconRotateClockwise className="h-4 w-4 text-amber-600" />
            <span>Return</span>
          </Button>

          <Button
            onClick={() => setCreateMaterialOpen(true)}
            variant="secondary"
            className="gap-1.5 h-9"
          >
            <IconPlus className="h-4 w-4" />
            <span>Add Material</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="shadow-none border">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Stocked Materials
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold">{totalStockedItems}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Distinct materials on site</p>
          </CardContent>
        </Card>

        <Card className="shadow-none border">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
              <IconAlertTriangle className="h-3.5 w-3.5" />
              <span>Low Stock Alerts</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{lowStockCount}</div>
            <p className="text-xs text-muted-foreground mt-0.5">At or below minimum threshold</p>
          </CardContent>
        </Card>

        <Card className="shadow-none border">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Movements
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold">{totalMovements}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Logged ledger transactions</p>
          </CardContent>
        </Card>

        <Card className="shadow-none border">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Catalog Items
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold">{materials.length}</div>
            <p className="text-xs text-muted-foreground mt-0.5">Organization master materials</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b dark:border-zinc-800">
        <button
          type="button"
          onClick={() => {
            setActiveTab("stock");
            setSearchQuery("");
          }}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === "stock"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconBuildingStore className="h-4 w-4" />
          <span>Stock Overview</span>
          {stockItems.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-xs bg-zinc-100 dark:bg-zinc-800 rounded-full">
              {stockItems.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("transactions");
            setSearchQuery("");
          }}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === "transactions"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconHistory className="h-4 w-4" />
          <span>Transaction History (Ledger)</span>
          {transactions.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-xs bg-zinc-100 dark:bg-zinc-800 rounded-full">
              {transactions.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("catalog");
            setSearchQuery("");
          }}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === "catalog"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconBox className="h-4 w-4" />
          <span>Material Master Catalog</span>
          {materials.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-xs bg-zinc-100 dark:bg-zinc-800 rounded-full">
              {materials.length}
            </span>
          )}
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === "stock"
                ? "Search materials by name, code (MAT-XXXX) or storage location..."
                : activeTab === "transactions"
                ? "Search by transaction number (STK-XXXXX), material, reference, supplier or recipient..."
                : "Search catalog by material name or item code..."
            }
            className="pl-9 h-9 text-sm"
          />
        </div>

        {activeTab !== "transactions" ? (
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <IconFilter className="h-4 w-4 text-muted-foreground" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm transition-colors"
            >
              <option value="ALL">All Categories</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <IconFilter className="h-4 w-4 text-muted-foreground" />
            <select
              value={txnTypeFilter}
              onChange={(e) => setTxnTypeFilter(e.target.value)}
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm transition-colors"
            >
              <option value="ALL">All Movement Types</option>
              <option value="received">Received (Stock IN)</option>
              <option value="issued">Issued (Stock OUT)</option>
              <option value="returned">Returned (Stock Return)</option>
            </select>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: STOCK OVERVIEW */}
      {/* ========================================================================= */}
      {activeTab === "stock" && (
        <div className="rounded-lg border bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 border-b text-xs font-semibold text-muted-foreground dark:bg-zinc-800/60 dark:border-zinc-800">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Material Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Available Stock</th>
                  <th className="py-3 px-4 text-right">Min Level</th>
                  <th className="py-3 px-4">Stock Status</th>
                  <th className="py-3 px-4">Storage Location</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-zinc-800">
                {filteredStock.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-muted-foreground">
                      <IconBox className="mx-auto h-8 w-8 mb-2 opacity-40" />
                      <p className="font-medium text-sm">No site stock records found</p>
                      <p className="text-xs mt-1 text-muted-foreground">
                        Click &quot;Receive (Stock IN)&quot; to record materials delivered to this site.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredStock.map((item) => {
                    const mat = item.material!;
                    const isLow = item.quantity_on_hand > 0 && item.quantity_on_hand <= item.minimum_stock_level;
                    const isOut = item.quantity_on_hand <= 0;

                    return (
                      <tr key={item.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs text-muted-foreground font-medium">
                          {mat.item_code}
                        </td>
                        <td className="py-3 px-4 font-medium text-foreground">
                          {mat.name}
                          {mat.description && (
                            <p className="text-xs text-muted-foreground truncate max-w-xs">{mat.description}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          <Badge variant="outline" className="text-xs">
                            {mat.category}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-base font-mono">
                          {item.quantity_on_hand}{" "}
                          <span className="text-xs font-normal text-muted-foreground">{mat.unit_of_measure}</span>
                        </td>
                        <td className="py-3 px-4 text-right text-xs text-muted-foreground font-mono">
                          {item.minimum_stock_level} {mat.unit_of_measure}
                        </td>
                        <td className="py-3 px-4">
                          {isOut ? (
                            <Badge variant="destructive" className="text-xs">
                              Out of Stock
                            </Badge>
                          ) : isLow ? (
                            <Badge className="bg-amber-500 hover:bg-amber-600 text-white text-xs">
                              Low Stock
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs">
                              In Stock
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {item.storage_location || <span className="text-zinc-400 italic">Not set</span>}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-xs text-blue-600 dark:text-blue-400"
                              onClick={() => {
                                setIssueOpen(true);
                              }}
                              disabled={item.quantity_on_hand <= 0}
                            >
                              Issue
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-xs text-emerald-600 dark:text-emerald-400"
                              onClick={() => {
                                setReceiveOpen(true);
                              }}
                            >
                              Receive
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: TRANSACTION HISTORY / LEDGER */}
      {/* ========================================================================= */}
      {activeTab === "transactions" && (
        <div className="rounded-lg border bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 border-b text-xs font-semibold text-muted-foreground dark:bg-zinc-800/60 dark:border-zinc-800">
                <tr>
                  <th className="py-3 px-4">TXN #</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Material</th>
                  <th className="py-3 px-4 text-right">Quantity</th>
                  <th className="py-3 px-4 text-right">Balance After</th>
                  <th className="py-3 px-4">Supplier / Recipient</th>
                  <th className="py-3 px-4">Reference #</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-zinc-800">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-muted-foreground">
                      <IconFileText className="mx-auto h-8 w-8 mb-2 opacity-40" />
                      <p className="font-medium text-sm">No transaction ledger records found</p>
                      <p className="text-xs mt-1 text-muted-foreground">
                        Material receipts, issues, and returns will form an immutable audit log here.
                      </p>
                    </td>
                  </tr>
                ) : (
                  visibleTransactions.map((t) => {
                    const mat = t.material;
                    const dateStr = new Date(t.created_at).toLocaleString(undefined, {
                      dateStyle: "short",
                      timeStyle: "short",
                    });

                    let recipientLabel = "—";
                    if (t.transaction_type === "received") {
                      recipientLabel = t.supplier_name ? `Supplier: ${t.supplier_name}` : "Vendor Delivery";
                    } else if (t.contractor_crew) {
                      recipientLabel = `Crew: ${t.contractor_crew.company_name}`;
                    } else if (t.worker) {
                      recipientLabel = `Worker: ${t.worker.full_name} (${t.worker.worker_code})`;
                    } else if (t.issued_to_name) {
                      recipientLabel = t.issued_to_name;
                    }

                    return (
                      <tr key={t.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-foreground">
                          {t.transaction_number}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                          {dateStr}
                        </td>
                        <td className="py-3 px-4">
                          {t.transaction_type === "received" && (
                            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs">
                              Received
                            </Badge>
                          )}
                          {t.transaction_type === "issued" && (
                            <Badge className="bg-blue-600 hover:bg-blue-700 text-white text-xs">
                              Issued
                            </Badge>
                          )}
                          {t.transaction_type === "returned" && (
                            <Badge className="bg-amber-600 hover:bg-amber-700 text-white text-xs">
                              Returned
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 font-medium text-foreground">
                          {mat?.name || "Unknown Material"}
                          {mat && <span className="text-xs text-muted-foreground block font-mono">{mat.item_code}</span>}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold">
                          {t.transaction_type === "issued" ? `-${t.quantity}` : `+${t.quantity}`}{" "}
                          <span className="text-xs font-normal text-muted-foreground">{mat?.unit_of_measure}</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium text-foreground">
                          {t.balance_after}{" "}
                          <span className="text-xs font-normal text-muted-foreground">{mat?.unit_of_measure}</span>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          {recipientLabel}
                          {t.task && <span className="block text-zinc-400">Task: {t.task.title}</span>}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-muted-foreground">
                          {t.reference_number || "—"}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground max-w-xs truncate">
                          {t.notes || "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={safeTxnPage}
            totalPages={txnTotalPages}
            onPageChange={setTxnPage}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: MATERIAL MASTER CATALOG */}
      {/* ========================================================================= */}
      {activeTab === "catalog" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Master material catalog shared across Site Inventory, Material Requests, BOQ, and Cost Control.
            </p>
            <Button
              size="sm"
              onClick={() => setCreateMaterialOpen(true)}
              className="gap-1.5 h-8 text-xs"
            >
              <IconPlus className="h-3.5 w-3.5" />
              <span>Add Material</span>
            </Button>
          </div>

          <div className="rounded-lg border bg-white dark:bg-zinc-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50 border-b text-xs font-semibold text-muted-foreground dark:bg-zinc-800/60 dark:border-zinc-800">
                  <tr>
                    <th className="py-3 px-4">Item Code</th>
                    <th className="py-3 px-4">Material Name</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Unit</th>
                    <th className="py-3 px-4 text-right">Standard Cost</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-zinc-800">
                  {filteredMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-muted-foreground">
                        <IconBox className="mx-auto h-8 w-8 mb-2 opacity-40" />
                        <p className="font-medium text-sm">No materials in organization catalog</p>
                        <p className="text-xs mt-1 text-muted-foreground">
                          Click &quot;Add Material&quot; above to register items.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredMaterials.map((m) => (
                      <tr key={m.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-foreground">
                          {m.item_code}
                        </td>
                        <td className="py-3 px-4 font-medium text-foreground">
                          {m.name}
                          {m.description && (
                            <p className="text-xs text-muted-foreground truncate max-w-xs">{m.description}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">
                          <Badge variant="outline" className="text-xs">
                            {m.category}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-muted-foreground">
                          {m.unit_of_measure}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-mono">
                          {m.standard_unit_cost !== null ? `₹${m.standard_unit_cost}` : "—"}
                        </td>
                        <td className="py-3 px-4">
                          {m.is_active ? (
                            <Badge className="bg-emerald-600 text-white text-xs">Active</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs text-muted-foreground">
                              Inactive
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleToggleActive(m)}
                            className="h-8 text-xs text-muted-foreground hover:text-foreground"
                          >
                            {m.is_active ? "Deactivate" : "Activate"}
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <MaterialReceiveDialog
        projectId={projectId}
        materials={materials}
        open={receiveOpen}
        onOpenChange={setReceiveOpen}
        onSuccess={handleActionSuccess}
        onAddNewMaterial={() => setCreateMaterialOpen(true)}
      />

      <MaterialIssueDialog
        projectId={projectId}
        stockItems={stockItems}
        crews={crews}
        workers={workers}
        tasks={tasks}
        phases={phases}
        open={issueOpen}
        onOpenChange={setIssueOpen}
        onSuccess={handleActionSuccess}
      />

      <MaterialReturnDialog
        projectId={projectId}
        materials={materials}
        crews={crews}
        workers={workers}
        open={returnOpen}
        onOpenChange={setReturnOpen}
        onSuccess={handleActionSuccess}
      />

      <MaterialCreateDialog
        projectId={projectId}
        open={createMaterialOpen}
        onOpenChange={setCreateMaterialOpen}
        onSuccess={handleActionSuccess}
      />
    </div>
  );
}
