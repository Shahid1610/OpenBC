"use client"

import { useState, useEffect, useRef } from "react"
import { supabaseBrowser } from "@/lib/supabase/client"
import { useProjectChange } from "../hooks/use-project-change"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  IconFile,
  IconUpload,
  IconX,
  IconDownload,
  IconTrash,
  IconCheck,
  IconFileText,
  IconFileSpreadsheet,
  IconFileCode,
} from "@tabler/icons-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { compressDocument, describeDocumentCompression } from "@/lib/utils/document-compression"
import type { Tables } from "@/types/database"

type Document = Tables<"documents">
type DocumentCategory = "drawings" | "contracts" | "approvals" | "specifications" | "reports" | "other"

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null)
  const [category, setCategory] = useState<DocumentCategory>("other")
  const [showUpload, setShowUpload] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchDocuments()
  }, [])

  useProjectChange((projectId) => {
    if (projectId) {
      setLoading(true)
      setSignedUrls({})
      setDocuments([])
      fetchDocuments(projectId)
    } else {
      setLoading(false)
      setDocuments([])
    }
  })

  async function fetchDocuments(projectIdOverride?: string) {
    const projectId = projectIdOverride || localStorage.getItem("currentProjectId")
    if (!projectId) {
      setLoading(false)
      return
    }

    const { data, error } = await supabaseBrowser
      .from("documents")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })

    if (!error && data) {
      setDocuments(data)
      const urls: Record<string, string> = {}
      await Promise.all(
        data.map(async (doc) => {
          urls[doc.id] = await getDocumentUrl(doc.storage_path)
        })
      )
      setSignedUrls(urls)
    }
    setLoading(false)
  }

  async function handleUpload() {
    if (!selectedFile) return

    const projectId = localStorage.getItem("currentProjectId")
    if (!projectId) return

    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) return

    setUploading(true)

    // Compress the document before upload: image-based docs and PDFs are
    // optimized in the browser (canvas / pdf-lib); Office files upload unchanged
    // to avoid corrupting their formatting.
    const uploadFile = await prepareDocumentForUpload(selectedFile)

    const fileExt = uploadFile.name.split(".").pop()
    const fileName = `${projectId}/${Date.now()}.${fileExt}`
    const filePath = `documents/${fileName}`

    const { error: uploadError } = await supabaseBrowser.storage
      .from("project-documents")
      .upload(filePath, uploadFile)

    if (uploadError) {
      console.error("Upload error:", uploadError)
      alert(`Failed to upload document: ${uploadError.message}`)
      setUploading(false)
      return
    }

    const { data, error: insertError } = await supabaseBrowser
      .from("documents")
      .insert({
        project_id: projectId,
        storage_path: filePath,
        file_name: uploadFile.name,
        category,
        uploaded_by: user.id,
        status: "draft",
        version: 1,
      })
      .select()
      .single()

    if (insertError) {
      console.error("Insert error:", insertError)
      alert(`Failed to save document record: ${insertError.message}`)
    } else if (data) {
      const url = await getDocumentUrl(data.storage_path)
      setSignedUrls((prev) => ({ ...prev, [data.id]: url }))
      setDocuments((prev) => [data, ...prev])
      setSelectedFile(null)
      setCompressionInfo(null)
      setCategory("other")
      setShowUpload(false)
    }

    setUploading(false)
  }

  /**
   * Compresses the document client-side based on file type:
   *  - Image files -> in-browser canvas compression (reused from photos).
   *  - PDF files -> optimized with pdf-lib right in the browser.
   *  - Office / other files -> uploaded unchanged (re-encoding Word/Excel
   *    risks corruption), with an honest size badge.
   */
  async function prepareDocumentForUpload(file: File): Promise<File> {
    const result = await compressDocument(file)
    setCompressionInfo(describeDocumentCompression(result))
    return result.file
  }

  async function handleFileChange(file: File) {
    setSelectedFile(file)
    setCompressionInfo("Preparing document...")
  }

  async function getDocumentUrl(storagePath: string): Promise<string> {
    const { data, error } = await supabaseBrowser.storage
      .from("project-documents")
      .createSignedUrl(storagePath, 3600)
    if (error || !data) return ""
    return data.signedUrl
  }

  async function deleteDocument(doc: Document) {
    try {
      await supabaseBrowser.storage
        .from("project-documents")
        .remove([doc.storage_path])
    } catch {
      // File may not exist in bucket, continue to delete DB record
    }

    const { error } = await supabaseBrowser
      .from("documents")
      .delete()
      .eq("id", doc.id)

    if (!error) {
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
      setSignedUrls((prev) => {
        const next = { ...prev }
        delete next[doc.id]
        return next
      })
    }
    setDeleteTarget(null)
  }

  function getCategoryIcon(category: string) {
    switch (category) {
      case "drawings": return <IconFileCode className="h-5 w-5" />
      case "contracts": return <IconFileText className="h-5 w-5" />
      case "approvals": return <IconFileText className="h-5 w-5" />
      case "specifications": return <IconFileSpreadsheet className="h-5 w-5" />
      case "reports": return <IconFileText className="h-5 w-5" />
      default: return <IconFile className="h-5 w-5" />
    }
  }

  function getCategoryColor(category: string) {
    switch (category) {
      case "drawings": return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
      case "contracts": return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400"
      case "approvals": return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
      case "specifications": return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
      case "reports": return "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400"
      default: return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "published": return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
      case "draft": return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Documents</h2>
        <Button onClick={() => setShowUpload(true)}>
          <IconUpload className="h-4 w-4 mr-2" />
          Upload Document
        </Button>
      </div>

      {/* Upload Form */}
      {showUpload && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Upload Document</CardTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setShowUpload(false)
                setSelectedFile(null)
              }}
            >
              <IconX className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleFileChange(file)
                }}
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-32 border-dashed"
              >
                {selectedFile ? (
                  <div className="text-center">
                    <IconFile className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm font-medium">{selectedFile.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                ) : (
                  <div className="text-center">
                    <IconUpload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      Click to select a document
                    </p>
                  </div>
                )}
              </Button>
            </div>

            {/* Compression info */}
            {compressionInfo && selectedFile && (
              <div className="flex items-center gap-2 p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <IconCheck className="h-4 w-4 text-green-600 shrink-0" />
                <span className="text-xs text-muted-foreground">{compressionInfo}</span>
              </div>
            )}

            <div>
              <label className="text-sm font-medium mb-1 block">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="drawings">Drawings</option>
                <option value="contracts">Contracts</option>
                <option value="approvals">Approvals</option>
                <option value="specifications">Specifications</option>
                <option value="reports">Reports</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowUpload(false)
                  setSelectedFile(null)
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleUpload}
                disabled={!selectedFile || uploading}
              >
                {uploading ? "Uploading..." : "Upload Document"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Documents List */}
      {documents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <IconFile className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No documents uploaded yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Upload project documents here
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => (
            <Card key={doc.id}>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-muted rounded-lg">
                    {getCategoryIcon(doc.category)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium truncate">{doc.file_name}</h3>
                      <Badge className={getCategoryColor(doc.category)}>
                        {doc.category}
                      </Badge>
                      <Badge className={getStatusColor(doc.status)}>
                        {doc.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                      <span>Version {doc.version}</span>
                      <span>Uploaded {new Date(doc.created_at).toLocaleDateString()}</span>
                      {doc.published_at && (
                        <span className="text-green-600">
                          Published {new Date(doc.published_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const url = signedUrls[doc.id]
                      if (url) window.open(url, "_blank")
                    }}
                    disabled={!signedUrls[doc.id]}
                  >
                    <IconDownload className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget(doc)}
                  >
                    <IconTrash className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Document</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &quot;{deleteTarget?.file_name}&quot; from storage. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleteTarget && deleteDocument(deleteTarget)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
