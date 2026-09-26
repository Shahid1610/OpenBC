"use client";

import { useState, useEffect } from "react";
import { IconX, IconPlus } from "@tabler/icons-react";
import type { BoqItem, BoqItemType, BoqItemKind, BoqMaterial, BoqSection, BoqItemMaterial, BoqItemProgressConfig } from "./types";
import { createBoqItem, updateBoqItem } from "./actions";
import type { ProgressConfigInput } from "./actions";

const WORK_KINDS: { value: BoqItemKind; label: string }[] = [
  { value: "work", label: "Work" },
  { value: "labour", label: "Labour" },
  { value: "equipment_hire", label: "Equipment hire" },
];

/* 'work' is the default selectable kind — it is the only kind that gets a
   progress-tracker configuration (seeded with Material @ 100% on insert). */
const DEFAULT_WORK_KIND: BoqItemKind = WORK_KINDS[0].value;

interface BoqItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  sectionId: string;
  sectionName: string;
  sections: BoqSection[];
  mode: "add" | "edit";
  item?: BoqItem | null;
  linkableMaterials: BoqMaterial[];
  /* Existing material components for the item being edited (20261002000000). */
  initialMaterials?: BoqItemMaterial[];
  /* Saved progress-tracker config (boq_item_progress_config) for the item
     being edited — pre-fills the tracker toggles so edits can change them. */
  progressConfig?: BoqItemProgressConfig | null;
  /* Saved equipment plan names for the item being edited. */
  initialEquipmentPlan?: string[];
  onSuccess: () => void;
}

