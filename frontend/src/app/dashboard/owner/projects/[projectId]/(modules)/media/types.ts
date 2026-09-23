export interface MediaFolderItem {
  id: string
  name: string
  created_by: string | null
  created_at: string
}

export interface MediaPhotoItem {
  id: string
  folder_id: string | null
  caption: string | null
  storage_path: string
  mime_type: string | null
  width: number | null
  height: number | null
  original_size: number | null
  compressed_size: number | null
  uploaded_by: string | null
  uploader_name: string | null
  signed_url: string | null
  created_at: string
}

export interface MediaDocumentItem {
  id: string
  name: string
  mime_type: string | null
  file_size: number | null
  storage_path: string
  uploaded_by: string | null
  uploader_name: string | null
  signed_url: string | null
  created_at: string
}

export interface MediaStorageInfo {
  organizationId: string
  usedBytes: number
  limitBytes: number
}

export interface MediaData {
  folders: MediaFolderItem[]
  photos: MediaPhotoItem[]
  documents: MediaDocumentItem[]
  storage: MediaStorageInfo
}

/**
 * Media storage allowance granted to every company (organization). It is a
 * single shared pool covering all of that company's projects, not per project.
 */
export const MEDIA_STORAGE_LIMIT_BYTES = 10 * 1024 * 1024 * 1024

export interface PhotoUploadMeta {
  width: number
  height: number
  originalSize: number
  compressedSize: number
}

export const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "bmp",
  "heic",
  "heif",
])

export const DOCUMENT_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "csv",
  "txt",
  ...IMAGE_EXTENSIONS,
])
