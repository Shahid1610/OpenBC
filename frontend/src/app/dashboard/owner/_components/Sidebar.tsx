"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"

import { supabaseBrowser } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { type EnabledModule } from "@/lib/server/modules/registry"

import {
  type Icon as TablerIcon,
  IconLayoutDashboard,
  IconUsers,
  IconSettings,
  IconShieldCheck,
  IconBell,
  IconIdBadge,
  IconMenu,
  IconX,
  IconBuilding,
  IconLogout,
  IconCheckbox,
  IconCalendarEvent,
  IconAlertTriangle,
  IconPhoto,
  IconFile,
  IconScale,
  IconBallpen,
  IconArrowLeftRight,
  IconBuildingFactory,
  IconBox,
  IconCalendarStats,
  IconGauge,
  IconCalculator,
  IconCash,
  IconArrowLeft,
  IconChevronDown,
  IconChevronRight,
} from "@tabler/icons-react"

interface CommonLink {
  label: string
  href: string
  icon: TablerIcon
}

const commonLinks: CommonLink[] = [
  {
    label: "Projects",
    href: "/dashboard/owner/projects",
    icon: IconLayoutDashboard,
  },
  {
    label: "Clients",
    href: "/dashboard/owner/clients",
    icon: IconUsers,
  },
  {
    label: "Estimates",
    href: "/dashboard/owner/estimation",
    icon: IconBallpen,
  },
  {
    label: "Labour Attendance",
    href: "/dashboard/owner/attendance",
    icon: IconCalendarStats,
  },
  {
    label: "Vendors",
    href: "/dashboard/owner/vendors",
    icon: IconBuilding,
  },
  {
    label: "Company Accounts",
    href: "/dashboard/owner/company-accounts",
    icon: IconCalculator,
  },
  {
    label: "Audit Logs",
    href: "/dashboard/owner/audit",
    icon: IconShieldCheck,
  },
  {
    label: "Settings",
    href: "/dashboard/owner/settings",
    icon: IconSettings,
  },
  {
    label: "Notifications",
    href: "/dashboard/owner/notifications",
    icon: IconBell,
  },
]

const commonGroups: {
  label: string
  icon: TablerIcon
  children: CommonLink[]
}[] = [
  {
    label: "HRM",
    icon: IconIdBadge,
    children: [
      {
        label: "Staff Directory",
        href: "/dashboard/owner/hrm/staff-directory",
        icon: IconIdBadge,
      },
      {
        label: "Attendance",
        href: "/dashboard/owner/hrm/attendance",
        icon: IconCalendarStats,
      },
      {
        label: "Payroll",
        href: "/dashboard/owner/hrm/payroll",
        icon: IconCash,
      },
    ],
  },
]

interface RenderableLink {
  label: string
  href: string
  icon: TablerIcon
}

/* =========================================================
   DISPLAY ORDER (visibility is driven by `enabledModules`)
========================================================= */

const CLIENT_MODULE_ORDER = [
  "tasks",
  "issues",
  "site-updates",
  "documents",
  "media",
  "team",
  "decisions",
  "change-orders",
  "transparency",
]

const MODULE_ORDER = [
  "procurement",
  "site-inventory",
  "attendance",
  "fuel-log",
  "boq",
  "phases-milestones",
  "cost-control",
  "petty-cash",
  "media",
]

/*
 * Module keys with no project-scope route (removed/dead) that must never
 * render in the sidebar even if still enabled in the `modules` catalog.
 */
const UNROUTED_MODULES = new Set(["estimation"])

/*
 * Modules whose sidebar section should be forced regardless of the category
 * stored in the `modules` catalog. Keys listed here are always rendered
 * under the MODULES (ERP) section.
 */
const ERP_CATEGORY_OVERRIDES = new Set(["phases-milestones"])

function effectiveModuleCategory(module: EnabledModule): string {
  return ERP_CATEGORY_OVERRIDES.has(module.key)
    ? "erp"
    : module.category
}

const MODULE_ICONS: Record<string, TablerIcon> = {
  tasks: IconCheckbox,
  issues: IconAlertTriangle,
  "site-updates": IconCalendarEvent,
  documents: IconFile,
  media: IconPhoto,
  team: IconUsers,
  decisions: IconScale,
  "change-orders": IconArrowLeftRight,
  transparency: IconBuilding,

  procurement: IconBox,
  "site-inventory": IconBuildingFactory,
  attendance: IconCalendarStats,
  "fuel-log": IconGauge,
  boq: IconCalculator,
  "cost-control": IconCash,
  "petty-cash": IconCash,
}

const DEFAULT_ICON: TablerIcon = IconBox

function orderIndex(order: string[], key: string): number {
  const index = order.indexOf(key)
  return index === -1 ? Number.MAX_SAFE_INTEGER : index
}

