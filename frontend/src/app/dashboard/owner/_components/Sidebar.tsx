"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { type EnabledModule } from "@/lib/server/modules/registry";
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
} from "@tabler/icons-react";

interface CommonLink {
  label: string;
  href: string;
  icon: TablerIcon;
}

const commonLinks: CommonLink[] = [
  {
    label: "Projects",
    href: "/dashboard/owner/projects",
    icon: IconLayoutDashboard,
  },
  { label: "Clients", href: "/dashboard/owner/clients", icon: IconUsers },
  { label: "Settings", href: "/dashboard/owner/settings", icon: IconSettings },
  { label: "Audit", href: "/dashboard/owner/audit", icon: IconShieldCheck },
  {
    label: "Notifications",
    href: "/dashboard/owner/notifications",
    icon: IconBell,
  },
  {
    label: "Attendance",
    href: "/dashboard/owner/attendance",
    icon: IconCalendarStats,
  },
  { label: "Staff", href: "/dashboard/owner/staff", icon: IconIdBadge },
  {
    label: "Approvals",
    href: "/dashboard/owner/approvals",
    icon: IconClipboardCheck,
  },
  { label: "Equipment", href: "/dashboard/owner/equipment", icon: IconTool },
];

// Display order only. Visibility is driven entirely by `enabledModules`.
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
];

const MODULE_ORDER = [
  "material-requests",
  "site-inventory",
  "attendance",
  "fuel-log",
  "boq",
  "estimation",
  "cost-control",
];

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
};

const DEFAULT_ICON: TablerIcon = IconBox;

interface RenderableLink {
  label: string;
  href: string;
  icon: TablerIcon;
}

function orderIndex(order: string[], key: string): number {
  const idx = order.indexOf(key);
  return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
}

export function Sidebar({
  enabledModules,
}: {
  enabledModules: EnabledModule[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const segments = pathname.split("/").filter(Boolean);
  const inProject =
    segments[0] === "dashboard" &&
    segments[1] === "owner" &&
    segments[2] === "projects" &&
    !!segments[3] &&
    segments[3] !== "new";
  const projectId = inProject ? segments[3] : null;

  function navigate(href: string) {
    router.push(href);
    setSidebarOpen(false);
  }

  function isActive(href: string): boolean {
    if (inProject) {
      return pathname === href || pathname.startsWith(href + "/");
    }
    if (href === "/dashboard/owner/projects") {
      return pathname.startsWith("/dashboard/owner/projects");
    }
    return pathname === href;
  }

  function renderLinks(items: RenderableLink[]) {
    return (
      <ul className="space-y-1">
        {items.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Button
                variant={active ? "secondary" : "ghost"}
                className="w-full justify-start gap-3 h-11"
                onClick={() => navigate(item.href)}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Button>
            </li>
          );
        })}
      </ul>
    );
  }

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

  const commonLinksRenderable: RenderableLink[] = commonLinks.map((item) => ({
    label: item.label,
    href: item.href,
    icon: item.icon,
  }));

  async function handleSignOut() {
    await supabaseBrowser.auth.signOut();
    localStorage.removeItem("currentProjectId");
    router.push("/login");
  }

  return (
    <>
      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b bg-white px-3 py-2.5 dark:bg-zinc-900 dark:border-zinc-800 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(true)}
          className="h-9 w-9"
        >
          <IconMenu className="h-5 w-5" />
        </Button>
        <span className="text-sm font-semibold">
          {inProject ? "Project" : "Owner Dashboard"}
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

      {/* Mobile overlay */}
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
          <div className="flex items-center justify-between border-b px-4 py-4 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <IconBuilding className="h-5 w-5 text-muted-foreground" />
              <span className="font-semibold text-sm">Owner</span>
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

          {inProject && projectId && (
            <div className="border-b px-4 py-3 dark:border-zinc-800">
              <label className="text-xs font-medium text-muted-foreground mb-2 block">
                Project Menu
              </label>
              <Button
                variant={
                  pathname === `/dashboard/owner/projects/${projectId}/overview`
                    ? "secondary"
                    : "ghost"
                }
                onClick={() =>
                  navigate(`/dashboard/owner/projects/${projectId}/overview`)
                }
                className="w-full justify-start gap-3 h-9"
              >
                <IconLayoutDashboard className="h-4 w-4 shrink-0" />
                <span className="truncate text-sm">Overview</span>
              </Button>
            </div>
          )}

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

            {inProject && projectId ? (
              <>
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
                )}
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-muted-foreground px-3 mb-2">
                  ORGANIZATION
                </p>
                {renderLinks(commonLinksRenderable)}
              </>
            )}
          </nav>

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
    </>
  );
}
