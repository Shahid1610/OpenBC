"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { receiveMaterial } from "./actions";
import type { Material } from "./types";

export function MaterialReceiveDialog({
  projectId,
  materials,
  open,
  onOpenChange,
  onSuccess,
  onAddNewMaterial,
}: {
  projectId: string;
  materials: Material[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  onAddNewMaterial?: () => void;
}) {
  const activeMaterials = materials.filter((m) => m.is_active);

  const [materialId, setMaterialId] = useState<string>(activeMaterials[0]?.id || "");
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleClose() {
    if (!isSubmitting) {
      onOpenChange(false);
    }
  }

  const selectedMaterial = activeMaterials.find((m) => m.id === (materialId || activeMaterials[0]?.id)) || activeMaterials[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const targetMaterialId = materialId || activeMaterials[0]?.id;
    if (!targetMaterialId) {
      setError("Please select a material or create one first.");
      return;
    }

    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty <= 0) {
      setError("Quantity received must be greater than zero.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await receiveMaterial(projectId, {
        material_id: targetMaterialId,
        quantity: qty,
        unit_cost: unitCost ? parseFloat(unitCost) : null,
        supplier_name: supplierName.trim() || undefined,
        reference_number: referenceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        setError(res.error || "Failed to record material receipt.");
        return;
      }

      setQuantity("");
      setUnitCost("");
      setSupplierName("");
      setReferenceNumber("");
      setNotes("");
      onOpenChange(false);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={handleClose} />

      <div className="relative z-50 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border bg-white dark:bg-zinc-900 p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4 border-b pb-3 dark:border-zinc-800">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Receive Material (Stock IN)</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Record delivered materials. Updates stock balance and logs an immutable transaction (STK-XXXXX).
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md dark:bg-red-950/40 dark:border-red-800 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-foreground">
                Select Material <span className="text-red-500">*</span>
              </label>
              {onAddNewMaterial && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onAddNewMaterial();
                  }}
                  className="text-xs text-blue-600 hover:underline dark:text-blue-400 font-medium"
                >
                  + New Material
                </button>
              )}
            </div>

            {activeMaterials.length === 0 ? (
              <div className="p-3 bg-zinc-100 dark:bg-zinc-800 text-xs text-muted-foreground rounded-md">
                No active materials found in catalog. Please add a material first.
              </div>
            ) : (
              <select
                value={materialId || activeMaterials[0]?.id}
                onChange={(e) => {
                  setMaterialId(e.target.value);
                  const mat = activeMaterials.find((m) => m.id === e.target.value);
                  if (mat?.standard_unit_cost && !unitCost) {
                    setUnitCost(String(mat.standard_unit_cost));
                  }
                }}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {activeMaterials.map((m) => (
                  <option key={m.id} value={m.id}>
                    [{m.item_code}] {m.name} ({m.unit_of_measure})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">
                Quantity Received {selectedMaterial ? `(${selectedMaterial.unit_of_measure})` : ""} <span className="text-red-500">*</span>
              </label>
              <Input
                type="number"
                step="0.0001"
                min="0.0001"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0.00"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">Unit Cost (₹ / $)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                placeholder={selectedMaterial?.standard_unit_cost ? String(selectedMaterial.standard_unit_cost) : "0.00"}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">Supplier / Vendor</label>
              <Input
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="e.g. ABC Cement Mart"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">Delivery Challan / Invoice #</label>
              <Input
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. DC-9841"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1 text-foreground">Delivery Notes / Remarks</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Vehicle number, unloaded at shed 2, batch details..."
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || activeMaterials.length === 0}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {isSubmitting ? "Processing..." : "Confirm Receipt"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
