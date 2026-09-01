"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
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

interface FeatureLink {
  label: string;
  slug: string;
  icon: TablerIcon;
}

const commonLinks: CommonLink[] = [
  { label: "Projects", href: "/dashboard/owner/projects", icon: IconLayoutDashboard },
  { label: "Clients", href: "/dashboard/owner/clients", icon: IconUsers },
  { label: "Settings", href: "/dashboard/owner/settings", icon: IconSettings },
  { label: "Audit", href: "/dashboard/owner/audit", icon: IconShieldCheck },
  { label: "Notifications", href: "/dashboard/owner/notifications", icon: IconBell },
  { label: "Staff", href: "/dashboard/owner/staff", icon: IconIdBadge },
  { label: "Approvals", href: "/dashboard/owner/approvals", icon: IconClipboardCheck },
  { label: "Equipment", href: "/dashboard/owner/equipment", icon: IconTool },
];

// These live under /dashboard/owner/projects/<projectId>/client-module/<slug>
const clientModuleLinks: FeatureLink[] = [
  { label: "Tasks", slug: "tasks", icon: IconCheckbox },
  { label: "Issues", slug: "issues", icon: IconAlertTriangle },
  { label: "Site Updates", slug: "site-updates", icon: IconCalendarEvent },
  { label: "Documents", slug: "documents", icon: IconFile },
  { label: "Media", slug: "media", icon: IconPhoto },
  { label: "Team", slug: "team", icon: IconUsers },
  { label: "Decisions", slug: "decisions", icon: IconScale },
  { label: "Change Orders", slug: "change-orders", icon: IconArrowLeftRight },
  { label: "Transparency", slug: "transparency", icon: IconBuilding },
];

// These live under /dashboard/owner/projects/<projectId>/<slug> (modules)
const moduleLinks: FeatureLink[] = [
  { label: "Material Requests", slug: "material-requests", icon: IconBox },
  { label: "Site Inventory", slug: "site-inventory", icon: IconBuildingFactory },
  { label: "Attendance", slug: "attendance", icon: IconCalendarStats },
  { label: "Fuel Log", slug: "fuel-log", icon: IconGauge },
  { label: "BOQ", slug: "boq", icon: IconCalculator },
  { label: "Estimation", slug: "estimation", icon: IconBallpen },
  { label: "Cost Control", slug: "cost-control", icon: IconCash },
];

export function Sidebar() {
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

  function isActive(href: string) {
    if (inProject) {
      return pathname === href || pathname.startsWith(href + "/");
    }
    if (href === "/dashboard/owner/projects") {
      return pathname.startsWith("/dashboard/owner/projects");
    }
    return pathname === href;
  }

  async function handleSignOut() {
    await supabaseBrowser.auth.signOut();
    localStorage.removeItem("currentProjectId");
    router.push("/login");
  }

  return (
    <>
      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b bg-white px-3 py-2.5 dark:bg-zinc-900 dark:border-zinc-800 lg:hidden">
        <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)} className="h-9 w-9">
          <IconMenu className="h-5 w-5" />
        </Button>
        <span className="text-sm font-semibold">
          {inProject ? "Project" : "Owner Dashboard"}
        </span>
        <Button variant="ghost" size="icon" onClick={handleSignOut} className="h-9 w-9">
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
                variant="ghost"
                onClick={() => navigate(`/dashboard/owner/projects/${projectId}/overview`)}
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
                variant="ghost"
                onClick={() => navigate("/dashboard/owner")}
                className="w-full justify-start gap-3 h-11 mb-1"
              >
                <IconLayoutDashboard className="h-5 w-5 shrink-0" />
                <span className="truncate">Dashboard</span>
              </Button>
            )}

            {inProject && projectId ? (
              <>
                <p className="text-xs font-medium text-muted-foreground px-3 mb-2">CLIENT MODULE</p>
                <ul className="space-y-1">
                  {clientModuleLinks.map((item) => {
                    const href = `/dashboard/owner/projects/${projectId}/client-module/${item.slug}`;
                    const active = isActive(href);
                    const Icon = item.icon;
                    return (
                      <li key={href}>
                        <Button
                          variant={active ? "secondary" : "ghost"}
                          className="w-full justify-start gap-3 h-11"
                          onClick={() => navigate(href)}
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Button>
                      </li>
                    );
                  })}
                </ul>

                <p className="text-xs font-medium text-muted-foreground px-3 mt-6 mb-2">MODULES</p>
                <ul className="space-y-1">
                  {moduleLinks.map((item) => {
                    const href = `/dashboard/owner/projects/${projectId}/${item.slug}`;
                    const active = isActive(href);
                    const Icon = item.icon;
                    return (
                      <li key={href}>
                        <Button
                          variant={active ? "secondary" : "ghost"}
                          className="w-full justify-start gap-3 h-11"
                          onClick={() => navigate(href)}
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-muted-foreground px-3 mb-2">MODULES</p>
                <ul className="space-y-1">
                  {commonLinks.map((item) => {
                    const href = item.href;
                    const active = isActive(href);
                    const Icon = item.icon;
                    return (
                      <li key={href}>
                        <Button
                          variant={active ? "secondary" : "ghost"}
                          className="w-full justify-start gap-3 h-11"
                          onClick={() => navigate(href)}
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </nav>

          <div className="border-t px-4 py-4 dark:border-zinc-800">
            <Button variant="ghost" className="w-full justify-start gap-3" onClick={handleSignOut}>
              <IconLogout className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>
    </>
  );
}
