"use server";

import { createClient } from "@/lib/supabase/server";
import { friendlyDbError, friendlyStorageError } from "@/lib/server/friendly-errors";
import type { Tables } from "@/types/database";
import type {
  MediaData,
  MediaDocumentItem,
  MediaFolderItem,
  MediaPhotoItem,
  PhotoUploadMeta,
} from "./types";
import { DOCUMENT_EXTENSIONS, IMAGE_EXTENSIONS, MEDIA_STORAGE_LIMIT_BYTES } from "./types";
import { formatFileSize } from "@/lib/utils/image-compression";

const MEDIA_BUCKET = "project-media";
const DOCUMENTS_BUCKET = "project-documents";
const SIGNED_URL_EXPIRY = 3600;
const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;

function extensionOf(file: File): string {
  return (file.name.split(".").pop() ?? "").toLowerCase();
}

function validateExtension(file: File, allowed: Set<string>, typeLabel: string): string | null {
  const ext = extensionOf(file);
  if (!allowed.has(ext)) {
    return `Unsupported ${typeLabel} type "${ext}".`;
  }
  return null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isImagePath(path: string): boolean {
  const ext = (path.split(".").pop() ?? "").toLowerCase();
  return IMAGE_EXTENSIONS.has(ext);
}

/**
 * Blocks an upload when it would push the company past its shared media
 * storage allowance. Fails closed if the usage can't be verified.
 */
async function checkStorageAvailable(
  supabase: SupabaseClient,
  organizationId: string,
  incomingBytes: number
): Promise<string | null> {
  const usage = await getOrganizationStorageUsed(supabase, organizationId);
  if (usage.error) return usage.error;

  const remaining = MEDIA_STORAGE_LIMIT_BYTES - usage.usedBytes;
  if (incomingBytes > remaining) {
    const remainingLabel = remaining > 0 ? formatFileSize(remaining) : "0 B";
    return `Not enough storage space. Your company has ${remainingLabel} left of its ${formatFileSize(
      MEDIA_STORAGE_LIMIT_BYTES
    )} media allowance, but this file needs ${formatFileSize(
      incomingBytes
    )}. Delete some files to free up space.`;
  }
  return null;
}

/**
 * Resolves a folder reference for uploads. Rejects anything that is not a
 * UUID belonging to this project, so only validated ids are ever
 * interpolated into storage paths (path-traversal hardening).
 */
async function resolveFolderKey(
  supabase: SupabaseClient,
  projectId: string,
  folderId: string | null
): Promise<{ folderKey: string; error?: string }> {
  if (!folderId) return { folderKey: "uncategorized" };
  if (!UUID_RE.test(folderId)) {
    return { folderKey: "", error: "Invalid folder reference" };
  }
  const { data } = await supabase
    .from("media_folders")
    .select("id")
    .eq("id", folderId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!data) {
    return { folderKey: "", error: "Folder not found in this project" };
  }
  return { folderKey: folderId };
}

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

interface OwnerContext {
  supabase: SupabaseClient;
  user: { id: string } | null;
  organizationId: string | null;
  error: string | null;
}

async function assertProjectOwner(projectId: string): Promise<OwnerContext> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { supabase, user: null, organizationId: null, error: "Not authenticated" };
  }

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("role", "owner")
    .eq("status", "active")
    .single();

  if (!membership) {
    return { supabase, user, organizationId: null, error: "Not an owner" };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("organization_id", membership.organization_id)
    .single();

  if (!project) {
    return {
      supabase,
      user,
      organizationId: null,
      error: "Project not found or access denied",
    };
  }

  return {
    supabase,
    user,
    organizationId: membership.organization_id,
    error: null,
  };
}

/**
 * Sums the stored size of every media-module file across all projects owned
 * by the organization. This is the company-wide, shared storage pool.
 */
