"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { issueStockAction } from "./actions";
import type { InventoryMaterial, StockItem, BoqWorkLineOption } from "./types";

interface IssueStockDialogProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  materials: InventoryMaterial[];
  stockItems: StockItem[];
  boqWorkLines: BoqWorkLineOption[];
}

export function IssueStockDialog({
  open,
  onClose,
  projectId,
  materials,
  stockItems,
  boqWorkLines,
}: IssueStockDialogProps) {
  const router = useRouter();
  const [boqItemId, setBoqItemId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [purpose, setPurpose] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  /* Work line first, then one of its materials. Without a work line the issue
     is stock-only: any stocked material is allowed. */
  const selectedWorkLine = boqWorkLines.find((l) => l.id === boqItemId) ?? null;

  const selectedComponent = selectedWorkLine
    ? (selectedWorkLine.materials.find((m) => m.materialId === materialId) ?? null)
    : null;

  const selectedMaterial = materials.find((m) => m.id === materialId);
  const selectedStock = stockItems.find((item) => item.materialId === materialId);
  const available = selectedStock?.quantityOnHand ?? 0;
  const unit = selectedComponent?.unit || selectedMaterial?.unitOfMeasure || "—";
  const qty = Number(quantity);

  /* Remaining planned quantity on the work line for the chosen material. */
  const remainingAllowance = selectedComponent
    ? selectedComponent.remainingQuantity
    : null;

  function validateQuantity(): string | null {
    if (!materialId || !quantity) return null;
    if (!(qty > 0)) return "Quantity must be greater than zero.";
    if (qty > available) {
      return `Cannot issue more than current stock (${available} ${unit} available).`;
    }
    if (remainingAllowance !== null && qty > remainingAllowance) {
      return `Only ${remainingAllowance} ${unit} remain planned for this material on the selected work line.`;
    }
    return null;
  }

  const canSubmit =
    materialId !== "" &&
    quantity !== "" &&
    qty > 0 &&
    qty <= available &&
    (remainingAllowance === null || qty <= remainingAllowance);

  function reset() {
    setBoqItemId("");
    setMaterialId("");
    setQuantity("");
    setPurpose("");
    setError(null);
  }

  async function handleSubmit() {
    const validationError = validateQuantity();
    if (validationError) {
      setError(validationError);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      await issueStockAction(projectId, {
        materialId,
        quantity: qty,
        purpose,
        boqItemId: boqItemId || null,
      });
      reset();
      onClose();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to issue stock");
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
          <h3 className="text-lg font-semibold">Issue Stock</h3>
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
            <label className="mb-1 block text-sm font-medium">
              Work line item{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            {boqWorkLines.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm text-muted-foreground dark:border-zinc-700">
                No work line in this project has material left to log. Add
                required materials to a work line in the BOQ, then issue against
                it here.
              </p>
            ) : (
              <>
                <select
                  value={boqItemId}
                  onChange={(e) => {
                    setBoqItemId(e.target.value);
                    setMaterialId("");
                    setError(null);
                  }}
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                >
                  <option value="">— Stock only (do not affect BOQ) —</option>
                  {boqWorkLines.map((line) => (
                    <option key={line.id} value={line.id}>
                      {line.itemNumber ? `IT${line.itemNumber} · ` : ""}
                      {line.description}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedWorkLine
                    ? "Only the materials required by this work line can be logged against it."
                    : "Pick a work line to log this issue on the BOQ, or leave it as stock only."}
                </p>
              </>
            )}
          </div>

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
              <option value="">
                {selectedWorkLine
                  ? "Select material required by this work line…"
                  : "Select material..."}
              </option>
              {selectedWorkLine
                ? selectedWorkLine.materials.map((m) => (
                    <option key={m.materialId} value={m.materialId}>
                      {m.materialName} — {m.remainingQuantity} {m.unit} left
                      {m.stockOnHand <= 0 ? " · no stock on site" : ""}
                    </option>
                  ))
                : materials.map((material) => (
                    <option key={material.id} value={material.id}>
                      {material.name} ({material.unitOfMeasure})
                    </option>
                  ))}
            </select>
            {selectedComponent && selectedComponent.stockOnHand <= 0 && (
              <p className="mt-1 text-xs text-amber-600">
                No stock of {selectedComponent.materialName} on site — receive
                it before issuing.
              </p>
            )}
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
              onBlur={() => setError(validateQuantity())}
              placeholder="Enter quantity"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            />
            {selectedStock && (
              <p className="mt-1 text-xs text-muted-foreground">
                {available} {unit} in stock
                {remainingAllowance !== null && (
                  <> · {remainingAllowance} {unit} left to log on this work line</>
                )}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Purpose</label>
            <textarea
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Why is this material being used?"
              rows={3}
              className="w-full resize-none rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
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
            ↑ Issue Stock
          </Button>
        </div>
      </div>
    </div>
  );
}