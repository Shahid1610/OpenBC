"use client";

import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorBanner } from "@/components/ui/error-banner";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  IconLoader2,
  IconPhoto,
  IconFolder,
  IconFolders,
  IconUpload,
  IconTrash,
  IconEdit,
  IconX,
  IconFile,
  IconDatabase,
} from "@tabler/icons-react";
import { compressImage, formatFileSize, type CompressionResult } from "@/lib/utils/image-compression";
import { compressDocument, describeDocumentCompression, type DocumentCompressionResult } from "@/lib/utils/document-compression";
import { useEscapeKey } from "@/lib/hooks/use-escape-key";
import { useFocusTrap } from "@/lib/hooks/use-focus-trap";
import {
  DOCUMENT_EXTENSIONS,
  IMAGE_EXTENSIONS,
  type MediaData,
  type MediaDocumentItem,
  type MediaFolderItem,
  type MediaPhotoItem,
  type MediaStorageInfo,
  type PhotoUploadMeta,
} from "./types";
import {
  createMediaFolder,
  deleteMedia,
  deleteMediaDocument,
  deleteMediaFolder,
  deleteMediaPhoto,
  getMediaData,
  renameMediaFolder,
  uploadMediaDocument,
  uploadMediaPhoto,
} from "./actions";

const MAX_PHOTO_SIZE_BYTES = 20 * 1024 * 1024;
const MAX_DOC_SIZE_BYTES = 50 * 1024 * 1024;
const UNCATEGORIZED = "__uncategorized__";
const ALL = "__all__";
const PHOTOS_PER_PAGE = 24;
const DOCS_PER_PAGE = 15;

const IMAGE_ACCEPT = [...IMAGE_EXTENSIONS].map((e) => `.${e}`).join(",");
const DOCUMENT_ACCEPT = [...DOCUMENT_EXTENSIONS].map((e) => `.${e}`).join(",");

function extensionOf(file: File): string {
  return (file.name.split(".").pop() ?? "").toLowerCase();
}

function photoFileError(file: File): string | null {
  const ext = extensionOf(file);
  if (!IMAGE_EXTENSIONS.has(ext)) {
    return `Unsupported image type "${ext}". Allowed: jpg, jpeg, png, webp, gif, bmp, heic, heif.`;
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return "Photo is too large (max 20 MB).";
  }
  return null;
}

function documentFileError(file: File): string | null {
  const ext = extensionOf(file);
  if (!DOCUMENT_EXTENSIONS.has(ext)) {
    return `Unsupported document type "${ext}". Allowed: pdf, doc, docx, xls, xlsx, ppt, pptx, csv, txt, and images.`;
  }
  if (file.size > MAX_DOC_SIZE_BYTES) {
    return "Document is too large (max 50 MB).";
  }
  return null;
}

const PHOTO_COMPRESSION_OPTIONS = {
  maxWidth: 2560,
  maxHeight: 2560,
  quality: 0.85,
  outputFormat: "webp" as const,
};