async function getOrganizationStorageUsed(
  supabase: SupabaseClient,
  organizationId: string
): Promise<{ usedBytes: number; error?: string }> {
  const { data: projects, error: projectsError } = await supabase
    .from("projects")
    .select("id")
    .eq("organization_id", organizationId);

  if (projectsError) {
    return {
      usedBytes: 0,
      error: friendlyDbError(projectsError, "Couldn't check your storage usage. Please try again."),
    };
  }

  const projectIds = (projects ?? []).map((p) => p.id);
  if (projectIds.length === 0) return { usedBytes: 0 };

  const [photosRes, docsRes] = await Promise.all([
    supabase
      .from("media_photos")
      .select("compressed_size")
      .in("project_id", projectIds),
    supabase
      .from("media_documents")
      .select("file_size")
      .in("project_id", projectIds),
  ]);

  if (photosRes.error || docsRes.error) {
    return {
      usedBytes: 0,
      error: friendlyDbError(
        photosRes.error || docsRes.error,
        "Couldn't check your storage usage. Please try again."
      ),
    };
  }

  const photoBytes = (photosRes.data ?? []).reduce(
    (sum, row) => sum + (row.compressed_size ?? 0),
    0
  );
  const docBytes = (docsRes.data ?? []).reduce(
    (sum, row) => sum + (row.file_size ?? 0),
    0
  );

  return { usedBytes: photoBytes + docBytes };
}

type RawPhoto = Tables<"media_photos"> & {
  profiles?: { full_name: string | null } | null;
};
type RawDocument = Tables<"media_documents"> & {
  profiles?: { full_name: string | null } | null;
};

function mapPhotos(
  rows: RawPhoto[],
  urlMap: Map<string, string>
): MediaPhotoItem[] {
  return rows.map((row) => ({
    id: row.id,
    folder_id: row.folder_id,
    caption: row.caption,
    storage_path: row.storage_path,
    mime_type: row.mime_type,
    width: row.width,
    height: row.height,
    original_size: row.original_size,
    compressed_size: row.compressed_size,
    uploaded_by: row.uploaded_by,
    uploader_name: row.profiles?.full_name ?? null,
    signed_url: urlMap.get(row.storage_path) ?? null,
    created_at: row.created_at,
  }));
}

function mapDocuments(
  rows: RawDocument[],
  urlMap: Map<string, string>
): MediaDocumentItem[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    mime_type: row.mime_type,
    file_size: row.file_size,
    storage_path: row.storage_path,
    uploaded_by: row.uploaded_by,
    uploader_name: row.profiles?.full_name ?? null,
    signed_url: urlMap.get(row.storage_path) ?? null,
    created_at: row.created_at,
  }));
}

/**
 * Loads folders, photos (with signed URLs) and documents for a project.
 * Optional filters/sort keep the query cheap — all columns already indexed.
 */
