"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_STATUSES,
  CATEGORY_LABELS,
  CATEGORY_COLORS,
  STATUS_LABELS,
  STATUS_COLORS,
  formatDate,
  getFileExtension,
} from "./constants";
import { DocumentDetailDialog } from "./document-detail-dialog";
import { DeleteDocumentDialog } from "./delete-document-dialog";
import { PublishDocumentDialog } from "./publish-document-dialog";
import { DocumentUploadDialog } from "./document-upload-dialog";

export interface DocumentItem {
  id: string;
  project_id: string;
  category: string;
  created_at: string;
  file_name: string;
  published_at: string | null;
  published_by: string | null;
  status: string;
  storage_path: string;
  updated_at: string;
  uploaded_by: string | null;
  version: number;
  uploader_name: string | null;
  publisher_name: string | null;
  signed_url: string | null;
}

interface DocumentListProps {
  projectId: string;
  initialDocuments: DocumentItem[];
}

export function DocumentList({
  projectId,
  initialDocuments,
}: DocumentListProps) {
  const [documents, setDocuments] = useState<DocumentItem[]>(
    initialDocuments
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [detail, setDetail] = useState<DocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [publishTarget, setPublishTarget] = useState<DocumentItem | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const filtered = documents.filter(
    (d) =>
      (categoryFilter === "all" || d.category === categoryFilter) &&
      (statusFilter === "all" || d.status === statusFilter)
  );

  const categoryCounts = DOCUMENT_CATEGORIES.reduce(
    (acc, c) => {
      acc[c] = documents.filter((d) => d.category === c).length;
      return acc;
    },
    {} as Record<string, number>
  );

  const statusCounts = DOCUMENT_STATUSES.reduce(
    (acc, s) => {
      acc[s] = documents.filter((d) => d.status === s).length;
      return acc;
    },
    {} as Record<string, number>
  );

  function handleDeleted(id: string) {
    setDocuments((list) => list.filter((d) => d.id !== id));
    setDetail(null);
    setDeleteTarget(null);
  }

  function handlePublished(updated: Partial<DocumentItem> & { id: string }) {
    setDocuments((list) =>
      list.map((d) => (d.id === updated.id ? { ...d, ...updated } : d))
    );
    setDetail((d) => (d && d.id === updated.id ? { ...d, ...updated } : d));
    setPublishTarget(null);
  }

  function handleUploaded(document: DocumentItem) {
    setDocuments((list) => [document, ...list]);
    setDetail(null);
  }

  const categoryFilterLabel =
    categoryFilter === "all"
      ? "documents"
      : (CATEGORY_LABELS[categoryFilter as keyof typeof CATEGORY_LABELS] ?? categoryFilter).toLowerCase();

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Documents</h2>
        <Button onClick={() => setShowUpload(true)}>
          <svg
            className="h-4 w-4 mr-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            />
          </svg>
          Upload Document
        </Button>
      </div>

      {/* Category filter */}
      <div className="flex items-center gap-2 overflow-x-auto">
        <button
          onClick={() => setCategoryFilter("all")}
          className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            categoryFilter === "all"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground hover:bg-accent"
          }`}
        >
          All ({documents.length})
        </button>
        {DOCUMENT_CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategoryFilter(c)}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              categoryFilter === c
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
          >
            {CATEGORY_LABELS[c]} ({categoryCounts[c] ?? 0})
          </button>
        ))}
      </div>

      {/* Status filter */}
      <div className="flex items-center gap-2 overflow-x-auto border-b pb-px">
        <button
          onClick={() => setStatusFilter("all")}
          className={`whitespace-nowrap px-3 py-1.5 text-sm font-medium transition-colors rounded-t-md ${
            statusFilter === "all"
              ? "text-foreground border-b-2 border-foreground"
              : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
          }`}
        >
          All
        </button>
        {DOCUMENT_STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`whitespace-nowrap px-3 py-1.5 text-sm font-medium transition-colors rounded-t-md ${
              statusFilter === s
                ? "text-foreground border-b-2 border-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
            }`}
          >
            {STATUS_LABELS[s]} ({statusCounts[s] ?? 0})
          </button>
        ))}
      </div>

      {/* Document list */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">
            {categoryFilter === "all" && statusFilter === "all"
              ? "No documents uploaded to this project yet."
              : `No ${categoryFilterLabel} documents${statusFilter !== "all" ? ` in ${STATUS_LABELS[statusFilter as keyof typeof STATUS_LABELS]?.toLowerCase()}` : ""}.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-accent/30"
            >
              {/* File icon */}
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                <svg className="h-5 w-5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>

              {/* Main content */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">
                    {doc.file_name}
                  </span>
                  <span className="shrink-0 text-xs font-mono text-muted-foreground">
                    .{getFileExtension(doc.file_name)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground/70">
                  <Badge
                    variant="secondary"
                    className={`text-xs shrink-0 ${CATEGORY_COLORS[doc.category as keyof typeof CATEGORY_COLORS] ?? ""}`}
                  >
                    {CATEGORY_LABELS[doc.category as keyof typeof CATEGORY_LABELS] ?? doc.category}
                  </Badge>
                  <Badge
                    variant="secondary"
                    className={`text-xs shrink-0 ${STATUS_COLORS[doc.status as keyof typeof STATUS_COLORS] ?? ""}`}
                  >
                    {STATUS_LABELS[doc.status as keyof typeof STATUS_LABELS] ?? doc.status}
                  </Badge>
                  <span className="hidden sm:inline">Version {doc.version}</span>
                  <span className="hidden md:inline">
                    {doc.uploader_name
                      ? `by ${doc.uploader_name}`
                      : "Unknown uploader"}
                  </span>
                  <span className="hidden lg:inline">
                    {formatDate(doc.created_at)}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs shrink-0"
                onClick={() => setDetail(doc)}
              >
                Details
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 text-xs shrink-0"
                disabled={!doc.signed_url}
                onClick={() => {
                  if (doc.signed_url) window.open(doc.signed_url, "_blank");
                }}
              >
                Open
              </Button>
              {doc.status === "draft" && (
                <Button
                  size="sm"
                  className="h-7 px-2 text-xs shrink-0"
                  onClick={() => setPublishTarget(doc)}
                >
                  Publish
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-xs"
                className="shrink-0 text-destructive"
                onClick={() => setDeleteTarget(doc)}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Detail dialog */}
      {detail && (
        <DocumentDetailDialog
          document={detail}
          projectId={projectId}
          onClose={() => setDetail(null)}
          onDeleteRequest={() => setDeleteTarget(detail)}
          onPublishRequest={() => setPublishTarget(detail)}
        />
      )}

      {/* Delete dialog */}
      {deleteTarget && (
        <DeleteDocumentDialog
          document={deleteTarget}
          projectId={projectId}
          onCancel={() => setDeleteTarget(null)}
          onDeleted={() => handleDeleted(deleteTarget.id)}
        />
      )}

      {/* Publish dialog */}
      {publishTarget && (
        <PublishDocumentDialog
          document={publishTarget}
          projectId={projectId}
          onCancel={() => setPublishTarget(null)}
          onPublished={handlePublished}
        />
      )}

      {/* Upload dialog */}
      {showUpload && (
        <DocumentUploadDialog
          projectId={projectId}
          onUploaded={handleUploaded}
          onClose={() => setShowUpload(false)}
        />
      )}
    </div>
  );
}
