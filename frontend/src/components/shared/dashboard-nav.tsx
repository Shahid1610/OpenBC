"use client"

import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import { supabaseBrowser } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

const dashboardNames: Record<string, string> = {
  owner: "Owner Dashboard",
  engineer: "Field Engineer Dashboard",
  client: "Client Portal",
  admin: "Super Admin Dashboard",
}

const roleLinks: Record<string, { label: string; href: string }[]> = {
  owner: [
    { label: "Notifications", href: "/dashboard/owner/notifications" },
    { label: "Clients", href: "/dashboard/owner/clients" },
    { label: "Audit Log", href: "/dashboard/owner/audit" },
    { label: "Settings", href: "/dashboard/owner/settings" },
  ],
}

export default function DashboardNav() {
  const router = useRouter()
  const pathname = usePathname()
  const role = pathname.split("/")[2] || ""
  const title = dashboardNames[role] || "Dashboard"
  const links = roleLinks[role] || []

  // Engineer and owner layouts have their own headers/sidebars, skip this nav
  if (role === "engineer" || role === "owner") return null

  async function handleSignOut() {
    await supabaseBrowser.auth.signOut()
    router.push("/login")
  }

  return (
    <nav className="flex items-center justify-between border-b bg-white px-6 py-3 dark:bg-zinc-900 dark:border-zinc-800">
      <div className="flex items-center gap-6">
        <h1 className="text-lg font-semibold">{title}</h1>
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {link.label}
          </Link>
        ))}
      </div>
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={handleSignOut}>
          Sign Out
        </Button>
      </div>
    </nav>
  )
}
