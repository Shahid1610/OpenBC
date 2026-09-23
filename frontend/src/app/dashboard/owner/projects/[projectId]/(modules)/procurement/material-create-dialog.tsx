"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { IconLoader2 } from "@tabler/icons-react";
import { createMaterialAction } from "./actions";
import type { Vendor } from "./types";

interface MaterialCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  vendors: Vendor[];
  onCreated?: () => void;
}

export function MaterialCreateDialog({ open, onOpenChange, projectId, vendors, onCreated }: MaterialCreateDialogProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [unitOfMeasure, setUnitOfMeasure] = useState("");
  const [preferredVendorId, setPreferredVendorId] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!open) return null;

  function resetForm() {
    setName("");
    setCategory("");
    setUnitOfMeasure("");
    setPreferredVendorId("");
    setDescription("");
    setError(null);
    setSuccess(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Material name is required.");
      return;
    }
    if (!unitOfMeasure.trim()) {
      setError("Unit of measure is required.");
      return;
    }

    setLoading(true);
    try {
      await createMaterialAction(projectId, {
        name: name.trim(),
        unitOfMeasure: unitOfMeasure.trim(),
        category: category.trim() || null,
        description: description.trim() || null,
        preferredVendorId: preferredVendorId || null,
      });
      setSuccess(true);
      onCreated?.();
      setTimeout(() => {
        resetForm();
        onOpenChange(false);
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create material.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg border shadow-lg dark:border-zinc-800">
        <CardHeader className="pb-3 border-b dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Add Material to Catalog</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { resetForm(); onOpenChange(false); }}
              disabled={loading}
              className="h-8 w-8 p-0"
            >
              ✕
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Reusable material added here will appear across all project Material Requests.
          </p>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && (
              <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>
            )}
            {success && (
              <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 p-2.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                Material created successfully.
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Material Name <span className="text-destructive">*</span>
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. OPC 53 Cement, TMT Steel Bars 12mm"
                className="h-8 text-xs"
                disabled={loading}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Category</label>
                <Input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. Cement, Steel, Aggregates"
                  className="h-8 text-xs"
                  disabled={loading}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Unit of Measure <span className="text-destructive">*</span>
                </label>
                <Input
                  value={unitOfMeasure}
                  onChange={(e) => setUnitOfMeasure(e.target.value)}
                  placeholder="e.g. bags, kg, nos, m3, sqft"
                  className="h-8 text-xs"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Preferred Vendor</label>
              <select
                value={preferredVendorId}
                onChange={(e) => setPreferredVendorId(e.target.value)}
                className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                disabled={loading}
              >
                <option value="">None</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} {v.category ? `(${v.category})` : ""}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-muted-foreground">
                Optional. In Simple Purchase, this vendor is auto-selected when the material is requested, and marked &quot;(preferred)&quot; when quotes are recorded.
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional specification notes (grade, size, brand restrictions, etc.)"
                rows={2}
                className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                disabled={loading}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-zinc-800">
              <Button type="button" variant="outline" size="sm" onClick={() => { resetForm(); onOpenChange(false); }} disabled={loading} className="h-8 text-xs">
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={loading || success} className="h-8 text-xs gap-1.5">
                {loading ? <IconLoader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {loading ? "Creating..." : success ? "Saved" : "Add Material"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}
