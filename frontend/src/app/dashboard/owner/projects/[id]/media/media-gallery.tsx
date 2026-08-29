"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MEDIA_VISIBILITY,
  VISIBILITY_LABELS,
  VISIBILITY_COLORS,
  formatDate,
} from "./constants";
import { MediaDetailDialog } from "./media-detail-dialog";
import { DeleteMediaDialog } from "./delete-media-dialog";

export interface MediaItem {
  id: string;
  project_id: string;
  related_entity_type: string;
  related_entity_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string | null;
  caption: string | null;
  uploaded_by: string | null;
  captured_at: string | null;
  latitude: number | null;
  longitude: number | null;
  visibility: string;
  hidden_from_client: boolean;
  created_at: string;
  uploader_name: string | null;
  signed_url: string | null;
}

interface MediaGalleryProps {
  projectId: string;
  initialMedia: MediaItem[];
}

export function MediaGallery({ projectId, initialMedia }: MediaGalleryProps) {
  const [media, setMedia] = useState<MediaItem[]>(initialMedia);
  const [filter, setFilter] = useState<string>("all");
  const [detail, setDetail] = useState<MediaItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);

  const filtered =
    filter === "all"
      ? media
      : media.filter((m) => m.visibility === filter);

  const counts = MEDIA_VISIBILITY.reduce(
    (acc, v) => {
      if (v === "all") acc[v] = media.length;
      else acc[v] = media.filter((m) => m.visibility === v).length;
      return acc;
    },
    {} as Record<string, number>
  );

  function handleVisibilityUpdated(
    updated: Partial<MediaItem> & { id: string }
  ) {
    setMedia((list) =>
      list.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
    );
    setDetail((d) => (d && d.id === updated.id ? { ...d, ...updated } : d));
  }

  function handleDeleted(id: string) {
    setMedia((list) => list.filter((m) => m.id !== id));
    setDetail(null);
    setDeleteTarget(null);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          {MEDIA_VISIBILITY.map((v) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === v
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {VISIBILITY_LABELS[v]} ({counts[v] ?? 0})
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">
            {filter === "all"
              ? "No photos uploaded to this project yet."
              : `No ${VISIBILITY_LABELS[filter as keyof typeof VISIBILITY_LABELS].toLowerCase()} photos.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {filtered.map((item) => (
            <button
              key={item.id}
              onClick={() => setDetail(item)}
              className="group overflow-hidden rounded-lg border text-left transition-colors hover:border-foreground/30"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-muted">
                {item.signed_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.signed_url}
                    alt={item.caption ?? item.file_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                    <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}
                <Badge
                  variant="secondary"
                  className={`absolute left-2 top-2 text-xs ${VISIBILITY_COLORS[item.visibility] ?? ""}`}
                >
                  {item.visibility === "client_visible"
                    ? "Visible to client"
                    : "Internal"}
                </Badge>
              </div>
              <div className="p-2">
                <p className="truncate text-xs font-medium">
                  {item.caption || item.file_name}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {item.uploader_name ?? "Unknown"}
                  {item.captured_at
                    ? ` · ${formatDate(item.captured_at)}`
                    : ""}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Detail dialog */}
      {detail && (
        <MediaDetailDialog
          media={detail}
          projectId={projectId}
          onClose={() => setDetail(null)}
          onVisibilityUpdated={handleVisibilityUpdated}
          onDeleteRequest={() => {
            setDeleteTarget(detail);
          }}
        />
      )}

      {/* Delete dialog */}
      {deleteTarget && (
        <DeleteMediaDialog
          media={deleteTarget}
          projectId={projectId}
          onCancel={() => setDeleteTarget(null)}
          onDeleted={() => handleDeleted(deleteTarget.id)}
        />
      )}
    </div>
  );
}