function documentIsImage(d: MediaDocumentItem): boolean {
  const ext = (d.storage_path.split(".").pop() ?? "").toLowerCase();
  return IMAGE_EXTENSIONS.has(ext);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatSavedPercent(p: MediaPhotoItem): string {
  if (!p.original_size || !p.compressed_size || p.original_size <= 0) return "";
  const saved = Math.round((1 - p.compressed_size / p.original_size) * 100);
  if (saved <= 0) return "";
  return `-${saved}% size`;
}

interface MediaDashboardProps {
  projectId: string;
  projectName: string;
  initialData: MediaData | null;
  initialError: string | null;
}

export function MediaDashboard({
  projectId,
  projectName,
  initialData,
  initialError,
}: MediaDashboardProps) {
  const [tab, setTab] = useState<"images" | "documents">("images");
  const [data, setData] = useState<MediaData | null>(initialData);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(!initialData);

  const [folderScope, setFolderScope] = useState<string>(ALL);

  // Bulk selection state
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(new Set());
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const [focusedPhotoIndex, setFocusedPhotoIndex] = useState(-1);
  const [photoPage, setPhotoPage] = useState(1);
  const [docPage, setDocPage] = useState(1);

  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<MediaFolderItem | null>(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<MediaFolderItem | null>(null);

  const [photoUploadOpen, setPhotoUploadOpen] = useState(false);
  const [viewerPhoto, setViewerPhoto] = useState<MediaPhotoItem | null>(null);
  const [deletePhotoTarget, setDeletePhotoTarget] = useState<MediaPhotoItem | null>(null);

  const [docUploadOpen, setDocUploadOpen] = useState(false);
  const [deleteDocTarget, setDeleteDocTarget] = useState<MediaDocumentItem | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  const storageFull =
    !!data?.storage && data.storage.usedBytes >= data.storage.limitBytes;

  const [filterDateFrom, setFilterDateFrom] = useState<string>("");
  const [filterDateTo, setFilterDateTo] = useState<string>("");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name" | "size">("newest");
  const [filterUploadedBy, setFilterUploadedBy] = useState<string>("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setActionError(null);
    const result = await getMediaData(projectId, {
      folderId: folderScope === ALL ? undefined : folderScope,
      uploadedBy: filterUploadedBy || undefined,
      dateFrom: filterDateFrom || undefined,
      dateTo: filterDateTo || undefined,
      sortBy: sortBy,
    });
    if (result.success && result.data) {
      setData(result.data);
      setLoadError(null);
    } else {
      setLoadError(result.error ?? "Failed to load media data");
    }
    setLoading(false);
  }, [projectId, folderScope, filterUploadedBy, filterDateFrom, filterDateTo, sortBy]);

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set(ALL, data?.photos.length ?? 0);
    for (const photo of data?.photos ?? []) {
      const key = photo.folder_id ?? UNCATEGORIZED;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [data]);

  const visiblePhotos = useMemo(() => {
    const photos = data?.photos ?? [];
    if (folderScope === ALL) return photos;
    if (folderScope === UNCATEGORIZED) return photos.filter((p) => !p.folder_id);
    return photos.filter((p) => p.folder_id === folderScope);
  }, [data, folderScope]);

  const scopeLabel = useMemo(() => {
    if (folderScope === ALL) return "All Photos";
    if (folderScope === UNCATEGORIZED) return "Uncategorized";
    return data?.folders.find((f) => f.id === folderScope)?.name ?? "Photos";
  }, [folderScope, data]);

  const photoTotalPages = Math.max(1, Math.ceil(visiblePhotos.length / PHOTOS_PER_PAGE));
  const safePhotoPage = Math.min(photoPage, photoTotalPages);
  const visiblePhotosOnPage = useMemo(
    () =>
      visiblePhotos.slice(
        (safePhotoPage - 1) * PHOTOS_PER_PAGE,
        safePhotoPage * PHOTOS_PER_PAGE
      ),
    [visiblePhotos, safePhotoPage]
  );

  const documents = useMemo(() => data?.documents ?? [], [data]);
  const docTotalPages = Math.max(1, Math.ceil(documents.length / DOCS_PER_PAGE));
  const safeDocPage = Math.min(docPage, docTotalPages);
  const documentsOnPage = useMemo(
    () => documents.slice((safeDocPage - 1) * DOCS_PER_PAGE, safeDocPage * DOCS_PER_PAGE),
    [documents, safeDocPage]
  );

  async function handleCreateFolder(name: string) {
    setActionError(null);
    const result = await createMediaFolder(projectId, name);
    if (!result.success) setActionError(result.error ?? "Failed to create folder");
    else {
      setData((prev) =>
        prev
          ? { ...prev, folders: result.folder ? [...prev.folders, result.folder] : prev.folders }
          : prev
      );
      return true;
    }
    return false;
  }

  async function handleRenameFolder(folderId: string, name: string) {
    setActionError(null);
    const result = await renameMediaFolder(folderId, projectId, name);
    if (!result.success) setActionError(result.error ?? "Failed to rename folder");
    else {
      setData((prev) =>
        prev
          ? {
              ...prev,
              folders: prev.folders.map((f) => (f.id === folderId ? { ...f, name } : f)),
            }
          : prev
      );
      return true;
    }
    return false;
  }

  async function handleDeleteFolder(folderId: string) {
    setActionError(null);
    const result = await deleteMediaFolder(folderId, projectId);
    if (!result.success) {
      setActionError(result.error ?? "Failed to delete folder");
      return false;
    }
    setData((prev) =>
      prev
        ? { ...prev, folders: prev.folders.filter((f) => f.id !== folderId) }
        : prev
    );
    setFolderScope(ALL);
    return true;
  }

  async function handleUploadPhoto(
    file: File,
    folderId: string | null,
    caption: string,
    meta: PhotoUploadMeta
  ): Promise<boolean> {
    setActionError(null);
    const result = await uploadMediaPhoto(projectId, file, folderId, caption, meta);
    if (!result.success) {
      setActionError(result.error ?? "Failed to upload photo");
      return false;
    }
    if (result.photo) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              photos: [result.photo!, ...prev.photos],
              storage: {
                ...prev.storage,
                usedBytes: prev.storage.usedBytes + (result.photo!.compressed_size ?? 0),
              },
            }
          : prev
      );
    }
    return true;
  }

  async function handleDeletePhoto(photoId: string) {
    setActionError(null);
    const removedBytes =
      data?.photos.find((p) => p.id === photoId)?.compressed_size ?? 0;
    const result = await deleteMediaPhoto(photoId, projectId);
    if (!result.success) {
      setActionError(result.error ?? "Failed to delete photo");
      return false;
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            photos: prev.photos.filter((p) => p.id !== photoId),
            storage: {
              ...prev.storage,
              usedBytes: Math.max(0, prev.storage.usedBytes - removedBytes),
            },
          }
        : prev
    );
    return true;
  }

  async function handleUploadDocument(file: File, name: string): Promise<boolean> {
    setActionError(null);
    const result = await uploadMediaDocument(projectId, file, name);
    if (!result.success) {
      setActionError(result.error ?? "Failed to upload document");
      return false;
    }
    if (result.document) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              documents: [result.document!, ...prev.documents],
              storage: {
                ...prev.storage,
                usedBytes: prev.storage.usedBytes + (result.document!.file_size ?? 0),
              },
            }
          : prev
      );
    }
    return true;
  }

  async function handleDeleteDocument(documentId: string) {
    setActionError(null);
    const removedBytes =
      data?.documents.find((d) => d.id === documentId)?.file_size ?? 0;
    const result = await deleteMediaDocument(documentId, projectId);
    if (!result.success) {
      setActionError(result.error ?? "Failed to delete document");
      return false;
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            documents: prev.documents.filter((d) => d.id !== documentId),
            storage: {
              ...prev.storage,
              usedBytes: Math.max(0, prev.storage.usedBytes - removedBytes),
            },
          }
        : prev
    );
    return true;
  }

  // Bulk selection handlers
  const toggleSelectAll = useCallback(() => {
    const allPhotoIds = visiblePhotosOnPage.map((p) => p.id);
    const allDocIds = documentsOnPage.map((d) => d.id);
    if (
      selectedPhotoIds.size === allPhotoIds.length &&
      selectedDocIds.size === allDocIds.length
    ) {
      // Deselect all
      setSelectedPhotoIds(new Set());
      setSelectedDocIds(new Set());
    } else {
      // Select all
      setSelectedPhotoIds(new Set(allPhotoIds));
      setSelectedDocIds(new Set(allDocIds));
    }
  }, [visiblePhotosOnPage, documentsOnPage, selectedPhotoIds, selectedDocIds]);

  const handleDeleteSelected = useCallback(async () => {
    setActionError(null);
    const itemIds = [...selectedPhotoIds, ...selectedDocIds];
    if (itemIds.length === 0) return;

    const result = await deleteMedia(projectId, itemIds, "both");
    if (!result.success) {
      setActionError(result.error ?? "Failed to delete selected items");
      return;
    }
    // Remove deleted items from data
    setData((prev) => {
      if (!prev) return prev;
      const newPhotos = prev.photos.filter((p) => !selectedPhotoIds.has(p.id));
      const newDocs = prev.documents.filter((d) => !selectedDocIds.has(d.id));
      return {
        ...prev,
        photos: newPhotos,
        documents: newDocs,
        storage: {
          ...prev.storage,
          usedBytes:
            prev.storage.usedBytes -
            (selectedPhotoIds.size > 0
              ? prev.photos.reduce(
                  (sum, p) => sum + (p.compressed_size ?? 0),
                  0
                )
              : 0) -
            (selectedDocIds.size > 0
              ? prev.documents.reduce(
                  (sum, d) => sum + (d.file_size ?? 0),
                  0
                )
              : 0),
        },
      };
    });
    // Reset selection
    setSelectedPhotoIds(new Set());
    setSelectedDocIds(new Set());
  }, [selectedPhotoIds, selectedDocIds, projectId]);

  // Keyboard navigation handler for photo grid
  const handleKeyDown = useCallback(
    async (e: React.KeyboardEvent) => {
      const visibleCount = visiblePhotosOnPage.length;
      if (visibleCount === 0) return;

      switch (e.key) {
        case "ArrowDown":
        case "ArrowRight":
          setFocusedPhotoIndex((prev) => {
            const next = prev + 1;
            return next >= visibleCount ? 0 : next;
          });
          e.preventDefault();
          break;
        case "ArrowUp":
        case "ArrowLeft":
          setFocusedPhotoIndex((prev) => {
            const prevIdx = prev - 1;
            return prevIdx < 0 ? visibleCount - 1 : prevIdx;
          });
          e.preventDefault();
          break;
        case "Enter":
          if (focusedPhotoIndex >= 0 && focusedPhotoIndex < visibleCount) {
            setViewerPhoto(visiblePhotosOnPage[focusedPhotoIndex]);
          }
          e.preventDefault();
          break;
        case "Delete":
          if (focusedPhotoIndex >= 0 && focusedPhotoIndex < visibleCount) {
            const photoId = visiblePhotosOnPage[focusedPhotoIndex].id;
            setActionError(null);
            const result = await deleteMediaPhoto(photoId, projectId);
            if (result.success) {
              setData((prev) =>
                prev
                  ? {
                      ...prev,
                      photos: prev.photos.filter((p) => p.id !== photoId),
                      storage: {
                        ...prev.storage,
                        usedBytes: Math.max(
                          0,
                          prev.storage.usedBytes - (prev.photos.find((p) => p.id === photoId)?.compressed_size ?? 0),
                        ),
                      },
                    }
                  : prev
              );
              // Keep focus on the same index (which may now point to next item or wrap)
              setFocusedPhotoIndex(
                focusedPhotoIndex >= visiblePhotosOnPage.length ? visibleCount - 1 : focusedPhotoIndex
              );
            } else {
              setActionError(result.error ?? "Failed to delete photo");
            }
          }
          e.preventDefault();
          break;
        default:
          break;
      }
    },
    [visiblePhotosOnPage, focusedPhotoIndex, projectId, setViewerPhoto, setActionError]
  );

  if (loading && !data && !loadError) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-muted-foreground">
        <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading media…
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Media</h1>
          <p className="text-xs text-muted-foreground">
            {projectName} — site photos &amp; documents. Files are compressed before upload.
          </p>
        </div>
      </div>

      {data?.storage && <StorageUsage storage={data.storage} />}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
          <p>{loadError}</p>
          <Button variant="outline" size="sm" className="h-7 shrink-0 text-xs" onClick={loadData}>
            Retry
          </Button>
        </div>
      )}

      {actionError && (
        <ErrorBanner>{actionError}</ErrorBanner>
      )}

      {/* BULK ACTIONS BAR */}
      {(selectedPhotoIds.size > 0 || selectedDocIds.size > 0) && (
        <div className="flex items-center gap-2 rounded-md border border-border bg-popover px-3 py-1.5 text-xs font-medium shadow-sm">
          <span className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={selectedPhotoIds.size > 0 && selectedDocIds.size > 0}
              onChange={toggleSelectAll}
              className="h-3 w-3 rounded border accent-blue-600 cursor-pointer"
            />
            Select all
          </span>
          <span className="flex-1 truncate">
            {selectedPhotoIds.size} photo{selectedPhotoIds.size !== 1 ? "s" : ""} ·{" "}
            {selectedDocIds.size} document{selectedDocIds.size !== 1 ? "s" : ""} selected
          </span>
          <Button
            variant="destructive"
            size="default"
            className="h-6 py-0.5 text-xs"
            onClick={handleDeleteSelected}
            disabled={storageFull}
            title={storageFull ? "Storage is full — delete some files to free up space." : undefined}
          >
            Delete selected
          </Button>
        </div>
      )}

      {/* FILTER TOOLBAR */}
      <div className="flex flex-col sm:flex-row gap-2 mb-3">
        <select
          value={filterUploadedBy}
          onChange={(e) => setFilterUploadedBy(e.target.value)}
          className="h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800 w-40"
        >
          <option value="">All Uploaders</option>
          {(data?.photos ?? []).length > 0 &&
            [...new Set((data?.photos ?? []).map((p) => p.uploader_name ?? "Unknown"))].map(
              (name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              )
            )}
        </select>

        <label className="flex items-center gap-1.5 h-8 text-xs text-muted-foreground">
          <span className="whitespace-nowrap">From</span>
          <Input
            value={filterDateFrom}
            onChange={(e) => setFilterDateFrom(e.target.value)}
            className="h-8 text-xs sm:h-10 w-40"
            type="date"
          />
        </label>
        <label className="flex items-center gap-1.5 h-8 text-xs text-muted-foreground">
          <span className="whitespace-nowrap">To</span>
          <Input
            value={filterDateTo}
            onChange={(e) => setFilterDateTo(e.target.value)}
            className="h-8 text-xs sm:h-10 w-40"
            type="date"
          />
        </label>
      </div>

      {/* SORT CONTROLS */}
      <div className="flex items-center gap-2 mb-3">
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "newest" | "oldest" | "name" | "size")}
          className="h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800 w-40"
        >
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="name">Name</option>
          <option value="size">Size</option>
        </select>
      </div>

      {/* TABS */}
      <div className="flex items-center gap-1 border-b dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setTab("images")}
          className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium ${
            tab === "images"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconPhoto className="h-4 w-4" />
          Images
          <span className="text-[10px] text-muted-foreground">
            {data?.photos.length ?? 0}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab("documents")}
          className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium ${
            tab === "documents"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <IconFile className="h-4 w-4" />
          Documents
          <span className="text-[10px] text-muted-foreground">
            {data?.documents.length ?? 0}
          </span>
        </button>
      </div>

      {tab === "images" ? (
        <div className="grid gap-4 lg:grid-cols-[230px_1fr]">
          {/* FOLDER RAIL */}
          <Card className="h-fit border dark:border-zinc-800">
            <CardHeader className="flex-row items-center justify-between border-b pb-2 dark:border-zinc-800">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Folders
              </CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={() => setCreateFolderOpen(true)}
                title="New Folder"
              >
                <IconFolder className="h-4 w-4" />
                <span className="sr-only">New Folder</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-0.5 pt-2 text-xs">
              <RailRow
                label="All Photos"
                count={folderCounts.get(ALL) ?? 0}
                active={folderScope === ALL}
                icon={<IconPhoto className="h-4 w-4" />}
                onClick={() => setFolderScope(ALL)}
              />
              {data?.folders.map((folder) => (
                <RailRow
                  key={folder.id}
                  label={folder.name}
                  count={folderCounts.get(folder.id) ?? 0}
                  active={folderScope === folder.id}
                  icon={<IconFolder className="h-4 w-4" />}
                  onClick={() => setFolderScope(folder.id)}
                  onRename={() => setRenameTarget(folder)}
                  onDelete={() => setDeleteFolderTarget(folder)}
                />
              ))}
              <RailRow
                label="Uncategorized"
                count={folderCounts.get(UNCATEGORIZED) ?? 0}
                active={folderScope === UNCATEGORIZED}
                icon={<IconFolders className="h-4 w-4" />}
                onClick={() => setFolderScope(UNCATEGORIZED)}
              />
            </CardContent>
          </Card>

          {/* PHOTO GRID */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">{scopeLabel}</h2>
              <Button
                type="button"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => setPhotoUploadOpen(true)}
                disabled={storageFull}
                title={storageFull ? "Storage is full — delete some files to upload more." : undefined}
              >
                <IconUpload className="h-4 w-4" />
                Upload Photo
              </Button>
              <div className="mt-2 drag-drop-zone" onClick={() => setPhotoUploadOpen(true)} title="Click or drag to upload photos">
                <p className="text-xs text-muted-foreground">or drag and drop</p>
                <p className="text-xs font-medium text-blue-600 cursor-pointer">
                  Photos
                </p>
                <div
                  className="border-2 border-dashed rounded-md p-8 cursor-default"
                  style={{ transition: "border-color 0.2s" }}
                  onDragOver={(e) => e.preventDefault()}
                  onDragLeave={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.currentTarget.style.borderColor = "";
                    const files = e.dataTransfer?.files;
                    if (files && files.length > 0) {
                      setPhotoUploadOpen(true);
                    }
                  }}
                >
                  <p className="text-xs text-muted-foreground small">Drop files here</p>
                </div>
              </div>
            </div>

            {visiblePhotos.length === 0 ? (
              <div className="rounded-md border border-dashed p-10 text-center text-xs text-muted-foreground dark:border-zinc-800">
                No photos in this folder yet. Upload the first site photo.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" onKeyDown={handleKeyDown} tabIndex={0}>
                {visiblePhotosOnPage.map((photo) => (
                  <label
                    key={photo.id}
                    className="group relative aspect-square overflow-hidden rounded-lg border bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      value={photo.id}
                      checked={selectedPhotoIds.has(photo.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedPhotoIds((prev) => new Set([...prev, photo.id]));
                        } else {
                          setSelectedPhotoIds((prev) => {
                            const newSet = new Set(prev);
                            newSet.delete(photo.id);
                            return newSet;
                        });
                        }}}
                      className="absolute top-1 left-1 h-3 w-3 rounded border accent-blue-600 cursor-pointer z-10"
                      />
                    {photo.signed_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photo.signed_url}
                        alt={photo.caption || "Site photo"}
                        className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <IconPhoto className="h-8 w-8" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent p-1.5 text-[10px] text-white opacity-0 transition group-hover:opacity-100">
                      <span className="truncate">{photo.uploader_name ?? "Unknown"} · {formatDate(photo.created_at)}</span>
                    </div>
                  </label>
                ))}
              </div>
            )}
            <Pagination
              page={safePhotoPage}
              totalPages={photoTotalPages}
              onPageChange={setPhotoPage}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">All Documents</h2>
              <Button
                type="button"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => setDocUploadOpen(true)}
                disabled={storageFull}
                title={storageFull ? "Storage is full — delete some files to upload more." : undefined}
              >
                <IconUpload className="h-4 w-4" />
                Upload Document
              </Button>
          </div>

          {data?.documents.length === 0 ? (
            <div className="rounded-md border border-dashed p-10 text-center text-xs text-muted-foreground dark:border-zinc-800">
              No documents yet. Upload the first document.
            </div>
          ) : (
            <>
              <Card className="border dark:border-zinc-800">
                <CardContent className="divide-y p-0 text-xs dark:divide-zinc-800">
{documentsOnPage.map((doc) => (
                  <label
                    key={doc.id}
                    className="flex flex-wrap items-center gap-3 p-3 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      value={doc.id}
                      checked={selectedDocIds.has(doc.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedDocIds((prev) => new Set([...prev, doc.id]));
                        } else {
                          setSelectedDocIds((prev) => {
                            const newSet = new Set(prev);
                            newSet.delete(doc.id);
                            return newSet;
                          });
                        }}}
                      className="h-3 w-3 rounded border accent-blue-600 cursor-pointer flex-shrink-0 z-10"
                      />
                    <IconFile className="h-5 w-5 shrink-0 text-blue-600" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{doc.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {doc.mime_type || "file"} · {doc.file_size ? formatFileSize(doc.file_size) : "—"}
                      </p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="text-[10px] text-muted-foreground">
                        {doc.uploader_name ?? "Unknown"}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{formatDate(doc.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {doc.signed_url && (
                        <div className="relative">
                          {documentIsImage(doc) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={doc.signed_url}
                              alt={doc.name}
                              className="h-5 w-5 rounded object-cover"
                              style={{ width: "32px", height: "32px" }}
                            />
                          ) : (
                            <IconFile className="h-5 w-5 shrink-0 text-blue-600" />
                          )}
                          {documentIsImage(doc) && (
                            <a
                              href={doc.signed_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="absolute inset-0 rounded-md opacity-0 hover:opacity-100 transition"
                            >
                              View
                            </a>
                          )}
                        </div>
                      )}
                      {doc.signed_url && (
                        <a
                          href={doc.signed_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-transparent px-2 text-[10px] font-medium shadow-xs hover:bg-accent hover:text-accent-foreground"
                        >
                          {documentIsImage(doc) ? "View" : "Download"}
                        </a>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-destructive"
                        onClick={() => setDeleteDocTarget(doc)}
                      >
                        <IconX className="h-3 w-3" />
                      </Button>
                    </div>
                  </label>
                ))}
              </CardContent>
              </Card>
              <Pagination
                page={safeDocPage}
                totalPages={docTotalPages}
                onPageChange={setDocPage}
              />
            </>
          )}
        </div>
      )}

      {/* DIALOGS */}
      {createFolderOpen && (
        <FolderNameDialog
          title="New Folder"
          description="Categorize site photos, e.g. Foundation, Structure, MEP."
          submitLabel="Create Folder"
          loadingLabel="Creating…"
          onOpenChange={setCreateFolderOpen}
          onSubmit={handleCreateFolder}
        />
      )}

      {renameTarget && (
        <FolderNameDialog
          title="Rename Folder"
          description="Give this folder a clearer name."
          submitLabel="Rename"
          loadingLabel="Renaming…"
          initialValue={renameTarget.name}
          onOpenChange={(v) => !v && setRenameTarget(null)}
          onSubmit={(name) => handleRenameFolder(renameTarget.id, name)}
        />
      )}

      {deleteFolderTarget && (
        <ConfirmDialog
          title="Delete Folder?"
          description={`"${deleteFolderTarget.name}" will be removed. This only works if the folder is empty.`}
          confirmLabel="Delete Folder"
          destructive
          onOpenChange={(v) => !v && setDeleteFolderTarget(null)}
          onConfirm={() => handleDeleteFolder(deleteFolderTarget.id)}
        />
      )}

      {photoUploadOpen && (
        <PhotoUploadDialog
          folders={data?.folders ?? []}
          onOpenChange={setPhotoUploadOpen}
          onSubmit={handleUploadPhoto}
        />
      )}

      {viewerPhoto && (
        <PhotoViewerDialog
          photo={viewerPhoto}
          onOpenChange={(v) => !v && setViewerPhoto(null)}
          onDelete={() => {
            const target = viewerPhoto;
            setViewerPhoto(null);
            setDeletePhotoTarget(target);
          }}
        />
      )}

      {deletePhotoTarget && (
        <ConfirmDialog
          title="Delete Photo?"
          description="This permanently deletes the photo from storage. This cannot be undone."
          confirmLabel="Delete Photo"
          destructive
          onOpenChange={(v) => !v && setDeletePhotoTarget(null)}
          onConfirm={() => handleDeletePhoto(deletePhotoTarget.id)}
        />
      )}

      {docUploadOpen && (
        <DocumentUploadDialog
          onOpenChange={setDocUploadOpen}
          onSubmit={handleUploadDocument}
        />
      )}

      {deleteDocTarget && (
        <ConfirmDialog
          title="Delete Document?"
          description="This permanently deletes the document from storage. This cannot be undone."
          confirmLabel="Delete Document"
          destructive
          onOpenChange={(v) => !v && setDeleteDocTarget(null)}
          onConfirm={() => handleDeleteDocument(deleteDocTarget.id)}
        />
      )}
    </div>
  );
}

/* =============================================================
   STORAGE USAGE (company-wide, shared across all projects)
============================================================= */
function StorageUsage({ storage }: { storage: MediaStorageInfo }) {
  const { usedBytes, limitBytes } = storage;
  const pct = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;
  const remaining = Math.max(0, limitBytes - usedBytes);
  const full = usedBytes >= limitBytes;

  const barColor = full ? "bg-destructive" : pct >= 80 ? "bg-amber-500" : "bg-blue-600";
  const textColor = full
    ? "text-destructive"
    : pct >= 80
      ? "text-amber-600 dark:text-amber-400"
      : "text-muted-foreground";

  return (
    <Card className="border dark:border-zinc-800">
      <CardContent className="space-y-2 pt-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IconDatabase className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">Company storage</span>
            <span className="text-[10px] text-muted-foreground">all projects</span>
          </div>
          <span className={`text-[11px] font-medium ${textColor}`}>
            {formatFileSize(usedBytes)} of {formatFileSize(limitBytes)} used
            {full ? " — storage full" : ` · ${formatFileSize(remaining)} left`}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-[10px] text-muted-foreground">
          Don&apos;t worry about file size — photos and PDFs are compressed automatically before
          upload, so only the smaller compressed version counts toward your storage.
        </p>
      </CardContent>
    </Card>
  );
}

/* =============================================================
   FOLDER RAIL ROW
============================================================= */
function RailRow({
  label,
  count,
  active,
  icon,
  onClick,
  onRename,
  onDelete,
}: {
  label: string;
  count: number;
  active: boolean;
  icon: React.ReactNode;
  onClick: () => void;
  onRename?: () => void;
  onDelete?: () => void;
}) {
  return (
    <div
      className={`group flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 ${
        active
          ? "bg-blue-600 text-white"
          : "text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800"
      }`}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      role="button"
      tabIndex={0}
      aria-pressed={active}
    >
      <span className="flex min-w-0 items-center gap-2">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <span className="flex items-center gap-1">
        <span
          className={`text-[10px] ${active ? "text-blue-100" : "text-muted-foreground"}`}
        >
          {count}
        </span>
        {onRename && onDelete && (
          <span
            className="hidden items-center group-hover:flex"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="ghost"
              size="sm"
              className={`h-6 w-6 p-0 ${active ? "text-white hover:bg-blue-700" : ""}`}
              onClick={onRename}
            >
              <IconEdit className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={`h-6 w-6 p-0 ${active ? "text-white hover:bg-blue-700" : "text-destructive"}`}
              onClick={onDelete}
            >
              <IconTrash className="h-3 w-3" />
            </Button>
          </span>
        )}
      </span>
    </div>
  );
}

/* =============================================================
   FOLDER NAME DIALOG (create / rename)
============================================================= */
function FolderNameDialog({
  title,
  description,
  submitLabel,
  loadingLabel,
  initialValue = "",
  onOpenChange,
  onSubmit,
}: {
  title: string;
  description: string;
  submitLabel: string;
  loadingLabel: string;
  initialValue?: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string) => Promise<boolean>;
}) {
  const [name, setName] = useState(initialValue);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useFocusTrap<HTMLDivElement>(true);

  useEscapeKey(true, () => onOpenChange(false));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Folder name is required");
      return;
    }
    setLoading(true);
    setError(null);
    const ok = await onSubmit(name.trim());
    setLoading(false);
    if (ok) onOpenChange(false);
  }

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <Card className="w-full max-w-md border shadow-lg dark:border-zinc-800">
        <CardHeader className="flex-row items-start justify-between border-b pb-3 dark:border-zinc-800">
          <div>
            <CardTitle className="text-base font-semibold">{title}</CardTitle>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            <IconX className="h-4 w-4" />
          </Button>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && <ErrorBanner>{error}</ErrorBanner>}
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Folder Name <span className="text-destructive">*</span>
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Foundation"
                className="h-8 text-xs"
                disabled={loading}
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2 border-t pt-3 dark:border-zinc-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="h-8 gap-1.5 text-xs" disabled={loading}>
                {loading ? <IconLoader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {loading ? loadingLabel : submitLabel}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}

