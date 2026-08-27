"use client"

import { useState, useEffect } from "react"
import { supabaseBrowser } from "@/lib/supabase/client"
import { useProjectChange } from "../hooks/use-project-change"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  IconCheck,
  IconClock,
  IconAlertTriangle,
  IconBan,
} from "@tabler/icons-react"
import type { Tables } from "@/types/database"

type Task = Tables<"tasks">
type TaskFilter = "all" | "todo" | "in_progress" | "blocked" | "completed"

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<TaskFilter>("all")
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null)

  useEffect(() => {
    fetchTasks()
  }, [])

  useProjectChange((projectId) => {
    if (projectId) {
      setLoading(true)
      setTasks([])
      fetchTasks(projectId)
    } else {
      setLoading(false)
      setTasks([])
    }
  })

  async function fetchTasks(projectIdOverride?: string) {
    const projectId = projectIdOverride || localStorage.getItem("currentProjectId")
    if (!projectId) {
      setLoading(false)
      return
    }

    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) return

    const { data, error } = await supabaseBrowser
      .from("tasks")
      .select("*")
      .eq("project_id", projectId)
      .eq("assignee_id", user.id)
      .order("due_date", { ascending: true })

    if (!error && data) {
      setTasks(data)
    }
    setLoading(false)
  }

  async function updateTaskStatus(taskId: string, newStatus: Task["status"]) {
    setUpdatingTaskId(taskId)
    const { error } = await supabaseBrowser
      .from("tasks")
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq("id", taskId)

    if (!error) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, status: newStatus, updated_at: new Date().toISOString() } : t
        )
      )
    }
    setUpdatingTaskId(null)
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

  function getStatusIcon(status: string) {
    switch (status) {
      case "todo": return <IconClock className="h-3.5 w-3.5" />
      case "in_progress": return <IconAlertTriangle className="h-3.5 w-3.5" />
      case "blocked": return <IconBan className="h-3.5 w-3.5" />
      case "completed": return <IconCheck className="h-3.5 w-3.5" />
      default: return <IconClock className="h-3.5 w-3.5" />
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "in_progress": return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
      case "blocked": return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
      case "completed": return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
      case "todo": return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  function getNextStatus(currentStatus: Task["status"]): Task["status"] | null {
    switch (currentStatus) {
      case "todo": return "in_progress"
      case "in_progress": return "completed"
      case "blocked": return "in_progress"
      default: return null
    }
  }

  function getActionLabel(status: Task["status"]): string {
    switch (status) {
      case "todo": return "Start"
      case "in_progress": return "Complete"
      case "blocked": return "Unblock"
      default: return ""
    }
  }

  const filteredTasks = tasks.filter((task) => {
    if (filter === "all") return true
    return task.status === filter
  })

  const taskCounts = {
    all: tasks.length,
    todo: tasks.filter((t) => t.status === "todo").length,
    in_progress: tasks.filter((t) => t.status === "in_progress").length,
    blocked: tasks.filter((t) => t.status === "blocked").length,
    completed: tasks.filter((t) => t.status === "completed").length,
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
      <h2 className="text-xl sm:text-2xl font-bold">Tasks</h2>

      {/* Filter Tabs - horizontally scrollable on mobile */}
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-hide">
        {(["all", "todo", "in_progress", "blocked", "completed"] as TaskFilter[]).map(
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
                {taskCounts[filterOption]}
              </Badge>
            </Button>
          )
        )}
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <IconCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">
              {filter === "all" ? "No tasks assigned to you" : `No ${filter.replace("_", " ")} tasks`}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2 sm:space-y-3">
          {filteredTasks.map((task) => {
            const nextStatus = getNextStatus(task.status)
            const isOverdue =
              task.due_date && new Date(task.due_date) < new Date() && task.status !== "completed"

            return (
              <Card key={task.id} className={isOverdue ? "border-red-200 dark:border-red-800" : ""}>
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-start gap-2 sm:gap-4">
                    <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${getPriorityColor(task.priority)}`} />

                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium truncate">{task.title}</h3>
                      {task.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-2">
                        <Badge className={`${getStatusColor(task.status)} text-[10px] sm:text-xs`}>
                          {getStatusIcon(task.status)}
                          <span className="ml-1">{task.status.replace("_", " ")}</span>
                        </Badge>

                        <Badge variant="outline" className={`${getPriorityColor(task.priority)} text-white text-[10px] sm:text-xs`}>
                          {task.priority}
                        </Badge>

                        {task.due_date && (
                          <span className={`text-[10px] sm:text-xs ${isOverdue ? "text-red-600 font-medium" : "text-muted-foreground"}`}>
                            Due: {new Date(task.due_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {nextStatus && (
                      <Button
                        size="sm"
                        onClick={() => updateTaskStatus(task.id, nextStatus)}
                        disabled={updatingTaskId === task.id}
                        className="shrink-0 h-9 px-3"
                      >
                        {updatingTaskId === task.id ? (
                          <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                          getActionLabel(task.status)
                        )}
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