export function Sidebar({
  enabledModules,
}: {
  enabledModules: EnabledModule[]
}) {
  const pathname = usePathname()
  const router = useRouter()

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [projectName, setProjectName] = useState<string>("Project")
  const [hrmOpen, setHrmOpen] = useState(() =>
    pathname.startsWith("/dashboard/owner/hrm")
  )

  /* =======================================================
     DETECT PROJECT ROUTE
  ======================================================= */

  const segments = pathname.split("/").filter(Boolean)

  const inProject =
    segments[0] === "dashboard" &&
    segments[1] === "owner" &&
    segments[2] === "projects" &&
    !!segments[3] &&
    segments[3] !== "new"

  const projectId = inProject ? segments[3] : null

  /* =======================================================
     LOAD PROJECT NAME
  ======================================================= */

  useEffect(() => {
    async function loadProjectName() {
      if (!projectId) {
        setProjectName("Project")
        return
      }

      const { data, error } = await supabaseBrowser
        .from("projects")
        .select("name")
        .eq("id", projectId)
        .maybeSingle()

      if (!error && data?.name) {
        setProjectName(data.name)
      }
    }

    loadProjectName()
  }, [projectId])

  /* =======================================================
     NAVIGATION
  ======================================================= */

  function navigate(href: string) {
    router.push(href)
    setSidebarOpen(false)
  }

  /* =======================================================
     ACTIVE LINK
  ======================================================= */

  function isActive(href: string): boolean {
    if (pathname === href) {
      return true
    }

    if (
      href !== "/dashboard/owner/projects" &&
      pathname.startsWith(`${href}/`)
    ) {
      return true
    }

    if (!inProject && href === "/dashboard/owner/projects") {
      return pathname.startsWith("/dashboard/owner/projects")
    }

    return false
  }

  /* =======================================================
     RENDER LINKS
  ======================================================= */

  function renderLinks(items: RenderableLink[]) {
    return (
      <ul className="space-y-1">
        {items.map((item) => {
          const active = isActive(item.href)
          const Icon = item.icon

          return (
            <li key={item.href}>
              <Button
                type="button"
                variant={active ? "secondary" : "ghost"}
                onClick={() => navigate(item.href)}
                className={`
                  h-11 w-full justify-start gap-3 rounded-lg
                  ${
                    active
                      ? "bg-blue-600 text-white hover:bg-blue-600 hover:text-white"
                      : ""
                  }
                `}
              >
                <Icon className="h-5 w-5 shrink-0" />

                <span className="truncate">
                  {item.label}
                </span>
              </Button>
            </li>
          )
        })}
      </ul>
    )
  }

  /* =======================================================
     ENABLED CLIENT MODULES
  ======================================================= */

  const enabledClientModules = enabledModules
    .filter((module) => effectiveModuleCategory(module) === "client_module")
    .sort(
      (a, b) =>
        orderIndex(CLIENT_MODULE_ORDER, a.key) -
        orderIndex(CLIENT_MODULE_ORDER, b.key)
    )

  /* =======================================================
     ENABLED ERP MODULES
  ======================================================= */

  const enabledErpModules = enabledModules
    .filter((module) => !UNROUTED_MODULES.has(module.key))
    .filter((module) => effectiveModuleCategory(module) === "erp")
    .sort(
      (a, b) =>
        orderIndex(MODULE_ORDER, a.key) - orderIndex(MODULE_ORDER, b.key)
    )

  /* =======================================================
     COMMON LINKS
  ======================================================= */

  const commonLinksRenderable: RenderableLink[] = commonLinks.map((item) => ({
    label: item.label,
    href: item.href,
    icon: item.icon,
  }))

  /* =======================================================
     SIGN OUT
  ======================================================= */

  async function handleSignOut() {
    await supabaseBrowser.auth.signOut()

    localStorage.removeItem("currentProjectId")

    router.push("/login")
  }

  return (
    <>
      {/* ===================================================
          MOBILE HEADER
      =================================================== */}

      <header className="sticky top-0 z-40 flex items-center justify-between border-b bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(true)}
          className="h-9 w-9"
        >
          <IconMenu className="h-5 w-5" />
        </Button>

        <span className="text-sm font-semibold">
          {inProject ? projectName : "Owner Dashboard"}
        </span>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleSignOut}
          className="h-9 w-9"
        >
          <IconLogout className="h-5 w-5" />
        </Button>
      </header>

      {/* ===================================================
          MOBILE OVERLAY
      =================================================== */}

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ===================================================
          SINGLE SIDEBAR
      =================================================== */}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50
          w-72 border-r bg-white
          dark:border-zinc-800 dark:bg-zinc-900
          transform transition-transform duration-200 ease-in-out

          lg:w-64 lg:translate-x-0

          ${
            sidebarOpen
              ? "translate-x-0"
              : "-translate-x-full"
          }
        `}
      >
        <div className="flex h-full flex-col">

          {/* ===============================================
              HEADER
          =============================================== */}

          <div className="flex items-center justify-between border-b px-4 py-4 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <IconBuilding className="h-5 w-5 text-muted-foreground" />

              <span className="text-sm font-semibold">
                OpenBC
              </span>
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

          {/* ===============================================
              PROJECT TOP SECTION
          =============================================== */}

          {inProject && projectId && (
            <div className="border-b px-3 py-4 dark:border-zinc-800">

              {/* ALL PROJECTS */}

              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  navigate("/dashboard/owner/projects")
                }
                className="mb-4 h-10 w-full justify-start gap-3"
              >
                <IconArrowLeft className="h-4 w-4" />

                <span>
                  All Projects
                </span>
              </Button>

              {/* PROJECT NAME */}

              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wide text-blue-600">
                {projectName}
              </p>

              {/* OVERVIEW */}

              <Button
                type="button"
                variant={
                  isActive(
                    `/dashboard/owner/projects/${projectId}/overview`
                  )
                    ? "secondary"
                    : "ghost"
                }
                onClick={() =>
                  navigate(
                    `/dashboard/owner/projects/${projectId}/overview`
                  )
                }
                className={`
                  h-11 w-full justify-start gap-3 rounded-lg

                  ${
                    isActive(
                      `/dashboard/owner/projects/${projectId}/overview`
                    )
                      ? "bg-blue-600 text-white hover:bg-blue-600 hover:text-white"
                      : ""
                  }
                `}
              >
                <IconLayoutDashboard className="h-5 w-5" />

                Overview
              </Button>
            </div>
          )}

          {/* ===============================================
              NAVIGATION
          =============================================== */}

          <nav className="flex-1 overflow-y-auto px-3 py-4">

            {!inProject && (
              <Button
                type="button"
                variant={
                  pathname === "/dashboard/owner"
                    ? "secondary"
                    : "ghost"
                }
                onClick={() =>
                  navigate("/dashboard/owner")
                }
                className="mb-1 h-11 w-full justify-start gap-3"
              >
                <IconLayoutDashboard className="h-5 w-5 shrink-0" />

                Dashboard
              </Button>
            )}

            {inProject && projectId ? (
              <>
                {/* CLIENT MODULE */}

                {enabledClientModules.length > 0 && (
                  <>
                    <p className="mb-2 px-3 text-xs font-medium text-muted-foreground">
                      CLIENT MODULE
                    </p>

                    {renderLinks(
                      enabledClientModules.map((module) => ({
                        label: module.name,

                        href:
                          `/dashboard/owner/projects/${projectId}/client-module/${module.key}`,

                        icon: MODULE_ICONS[module.key] ?? DEFAULT_ICON,
                      }))
                    )}
                  </>
                )}

                {/* ERP MODULES */}

                {enabledErpModules.length > 0 && (
                  <>
                    <p className="mb-2 mt-6 px-3 text-xs font-medium text-muted-foreground">
                      MODULES
                    </p>

                    {renderLinks(
                      enabledErpModules.map((module) => ({
                        label: module.name,

                        href:
                          `/dashboard/owner/projects/${projectId}/${module.key}`,

                        icon: MODULE_ICONS[module.key] ?? DEFAULT_ICON,
                      }))
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                {/* ORGANIZATION */}

                <p className="mb-2 px-3 text-xs font-medium text-muted-foreground">
                  ORGANIZATION
                </p>

                {renderLinks(commonLinksRenderable)}

                {commonGroups.map((group) => {
                  const groupActive = group.children.some(
                    (child) =>
                      pathname === child.href ||
                      pathname.startsWith(`${child.href}/`)
                  )

                  const GroupIcon = group.icon

                  return (
                    <div key={group.label} className="mt-1">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setHrmOpen(!hrmOpen)}
                        className={`h-11 w-full justify-start gap-3 rounded-lg ${
                          groupActive ? "text-blue-600" : ""
                        }`}
                      >
                        <GroupIcon className="h-5 w-5 shrink-0" />

                        <span className="flex-1 truncate text-left">
                          {group.label}
                        </span>

                        {hrmOpen ? (
                          <IconChevronDown className="h-4 w-4" />
                        ) : (
                          <IconChevronRight className="h-4 w-4" />
                        )}
                      </Button>

                      {hrmOpen && (
                        <ul className="mt-1 space-y-1 pl-4">
                          {group.children.map((child) => {
                            const active = isActive(child.href)

                            const ChildIcon = child.icon

                            return (
                              <li key={child.href}>
                                <Button
                                  type="button"
                                  variant={
                                    active ? "secondary" : "ghost"
                                  }
                                  onClick={() =>
                                    navigate(child.href)
                                  }
                                  className={`h-10 w-full justify-start gap-3 rounded-lg pl-6 ${
                                    active
                                      ? "bg-blue-600 text-white hover:bg-blue-600 hover:text-white"
                                      : ""
                                  }`}
                                >
                                  <ChildIcon className="h-5 w-5 shrink-0" />

                                  <span className="truncate">
                                    {child.label}
                                  </span>
                                </Button>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  )
                })}
              </>
            )}
          </nav>

          {/* ===============================================
              SIGN OUT
          =============================================== */}

          <div className="border-t px-4 py-4 dark:border-zinc-800">
            <Button
              type="button"
              variant="ghost"
              onClick={handleSignOut}
              className="w-full justify-start gap-3"
            >
              <IconLogout className="h-4 w-4" />

              Sign Out
            </Button>
          </div>
        </div>
      </aside>
    </>
  )
}
