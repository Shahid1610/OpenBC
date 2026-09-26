"use client";

import { useState, type ReactNode } from "react";
import { IconLoader2, IconTrash, IconGauge, IconPlus, IconCheck, IconX } from "@tabler/icons-react";
import type {
  BoqItem,
  BoqItemProgressConfig,
  BoqItemMaterial,
  BoqLabourLog,
  BoqEquipmentLog,
  BoqEquipmentPlan,
  BoqMaterialIssue,
  BoqMaterial,
} from "./types";
import {
  updateProgressConfig,
  logLabourUsage,
  deleteLabourLog,
  logEquipmentUsage,
  deleteEquipmentLog,
  logMaterialUsage,
} from "./actions";

interface ProgressTrackerPanelProps {
  projectId: string;
  item: BoqItem;
  measured: number;
  config?: BoqItemProgressConfig;
  labourLogs: BoqLabourLog[];
  equipmentLogs: BoqEquipmentLog[];
  equipmentPlan: BoqEquipmentPlan[];
  components: BoqItemMaterial[];
  milestoneProgress: number | null;
  milestoneStatus: string | null;
  stockMaterials: Record<string, number>;
  inventoryMaterials: BoqMaterial[];
  materialIssues: BoqMaterialIssue[];
  currentUserId: string;
  isOwner: boolean;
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
  equipmentLogs,
  equipmentPlan,
  components,
  milestoneProgress,
  milestoneStatus,
  stockMaterials,
  inventoryMaterials,
  materialIssues,
  currentUserId,
  isOwner,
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

  const labourLogged = (labourLogs ?? []).reduce(
    (s, l) => s + Number(l.headcount || 0),
    0
  );
  const labourTarget = cfg?.labour_planned_target ? Number(cfg.labour_planned_target) : 0;
  const labourPct =
    labourTarget > 0 ? (labourLogged / labourTarget) * 100 : 0;

  const equipmentPlanList = equipmentPlan ?? [];
  const equipmentLogged = (equipmentLogs ?? []).reduce(
    (s, e) => s + Number(e.usage_quantity || 0),
    0
  );
  const equipmentTarget = equipmentPlanList.reduce(
    (s, p) => s + Number(p.planned_usage || 0),
    0
  );
  const equipmentPct =
    equipmentTarget > 0 ? (equipmentLogged / equipmentTarget) * 100 : 0;

  /* Auto equal-split weights (20260930000000): every enabled tracker counts
     the same, so the overall is the simple average of their percentages —
     matching the DB's upsert_milestone_progress_for_item. */
  const enabledCount = (cfg?.material_enabled ? 1 : 0) +
    (cfg?.labour_enabled ? 1 : 0) +
    (cfg?.equipment_enabled ? 1 : 0);
  const weightedPct =
    enabledCount > 0
      ? (materialPct + labourPct + equipmentPct) / enabledCount
      : 0;

  const shownPct = milestoneProgress ?? weightedPct;

  const disabled = !cfg;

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
        <div className="text-xs text-muted-foreground">
          Item progress
          <span className="ml-2 inline-flex min-w-[3.5rem] items-center justify-center rounded-md bg-slate-100 px-2 py-1 text-sm font-semibold tabular-nums text-slate-800 dark:bg-zinc-800 dark:text-zinc-200">
            {num(shownPct)}%
          </span>
        </div>
      </div>

      {disabled && (
        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-muted-foreground dark:border-zinc-700 dark:bg-zinc-900">
          Trackers are not configured for this item yet — project owners can
          enable them in the configuration panel.
        </p>
      )}

      {isOwner && (cfg || item.kind === "work") && (
        <ConfigEditor
          projectId={projectId}
          item={item}
          config={cfg ?? null}
          equipmentPlan={equipmentPlanList}
          onSaved={onChanged}
        />
      )}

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
          projectId={projectId}
          item={item}
          labourLogged={labourLogged}
          labourTarget={labourTarget}
          labourPct={labourPct}
          logs={labourLogs}
          currentUserId={currentUserId}
          onChanged={onChanged}
          disabled={!cfg?.labour_enabled}
        />

