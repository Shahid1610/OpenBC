"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { supabaseBrowser } from "@/lib/supabase/client"
import { useProjectChange } from "./hooks/use-project-change"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  IconCheckbox,
  IconAlertTriangle,
  IconCalendarEvent,
  IconProgress,
  IconClock,
  IconArrowRight,
  IconBuilding,
} from "@tabler/icons-react"
import type { Tables } from "@/types/database"

type Task = Tables<"tasks">
type Issue = Tables<"issues">
type SiteUpdate = Tables<"site_updates">
type Milestone = Tables<"milestones">
type Phase = Tables<"phases">

interface DashboardData {
  todayTasks: Task[]
  overdueTasks: Task[]
  openIssues: Issue[]
  recentSiteUpdates: SiteUpdate[]
  milestones: Milestone[]
  phases: Phase[]
  progressPercentage: number
}

export default function EngineerDashboard() {
  const router = useRouter()
  const [data, setData] = useState<DashboardData>({
    todayTasks: [],
    overdueTasks: [],
    openIssues: [],
    recentSiteUpdates: [],
    milestones: [],
    phases: [],
    progressPercentage: 0,
  })
  const [loading, setLoading] = useState(true)
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null)

  useEffect(() => {
    const projectId = localStorage.getItem("currentProjectId")
    if (projectId) {
      setCurrentProjectId(projectId)
      fetchDashboardData(projectId)
    } else {
      setLoading(false)
    }
  }, [])

  useProjectChange((projectId) => {
    if (projectId) {
      setCurrentProjectId(projectId)
      setLoading(true)
      fetchDashboardData(projectId)
    } else {
      setCurrentProjectId(null)
      setLoading(false)
    }
  })

  async function fetchDashboardData(projectId: string) {
    const today = new Date().toISOString().split("T")[0]

    const [tasksResult, issuesResult, updatesResult, milestonesResult, phasesResult, projectResult] =
      await Promise.all([
        supabaseBrowser
          .from("tasks")
          .select("*")
          .eq("project_id", projectId)
          .eq("assignee_id", (await supabaseBrowser.auth.getUser()).data.user?.id)
          .in("status", ["todo", "in_progress", "blocked"]),
        supabaseBrowser
          .from("issues")
          .select("*")
          .eq("project_id", projectId)
          .in("status", ["open", "in_progress"]),
        supabaseBrowser
          .from("site_updates")
          .select("*")
          .eq("project_id", projectId)
          .order("update_date", { ascending: false })
          .limit(5),
        supabaseBrowser
          .from("milestones")
          .select("*")
          .eq("project_id", projectId)
          .order("sequence"),
        supabaseBrowser
          .from("phases")
          .select("*")
          .eq("project_id", projectId)
          .order("sequence"),
        supabaseBrowser
          .from("projects")
          .select("progress_percentage")
          .eq("id", projectId)
          .single(),
      ])

    const allTasks = tasksResult.data || []
    const todayTasks = allTasks.filter((t) => {
      if (!t.due_date) return false
      return t.due_date === today
    })
    const overdueTasks = allTasks.filter((t) => {
      if (!t.due_date) return false
      return t.due_date < today && t.status !== "completed"
    })

    setData({
      todayTasks,
      overdueTasks,
      openIssues: issuesResult.data || [],
      recentSiteUpdates: updatesResult.data || [],
      milestones: milestonesResult.data || [],
      phases: phasesResult.data || [],
      progressPercentage: projectResult.data?.progress_percentage || 0,
    })
    setLoading(false)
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

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="grid gap-3 grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  if (!currentProjectId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <IconBuilding className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold mb-2">No Project Selected</h2>
        <p className="text-muted-foreground text-sm">
          Open the menu and select a project to get started.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Quick Stats - 2x2 grid on mobile, 4-col on desktop */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card className="touch-manipulation">
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                <IconCheckbox className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold">{data.todayTasks.length}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground">Today</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="touch-manipulation">
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <IconClock className="h-4 w-4 sm:h-5 sm:w-5 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold">{data.overdueTasks.length}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground">Overdue</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="touch-manipulation">
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg">
                <IconAlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-600 dark:text-yellow-400" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold">{data.openIssues.length}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground">Issues</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="touch-manipulation">
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="p-1.5 sm:p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                <IconProgress className="h-4 w-4 sm:h-5 sm:w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-bold">{data.progressPercentage}%</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground">Progress</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Action - Create Site Update */}
      <Button
        onClick={() => router.push("/dashboard/engineer/site-updates")}
        className="w-full h-12 sm:h-14 text-sm sm:text-base"
      >
        <IconCalendarEvent className="h-5 w-5 mr-2" />
        Create Site Update
      </Button>

      {/* Main Content Grid - single column on mobile */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Today's Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm sm:text-base">Today&apos;s Tasks</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/dashboard/engineer/tasks")}
              className="text-xs"
            >
              View All
              <IconArrowRight className="h-3 w-3 ml-1" />
            </Button>
          </CardHeader>
          <CardContent className="p-3 sm:p-4">
            {data.todayTasks.length === 0 ? (
              <p className="text-xs sm:text-sm text-muted-foreground text-center py-4">
                No tasks for today
              </p>
            ) : (
              <div className="space-y-2">
                {data.todayTasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2 sm:gap-3 p-2 rounded-lg hover:bg-muted/50"
                  >
                    <div className={`w-2 h-2 rounded-full shrink-0 ${getPriorityColor(task.priority)}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">{task.title}</p>
                      <p className="text-[10px] sm:text-xs text-muted-foreground">
                        {task.due_date ? new Date(task.due_date).toLocaleDateString() : "No due date"}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] sm:text-xs shrink-0">
                      {task.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Overdue Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm sm:text-base text-red-600 dark:text-red-400">
              Overdue
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/dashboard/engineer/tasks")}
              className="text-xs"
            >
              View All
              <IconArrowRight className="h-3 w-3 ml-1" />
            </Button>
          </CardHeader>
          <CardContent className="p-3 sm:p-4">
            {data.overdueTasks.length === 0 ? (
              <p className="text-xs sm:text-sm text-muted-foreground text-center py-4">
                No overdue tasks
              </p>
            ) : (
              <div className="space-y-2">
                {data.overdueTasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2 sm:gap-3 p-2 rounded-lg hover:bg-muted/50"
                  >
                    <div className={`w-2 h-2 rounded-full shrink-0 ${getPriorityColor(task.priority)}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">{task.title}</p>
                      <p className="text-[10px] sm:text-xs text-red-600 dark:text-red-400">
                        Due {task.due_date ? new Date(task.due_date).toLocaleDateString() : "Unknown"}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] sm:text-xs shrink-0">
                      {task.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Open Issues */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm sm:text-base">Open Issues</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/dashboard/engineer/issues")}
              className="text-xs"
            >
              View All
              <IconArrowRight className="h-3 w-3 ml-1" />
            </Button>
          </CardHeader>
          <CardContent className="p-3 sm:p-4">
            {data.openIssues.length === 0 ? (
              <p className="text-xs sm:text-sm text-muted-foreground text-center py-4">
                No open issues
              </p>
            ) : (
              <div className="space-y-2">
                {data.openIssues.slice(0, 4).map((issue) => (
                  <div
                    key={issue.id}
                    className="flex items-center gap-2 sm:gap-3 p-2 rounded-lg hover:bg-muted/50"
                  >
                    <div className={`w-2 h-2 rounded-full shrink-0 ${getPriorityColor(issue.priority)}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">{issue.title}</p>
                      <p className="text-[10px] sm:text-xs text-muted-foreground">
                        {issue.due_date ? `Due ${new Date(issue.due_date).toLocaleDateString()}` : "No due date"}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] sm:text-xs shrink-0">
                      {issue.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Site Updates */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm sm:text-base">Recent Updates</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/dashboard/engineer/site-updates")}
              className="text-xs"
            >
              View All
              <IconArrowRight className="h-3 w-3 ml-1" />
            </Button>
          </CardHeader>
          <CardContent className="p-3 sm:p-4">
            {data.recentSiteUpdates.length === 0 ? (
              <p className="text-xs sm:text-sm text-muted-foreground text-center py-4">
                No site updates yet
              </p>
            ) : (
              <div className="space-y-2">
                {data.recentSiteUpdates.slice(0, 4).map((update) => (
                  <div
                    key={update.id}
                    className="flex items-center gap-2 sm:gap-3 p-2 rounded-lg hover:bg-muted/50"
                  >
                    <div className={`w-2 h-2 rounded-full shrink-0 ${
                      update.status === "submitted" ? "bg-green-500" : "bg-gray-500"
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">
                        {update.summary || "Site Update"}
                      </p>
                      <p className="text-[10px] sm:text-xs text-muted-foreground">
                        {new Date(update.update_date).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] sm:text-xs shrink-0">
                      {update.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Progress Section */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm sm:text-base">Project Progress</CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-4">
          <div className="space-y-3 sm:space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium">Overall</span>
              <span className="text-xs sm:text-sm font-bold">{data.progressPercentage}%</span>
            </div>
            <Progress value={data.progressPercentage} className="h-2" />

            {data.phases.length > 0 && (
              <div className="mt-4 sm:mt-6 space-y-3 sm:space-y-4">
                <h4 className="text-xs sm:text-sm font-medium text-muted-foreground">Phases</h4>
                {data.phases.map((phase) => {
                  const phaseMilestones = data.milestones.filter(
                    (m) => m.phase_id === phase.id
                  )
                  const completedMilestones = phaseMilestones.filter(
                    (m) => m.status === "completed"
                  )
                  const phaseProgress = phaseMilestones.length > 0
                    ? Math.round((completedMilestones.length / phaseMilestones.length) * 100)
                    : 0

                  return (
                    <div key={phase.id} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm">{phase.name}</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground">
                          {completedMilestones.length}/{phaseMilestones.length}
                        </span>
                      </div>
                      <Progress value={phaseProgress} className="h-1.5" />
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
