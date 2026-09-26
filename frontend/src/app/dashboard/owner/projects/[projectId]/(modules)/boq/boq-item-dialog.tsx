"use client";

import { useState, useEffect } from "react";
import { IconX, IconPlus } from "@tabler/icons-react";
import type { BoqItem, BoqItemType, BoqItemKind, BoqMaterial, BoqSection, BoqItemMaterial } from "./types";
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

/* Unit prioritizing per kind — the shared unit list is reused as-is, just
   reordered so the units that fit each kind are easy to find:
   Work            -> measurement units (Cum, Sqm, m, Kg, Nos, ...)
   Labour          -> Day / Month (person-days/months)
   Equipment hire  -> Day / Hour / Week / Month (time hired) */
const WORK_UNIT_PRIORITY = [
  "cum",
  "cu m",
  "cu.m",
  "cu. m",
  "sqm",
  "sq m",
  "sq.m",
  "sq. m",
  "m",
  "mtr",
  "mtrs",
  "metre",
  "meters",
  "metres",
  "kg",
  "ton",
  "tons",
  "t",
  "nos",
  "no",
  "sqft",
  "sq ft",
  "litre",
  "litres",
  "liter",
  "liters",
  "l",
  "pcs",
  "pc",
  "piece",
  "pieces",
  "bundle",
  "bundles",
  "roll",
  "rolls",
  "each",
];
const LABOUR_UNIT_PRIORITY = ["day", "days", "hour", "hours", "month", "months"];
const EQUIPMENT_UNIT_PRIORITY = ["day", "days", "hour", "hours", "week", "weeks", "month", "months"];

/* Time units are only ever valid for Labour / Equipment hire kinds — they are
   filtered OUT of the unit list for Work / Material items and vica-versa. */
const TIME_UNIT_KEYS = new Set([
  "day",
  "days",
  "hour",
  "hours",
  "week",
  "weeks",
  "month",
  "months",
]);

const TIME_UNIT_LABELS: Record<string, string> = {
  day: "Days",
  days: "Days",
  hour: "Hours",
  hours: "Hours",
  week: "Weeks",
  weeks: "Weeks",
  month: "Months",
  months: "Months",
};

function normalizeUnit(u: string): string {
  return u.trim().toLowerCase().replace(/[.\s]+/g, " ");
}

function prioritizedUnits(units: string[], priority: string[]): string[] {
  const normalizedPriority = priority.map(normalizeUnit);
  const matched = units.filter((u) => normalizedPriority.includes(normalizeUnit(u)));
  const rest = units.filter((u) => !normalizedPriority.includes(normalizeUnit(u)));
  return [...matched, ...rest];
}

/* Authoritative unit list for WORK line items — the dropdown ONLY offers
   these canonical units for work kind, regardless of what the materials
   catalog stores. Synonyms map to the canonical label; anything else that
   doesn't map to one of these eight is removed from the work picker. */
const WORK_UNIT_ALLOWLIST: Record<string, string> = {
  cum: "Cum",
  "cu m": "Cum",
  "cubic meter": "Cum",
  "cubic metre": "Cum",
  "cubic meters": "Cum",
  "cubic metres": "Cum",
  sqm: "Sqm",
  "sq m": "Sqm",
  "square meter": "Sqm",
  "square metre": "Sqm",
  "square meters": "Sqm",
  "square metres": "Sqm",
  m: "m",
  mtr: "m",
  mtrs: "m",
  mt: "m",
  metre: "m",
  metres: "m",
  meter: "m",
  meters: "m",
  kg: "Kg",
  kgs: "Kg",
  kilogram: "Kg",
  kilograms: "Kg",
  ton: "Ton",
  tons: "Ton",
  tonne: "Ton",
  tonnes: "Ton",
  nos: "Nos",
  no: "Nos",
  sqft: "Sqft",
  "sq ft": "Sqft",
  "square feet": "Sqft",
  "square foot": "Sqft",
  litre: "Litre",
  litres: "Litre",
  liter: "Litre",
  liters: "Litre",
  lt: "Litre",
};

function workUnitOptions(units: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of units) {
    const label = WORK_UNIT_ALLOWLIST[normalizeUnit(u)];
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push(label);
  }
  return out;
}