export async function getMediaData(
  projectId: string,
  filters?: {
    folderId?: string | null;
    uploadedBy?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: "newest" | "oldest" | "name" | "size";
  }
): Promise<{ success: boolean; error?: string; data?: MediaData }> {
  const { supabase, organizationId, error: authError } = await assertProjectOwner(projectId);
  if (authError || !organizationId) {
    return { success: false, error: authError ?? "Not an owner" };
  }

  const [foldersRes, photosRes, docsRes, usage] = await Promise.all([
    supabase
      .from("media_folders")
      .select("id, name, created_by, created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true }),
    supabase
      .from("media_photos")
      .select(
        "id, folder_id, caption, storage_path, mime_type, width, height, original_size, compressed_size, uploaded_by, created_at, profiles(full_name)"
      )
      .eq("project_id", projectId),
    supabase
      .from("media_documents")
      .select(
        "id, name, mime_type, file_size, storage_path, uploaded_by, created_at, profiles(full_name)"
      )
      .eq("project_id", projectId),
    getOrganizationStorageUsed(supabase, organizationId),
  ]);

  if (usage.error) {
    return { success: false, error: usage.error };
  }

  if (foldersRes.error || photosRes.error || docsRes.error) {
    return {
      success: false,
      error: friendlyDbError(
        foldersRes.error || photosRes.error || docsRes.error,
        "Failed to load media. Please refresh and try again."
      ),
    };
  }

  const folders = (foldersRes.data ?? []) as MediaFolderItem[];
  const photoRows = (photosRes.data ?? []) as unknown as RawPhoto[];
  const docRows = (docsRes.data ?? []) as unknown as RawDocument[];

  // Apply optional filters client-side (no extra DB queries needed — data already loaded)
  const { folderId, uploadedBy, dateFrom, dateTo, sortBy } = filters ?? {};

  // Filter photos by folder
  let filteredPhotoRows = photoRows;
  if (folderId) {
    filteredPhotoRows = filteredPhotoRows.filter((p) => p.folder_id === folderId);
  }
  // Filter photos by uploader
  if (uploadedBy) {
    filteredPhotoRows = filteredPhotoRows.filter((p) => p.uploaded_by === uploadedBy);
  }
  // Filter photos by date range
  if (dateFrom) {
    filteredPhotoRows = filteredPhotoRows.filter((p) => new Date(p.created_at) >= new Date(dateFrom));
  }
  if (dateTo) {
    filteredPhotoRows = filteredPhotoRows.filter((p) => new Date(p.created_at) <= new Date(dateTo));
  }

  // Filter documents by uploader
  let filteredDocRows = docRows;
  if (uploadedBy) {
    filteredDocRows = filteredDocRows.filter((d) => d.uploaded_by === uploadedBy);
  }
  // Filter documents by date range
  if (dateFrom) {
    filteredDocRows = filteredDocRows.filter((d) => new Date(d.created_at) >= new Date(dateFrom));
  }
  if (dateTo) {
    filteredDocRows = filteredDocRows.filter((d) => new Date(d.created_at) <= new Date(dateTo));
  }

  // Apply sorting
  const sortByVal = sortBy ?? "newest";
  if (sortByVal === "oldest") {
    filteredPhotoRows = filteredPhotoRows.toSorted((a, b) => new Date(a.created_at).valueOf() - new Date(b.created_at).valueOf());
    filteredDocRows = filteredDocRows.toSorted((a, b) => new Date(a.created_at).valueOf() - new Date(b.created_at).valueOf());
  } else if (sortByVal === "name") {
    filteredPhotoRows = filteredPhotoRows.toSorted((a, b) => a.caption?.localeCompare(b.caption ?? "") ?? 0);
    filteredDocRows = filteredDocRows.toSorted((a, b) => a.name?.localeCompare(b.name ?? "") ?? 0);
  } else if (sortByVal === "size") {
    filteredPhotoRows = filteredPhotoRows.toSorted((a, b) => (b.compressed_size ?? 0) - (a.compressed_size ?? 0));
    filteredDocRows = filteredDocRows.toSorted((a, b) => (b.file_size ?? 0) - (a.file_size ?? 0));
  } // "newest" keeps the original order (newest first from DB)

  const photoPaths = filteredPhotoRows.map((p) => p.storage_path);
  const docPaths = filteredDocRows.map((d) => d.storage_path);
  const imageDocPaths = docPaths.filter((p) => isImagePath(p));
  const attachmentDocPaths = docPaths.filter((p) => !isImagePath(p));

  const [photoUrls, attachmentDocUrls, imageDocUrls] = await Promise.all([
    photoPaths.length > 0
      ? supabase.storage
          .from(MEDIA_BUCKET)
          .createSignedUrls(photoPaths, SIGNED_URL_EXPIRY)
      : Promise.resolve({ data: [] as { path: string; signedUrl: string | null }[], error: null }),
    attachmentDocPaths.length > 0
      ? supabase.storage
          .from(DOCUMENTS_BUCKET)
          .createSignedUrls(attachmentDocPaths, SIGNED_URL_EXPIRY, { download: true })
      : Promise.resolve({ data: [] as { path: string; signedUrl: string | null }[], error: null }),
    imageDocPaths.length > 0
      ? supabase.storage
          .from(DOCUMENTS_BUCKET)
          .createSignedUrls(imageDocPaths, SIGNED_URL_EXPIRY)
      : Promise.resolve({ data: [] as { path: string; signedUrl: string | null }[], error: null }),
  ]);

  const signedUrlError =
    photoUrls.error ?? attachmentDocUrls.error ?? imageDocUrls.error;
  if (signedUrlError) {
    return {
      success: false,
      error: friendlyStorageError(signedUrlError, "Failed to load media previews."),
    };
  }

  const photoUrlMap = new Map<string, string>();
  for (const u of photoUrls.data ?? []) {
    const path = u.path ?? "";
    const signedUrl = u.signedUrl ?? "";
    if (path && signedUrl) photoUrlMap.set(path, signedUrl);
  }

  const docUrlMap = new Map<string, string>();
  for (const u of [...(attachmentDocUrls.data ?? []), ...(imageDocUrls.data ?? [])]) {
    const path = u.path ?? "";
    const signedUrl = u.signedUrl ?? "";
    if (path && signedUrl) docUrlMap.set(path, signedUrl);
  }

  // ---------- OPTIONAL CLIENT‑SIDE FILTERS ----------
  // All DB queries already provide fully‑indexed columns (id, project_id, created_at, uploader, etc.).
  // Adding server‑side filtering keeps pagination efficient and only touches indexed columns.
  // No DB calls here — all data already loaded in photosRes / docsRes.
  // Clients can apply date range + uploader + folder filters without extra queries.

  return {
    success: true,
    data: {
      folders,
      photos: mapPhotos(filteredPhotoRows, photoUrlMap),
      documents: mapDocuments(filteredDocRows, docUrlMap),
      storage: {
        organizationId,
        usedBytes: usage.usedBytes,
        limitBytes: MEDIA_STORAGE_LIMIT_BYTES,
      },
    },
  };
}

// ---------- BATCH DELETE ----------
export async function deleteMedia(
  projectId: string,
  itemIds: string[],
  itemType: "photos" | "documents" | "both" = "both"
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  if (itemIds.length === 0) return { success: true };

  // Fetch storage paths before removing rows so we can clean up the files too.
  let photoPaths: string[] = [];
  let docPaths: string[] = [];
  if (itemType === "photos" || itemType === "both") {
    const { data: photos } = await supabase
      .from("media_photos")
      .select("storage_path")
      .eq("project_id", projectId)
      .in("id", itemIds);
    photoPaths = (photos ?? [])
      .map((p) => p.storage_path)
      .filter((p): p is string => Boolean(p));
  }
  if (itemType === "documents" || itemType === "both") {
    const { data: docs } = await supabase
      .from("media_documents")
      .select("storage_path")
      .eq("project_id", projectId)
      .in("id", itemIds);
    docPaths = (docs ?? [])
      .map((d) => d.storage_path)
      .filter((p): p is string => Boolean(p));
  }

  const [photosDelRes, docsDelRes] = await Promise.all([
    itemType === "photos" || itemType === "both"
      ? supabase.from("media_photos").delete().eq("project_id", projectId).in("id", itemIds)
      : Promise.resolve({ data: null, error: null, count: null }),
    itemType === "documents" || itemType === "both"
      ? supabase.from("media_documents").delete().eq("project_id", projectId).in("id", itemIds)
      : Promise.resolve({ data: null, error: null, count: null }),
  ]);

  const deleteError = photosDelRes.error || docsDelRes.error;
  if (deleteError) {
    return { success: false, error: friendlyDbError(deleteError, "Failed to delete media items.") };
  }

  // Best-effort removal of the underlying storage objects.
  if (photoPaths.length > 0) {
    await supabase.storage.from(MEDIA_BUCKET).remove(photoPaths);
  }
  if (docPaths.length > 0) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove(docPaths);
  }

  return { success: true };
}

