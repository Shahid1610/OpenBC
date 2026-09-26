"use client";

import { useState, type ReactNode } from "react";
import { IconLoader2, IconGauge } from "@tabler/icons-react";
import type {
  BoqItem,
  BoqItemProgressConfig,
  BoqItemMaterial,
  BoqLabourLog,
  BoqEquipmentPlan,
  BoqMaterialIssue,
  BoqMaterial,
} from "./types";
import {
  logMaterialUsage,
} from "./actions";

interface ProgressTrackerPanelProps {
  projectId: string;
  item: BoqItem;
  measured: number;
  config?: BoqItemProgressConfig;
  labourLogs: BoqLabourLog[];
  equipmentPlan: BoqEquipmentPlan[];
  components: BoqItemMaterial[];
  milestoneProgress: number | null;
  milestoneStatus: string | null;
  stockMaterials: Record<string, number>;
  inventoryMaterials: BoqMaterial[];
  materialIssues: BoqMaterialIssue[];
  onChanged: () => void;
}

function num(v: number): string {
  return Number(v.toFixed(2)).toLocaleString("en-IN");
}

function fmtDate(d: string): string {
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function ProgressTrackerPanel({
  projectId,
  item,
  measured,
  config,
  labourLogs,
  equipmentPlan,
  components,
  milestoneProgress,
  milestoneStatus,
  stockMaterials,
  inventoryMaterials,
  materialIssues,
  onChanged,
}: ProgressTrackerPanelProps) {
  const cfg = config;

  /* Material progress: with BOM components (20261002000000) it's the summed
     logged-vs-required across the item's component materials; otherwise the
     legacy measured-vs-agreed figure. */
  const componentIssued = new Map<string, number>();
  for (const iss of materialIssues ?? []) {
    if (!iss.material_id) continue;
    componentIssued.set(
      iss.material_id,
      (componentIssued.get(iss.material_id) ?? 0) + Number(iss.quantity || 0)
    );
  }
  const componentRequiredTotal = (components ?? []).reduce(
    (s, c) => s + Number(c.required_quantity || 0),
    0
  );
  const componentLoggedTotal = (components ?? []).reduce(
    (s, c) => s + (componentIssued.get(c.material_id) ?? 0),
    0
  );
  const hasComponents = (components ?? []).length > 0;

  const materialPct = cfg?.material_enabled
    ? hasComponents
      ? componentRequiredTotal > 0
        ? (componentLoggedTotal / componentRequiredTotal) * 100
        : 0
      : item.agreed_quantity > 0
        ? (measured / item.agreed_quantity) * 100
        : 0
    : 0;

  const equipmentPlanList = equipmentPlan ?? [];

  /* Material progress is the only tracker that drives the overall % (and the
     stored milestone — 20261005000000). Lab/Equipment are info-only. */
  const shownPct = milestoneProgress ?? materialPct;

  /* No configured/enabled trackers at all — drop the whole section. */
  if (
    !cfg ||
    (!cfg.material_enabled && !cfg.labour_enabled && !cfg.equipment_enabled)
  ) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <IconGauge className="h-4 w-4 text-blue-500" />
          Progress trackers
          {milestoneStatus === "completed" ? (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
              Completed
            </span>
          ) : shownPct > 0 ? (
            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-900/40 dark:text-blue-400">
              In progress
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground dark:bg-zinc-800">
              Not started
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <MaterialTrackerCard
          projectId={projectId}
          item={item}
          measured={measured}
          config={cfg}
          components={components}
          stockMaterials={stockMaterials}
          inventoryMaterials={inventoryMaterials}
          issues={materialIssues}
          onChanged={onChanged}
        />

        <LabourTrackerCard
          logs={labourLogs}
          plan={cfg?.labour_planned_target ?? null}
          disabled={!cfg?.labour_enabled}
        />

        <EquipmentTrackerCard
          plan={equipmentPlanList}
          disabled={!cfg?.equipment_enabled}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Material tracker card                                              */
/* ------------------------------------------------------------------ */

function MaterialTrackerCard({
  projectId,
  item,
  measured,
  config,
  components,
  stockMaterials,
  inventoryMaterials,
  issues,
  onChanged,
}: {
  projectId: string;
  item: BoqItem;
  measured: number;
  config?: BoqItemProgressConfig;
  components?: BoqItemMaterial[];
  stockMaterials: Record<string, number>;
  inventoryMaterials: BoqMaterial[];
  issues: BoqMaterialIssue[];
  onChanged: () => void;
}) {
  const enabled = config?.material_enabled ?? true;
  const comps = components ?? [];

  const [materialId, setMaterialId] = useState(
    comps[0]?.material_id ?? inventoryMaterials[0]?.id ?? ""
  );
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /* Per-material issued totals ('issued' inventory movements against this
     BOQ item, i.e. the ledger rows material usage logging creates). */
  const loggedByMaterial = new Map<string, number>();
  for (const iss of issues ?? []) {
    if (!iss.material_id) continue;
    loggedByMaterial.set(
      iss.material_id,
      (loggedByMaterial.get(iss.material_id) ?? 0) + Number(iss.quantity || 0)
    );
  }

  /* BOM mode (20261002000000): each component material carries a required
     quantity. Progress = summed logged ÷ total required across components;
     logging is locked to those component materials. Legacy: the single linked
     material line, or the free-choice stock dropdown. */
  const hasComponents = comps.length > 0;
  const linked = item.linked_material_item ?? null;
  const componentRequiredTotal = comps.reduce(
    (s, c) => s + Number(c.required_quantity || 0),
    0
  );
  const componentLoggedTotal = comps.reduce(
    (s, c) => s + (loggedByMaterial.get(c.material_id) ?? 0),
    0
  );
  const effectiveMaterialId = hasComponents
    ? materialId || comps[0]?.material_id || ""
    : linked
      ? linked.material_id
      : materialId || inventoryMaterials[0]?.id || "";
  const selectedComponent = effectiveMaterialId
    ? comps.find((c) => c.material_id === effectiveMaterialId) ?? null
    : null;

  const materialMeasured = hasComponents
    ? componentLoggedTotal
    : linked
      ? linked.measured_quantity
      : measured;
  const materialAgreed = hasComponents
    ? componentRequiredTotal
    : linked
      ? linked.agreed_quantity
      : item.agreed_quantity;
  const pct = materialAgreed > 0 ? (materialMeasured / materialAgreed) * 100 : 0;
  const remaining = Math.max(0, materialAgreed - materialMeasured);

  const selectedStock =
    effectiveMaterialId && stockMaterials[effectiveMaterialId] != null
      ? Number(stockMaterials[effectiveMaterialId])
      : null;
  const hasAnyStock = effectiveMaterialId != null && (selectedStock ?? 0) > 0;
  const qty = parseFloat(quantity);
  const validQty = !isNaN(qty) && qty > 0;
  const beyondStock = selectedStock != null && validQty && qty > selectedStock;
  const qtyUnit =
    selectedComponent?.unit_of_measure ?? linked?.unit ?? item.unit ?? "unit";

  async function handleSubmit() {
    if (!validQty || !effectiveMaterialId || beyondStock) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    const result = await logMaterialUsage(projectId, {
      boq_item_id: item.id,
      material_id: effectiveMaterialId,
      quantity: qty,
      note: note || undefined,
    });
    setSaving(false);
    if (result.success) {
      setNotice("Material usage logged.");
      setQuantity("");
      setNote("");
      onChanged();
    } else {
      setError(result.error ?? "Failed to log material usage.");
    }
  }

  return (
    <TrackerCard
      title="Material progress"
      enabled={enabled}
      pct={pct}
      requirement={
        hasComponents
          ? `${num(materialMeasured)} of ${num(materialAgreed)} units logged across ${comps.length} materials`
          : linked
            ? `${num(materialMeasured)} of ${num(materialAgreed)} ${linked.unit || "units"} logged of planned material`
            : `${num(remaining)} of ${num(item.agreed_quantity)} ${item.unit || "units"} remaining`
      }
    >
      {enabled && (
        <>
          {hasComponents ? (
            <div className="space-y-2">
              <div className="rounded-lg border border-dashed border-slate-300 px-2 py-1.5 text-xs dark:border-zinc-700">
                <p className="mb-1 font-medium">Required materials</p>
                <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {comps.map((c) => {
                    const logged = loggedByMaterial.get(c.material_id) ?? 0;
                    const req = Number(c.required_quantity || 0);
                    const cpct = req > 0 ? Math.min((logged / req) * 100, 100) : 0;
                    return (
                      <li key={c.id} className="py-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium">
                            {c.material_name ?? "Material"}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {num(logged)} of {num(req)} {c.unit_of_measure ?? ""}
                          </span>
                        </div>
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{ width: `${cpct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <label className="block">
                <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">
                  Log against material
                </span>
                <select
                  value={effectiveMaterialId ?? ""}
                  onChange={(e) => setMaterialId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {comps.map((c) => (
                    <option key={c.material_id} value={c.material_id}>
                      {c.material_name ?? "Material"} — {num(stockMaterials[c.material_id] ?? 0)} {c.unit_of_measure ?? ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : linked ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-2 py-1.5 text-xs dark:border-zinc-700">
              <p className="font-medium">
                {linked.material_name ?? "Material"}
                <span className="ml-1 text-muted-foreground">
                  ({linked.unit})
                </span>
              </p>
              <p className="mt-0.5 text-muted-foreground">
                Linked from this work item — planned {num(materialAgreed)}{" "}
                {linked.unit}
                {hasAnyStock
                  ? `, ${num(selectedStock ?? 0)} available on site`
                  : ", no stock on site yet"}
              </p>
            </div>
          ) : (
            <label className="block">
              <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">
                Material (from project stock)
              </span>
              <select
                value={effectiveMaterialId ?? ""}
                onChange={(e) => setMaterialId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
              >
                {inventoryMaterials.length === 0 && (
                  <option value="">No stock on this project</option>
                )}
                {inventoryMaterials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {num(stockMaterials[m.id] ?? 0)} {m.unit_of_measure}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">
              Quantity ({qtyUnit})
            </span>
            <input
              type="number"
              min={0}
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
              placeholder={hasAnyStock ? `Available: ${num(selectedStock ?? 0)}` : "Enter quantity"}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">
              Note
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
              placeholder="Optional"
            />
          </label>

          {beyondStock && (
            <p className="text-xs text-red-500">
              Quantity exceeds available stock ({num(selectedStock ?? 0)}).
            </p>
          )}
          {error && <p className="text-xs text-red-500">{error}</p>}
          {notice && <p className="text-xs text-emerald-600">{notice}</p>}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || !validQty || !effectiveMaterialId || beyondStock}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
            Log material usage
          </button>

          {issues.length > 0 && (
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-wide text-muted-foreground">
                Used for this item
              </p>
              <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
                {issues.slice(0, 6).map((issue) => (
                  <li
                    key={issue.id}
                    className="flex items-center justify-between gap-2 py-1.5 text-xs"
                  >
                    <div>
                      <span className="font-medium">
                        {issue.material_name ?? "Material"}
                      </span>{" "}
                      <span className="tabular-nums">
                        × {num(issue.quantity)}{" "}
                        {issue.unit_of_measure ?? ""}
                      </span>
                      <span className="ml-1 text-muted-foreground">
                        · {fmtDate(issue.created_at)}
                      </span>
                      {issue.notes && (
                        <span className="block text-muted-foreground">
                          {issue.notes}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </TrackerCard>
  );
}

/* ------------------------------------------------------------------ */
/*  Labour tracker card                                                */
/* ------------------------------------------------------------------ */

function LabourTrackerCard({
  logs,
  plan,
  disabled,
}: {
  logs: BoqLabourLog[];
  plan?: number | null;
  disabled: boolean;
}) {
  const total = (logs ?? []).reduce(
    (sum, l) => sum + Number(l.headcount || 0),
    0
  );
  const days = new Set(
    (logs ?? [])
      .map((l) => l.log_date?.slice(0, 10) ?? "")
      .filter(Boolean)
  ).size;

  return (
    <TrackerCard title="Labour" enabled={!disabled} requirement={disabled ? "Not enabled" : undefined}>
      {!disabled && (
        <>
          {plan != null && plan > 0 && (
            <p className="flex items-baseline gap-2">
              <span className="text-sm font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                {num(plan)} planned workers
              </span>
              <span className="text-[11px] text-muted-foreground">
                headcount target
              </span>
            </p>
          )}
          {logs.length > 0 && (
            <p className="flex items-baseline gap-2">
              <span className="text-sm font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                {num(total)} workers
              </span>
              <span className="text-[11px] text-muted-foreground">
                across {days} {days === 1 ? "day" : "days"}
              </span>
            </p>
          )}
          {logs.length > 0 ? (
            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-zinc-800">
              <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1.5fr)] items-center gap-2 bg-slate-50 px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground dark:bg-zinc-900">
                <span>Date</span>
                <span className="text-right">Workers</span>
                <span>Note</span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
                {logs.map((log) => (
                  <li
                    key={log.id}
                    className="grid grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1.5fr)] items-center gap-2 px-2 py-1.5 text-xs"
                  >
                    <span className="text-muted-foreground">
                      {fmtDate(log.log_date)}
                    </span>
                    <span className="text-right font-medium tabular-nums">
                      {num(Number(log.headcount))}
                    </span>
                    <span
                      className="truncate text-muted-foreground"
                      title={log.note ?? undefined}
                    >
                      {log.note || "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              No labour headcount logged.
            </p>
          )}
        </>
      )}
    </TrackerCard>
  );
}

/* ------------------------------------------------------------------ */
/*  Equipment tracker card                                             */
/* ------------------------------------------------------------------ */

function EquipmentTrackerCard({
  plan,
  disabled,
}: {
  plan: BoqEquipmentPlan[];
  disabled: boolean;
}) {
  return (
    <TrackerCard title="Equipment" enabled={!disabled} requirement={disabled ? "Not enabled" : undefined}>
      {!disabled && (
        <>
          {plan.length > 0 ? (
            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-zinc-800">
              <div className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-2 bg-slate-50 px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground dark:bg-zinc-900">
                <span>Equipment</span>
                <span className="text-right">Usage</span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
                {plan.map((p) => (
                  <li
                    key={p.id}
                    className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-2 px-2 py-1.5 text-xs"
                  >
                    <span className="truncate font-medium">{p.equipment_name}</span>
                    <span className="text-right tabular-nums text-muted-foreground">
                      {num(Number(p.planned_usage))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              No equipment planned for this work item.
            </p>
          )}
        </>
      )}
    </TrackerCard>
  );
}

/* ------------------------------------------------------------------ */
/*  Shared card shell                                                  */
/* ------------------------------------------------------------------ */

function TrackerCard({
  title,
  enabled,
  pct,
  requirement,
  children,
}: {
  title: string;
  enabled: boolean;
  pct?: number;
  requirement?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border p-4 dark:border-zinc-800 ${
        enabled ? "border-slate-200" : "border-dashed border-slate-300 dark:border-zinc-700"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        {pct !== undefined && (
          <span
            className={`text-xs tabular-nums font-semibold ${
              enabled ? "text-slate-800 dark:text-zinc-200" : "text-muted-foreground"
            }`}
          >
            {num(pct)}%
          </span>
        )}
      </div>
      {pct !== undefined && (
        <div className="mb-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            <div
              className={`h-full rounded-full ${
                title === "Labour"
                  ? "bg-emerald-500"
                  : title === "Equipment"
                    ? "bg-purple-500"
                    : "bg-blue-500"
              }`}
              style={{ width: `${Math.min(pct, 100)}%` }}
            />
          </div>
        </div>
      )}
      {requirement && (
        <p className="mb-3 text-[11px] text-muted-foreground">{requirement}</p>
      )}
      <div className="space-y-2">{children}</div>
    </div>
  );
}