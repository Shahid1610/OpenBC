import { compressImage, formatFileSize, isImageFile, type CompressionResult } from "./image-compression"
import { PDFDocument } from "pdf-lib"

/**
 * Document compression result.
 * For images embedded as documents, we recompress via canvas.
 * For PDFs we strip metadata/objects with pdf-lib right in the browser.
 * For other document types (docx, xlsx, etc.) we cannot safely recompress
 * without corrupting formatting, so we return the file unchanged.
 */
export interface DocumentCompressionResult {
  file: File
  originalSize: number
  compressedSize: number
  compressionRatio: number
  compressed: boolean
  mimeType: string
}

/**
 * Optimizes a PDF client-side with pdf-lib: strips producer/creator/xmp
 * metadata and re-serializes with compressed object streams. This yields a
 * real (if modest) reduction for many PDFs. Embedded raster images are not
 * re-encoded (pdf-lib cannot re-encode JPEGs), so scanned PDFs may only shrink
 * by strips of metadata.
 */
async function compressPdf(file: File): Promise<File> {
  const bytes = await file.arrayBuffer()
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false })
  pdf.setProducer("")
  pdf.setCreator("")
  pdf.setCreationDate(new Date(0))
  pdf.setModificationDate(new Date(0))
  const optimized = await pdf.save({ useObjectStreams: true })
  // Copy into a fresh ArrayBuffer-backed Uint8Array to satisfy BlobPart types
  // (pdf-lib returns Uint8Array<ArrayBufferLike> which can be SharedArrayBuffer).
  const pdfBytes = new Uint8Array(optimized)
  return new File([pdfBytes], file.name, { type: "application/pdf", lastModified: Date.now() })
}

export async function compressDocument(file: File): Promise<DocumentCompressionResult> {
  const originalSize = file.size

  // Image files used as documents -> reuse canvas compression
  if (isImageFile(file)) {
    try {
      const result: CompressionResult = await compressImage(file, {
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.75,
        outputFormat: "jpeg",
      })
      return {
        file: result.file,
        originalSize,
        compressedSize: result.compressedSize,
        compressionRatio: result.compressionRatio,
        compressed: true,
        mimeType: result.file.type,
      }
    } catch {
      // fall through to unchanged
    }
  }

  // PDF -> optimize client-side with pdf-lib (keep only if actually smaller)
  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  if (isPdf) {
    try {
      const optimizedFile = await compressPdf(file)
      if (optimizedFile.size < originalSize) {
        return {
          file: optimizedFile,
          originalSize,
          compressedSize: optimizedFile.size,
          compressionRatio: Math.round((1 - optimizedFile.size / originalSize) * 100),
          compressed: true,
          mimeType: "application/pdf",
        }
      }
    } catch {
      // fall through to unchanged
    }
  }

  // Other documents (docx, xlsx, etc.): cannot be safely recompressed
  // without corrupting formatting, so upload the original bytes unchanged.
  return {
    file,
    originalSize,
    compressedSize: originalSize,
    compressionRatio: 0,
    compressed: false,
    mimeType: file.type,
  }
}

/**
 * A human-friendly description of the compression result.
 */
export function describeDocumentCompression(r: DocumentCompressionResult): string {
  if (r.compressed) {
    return `Optimized: ${formatFileSize(r.originalSize)} → ${formatFileSize(r.compressedSize)} (-${r.compressionRatio}%)`
  }
  return `Size: ${formatFileSize(r.originalSize)}`
}

export function isLargeDocument(file: File): boolean {
  return file.size > 10 * 1024 * 1024
}