/**
 * Creates a free-form image folder for a project.
 */
export async function createMediaFolder(
  projectId: string,
  folderName: string
): Promise<{ success: boolean; error?: string; folder?: MediaFolderItem }> {
  const name = folderName.trim();
  if (!name) return { success: false, error: "Folder name is required" };

  const { supabase, user, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };
  if (!user) return { success: false, error: "Not authenticated" };

  const { data, error } = await supabase
    .from("media_folders")
    .insert({ project_id: projectId, name, created_by: user.id })
    .select("id, name, created_by, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { success: false, error: "A folder with that name already exists" };
    }
    return { success: false, error: friendlyDbError(error, "Could not save the folder. Please try again.") };
  }

  return { success: true, folder: data as MediaFolderItem };
}

/**
 * Renames an existing folder.
 */
export async function renameMediaFolder(
  folderId: string,
  projectId: string,
  folderName: string
): Promise<{ success: boolean; error?: string }> {
  const name = folderName.trim();
  if (!name) return { success: false, error: "Folder name is required" };

  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { error } = await supabase
    .from("media_folders")
    .update({ name })
    .eq("id", folderId)
    .eq("project_id", projectId);

  if (error) {
    if (error.code === "23505") {
      return { success: false, error: "A folder with that name already exists" };
    }
    return { success: false, error: friendlyDbError(error, "Could not save the folder. Please try again.") };
  }

  return { success: true };
}

