"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/error-banner";
import { createSiteUpdate } from "./actions";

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

interface CreateSiteUpdateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  onUpdateCreated: (update: SiteUpdateItem) => void;
}

export function CreateSiteUpdateDialog({
  open,
  onOpenChange,
  projectId,
  onUpdateCreated,
}: CreateSiteUpdateDialogProps) {
  const [updateDate, setUpdateDate] = useState("");
  const [summary, setSummary] = useState("");
  const [workCompleted, setWorkCompleted] = useState("");
  const [workInProgress, setWorkInProgress] = useState("");
  const [delays, setDelays] = useState("");
  const [issuesText, setIssuesText] = useState("");
  const [weather, setWeather] = useState("");
  const [workerCount, setWorkerCount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setUpdateDate("");
    setSummary("");
    setWorkCompleted("");
    setWorkInProgress("");
    setDelays("");
    setIssuesText("");
    setWeather("");
    setWorkerCount("");
    setError(null);
  }

  function handleClose() {
    resetForm();
    onOpenChange(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await createSiteUpdate(projectId, {
      update_date: updateDate,
      summary,
      work_completed: workCompleted || undefined,
      work_in_progress: workInProgress || undefined,
      delays: delays || undefined,
      issues_text: issuesText || undefined,
      weather: weather || undefined,
      worker_count: workerCount ? Number(workerCount) : null,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to create site update");
      return;
    }

    onUpdateCreated({
      id: result.site_update_id!,
      project_id: projectId,
      author_id: "",
      update_date: updateDate,
      summary: summary.trim() || null,
      work_completed: workCompleted || null,
      work_in_progress: workInProgress || null,
      delays: delays || null,
      issues_text: issuesText || null,
      weather: weather || null,
      worker_count: workerCount ? Number(workerCount) : null,
      status: "draft",
      submitted_at: null,
      hidden_from_client: false,
      last_edited_at: null,
      last_edited_by: null,
      author_name: null,
      last_edited_by_name: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    resetForm();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={handleClose} />

      <div className="relative z-50 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border bg-background p-6 shadow-lg mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">New Site Update</h2>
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">
                Update Date <span className="text-red-500">*</span>
              </label>
              <Input
                type="date"
                value={updateDate}
                onChange={(e) => setUpdateDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Worker Count
              </label>
              <Input
                type="number"
                value={workerCount}
                onChange={(e) => setWorkerCount(e.target.value)}
                placeholder="e.g. 24"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Summary <span className="text-red-500">*</span>
            </label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Brief summary of the day's progress"
              rows={2}
              required
              className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">
                Work Completed
              </label>
              <textarea
                value={workCompleted}
                onChange={(e) => setWorkCompleted(e.target.value)}
                placeholder="What was completed today"
                rows={2}
                className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Work in Progress
              </label>
              <textarea
                value={workInProgress}
                onChange={(e) => setWorkInProgress(e.target.value)}
                placeholder="What's currently underway"
                rows={2}
                className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Delays</label>
            <textarea
              value={delays}
              onChange={(e) => setDelays(e.target.value)}
              placeholder="Any delays or schedule impacts"
              rows={2}
              className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Issues</label>
            <textarea
              value={issuesText}
              onChange={(e) => setIssuesText(e.target.value)}
              placeholder="Any issues or concerns"
              rows={2}
              className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Weather</label>
            <Input
              value={weather}
              onChange={(e) => setWeather(e.target.value)}
              placeholder="e.g. Clear, 22C"
            />
          </div>

          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !summary.trim() || !updateDate}>
              {loading ? "Creating..." : "Create Update (Draft)"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
