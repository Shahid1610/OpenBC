"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createDecision, addDecisionOption } from "./actions";

interface DecisionOption {
  id: string;
  label: string;
  description: string | null;
  sequence: number;
  price_impact: number | null;
  schedule_impact_days: number | null;
}

interface DecisionItem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_by: string | null;
  creator_name: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  options: DecisionOption[];
  response: {
    id: string;
    client_name: string | null;
    selected_option: { id: string; label: string } | null;
    response_notes: string | null;
    responded_at: string;
  } | null;
}

interface OptionDraft {
  key: number;
  label: string;
  description: string;
  price_impact: string;
  schedule_impact_days: string;
}

interface CreateDecisionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onDecisionCreated: (decision: DecisionItem) => void;
}

let optionKeyCounter = 0;

export function CreateDecisionDialog({
  open,
  onOpenChange,
  projectId,
  onDecisionCreated,
}: CreateDecisionDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [options, setOptions] = useState<OptionDraft[]>([
    { key: ++optionKeyCounter, label: "", description: "", price_impact: "", schedule_impact_days: "" },
    { key: ++optionKeyCounter, label: "", description: "", price_impact: "", schedule_impact_days: "" },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setTitle("");
    setDescription("");
    setDueDate("");
    setOptions([
      { key: ++optionKeyCounter, label: "", description: "", price_impact: "", schedule_impact_days: "" },
      { key: ++optionKeyCounter, label: "", description: "", price_impact: "", schedule_impact_days: "" },
    ]);
    setError(null);
  }

  function handleClose() {
    resetForm();
    onOpenChange(false);
  }

  function addOption() {
    setOptions((prev) => [
      ...prev,
      { key: ++optionKeyCounter, label: "", description: "", price_impact: "", schedule_impact_days: "" },
    ]);
  }

  function removeOption(key: number) {
    setOptions((prev) => prev.filter((o) => o.key !== key));
  }

  function updateOption(key: number, field: keyof OptionDraft, value: string) {
    setOptions((prev) =>
      prev.map((o) => (o.key === key ? { ...o, [field]: value } : o))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const validOptions = options.filter((o) => o.label.trim().length > 0);
    if (validOptions.length === 0) {
      setError("At least one option with a label is required");
      setLoading(false);
      return;
    }

    const result = await createDecision(projectId, {
      title,
      description: description || undefined,
      due_date: dueDate || undefined,
      options: validOptions.map((o) => ({
        label: o.label,
        description: o.description || undefined,
        price_impact: o.price_impact ? Number(o.price_impact) : undefined,
        schedule_impact_days: o.schedule_impact_days ? Number(o.schedule_impact_days) : undefined,
      })),
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to create decision");
      return;
    }

    onDecisionCreated({
      id: result.decision_id!,
      title: title.trim(),
      description: description || null,
      status: "draft",
      created_by: null,
      creator_name: null,
      due_date: dueDate || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      options: validOptions.map((o, i) => ({
        id: `temp-${i}`,
        label: o.label.trim(),
        description: o.description || null,
        sequence: i + 1,
        price_impact: o.price_impact ? Number(o.price_impact) : null,
        schedule_impact_days: o.schedule_impact_days ? Number(o.schedule_impact_days) : null,
      })),
      response: null,
    });

    resetForm();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={handleClose} />

      <div className="relative z-50 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border bg-background p-6 shadow-lg mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">New Decision</h2>
          <button
            onClick={handleClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Decision title"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the decision or question for the client"
              rows={2}
              className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Due Date</label>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          {/* Options */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium">
                Options <span className="text-red-500">*</span>
              </label>
              <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={addOption}>
                + Add Option
              </Button>
            </div>

            {options.map((option, index) => (
              <div key={option.key} className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">Option {index + 1}</span>
                  {options.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeOption(option.key)}
                      className="text-xs text-red-500 hover:text-red-700"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <Input
                  value={option.label}
                  onChange={(e) => updateOption(option.key, "label", e.target.value)}
                  placeholder="Option label (e.g. Aluminium Composite)"
                />
                <Input
                  value={option.description}
                  onChange={(e) => updateOption(option.key, "description", e.target.value)}
                  placeholder="Brief description"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Price Impact ($)</label>
                    <Input
                      type="number"
                      value={option.price_impact}
                      onChange={(e) => updateOption(option.key, "price_impact", e.target.value)}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Schedule Impact (days)</label>
                    <Input
                      type="number"
                      value={option.schedule_impact_days}
                      onChange={(e) => updateOption(option.key, "schedule_impact_days", e.target.value)}
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !title.trim()}>
              {loading ? "Creating..." : "Create Decision"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
