"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { IconLoader2, IconPlus, IconX } from "@tabler/icons-react";
import { createMaterialRequest, createMaterialAction } from "./actions";
import type { Material, Vendor, ProcurementPath, PriorityLevel } from "./types";

interface MaterialRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  materials: Material[];
  vendors: Vendor[];
  onRfqCreated?: (rfqId: string) => void;
  boqItem?: { id: string; description: string } | null;
  initialBoqItemId?: string | null;
  initialMaterialId?: string | null;
  initialQuantity?: string | null;
  initialUnit?: string | null;
}

interface MrLineItem {
  materialId: string;
  quantity: string;
  unit: string;
}

const URGENCY_OPTIONS: { value: PriorityLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

export function MaterialRequestDialog({
  open,
  onOpenChange,
  projectId,
  materials,
  vendors,
  onRfqCreated,
  boqItem,
  initialBoqItemId = null,
  initialMaterialId = null,
  initialQuantity = null,
  initialUnit = null,
}: MaterialRequestDialogProps) {
  const [procurementPath, setProcurementPath] = useState<ProcurementPath>("full_sourcing");
  const [urgency, setUrgency] = useState<PriorityLevel>("medium");
  const [requiredBy, setRequiredBy] = useState("");
  const [notes, setNotes] = useState("");
  const [vendorId, setVendorId] = useState("");
  const [items, setItems] = useState<MrLineItem[]>([{ materialId: "", quantity: "", unit: "nos" }]);
  const [boqItemId, setBoqItemId] = useState<string | null>(initialBoqItemId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localMaterials, setLocalMaterials] = useState<Material[]>(materials);

  // Apply a BOQ "Request" prefill each time the dialog opens with new query params.
  const appliedInitialKey = useRef<string | null>(null);
  const initialKey = `${initialBoqItemId || ""}|${initialMaterialId || ""}|${initialQuantity || ""}|${initialUnit || ""}`;
  useEffect(() => {
    if (!open) return;
    if (appliedInitialKey.current === initialKey) return;
    appliedInitialKey.current = initialKey;
    setBoqItemId(initialBoqItemId || null);
    if (initialMaterialId) {
      const mat = localMaterials.find((m) => m.id === initialMaterialId);
      setItems([
        {
          materialId: initialMaterialId,
          quantity: initialQuantity || "",
          unit: initialUnit || mat?.unit_of_measure || "nos",
        },
      ]);
      if (procurementPath === "simple_purchase" && mat?.preferred_vendor_id) {
        setVendorId(mat.preferred_vendor_id);
      }
    } else {
      setItems([{ materialId: "", quantity: "", unit: "nos" }]);
    }
  }, [open, initialKey, initialBoqItemId, initialMaterialId, initialQuantity, initialUnit, procurementPath, localMaterials]);

  useEffect(() => {
    if (!open) appliedInitialKey.current = null;
  }, [open]);

  // Inline "create material" form state
  const [createOpen, setCreateOpen] = useState(false);
  const [createRowIdx, setCreateRowIdx] = useState<number | null>(null);
  const [createName, setCreateName] = useState("");
  const [createCategory, setCreateCategory] = useState("");
  const [createUnit, setCreateUnit] = useState("");
  const [createVendorId, setCreateVendorId] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  if (!open) return null;

  function resetForm() {
    setProcurementPath("full_sourcing");
    setUrgency("medium");
    setRequiredBy("");
    setNotes("");
    setVendorId("");
    setItems([{ materialId: "", quantity: "", unit: "nos" }]);
    setError(null);
    setCreateOpen(false);
    setCreateRowIdx(null);
    setCreateName("");
    setCreateCategory("");
    setCreateUnit("");
    setCreateVendorId("");
    setCreateError(null);
  }

  function addRow() {
    setItems([...items, { materialId: "", quantity: "", unit: "nos" }]);
  }

  function removeRow(idx: number) {
    setItems(items.filter((_, i) => i !== idx));
  }

  function updateRow(idx: number, field: keyof MrLineItem, value: string) {
    const updated = items.map((row, i) => (i === idx ? { ...row, [field]: value } : row));
    setItems(updated);
  }

  function openCreateMaterial(idx: number) {
    setCreateRowIdx(idx);
    setCreateName("");
    setCreateCategory("");
    setCreateUnit("");
    setCreateVendorId("");
    setCreateError(null);
    setCreateOpen(true);
  }

  async function handleCreateMaterial() {
    setCreateError(null);
    if (!createName.trim()) {
      setCreateError("Material name is required.");
      return;
    }
    if (!createUnit.trim()) {
      setCreateError("Unit of measure is required.");
      return;
    }
    setCreateLoading(true);
    try {
      const result = await createMaterialAction(projectId, {
        name: createName.trim(),
        unitOfMeasure: createUnit.trim(),
        category: createCategory.trim() || null,
        preferredVendorId: createVendorId || null,
      });
      const newMaterial = result.material;
      setLocalMaterials((prev) => [newMaterial, ...prev]);
      if (createRowIdx != null) {
        setItems((prev) =>
          prev.map((r, i) =>
            i === createRowIdx
              ? { ...r, materialId: newMaterial.id, unit: newMaterial.unit_of_measure }
              : r
          )
        );
        if (procurementPath === "simple_purchase" && newMaterial.preferred_vendor_id) {
          setVendorId(newMaterial.preferred_vendor_id);
        }
      }
      setCreateOpen(false);
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : "Failed to create material.");
    } finally {
      setCreateLoading(false);
    }
  }

  const selectedPreferredVendorIds = new Set(
    items
      .map((r) => localMaterials.find((m) => m.id === r.materialId)?.preferred_vendor_id)
      .filter((id): id is string => !!id)
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const validItems = items.filter((it) => it.materialId && it.quantity && Number(it.quantity) > 0);
    if (validItems.length === 0) {
      setError("Add at least one material item with a valid quantity.");
      return;
    }

    if (procurementPath === "simple_purchase" && !vendorId) {
      setError("Select the single vendor you want to purchase from.");
      return;
    }

    setLoading(true);
    try {
      await createMaterialRequest(projectId, {
        procurementPath,
        urgency,
        requiredBy: requiredBy || null,
        notes: notes || null,
        preferredVendorId: procurementPath === "simple_purchase" ? vendorId : null,
        boqItemId: boqItemId || boqItem?.id || null,
        items: validItems.map((it) => ({
          materialId: it.materialId,
          quantity: Number(it.quantity),
          unit: it.unit,
        })),
      });
      resetForm();
      onOpenChange(false);
      // RFQ dialog no longer auto-opens after MR creation.
      // PDF view and share options can be accessed from the dashboard.
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to submit request.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-2xl border shadow-lg dark:border-zinc-800 max-h-[90vh] flex flex-col">
        <CardHeader className="pb-3 border-b dark:border-zinc-800 shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Raise Material Request</CardTitle>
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
            Select a procurement path, then add materials required for this project.
          </p>
        </CardHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <CardContent className="space-y-4 pt-4 text-xs overflow-y-auto flex-1">
            {error && (
              <div className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">{error}</div>
            )}

            {boqItem && (
              <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 text-amber-700 dark:text-amber-400">
                <span className="text-sm leading-tight">
                  Material request from BOQ: <span className="font-medium">{boqItem.description}</span>
                </span>
              </div>
            )}

            {/* Procurement Path */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Procurement Path</label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { value: "full_sourcing" as ProcurementPath, label: "Full Sourcing (RFQ)", desc: "Solicit quotes from multiple vendors, pick the best" },
                  { value: "simple_purchase" as ProcurementPath, label: "Simple Purchase", desc: "One chosen vendor — quote is recorded, then PO issued" },
                ]).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setProcurementPath(opt.value)}
                    className={`rounded-md border p-3 text-left transition-colors dark:border-zinc-800 ${
                      procurementPath === opt.value
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "hover:border-muted-foreground/50"
                    }`}
                  >
                    <div className="font-medium text-foreground">{opt.label}</div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Simple Purchase: Vendor Select */}
            {procurementPath === "simple_purchase" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Select Vendor <span className="text-destructive">*</span>
                </label>
                <select
                  value={vendorId}
                  onChange={(e) => setVendorId(e.target.value)}
                  className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  <option value="">-- Select Vendor --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.category ? `(${v.category})` : ""}
                      {selectedPreferredVendorIds.has(v.id) ? " (preferred)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Urgency & Required By */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Urgency</label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as PriorityLevel)}
                  className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  {URGENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">Required By</label>
                <Input
                  type="date"
                  value={requiredBy}
                  onChange={(e) => setRequiredBy(e.target.value)}
                  className="h-8 text-xs"
                  disabled={loading}
                />
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Notes / Justification</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reason for request, specification notes, brand preference, etc."
                rows={2}
                className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                disabled={loading}
              />
            </div>

            {/* Material Line Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground">
                  Material Items <span className="text-destructive">*</span>
                </label>
                <Button type="button" variant="outline" size="sm" onClick={addRow} className="h-7 text-[11px] gap-1" disabled={loading}>
                  <IconPlus className="h-3 w-3" /> Add Item
                </Button>
              </div>

              <div className="space-y-2">
                {items.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_80px_80px_28px] gap-2 items-end rounded-md border p-2 dark:border-zinc-800">
                    <div className="space-y-0.5">
                      {idx === 0 && <label className="text-[10px] text-muted-foreground">Material</label>}
                      <select
                        value={row.materialId}
                        onChange={(e) => {
                          const id = e.target.value;
                          if (id === "__new__") {
                            openCreateMaterial(idx);
                            return;
                          }
                          const mat = localMaterials.find((m) => m.id === id);
                          setItems(items.map((r, i) =>
                            i === idx
                              ? { ...r, materialId: id, unit: mat?.unit_of_measure || r.unit }
                              : r
                          ));
                          // Simple Purchase: auto-fill vendor from the material's preferred vendor
                          if (procurementPath === "simple_purchase" && mat?.preferred_vendor_id) {
                            setVendorId(mat.preferred_vendor_id);
                          }
                        }}
                        className="w-full h-8 rounded-md border border-input bg-transparent px-2 text-xs dark:border-zinc-800"
                      >
                        <option value="">Select material...</option>
                        {localMaterials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.item_code})
                            {m.preferred_vendor_id ? " (preferred)" : ""}
                          </option>
                        ))}
                        <option value="__new__">＋ Create new material...</option>
                      </select>
                    </div>
                    <div className="space-y-0.5">
                      {idx === 0 && <label className="text-[10px] text-muted-foreground">Qty</label>}
                      <Input
                        type="number"
                        min="0"
                        value={row.quantity}
                        onChange={(e) => updateRow(idx, "quantity", e.target.value)}
                        onFocus={(e) => e.currentTarget.select()}
                        placeholder="1"
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="space-y-0.5">
                      {idx === 0 && <label className="text-[10px] text-muted-foreground">Unit</label>}
                      <Input
                        value={row.unit}
                        onChange={(e) => updateRow(idx, "unit", e.target.value)}
                        placeholder="nos"
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="flex items-end justify-center pb-0.5">
                      {items.length > 1 && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeRow(idx)} className="h-7 w-7 p-0 text-destructive" disabled={loading}>
                          <IconX className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Inline Create Material */}
            {createOpen && (
              <div className="rounded-md border border-primary/40 bg-primary/5 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-foreground">Create New Material in Catalog</p>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(false)} disabled={createLoading} className="h-6 w-6 p-0">✕</Button>
                </div>
                {createError && (
                  <div className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">{createError}</div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground">Material Name <span className="text-destructive">*</span></label>
                    <Input
                      value={createName}
                      onChange={(e) => setCreateName(e.target.value)}
                      placeholder="e.g. OPC 53 Cement"
                      className="h-8 text-xs"
                      disabled={createLoading}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground">Category</label>
                    <Input
                      value={createCategory}
                      onChange={(e) => setCreateCategory(e.target.value)}
                      placeholder="e.g. Cement, Steel"
                      className="h-8 text-xs"
                      disabled={createLoading}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground">Unit <span className="text-destructive">*</span></label>
                    <Input
                      value={createUnit}
                      onChange={(e) => setCreateUnit(e.target.value)}
                      placeholder="e.g. bags, kg, nos"
                      className="h-8 text-xs"
                      disabled={createLoading}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground">Preferred Vendor</label>
                    <select
                      value={createVendorId}
                      onChange={(e) => setCreateVendorId(e.target.value)}
                      className="w-full h-8 rounded-md border border-input bg-transparent px-2 text-xs dark:border-zinc-800"
                      disabled={createLoading}
                    >
                      <option value="">None</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>{v.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)} disabled={createLoading} className="h-7 text-[11px]">Cancel</Button>
                  <Button type="button" size="sm" onClick={handleCreateMaterial} disabled={createLoading} className="h-7 text-[11px] gap-1">
                    {createLoading && <IconLoader2 className="h-3 w-3 animate-spin" />}
                    {createLoading ? "Creating..." : "Create & Add"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>

          <div className="flex justify-end gap-2 p-4 border-t dark:border-zinc-800 shrink-0">
            <Button type="button" variant="outline" size="sm" onClick={() => { resetForm(); onOpenChange(false); }} disabled={loading} className="h-8 text-xs">
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={loading} className="h-8 text-xs gap-1.5">
              {loading ? <IconLoader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {loading ? "Submitting..." : "Submit Request"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}