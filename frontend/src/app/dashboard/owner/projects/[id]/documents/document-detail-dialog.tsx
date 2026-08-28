"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CATEGORY_LABELS,
  CATEGORY_COLORS,
  STATUS_LABELS,
  STATUS_COLORS,
  formatDate,
  formatDateTime,
  getFileExtension,
} from "./constants";
import type { DocumentItem } from "./document-list";

interface DocumentDetailDialogProps {
  document: DocumentItem;
  projectId: string;
  onClose: () => void;
  onDeleteRequest: () => void;
  onPublishRequest: () => void;
}

export function DocumentDetailDialog({
  document,
  projectId,
  onClose,
  onDeleteRequest,
  onPublishRequest,
}: DocumentDetailDialogProps) {
  const isDraft = document.status === "draft";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      <div className="relative z-50 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border bg-background p-6 shadow-lg mx-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold truncate">
                {document.file_name}
              </h2>
              <span className="shrink-0 text-xs font-mono text-muted-foreground">
                .{getFileExtension(document.file_name)}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Badge
                variant="secondary"
                className={`text-xs ${CATEGORY_COLORS[document.category as keyof typeof CATEGORY_COLORS] ?? ""}`}
              >
                {CATEGORY_LABELS[document.category as keyof typeof CATEGORY_LABELS] ?? document.category}
              </Badge>
              <Badge
                variant="secondary"
                className={`text-xs ${STATUS_COLORS[document.status as keyof typeof STATUS_COLORS] ?? ""}`}
              >
                {STATUS_LABELS[document.status as keyof typeof STATUS_LABELS] ?? document.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Version {document.version}
              </span>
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

        {/* Details */}
        <div className="space-y-3">
          {!document.signed_url && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/30 dark:bg-amber-950/20">
              <p className="text-sm text-amber-700 dark:text-amber-400">
                The file for this document could not be loaded. It may have
                been removed from storage.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Category
              </div>
              <div>
                {CATEGORY_LABELS[document.category as keyof typeof CATEGORY_LABELS] ?? document.category}
              </div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Status
              </div>
              <div>
                {STATUS_LABELS[document.status as keyof typeof STATUS_LABELS] ?? document.status}
              </div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Version
              </div>
              <div>{document.version}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Uploaded by
              </div>
              <div>{document.uploader_name ?? "Unknown"}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Upload date
              </div>
              <div>{formatDateTime(document.created_at)}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Published by
              </div>
              <div>{document.publisher_name ?? "—"}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="font-medium text-muted-foreground mb-1">
                Published date
              </div>
              <div>
                {document.published_at ? formatDate(document.published_at) : "—"}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-4 border-t mt-5 flex-wrap">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            size="sm"
            disabled={!document.signed_url}
            onClick={() => {
              if (document.signed_url) window.open(document.signed_url, "_blank");
            }}
          >
            Open / Download
          </Button>
          <Button variant="destructive" size="sm" onClick={onDeleteRequest}>
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}
