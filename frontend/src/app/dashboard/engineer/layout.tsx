"use client"

import { useState, useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { supabaseBrowser } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  IconLayoutDashboard,
  IconCheckbox,
  IconCalendarEvent,
  IconAlertTriangle,
  IconPhoto,
  IconProgress,
  IconFile,
  IconBell,
  IconMenu,
  IconX,
  IconBuilding,
  IconLogout,
  IconChevronDown,
} from "@tabler/icons-react"
import type { Tables } from "@/types/database"

type Project = Tables<"projects">

interface EngineerLayoutProps {
  children: React.ReactNode
}

const navItems = [
  { href: "/dashboard/engineer", label: "Today", icon: IconLayoutDashboard },
  { href: "/dashboard/engineer/tasks", label: "Tasks", icon: IconCheckbox },
  { href: "/dashboard/engineer/site-updates", label: "Updates", icon: IconCalendarEvent },
  { href: "/dashboard/engineer/issues", label: "Issues", icon: IconAlertTriangle },
  { href: "/dashboard/engineer/photos", label: "Photos", icon: IconPhoto },
]

const secondaryNavItems = [
  { href: "/dashboard/engineer/progress", label: "Progress", icon: IconProgress },
  { href: "/dashboard/engineer/documents", label: "Documents", icon: IconFile },
  { href: "/dashboard/engineer/notifications", label: "Notifications", icon: IconBell },
]

