"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ErrorBanner } from "@/components/ui/error-banner";
import {
  STATUS_LABELS,
  STATUS_COLORS,
  isOverdue,
  formatCurrency,
  formatDays,
} from "./constants";
import {
  updateDecision,
  sendDecisionToClient,
  closeDecision,
  addDecisionOption,
  updateDecisionOption,
  removeDecisionOption,
} from "./actions";

interface DecisionOption {
  id: string;
  label: string;
  description: string | null;
  sequence: number;
  price_impact: number | null;
  schedule_impact_days: number | null;
}

interface DecisionResponse {
  id: string;
  client_name: string | null;
  selected_option: { id: string; label: string } | null;
  response_notes: string | null;
  responded_at: string;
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
  response: DecisionResponse | null;
}

interface DecisionDetailDialogProps {
  decision: DecisionItem;
  projectId: string;
  onClose: () => void;
  onDecisionUpdated: (updated: Partial<DecisionItem> & { id: string }) => void;
}

export function DecisionDetailDialog({
  decision,
  projectId,
  onClose,
  onDecisionUpdated,
}: DecisionDetailDialogProps) {
  const [decisionState, setDecisionState] = useState(decision);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(decision.title);
  const [editDescription, setEditDescription] = useState(decision.description ?? "");
  const [editDueDate, setEditDueDate] = useState(decision.due_date ?? "");

  // Option management state
  const [addingOption, setAddingOption] = useState(false);
  const [newOptionLabel, setNewOptionLabel] = useState("");
  const [newOptionDescription, setNewOptionDescription] = useState("");
  const [newOptionPrice, setNewOptionPrice] = useState("");
  const [newOptionSchedule, setNewOptionSchedule] = useState("");
  const [editingOptionId, setEditingOptionId] = useState<string | null>(null);
  const [editOptionLabel, setEditOptionLabel] = useState("");
  const [editOptionDescription, setEditOptionDescription] = useState("");
  const [editOptionPrice, setEditOptionPrice] = useState("");
  const [editOptionSchedule, setEditOptionSchedule] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDraft = decisionState.status === "draft";
  const isResponded = decisionState.status === "responded";
  const isClosed = decisionState.status === "closed";
  const isSentToClient = decisionState.status === "sent_to_client";
  const overdue = isOverdue(decisionState.due_date, decisionState.status);

  function mergeUpdate(updated: Partial<DecisionItem>) {
    setDecisionState((prev) => ({ ...prev, ...updated }));
  }

  // Edit decision fields
  async function handleSaveEdit() {
    setLoading(true);
    setError(null);

    const result = await updateDecision(decisionState.id, projectId, {
      title: editTitle,
      description: editDescription || null,
      due_date: editDueDate || null,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to update");
      return;
    }

    mergeUpdate({
      title: editTitle.trim(),
      description: editDescription || null,
      due_date: editDueDate || null,
    });
    setEditing(false);
  }

  // Workflow actions
  async function handleSendToClient() {
    setLoading(true);
    setError(null);

    const result = await sendDecisionToClient(decisionState.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to send");
      return;
    }

    mergeUpdate({ status: "sent_to_client" });
    onDecisionUpdated({ id: decisionState.id, status: "sent_to_client" });
  }

  async function handleClose() {
    setLoading(true);
    setError(null);

    const result = await closeDecision(decisionState.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to close");
      return;
    }

    mergeUpdate({ status: "closed" });
    onDecisionUpdated({ id: decisionState.id, status: "closed" });
  }

  // Option management
  async function handleAddOption() {
    if (!newOptionLabel.trim()) return;

    setLoading(true);
    setError(null);

    const result = await addDecisionOption(decisionState.id, projectId, {
      label: newOptionLabel,
      description: newOptionDescription || undefined,
      price_impact: newOptionPrice ? Number(newOptionPrice) : undefined,
      schedule_impact_days: newOptionSchedule ? Number(newOptionSchedule) : undefined,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to add option");
      return;
    }

    const newOption: DecisionOption = {
      id: result.option_id!,
      label: newOptionLabel.trim(),
      description: newOptionDescription || null,
      sequence: decisionState.options.length + 1,
      price_impact: newOptionPrice ? Number(newOptionPrice) : null,
      schedule_impact_days: newOptionSchedule ? Number(newOptionSchedule) : null,
    };

    mergeUpdate({ options: [...decisionState.options, newOption] });
    setAddingOption(false);
    setNewOptionLabel("");
    setNewOptionDescription("");
    setNewOptionPrice("");
    setNewOptionSchedule("");
  }

  function startEditOption(option: DecisionOption) {
    setEditingOptionId(option.id);
    setEditOptionLabel(option.label);
    setEditOptionDescription(option.description ?? "");
    setEditOptionPrice(option.price_impact?.toString() ?? "");
    setEditOptionSchedule(option.schedule_impact_days?.toString() ?? "");
  }

  async function handleSaveOption(optionId: string) {
    if (!editOptionLabel.trim()) return;

    setLoading(true);
    setError(null);

    const result = await updateDecisionOption(optionId, decisionState.id, projectId, {
      label: editOptionLabel,
      description: editOptionDescription || null,
      price_impact: editOptionPrice ? Number(editOptionPrice) : null,
      schedule_impact_days: editOptionSchedule ? Number(editOptionSchedule) : null,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to update option");
      return;
    }

    mergeUpdate({
      options: decisionState.options.map((o) =>
        o.id === optionId
          ? {
              ...o,
              label: editOptionLabel.trim(),
              description: editOptionDescription || null,
              price_impact: editOptionPrice ? Number(editOptionPrice) : null,
              schedule_impact_days: editOptionSchedule ? Number(editOptionSchedule) : null,
            }
          : o
      ),
    });
    setEditingOptionId(null);
  }

  async function handleRemoveOption(optionId: string) {
    setLoading(true);
    setError(null);

    const result = await removeDecisionOption(optionId, decisionState.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to remove option");
      return;
    }

    const remaining = decisionState.options.filter((o) => o.id !== optionId);
    mergeUpdate({
      options: remaining.map((o, i) => ({ ...o, sequence: i + 1 })),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      <div className="relative z-50 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border bg-background p-6 shadow-lg mx-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {editing ? (
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="text-lg font-semibold"
                />
              ) : (
                <h2 className="text-lg font-semibold truncate">{decisionState.title}</h2>
              )}
              <Badge
                variant="secondary"
                className={`text-xs shrink-0 ${STATUS_COLORS[decisionState.status as keyof typeof STATUS_COLORS] ?? ""}`}
              >
                {STATUS_LABELS[decisionState.status as keyof typeof STATUS_LABELS] ?? decisionState.status}
              </Badge>
              {overdue && (
                <Badge
                  variant="secondary"
                  className="text-xs bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800"
                >
                  Overdue
                </Badge>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground shrink-0"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-5">
          {/* Decision info */}
          <div className="space-y-3">
            {editing ? (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1">Description</label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    rows={2}
                    className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Due Date</label>
                  <Input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
                {decisionState.description && (
                  <p className="text-sm text-muted-foreground">{decisionState.description}</p>
                )}
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  {decisionState.creator_name && (
                    <span>Created by {decisionState.creator_name}</span>
                  )}
                  {decisionState.due_date && (
                    <span>
                      Due{" "}
                      {new Date(decisionState.due_date).toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  )}
                  <span>
                    Created{" "}
                    {new Date(decisionState.created_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Options */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold">
                Options ({decisionState.options.length})
              </h3>
              {isDraft && !addingOption && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setAddingOption(true)}
                >
                  + Add Option
                </Button>
              )}
            </div>

            {decisionState.options.length === 0 ? (
              <p className="text-sm text-muted-foreground">No options yet.</p>
            ) : (
              <div className="space-y-2">
                {decisionState.options.map((option) => {
                  const isEditingThis = editingOptionId === option.id;
                  return (
                    <div
                      key={option.id}
                      className="rounded-lg border p-3"
                    >
                      {isEditingThis ? (
                        <div className="space-y-2">
                          <Input
                            value={editOptionLabel}
                            onChange={(e) => setEditOptionLabel(e.target.value)}
                            placeholder="Option label"
                          />
                          <Input
                            value={editOptionDescription}
                            onChange={(e) => setEditOptionDescription(e.target.value)}
                            placeholder="Description"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              type="number"
                              value={editOptionPrice}
                              onChange={(e) => setEditOptionPrice(e.target.value)}
                              placeholder="Price impact ($)"
                            />
                            <Input
                              type="number"
                              value={editOptionSchedule}
                              onChange={(e) => setEditOptionSchedule(e.target.value)}
                              placeholder="Schedule impact (days)"
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => handleSaveOption(option.id)}
                              disabled={loading || !editOptionLabel.trim()}
                            >
                              Save
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => setEditingOptionId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium">{option.label}</span>
                              <span className="text-xs text-muted-foreground">#{option.sequence}</span>
                            </div>
                            {option.description && (
                              <p className="text-xs text-muted-foreground mt-0.5">{option.description}</p>
                            )}
                            <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                              {option.price_impact !== null && option.price_impact !== 0 && (
                                <span className={option.price_impact > 0 ? "text-amber-600" : "text-emerald-600"}>
                                  {formatCurrency(option.price_impact)}
                                </span>
                              )}
                              {option.schedule_impact_days !== null && option.schedule_impact_days !== 0 && (
                                <span className={option.schedule_impact_days > 0 ? "text-amber-600" : "text-emerald-600"}>
                                  {formatDays(option.schedule_impact_days)}
                                </span>
                              )}
                            </div>
                          </div>
                          {isDraft && (
                            <div className="flex gap-1 shrink-0">
                              <button
                                onClick={() => startEditOption(option)}
                                className="text-xs text-muted-foreground hover:text-foreground"
                              >
                                Edit
                              </button>
                              {decisionState.options.length > 1 && (
                                <button
                                  onClick={() => handleRemoveOption(option.id)}
                                  className="text-xs text-red-500 hover:text-red-700"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add option form */}
            {isDraft && addingOption && (
              <div className="rounded-lg border p-3 mt-2 space-y-2">
                <Input
                  value={newOptionLabel}
                  onChange={(e) => setNewOptionLabel(e.target.value)}
                  placeholder="Option label (required)"
                />
                <Input
                  value={newOptionDescription}
                  onChange={(e) => setNewOptionDescription(e.target.value)}
                  placeholder="Description"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Price Impact ($)</label>
                    <Input
                      type="number"
                      value={newOptionPrice}
                      onChange={(e) => setNewOptionPrice(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Schedule Impact (days)</label>
                    <Input
                      type="number"
                      value={newOptionSchedule}
                      onChange={(e) => setNewOptionSchedule(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="h-7 text-xs"
                    onClick={handleAddOption}
                    disabled={loading || !newOptionLabel.trim()}
                  >
                    Add
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      setAddingOption(false);
                      setNewOptionLabel("");
                      setNewOptionDescription("");
                      setNewOptionPrice("");
                      setNewOptionSchedule("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Response section */}
          {(isSentToClient || isResponded || isClosed) && (
            <div>
              <h3 className="text-sm font-semibold mb-2">Client Response</h3>
              {decisionState.response ? (
                <div className="rounded-lg border bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-2">
                  <div className="flex items-center gap-3 text-sm">
                    <span className="font-medium">{decisionState.response.client_name ?? "Client"}</span>
                    <span className="text-xs text-muted-foreground">
                      responded{" "}
                      {new Date(decisionState.response.responded_at).toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  {decisionState.response.selected_option && (
                    <p className="text-sm">
                      Selected: <span className="font-medium">{decisionState.response.selected_option.label}</span>
                    </p>
                  )}
                  {decisionState.response.response_notes && (
                    <p className="text-sm text-muted-foreground">{decisionState.response.response_notes}</p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {isSentToClient
                    ? "Awaiting client response..."
                    : "No response recorded."}
                </p>
              )}
            </div>
          )}

          {/* Error */}
          {error && <ErrorBanner>{error}</ErrorBanner>}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2 border-t">
            {editing ? (
              <>
                <Button variant="outline" size="sm" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveEdit}
                  disabled={loading || !editTitle.trim()}
                >
                  {loading ? "Saving..." : "Save"}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={onClose}>
                  Close
                </Button>
                {isDraft && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditing(true)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSendToClient}
                      disabled={loading || decisionState.options.length === 0}
                    >
                      Send to Client
                    </Button>
                  </>
                )}
                {isResponded && (
                  <Button
                    size="sm"
                    onClick={handleClose}
                    disabled={loading}
                  >
                    Close Decision
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
