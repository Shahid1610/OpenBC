"use client"

import { useRouter, usePathname } from "next/navigation"
import { supabaseBrowser } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

const dashboardNames: Record<string, string> = {
  owner: "Owner Dashboard",
  engineer: "Field Engineer Dashboard",
  client: "Client Portal",
  admin: "Super Admin Dashboard",
}

export default function DashboardNav() {
  const router = useRouter()
  const pathname = usePathname()
  const role = pathname.split("/")[2] || ""
  const title = dashboardNames[role] || "Dashboard"

  // Engineer layout has its own headers, skip this nav
  if (role === "engineer") return null

  async function handleSignOut() {
    await supabaseBrowser.auth.signOut()
    router.push("/login")
  }

  return (
    <nav className="flex items-center justify-between border-b bg-white px-6 py-3 dark:bg-zinc-900 dark:border-zinc-800">
      <h1 className="text-lg font-semibold">{title}</h1>
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={handleSignOut}>
          Sign Out
        </Button>
      </div>
    </nav>
  )
}