export default function EngineerLayout({ children }: EngineerLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [projects, setProjects] = useState<Project[]>([])
  const [currentProject, setCurrentProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchProjects()
  }, [])

  async function fetchProjects() {
    const { data: { user } } = await supabaseBrowser.auth.getUser()
    if (!user) return

    const { data: membership } = await supabaseBrowser
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .single()

    if (!membership) return

    const { data: projectMembers } = await supabaseBrowser
      .from("project_members")
      .select("project_id, projects(*)")
      .eq("user_id", user.id)
      .eq("status", "active")

    if (projectMembers) {
      const projectList = projectMembers
        .map((pm) => (Array.isArray(pm.projects) ? pm.projects[0] : pm.projects) as Project)
        .filter(Boolean)
      setProjects(projectList)
      if (projectList.length > 0) {
        const savedProjectId = localStorage.getItem("currentProjectId")
        const savedProject = projectList.find((p) => p.id === savedProjectId)
        const resolved = savedProject || projectList[0]
        setCurrentProject(resolved)
        localStorage.setItem("currentProjectId", resolved.id)
        // Dispatch so pages re-render with the resolved project immediately,
        // even on fresh sign-in / initial mount (before pages' own effect runs).
        window.dispatchEvent(
          new CustomEvent("project-changed", { detail: { projectId: resolved.id } })
        )
      } else {
        setCurrentProject(null)
        localStorage.removeItem("currentProjectId")
        window.dispatchEvent(
          new CustomEvent("project-changed", { detail: { projectId: null } })
        )
      }
    }
    setLoading(false)
  }

  function handleProjectChange(project: Project) {
    setCurrentProject(project)
    localStorage.setItem("currentProjectId", project.id)
    setSidebarOpen(false)
    window.dispatchEvent(new CustomEvent("project-changed", { detail: { projectId: project.id } }))
  }

  async function handleSignOut() {
    await supabaseBrowser.auth.signOut()
    localStorage.removeItem("currentProjectId")
    router.push("/login")
  }

  function isActive(href: string) {
    if (href === "/dashboard/engineer") {
      return pathname === "/dashboard/engineer"
    }
    return pathname.startsWith(href)
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black">
      {/* Mobile header - compact */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b bg-white px-3 py-2.5 dark:bg-zinc-900 dark:border-zinc-800 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(true)}
          className="h-9 w-9"
        >
          <IconMenu className="h-5 w-5" />
        </Button>

        {/* Project selector inline on mobile */}
        {projects.length > 1 ? (
          <button
            onClick={() => setSidebarOpen(true)}
            className="flex items-center gap-1 text-sm font-semibold truncate max-w-[200px]"
          >
            {currentProject?.name || "Select Project"}
            <IconChevronDown className="h-4 w-4 shrink-0" />
          </button>
        ) : (
          <h1 className="text-sm font-semibold truncate">
            {currentProject?.name || "Field Engineer"}
          </h1>
        )}

        <Button variant="ghost" size="icon" onClick={handleSignOut} className="h-9 w-9">
          <IconLogout className="h-5 w-5" />
        </Button>
      </header>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-72 bg-white border-r dark:bg-zinc-900 dark:border-zinc-800
          transform transition-transform duration-200 ease-in-out
          lg:translate-x-0 lg:w-64
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Sidebar header */}
          <div className="flex items-center justify-between border-b px-4 py-4 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <IconBuilding className="h-5 w-5 text-muted-foreground" />
              <span className="font-semibold text-sm">Field Engineer</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden"
            >
              <IconX className="h-5 w-5" />
            </Button>
          </div>

          {/* Project selector */}
          <div className="border-b px-4 py-3 dark:border-zinc-800">
            <label className="text-xs font-medium text-muted-foreground mb-2 block">
              Current Project
            </label>
            {loading ? (
              <div className="h-9 bg-muted animate-pulse rounded" />
            ) : projects.length === 0 ? (
              <p className="text-xs text-muted-foreground">No projects assigned</p>
            ) : (
              <select
                value={currentProject?.id || ""}
                onChange={(e) => {
                  const project = projects.find((p) => p.id === e.target.value)
                  if (project) handleProjectChange(project)
                }}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Primary Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <p className="text-xs font-medium text-muted-foreground px-3 mb-2">MAIN</p>
            <ul className="space-y-1">
              {navItems.map((item) => {
                const active = isActive(item.href)
                return (
                  <li key={item.href}>
                    <Button
                      variant={active ? "secondary" : "ghost"}
                      className="w-full justify-start gap-3 h-11"
                      onClick={() => {
                        router.push(item.href)
                        setSidebarOpen(false)
                      }}
                    >
                      <item.icon className="h-5 w-5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Button>
                  </li>
                )
              })}
            </ul>

            {/* Secondary Navigation */}
            <p className="text-xs font-medium text-muted-foreground px-3 mt-6 mb-2">MORE</p>
            <ul className="space-y-1">
              {secondaryNavItems.map((item) => {
                const active = isActive(item.href)
                return (
                  <li key={item.href}>
                    <Button
                      variant={active ? "secondary" : "ghost"}
                      className="w-full justify-start gap-3 h-11"
                      onClick={() => {
                        router.push(item.href)
                        setSidebarOpen(false)
                      }}
                    >
                      <item.icon className="h-5 w-5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Button>
                  </li>
                )
              })}
            </ul>
          </nav>

          {/* Sidebar footer */}
          <div className="border-t px-4 py-4 dark:border-zinc-800">
            <Button
              variant="ghost"
              className="w-full justify-start gap-3"
              onClick={handleSignOut}
            >
              <IconLogout className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="lg:pl-64 min-h-screen pb-20 lg:pb-0">
        {/* Desktop header */}
        <div className="hidden lg:flex items-center justify-between border-b bg-white px-6 py-3 dark:bg-zinc-900 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold">Field Engineer Dashboard</h1>
            {currentProject && (
              <Badge variant="secondary">{currentProject.name}</Badge>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={handleSignOut}>
            Sign Out
          </Button>
        </div>
        <div className="p-3 sm:p-4 lg:p-6">
          {children}
        </div>
      </main>

      {/* Mobile bottom navigation - thumb-friendly */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t dark:bg-zinc-900 dark:border-zinc-800 lg:hidden safe-area-inset-bottom">
        <div className="flex items-center justify-around px-2 py-1">
          {navItems.map((item) => {
            const active = isActive(item.href)
            return (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                className={`
                  flex flex-col items-center justify-center gap-0.5 py-2 px-3 rounded-lg min-w-[56px]
                  transition-colors
                  ${active
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-muted-foreground hover:text-foreground"
                  }
                `}
              >
                <item.icon className="h-5 w-5" />
                <span className="text-[10px] font-medium">{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
