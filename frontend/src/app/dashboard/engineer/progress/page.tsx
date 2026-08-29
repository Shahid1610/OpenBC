"use client"

import { useState, useEffect } from "react"
import { supabaseBrowser } from "@/lib/supabase/client"
import { useProjectChange } from "../hooks/use-project-change"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { IconProgress, IconCheck, IconClock, IconCalendarEvent } from "@tabler/icons-react"
import type { Tables } from "@/types/database"

type Milestone = Tables<"milestones">
type Phase = Tables<"phases">
type Project = Tables<"projects">

interface PhaseWithMilestones extends Phase {
  milestones: Milestone[]
}

export default function ProgressPage() {
  const [project, setProject] = useState<Project | null>(null)
  const [phases, setPhases] = useState<PhaseWithMilestones[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchProgressData()
  }, [])

  useProjectChange((projectId) => {
    if (projectId) {
      setLoading(true)
      setProject(null)
      setPhases([])
      fetchProgressData(projectId)
    } else {
      setLoading(false)
    }
  })

  async function fetchProgressData(projectIdOverride?: string) {
    const projectId = projectIdOverride || localStorage.getItem("currentProjectId")
    if (!projectId) {
      setLoading(false)
      return
    }

    const [projectResult, phasesResult, milestonesResult] = await Promise.all([
      supabaseBrowser
        .from("projects")
        .select("*")
        .eq("id", projectId)
        .single(),
      supabaseBrowser
        .from("phases")
        .select("*")
        .eq("project_id", projectId)
        .order("sequence"),
      supabaseBrowser
        .from("milestones")
        .select("*")
        .eq("project_id", projectId)
        .order("sequence"),
    ])

    if (projectResult.data) {
      setProject(projectResult.data)
    }

    if (phasesResult.data && milestonesResult.data) {
      const phasesWithMilestones: PhaseWithMilestones[] = phasesResult.data.map((phase) => ({
        ...phase,
        milestones: milestonesResult.data.filter((m) => m.phase_id === phase.id),
      }))
      setPhases(phasesWithMilestones)
    }

    setLoading(false)
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
      case "in_progress": return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
      case "not_started": return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case "completed": return <IconCheck className="h-4 w-4" />
      case "in_progress": return <IconProgress className="h-4 w-4" />
      case "not_started": return <IconClock className="h-4 w-4" />
      default: return <IconClock className="h-4 w-4" />
    }
  }

  function calculatePhaseProgress(phase: PhaseWithMilestones) {
    if (phase.milestones.length === 0) return 0
    const totalProgress = phase.milestones.reduce((sum, m) => sum + m.progress, 0)
    return Math.round(totalProgress / phase.milestones.length)
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="h-32 bg-muted animate-pulse rounded-lg" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <IconProgress className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold mb-2">No Project Selected</h2>
        <p className="text-muted-foreground">
          Select a project from the sidebar to view progress.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Progress & Milestones</h2>
      </div>

      {/* Overall Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Overall Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-2">
            <span className="text-3xl font-bold">{project.progress_percentage}%</span>
            <Badge className={getStatusColor(project.status)}>
              {project.status.replace("_", " ")}
            </Badge>
          </div>
          <Progress value={project.progress_percentage} className="h-3" />
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 text-sm">
            <div>
              <p className="text-muted-foreground">Start Date</p>
              <p className="font-medium">
                {project.start_date
                  ? new Date(project.start_date).toLocaleDateString()
                  : "Not set"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Target Completion</p>
              <p className="font-medium">
                {project.target_completion_date
                  ? new Date(project.target_completion_date).toLocaleDateString()
                  : "Not set"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Total Phases</p>
              <p className="font-medium">{phases.length}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Total Milestones</p>
              <p className="font-medium">
                {phases.reduce((sum, p) => sum + p.milestones.length, 0)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Phases */}
      {phases.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <IconProgress className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No phases defined yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Phases and milestones will appear here once created
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {phases.map((phase) => {
            const phaseProgress = calculatePhaseProgress(phase)
            const completedMilestones = phase.milestones.filter(
              (m) => m.status === "completed"
            ).length

            return (
              <Card key={phase.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{phase.name}</CardTitle>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        {completedMilestones}/{phase.milestones.length} milestones
                      </span>
                      <Badge className={getStatusColor(phaseProgress === 100 ? "completed" : "in_progress")}>
                        {phaseProgress}%
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {phase.description && (
                    <p className="text-sm text-muted-foreground mb-4">
                      {phase.description}
                    </p>
                  )}

                  <Progress value={phaseProgress} className="h-2 mb-4" />

                  {phase.milestones.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No milestones in this phase
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {phase.milestones.map((milestone) => (
                        <div
                          key={milestone.id}
                          className="flex items-center gap-4 p-3 rounded-lg border"
                        >
                          <div className="shrink-0">
                            {getStatusIcon(milestone.status)}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium text-sm">{milestone.name}</h4>
                              <Badge className={getStatusColor(milestone.status)}>
                                {milestone.status.replace("_", " ")}
                              </Badge>
                            </div>
                            {milestone.description && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                                {milestone.description}
                              </p>
                            )}
                            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                              {milestone.target_date && (
                                <span className="flex items-center gap-1">
                                  <IconCalendarEvent className="h-3 w-3" />
                                  Target: {new Date(milestone.target_date).toLocaleDateString()}
                                </span>
                              )}
                              {milestone.completion_date && (
                                <span className="flex items-center gap-1 text-green-600">
                                  <IconCheck className="h-3 w-3" />
                                  Completed: {new Date(milestone.completion_date).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <span className="text-lg font-bold">{milestone.progress}%</span>
                            <Progress value={milestone.progress} className="h-1 mt-1 w-16" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
