"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  VISIBILITY_COLORS,
  formatDate,
  formatDateTime,
  formatCoordinates,
} from "./constants";
import { toggleMediaVisibility } from "./actions";
import type { MediaItem } from "./media-gallery";

interface MediaDetailDialogProps {
  media: MediaItem;
  projectId: string;
  onClose: () => void;
  onVisibilityUpdated: (updated: Partial<MediaItem> & { id: string }) => void;
  onDeleteRequest: () => void;
}

export function MediaDetailDialog({
  media,
  projectId,
  onClose,
  onVisibilityUpdated,
  onDeleteRequest,
}: MediaDetailDialogProps) {
  const [state, setState] = useState(media);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const coords = formatCoordinates(state.latitude, state.longitude);
  const isVisible = state.visibility === "client_visible";

  async function handleToggleVisibility() {
    setLoading(true);
    setError(null);

    const newValue: "internal" | "client_visible" = isVisible
      ? "internal"
      : "client_visible";

    const result = await toggleMediaVisibility(
      state.id,
      projectId,
      newValue
    );

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to update visibility");
      return;
    }

    const next = { ...state, visibility: newValue };
    setState(next);
    onVisibilityUpdated({ id: state.id, visibility: newValue });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      <div className="relative z-50 w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg border bg-background p-6 shadow-lg mx-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold truncate">
                {state.caption || state.file_name}
              </h2>
              <Badge
                variant="secondary"
                className={`text-xs shrink-0 ${VISIBILITY_COLORS[state.visibility] ?? ""}`}
              >
                {isVisible ? "Visible to client" : "Internal only"}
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

        {/* Image */}
        <div className="overflow-hidden rounded-lg border bg-muted">
          {state.signed_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={state.signed_url}
              alt={state.caption ?? state.file_name}
              className="max-h-[55vh] w-full object-contain"
            />
          ) : (
            <div className="flex h-64 items-center justify-center text-muted-foreground">
              <p className="text-sm">Unable to load image</p>
            </div>
          )}
        </div>

        {/* Details */}
        <div className="mt-5 space-y-3">
          {state.caption && (
            <p className="text-sm text-foreground">{state.caption}</p>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                File name
              </div>
              <div className="break-all">{state.file_name}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Uploaded by
              </div>
              <div>{state.uploader_name ?? "Unknown"}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Upload date
              </div>
              <div>{formatDateTime(state.created_at)}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Captured date
              </div>
              <div>{state.captured_at ? formatDateTime(state.captured_at) : "—"}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Location
              </div>
              <div className="font-mono">{coords ?? "—"}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Media type
              </div>
              <div>{state.mime_type || "—"}</div>
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t mt-5 flex-wrap">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleToggleVisibility}
            disabled={loading}
          >
            {isVisible ? "Make Internal" : "Make Visible to Client"}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={onDeleteRequest}
            disabled={loading}
          >
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}
