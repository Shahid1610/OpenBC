"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { AuditLogEntry } from "./actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function summarizeChange(entry: AuditLogEntry): string {
  const { action, entity_type, metadata, before_data, after_data } = entry;

  if (entity_type === "project_visibility_settings" && action === "toggle_changed") {
    const category = String(metadata.category ?? "").replace(/_/g, " ");
    const oldVal = before_data?.[String(metadata.category)] as boolean | undefined;
    const newVal = after_data?.[String(metadata.category)] as boolean | undefined;
    if (oldVal !== undefined && newVal !== undefined) {
      return `${category.charAt(0).toUpperCase() + category.slice(1)} visibility turned ${newVal ? "ON" : "OFF"}`;
    }
    return `Visibility setting changed for ${category}`;
  }

  // Generic fallback
  const readableAction = action.replace(/_/g, " ");
  const readableEntity = entity_type.replace(/_/g, " ");
  return `${readableEntity} — ${readableAction}`;
}

function formatTimestamp(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

interface AuditLogListProps {
  entries: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  projects: { id: string; name: string }[];
  selectedProjectId: string | null;
}

export function AuditLogList({
  entries,
  total,
  page,
  pageSize,
  projects,
  selectedProjectId,
}: AuditLogListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalPages = Math.ceil(total / pageSize);

  function setPage(newPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(newPage));
    if (selectedProjectId) params.set("project", selectedProjectId);
    startTransition(() => {
      router.push(`/dashboard/owner/audit?${params.toString()}`);
    });
  }

  function setProjectFilter(projectId: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (projectId) {
      params.set("project", projectId);
    } else {
      params.delete("project");
    }
    params.delete("page");
    startTransition(() => {
      router.push(`/dashboard/owner/audit?${params.toString()}`);
    });
  }

  return (
    <div className="space-y-4">
      {/* Project filter */}
      <div className="flex items-center gap-3">
        <label htmlFor="project-filter" className="text-sm font-medium">
          Filter by project:
        </label>
        <select
          id="project-filter"
          value={selectedProjectId ?? ""}
          onChange={(e) => setProjectFilter(e.target.value || null)}
          className="rounded-md border bg-background px-3 py-1.5 text-sm"
        >
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {isPending && <span className="text-xs text-muted-foreground">Loading...</span>}
      </div>

      {/* Entries */}
      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">No audit log entries found.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-lg border bg-card p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{summarizeChange(entry)}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatTimestamp(entry.created_at)}</span>
                    <span>by {entry.actor_name}</span>
                    {entry.project_name && (
                      <span className="font-mono">Project: {entry.project_name}</span>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 text-xs"
                  onClick={() =>
                    setExpandedId(expandedId === entry.id ? null : entry.id)
                  }
                >
                  {expandedId === entry.id ? "Hide details" : "Details"}
                </Button>
              </div>

              {/* Expandable raw JSON */}
              {expandedId === entry.id && (
                <div className="mt-2 rounded-md bg-muted p-3 text-xs font-mono overflow-auto max-h-64 space-y-2">
                  {entry.before_data && (
                    <div>
                      <p className="text-muted-foreground mb-1 font-sans text-xs font-medium">Before</p>
                      <pre className="whitespace-pre-wrap">{JSON.stringify(entry.before_data, null, 2)}</pre>
                    </div>
                  )}
                  {entry.after_data && (
                    <div>
                      <p className="text-muted-foreground mb-1 font-sans text-xs font-medium">After</p>
                      <pre className="whitespace-pre-wrap">{JSON.stringify(entry.after_data, null, 2)}</pre>
                    </div>
                  )}
                  {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                    <div>
                      <p className="text-muted-foreground mb-1 font-sans text-xs font-medium">Metadata</p>
                      <pre className="whitespace-pre-wrap">{JSON.stringify(entry.metadata, null, 2)}</pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
