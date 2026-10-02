"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { SidebarLink } from "@/components/shared/sidebar-link";

import {
  type Icon as TablerIcon,
  IconLayoutDashboard,
  IconBuilding,
  IconCalendarStats,
  IconCash,
  IconBox,
  IconArchive,
  IconShieldCheck,
  IconActivity,
  IconUserShield,
  IconSettings,
  IconMenu,
  IconX,
  IconLogout,
} from "@tabler/icons-react";

interface AdminNavItem {
  label: string;
  href: string;
  icon: TablerIcon;
}

const navItems: AdminNavItem[] = [
  { label: "Dashboard", href: "/dashboard/admin", icon: IconLayoutDashboard },
  { label: "Builders", href: "/dashboard/admin/builders", icon: IconBuilding },
  { label: "Subscriptions", href: "/dashboard/admin/subscriptions", icon: IconCalendarStats },
  { label: "Accounts", href: "/dashboard/admin/accounts", icon: IconCash },
  { label: "ERP Modules", href: "/dashboard/admin/erp-modules", icon: IconBox },
  { label: "Backup", href: "/dashboard/admin/backup", icon: IconArchive },
  { label: "Audit Logs", href: "/dashboard/admin/audit-logs", icon: IconShieldCheck },
  { label: "Maintenance", href: "/dashboard/admin/maintenance", icon: IconActivity },
  { label: "Security", href: "/dashboard/admin/security", icon: IconUserShield },
  { label: "Settings", href: "/dashboard/admin/settings", icon: IconSettings },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function isActive(href: string): boolean {
    if (href === "/dashboard/admin") {
      return pathname === "/dashboard/admin";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleSignOut() {
    await supabaseBrowser.auth.signOut();
    router.push("/login");
  }

  return (
    <>
      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(true)}
          className="h-9 w-9"
        >
          <IconMenu className="h-5 w-5" />
        </Button>

        <span className="text-sm font-semibold">Super Admin</span>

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
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform border-r bg-white transition-transform duration-200 ease-in-out dark:border-zinc-800 dark:bg-zinc-900 lg:w-64 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b px-4 py-4 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <IconBuilding className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-semibold">OpenBC Super Admin</span>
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

          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <ul className="space-y-1">
              {navItems.map((item) => (
                <li key={item.href}>
                  <SidebarLink
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    active={isActive(item.href)}
                    onClick={() => setSidebarOpen(false)}
                  />
                </li>
              ))}
            </ul>
          </nav>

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
  );
}