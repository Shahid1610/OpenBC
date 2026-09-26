"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconArrowLeft,
  IconChevronRight,
  IconPlus,
  IconTag,
  IconPackage,
  IconEdit,
  IconTrash,
  IconHistory,
  IconGauge,
  IconBulb,
  IconLoader2,
  IconLink,
} from "@tabler/icons-react";
import type {
  BoqDashboardData,
  BoqItem,
  BoqMeasurementLog,
  BoqItemType,
  BoqItemProgressConfig,
  BoqLabourLog,
  BoqEquipmentLog,
  BoqEquipmentPlan,
  BoqItemMaterial,
  BoqMaterialIssue,
  BoqMaterial,
  BoqProjectPhase,
  SectionSummary,
} from "./types";
import { BoqItemDialog } from "./boq-item-dialog";
import { MeasurementLogDialog } from "./measurement-log-dialog";
import { ProgressTrackerPanel } from "./progress-tracker-panel";
import { MaterialRequestDialog } from "../procurement/material-request-dialog";
import type { Material, Vendor } from "../procurement/types";
import {
  deleteBoqItem,
  deleteMeasurementLog,
  setSectionPhase,
  getBoqRequestContext,
} from "./actions";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function fmtQty(v: number): string {
  return Number(v.toFixed(2)).toLocaleString("en-IN");
}

/* ---- §6c inline history helpers ---- */

interface HistoryRow {
  log: BoqMeasurementLog;
  runningTotal: number;
  progressPct: number;
  milestone: number | null;
}

/* §6c: collect an item's measurement entries chronologically, computing a
   running total, % of agreed_quantity, and a 20%-step milestone marker for
   each entry (badged when a NEW 20% multiple is crossed vs the prior entry). */
function buildHistoryRows(
  item: BoqItem,
  logs: BoqMeasurementLog[]
): HistoryRow[] {
  const itemLogs = logs.filter((l) => l.boq_item_id === item.id);
  type Entry = BoqMeasurementLog & { runningTotal: number; exactPct: number };
  const chrono: Entry[] = itemLogs
    .sort(
      (a, b) =>
        new Date(a.logged_at).getTime() - new Date(b.logged_at).getTime()
    )
    .reduce<Entry[]>((acc, log) => {
      const runningTotal =
        (acc[acc.length - 1]?.runningTotal ?? 0) + log.quantity_measured;
      acc.push({
        ...log,
        runningTotal,
        exactPct:
          item.agreed_quantity > 0
            ? (runningTotal / item.agreed_quantity) * 100
            : 0,
      });
      return acc;
    }, []);
  let prevBucket = 0;
  return chrono.map((entry) => {
    const bucket = Math.floor(entry.exactPct / 20);
    const milestone = bucket > prevBucket ? bucket * 20 : null;
    prevBucket = bucket;
    return {
      log: entry,
      runningTotal: entry.runningTotal,
      progressPct: entry.exactPct,
      milestone,
    };
  });
}

