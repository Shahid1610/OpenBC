"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBanner } from "@/components/ui/error-banner";
import { createIssue } from "./actions";
import { PRIORITY_LABELS } from "./constants";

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

interface CreateIssueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  members: MemberRow[];
  onIssueCreated: (issue: IssueItem) => void;
}

export function CreateIssueDialog({
  open,
  onOpenChange,
  projectId,
  members,
  onIssueCreated,
}: CreateIssueDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [clientVisible, setClientVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setTitle("");
    setDescription("");
    setPriority("medium");
    setAssigneeId("");
    setDueDate("");
    setClientVisible(false);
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

    const result = await createIssue(projectId, {
      title,
      description: description || undefined,
      priority,
      assignee_id: assigneeId || null,
      due_date: dueDate || undefined,
      client_visible: clientVisible,
    });

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to create issue");
      return;
    }

    const assigneeName = assigneeId
      ? members.find((m) => m.user_id === assigneeId)?.profiles?.full_name ?? "Unknown"
      : null;

    onIssueCreated({
      id: result.issue_id!,
      title: title.trim(),
      description: description || null,
      status: "open",
      priority,
      client_visible: clientVisible,
      resolution_notes: null,
      due_date: dueDate || null,
      reporter_id: null,
      assignee_id: assigneeId || null,
      reporter_name: null,
      assignee_name: assigneeName,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    resetForm();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={handleClose} />

      <div className="relative z-50 w-full max-w-lg rounded-lg border bg-background p-6 shadow-lg mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">New Issue</h2>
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
              placeholder="Issue title"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue"
              rows={3}
              className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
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
            <div>
              <label className="block text-sm font-medium mb-1">Due Date</label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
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

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="client_visible"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.target.checked)}
              className="rounded border-input"
            />
            <label htmlFor="client_visible" className="text-sm font-medium">
              Visible to client
            </label>
            <span className="text-xs text-muted-foreground">
              (requires Issues transparency enabled)
            </span>
          </div>

          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !title.trim()}>
              {loading ? "Creating..." : "Create Issue"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
