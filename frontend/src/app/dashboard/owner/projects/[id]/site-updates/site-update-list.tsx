"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  SITE_UPDATE_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  formatDate,
} from "./constants";
import { CreateSiteUpdateDialog } from "./create-site-update-dialog";
import { SiteUpdateDetailDialog } from "./site-update-detail-dialog";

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

interface SiteUpdateListProps {
  projectId: string;
  initialUpdates: SiteUpdateItem[];
}

export function SiteUpdateList({
  projectId,
  initialUpdates,
}: SiteUpdateListProps) {
  const [updates, setUpdates] = useState(initialUpdates);
  const [filter, setFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [detailUpdate, setDetailUpdate] = useState<SiteUpdateItem | null>(null);

  const filteredUpdates =
    filter === "all" ? updates : updates.filter((u) => u.status === filter);

  const statusCounts = SITE_UPDATE_STATUSES.reduce(
    (acc, s) => {
      acc[s] = updates.filter((u) => u.status === s).length;
      return acc;
    },
    {} as Record<string, number>
  );

  function handleUpdateCreated(newUpdate: SiteUpdateItem) {
    setUpdates((prev) => [newUpdate, ...prev]);
    setCreateOpen(false);
  }

  function handleUpdateUpdated(
    updated: Partial<SiteUpdateItem> & { id: string }
  ) {
    setUpdates((list) =>
      list.map((u) => (u.id === updated.id ? { ...u, ...updated } : u))
    );
    setDetailUpdate(null);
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
            All ({updates.length})
          </button>
          {SITE_UPDATE_STATUSES.map((s) => (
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
          New Site Update
        </Button>
      </div>

      {/* Update list */}
      {filteredUpdates.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">
            {filter === "all"
              ? "No site updates yet. Create one to get started."
              : `No ${STATUS_LABELS[filter as keyof typeof STATUS_LABELS].toLowerCase()} site updates.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredUpdates.map((update) => (
            <div
              key={update.id}
              className="flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-accent/30"
            >
              {/* Main content */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium truncate">
                    {formatDate(update.update_date)}
                  </span>
                  <Badge
                    variant="secondary"
                    className={`text-xs shrink-0 ${STATUS_COLORS[update.status as keyof typeof STATUS_COLORS] ?? ""}`}
                  >
                    {STATUS_LABELS[update.status as keyof typeof STATUS_LABELS] ?? update.status}
                  </Badge>
                  <Badge
                    variant="secondary"
                    className={`text-xs shrink-0 ${
                      update.hidden_from_client
                        ? "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                    }`}
                  >
                    {update.hidden_from_client ? "Hidden from client" : "Visible to client"}
                  </Badge>
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                  {update.summary && (
                    <span className="truncate max-w-lg">{update.summary}</span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground/70">
                  {update.author_name && <span>by {update.author_name}</span>}
                  {update.worker_count !== null && update.worker_count !== 0 && (
                    <span>{update.worker_count} workers</span>
                  )}
                  {update.weather && <span>{update.weather}</span>}
                  {update.submitted_at && (
                    <span>
                      Submitted{" "}
                      {new Date(update.submitted_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  )}
                </div>
              </div>

              {/* View button */}
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs shrink-0"
                onClick={() => setDetailUpdate(update)}
              >
                View
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Create dialog */}
      <CreateSiteUpdateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projectId={projectId}
        onUpdateCreated={handleUpdateCreated}
      />

      {/* Detail dialog */}
      {detailUpdate && (
        <SiteUpdateDetailDialog
          update={detailUpdate}
          projectId={projectId}
          onClose={() => setDetailUpdate(null)}
          onUpdateUpdated={handleUpdateUpdated}
        />
      )}
    </div>
  );
}
