"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ErrorBanner } from "@/components/ui/error-banner";
import {
  STATUS_LABELS,
  STATUS_COLORS,
  formatDate,
  formatDateTime,
} from "./constants";
import {
  updateSiteUpdate,
  submitSiteUpdate,
  toggleClientVisibility,
} from "./actions";

interface SiteUpdateItem {
  id: string;
  project_id: string;
  author_id: string;
  update_date: string;
  summary: string | null;
  work_completed: string | null;
  work_in_progress: string | null;
  delays: string | null;
  issues_text: string | null;
  weather: string | null;
  worker_count: number | null;
  status: string;
  submitted_at: string | null;
  hidden_from_client: boolean;
  last_edited_at: string | null;
  last_edited_by: string | null;
  author_name: string | null;
  last_edited_by_name: string | null;
  created_at: string;
  updated_at: string;
}

interface SiteUpdateDetailDialogProps {
  update: SiteUpdateItem;
  projectId: string;
  onClose: () => void;
  onUpdateUpdated: (updated: Partial<SiteUpdateItem> & { id: string }) => void;
}

export function SiteUpdateDetailDialog({
  update,
  projectId,
  onClose,
  onUpdateUpdated,
}: SiteUpdateDetailDialogProps) {
  const [updateState, setUpdateState] = useState(update);
  const [editing, setEditing] = useState(false);
  const [editUpdateDate, setEditUpdateDate] = useState(update.update_date);
  const [editSummary, setEditSummary] = useState(update.summary ?? "");
  const [editWorkCompleted, setEditWorkCompleted] = useState(
    update.work_completed ?? ""
  );
  const [editWorkInProgress, setEditWorkInProgress] = useState(
    update.work_in_progress ?? ""
  );
  const [editDelays, setEditDelays] = useState(update.delays ?? "");
  const [editIssuesText, setEditIssuesText] = useState(update.issues_text ?? "");
  const [editWeather, setEditWeather] = useState(update.weather ?? "");
  const [editWorkerCount, setEditWorkerCount] = useState(
    update.worker_count?.toString() ?? ""
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDraft = updateState.status === "draft";
  const isSubmitted = updateState.status === "submitted";

  function mergeUpdate(updated: Partial<SiteUpdateItem>) {
    setUpdateState((prev) => ({ ...prev, ...updated }));
  }

  async function handleSaveEdit() {
    setLoading(true);
    setError(null);

    const result = await updateSiteUpdate(updateState.id, projectId, {
      update_date: editUpdateDate,
      summary: editSummary,
      work_completed: editWorkCompleted || null,
      work_in_progress: editWorkInProgress || null,
      delays: editDelays || null,
      issues_text: editIssuesText || null,
      weather: editWeather || null,
      worker_count: editWorkerCount ? Number(editWorkerCount) : null,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to update");
      return;
    }

    const updatedFields = {
      update_date: editUpdateDate,
      summary: editSummary.trim() || null,
      work_completed: editWorkCompleted || null,
      work_in_progress: editWorkInProgress || null,
      delays: editDelays || null,
      issues_text: editIssuesText || null,
      weather: editWeather || null,
      worker_count: editWorkerCount ? Number(editWorkerCount) : null,
      last_edited_at: new Date().toISOString(),
      last_edited_by_name: null,
      updated_at: new Date().toISOString(),
    };

    mergeUpdate(updatedFields);
    setEditing(false);
    onUpdateUpdated({ id: updateState.id, ...updatedFields });
  }

  async function handleSubmit() {
    setLoading(true);
    setError(null);

    const result = await submitSiteUpdate(updateState.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to submit");
      return;
    }

    const now = new Date().toISOString();
    mergeUpdate({ status: "submitted", submitted_at: now });
    onUpdateUpdated({ id: updateState.id, status: "submitted", submitted_at: now });
  }

  async function handleToggleVisibility() {
    setLoading(true);
    setError(null);

    const newValue = !updateState.hidden_from_client;
    const result = await toggleClientVisibility(
      updateState.id,
      projectId,
      newValue
    );

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to update visibility");
      return;
    }

    const now = new Date().toISOString();
    mergeUpdate({
      hidden_from_client: newValue,
      last_edited_at: now,
      last_edited_by_name: null,
      updated_at: now,
    });
    onUpdateUpdated({
      id: updateState.id,
      hidden_from_client: newValue,
      last_edited_at: now,
      updated_at: now,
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
              <h2 className="text-lg font-semibold truncate">
                {formatDate(updateState.update_date)}
              </h2>
              <Badge
                variant="secondary"
                className={`text-xs shrink-0 ${STATUS_COLORS[updateState.status as keyof typeof STATUS_COLORS] ?? ""}`}
              >
                {STATUS_LABELS[updateState.status as keyof typeof STATUS_LABELS] ?? updateState.status}
              </Badge>
              <Badge
                variant="secondary"
                className={`text-xs shrink-0 ${
                  updateState.hidden_from_client
                    ? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                }`}
              >
                {updateState.hidden_from_client
                  ? "Hidden from client"
                  : "Visible to client"}
              </Badge>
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
          {/* Submitted banner */}
          {isSubmitted && updateState.submitted_at && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900/30 dark:bg-emerald-950/20">
              <p className="text-sm text-emerald-700 dark:text-emerald-400">
                Submitted {formatDateTime(updateState.submitted_at)}
              </p>
            </div>
          )}

          {/* Edit fields */}
          {editing ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Update Date <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={editUpdateDate}
                    onChange={(e) => setEditUpdateDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Worker Count
                  </label>
                  <Input
                    type="number"
                    value={editWorkerCount}
                    onChange={(e) => setEditWorkerCount(e.target.value)}
                    placeholder="e.g. 24"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Summary <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  rows={2}
                  className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Work Completed
                  </label>
                  <textarea
                    value={editWorkCompleted}
                    onChange={(e) => setEditWorkCompleted(e.target.value)}
                    rows={2}
                    className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Work in Progress
                  </label>
                  <textarea
                    value={editWorkInProgress}
                    onChange={(e) => setEditWorkInProgress(e.target.value)}
                    rows={2}
                    className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Delays</label>
                <textarea
                  value={editDelays}
                  onChange={(e) => setEditDelays(e.target.value)}
                  rows={2}
                  className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Issues</label>
                <textarea
                  value={editIssuesText}
                  onChange={(e) => setEditIssuesText(e.target.value)}
                  rows={2}
                  className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Weather</label>
                <Input
                  value={editWeather}
                  onChange={(e) => setEditWeather(e.target.value)}
                  placeholder="e.g. Clear, 22C"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {updateState.summary && (
                <p className="text-sm text-foreground">{updateState.summary}</p>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                {updateState.work_completed && (
                  <div className="rounded-lg border p-3">
                    <div className="font-medium text-muted-foreground mb-1">
                      Work Completed
                    </div>
                    <div>{updateState.work_completed}</div>
                  </div>
                )}
                {updateState.work_in_progress && (
                  <div className="rounded-lg border p-3">
                    <div className="font-medium text-muted-foreground mb-1">
                      Work in Progress
                    </div>
                    <div>{updateState.work_in_progress}</div>
                  </div>
                )}
                {updateState.delays && (
                  <div className="rounded-lg border p-3">
                    <div className="font-medium text-muted-foreground mb-1">
                      Delays
                    </div>
                    <div>{updateState.delays}</div>
                  </div>
                )}
                {updateState.issues_text && (
                  <div className="rounded-lg border p-3">
                    <div className="font-medium text-muted-foreground mb-1">
                      Issues
                    </div>
                    <div>{updateState.issues_text}</div>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                {updateState.author_name && (
                  <span>Author: {updateState.author_name}</span>
                )}
                {updateState.worker_count !== null && (
                  <span>{updateState.worker_count} workers</span>
                )}
                {updateState.weather && <span>{updateState.weather}</span>}
                {updateState.last_edited_by_name && (
                  <span>Last edited by {updateState.last_edited_by_name}</span>
                )}
                {updateState.last_edited_at && (
                  <span>
                    Edited{" "}
                    {formatDateTime(updateState.last_edited_at)}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Error */}
          {error && <ErrorBanner>{error}</ErrorBanner>}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2 border-t flex-wrap">
            {editing ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveEdit}
                  disabled={loading || !editSummary.trim() || !editUpdateDate}
                >
                  {loading ? "Saving..." : "Save"}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={onClose}>
                  Close
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleToggleVisibility}
                  disabled={loading}
                >
                  {updateState.hidden_from_client
                    ? "Make Visible to Client"
                    : "Hide from Client"}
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
                      onClick={handleSubmit}
                      disabled={loading}
                    >
                      Submit
                    </Button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
