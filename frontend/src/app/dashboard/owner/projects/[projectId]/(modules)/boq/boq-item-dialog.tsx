"use client";

import { useState, useEffect } from "react";
import { IconX, IconTag, IconPackage } from "@tabler/icons-react";
import type { BoqItem, BoqItemType, BoqItemKind, BoqMaterial } from "./types";
import { createBoqItem, updateBoqItem } from "./actions";

const WORK_KINDS: { value: BoqItemKind; label: string }[] = [
  { value: "work", label: "Work" },
  { value: "labour", label: "Labour" },
  { value: "equipment_hire", label: "Equipment hire" },
];

const MATERIAL_KINDS: { value: BoqItemKind; label: string }[] = [
  { value: "material", label: "Material" },
  { value: "consumable", label: "Consumable" },
];

interface BoqItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  sectionId: string;
  sectionName: string;
  mode: "add" | "edit";
  item?: BoqItem | null;
  materials: BoqMaterial[];
  units: string[];
  onSuccess: () => void;
}

export function BoqItemDialog({
  open,
  onOpenChange,
  projectId,
  sectionId,
  sectionName,
  mode,
  item,
  materials,
  units,
  onSuccess,
}: BoqItemDialogProps) {
  const [itemType, setItemType] = useState<BoqItemType>(
    item?.item_type ?? "work"
  );
  const [kind, setKind] = useState<BoqItemKind>(item?.kind ?? "work");
  const [description, setDescription] = useState(item?.description ?? "");
  const [unit, setUnit] = useState(item?.unit ?? "");
  const [agreedQty, setAgreedQty] = useState<string>(
    item?.agreed_quantity?.toString() ?? ""
  );
  const [rate, setRate] = useState<string>(item?.rate?.toString() ?? "");
  const [materialId, setMaterialId] = useState<string>(
    item?.material_id ?? ""
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setItemType(item?.item_type ?? "work");
      setKind(item?.kind ?? "work");
      setDescription(item?.description ?? "");
      setUnit(item?.unit ?? "");
      setAgreedQty(item?.agreed_quantity?.toString() ?? "");
      setRate(item?.rate?.toString() ?? "");
      setMaterialId(item?.material_id ?? "");
      setError(null);
    }
  }, [open, item]);

  /* Reset kind when item_type changes */
  useEffect(() => {
    if (itemType === "work") {
      if (!WORK_KINDS.some((k) => k.value === kind)) {
        setKind("work");
      }
    } else {
      if (!MATERIAL_KINDS.some((k) => k.value === kind)) {
        setKind("material");
      }
    }
  }, [itemType, kind]);

  if (!open) return null;

  const parsedQty = parseFloat(agreedQty);
  const parsedRate = parseFloat(rate);
  const lineAmount =
    !isNaN(parsedQty) && parsedQty > 0 && !isNaN(parsedRate)
      ? parsedQty * parsedRate
      : 0;
  const kinds = itemType === "work" ? WORK_KINDS : MATERIAL_KINDS;

  function formatCurrency(v: number): string {
    return `₹${Math.round(v).toLocaleString("en-IN")}`;
  }

  async function handleSubmit() {
    if (!description.trim()) {
      setError("Description is required.");
      return;
    }
    if (!unit.trim()) {
      setError("Unit is required.");
      return;
    }
    if (isNaN(parsedQty) || parsedQty <= 0) {
      setError("Agreed quantity must be > 0.");
      return;
    }
    if (isNaN(parsedRate) || parsedRate < 0) {
      setError("Rate must be >= 0.");
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      section_id: sectionId,
      description: description.trim(),
      unit: unit.trim(),
      agreed_quantity: parsedQty,
      rate: parsedRate,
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

          {/* Kind selector */}
          <label className="mb-2 block text-sm font-medium">Kind</label>
          <div className="mb-5 flex gap-2">
            {kinds.map((k) => (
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

          {/* Description */}
          <div className="mb-4">
            <label className="mb-1.5 block text-sm font-medium">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              placeholder="e.g. Excavation for foundation"
            />
          </div>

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
                {units.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
                placeholder="0"
              />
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
              onChange={(e) => setRate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              placeholder="0"
            />
          </div>

          {/* Material link (optional) */}
          {itemType === "material" && (
            <div className="mb-4">
              <label className="mb-1.5 block text-sm font-medium">
                Link Material <span className="text-muted-foreground">(optional)</span>
              </label>
              <select
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <option value="">None</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.unit_of_measure})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Line Amount (read-only) */}
          <div className="rounded-lg bg-slate-50 px-4 py-3 dark:bg-zinc-800/50">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Line Amount
            </p>
            <p className="mt-0.5 text-right text-lg font-bold tabular-nums">
              {formatCurrency(lineAmount)}
            </p>
          </div>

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