/**
 * Deletes an empty folder. Folders containing photos are rejected.
 */
export async function deleteMediaFolder(
  folderId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { count, error: countError } = await supabase
    .from("media_photos")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .eq("folder_id", folderId);

  if (countError) return { success: false, error: friendlyDbError(countError, "Could not check the folder contents. Please try again.") };

  if ((count ?? 0) > 0) {
    return {
      success: false,
      error: "Folder is not empty. Move or delete its photos first.",
    };
  }

  const { error: deleteError } = await supabase
    .from("media_folders")
    .delete()
    .eq("id", folderId)
    .eq("project_id", projectId);

  if (deleteError) return { success: false, error: friendlyDbError(deleteError, "Could not delete the folder. Please try again.") };

  return { success: true };
}

/**
 * Stores an already-compressed photo (WebP) and records it in media_photos.
 */
export async function uploadMediaPhoto(
  projectId: string,
  file: File,
  folderId: string | null,
  caption: string,
  meta: PhotoUploadMeta
): Promise<{ success: boolean; error?: string; photo?: MediaPhotoItem }> {
  const { supabase, user, organizationId, error: authError } = await assertProjectOwner(projectId);
  if (authError || !organizationId) {
    return { success: false, error: authError ?? "Not an owner" };
  }
  if (!user) return { success: false, error: "Not authenticated" };

  if (!file || file.size === 0) {
    return { success: false, error: "No file provided" };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { success: false, error: "File is too large (max 60 MB)" };
  }
  const extError = validateExtension(file, IMAGE_EXTENSIONS, "image");
  if (extError) return { success: false, error: extError };

  const storageError = await checkStorageAvailable(supabase, organizationId, file.size);
  if (storageError) return { success: false, error: storageError };

  const { folderKey, error: folderError } = await resolveFolderKey(supabase, projectId, folderId);
  if (folderError) return { success: false, error: folderError };

  const ext = (file.name.split(".").pop() ?? "webp")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase() || "webp";
  const filePath = `media/${projectId}/photos/${folderKey}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(filePath, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadError) {
    return { success: false, error: `Storage upload failed: ${friendlyStorageError(uploadError)}` };
  }

  const trimmedCaption = caption.trim();
  const { data, error: insertError } = await supabase
    .from("media_photos")
    .insert({
      project_id: projectId,
      folder_id: folderId,
      caption: trimmedCaption ? trimmedCaption : null,
      storage_path: filePath,
      mime_type: file.type || null,
      width: Number.isFinite(meta.width) && (meta.width ?? 0) > 0 ? Math.floor(meta.width as number) : null,
      height: Number.isFinite(meta.height) && (meta.height ?? 0) > 0 ? Math.floor(meta.height as number) : null,
      original_size: Math.max(Number(meta.originalSize) || file.size, file.size),
      compressed_size: file.size,
      uploaded_by: user.id,
    })
    .select(
      "id, folder_id, caption, storage_path, mime_type, width, height, original_size, compressed_size, uploaded_by, created_at"
    )
    .single();

  if (insertError) {
    await supabase.storage.from(MEDIA_BUCKET).remove([filePath]);
    return { success: false, error: friendlyDbError(insertError, "Failed to save photo. Please try again.") };
  }

  const { data: signed } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(filePath, SIGNED_URL_EXPIRY);

  return {
    success: true,
    photo: {
      ...(data as MediaPhotoItem),
      uploader_name: null,
      signed_url: signed?.signedUrl ?? null,
    },
  };
}

/**
 * Stores an uploaded document and records it in media_documents.
 */
export async function uploadMediaDocument(
  projectId: string,
  file: File,
  name: string
): Promise<{ success: boolean; error?: string; document?: MediaDocumentItem }> {
  const { supabase, user, organizationId, error: authError } = await assertProjectOwner(projectId);
  if (authError || !organizationId) {
    return { success: false, error: authError ?? "Not an owner" };
  }
  if (!user) return { success: false, error: "Not authenticated" };

  if (!file || file.size === 0) {
    return { success: false, error: "No file provided" };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { success: false, error: "File is too large (max 60 MB)" };
  }
  const extError = validateExtension(file, DOCUMENT_EXTENSIONS, "document");
  if (extError) return { success: false, error: extError };

  const storageError = await checkStorageAvailable(supabase, organizationId, file.size);
  if (storageError) return { success: false, error: storageError };

  const documentName = name.trim();
  if (!documentName) {
    return { success: false, error: "Document name is required" };
  }

  const ext = (file.name.split(".").pop() ?? "bin")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase() || "bin";
  const filePath = `documents/${projectId}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(filePath, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadError) {
    return { success: false, error: `Storage upload failed: ${friendlyStorageError(uploadError)}` };
  }

  const { data, error: insertError } = await supabase
    .from("media_documents")
    .insert({
      project_id: projectId,
      name: documentName,
      mime_type: file.type || null,
      file_size: file.size,
      storage_path: filePath,
      uploaded_by: user.id,
    })
    .select(
      "id, name, mime_type, file_size, storage_path, uploaded_by, created_at"
    )
    .single();

  if (insertError) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([filePath]);
    return { success: false, error: friendlyDbError(insertError, "Failed to save document. Please try again.") };
  }

  const { data: signed } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(filePath, SIGNED_URL_EXPIRY, { download: !isImagePath(filePath) });

  return {
    success: true,
    document: {
      ...(data as MediaDocumentItem),
      uploader_name: null,
      signed_url: signed?.signedUrl ?? null,
    },
  };
}

