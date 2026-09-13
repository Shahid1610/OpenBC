"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createMaterial } from "./actions";
import type { Material } from "./types";

const CATEGORIES = [
  "Cement & Concrete",
  "Steel & Structural",
  "Aggregates & Sand",
  "Bricks & Masonry",
  "Plumbing & Piping",
  "Electrical & Wiring",
  "Flooring & Tiles",
  "Painting & Finishing",
  "Timber & Woodwork",
  "Hardware & Fasteners",
  "Safety & Consumables",
  "Other",
];

const UNITS = ["bags", "kg", "MT", "cum", "sqm", "sqft", "nos", "mtr", "ltr", "bundles", "boxes"];

export function MaterialCreateDialog({
  projectId,
  open,
  onOpenChange,
  onSuccess,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (newMaterial: Material) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [unit, setUnit] = useState(UNITS[0]);
  const [customUnit, setCustomUnit] = useState("");
  const [standardCost, setStandardCost] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleClose() {
    if (!isSubmitting) {
      onOpenChange(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const finalCategory = category === "Other" && customCategory.trim() ? customCategory.trim() : category;
    const finalUnit = customUnit.trim() ? customUnit.trim() : unit;

    if (!name.trim()) {
      setError("Please enter a material name.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createMaterial(projectId, {
        name: name.trim(),
        category: finalCategory,
        unit_of_measure: finalUnit,
        description: description.trim() || undefined,
        standard_unit_cost: standardCost ? parseFloat(standardCost) : null,
      });

      if (!res.success || !res.material) {
        setError(res.error || "Failed to create material.");
        return;
      }

      setName("");
      setDescription("");
      setStandardCost("");
      setCustomCategory("");
      setCustomUnit("");
      onOpenChange(false);
      if (onSuccess) {
        onSuccess(res.material);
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
            <h2 className="text-lg font-semibold text-foreground">Add Material to Catalog</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Create a shared organization material item. Code (e.g. MAT-0001) is generated automatically.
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
            <label className="block text-xs font-medium mb-1 text-foreground">
              Material Name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Portland Pozzolana Cement (53 Grade)"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">
                Category <span className="text-red-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">
                Unit of Measure <span className="text-red-500">*</span>
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {category === "Other" && (
            <div>
              <label className="block text-xs font-medium mb-1 text-foreground">Custom Category Name</label>
              <Input
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="Specify category..."
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1 text-foreground">Standard Cost per Unit (₹ / $) - Optional</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={standardCost}
              onChange={(e) => setStandardCost(e.target.value)}
              placeholder="e.g. 380.00"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1 text-foreground">Description / Specification (Optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Technical grade, approved brands, storage advice..."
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
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : "Add to Catalog"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