export function BoqItemDialog({
  open,
  onOpenChange,
  projectId,
  sectionId,
  sectionName,
  sections,
  mode, 
  item,
  linkableMaterials,
  initialMaterials,
  progressConfig,
  initialEquipmentPlan,
  onSuccess,
}: BoqItemDialogProps) {
  /* Type is fixed: every line item is a Work-done item. Only legacy Material
     rows (item_type = 'material' on the backing row) keep their type when an
     existing item is being edited. */
  const itemType: BoqItemType = item?.item_type ?? "work";
  const [kind, setKind] = useState<BoqItemKind>(
    item?.kind ?? DEFAULT_WORK_KIND
  );
  const [selectedSectionId, setSelectedSectionId] = useState(sectionId);
  const [materialId, setMaterialId] = useState(item?.material_id ?? "");
  const [name, setName] = useState(item?.name ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [unit, setUnit] = useState(item?.unit ?? "");

  const [matEnabled, setMatEnabled] = useState(true);
  const [labEnabled, setLabEnabled] = useState(false);
  const [labTarget, setLabTarget] = useState("");
  const [eqEnabled, setEqEnabled] = useState(false);
  const [equipmentPlan, setEquipmentPlan] = useState<string[]>([]);

  /* Material components / BOM (20261002000000) — multiple inventory materials
     this work item consumes, each with a required quantity. Drives the
     per-material progress tracker. */
  const [materialRows, setMaterialRows] = useState<{
    material_id: string;
    quantity: string;
  }[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setKind(item?.kind ?? DEFAULT_WORK_KIND);
      setSelectedSectionId(sectionId);
      setMaterialId(item?.material_id ?? "");
      setName(item?.name ?? "");
      setNote(item?.note ?? "");
      setUnit(item?.unit ?? "");
      setError(null);
      setMatEnabled(progressConfig?.material_enabled ?? true);
      setLabEnabled(progressConfig?.labour_enabled ?? false);
      setLabTarget(
        progressConfig?.labour_planned_target
          ? String(progressConfig.labour_planned_target)
          : ""
      );
      setEqEnabled(progressConfig?.equipment_enabled ?? false);
      setEquipmentPlan(
        progressConfig?.equipment_enabled ? (initialEquipmentPlan ?? []) : []
      );
      setMaterialRows(
        (initialMaterials ?? []).map((m) => ({
          material_id: m.material_id,
          quantity: String(m.required_quantity),
        }))
      );
    }
  }, [open, item, sectionId, progressConfig, initialEquipmentPlan]);

  /* Reset kind when item_type changes — material items always have
     kind = 'material' ('consumable' was removed from the backing enum,
     so there is nothing to choose between for material rows). */
  useEffect(() => {
    if (itemType === "material") {
      setKind("material");
    } else if (!WORK_KINDS.some((k) => k.value === kind)) {
      setKind(DEFAULT_WORK_KIND);
    }
  }, [itemType, kind]);
  if (!open) return null;

  function pickMaterial(id: string) {
    setMaterialId(id);
    const mat = linkableMaterials.find((m) => m.id === id);
    if (mat?.unit_of_measure?.trim()) {
      setUnit(mat.unit_of_measure.trim());
    }
  }

  async function handleSubmit() {
    const finalUnit = unit.trim();

    /* Agreed quantity is no longer collected on the form — new items default
       to 100 (so measured value doubles as a percentage: measured/100 x 100);
       edits keep the item's committed quantity. */
    const agreedQty =
      mode === "edit" ? (item?.agreed_quantity ?? 100) : 100;

    /* Tracker config only applies to new kind=work items — defaults are
       Material enabled (its cap is the item's agreed quantity). Weights are
       auto = equal split among enabled trackers. */
    const equipmentPlanRows = equipmentPlan
      .filter((name) => name.trim() !== "")
      .map((name) => ({
        equipment_name: name.trim(),
        planned_usage: 0,
      }));
    const trackerConfig: ProgressConfigInput | undefined =
      kind === "work"
        ? {
            material_enabled: matEnabled,
            labour_enabled: labEnabled,
            labour_planned_target: labEnabled
              ? parseFloat(labTarget) || null
              : null,
            equipment_enabled: eqEnabled,
            equipment_plan: eqEnabled ? equipmentPlanRows : null,
          }
        : undefined;

    if (trackerConfig) {
      if (trackerConfig.labour_enabled &&
          (!trackerConfig.labour_planned_target ||
            trackerConfig.labour_planned_target <= 0)) {
        setError("A labour cap (planned headcount) greater than 0 is required.");
        return;
      }
      if (
        trackerConfig.equipment_enabled &&
        (!equipmentPlanRows || equipmentPlanRows.length === 0)
      ) {
        setError(
          "Add at least one planned equipment (name)."
        );
        return;
      }
    }

    /* Material components (BOM) — every row must have a material and a
       positive required quantity; a material can only appear once. */
    const bomRows = materialRows
      .map((r) => ({
        material_id: r.material_id,
        quantity: parseFloat(r.quantity),
      }))
      .filter((r) => r.material_id !== "");
    const invalidBom = bomRows.find((r) => isNaN(r.quantity) || r.quantity <= 0);
    if (invalidBom) {
      setError("Each required material needs a quantity greater than 0.");
      return;
    }
    const seenMaterials = new Set<string>();
    for (const r of bomRows) {
      if (seenMaterials.has(r.material_id)) {
        setError("A material can only be added once to the required list.");
        return;
      }
      seenMaterials.add(r.material_id);
    }
    const itemMaterials =
      itemType === "work" && kind === "work"
        ? bomRows.map((r) => ({
            material_id: r.material_id,
            required_quantity: r.quantity,
          }))
        : null;

    setSaving(true);
    setError(null);

    const payload = {
      section_id: selectedSectionId,
      name: name.trim() || null,
      note: note.trim() || null,
      unit: finalUnit || null,
      agreed_quantity: agreedQty,
      item_type: itemType,
      kind,
      material_id: materialId || null,
      ...(trackerConfig ? { progressConfig: trackerConfig } : {}),
      ...(itemMaterials ? { itemMaterials } : {}),
    };

    const result =
      mode === "add"
        ? await createBoqItem(projectId, payload)
        : await updateBoqItem(projectId, item!.id, payload);

    setSaving(false);
    if (result.success) {
      onOpenChange(false);
      onSuccess();
    } else {
      setError(result.error ?? "Something went wrong.");
    }
  }

  const title =
    mode === "add"
      ? `Add Work Line Item — ${sectionName}`
      : `Edit Item — IT${item?.item_number ?? ""}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-lg dark:bg-zinc-900">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-slate-100 dark:hover:bg-zinc-800"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {/* Line item type — static: all line items are Work done. Legacy
              Material rows keep their type when edited. */}
          <p className="mb-5 text-xs text-muted-foreground">
            {mode === "edit" && itemType === "material" ? (
              <>
                Material line item — materials used are recorded through an
                inventory movement linked to a work line item.
              </>
            ) : (
              <>
                Line item is a work-done item — materials used for it are logged
                from the item&apos;s progress trackers (linked to the work item).
              </>
            )}
          </p>

          {/* Section — editable when moving an existing item between sections */}
          {mode === "edit" && sections.length > 0 && (
            <div className="mb-5">
              <label className="mb-1.5 block text-sm font-medium">Section</label>
              <select
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.category}
                  </option>
                ))}
              </select>
              {selectedSectionId !== sectionId && (
                <p className="mt-1 text-xs text-amber-600">
                  Item will move from “{sectionName}” to the selected section.
                </p>
              )}
            </div>
          )}

          {/* Kind selector — only when EDITING an item, so legacy Labour /
              Equipment-hire rows stay changeable. New line items are always
              kind=work (they are the only kind that carries a progress-tracker
              config, seeded on insert). */}
          {mode === "edit" && itemType === "work" && (
            <>
              <label className="mb-2 block text-sm font-medium">Kind</label>
              <div className="mb-5 flex gap-2">
                {WORK_KINDS.map((k) => (
                  <button
                    key={k.value}
                    type="button"
                    onClick={() => setKind(k.value)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                      kind === k.value
                        ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400"
                        : "bg-slate-100 text-muted-foreground hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Name */}
          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-medium">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              placeholder={itemType === "material" ? "e.g. Cement bags" : "e.g. Excavation"}
            />
          </div>

          {/* Note */}
          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-medium">Note</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              placeholder={itemType === "material" ? "Optional note about this material line." : "Optional note about this work item."}
            />
          </div>

          {/* Material link — only for Material items. Links this BOQ line to an
              inventory material so stock deliveries (Inventory -> BOQ) can be
              applied to it. Limited to materials that exist in this project's
              site inventory. Optional: a line without a link is free-text only. */}
          {itemType === "material" && (
            <div className="mb-4">
              <label className="mb-1.5 block text-sm font-medium">
                Link inventory material
              </label>
              {linkableMaterials.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-sm text-muted-foreground dark:border-zinc-700">
                  No materials in this project&apos;s inventory yet — log stock
                  from the Inventory module first.
                </p>
              ) : (
                <>
                  <select
                    value={materialId}
                    onChange={(e) => pickMaterial(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                  >
                    <option value="">— No link (free text) —</option>
                    {linkableMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {m.item_code ? ` • ${m.item_code}` : ""}
                        {m.unit_of_measure ? ` (${m.unit_of_measure})` : ""}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Link the material so a stock delivery can be applied to this
                    line from the BOQ dashboard.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Required materials (BOM) — this work item consumes multiple inventory
              materials, each with a required quantity. The Material tracker
              logs usage per listed material (from project stock) and reports
              per-material progress. */}
          {itemType === "work" && kind === "work" && (
            <div className="mb-4 rounded-xl border border-slate-200 p-4 dark:border-zinc-700">
              <p className="mb-3 text-sm font-medium">
                Required materials (BOM)
              </p>
              {linkableMaterials.length === 0 ? (
                <p className="text-xs text-amber-600">
                  No materials in this project&apos;s inventory yet — add stock
                  in the Inventory module first, then list them here.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    {materialRows.map((row, i) => (
                      <div
                        key={i}
                        className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-center gap-2"
                      >
                        <select
                          value={row.material_id}
                          onChange={(e) =>
                            setMaterialRows((prev) =>
                              prev.map((r, idx) =>
                                idx === i
                                  ? { ...r, material_id: e.target.value }
                                  : r
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                        >
                          <option value="">Select material…</option>
                          {linkableMaterials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.unit_of_measure})
                              {m.item_code ? ` • ${m.item_code}` : ""}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={row.quantity}
                          onChange={(e) =>
                            setMaterialRows((prev) =>
                              prev.map((r, idx) =>
                                idx === i
                                  ? { ...r, quantity: e.target.value }
                                  : r
                              )
                            )
                          }
                          placeholder="Qty"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm tabular-nums focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setMaterialRows((prev) =>
                              prev.filter((_, idx) => idx !== i)
                            )
                          }
                          aria-label="Remove material"
                          className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition hover:bg-slate-100 hover:text-red-600 dark:hover:bg-zinc-800"
                        >
                          <IconX className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setMaterialRows((prev) => [
                        ...prev,
                        { material_id: "", quantity: "" },
                      ])
                    }
                    className="mt-2 inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-slate-400 hover:text-foreground dark:border-zinc-700"
                  >
                    <IconPlus className="h-3.5 w-3.5" />
                    Add material
                  </button>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Logging material usage deducts stock and moves each listed
                    material&apos;s required-quantity progress on this item.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Progress trackers — for kind=work items (add and edit).
              Defaults to Material enabled (cap = the item's agreed quantity).
              Weights are auto-computed as an equal split among enabled
              trackers — no manual %. */}
          {itemType === "work" && kind === "work" && (
            <div className="mb-4 rounded-xl border border-slate-200 p-4 dark:border-zinc-700">
              <p className="mb-3 text-sm font-medium">Progress trackers</p>

              <div className="space-y-3">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={matEnabled}
                    onChange={(e) => setMatEnabled(e.target.checked)}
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
                    checked={labEnabled}
                    onChange={(e) => setLabEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span className="w-40 text-sm">Labour (headcount)</span>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    disabled={!labEnabled}
                    placeholder="Planned headcount"
                    value={labTarget}
                    onChange={(e) => setLabTarget(e.target.value)}
                    className="w-32 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                  />
                </label>

                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={eqEnabled}
                    onChange={(e) => {
                      setEqEnabled(e.target.checked);
                      if (e.target.checked && equipmentPlan.length === 0) {
                        setEquipmentPlan([""]);
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span className="text-sm">Equipment</span>
                </label>

                {eqEnabled && (
                  <div className="mt-2 space-y-2">
                    {equipmentPlan.map((row, i) => (
                      <div
                        key={i}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
                      >
                        <input
                          type="text"
                          value={row}
                          onChange={(e) =>
                            setEquipmentPlan((prev) =>
                              prev.map((r, idx) =>
                                idx === i ? e.target.value : r
                              )
                            )
                          }
                          placeholder="Equipment name"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setEquipmentPlan((prev) =>
                              prev.filter((_, idx) => idx !== i)
                            );
                          }}
                          aria-label="Remove equipment"
                          className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground transition hover:bg-slate-100 hover:text-red-600 dark:hover:bg-zinc-800"
                        >
                          <IconX className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setEquipmentPlan((prev) => [...prev, ""])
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
          )}

          {error && (
            <p className="mt-3 text-sm text-red-600">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition hover:bg-slate-100 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Saving…"
              : mode === "add"
                ? "Add Item"
                : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
