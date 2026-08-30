"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { AuditLogEntry } from "./actions";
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

interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

function changedFields(entry: AuditLogEntry): FieldChange[] {
  const before = entry.before_data ?? {};
  const after = entry.after_data ?? {};
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changes: FieldChange[] = [];
  for (const key of keys) {
    const b = before[key];
    const a = after[key];
    if (JSON.stringify(b) !== JSON.stringify(a)) {
      changes.push({ field: key, before: b, after: a });
    }
  }
  return changes;
}

function formatField(field: string): string {
  return field
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return value ? "ON" : "OFF";
  if (typeof value === "string") return value.replace(/_/g, " ");
  return JSON.stringify(value);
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

              {/* Expandable human-readable detail */}
              {expandedId === entry.id && (
                <div className="mt-2 space-y-1 rounded-md bg-muted px-3 py-2 font-sans text-sm">
                  {changedFields(entry).length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No field changes recorded.
                    </p>
                  ) : (
                    changedFields(entry).map(({ field, before, after }) => (
                      <div key={field} className="space-y-0.5">
                        <p className="font-medium">{formatField(field)}</p>
                        <p className="text-muted-foreground">
                          Before: {formatValue(before) ?? "—"}
                        </p>
                        <p className="text-muted-foreground">
                          After: {formatValue(after) ?? "—"}
                        </p>
                      </div>
                    ))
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