function formatLogTime(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })} · ${d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function kindLabel(kind: string): string {
  const map: Record<string, string> = {
    work: "Work",
    labour: "Labour",
    equipment_hire: "Equipment hire",
    material: "Material",
  };
  return map[kind] ?? kind;
}

function kindPillColor(kind: string): string {
  switch (kind) {
    case "work":
      return "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400";
    case "labour":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400";
    case "equipment_hire":
      return "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400";
    case "material":
      return "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function progressColor(itemType: BoqItemType): string {
  return itemType === "material"
    ? "bg-amber-500"
    : "bg-blue-500";
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

interface BoqDashboardProps {
  projectId: string;
  projectName: string;
  data: BoqDashboardData;
  initialLogItemId?: string;
}

export function BoqDashboard({
  projectId,
  projectName,
  data,
  initialLogItemId,
}: BoqDashboardProps) {
  const {
    items,
    sections,
    logs,
    materials,
    inventoryMaterials,
    phases,
    progressMap,
    progressConfigs,
    labourLogs,
    equipmentLogs,
    equipmentPlan,
    itemMaterials,
    milestoneProgress,
    milestoneStatuses,
    stockMaterials,
    estimate,
    isOwner,
  } = data;

  /* ---- Derived unit list ----
     The materials catalog is the source of units, but it doesn't guarantee
     time units (Day/Hour/Month) or the common measurement units exist yet —
     merge a canonical default set in front, then everything derived from
     materials, deduped case/format-insensitively. */
  const unitList = useMemo(() => {
    const DEFAULT_UNITS = [
      "Cum",
      "Sqm",
      "m",
      "Kg",
      "Ton",
      "Nos",
      "No",
      "Sqft",
      "Litre",
      "Day",
      "Hour",
      "Week",
      "Month",
    ];
    const fromMaterials = materials.map((m) => m.unit_of_measure);
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const u of [...DEFAULT_UNITS, ...fromMaterials]) {
      const key = u.trim().toLowerCase().replace(/[.\s]+/g, " ");
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(u.trim());
    }
    return merged.sort((a, b) => a.localeCompare(b));
  }, [materials]);

  /* ---- Section summaries ---- */
  const sectionSummaries: SectionSummary[] = useMemo(() => {
    const itemsBySection = new Map<string, BoqItem[]>();
    for (const s of sections) itemsBySection.set(s.id, []);
    for (const item of items) {
      const arr = itemsBySection.get(item.section_id) ?? [];
      arr.push(item);
      itemsBySection.set(item.section_id, arr);
    }

    return sections.map((section) => {
      const secItems = itemsBySection.get(section.id) ?? [];
      let agreedQty = 0;
      let measuredQty = 0;
      let workCount = 0;
      let materialCount = 0;

      for (const item of secItems) {
        agreedQty += item.agreed_quantity;
        const prog = progressMap[item.id];
        const measured = prog ? prog.measured_quantity : 0;
        measuredQty += measured;
        if (item.item_type === "work") workCount++;
        else materialCount++;
      }

      const progressPct =
        agreedQty > 0
          ? Math.round((measuredQty / agreedQty) * 1000) / 10
          : 0;

      return {
        section,
        items: secItems,
        itemCount: secItems.length,
        workCount,
        materialCount,
        agreedQty,
        measuredQty,
        progressPct,
      };
    });
  }, [sections, items, progressMap]);

  /* ---- Overall stats ---- */
  const overallStats = useMemo(() => {
    let totalAgreed = 0;
    let totalMeasured = 0;
    let workAgreed = 0;
    let workMeasured = 0;
    let materialAgreed = 0;
    let materialMeasured = 0;

    for (const item of items) {
      totalAgreed += item.agreed_quantity;
      const prog = progressMap[item.id];
      const measured = prog ? prog.measured_quantity : 0;
      totalMeasured += measured;
      if (item.item_type === "work") {
        workAgreed += item.agreed_quantity;
        workMeasured += measured;
      } else {
        materialAgreed += item.agreed_quantity;
        materialMeasured += measured;
      }
    }

    const overallPct =
      totalAgreed > 0
        ? Math.round((totalMeasured / totalAgreed) * 1000) / 10
        : 0;
    const workPct =
      workAgreed > 0
        ? Math.round((workMeasured / workAgreed) * 1000) / 10
        : 0;
    const materialPct =
      materialAgreed > 0
        ? Math.round((materialMeasured / materialAgreed) * 1000) / 10
        : 0;

    return {
      overallPct,
      workPct,
      materialPct,
      totalAgreed,
      totalMeasured,
    };
  }, [items, progressMap]);

  /* ---- State ---- */
  const router = useRouter();
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set()
  );
  const [activeTab, setActiveTab] = useState<"items" | "logs">("items");

  /* Dialog states */
  const [itemDialog, setItemDialog] = useState<{
    open: boolean;
    mode: "add" | "edit";
    sectionId: string;
    sectionName: string;
    item?: BoqItem | null;
  }>({ open: false, mode: "add", sectionId: "", sectionName: "" });

  const [logDialog, setLogDialog] = useState<{
    open: boolean;
    mode: "add" | "edit";
    item?: BoqItem;
    existingLog?: BoqMeasurementLog | null;
  }>({ open: false, mode: "add" });

  const [expandedHistory, setExpandedHistory] = useState<Set<string>>(
    new Set()
  );
  const [expandedTrackers, setExpandedTrackers] = useState<Set<string>>(
    new Set()
  );
  const [requestDialog, setRequestDialog] = useState<{
    open: boolean;
    item: BoqItem | null;
    loading: boolean;
    error: string | null;
    materials?: Material[] | null;
    vendors?: Vendor[] | null;
  }>({ open: false, item: null, loading: false, error: null });

  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: "item" | "log";
    id: string;
    label: string;
  } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  useEffect(() => setDeleteError(null), [deleteConfirm]);

  /* ---- Deep-link: open "Log Work Done" for ?logItem=<id> ---- */
  const autoOpened = useRef<string | null>(null);
  useEffect(() => {
    if (!initialLogItemId || autoOpened.current === initialLogItemId) return;
    autoOpened.current = initialLogItemId;
    const target = items.find((i) => i.id === initialLogItemId);
    if (target) {
      setLogDialog({ open: true, mode: "add", item: target });
    }
  }, [initialLogItemId, items]);

  /* ---- §8 Request handoff — embedded Procurement dialog ---- */
  async function openRequestDialog(item: BoqItem) {
    setRequestDialog({ open: true, item, loading: true, error: null });
    try {
      const ctx = await getBoqRequestContext(projectId);
      setRequestDialog({
        open: true,
        item,
        loading: false,
        error: null,
        materials: ctx.materials,
        vendors: ctx.vendors,
      });
    } catch (e) {
      console.error("Failed to load request context:", e);
      setRequestDialog((prev) => ({
        ...prev,
        loading: false,
        error:
          e instanceof Error
            ? e.message
            : "Failed to load request context.",
      }));
    }
  }

  function closeRequestDialog() {
    setRequestDialog((prev) => ({ ...prev, open: false }));
  }

  /* ---- Helpers ---- */
  function toggleSection(id: string) {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function expandAll() {
    setExpandedSections(new Set(sections.map((s) => s.id)));
  }

  function collapseAll() {
    setExpandedSections(new Set());
  }

  function toggleHistory(itemId: string) {
    setExpandedHistory((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  function toggleTrackers(itemId: string) {
    setExpandedTrackers((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  async function handleDelete() {
    if (!deleteConfirm) return;
    setDeleteError(null);
    const result =
      deleteConfirm.type === "item"
        ? await deleteBoqItem(projectId, deleteConfirm.id)
        : await deleteMeasurementLog(projectId, deleteConfirm.id);
    if (!result.success) {
      setDeleteError(result.error ?? "Failed to delete.");
      return;
    }
    setDeleteConfirm(null);
    window.location.reload();
  }

  function getProgress(item: BoqItem) {
    return progressMap[item.id]?.measured_quantity ?? 0;
  }

  async function handleSetSectionPhase(sectionId: string, phaseId: string | null) {
    const result = await setSectionPhase(projectId, sectionId, phaseId);
    if (!result.success) {
      console.error("Failed to set section phase:", result.error);
    }
    router.refresh();
  }

  const openCount = expandedSections.size;

  /* ---- RENDER ---- */
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl px-6 py-8">
        {/* Back link */}
        <a
          href={`/dashboard/owner/projects/${projectId}`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline"
        >
          <IconArrowLeft className="h-4 w-4" />
          Back to Project
        </a>

        {/* Title */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold">BOQ &amp; Measurement</h1>
          <p className="text-sm text-muted-foreground">{projectName}</p>
        </div>

        {/* Source Banner */}
        {estimate && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Source
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-sm font-bold dark:bg-zinc-800">
                {estimate.estimate_number}
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
                Confirmed BOQ
              </span>
            </div>
            <div className="text-sm text-muted-foreground">
              {items.length} line items carried from the estimate
            </div>
          </div>
        )}

        {/* Info Banner */}
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-5 py-3 dark:border-blue-900/30 dark:bg-blue-900/10">
          <IconBulb className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-500" />
          <p className="text-sm text-muted-foreground">
            Every line item is one of two kinds:{" "}
            <span className="font-medium text-foreground">
              <IconTag className="mr-1 inline h-3.5 w-3.5 text-blue-500" />
              Work
            </span>{" "}
            — logged as measured done, fills towards 100% ·{" "}
            <span className="font-medium text-foreground">
              <IconPackage className="mr-1 inline h-3.5 w-3.5 text-amber-500" />
              Material
            </span>{" "}
            — logged as qty used, shows used vs remaining
          </p>
        </div>

        {/* Overall Progress Card */}
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Overall BOQ Progress</h2>
              <p className="text-xs text-muted-foreground">
                quantity-weighted across all categories
              </p>
            </div>
            <span className="text-2xl font-bold text-emerald-600">
              {overallStats.overallPct}%
            </span>
          </div>

          {/* Progress bar */}
          <div className="mb-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${Math.min(overallStats.overallPct, 100)}%` }}
            />
          </div>

          {/* Stat pills */}
          <div className="flex flex-wrap gap-3">
            <StatPill
              icon={<IconTag className="h-3.5 w-3.5" />}
              label="Work done"
              value={`${overallStats.workPct}%`}
              color="text-blue-600 dark:text-blue-400"
            />
            <StatPill
              icon={<IconPackage className="h-3.5 w-3.5" />}
              label="Material used"
              value={`${overallStats.materialPct}%`}
              color="text-amber-600 dark:text-amber-400"
            />
            <StatPill
              icon={null}
              label="Measured"
              value={fmtQty(overallStats.totalMeasured)}
              color="text-emerald-600 dark:text-emerald-400"
            />
            <StatPill
              icon={null}
              label="Agreed qty"
              value={fmtQty(overallStats.totalAgreed)}
              color="text-slate-600 dark:text-zinc-400"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-4 flex items-center gap-1 border-b border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setActiveTab("items")}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === "items"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Line Items
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("logs")}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === "logs"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Measurement Log ({logs.length})
          </button>
        </div>

        {/* LINE ITEMS TAB */}
        {activeTab === "items" && (
          <>
            {/* Section controls */}
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {openCount} of {sections.length} sections open
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={expandAll}
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  Expand all
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  Collapse all
                </button>
              </div>
            </div>

            {/* Sections */}
            {sectionSummaries.map((ss) => (
              <SectionCard
                key={ss.section.id}
                ss={ss}
                expanded={expandedSections.has(ss.section.id)}
                onToggle={() => toggleSection(ss.section.id)}
                isOwner={isOwner}
                onAddItem={() =>
                  setItemDialog({
                    open: true,
                    mode: "add",
                    sectionId: ss.section.id,
                    sectionName: ss.section.name,
                  })
                }
                onEditItem={(item) =>
                  setItemDialog({
                    open: true,
                    mode: "edit",
                    sectionId: ss.section.id,
                    sectionName: ss.section.name,
                    item,
                  })
                }
                onDeleteItem={(item) =>
                  setDeleteConfirm({
                    type: "item",
                    id: item.id,
                    label: `IT${item.item_number} — ${item.description}`,
                  })
                }
                onMeasure={(item) =>
                  setLogDialog({ open: true, mode: "add", item })
                }
                onToggleHistory={(item) => toggleHistory(item.id)}
                onToggleTrackers={(item) => toggleTrackers(item.id)}
                onRequest={(item) => openRequestDialog(item)}
                logs={logs}
                expandedHistory={expandedHistory}
                expandedTrackers={expandedTrackers}
                getProgress={getProgress}
                progressConfigs={progressConfigs}
                labourLogs={labourLogs}
                equipmentLogs={equipmentLogs}
                equipmentPlan={equipmentPlan}
                itemMaterials={itemMaterials}
                milestoneProgress={milestoneProgress}
                milestoneStatuses={milestoneStatuses}
                stockMaterials={stockMaterials}
                inventoryMaterials={inventoryMaterials}
                materialIssues={data.materialIssues}
                currentUserId={data.currentUserId}
                phases={phases}
                onSetPhase={(sectionId, phaseId) =>
                  handleSetSectionPhase(sectionId, phaseId)
                }
              />
            ))}
          </>
        )}

        {/* MEASUREMENT LOG TAB */}
        {activeTab === "logs" && (
          <div className="rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            {logs.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No measurement entries yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground dark:border-zinc-800">
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium">Item</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Qty Measured</th>
                      <th className="px-4 py-3 font-medium">Logged By</th>
                      <th className="px-4 py-3 font-medium">Notes</th>
                      <th className="px-4 py-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => {
                      const canEdit =
                        log.logged_by === data.currentUserId || isOwner;
                      return (
                        <tr
                          key={log.id}
                          className="border-b last:border-0 dark:border-zinc-800"
                        >
                          <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                            {new Date(log.logged_at).toLocaleDateString("en-IN")}
                          </td>
                          <td className="px-4 py-3">
                            {log.boq_item
                              ? `IT${log.boq_item.item_number} — ${log.boq_item.description}`
                              : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                                log.boq_item?.item_type === "work"
                                  ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400"
                                  : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400"
                              }`}
                            >
                              {log.boq_item?.item_type === "work" ? (
                                <IconTag className="h-3 w-3" />
                              ) : (
                                <IconPackage className="h-3 w-3" />
                              )}
                              {log.boq_item?.item_type === "work" ? "Measure" : "Log Use"}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-medium tabular-nums">
                            +{fmtQty(log.quantity_measured)}{" "}
                            <span className="text-muted-foreground">
                              {log.boq_item?.unit}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {log.profile?.full_name ?? log.profile?.email ?? "—"}
                          </td>
                          <td className="max-w-[200px] truncate px-4 py-3 text-muted-foreground">
                            {log.note ?? "—"}
                          </td>
                          <td className="px-4 py-3">
                            {canEdit && (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const item = items.find(
                                      (i) => i.id === log.boq_item_id
                                    );
                                    if (item)
                                      setLogDialog({
                                        open: true,
                                        mode: "edit",
                                        item,
                                        existingLog: log,
                                      });
                                  }}
                                  className="text-muted-foreground hover:text-foreground"
                                >
                                  <IconEdit className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteConfirm({
                                      type: "log",
                                      id: log.id,
                                      label: `Log entry on ${new Date(
                                        log.logged_at
                                      ).toLocaleDateString("en-IN")}`,
                                    })
                                  }
                                  className="text-muted-foreground hover:text-red-600"
                                >
                                  <IconTrash className="h-4 w-4" />
                                </button>
                              </div>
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
      </div>

      {/* ---- DIALOGS ---- */}

      {/* Add/Edit Item */}
      <BoqItemDialog
        open={itemDialog.open}
        onOpenChange={(o) =>
          setItemDialog((prev) => ({ ...prev, open: o }))
        }
        projectId={projectId}
        sectionId={itemDialog.sectionId}
        sectionName={itemDialog.sectionName}
        sections={sections}
        mode={itemDialog.mode}
        item={itemDialog.item ?? null}
        units={unitList}
        linkableMaterials={inventoryMaterials}
        initialMaterials={
          itemDialog.item ? itemMaterials[itemDialog.item.id] ?? [] : []
        }
        onSuccess={() => window.location.reload()}
      />

      {/* Log Measurement */}
      {logDialog.open && logDialog.item && (
        <MeasurementLogDialog
          open={logDialog.open}
          onOpenChange={(o) =>
            setLogDialog((prev) => ({ ...prev, open: o }))
          }
          projectId={projectId}
          item={logDialog.item}
          mode={logDialog.mode}
          existingLog={
            logDialog.mode === "edit" && logDialog.existingLog
              ? {
                  id: logDialog.existingLog.id,
                  quantity_measured: logDialog.existingLog.quantity_measured,
                  note: logDialog.existingLog.note,
                }
              : null
          }
          measuredQuantity={getProgress(logDialog.item)}
          onSuccess={() => window.location.reload()}
        />
      )}

      {/* §8 Request handoff — embedded Procurement "New Material Request" dialog */}
      {requestDialog.open && requestDialog.item && requestDialog.loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" />
          <div className="relative flex w-full max-w-sm items-center gap-3 rounded-2xl bg-white p-6 shadow-lg dark:bg-zinc-900">
            <IconLoader2 className="h-5 w-5 animate-spin text-blue-600" />
            <p className="text-sm text-muted-foreground">
              Loading materials…
            </p>
          </div>
        </div>
      )}

      {requestDialog.open && requestDialog.item && requestDialog.error && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg dark:bg-zinc-900">
            <p className="text-sm font-medium text-destructive">
              {requestDialog.error}
            </p>
            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeRequestDialog}
                className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  requestDialog.item && openRequestDialog(requestDialog.item)
                }
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      )}

      {requestDialog.open &&
        requestDialog.item &&
        !requestDialog.loading &&
        !requestDialog.error &&
        requestDialog.materials &&
        requestDialog.vendors && (
          <MaterialRequestDialog
            open={requestDialog.open}
            onOpenChange={closeRequestDialog}
            projectId={projectId}
            materials={requestDialog.materials}
            vendors={requestDialog.vendors}
            boqItem={{
              id: requestDialog.item.id,
              description: requestDialog.item.description,
            }}
          />
        )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setDeleteConfirm(null)}
          />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-lg dark:bg-zinc-900">
            <h3 className="text-lg font-semibold">
              Delete {deleteConfirm.type === "item" ? "Item" : "Log Entry"}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Are you sure you want to delete{" "}
              <span className="font-medium text-foreground">
                {deleteConfirm.label}
              </span>
              ? This cannot be undone.
            </p>
            {deleteError && (
              <p className="mt-3 text-sm text-red-600">{deleteError}</p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Sub-components                                                     */
/* ================================================================== */

function StatPill({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-800">
      {icon && <span className={color}>{icon}</span>}
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold ${color}`}>{value}</span>
    </div>
  );
}

/* ---- Section Card ---- */

function SectionCard({
  ss,
  expanded,
  onToggle,
  isOwner,
  onAddItem,
  onEditItem,
  onDeleteItem,
  onMeasure,
  onToggleHistory,
  onToggleTrackers,
  onRequest,
  logs,
  expandedHistory,
  expandedTrackers,
  getProgress,
  progressConfigs,
  labourLogs,
  equipmentLogs,
  equipmentPlan,
  itemMaterials,
  milestoneProgress,
  milestoneStatuses,
  stockMaterials,
  inventoryMaterials,
  materialIssues,
  currentUserId,
  phases,
  onSetPhase,
}: {
  ss: SectionSummary;
  expanded: boolean;
  onToggle: () => void;
  isOwner: boolean;
  onAddItem: () => void;
  onEditItem: (item: BoqItem) => void;
  onDeleteItem: (item: BoqItem) => void;
  onMeasure: (item: BoqItem) => void;
  onToggleHistory: (item: BoqItem) => void;
  onToggleTrackers: (item: BoqItem) => void;
  onRequest: (item: BoqItem) => void;
  logs: BoqMeasurementLog[];
  expandedHistory: Set<string>;
  expandedTrackers: Set<string>;
  getProgress: (item: BoqItem) => number;
  progressConfigs: Record<string, BoqItemProgressConfig>;
  labourLogs: Record<string, BoqLabourLog[]>;
  equipmentLogs: Record<string, BoqEquipmentLog[]>;
  equipmentPlan: Record<string, BoqEquipmentPlan[]>;
  itemMaterials: Record<string, BoqItemMaterial[]>;
  milestoneProgress: Record<string, number>;
  milestoneStatuses: Record<string, string>;
  stockMaterials: Record<string, number>;
  inventoryMaterials: BoqMaterial[];
  materialIssues: Record<string, BoqMaterialIssue[]>;
  currentUserId: string;
  phases: BoqProjectPhase[];
  onSetPhase: (sectionId: string, phaseId: string | null) => void;
}) {
  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      {/* Header — always visible */}
      <div className="flex w-full items-center justify-between px-5 py-4">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-center gap-3 text-left transition hover:opacity-80"
        >
          <IconChevronRight
            className={`h-5 w-5 text-muted-foreground transition-transform ${
              expanded ? "rotate-90" : ""
            }`}
          />
          <h3 className="font-semibold">{ss.section.name}</h3>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-muted-foreground dark:bg-zinc-800">
            {ss.itemCount} items
          </span>
          <span className="text-xs text-muted-foreground">
            {ss.workCount} work · {ss.materialCount} material
          </span>
        </button>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            {fmtQty(ss.agreedQty)} units agreed · {ss.progressPct}% done
          </span>
          {isOwner && phases.length > 0 && (
            <label className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Phase
              </span>
              <select
                value={ss.section.phase_id ?? ""}
                onChange={(e) =>
                  onSetPhase(
                    ss.section.id,
                    e.target.value === "" ? null : e.target.value
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:ring-blue-900/40"
              >
                <option value="">No phase</option>
                {phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sequence}. {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {isOwner && (
            <button
              type="button"
              onClick={onAddItem}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
            >
              <IconPlus className="h-3.5 w-3.5" />
              Add Item
            </button>
          )}
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-slate-100 px-5 py-4 dark:border-zinc-800">
          {/* Stats row */}
          <div className="mb-4 grid grid-cols-4 gap-3">
            <MiniStat
              label="Agreed Qty"
              value={fmtQty(ss.agreedQty)}
            />
            <MiniStat
              label="Measured"
              value={fmtQty(ss.measuredQty)}
            />
            <MiniStat
              label="Remaining"
              value={fmtQty(Math.max(0, ss.agreedQty - ss.measuredQty))}
            />
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Progress
              </p>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-blue-500"
                    style={{ width: `${Math.min(ss.progressPct, 100)}%` }}
                  />
                </div>
                <span className="text-xs font-semibold tabular-nums">
                  {ss.progressPct}%
                </span>
              </div>
            </div>
          </div>

          {/* Items table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground dark:border-zinc-800">
                  <th className="px-2 py-2 font-medium">#</th>
                  <th className="px-2 py-2 font-medium">Item</th>
                  <th className="px-2 py-2 font-medium text-right">Agreed Qty</th>
                  <th className="px-2 py-2 font-medium text-right">Done</th>
                  <th className="px-2 py-2 font-medium text-right">Left</th>
                  <th className="px-2 py-2 font-medium">% Progress</th>
                  <th className="px-2 py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {ss.items.map((item) => {
                  const measured = getProgress(item);
                  const left = Math.max(0, item.agreed_quantity - measured);
                  const pct =
                    item.agreed_quantity > 0
                      ? Math.round((measured / item.agreed_quantity) * 1000) / 10
                      : 0;
                  const isWork = item.item_type === "work";
                  const hasTrackers = item.kind === "work";
                  const historyOpen = expandedHistory.has(item.id);
                  const trackersOpen = hasTrackers && expandedTrackers.has(item.id);
                  const historyRows = historyOpen
                    ? buildHistoryRows(item, logs)
                    : [];

                  return (
                    <Fragment key={item.id}>
                      <tr className="border-b dark:border-zinc-800">
                      <td className="px-2 py-3 font-medium text-muted-foreground">
                        {item.item_number}
                      </td>
                      <td className="px-2 py-3">
                        <span className="font-medium">{item.description}</span>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${kindPillColor(item.kind)}`}
                          >
                            {kindLabel(item.kind)}
                          </span>
                          {item.linked_material_item && (
                            <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-900/20 dark:text-blue-400">
                              <IconLink className="h-3 w-3" />
                              Material linked
                            </span>
                          )}
                          <span className="text-[11px] text-muted-foreground">
                            {item.unit}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">
                        {fmtQty(item.agreed_quantity)}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          {isWork ? (
                            <IconTag className="h-3 w-3 text-blue-500" />
                          ) : (
                            <IconPackage className="h-3 w-3 text-amber-500" />
                          )}
                          {fmtQty(measured)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">
                        {isWork
                          ? fmtQty(left)
                          : `${fmtQty(left)} left`}
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                            <div
                              className={`h-full rounded-full ${progressColor(item.item_type)}`}
                              style={{ width: `${Math.min(pct, 100)}%` }}
                            />
                          </div>
                          <span className="text-xs tabular-nums">{pct}%</span>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* Measure / Log Use */}
                          <button
                            type="button"
                            onClick={() => onMeasure(item)}
                            className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400"
                          >
                            {isWork ? (
                              <IconTag className="h-3 w-3" />
                            ) : (
                              <IconPackage className="h-3 w-3" />
                            )}
                            {isWork ? "Measure" : "Log Use"}
                          </button>

                          {/* History — toggles the inline §6c history row */}
                          <button
                            type="button"
                            onClick={() => onToggleHistory(item)}
                            aria-pressed={historyOpen}
                            title="View measurement history"
                            className={`rounded-md p-1 transition ${
                              historyOpen
                                ? "text-primary"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <IconHistory className="h-4 w-4" />
                          </button>

                          {/* Trackers — per-tracker progress panel for
                              kind=work items */}
                          {hasTrackers && (
                            <button
                              type="button"
                              onClick={() => onToggleTrackers(item)}
                              aria-pressed={trackersOpen}
                              title="Configure progress trackers"
                              className={`rounded-md p-1 transition ${
                                trackersOpen
                                  ? "text-primary"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              <IconGauge className="h-4 w-4" />
                            </button>
                          )}

                          {/* Request — opens the embedded Procurement
                              material-request dialog for this item (§8). */}
                          {!isWork && (
                            <button
                              type="button"
                              onClick={() => onRequest(item)}
                              title="Create a material request in Procurement"
                              className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 transition hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:hover:bg-amber-900/30"
                            >
                              Request
                            </button>
                          )}

                          {/* Edit */}
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => onEditItem(item)}
                              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
                            >
                              <IconEdit className="h-4 w-4" />
                            </button>
                          )}

                          {/* Delete */}
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item)}
                              className="rounded-md p-1 text-muted-foreground hover:text-red-600"
                            >
                              <IconTrash className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                      </tr>

                      {/* §6c inline history — measured entries + 20% milestone badges */}
                      {historyOpen && (
                        <tr className="border-b bg-slate-50/70 dark:border-zinc-800 dark:bg-zinc-800/40">
                          <td colSpan={7} className="px-4 py-3">
                            <div className="mb-2 text-[11px] text-muted-foreground">
                              Every measured entry — milestones show when each
                              20% step was crossed
                            </div>
                            {historyRows.length === 0 ? (
                              <p className="py-2 text-center text-xs text-muted-foreground">
                                No measurement entries for this item.
                              </p>
                            ) : (
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="border-b text-left text-[10px] uppercase tracking-wider text-muted-foreground dark:border-zinc-800">
                                    <th className="py-1.5 pr-3 font-medium">Date</th>
                                    <th className="py-1.5 pr-3 font-medium">
                                      Qty (this entry)
                                    </th>
                                    <th className="py-1.5 pr-3 font-medium">
                                      Cumulative
                                    </th>
                                    <th className="py-1.5 pr-3 font-medium">
                                      % Complete
                                    </th>
                                    <th className="py-1.5 pr-3 font-medium">
                                      Milestone
                                    </th>
                                    <th className="py-1.5 pr-3 font-medium">Note</th>
                                    <th className="py-1.5 font-medium">By</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {historyRows.map(
                                    ({
                                      log,
                                      runningTotal,
                                      progressPct,
                                      milestone,
                                    }) => (
                                      <tr
                                        key={log.id}
                                        className="border-b last:border-0 dark:border-zinc-800"
                                      >
                                        <td className="whitespace-nowrap py-1.5 pr-3 text-muted-foreground">
                                          {formatLogTime(log.logged_at)}
                                        </td>
                                        <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums">
                                          +{fmtQty(log.quantity_measured)}{" "}
                                          <span className="text-muted-foreground">
                                            {item.unit}
                                          </span>
                                        </td>
                                        <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums">
                                          {fmtQty(runningTotal)}{" "}
                                          <span className="text-muted-foreground">
                                            {item.unit}
                                          </span>
                                        </td>
                                        <td className="py-1.5 pr-3 tabular-nums">
                                          {Math.round(progressPct)}%
                                        </td>
                                        <td className="py-1.5 pr-3">
                                          {milestone !== null ? (
                                            <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
                                              {milestone}% ✓
                                            </span>
                                          ) : (
                                            <span className="text-muted-foreground">
                                              —
                                            </span>
                                          )}
                                        </td>
                                        <td className="max-w-[180px] truncate py-1.5 pr-3 text-muted-foreground">
                                          {log.note ?? "—"}
                                        </td>
                                        <td className="py-1.5 text-muted-foreground">
                                          {log.profile?.full_name ??
                                            log.profile?.email ??
                                            "—"}
                                        </td>
                                      </tr>
                                    )
                                  )}
                                </tbody>
                              </table>
                            )}
                          </td>
                        </tr>
                      )}

                      {/* Progress trackers — optional per-tracker panel */}
                      {trackersOpen && (
                        <tr className="border-b bg-slate-50/70 dark:border-zinc-800 dark:bg-zinc-800/40">
                          <td colSpan={7} className="px-4 py-3">
                            <ProgressTrackerPanel
                              projectId={ss.section.project_id}
                              item={item}
                              measured={measured}
                              config={progressConfigs[item.id]}
                              labourLogs={labourLogs[item.id] ?? []}
                              equipmentLogs={equipmentLogs[item.id] ?? []}
                              equipmentPlan={equipmentPlan[item.id] ?? []}
                              components={itemMaterials[item.id] ?? []}
                              milestoneProgress={
                                milestoneProgress[item.id] != null
                                  ? milestoneProgress[item.id]
                                  : null
                              }
                              milestoneStatus={
                                milestoneStatuses[item.id] ?? null
                              }
                              stockMaterials={stockMaterials}
                              inventoryMaterials={inventoryMaterials}
                              materialIssues={materialIssues[item.id] ?? []}
                              currentUserId={currentUserId}
                              isOwner={isOwner}
                              onChanged={() => window.location.reload()}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}
