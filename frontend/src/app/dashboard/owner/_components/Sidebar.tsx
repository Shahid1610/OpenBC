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
  IconClipboardCheck,
  IconTool,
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
} from "@tabler/icons-react"

interface CommonLink {
  label: string
  href: string
  icon: TablerIcon
}

<<<<<<< HEAD
interface RenderableLink {
  label: string
  href: string
  icon: TablerIcon
}

/* =========================================================
   OWNER MAIN SIDEBAR LINKS
========================================================= */

const commonLinks: CommonLink[] = [
  {
    label: "Estimation",
    href: "/dashboard/owner/estimation",
    icon: IconBallpen,
  },
  {
=======
const commonLinks: CommonLink[] = [
  {
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
    label: "Projects",
    href: "/dashboard/owner/projects",
    icon: IconLayoutDashboard,
  },
<<<<<<< HEAD
  {
    label: "Clients",
    href: "/dashboard/owner/clients",
    icon: IconUsers,
  },
  {
    label: "Settings",
    href: "/dashboard/owner/settings",
    icon: IconSettings,
  },
  {
    label: "Audit",
    href: "/dashboard/owner/audit",
    icon: IconShieldCheck,
  },
=======
  { label: "Clients", href: "/dashboard/owner/clients", icon: IconUsers },
  { label: "Settings", href: "/dashboard/owner/settings", icon: IconSettings },
  { label: "Audit", href: "/dashboard/owner/audit", icon: IconShieldCheck },
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
  {
    label: "Notifications",
    href: "/dashboard/owner/notifications",
    icon: IconBell,
  },
  {
<<<<<<< HEAD
    label: "Staff",
    href: "/dashboard/owner/staff",
    icon: IconIdBadge,
  },
=======
    label: "Attendance",
    href: "/dashboard/owner/attendance",
    icon: IconCalendarStats,
  },
  { label: "Staff", href: "/dashboard/owner/staff", icon: IconIdBadge },
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
  {
    label: "Approvals",
    href: "/dashboard/owner/approvals",
    icon: IconClipboardCheck,
  },
<<<<<<< HEAD
  {
    label: "Equipment",
    href: "/dashboard/owner/equipment",
    icon: IconTool,
  },
]

/* =========================================================
   CLIENT MODULE ORDER
========================================================= */
=======
  { label: "Equipment", href: "/dashboard/owner/equipment", icon: IconTool },
];
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271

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

/* =========================================================
   ERP MODULE ORDER
========================================================= */

const MODULE_ORDER = [
  "material-requests",
  "site-inventory",
  "attendance",
  "fuel-log",
  "boq",
  "cost-control",
  "petty-cash",
]

/* =========================================================
   MODULE ICONS
========================================================= */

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

  "material-requests": IconBox,
  "site-inventory": IconBuildingFactory,
  attendance: IconCalendarStats,
  "fuel-log": IconGauge,
  boq: IconCalculator,
  estimation: IconBallpen,
  "cost-control": IconCash,

  // PETTY CASH
  "petty-cash": IconCash,
}

const DEFAULT_ICON: TablerIcon = IconBox

function orderIndex(
  order: string[],
  key: string
): number {
  const index = order.indexOf(key)

  return index === -1
    ? Number.MAX_SAFE_INTEGER
    : index
}

<<<<<<< HEAD
/* =========================================================
   SIDEBAR
========================================================= */