        <EquipmentTrackerCard
          projectId={projectId}
          item={item}
          equipmentLogged={equipmentLogged}
          equipmentTarget={equipmentTarget}
          equipmentPct={equipmentPct}
          plan={equipmentPlanList}
          logs={equipmentLogs}
          currentUserId={currentUserId}
          onChanged={onChanged}
          disabled={!cfg?.equipment_enabled}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Config editor — owner only                                         */
/* ------------------------------------------------------------------ */

function ConfigEditor({
  projectId,
  item,
  config,
  equipmentPlan,
  onSaved,
}: {
  projectId: string;
  item: BoqItem;
  config: BoqItemProgressConfig | null;
  equipmentPlan: BoqEquipmentPlan[];
  onSaved: () => void;
}) {
  const [materialEnabled, setMaterialEnabled] = useState(config?.material_enabled ?? true);
  const [labourEnabled, setLabourEnabled] = useState(config?.labour_enabled ?? false);
  const [labourTarget, setLabourTarget] = useState(
    config?.labour_planned_target != null ? String(config.labour_planned_target) : ""
  );
  const [equipmentEnabled, setEquipmentEnabled] = useState(config?.equipment_enabled ?? false);
  const [equipmentPlanRows, setEquipmentPlanRows] = useState<
    { name: string; usage: string }[]
  >(() => {
    const seeded = (equipmentPlan ?? []).map((p) => ({
      name: p.equipment_name,
      usage: String(p.planned_usage),
    }));
    return seeded.length > 0
      ? seeded
      : config?.equipment_enabled
        ? [{ name: "", usage: "" }]
        : [];
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setNotice(null);
    const equipment_plan = equipmentPlanRows
      .filter((r) => r.name.trim() !== "" && parseFloat(r.usage) > 0)
      .map((r) => ({
        equipment_name: r.name.trim(),
        planned_usage: parseFloat(r.usage),
      }));
    const result = await updateProgressConfig(projectId, item.id, {
      material_enabled: materialEnabled,
      labour_enabled: labourEnabled,
      labour_planned_target: labourEnabled
        ? parseFloat(labourTarget) || null
        : null,
      equipment_enabled: equipmentEnabled,
      equipment_plan: equipmentEnabled ? equipment_plan : null,
    });
    setSaving(false);
    if (result.success) {
      setNotice("Tracker settings saved.");
      onSaved();
    } else {
      setError(result.error ?? "Failed to save tracker settings.");
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-zinc-800">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Tracker configuration
        </p>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
          Save
        </button>
      </div>

      <div className="space-y-3">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={materialEnabled}
            onChange={(e) => setMaterialEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          <span className="w-40 text-sm">Material progress</span>
          <span className="text-xs text-muted-foreground">
            cap = item&apos;s agreed / linked planned qty
          </span>
        </label>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={labourEnabled}
            onChange={(e) => setLabourEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          <span className="w-40 text-sm">Labour (headcount)</span>
          <input
            type="number"
            min={0}
            step={1}
            disabled={!labourEnabled}
            placeholder="Planned headcount"
            value={labourTarget}
            onChange={(e) => setLabourTarget(e.target.value)}
            className="w-32 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>

        <div className="space-y-2">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={equipmentEnabled}
              onChange={(e) => {
                setEquipmentEnabled(e.target.checked);
                if (e.target.checked && equipmentPlanRows.length === 0) {
                  setEquipmentPlanRows([{ name: "", usage: "" }]);
                }
              }}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span className="w-40 text-sm">Equipment</span>
            <span className="text-xs text-muted-foreground">
              planned list — each row = name + planned usage
            </span>
          </label>

          {equipmentEnabled && (
            <div className="space-y-2 pl-7">
              {equipmentPlanRows.map((row, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[minmax(0,1fr)_4.5rem_auto] items-center gap-2"
                >
                  <input
                    type="text"
                    value={row.name}
                    onChange={(e) =>
                      setEquipmentPlanRows((prev) =>
                        prev.map((r, idx) =>
                          idx === i ? { ...r, name: e.target.value } : r
                        )
                      )
                    }
                    placeholder="Equipment name"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={row.usage}
                    onChange={(e) =>
                      setEquipmentPlanRows((prev) =>
                        prev.map((r, idx) =>
                          idx === i ? { ...r, usage: e.target.value } : r
                        )
                      )
                    }
                    placeholder="Usage"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs tabular-nums outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEquipmentPlanRows((prev) =>
                        prev.filter((_, idx) => idx !== i)
                      )
                    }
                    aria-label="Remove equipment"
                    className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition hover:bg-slate-100 hover:text-red-600 dark:hover:bg-zinc-800"
                  >
                    <IconX className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setEquipmentPlanRows((prev) => [
                    ...prev,
                    { name: "", usage: "" },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-slate-400 hover:text-foreground dark:border-zinc-700"
              >
                <IconPlus className="h-3.5 w-3.5" />
                Add equipment
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span className="text-xs text-muted-foreground">
          Weights are automatic — an equal split across the enabled trackers.
        </span>
        {notice && (
          <span className="text-xs text-emerald-600">{notice}</span>
        )}
        {error && <span className="text-xs text-red-500">{error}</span>}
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
  projectId,
  item,
  labourLogged,
  labourTarget,
  labourPct,
  logs,
  currentUserId,
  onChanged,
  disabled,
}: {
  projectId: string;
  item: BoqItem;
  labourLogged: number;
  labourTarget: number;
  labourPct: number;
  logs: BoqLabourLog[];
  currentUserId: string;
  onChanged: () => void;
  disabled: boolean;
}) {
  const [headcount, setHeadcount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hc = parseInt(headcount, 10);
  const validHc = !isNaN(hc) && hc > 0;

  async function handleSubmit() {
    if (!validHc) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    const result = await logLabourUsage(projectId, {
      boq_item_id: item.id,
      headcount: hc,
    });
    setSaving(false);
    if (result.success) {
      setNotice("Labour logged.");
      setHeadcount("");
      onChanged();
    } else {
      setError(result.error ?? "Failed to log labour usage.");
    }
  }

  async function handleDelete(log: BoqLabourLog) {
    const result = await deleteLabourLog(projectId, log.id);
    if (result.success) onChanged();
    else setError(result.error ?? "Failed to delete log.");
  }

  return (
    <TrackerCard
      title="Labour"
      enabled={!disabled}
      pct={labourPct}
      requirement={
        disabled
          ? "Not enabled"
          : `${num(labourLogged)} of ${num(labourTarget)} headcount logged`
      }
    >
      {!disabled && (
        <>
          <label className="block">
            <span className="mb-1 block text-[11px] uppercase tracking-wide text-muted-foreground">
              Headcount
            </span>
            <input
              type="number"
              min={1}
              step={1}
              value={headcount}
              onChange={(e) => setHeadcount(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
              placeholder="e.g. 4"
            />
          </label>

          {error && <p className="text-xs text-red-500">{error}</p>}
          {notice && <p className="text-xs text-emerald-600">{notice}</p>}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving || !validHc}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <IconLoader2 className="h-3.5 w-3.5 animate-spin" />}
            Log labour
          </button>

          {logs.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
              {logs.slice(0, 6).map((log) => (
                <li key={log.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                  <div>
                    <span className="font-medium tabular-nums">
                      {num(Number(log.headcount))}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      {fmtDate(log.log_date)}
                    </span>
                    {log.note && (
                      <span className="ml-1 text-muted-foreground">— {log.note}</span>
                    )}
                  </div>
                  {(log.logged_by === currentUserId) && (
                    <button
                      type="button"
                      onClick={() => handleDelete(log)}
                      aria-label="Delete log"
                      className="text-muted-foreground transition hover:text-red-600"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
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
  projectId,
  item,
  equipmentLogged,
  equipmentTarget,
  equipmentPct,
  plan,
  logs,
  currentUserId,
  onChanged,
  disabled,
}: {
  projectId: string;
  item: BoqItem;
  equipmentLogged: number;
  equipmentTarget: number;
  equipmentPct: number;
  plan: BoqEquipmentPlan[];
  logs: BoqEquipmentLog[];
  currentUserId: string;
  onChanged: () => void;
  disabled: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [machineName, setMachineName] = useState("");
  const [usageQty, setUsageQty] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const uq = parseFloat(usageQty);
  const valid = machineName.trim() !== "" && !isNaN(uq) && uq > 0;

  /* Actuals grouped per planned equipment entry (matched by name). Rows that
     have no log yet show 0; logs whose name matches no plan entry are not
     shown per-row but still count toward the tracker total. */
  const loggedByName = new Map<string, number>();
  for (const l of logs ?? []) {
    const key = (l.machine_name ?? "").trim().toLowerCase();
    if (key === "") continue;
    loggedByName.set(key, (loggedByName.get(key) ?? 0) + Number(l.usage_quantity || 0));
  }

  async function handleSubmit() {
    if (!valid) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    const result = await logEquipmentUsage(projectId, {
      boq_item_id: item.id,
      machine_name: machineName.trim(),
      usage_quantity: uq,
    });
    setSaving(false);
    if (result.success) {
      setNotice("Equipment usage logged.");
      setMachineName("");
      setUsageQty("");
      setAdding(false);
      onChanged();
    } else {
      setError(result.error ?? "Failed to log equipment usage.");
    }
  }

  async function handleDelete(log: BoqEquipmentLog) {
    const result = await deleteEquipmentLog(projectId, log.id);
    if (result.success) onChanged();
    else setError(result.error ?? "Failed to delete log.");
  }

  return (
    <TrackerCard
      title="Equipment"
      enabled={!disabled}
      pct={equipmentPct}
      requirement={
        disabled
          ? "Not enabled"
          : `${num(equipmentLogged)} of ${num(equipmentTarget)} usage logged`
      }
    >
      {!disabled && (
        <>
          {plan.length > 0 ? (
            <div className="mb-2">
              <div className="grid grid-cols-[minmax(0,1fr)_4rem_4rem] items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                <span>Equipment</span>
                <span className="text-right">Planned</span>
                <span className="text-right">Logged</span>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
                {plan.map((p) => {
                  const logged =
                    loggedByName.get(p.equipment_name.trim().toLowerCase()) ?? 0;
                  return (
                    <li
                      key={p.id}
                      className="grid grid-cols-[minmax(0,1fr)_4rem_4rem] items-center gap-2 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium">{p.equipment_name}</span>
                      <span className="text-right tabular-nums text-muted-foreground">
                        {num(Number(p.planned_usage))}
                      </span>
                      <span className="text-right tabular-nums text-muted-foreground">
                        {num(Number(logged))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="mb-2 text-[11px] text-muted-foreground">
              No planned equipment yet — add it in the tracker settings above.
            </p>
          )}

          {logs.length > 0 || adding ? (
            <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_auto] items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span>Equipment name</span>
              <span className="text-right">Usage</span>
              <span className="w-6" />
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              No equipment usage logged yet.
            </p>
          )}

          {logs.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
              {logs.slice(0, 8).map((log) => (
                <li
                  key={log.id}
                  className="grid grid-cols-[minmax(0,1fr)_4.5rem_auto] items-center gap-2 py-1.5 text-xs"
                >
                  <span
                    className="truncate font-medium"
                    title={log.note ?? log.machine_name}
                  >
                    {log.machine_name}
                  </span>
                  <span className="text-right tabular-nums text-muted-foreground">
                    {num(Number(log.usage_quantity))}
                  </span>
                  {log.logged_by === currentUserId ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(log)}
                      aria-label="Delete log"
                      className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition hover:bg-slate-100 hover:text-red-600 dark:hover:bg-zinc-800"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <span className="w-6" />
                  )}
                </li>
              ))}
            </ul>
          )}

          {error && <p className="text-xs text-red-500">{error}</p>}
          {notice && <p className="text-xs text-emerald-600">{notice}</p>}

          {adding ? (
            <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_auto] items-center gap-2 border-t border-slate-100 pt-2 dark:border-zinc-800">
              <input
                type="text"
                autoFocus
                value={machineName}
                onChange={(e) => setMachineName(e.target.value)}
                placeholder="Equipment name"
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
              />
              <input
                type="number"
                min={0}
                step="any"
                value={usageQty}
                onChange={(e) => setUsageQty(e.target.value)}
                placeholder="Usage"
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs tabular-nums outline-none transition focus:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900"
              />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={saving || !valid}
                  aria-label="Save equipment"
                  className="flex h-6 w-6 items-center justify-center rounded text-emerald-600 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-emerald-900/20"
                >
                  {saving ? (
                    <IconLoader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <IconCheck className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdding(false);
                    setMachineName("");
                    setUsageQty("");
                    setError(null);
                  }}
                  aria-label="Cancel"
                  className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition hover:bg-slate-100 dark:hover:bg-zinc-800"
                >
                  <IconX className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAdding(true);
                setNotice(null);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-slate-400 hover:text-foreground dark:border-zinc-700"
            >
              <IconPlus className="h-4 w-4" />
              Add
            </button>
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
  pct: number;
  requirement: string;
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
        <span
          className={`text-xs tabular-nums font-semibold ${
            enabled ? "text-slate-800 dark:text-zinc-200" : "text-muted-foreground"
          }`}
        >
          {num(pct)}%
        </span>
      </div>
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
      <p className="mb-3 text-[11px] text-muted-foreground">{requirement}</p>
      <div className="space-y-2">{children}</div>
    </div>
  );
}