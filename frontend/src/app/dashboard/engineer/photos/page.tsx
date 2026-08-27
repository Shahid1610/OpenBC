"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { supabaseBrowser } from "@/lib/supabase/client"
import { useProjectChange } from "../hooks/use-project-change"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import {
  IconPhoto,
  IconUpload,
  IconX,
  IconMapPin,
  IconClock,
  IconEye,
  IconEyeOff,
  IconTrash,
  IconRefresh,
  IconCamera,
  IconCheck,
  IconAlertTriangle,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  compressImage,
  formatFileSize,
  isImageFile,
  type CompressionResult,
} from "@/lib/utils/image-compression"
import type { Tables } from "@/types/database"

type Media = Tables<"media">

interface GeoLocation {
  lat: number
  lng: number
  accuracy: number
}

export default function PhotosPage() {
  const [media, setMedia] = useState<Media[]>([])
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [compressionResult, setCompressionResult] = useState<CompressionResult | null>(null)
  const [caption, setCaption] = useState("")
  const [showUpload, setShowUpload] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [location, setLocation] = useState<GeoLocation | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [locationLoading, setLocationLoading] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Media | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchMedia()
    getCurrentLocation()
  }, [])

  useProjectChange((projectId) => {
    if (projectId) {
      setLoading(true)
      setSignedUrls({})
      setMedia([])
      fetchMedia(projectId)
    } else {
      setLoading(false)
      setMedia([])
    }
  })

  const getCurrentLocation = useCallback((showLoading = false) => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation not supported by this device")
      return
    }

    if (showLoading) setLocationLoading(true)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        })
        setLocationError(null)
        setLocationLoading(false)
      },
      (error) => {
        let msg = "Location access denied"
        if (error.code === 1) msg = "Location permission denied. Enable in settings."
        else if (error.code === 2) msg = "Location unavailable. Try again."
        else if (error.code === 3) msg = "Location request timed out."
        setLocationError(msg)
        setLocationLoading(false)
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    )
  }, [])

  async function fetchMedia(projectIdOverride?: string) {
    const projectId = projectIdOverride || localStorage.getItem("currentProjectId")
    if (!projectId) {
      setLoading(false)
      return
    }

    const { data, error } = await supabaseBrowser
      .from("media")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })

    if (!error && data) {
      setMedia(data)
      const urls: Record<string, string> = {}
      await Promise.all(
        data.map(async (item) => {
          urls[item.id] = await getMediaUrl(item.storage_path)
        })
      )
      setSignedUrls(urls)
    }
    setLoading(false)
  }

  async function handleFileSelect(file: File) {
    if (!isImageFile(file)) {
      alert("Please select an image file")
      return
    }

    setPreviewUrl(URL.createObjectURL(file))

    try {
      const result = await compressImage(file, {
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.75,
        outputFormat: "jpeg",
      })
      setCompressionResult(result)
    } catch {
      setCompressionResult(null)
      setPreviewUrl(null)
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFileSelect(file)
  }

  async function handleUpload() {
    if (!compressionResult) return

    const projectId = localStorage.getItem("currentProjectId")
    if (!projectId) return

    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) return

    setUploading(true)

    const fileName = `${projectId}/${Date.now()}.jpg`
    const filePath = `media/${fileName}`

    const { error: uploadError } = await supabaseBrowser.storage
      .from("project-media")
      .upload(filePath, compressionResult.file)

    if (uploadError) {
      console.error("Upload error:", uploadError)
      alert(`Failed to upload photo: ${uploadError.message}`)
      setUploading(false)
      return
    }

    const { data, error: insertError } = await supabaseBrowser
      .from("media")
      .insert({
        project_id: projectId,
        storage_path: filePath,
        file_name: compressionResult.file.name,
        mime_type: "image/jpeg",
        caption: caption || null,
        uploaded_by: user.id,
        visibility: "internal",
        related_entity_type: "project",
        latitude: location?.lat || null,
        longitude: location?.lng || null,
        captured_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (insertError) {
      console.error("Insert error:", insertError)
      alert(`Failed to save photo record: ${insertError.message}`)
    } else if (data) {
      const url = await getMediaUrl(data.storage_path)
      setSignedUrls((prev) => ({ ...prev, [data.id]: url }))
      setMedia((prev) => [data, ...prev])
      resetUploadForm()
    }

    setUploading(false)
  }

  function resetUploadForm() {
    setCompressionResult(null)
    setPreviewUrl(null)
    setCaption("")
    setShowUpload(false)
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (cameraInputRef.current) cameraInputRef.current.value = ""
  }

  async function toggleVisibility(mediaItem: Media) {
    const newVisibility = mediaItem.visibility === "client_visible" ? "internal" : "client_visible"

    const { error } = await supabaseBrowser
      .from("media")
      .update({ visibility: newVisibility })
      .eq("id", mediaItem.id)

    if (!error) {
      setMedia((prev) =>
        prev.map((m) =>
          m.id === mediaItem.id ? { ...m, visibility: newVisibility } : m
        )
      )
    }
  }

  async function deleteMedia(mediaItem: Media) {
    await supabaseBrowser.storage
      .from("project-media")
      .remove([mediaItem.storage_path])

    const { error } = await supabaseBrowser
      .from("media")
      .delete()
      .eq("id", mediaItem.id)

    if (!error) {
      setMedia((prev) => prev.filter((m) => m.id !== mediaItem.id))
      setSignedUrls((prev) => {
        const next = { ...prev }
        delete next[mediaItem.id]
        return next
      })
    }
    setDeleteTarget(null)
  }

  async function getMediaUrl(storagePath: string): Promise<string> {
    const { data, error } = await supabaseBrowser.storage
      .from("project-media")
      .createSignedUrl(storagePath, 3600)
    if (error || !data) return ""
    return data.signedUrl
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="aspect-square bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-bold">Photos</h2>
        <Button onClick={() => setShowUpload(true)} size="sm" className="sm:size-default">
          <IconUpload className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">Upload Photo</span>
          <span className="sm:hidden">Upload</span>
        </Button>
      </div>

      {/* Upload Form */}
      {showUpload && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Upload Photo</CardTitle>
            <Button variant="ghost" size="icon" onClick={resetUploadForm}>
              <IconX className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Hidden file inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleFileChange}
            />

            {/* Upload buttons - mobile optimized */}
            {!compressionResult && (
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={() => cameraInputRef.current?.click()}
                  className="h-24 sm:h-32 flex-col gap-2 border-dashed"
                >
                  <IconCamera className="h-8 w-8 text-muted-foreground" />
                  <span className="text-sm">Take Photo</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-24 sm:h-32 flex-col gap-2 border-dashed"
                >
                  <IconPhoto className="h-8 w-8 text-muted-foreground" />
                  <span className="text-sm">Choose from Gallery</span>
                </Button>
              </div>
            )}

            {/* Preview with compression info */}
            {compressionResult && previewUrl && (
              <div className="space-y-3">
                <div className="relative rounded-lg overflow-hidden bg-muted">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-full max-h-64 object-contain"
                  />
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute top-2 right-2 h-8 w-8"
                    onClick={resetUploadForm}
                  >
                    <IconX className="h-4 w-4" />
                  </Button>
                </div>

                {/* Compression stats */}
                <div className="flex items-center gap-2 p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <IconCheck className="h-4 w-4 text-green-600 shrink-0" />
                  <div className="text-xs flex-1">
                    <span className="font-medium">Compressed: </span>
                    <span className="text-muted-foreground line-through">
                      {formatFileSize(compressionResult.originalSize)}
                    </span>
                    <span className="text-green-600 font-medium ml-1">
                      {formatFileSize(compressionResult.compressedSize)}
                    </span>
                    <span className="text-green-600 ml-1">
                      (-{compressionResult.compressionRatio}%)
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Caption */}
            <div>
              <label className="text-sm font-medium mb-1 block">Caption</label>
              <Input
                placeholder="Optional caption"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </div>

            {/* Location */}
            <div className="flex items-center justify-between p-2 bg-muted rounded-lg">
              <div className="flex items-center gap-2 text-sm">
                <IconMapPin className="h-4 w-4 shrink-0" />
                {location ? (
                  <div className="min-w-0">
                    <span className="text-green-600 dark:text-green-400 block truncate">
                      {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Accuracy: ~{Math.round(location.accuracy)}m
                    </span>
                  </div>
                ) : locationError ? (
                  <span className="text-yellow-600 dark:text-yellow-400 text-xs truncate">
                    {locationError}
                  </span>
                ) : (
                  <span className="text-muted-foreground text-xs">Getting location...</span>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => getCurrentLocation(true)}
                disabled={locationLoading}
              >
                <IconRefresh className={`h-4 w-4 ${locationLoading ? "animate-spin" : ""}`} />
              </Button>
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={resetUploadForm} className="flex-1">
                Cancel
              </Button>
              <Button
                onClick={handleUpload}
                disabled={!compressionResult || uploading}
                className="flex-1"
              >
                {uploading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    Uploading...
                  </span>
                ) : (
                  "Upload Photo"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Photos Grid */}
      {media.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <IconPhoto className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No photos uploaded yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Document site progress with photos
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {media.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <div className="aspect-square relative bg-muted">
                <img
                  src={signedUrls[item.id] || ""}
                  alt={item.caption || item.file_name}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                {/* Action buttons - larger touch targets for mobile */}
                <div className="absolute top-2 right-2 flex gap-1">
                  <button
                    onClick={() => toggleVisibility(item)}
                    className="h-9 w-9 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors"
                  >
                    {item.visibility === "client_visible" ? (
                      <IconEye className="h-4 w-4 text-green-400" />
                    ) : (
                      <IconEyeOff className="h-4 w-4 text-white/70" />
                    )}
                  </button>
                  <button
                    onClick={() => setDeleteTarget(item)}
                    className="h-9 w-9 bg-black/50 hover:bg-red-600/80 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors"
                  >
                    <IconTrash className="h-4 w-4 text-white/70 group-hover:text-white" />
                  </button>
                </div>
                {/* Visibility badge */}
                <div className="absolute bottom-2 left-2">
                  <Badge
                    variant="secondary"
                    className={`text-xs backdrop-blur-sm ${
                      item.visibility === "client_visible"
                        ? "bg-green-500/80 text-white"
                        : "bg-black/50 text-white"
                    }`}
                  >
                    {item.visibility === "client_visible" ? "Client" : "Internal"}
                  </Badge>
                </div>
              </div>
              <CardContent className="p-2 sm:p-3">
                {item.caption && (
                  <p className="text-xs sm:text-sm font-medium truncate mb-1">{item.caption}</p>
                )}
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {item.latitude && item.longitude && (
                    <span className="flex items-center gap-1">
                      <IconMapPin className="h-3 w-3" />
                      <span className="hidden sm:inline">Geo-tagged</span>
                      <span className="sm:hidden">GPS</span>
                    </span>
                  )}
                  {item.captured_at && (
                    <span className="flex items-center gap-1">
                      <IconClock className="h-3 w-3" />
                      {new Date(item.captured_at).toLocaleDateString()}
                    </span>
                  )}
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
            <AlertDialogTitle>Delete Photo</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this photo from storage. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleteTarget && deleteMedia(deleteTarget)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
