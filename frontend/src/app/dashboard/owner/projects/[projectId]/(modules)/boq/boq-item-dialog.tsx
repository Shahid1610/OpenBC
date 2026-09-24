"use client";

import { useState, useEffect } from "react";
import { IconX, IconTag, IconPackage, IconAlertTriangle } from "@tabler/icons-react";
import type { BoqItem, BoqItemType, BoqItemKind, BoqMaterial, BoqSection } from "./types";
import { createBoqItem, updateBoqItem } from "./actions";

const WORK_KINDS: { value: BoqItemKind; label: string }[] = [
  { value: "labour", label: "Labour" },
  { value: "equipment_hire", label: "Equipment hire" },
];

/* 'work' is valid in the backing enum (legacy rows may still use it) but is no
   longer selectable in the form, so new "Work done" items default to Labour. */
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

function formatInr(value: number): string {
  if (value >= 1_00_00_000) return `₹${(value / 1_00_00_000).toFixed(2)}Cr`;
  if (value >= 1_00_000) return `₹${(value / 1_00_000).toFixed(1)}L`;
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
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
  /* sectionBudget = the section's agreed amount (client price);
     currentItemsTotal = sum of agreed amounts of the items already in it. */
  sectionBudget: number;
  currentItemsTotal: number;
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
  sectionBudget,
  currentItemsTotal,
  onSuccess,
}: BoqItemDialogProps) {
  const [itemType, setItemType] = useState<BoqItemType>(
    item?.item_type ?? "work"
  );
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
  const [rate, setRate] = useState<string>(item?.rate?.toString() ?? "");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBudgetWarning, setShowBudgetWarning] = useState(false);
  const [budgetAccepted, setBudgetAccepted] = useState(false);

  useEffect(() => {
    if (open) {
      setItemType(item?.item_type ?? "work");
      setKind(item?.kind ?? DEFAULT_WORK_KIND);
      setSelectedSectionId(sectionId);
      setMaterialId(item?.material_id ?? "");
      setDescription(item?.description ?? "");
      setUnit(item?.unit ?? "");
      setAgreedQty(item?.agreed_quantity?.toString() ?? "");
      /* When a material item is already linked to inventory, show the
         inventory's current standard unit cost — the rate is locked to it. */
      const linkedOnOpen =
        item?.item_type === "material" && item?.material_id
          ? linkableMaterials.find((m) => m.id === item.material_id)
          : null;
      setRate(
        linkedOnOpen?.standard_unit_cost != null
          ? String(linkedOnOpen.standard_unit_cost)
          : item?.rate?.toString() ?? ""
      );
      setError(null);
      setShowBudgetWarning(false);
      setBudgetAccepted(false);
    }
  }, [open, item, sectionId]);

  /* Reset kind when item_type changes — material items always have
     kind = 'material' ('consumable' was removed from the backing enum,
     so there is nothing to choose between for material rows). */
  useEffect(() => {
    if (itemType === "material") {
      setKind("material");
    } else if (kind !== "work" && !WORK_KINDS.some((k) => k.value === kind)) {
      /* 'work' is preserved silently when editing a legacy row so an edit
         doesn't silently rewrite its kind to Labour; it just shows no chip. */
      setKind(DEFAULT_WORK_KIND);
    }
  }, [itemType, kind]);
  if (!open) return null;

  const parsedQty = parseFloat(agreedQty);
  const parsedRate = parseFloat(rate);
  const lineAmount =
    !isNaN(parsedQty) && parsedQty > 0 && !isNaN(parsedRate)
      ? parsedQty * parsedRate
      : 0;

  /* Per-kind unit list — the shared list is FILTERED, not just reordered:
     Labour / Equipment hire only get time units (Day/Hour/Week/Month),
     Work / Material only get measurement units (Kg, Cum, Nos, ...). No
     "kg" or "bricks" on a labour item, no "Day" on a material item. */
  const isTimeKind = kind === "labour" || kind === "equipment_hire";
  const kindFilteredUnits = isTimeKind
    ? units.filter((u) => TIME_UNIT_KEYS.has(normalizeUnit(u)))
    : units.filter((u) => !TIME_UNIT_KEYS.has(normalizeUnit(u)));
  const unitOptions = isTimeKind
    ? prioritizedUnits(
        kindFilteredUnits,
        kind === "labour" ? LABOUR_UNIT_PRIORITY : EQUIPMENT_UNIT_PRIORITY
      )
    : prioritizedUnits(kindFilteredUnits, WORK_UNIT_PRIORITY);

  /* Linked material and its unit — when a material is linked, the unit is
     locked to the material's unit_of_measure (no other unit is allowed). */
  const linkedMaterial = linkableMaterials.find((m) => m.id === materialId);
  const lockedUnit = linkedMaterial?.unit_of_measure?.trim() ?? "";
  const unitLocked = itemType === "material" && lockedUnit !== "";
  /* The rate is FIXED to the linked material's standard unit cost — inventory
     cost is the source of truth, so the BOQ line can never bill a different
     rate than what inventory charges. */
  const linkedRate = linkedMaterial?.standard_unit_cost ?? null;
  const rateLocked = itemType === "material" && linkedRate != null;
  const lockedUnitInList = unitOptions.some(
    (u) => normalizeUnit(u) === normalizeUnit(lockedUnit)
  );
  const displayUnitOptions = unitLocked && !lockedUnitInList
    ? [lockedUnit, ...unitOptions]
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

  /* Budget check: in edit mode subtract the item's own current amount so we
     measure the net effect of the change, not the double-counted row. */
  const existingExcludingEdit =
    mode === "edit" && item
      ? Math.max(0, currentItemsTotal - (item.agreed_amount ?? 0))
      : currentItemsTotal;
  const projectedTotal = existingExcludingEdit + lineAmount;
  const exceedsBudget = sectionBudget > 0 && projectedTotal > sectionBudget;
  const overAmount = projectedTotal - sectionBudget;

  function formatCurrency(v: number): string {
    return `₹${Math.round(v).toLocaleString("en-IN")}`;
  }

  function pickMaterial(id: string) {
    setMaterialId(id);
    const mat = linkableMaterials.find((m) => m.id === id);
    if (mat?.unit_of_measure?.trim()) {
      /* the unit is locked to the linked material's unit_of_measure */
      setUnit(mat.unit_of_measure.trim());
    }
    /* the rate is FIXED to the inventory material's standard unit cost — no
       mix-up between what inventory charges and what the BOQ line bills. */
    if (mat?.standard_unit_cost != null) {
      setRate(String(mat.standard_unit_cost));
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
    if (isNaN(parsedRate) || parsedRate < 0) {
      setError("Rate must be >= 0.");
      return;
    }
    /* Locked-material rate: save the inventory cost verbatim — never a typed
       value that slipped in before the link. */
    const finalRate =
      rateLocked && linkedRate != null ? Number(linkedRate) : parsedRate;

    /* Budget-overrun gate: if this item pushes the section past its agreed
       budget, ask first — default is to NOT proceed. */
    if (exceedsBudget && !budgetAccepted) {
      setShowBudgetWarning(true);
      setError(null);
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      section_id: selectedSectionId,
      description: description.trim(),
      unit: finalUnit,
      agreed_quantity: parsedQty,
      rate: finalRate,
      item_type: itemType,
      kind,
      material_id: materialId || null,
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

  function continueAnyway() {
    setBudgetAccepted(true);
    setShowBudgetWarning(false);
    setError(null);
    void handleSubmit();
  }

  const title =
    mode === "add"
      ? `Add Line Item — ${sectionName}`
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
          {/* Item type selector */}
          <label className="mb-2 block text-sm font-medium">
            What kind of line item?
          </label>
          <div className="mb-5 grid grid-cols-2 gap-3">
            <TypeCard
              selected={itemType === "work"}
              onClick={() => setItemType("work")}
              icon={<IconTag className="h-5 w-5" />}
              label="Work done"
              subtitle="Measurement, labour, equipment hire"
            />
            <TypeCard
              selected={itemType === "material"}
              onClick={() => setItemType("material")}
              icon={<IconPackage className="h-5 w-5" />}
              label="Material used"
              subtitle="Consumption, used vs remaining"
            />
          </div>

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

          {/* Kind selector — only for Work done items; material rows have a
              single legal kind ('material') so no selector is rendered */}
          {itemType === "work" && (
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

          {/* Rate */}
          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-medium">
              Rate (₹) per {unit || "unit"}
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={rate}
              onChange={rateLocked ? undefined : (e) => setRate(e.target.value)}
              disabled={rateLocked}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
              placeholder="0"
            />
            {rateLocked && linkedRate != null && (
              <p className="mt-1 text-xs text-muted-foreground">
                Fixed to inventory cost: {formatCurrency(Number(linkedRate))} per{" "}
                {lockedUnit || "unit"}. Unlink the material to change it.
              </p>
            )}
          </div>

          {/* Line Amount (read-only) */}
          <div className="rounded-lg bg-slate-50 px-4 py-3 dark:bg-zinc-800/50">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Line Amount
            </p>
            <p className="mt-0.5 text-right text-lg font-bold tabular-nums">
              {formatCurrency(lineAmount)}
            </p>
          </div>

          {/* Budget-overrun warning — blocks save until the user explicitly
              chooses to proceed (or reviews/cancels). */}
          {showBudgetWarning && exceedsBudget && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 dark:border-red-900/40 dark:bg-red-900/10">
              <p className="flex items-center gap-2 text-sm font-medium text-red-700 dark:text-red-400">
                <IconAlertTriangle className="h-4 w-4 shrink-0" />
                This item exceeds the section budget
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-red-600/90 dark:text-red-400/90">
                Budget: {formatInr(sectionBudget)} · Section total after adding:{" "}
                {formatInr(projectedTotal)} ({formatInr(overAmount)} over)
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Do you want to proceed even after going over the budget?
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetWarning(false)}
                  className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-red-100 dark:border-red-900/40 dark:bg-zinc-900 dark:hover:bg-red-900/20"
                >
                  Review item
                </button>
                <button
                  type="button"
                  onClick={continueAnyway}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-red-700"
                >
                  Continue anyway
                </button>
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
            disabled={saving || showBudgetWarning}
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

function TypeCard({
  selected,
  onClick,
  icon,
  label,
  subtitle,
}: {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition ${
        selected
          ? "border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-900/20"
          : "border-slate-200 bg-white hover:border-slate-300 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:border-zinc-600"
      }`}
    >
      <div
        className={`mt-0.5 ${selected ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground"}`}
      >
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </button>
  );
}
