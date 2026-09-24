"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { issueStockAction } from "./actions";
import type { InventoryMaterial, StockItem, BoqMaterialLineOption } from "./types";

interface IssueStockDialogProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  materials: InventoryMaterial[];
  stockItems: StockItem[];
  boqMaterialLines: BoqMaterialLineOption[];
}

export function IssueStockDialog({
  open,
  onClose,
  projectId,
  materials,
  stockItems,
  boqMaterialLines,
}: IssueStockDialogProps) {
  const router = useRouter();
  const [materialId, setMaterialId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [purpose, setPurpose] = useState("");
  const [boqItemId, setBoqItemId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const selectedMaterial = materials.find((m) => m.id === materialId);
  const selectedStock = stockItems.find((item) => item.materialId === materialId);
  const available = selectedStock?.quantityOnHand ?? 0;
  const unit = selectedMaterial?.unitOfMeasure ?? "—";
  const qty = Number(quantity);

  /* BOQ lines eligible for THIS material with remaining allowance left. */
  const eligibleBoqLines = boqMaterialLines.filter(
    (line) =>
      line.materialId === materialId && line.remainingQuantity > 0
  );
  const selectedBoqLine = eligibleBoqLines.find((l) => l.id === boqItemId);

  function validateQuantity(): string | null {
    if (!materialId || !quantity) return null;
    if (!(qty > 0)) return "Quantity must be greater than zero.";
    if (qty > available) {
      return `Cannot issue more than current stock (${available} ${unit} available).`;
    }
    if (selectedBoqLine && qty > selectedBoqLine.remainingQuantity) {
      return `This issue exceeds the ${selectedBoqLine.remainingQuantity} ${selectedBoqLine.unit} remaining on the linked BOQ line.`;
    }
    return null;
  }

  const canSubmit =
    materialId !== "" && quantity !== "" && qty > 0 && qty <= available;

  function reset() {
    setMaterialId("");
    setQuantity("");
    setPurpose("");
    setBoqItemId("");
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
              onBlur={() => setError(validateQuantity())}
              placeholder="Enter quantity"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            />
            {selectedStock && (
              <p className="mt-1 text-xs text-muted-foreground">
                {available} {unit} in stock
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Apply to BOQ line <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            {materialId && eligibleBoqLines.length > 0 ? (
              <>
                <select
                  value={boqItemId}
                  onChange={(e) => {
                    setBoqItemId(e.target.value);
                    setError(null);
                  }}
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                >
                  <option value="">— Stock only (do not affect BOQ) —</option>
                  {eligibleBoqLines.map((line) => (
                    <option key={line.id} value={line.id}>
                      Material used · {line.description} — {line.remainingQuantity}{" "}
                      {line.unit} remaining
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-muted-foreground">
                  Choosing a line logs this issue as material used on the BOQ
                  (progress updates in lock-step with the stock-out).
                </p>
              </>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm text-muted-foreground dark:border-zinc-700">
                {materialId
                  ? "No BOQ 'Material used' line with remaining allowance exists for this material."
                  : "Select a material first to see eligible BOQ lines."}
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