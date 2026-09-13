"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createBoqItem, updateBoqItem } from "./actions";
import type { BoqItem, BoqCategory, Material, ProjectPhase } from "./types";

const CATEGORIES: { value: BoqCategory; label: string }[] = [
  { value: "material", label: "Material" },
  { value: "equipment", label: "Equipment" },
  { value: "labour", label: "Labour" },
  { value: "subcontractor", label: "Subcontractor" },
  { value: "other", label: "Other" },
];

interface BoqItemDialogProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  itemToEdit?: BoqItem | null;
  materials: Material[];
  phases: ProjectPhase[];
  onSuccess?: () => void;
}

function BoqItemDialogContent({
  onClose,
  projectId,
  itemToEdit,
  materials,
  phases,
  onSuccess,
}: Omit<BoqItemDialogProps, "isOpen">) {
  const [description, setDescription] = useState(itemToEdit?.description ?? "");
  const [unit, setUnit] = useState(itemToEdit?.unit ?? "");
  const [agreedQuantity, setAgreedQuantity] = useState(
    itemToEdit ? itemToEdit.agreed_quantity.toString() : ""
  );
  const [rate, setRate] = useState(itemToEdit ? itemToEdit.rate.toString() : "");
  const [category, setCategory] = useState<BoqCategory>(itemToEdit?.category ?? "material");
  const [materialId, setMaterialId] = useState(itemToEdit?.material_id ?? "");
  const [phaseId, setPhaseId] = useState(itemToEdit?.phase_id ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedQty = parseFloat(agreedQuantity) || 0;
  const parsedRate = parseFloat(rate) || 0;
  const calculatedAmount = parsedQty * parsedRate;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError("Description is required.");
      return;
    }
    if (!unit.trim()) {
      setError("Unit of measure is required.");
      return;
    }
    if (parsedQty <= 0) {
      setError("Agreed quantity must be greater than 0.");
      return;
    }
    if (parsedRate < 0) {
      setError("Rate must be greater than or equal to 0.");
      return;
    }

    setLoading(true);

    try {
      if (itemToEdit) {
        const res = await updateBoqItem(projectId, itemToEdit.id, {
          description: description.trim(),
          unit: unit.trim(),
          agreed_quantity: parsedQty,
          rate: parsedRate,
          category,
          material_id: materialId || null,
          phase_id: phaseId || null,
        });

        if (!res.success) {
          setError(res.error || "Failed to update BOQ item.");
          setLoading(false);
          return;
        }
      } else {
        const res = await createBoqItem(projectId, {
          description: description.trim(),
          unit: unit.trim(),
          agreed_quantity: parsedQty,
          rate: parsedRate,
          category,
          material_id: materialId || null,
          phase_id: phaseId || null,
        });

        if (!res.success) {
          setError(res.error || "Failed to create BOQ item.");
          setLoading(false);
          return;
        }
      }

      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg border shadow-lg dark:border-zinc-800">
        <CardHeader className="pb-3 border-b dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">
              {itemToEdit ? `Edit BOQ Item #${itemToEdit.item_number}` : "Add New BOQ Line Item"}
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose} disabled={loading} className="h-8 w-8 p-0">
              ✕
            </Button>
          </div>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && (
              <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
                {error}
              </div>
            )}

            {/* Description */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Item Description <span className="text-destructive">*</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Reinforced Cement Concrete M25 for columns and beams"
                rows={2}
                required
                className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
              />
            </div>

            {/* Category & Phase */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Category <span className="text-destructive">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BoqCategory)}
                  className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Project Phase (Optional)</label>
                <select
                  value={phaseId}
                  onChange={(e) => setPhaseId(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  <option value="">-- No Phase Linked --</option>
                  {phases.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quantity, Unit, Rate */}
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Agreed Qty <span className="text-destructive">*</span>
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={agreedQuantity}
                  onChange={(e) => setAgreedQuantity(e.target.value)}
                  placeholder="0.00"
                  required
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Unit <span className="text-destructive">*</span>
                </label>
                <Input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g. bags, kg, sqft, m3"
                  required
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Rate (₹) <span className="text-destructive">*</span>
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="0.00"
                  required
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Material Link (Optional) */}
            {category === "material" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Link Material Catalog Item (Optional)
                </label>
                <select
                  value={materialId}
                  onChange={(e) => setMaterialId(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  <option value="">-- No Material Catalog Item Linked --</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.item_code} — {m.name} ({m.unit_of_measure})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-muted-foreground">
                  Linking an approved material enables traceable downstream Material Requests.
                </p>
              </div>
            )}

            {/* Live Calculated Amount Summary */}
            <div className="rounded-md bg-muted/50 p-2.5 flex items-center justify-between dark:border dark:border-zinc-800">
              <span className="text-xs text-muted-foreground">Computed Agreed Amount:</span>
              <span className="text-sm font-semibold font-mono">
                ₹{calculatedAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-zinc-800">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={loading} className="h-8 text-xs">
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={loading} className="h-8 text-xs">
                {loading ? "Saving..." : itemToEdit ? "Update BOQ Item" : "Create BOQ Item"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}

export function BoqItemDialog(props: BoqItemDialogProps) {
  if (!props.isOpen) return null;
  return (
    <BoqItemDialogContent
      key={props.itemToEdit?.id ?? "new"}
      {...props}
    />
  );
}