export function Sidebar({
  enabledModules,
}: {
  enabledModules: EnabledModule[]
}) {
  const pathname = usePathname()
  const router = useRouter()

  const [sidebarOpen, setSidebarOpen] =
    useState(false)

  const [projectName, setProjectName] =
    useState<string>("Project")

  /* =======================================================
     DETECT PROJECT ROUTE
  ======================================================= */

  const segments = pathname
    .split("/")
    .filter(Boolean)
=======
export function Sidebar({
  enabledModules,
}: {
  enabledModules: EnabledModule[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271

  const inProject =
    segments[0] === "dashboard" &&
    segments[1] === "owner" &&
    segments[2] === "projects" &&
    !!segments[3] &&
    segments[3] !== "new"

  const projectId = inProject
    ? segments[3]
    : null

  /* =======================================================
     LOAD PROJECT NAME
  ======================================================= */

  useEffect(() => {
    async function loadProjectName() {
      if (!projectId) {
        setProjectName("Project")
        return
      }

      const { data, error } =
        await supabaseBrowser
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

  function isActive(
    href: string
  ): boolean {
    if (pathname === href) {
      return true
    }

    if (
      href !==
        "/dashboard/owner/projects" &&
      pathname.startsWith(`${href}/`)
    ) {
      return true
    }

    if (
      !inProject &&
      href ===
        "/dashboard/owner/projects"
    ) {
      return pathname.startsWith(
        "/dashboard/owner/projects"
      )
    }

    return false
  }

  /* =======================================================
     RENDER LINKS
  ======================================================= */

  function renderLinks(
    items: RenderableLink[]
  ) {
    return (
      <ul className="space-y-1">
        {items.map((item) => {
          const active =
            isActive(item.href)

          const Icon = item.icon

          return (
            <li key={item.href}>
              <Button
                type="button"
                variant={
                  active
                    ? "secondary"
                    : "ghost"
                }
                onClick={() =>
                  navigate(item.href)
                }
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

<<<<<<< HEAD
  /* =======================================================
     ENABLED CLIENT MODULES
  ======================================================= */

  const enabledClientModules =
    enabledModules
      .filter(
        (module) =>
          module.category ===
          "client_module"
      )
      .sort(
        (a, b) =>
          orderIndex(
            CLIENT_MODULE_ORDER,
            a.key
          ) -
          orderIndex(
            CLIENT_MODULE_ORDER,
            b.key
          )
      )
=======
  const enabledClientModules = enabledModules
    .filter((m) => m.category === "client_module")
    .sort(
      (a, b) =>
        orderIndex(CLIENT_MODULE_ORDER, a.key) -
        orderIndex(CLIENT_MODULE_ORDER, b.key),
    );

  const enabledErmLinks = enabledModules
    .filter((m) => m.category === "erp")
    .sort(
      (a, b) =>
        orderIndex(MODULE_ORDER, a.key) - orderIndex(MODULE_ORDER, b.key),
    );
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271

  /* =======================================================
     ENABLED ERP MODULES
  ======================================================= */

  const enabledErpModules =
    enabledModules
      .filter(
        (module) =>
          module.category ===
            "erp" &&
          module.key !==
            "estimation"
      )
      .sort(
        (a, b) =>
          orderIndex(
            MODULE_ORDER,
            a.key
          ) -
          orderIndex(
            MODULE_ORDER,
            b.key
          )
      )

  /* =======================================================
     COMMON LINKS
  ======================================================= */

  const commonLinksRenderable:
    RenderableLink[] =
    commonLinks.map((item) => ({
      label: item.label,
      href: item.href,
      icon: item.icon,
    }))

  /* =======================================================
     SIGN OUT
  ======================================================= */

  async function handleSignOut() {
    await supabaseBrowser.auth.signOut()

    localStorage.removeItem(
      "currentProjectId"
    )

    router.push("/login")
  }

  return (
    <>
<<<<<<< HEAD
      {/* ===================================================
          MOBILE HEADER
      =================================================== */}

      <header className="sticky top-0 z-40 flex items-center justify-between border-b bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() =>
            setSidebarOpen(true)
          }
=======
      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b bg-white px-3 py-2.5 dark:bg-zinc-900 dark:border-zinc-800 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(true)}
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
          className="h-9 w-9"
        >
          <IconMenu className="h-5 w-5" />
        </Button>

        <span className="text-sm font-semibold">
          {inProject
            ? projectName
            : "Owner Dashboard"}
        </span>
<<<<<<< HEAD

=======
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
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
          onClick={() =>
            setSidebarOpen(false)
          }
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
              onClick={() =>
                setSidebarOpen(false)
              }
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
<<<<<<< HEAD
                type="button"
                variant="ghost"
                onClick={() =>
                  navigate(
                    "/dashboard/owner/projects"
                  )
                }
                className="mb-4 h-10 w-full justify-start gap-3"
=======
                variant={
                  pathname === `/dashboard/owner/projects/${projectId}/overview`
                    ? "secondary"
                    : "ghost"
                }
                onClick={() =>
                  navigate(`/dashboard/owner/projects/${projectId}/overview`)
                }
                className="w-full justify-start gap-3 h-9"
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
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

<<<<<<< HEAD
          {/* ===============================================
              NAVIGATION
          =============================================== */}
=======
          <nav className="flex-1 overflow-y-auto px-3 py-4">
            {!inProject && (
              <Button
                variant={pathname === "/dashboard/owner" ? "secondary" : "ghost"}
                onClick={() => navigate("/dashboard/owner")}
                className="w-full justify-start gap-3 h-11 mb-1"
              >
                <IconLayoutDashboard className="h-5 w-5 shrink-0" />
                <span className="truncate">Dashboard</span>
              </Button>
            )}
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271

          <nav className="flex-1 overflow-y-auto px-3 py-4">

            {!inProject && (
              <>
<<<<<<< HEAD
                {/* OWNER DASHBOARD */}

                <Button
                  type="button"
                  variant={
                    pathname ===
                    "/dashboard/owner"
                      ? "secondary"
                      : "ghost"
                  }
                  onClick={() =>
                    navigate(
                      "/dashboard/owner"
                    )
                  }
                  className="mb-1 h-11 w-full justify-start gap-3"
                >
                  <IconLayoutDashboard className="h-5 w-5 shrink-0" />

                  Dashboard
                </Button>

                <p className="mb-2 px-3 text-xs font-medium text-muted-foreground">
                  MODULES
                </p>

                {renderLinks(
                  commonLinksRenderable
=======
                <p className="text-xs font-medium text-muted-foreground px-3 mb-2">
                  CLIENT MODULE
                </p>
                {renderLinks(
                  enabledClientModules.map((m) => ({
                    label: m.name,
                    href: `/dashboard/owner/projects/${projectId}/client-module/${m.key}`,
                    icon: MODULE_ICONS[m.key] ?? DEFAULT_ICON,
                  })),
                )}
                <p className="text-xs font-medium text-muted-foreground px-3 mt-6 mb-2">
                  MODULES
                </p>
                {renderLinks(
                  enabledErmLinks.map((m) => ({
                    label: m.name,
                    href: `/dashboard/owner/projects/${projectId}/${m.key}`,
                    icon: MODULE_ICONS[m.key] ?? DEFAULT_ICON,
                  })),
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
                )}
              </>
            )}

            {/* =============================================
                PROJECT SIDEBAR
            ============================================= */}

            {inProject && projectId && (
              <>
<<<<<<< HEAD
                {/* CLIENT MODULE */}

                {enabledClientModules.length >
                  0 && (
                  <>
                    <p className="mb-2 px-3 text-xs font-medium text-muted-foreground">
                      CLIENT MODULE
                    </p>

                    {renderLinks(
                      enabledClientModules.map(
                        (module) => ({
                          label:
                            module.name,

                          href:
                            `/dashboard/owner/projects/${projectId}/client-module/${module.key}`,

                          icon:
                            MODULE_ICONS[
                              module.key
                            ] ??
                            DEFAULT_ICON,
                        })
                      )
                    )}
                  </>
                )}

                {/* ERP MODULES */}

                {enabledErpModules.length >
                  0 && (
                  <>
                    <p className="mb-2 mt-6 px-3 text-xs font-medium text-muted-foreground">
                      MODULES
                    </p>

                    {renderLinks(
                      enabledErpModules.map(
                        (module) => ({
                          label:
                            module.name,

                          href:
                            `/dashboard/owner/projects/${projectId}/${module.key}`,

                          icon:
                            MODULE_ICONS[
                              module.key
                            ] ??
                            DEFAULT_ICON,
                        })
                      )
                    )}
                  </>
                )}
=======
                <p className="text-xs font-medium text-muted-foreground px-3 mb-2">
                  ORGANIZATION
                </p>
                {renderLinks(commonLinksRenderable)}
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
              </>
            )}
          </nav>

          {/* ===============================================
              SIGN OUT
          =============================================== */}

          <div className="border-t px-4 py-4 dark:border-zinc-800">
            <Button
<<<<<<< HEAD
              type="button"
              variant="ghost"
              onClick={handleSignOut}
              className="w-full justify-start gap-3"
=======
              variant="ghost"
              className="w-full justify-start gap-3"
              onClick={handleSignOut}
>>>>>>> e7a59a41a478bf19f7cdbe376d2bc414d80b1271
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