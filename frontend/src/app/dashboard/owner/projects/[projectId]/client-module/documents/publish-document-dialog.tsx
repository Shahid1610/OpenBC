"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/error-banner";
import { publishDocument } from "./actions";
import type { DocumentItem } from "./document-list";

interface PublishDocumentDialogProps {
  document: DocumentItem;
  projectId: string;
  onCancel: () => void;
  onPublished: (updated: Partial<DocumentItem> & { id: string }) => void;
}

export function PublishDocumentDialog({
  document,
  projectId,
  onCancel,
  onPublished,
}: PublishDocumentDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePublish() {
    setLoading(true);
    setError(null);

    const result = await publishDocument(document.id, projectId);

    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to publish document");
      return;
    }

    onPublished({
      id: document.id,
      status: "published",
      published_at: new Date().toISOString(),
    });
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onCancel} />

      <div className="relative z-[60] w-full max-w-md rounded-lg border bg-background p-6 shadow-lg mx-4">
        <h2 className="text-lg font-semibold">Publish document?</h2>

        <p className="mt-2 text-sm text-muted-foreground">
          Publishing{" "}
          <span className="font-medium text-foreground">
            {document.file_name}
          </span>{" "}
          will make it eligible to appear to the client whenever the
          project&apos;s Documents visibility is enabled.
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
            size="sm"
            onClick={handlePublish}
            disabled={loading}
          >
            {loading ? "Publishing..." : "Publish"}
          </Button>
        </div>
      </div>
    </div>
  );
}
