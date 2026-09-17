"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { returnStockAction } from "./actions";
import type { InventoryMaterial } from "./types";

interface ReturnStockDialogProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  materials: InventoryMaterial[];
}

export function ReturnStockDialog({
  open,
  onClose,
  projectId,
  materials,
}: ReturnStockDialogProps) {
  const router = useRouter();
  const [materialId, setMaterialId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [returnedFrom, setReturnedFrom] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const selectedMaterial = materials.find((m) => m.id === materialId);
  const unit = selectedMaterial?.unitOfMeasure ?? "—";
  const canSubmit =
    materialId !== "" && quantity !== "" && Number(quantity) > 0;

  function reset() {
    setMaterialId("");
    setQuantity("");
    setReturnedFrom("");
    setReason("");
    setError(null);
  }

  async function handleSubmit() {
    if (!canSubmit) return;
    try {
      setLoading(true);
      setError(null);
      await returnStockAction(projectId, {
        materialId,
        quantity: Number(quantity),
        returnedFrom,
        reason,
      });
      reset();
      onClose();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to return stock");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-lg dark:bg-zinc-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4 dark:border-zinc-800">
          <h3 className="text-lg font-semibold">Return Stock</h3>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8"
          >
            <IconX className="h-4 w-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-5">
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">Material</label>
            <select
              value={materialId}
              onChange={(e) => {
                setMaterialId(e.target.value);
                setError(null);
              }}
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            >
              <option value="">Select material...</option>
              {materials.map((material) => (
                <option key={material.id} value={material.id}>
                  {material.name} ({material.unitOfMeasure})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Quantity ({unit})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Enter quantity"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Returned From{" "}
              <span className="text-muted-foreground">(optional)</span>
            </label>
            <input
              type="text"
              value={returnedFrom}
              onChange={(e) => setReturnedFrom(e.target.value)}
              placeholder="e.g. Floor 22 Crew"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Reason <span className="text-muted-foreground">(optional)</span>
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Unused surplus, damaged"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t px-6 py-4 dark:border-zinc-800">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!canSubmit || loading}
            onClick={handleSubmit}
          >
            ↺ Return Stock
          </Button>
        </div>
      </div>
    </div>
  );
}