/* =============================================================
   CONFIRM DIALOG (delete)
============================================================= */
function ConfirmDialog({
  title,
  description,
  confirmLabel,
  destructive = false,
  onOpenChange,
  onConfirm,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<boolean>;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useFocusTrap<HTMLDivElement>(true);

  useEscapeKey(true, () => onOpenChange(false));

  async function handleConfirm() {
    setLoading(true);
    setError(null);
    const ok = await onConfirm();
    setLoading(false);
    if (ok) onOpenChange(false);
  }

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <Card className="w-full max-w-md border shadow-lg dark:border-zinc-800">
        <CardContent className="space-y-4 pt-4 text-xs">
          {error && <ErrorBanner>{error}</ErrorBanner>}
          <div>
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          </div>
          <div className="flex justify-end gap-2 border-t pt-3 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className={`h-8 text-xs ${destructive ? "bg-destructive text-white hover:bg-destructive/90" : ""}`}
              onClick={handleConfirm}
              disabled={loading}
            >
              {loading ? <IconLoader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              {loading ? "Working…" : confirmLabel}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* =============================================================
   PHOTO UPLOAD DIALOG
============================================================= */
function PhotoUploadDialog({
  folders,
  onOpenChange,
  onSubmit,
}: {
  folders: MediaFolderItem[];
  onOpenChange: (open: boolean) => void;
  onSubmit: (
    file: File,
    folderId: string | null,
    caption: string,
    meta: PhotoUploadMeta
  ) => Promise<boolean>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [folderId, setFolderId] = useState<string>("");
  const [caption, setCaption] = useState("");
  const [compress, setCompress] = useState<CompressionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useFocusTrap<HTMLDivElement>(true);

  useEscapeKey(true, () => onOpenChange(false));

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setCompress(null);
    const selected = e.target.files?.[0] ?? null;
    if (!selected) return;

    const fileError = photoFileError(selected);
    if (fileError) {
      setError(fileError);
      setFile(null);
      return;
    }

    setFile(selected);
    try {
      const result = await compressImage(selected, PHOTO_COMPRESSION_OPTIONS);
      setCompress(result);
    } catch {
      setCompress(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Choose a photo to upload");
      return;
    }
    const meta: PhotoUploadMeta = compress
      ? {
          width: compress.width,
          height: compress.height,
          originalSize: compress.originalSize,
          compressedSize: compress.compressedSize,
        }
      : {
          width: 0,
          height: 0,
          originalSize: file.size,
          compressedSize: file.size,
        };
    setLoading(true);
    setError(null);
    const ok = await onSubmit(compress?.file ?? file, folderId || null, caption, meta);
    setLoading(false);
    if (ok) onOpenChange(false);
  }

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <Card className="w-full max-w-lg border shadow-lg dark:border-zinc-800">
        <CardHeader className="flex-row items-start justify-between border-b pb-3 dark:border-zinc-800">
          <div>
            <CardTitle className="text-base font-semibold">Upload Photo</CardTitle>
            <p className="text-xs text-muted-foreground">
              Images are compressed to WebP (max 2560px) before saving. The original is not stored.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            <IconX className="h-4 w-4" />
          </Button>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && <ErrorBanner>{error}</ErrorBanner>}

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Photo</label>
              <Input
                type="file"
                accept={IMAGE_ACCEPT}
                onChange={handleFileChange}
                disabled={loading}
                className="h-8 text-xs"
              />
              {compress && (
                <div className="rounded-md bg-emerald-50 p-2.5 text-[10px] text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
                  Compressed: {formatFileSize(compress.originalSize)} →{" "}
                  {formatFileSize(compress.compressedSize)} (-{compress.compressionRatio}%) ·{" "}
                  {compress.width}×{compress.height}px
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Folder</label>
              <select
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                className="w-full h-8 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                disabled={loading}
              >
                <option value="">Uncategorized</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Caption (optional)</label>
              <Input
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="e.g. Foundation pour — southeast corner"
                className="h-8 text-xs"
                disabled={loading}
              />
            </div>

            <div className="flex justify-end gap-2 border-t pt-3 dark:border-zinc-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="h-8 gap-1.5 text-xs" disabled={loading || !file}>
                {loading ? <IconLoader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {loading ? "Uploading…" : "Upload Photo"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}

/* =============================================================
   PHOTO VIEWER (lightbox)
============================================================= */
function PhotoViewerDialog({
  photo,
  onOpenChange,
  onDelete,
}: {
  photo: MediaPhotoItem;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
}) {
  const dialogRef = useFocusTrap<HTMLDivElement>(true);

  useEscapeKey(true, () => onOpenChange(false));

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption || "Site Photo"}
      onClick={() => onOpenChange(false)}
    >
      <Card
        className="w-full max-w-4xl border shadow-lg dark:border-zinc-800"
        onClick={(e) => e.stopPropagation()}
      >
        <CardHeader className="flex-row items-center justify-between border-b pb-2 dark:border-zinc-800">
          <div className="min-w-0">
            <CardTitle className="truncate text-sm font-semibold">
              {photo.caption || "Site Photo"}
            </CardTitle>
            <p className="text-[10px] text-muted-foreground">
              Uploaded by {photo.uploader_name ?? "Unknown"} · {formatDate(photo.created_at)}
              {photo.original_size && photo.compressed_size
                ? ` · ${formatFileSize(photo.original_size)} → ${formatFileSize(photo.compressed_size)} (${formatSavedPercent(photo)})`
                : ""}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs text-destructive"
              onClick={onDelete}
            >
              <IconTrash className="h-3.5 w-3.5" />
              Delete
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => onOpenChange(false)}
            >
              <IconX className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {photo.signed_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo.signed_url}
              alt={photo.caption || "Site photo"}
              className="max-h-[70vh] w-full object-contain"
            />
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-muted-foreground">
              Unable to load preview
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* =============================================================
   DOCUMENT UPLOAD DIALOG
============================================================= */
function DocumentUploadDialog({
  onOpenChange,
  onSubmit,
}: {
  onOpenChange: (open: boolean) => void;
  onSubmit: (file: File, name: string) => Promise<boolean>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [compression, setCompression] = useState<DocumentCompressionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useFocusTrap<HTMLDivElement>(true);

  useEscapeKey(true, () => onOpenChange(false));

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setCompression(null);
    const selected = e.target.files?.[0] ?? null;
    if (!selected) return;
    const fileError = documentFileError(selected);
    if (fileError) {
      setError(fileError);
      setFile(null);
      return;
    }
    setFile(selected);
    setName(selected.name.replace(/\.[^.]+$/, ""));
    try {
      const result = await compressDocument(selected);
      setCompression(result);
    } catch {
      setCompression(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Choose a document to upload");
      return;
    }
    if (!name.trim()) {
      setError("Document name is required");
      return;
    }
    setLoading(true);
    setError(null);
    const ok = await onSubmit(compression?.file ?? file, name.trim());
    setLoading(false);
    if (ok) onOpenChange(false);
  }

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <Card className="w-full max-w-lg border shadow-lg dark:border-zinc-800">
        <CardHeader className="flex-row items-start justify-between border-b pb-3 dark:border-zinc-800">
          <div>
            <CardTitle className="text-base font-semibold">Upload Document</CardTitle>
            <p className="text-xs text-muted-foreground">
              Supported: pdf, doc/docx, xls/xlsx, ppt/pptx, csv, txt, and images (up to 50 MB).
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            <IconX className="h-4 w-4" />
          </Button>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4 pt-4 text-xs">
            {error && <ErrorBanner>{error}</ErrorBanner>}

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">Document</label>
              <Input
                type="file"
                accept={DOCUMENT_ACCEPT}
                onChange={handleFileChange}
                disabled={loading}
                className="h-8 text-xs"
              />
              {compression && (
                <div className="rounded-md bg-emerald-50 p-2.5 text-[10px] text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
                  {describeDocumentCompression(compression)}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground">
                Document Name <span className="text-destructive">*</span>
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Structural Drawing Set — Floor 3"
                className="h-8 text-xs"
                disabled={loading}
              />
            </div>

            <div className="flex justify-end gap-2 border-t pt-3 dark:border-zinc-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="h-8 gap-1.5 text-xs" disabled={loading || !file}>
                {loading ? <IconLoader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {loading ? "Uploading…" : "Upload Document"}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}
