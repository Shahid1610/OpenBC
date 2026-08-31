"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ISSUE_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  PRIORITY_LABELS,
  PRIORITY_COLORS,
  isOverdue,
} from "./constants";
import { CreateIssueDialog } from "./create-issue-dialog";
import { EditIssueDialog } from "./edit-issue-dialog";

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

interface MemberRow {
  user_id: string;
  profiles: { full_name: string; email: string } | null;
}

interface IssueListProps {
  projectId: string;
  initialIssues: IssueItem[];
  members: MemberRow[];
}

export function IssueList({
  projectId,
  initialIssues,
  members,
}: IssueListProps) {
  const [issues, setIssues] = useState(initialIssues);
  const [filter, setFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editIssue, setEditIssue] = useState<IssueItem | null>(null);

  const filteredIssues =
    filter === "all" ? issues : issues.filter((i) => i.status === filter);

  const statusCounts = ISSUE_STATUSES.reduce(
    (acc, s) => {
      acc[s] = issues.filter((i) => i.status === s).length;
      return acc;
    },
    {} as Record<string, number>
  );

  function handleIssueCreated(newIssue: IssueItem) {
    setIssues((prev) => [newIssue, ...prev]);
    setCreateOpen(false);
  }

  function handleIssueUpdated(updated: Partial<IssueItem> & { id: string }) {
    setIssues((list) =>
      list.map((i) => (i.id === updated.id ? { ...i, ...updated } : i))
    );
    setEditIssue(null);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setFilter("all")}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === "all"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
          >
            All ({issues.length})
          </button>
          {ISSUE_STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === s
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {STATUS_LABELS[s]} ({statusCounts[s] ?? 0})
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          New Issue
        </Button>
      </div>

      {/* Issue list */}
      {filteredIssues.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">
            {filter === "all"
              ? "No issues yet. Create one to get started."
              : `No ${STATUS_LABELS[filter as keyof typeof STATUS_LABELS].toLowerCase()} issues.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredIssues.map((issue) => {
            const overdue = isOverdue(issue.due_date, issue.status);
            return (
              <div
                key={issue.id}
                className={`flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-accent/30 ${
                  overdue
                    ? "border-red-200 bg-red-50/50 dark:border-red-900/30 dark:bg-red-950/20"
                    : ""
                }`}
              >
                {/* Priority indicator */}
                <div
                  className={`w-1 shrink-0 self-stretch rounded-full ${
                    issue.priority === "urgent"
                      ? "bg-red-500"
                      : issue.priority === "high"
                        ? "bg-amber-400"
                        : issue.priority === "medium"
                          ? "bg-blue-400"
                          : "bg-zinc-300 dark:bg-zinc-600"
                  }`}
                />

                {/* Main content */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {issue.title}
                    </span>
                    <Badge
                      variant="secondary"
                      className={`text-xs shrink-0 ${STATUS_COLORS[issue.status as keyof typeof STATUS_COLORS] ?? ""}`}
                    >
                      {STATUS_LABELS[issue.status as keyof typeof STATUS_LABELS] ?? issue.status}
                    </Badge>
                    {overdue && (
                      <Badge
                        variant="secondary"
                        className="text-xs bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800"
                      >
                        Overdue
                      </Badge>
                    )}
                    {issue.client_visible && (
                      <Badge
                        variant="secondary"
                        className="text-xs bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800"
                      >
                        Client Visible
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className={PRIORITY_COLORS[issue.priority] ?? ""}>
                      {PRIORITY_LABELS[issue.priority] ?? issue.priority}
                    </span>
                    {issue.due_date && (
                      <span>
                        Due{" "}
                        {new Date(issue.due_date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                    {issue.reporter_name && (
                      <span>Reported by {issue.reporter_name}</span>
                    )}
                    {issue.assignee_name && (
                      <span className="truncate">→ {issue.assignee_name}</span>
                    )}
                  </div>
                  {issue.description && (
                    <p className="mt-1 text-xs text-muted-foreground/70 truncate max-w-lg">
                      {issue.description}
                    </p>
                  )}
                </div>

                {/* Edit button */}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs shrink-0"
                  onClick={() => setEditIssue(issue)}
                >
                  Edit
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <CreateIssueDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projectId={projectId}
        members={members}
        onIssueCreated={handleIssueCreated}
      />

      {/* Edit dialog */}
      {editIssue && (
        <EditIssueDialog
          issue={editIssue}
          projectId={projectId}
          members={members}
          onClose={() => setEditIssue(null)}
          onIssueUpdated={handleIssueUpdated}
        />
      )}
    </div>
  );
}
