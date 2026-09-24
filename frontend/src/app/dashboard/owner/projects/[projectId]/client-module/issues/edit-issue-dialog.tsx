"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/error-banner";
import { updateIssue } from "./actions";
import { ISSUE_STATUSES, STATUS_LABELS, PRIORITY_LABELS } from "./constants";

interface MemberRow {
  user_id: string;
  profiles: { full_name: string; email: string } | null;
}

interface IssueItem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  client_visible: boolean;
  resolution_notes: string | null;
  due_date: string | null;
  reporter_id: string | null;
  assignee_id: string | null;
  reporter_name: string | null;
  assignee_name: string | null;
  created_at: string;
  updated_at: string;
}

interface EditIssueDialogProps {
  issue: IssueItem;
  projectId: string;
  members: MemberRow[];
  onClose: () => void;
  onIssueUpdated: (updated: Partial<IssueItem> & { id: string }) => void;
}

export function EditIssueDialog({
  issue,
  projectId,
  members,
  onClose,
  onIssueUpdated,
}: EditIssueDialogProps) {
  const [status, setStatus] = useState(issue.status);
  const [priority, setPriority] = useState(issue.priority);
  const [assigneeId, setAssigneeId] = useState(issue.assignee_id ?? "");
  const [dueDate, setDueDate] = useState(issue.due_date ?? "");
  const [clientVisible, setClientVisible] = useState(issue.client_visible);
  const [resolutionNotes, setResolutionNotes] = useState(issue.resolution_notes ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const result = await updateIssue(issue.id, projectId, {
      status,
      priority,
      assignee_id: assigneeId || null,
      due_date: dueDate || null,
      client_visible: clientVisible,
      resolution_notes: resolutionNotes || null,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to update issue");
      return;
    }

    const assigneeName = assigneeId
      ? members.find((m) => m.user_id === assigneeId)?.profiles?.full_name ?? "Unknown"
      : null;

    onIssueUpdated({
      id: issue.id,
      status,
      priority,
      assignee_id: assigneeId || null,
      assignee_name: assigneeName,
      due_date: dueDate || null,
      client_visible: clientVisible,
      resolution_notes: resolutionNotes || null,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      <div className="relative z-50 w-full max-w-lg rounded-lg border bg-background p-6 shadow-lg mx-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold">Edit Issue</h2>
            <p className="text-sm text-muted-foreground truncate max-w-md">{issue.title}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {ISSUE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Assignee</label>
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.profiles?.full_name ?? "Unknown"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Due Date</label>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Resolution Notes</label>
            <textarea
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Add notes about how this issue was or will be resolved"
              rows={3}
              className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="edit_client_visible"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.target.checked)}
              className="rounded border-input"
            />
            <label htmlFor="edit_client_visible" className="text-sm font-medium">
              Visible to client
            </label>
            <span className="text-xs text-muted-foreground">
              (requires Issues transparency enabled)
            </span>
          </div>

          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
