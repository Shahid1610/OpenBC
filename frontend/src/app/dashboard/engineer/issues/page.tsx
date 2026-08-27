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
  IconAlertTriangle,
  IconX,
  IconEye,
  IconEyeOff,
} from "@tabler/icons-react"
import type { Tables } from "@/types/database"

type Issue = Tables<"issues">
type IssueFilter = "all" | "open" | "in_progress" | "resolved" | "closed"

interface IssueFormData {
  title: string
  description: string
  priority: "low" | "medium" | "high" | "urgent"
  due_date: string
  client_visible: boolean
}

const defaultFormData: IssueFormData = {
  title: "",
  description: "",
  priority: "medium",
  due_date: "",
  client_visible: false,
}

export default function IssuesPage() {
  const [issues, setIssues] = useState<Issue[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<IssueFilter>("all")
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState<IssueFormData>(defaultFormData)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchIssues()
  }, [])

  useProjectChange((projectId) => {
    if (projectId) {
      setLoading(true)
      setIssues([])
      fetchIssues(projectId)
    } else {
      setLoading(false)
      setIssues([])
    }
  })

  async function fetchIssues(projectIdOverride?: string) {
    const projectId = projectIdOverride || localStorage.getItem("currentProjectId")
    if (!projectId) {
      setLoading(false)
      return
    }

    const { data, error } = await supabaseBrowser
      .from("issues")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })

    if (!error && data) {
      setIssues(data)
    }
    setLoading(false)
  }

  async function handleCreateIssue() {
    const projectId = localStorage.getItem("currentProjectId")
    if (!projectId || !formData.title.trim()) return

    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) return

    setSubmitting(true)

    const { data, error } = await supabaseBrowser
      .from("issues")
      .insert({
        project_id: projectId,
        title: formData.title,
        description: formData.description || null,
        priority: formData.priority,
        due_date: formData.due_date || null,
        client_visible: formData.client_visible,
        reporter_id: user.id,
        status: "open",
      })
      .select()
      .single()

    if (error) {
      console.error("Insert error:", error)
      alert(`Failed to create issue: ${error.message}`)
    } else if (data) {
      setIssues((prev) => [data, ...prev])
      setFormData(defaultFormData)
      setShowForm(false)
    }

    setSubmitting(false)
  }

  async function updateIssueStatus(issueId: string, newStatus: Issue["status"]) {
    const { error } = await supabaseBrowser
      .from("issues")
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq("id", issueId)

    if (!error) {
      setIssues((prev) =>
        prev.map((i) =>
          i.id === issueId ? { ...i, status: newStatus, updated_at: new Date().toISOString() } : i
        )
      )
    }
  }

  function getPriorityColor(priority: string) {
    switch (priority) {
      case "urgent": return "bg-red-500"
      case "high": return "bg-orange-500"
      case "medium": return "bg-yellow-500"
      case "low": return "bg-green-500"
      default: return "bg-gray-500"
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "open": return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
      case "in_progress": return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
      case "resolved": return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
      case "closed": return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  function getNextStatus(currentStatus: Issue["status"]): Issue["status"] | null {
    switch (currentStatus) {
      case "open": return "in_progress"
      case "in_progress": return "resolved"
      default: return null
    }
  }

  function getActionLabel(status: Issue["status"]): string {
    switch (status) {
      case "open": return "Start"
      case "in_progress": return "Resolve"
      default: return ""
    }
  }

  const filteredIssues = issues.filter((issue) => {
    if (filter === "all") return true
    return issue.status === filter
  })

  const issueCounts = {
    all: issues.length,
    open: issues.filter((i) => i.status === "open").length,
    in_progress: issues.filter((i) => i.status === "in_progress").length,
    resolved: issues.filter((i) => i.status === "resolved").length,
    closed: issues.filter((i) => i.status === "closed").length,
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-32 bg-muted animate-pulse rounded" />
        <div className="flex gap-2 overflow-x-auto pb-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-8 w-20 bg-muted animate-pulse rounded shrink-0" />
          ))}
        </div>
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-bold">Issues</h2>
        <Button onClick={() => setShowForm(true)} size="sm" className="sm:size-default">
          <IconPlus className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">Report Issue</span>
          <span className="sm:hidden">Report</span>
        </Button>
      </div>

      {/* New Issue Form */}
      {showForm && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-base">Report Issue</CardTitle>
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
            <div>
              <label className="text-xs sm:text-sm font-medium mb-1 block">Title *</label>
              <Input
                placeholder="Brief description"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
              />
            </div>

            <div>
              <label className="text-xs sm:text-sm font-medium mb-1 block">Description</label>
              <textarea
                className="w-full rounded-md border bg-background px-3 py-2 text-sm min-h-[60px] sm:min-h-[80px] focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Detailed description..."
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs sm:text-sm font-medium mb-1 block">Priority</label>
                <select
                  value={formData.priority}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      priority: e.target.value as IssueFormData["priority"],
                    })
                  }
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="text-xs sm:text-sm font-medium mb-1 block">Due Date</label>
                <Input
                  type="date"
                  value={formData.due_date}
                  onChange={(e) =>
                    setFormData({ ...formData, due_date: e.target.value })
                  }
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setFormData({ ...formData, client_visible: !formData.client_visible })
              }
              className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {formData.client_visible ? (
                <IconEye className="h-4 w-4 text-green-600" />
              ) : (
                <IconEyeOff className="h-4 w-4" />
              )}
              {formData.client_visible ? "Client Visible" : "Internal Only (default)"}
            </button>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowForm(false)
                  setFormData(defaultFormData)
                }}
                className="order-2 sm:order-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateIssue}
                disabled={!formData.title.trim() || submitting}
                className="order-1 sm:order-2"
              >
                {submitting ? "Creating..." : "Create Issue"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-hide">
        {(["all", "open", "in_progress", "resolved", "closed"] as IssueFilter[]).map(
          (filterOption) => (
            <Button
              key={filterOption}
              variant={filter === filterOption ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter(filterOption)}
              className="gap-1.5 shrink-0"
            >
              {filterOption === "all" ? "All" : filterOption.replace("_", " ")}
              <Badge variant="secondary" className="ml-1 px-1.5 py-0.5 text-[10px]">
                {issueCounts[filterOption]}
              </Badge>
            </Button>
          )
        )}
      </div>

      {/* Issues List */}
      {filteredIssues.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <IconAlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">
              {filter === "all" ? "No issues reported" : `No ${filter.replace("_", " ")} issues`}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2 sm:space-y-3">
          {filteredIssues.map((issue) => {
            const nextStatus = getNextStatus(issue.status)

            return (
              <Card key={issue.id}>
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-start gap-2 sm:gap-4">
                    <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${getPriorityColor(issue.priority)}`} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-medium truncate">{issue.title}</h3>
                        {issue.client_visible ? (
                          <IconEye className="h-3.5 w-3.5 text-green-600 shrink-0" />
                        ) : (
                          <IconEyeOff className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        )}
                      </div>
                      {issue.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                          {issue.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-2">
                        <Badge className={`${getStatusColor(issue.status)} text-[10px] sm:text-xs`}>
                          {issue.status.replace("_", " ")}
                        </Badge>

                        <Badge variant="outline" className={`${getPriorityColor(issue.priority)} text-white text-[10px] sm:text-xs`}>
                          {issue.priority}
                        </Badge>

                        {issue.due_date && (
                          <span className="text-[10px] sm:text-xs text-muted-foreground">
                            Due: {new Date(issue.due_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {nextStatus && (
                      <Button
                        size="sm"
                        onClick={() => updateIssueStatus(issue.id, nextStatus)}
                        className="shrink-0 h-9 px-3"
                      >
                        {getActionLabel(issue.status)}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
