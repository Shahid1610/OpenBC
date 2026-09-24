"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/error-banner";
import { deleteDocument } from "./actions";
import type { DocumentItem } from "./document-list";

interface DeleteDocumentDialogProps {
  document: DocumentItem;
  projectId: string;
  onCancel: () => void;
  onDeleted: () => void;
}

export function DeleteDocumentDialog({
  document,
  projectId,
  onCancel,
  onDeleted,
}: DeleteDocumentDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setLoading(true);
    setError(null);

    const result = await deleteDocument(document.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to delete document");
      return;
    }

    onDeleted();
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onCancel} />

      <div className="relative z-[60] w-full max-w-md rounded-lg border bg-background p-6 shadow-lg mx-4">
        <h2 className="text-lg font-semibold">Delete document?</h2>

        <p className="mt-2 text-sm text-muted-foreground">
          This will permanently delete{" "}
          <span className="font-medium text-foreground">
            {document.file_name}
          </span>{" "}
          and remove it from storage. This action cannot be undone.
        </p>

        {error && <ErrorBanner>{error}</ErrorBanner>}

        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDelete}
            disabled={loading}
          >
            {loading ? "Deleting..." : "Delete"}
          </Button>
        </div>
      </div>
    </div>
  );
}