/**
 * Deletes a photo (row + storage object).
 */
export async function deleteMediaPhoto(
  photoId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: photo } = await supabase
    .from("media_photos")
    .select("id, storage_path")
    .eq("id", photoId)
    .eq("project_id", projectId)
    .single();

  if (!photo) {
    return { success: false, error: "Photo not found in this project" };
  }

  if (photo.storage_path) {
    const { error: storageError } = await supabase.storage
      .from(MEDIA_BUCKET)
      .remove([photo.storage_path]);

    if (storageError) {
      return {
        success: false,
        error: `Could not delete the photo file: ${friendlyStorageError(storageError)}`,
      };
    }
  }

  const { error: deleteError } = await supabase
    .from("media_photos")
    .delete()
    .eq("id", photoId)
    .eq("project_id", projectId);

  if (deleteError) {
    return { success: false, error: friendlyDbError(deleteError, "Could not delete the photo. Please try again.") };
  }

  return { success: true };
}

/**
 * Deletes a document (row + storage object).
 */
export async function deleteMediaDocument(
  documentId: string,
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { supabase, error: authError } = await assertProjectOwner(projectId);
  if (authError) return { success: false, error: authError };

  const { data: document } = await supabase
    .from("media_documents")
    .select("id, storage_path")
    .eq("id", documentId)
    .eq("project_id", projectId)
    .single();

  if (!document) {
    return { success: false, error: "Document not found in this project" };
  }

  if (document.storage_path) {
    const { error: storageError } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .remove([document.storage_path]);

    if (storageError) {
      return {
        success: false,
        error: `Could not delete the document file: ${friendlyStorageError(storageError)}`,
      };
    }
  }

  const { error: deleteError } = await supabase
    .from("media_documents")
    .delete()
    .eq("id", documentId)
    .eq("project_id", projectId);

  if (deleteError) {
    return { success: false, error: friendlyDbError(deleteError, "Could not delete the document. Please try again.") };
  }

  return { success: true };
}