interface BoqItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  sectionId: string;
  sectionName: string;
  sections: BoqSection[];
  mode: "add" | "edit";
  item?: BoqItem | null;
  units: string[];
  linkableMaterials: BoqMaterial[];
  /* Existing material components for the item being edited (20261002000000). */
  initialMaterials?: BoqItemMaterial[];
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
  units,
  linkableMaterials,
  initialMaterials,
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
  const [description, setDescription] = useState(item?.description ?? "");
  const [unit, setUnit] = useState(item?.unit ?? "");
  const [agreedQty, setAgreedQty] = useState<string>(
    item?.agreed_quantity?.toString() ?? ""
  );

  const [matEnabled, setMatEnabled] = useState(true);
  const [labEnabled, setLabEnabled] = useState(false);
  const [labTarget, setLabTarget] = useState("");
  const [eqEnabled, setEqEnabled] = useState(false);
  const [equipmentPlan, setEquipmentPlan] = useState<
    { name: string; usage: string }[]
  >([]);

  /* Optional auto-linked Material used line item (20260928000000): picking a
     catalog material + planned quantity creates a linked material line under
     this item; logging material usage then advances BOTH this work item's
     Material tracker and that material line's own progress. */
  const [linkMaterial, setLinkMaterial] = useState(false);
  const [linkMaterialId, setLinkMaterialId] = useState("");
  const [linkPlannedQty, setLinkPlannedQty] = useState("");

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
      setDescription(item?.description ?? "");
      setUnit(item?.unit ?? "");
      setAgreedQty(item?.agreed_quantity?.toString() ?? "");
      setError(null);
      setMatEnabled(true);
      setLabEnabled(false);
      setLabTarget("");
      setEqEnabled(false);
      setEquipmentPlan([]);
      setLinkMaterial(false);
      setLinkMaterialId("");
      setLinkPlannedQty("");
      setMaterialRows(
        (initialMaterials ?? []).map((m) => ({
          material_id: m.material_id,
          quantity: String(m.required_quantity),
        }))
      );
    }
  }, [open, item, sectionId]);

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

  const parsedQty = parseFloat(agreedQty);

  /* Per-kind unit list — the shared list is FILTERED, not just reordered:
     Labour / Equipment hire only get time units (Day/Hour/Week/Month).
     Work items only get the canonical WORK_UNIT_ALLOWLIST (Cum, Sqm, m, Kg,
     Ton, Nos, Sqft, Litre) — every other unit is removed from the picker.
     Legacy Material rows keep the full measurement unit list, unchanged. */
  const isTimeKind = kind === "labour" || kind === "equipment_hire";
  const kindFilteredUnits = isTimeKind
    ? units.filter((u) => TIME_UNIT_KEYS.has(normalizeUnit(u)))
    : units.filter((u) => !TIME_UNIT_KEYS.has(normalizeUnit(u)));
  let unitOptions: string[];
  if (isTimeKind) {
    unitOptions = prioritizedUnits(
      kindFilteredUnits,
      kind === "labour" ? LABOUR_UNIT_PRIORITY : EQUIPMENT_UNIT_PRIORITY
    );
  } else if (kind === "work") {
    unitOptions = workUnitOptions(kindFilteredUnits);
  } else {
    unitOptions = prioritizedUnits(kindFilteredUnits, WORK_UNIT_PRIORITY);
  }

  /* Linked material and its unit — when a material is linked, the unit is
     locked to the material's unit_of_measure (no other unit is allowed).
     The current unit is always kept visible even when it maps to nothing in
     the picker (special material unit, or a legacy value), so edits never
     blank out. */
  const linkedMaterial = linkableMaterials.find((m) => m.id === materialId);
  const lockedUnit = linkedMaterial?.unit_of_measure?.trim() ?? "";
  const unitLocked = itemType === "material" && lockedUnit !== "";
  const lockedUnitInList = unitOptions.some(
    (u) => normalizeUnit(u) === normalizeUnit(lockedUnit)
  );
  const currentUnitMissing =
    unit.trim() !== "" &&
    !unitOptions.some((u) => normalizeUnit(u) === normalizeUnit(unit));
  const displayUnitOptions =
    (unitLocked && !lockedUnitInList) || currentUnitMissing
      ? [unit.trim(), ...unitOptions].filter((u) => u !== "")
      : unitOptions;

  /* Agreed-quantity placeholder adapts to the selected unit for every work
     type kind — Labour ("Days of labour"), Equipment hire ("Days hired"),
     Work with a time unit ("Days of work"); measurement units keep "0". */
  const normalizedSelectedUnit = normalizeUnit(unit);
  const timeUnitLabel = TIME_UNIT_LABELS[normalizedSelectedUnit];
  const quantityPlaceholder =
    itemType === "material" || !timeUnitLabel
      ? "0"
      : kind === "labour"
        ? `${timeUnitLabel} of labour`
        : kind === "equipment_hire"
          ? `${timeUnitLabel} hired`
          : `${timeUnitLabel} of work`;

  function pickMaterial(id: string) {
    setMaterialId(id);
    const mat = linkableMaterials.find((m) => m.id === id);
    if (mat?.unit_of_measure?.trim()) {
      setUnit(mat.unit_of_measure.trim());
    }
  }

  /* Material line items can't be reduced during an edit — the committed
     agreed_quantity is a floor. Typing is left free (so increases type
     naturally), but any value that lands below the floor is refused on blur
     and on save, snapping the field back to the committed quantity. */
  const materialQtyFloor =
    mode === "edit" && itemType === "material"
      ? ((item?.agreed_quantity ?? 0) as number)
      : null;

  function handleAgreedQtyBlur() {
    if (materialQtyFloor == null) return;
    const n = Number(agreedQty);
    if (agreedQty !== "" && !isNaN(n) && n < materialQtyFloor) {
      setAgreedQty(String(materialQtyFloor));
      setError(
        `This material's agreed quantity is committed at ${materialQtyFloor} — it can only increase when editing.`
      );
    }
  }

  async function handleSubmit() {
    const finalUnit = unit.trim();

    if (!description.trim()) {
      setError("Description is required.");
      return;
    }
    if (!finalUnit) {
      setError("Unit is required.");
      return;
    }
    if (isNaN(parsedQty) || parsedQty <= 0) {
      setError("Agreed quantity must be > 0.");
      return;
    }
    /* Material line items: editing can only correct UP (commit more). You
       cannot reduce an already-committed agreed quantity here — decreases go
       through the stock/future-additions flow (returns/adjustments recorded on
       the material, which then reflect on the line). */
    if (
      mode === "edit" &&
      itemType === "material" &&
      (item?.agreed_quantity ?? 0) > 0 &&
      parsedQty < (item?.agreed_quantity ?? 0)
    ) {
      setError(
        `Material agreed quantity can only increase when editing (current: ${item?.agreed_quantity}). Decreases are handled through future stock adjustments.`
      );
      return;
    }

    /* Tracker config only applies to new kind=work items — defaults are
       Material enabled (its cap is the item's agreed quantity). A linked
       material line also forces Material tracking ON (the DB requires it to
       log usage). Weights are auto = equal split among enabled trackers. */
    const linkChosen = mode === "add" && linkMaterial && linkMaterialId !== "";
    const effectiveMatEnabled = matEnabled || linkChosen;
    const equipmentPlanRows = equipmentPlan
      .filter((r) => r.name.trim() !== "" && parseFloat(r.usage) > 0)
      .map((r) => ({
        equipment_name: r.name.trim(),
        planned_usage: parseFloat(r.usage),
      }));
    const trackerConfig: ProgressConfigInput | undefined =
      mode === "add" && kind === "work"
        ? {
            material_enabled: effectiveMatEnabled,
            labour_enabled: labEnabled,
            labour_planned_target: labEnabled
              ? parseFloat(labTarget) || null
              : null,
            equipment_enabled: eqEnabled,
            equipment_plan: eqEnabled ? equipmentPlanRows : null,
          }
        : undefined;

    if (linkChosen) {
      const planned = parseFloat(linkPlannedQty);
      if (isNaN(planned) || planned <= 0) {
        setError("A planned material quantity greater than 0 is required.");
        return;
      }
    }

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
          "Add at least one planned equipment (name + planned usage greater than 0)."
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
      description: description.trim(),
      unit: finalUnit,
      agreed_quantity: parsedQty,
      item_type: itemType,
      kind,
      material_id: materialId || null,
      ...(trackerConfig ? { progressConfig: trackerConfig } : {}),
      ...(itemMaterials ? { itemMaterials } : {}),
      ...(linkChosen
        ? {
            materialLink: {
              material_id: linkMaterialId,
              planned_quantity: parseFloat(linkPlannedQty),
            },
          }
        : {}),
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

          {/* Description */}
          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-medium">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              placeholder={itemType === "material" ? "e.g. Cement — OPC 53 grade, 50kg bags" : "e.g. Excavation for foundation"}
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

          {/* Unit + Agreed Quantity */}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="">Select unit</option>
                {displayUnitOptions.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              {unitLocked && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Linked material&apos;s unit is {lockedUnit} — you can pick a
                  different unit if needed.
                </p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Agreed Quantity
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                value={agreedQty}
                onChange={(e) => setAgreedQty(e.target.value)}
                onBlur={handleAgreedQtyBlur}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                placeholder={quantityPlaceholder}
              />
              {mode === "edit" && itemType === "material" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Material agreed quantity can only{" "}
                  <span className="font-medium">increase</span> when editing —
                  it commits more supply. To reduce it, use the stock flow
                  (adjustments/returns on the material).
                </p>
              )}
            </div>
          </div>

          {/* Linked material — optional, new work items only. Auto-creates a
              Material used line item under this item; logging material usage
              then advances this work item's Material tracker AND the linked
              material line together (from project stock). */}
          {mode === "add" && itemType === "work" && kind === "work" && (
            <div className="mb-4 rounded-xl border border-slate-200 p-4 dark:border-zinc-700">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={linkMaterial}
                  onChange={(e) => {
                    setLinkMaterial(e.target.checked);
                    if (e.target.checked && linkPlannedQty === "") {
                      setLinkPlannedQty(agreedQty || "");
                    }
                    if (e.target.checked) setMatEnabled(true);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span className="text-sm font-medium">
                  Link a Material used line to this item
                </span>
              </label>

              {linkMaterial && (
                <div className="mt-3 space-y-3">
                  {linkableMaterials.length === 0 ? (
                    <p className="text-xs text-amber-600">
                      No materials on the inventory module for this project yet —
                      add stock in the Inventory module first, then link it here.
                    </p>
                  ) : (
                    <>
                      <label className="block">
                        <span className="mb-1 block text-xs text-muted-foreground">
                          Material (from project stock)
                        </span>
                        <select
                          value={linkMaterialId}
                          onChange={(e) => setLinkMaterialId(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                        >
                          <option value="">Select material…</option>
                          {linkableMaterials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.unit_of_measure})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs text-muted-foreground">
                          Planned quantity (
                          {linkableMaterials.find((m) => m.id === linkMaterialId)
                            ?.unit_of_measure ??
                            linkableMaterials[0]?.unit_of_measure ??
                            "unit"}
                          )
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={linkPlannedQty}
                          onChange={(e) => setLinkPlannedQty(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                          placeholder="e.g. 150"
                        />
                      </label>
                      <p className="text-xs text-muted-foreground">
                        A Material used line item is created in the same section.
                        Logging material for this work item deducts stock and
                        advances both trackers.
                      </p>
                    </>
                  )}
                </div>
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

          {/* Progress trackers — optional, for new kind=work items only.
              Defaults to Material enabled (cap = the item's agreed quantity).
              Weights are auto-computed as an equal split among enabled
              trackers — no manual %. */}
          {mode === "add" && itemType === "work" && kind === "work" && (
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
                        setEquipmentPlan([{ name: "", usage: "" }]);
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span className="text-sm">Equipment</span>
                  <span className="text-xs text-muted-foreground">
                    planned list — each row = name + planned usage
                  </span>
                </label>

                {eqEnabled && (
                  <div className="mt-2 space-y-2">
                    {equipmentPlan.map((row, i) => (
                      <div
                        key={i}
                        className="grid grid-cols-[minmax(0,1fr)_4.5rem_auto] items-center gap-2"
                      >
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) =>
                            setEquipmentPlan((prev) =>
                              prev.map((r, idx) =>
                                idx === i ? { ...r, name: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Equipment name"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                        />
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={row.usage}
                          onChange={(e) =>
                            setEquipmentPlan((prev) =>
                              prev.map((r, idx) =>
                                idx === i ? { ...r, usage: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Usage"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm tabular-nums focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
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
                        setEquipmentPlan((prev) => [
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

              <p className="mt-3 text-xs text-muted-foreground">
                Weights are automatic — an equal split across the enabled
                trackers (e.g. 2 trackers = 50/50), so the overall progress on
                this item updates live as you log material, labour and
                equipment usage.
              </p>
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
