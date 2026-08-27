"use client"

import { useState, useEffect } from "react"
import { supabaseBrowser } from "@/lib/supabase/client"
import { useProjectChange } from "../hooks/use-project-change"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  IconPlus,
  IconSend,
  IconNote,
  IconCalendarEvent,
  IconX,
} from "@tabler/icons-react"
import type { Tables } from "@/types/database"

type SiteUpdate = Tables<"site_updates">

interface SiteUpdateFormData {
  update_date: string
  summary: string
  work_completed: string
  work_in_progress: string
  issues_text: string
  delays: string
  weather: string
  worker_count: number | null
}

const defaultFormData: SiteUpdateFormData = {
  update_date: new Date().toISOString().split("T")[0],
  summary: "",
  work_completed: "",
  work_in_progress: "",
  issues_text: "",
  delays: "",
  weather: "",
  worker_count: null,
}

export default function SiteUpdatesPage() {
  const [updates, setUpdates] = useState<SiteUpdate[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState<SiteUpdateFormData>(defaultFormData)
  const [submitting, setSubmitting] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)

  useEffect(() => {
    fetchUpdates()
  }, [])

  useProjectChange((projectId) => {
    if (projectId) {
      setLoading(true)
      setUpdates([])
      fetchUpdates(projectId)
    } else {
      setLoading(false)
      setUpdates([])
    }
  })

  async function fetchUpdates(projectIdOverride?: string) {
    const projectId = projectIdOverride || localStorage.getItem("currentProjectId")
    if (!projectId) {
      setLoading(false)
      return
    }

    const { data, error } = await supabaseBrowser
      .from("site_updates")
      .select("*")
      .eq("project_id", projectId)
      .order("update_date", { ascending: false })

    if (!error && data) {
      setUpdates(data)
    }
    setLoading(false)
  }

  async function handleSubmit(status: "draft" | "submitted") {
    const projectId = localStorage.getItem("currentProjectId")
    if (!projectId) return

    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) return

    if (status === "submitted") setSubmitting(true)
    else setSavingDraft(true)

    const { data, error } = await supabaseBrowser
      .from("site_updates")
      .insert({
        project_id: projectId,
        author_id: user.id,
        update_date: formData.update_date,
        summary: formData.summary || null,
        work_completed: formData.work_completed || null,
        work_in_progress: formData.work_in_progress || null,
        issues_text: formData.issues_text || null,
        delays: formData.delays || null,
        weather: formData.weather || null,
        worker_count: formData.worker_count,
        status,
        submitted_at: status === "submitted" ? new Date().toISOString() : null,
      })
      .select()
      .single()

    if (error) {
      console.error("Insert error:", error)
      alert(`Failed to save site update: ${error.message}`)
    } else if (data) {
      setUpdates((prev) => [data, ...prev])
      setFormData(defaultFormData)
      setShowForm(false)
    }

    setSubmitting(false)
    setSavingDraft(false)
  }

  function getStatusBadge(status: string) {
    if (status === "submitted") {
      return (
        <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 text-[10px] sm:text-xs">
          <IconSend className="h-3 w-3 mr-1" />
          Submitted
        </Badge>
      )
    }
    return (
      <Badge variant="outline" className="text-[10px] sm:text-xs">
        <IconNote className="h-3 w-3 mr-1" />
        Draft
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 bg-muted animate-pulse rounded" />
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-bold">Site Updates</h2>
        <Button onClick={() => setShowForm(true)} size="sm" className="sm:size-default">
          <IconPlus className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">New Update</span>
          <span className="sm:hidden">New</span>
        </Button>
      </div>

      {/* New Update Form */}
      {showForm && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Create Site Update</CardTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setShowForm(false)
                setFormData(defaultFormData)
              }}
            >
              <IconX className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs sm:text-sm font-medium mb-1 block">Date</label>
                <Input
                  type="date"
                  value={formData.update_date}
                  onChange={(e) =>
                    setFormData({ ...formData, update_date: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-xs sm:text-sm font-medium mb-1 block">Weather</label>
                <Input
                  placeholder="e.g., Sunny, 32°C"
                  value={formData.weather}
                  onChange={(e) =>
                    setFormData({ ...formData, weather: e.target.value })
                  }
                />
              </div>
            </div>

            <div>
              <label className="text-xs sm:text-sm font-medium mb-1 block">Summary</label>
              <textarea
                className="w-full rounded-md border bg-background px-3 py-2 text-sm min-h-[60px] sm:min-h-[80px] focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Brief summary of today's work..."
                value={formData.summary}
                onChange={(e) =>
                  setFormData({ ...formData, summary: e.target.value })
                }
              />
            </div>

            <div>
              <label className="text-xs sm:text-sm font-medium mb-1 block">Work Completed</label>
              <textarea
                className="w-full rounded-md border bg-background px-3 py-2 text-sm min-h-[60px] sm:min-h-[80px] focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="What was completed today..."
                value={formData.work_completed}
                onChange={(e) =>
                  setFormData({ ...formData, work_completed: e.target.value })
                }
              />
            </div>

            <div>
              <label className="text-xs sm:text-sm font-medium mb-1 block">Work in Progress</label>
              <textarea
                className="w-full rounded-md border bg-background px-3 py-2 text-sm min-h-[60px] sm:min-h-[80px] focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="What's currently in progress..."
                value={formData.work_in_progress}
                onChange={(e) =>
                  setFormData({ ...formData, work_in_progress: e.target.value })
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs sm:text-sm font-medium mb-1 block">Issues</label>
                <textarea
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm min-h-[50px] sm:min-h-[60px] focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Any issues..."
                  value={formData.issues_text}
                  onChange={(e) =>
                    setFormData({ ...formData, issues_text: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-xs sm:text-sm font-medium mb-1 block">Delays</label>
                <textarea
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm min-h-[50px] sm:min-h-[60px] focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Any delays..."
                  value={formData.delays}
                  onChange={(e) =>
                    setFormData({ ...formData, delays: e.target.value })
                  }
                />
              </div>
            </div>

            <div>
              <label className="text-xs sm:text-sm font-medium mb-1 block">Worker Count</label>
              <Input
                type="number"
                placeholder="Workers on site"
                value={formData.worker_count ?? ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    worker_count: e.target.value ? parseInt(e.target.value) : null,
                  })
                }
                className="max-w-[160px]"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => handleSubmit("draft")}
                disabled={savingDraft || submitting}
                className="order-2 sm:order-1"
              >
                {savingDraft ? "Saving..." : "Save Draft"}
              </Button>
              <Button
                onClick={() => handleSubmit("submitted")}
                disabled={savingDraft || submitting}
                className="order-1 sm:order-2"
              >
                {submitting ? "Submitting..." : "Submit & Publish"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Updates List */}
      {updates.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <IconCalendarEvent className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No site updates yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Create your first daily site update
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {updates.map((update) => (
            <Card key={update.id}>
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <h3 className="text-sm font-medium truncate">
                        {update.summary || "Site Update"}
                      </h3>
                      {getStatusBadge(update.status)}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
                      <IconCalendarEvent className="h-3.5 w-3.5 shrink-0" />
                      <span>{new Date(update.update_date).toLocaleDateString()}</span>
                      {update.weather && (
                        <>
                          <span>·</span>
                          <span>{update.weather}</span>
                        </>
                      )}
                      {update.worker_count !== null && (
                        <>
                          <span>·</span>
                          <span>{update.worker_count} workers</span>
                        </>
                      )}
                    </div>

                    {update.work_completed && (
                      <div className="mb-1.5">
                        <p className="text-[10px] sm:text-xs font-medium text-muted-foreground">
                          Completed
                        </p>
                        <p className="text-xs sm:text-sm">{update.work_completed}</p>
                      </div>
                    )}

                    {update.work_in_progress && (
                      <div className="mb-1.5">
                        <p className="text-[10px] sm:text-xs font-medium text-muted-foreground">
                          In Progress
                        </p>
                        <p className="text-xs sm:text-sm">{update.work_in_progress}</p>
                      </div>
                    )}

                    {update.issues_text && (
                      <p className="text-xs sm:text-sm text-yellow-600 dark:text-yellow-400">
                        Issues: {update.issues_text}
                      </p>
                    )}

                    {update.delays && (
                      <p className="text-xs sm:text-sm text-red-600 dark:text-red-400">
                        Delays: {update.delays}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
