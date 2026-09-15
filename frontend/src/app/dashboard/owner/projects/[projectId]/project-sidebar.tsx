"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

type Props = {
  projectId: string
  projectName: string
}

const projectMenus = [
  {
    label: "Overview",
    path: "overview",
    icon: "▦",
  },
  {
    label: "Attendance",
    path: "attendance",
    icon: "☑",
  },
  {
    label: "Procurement",
    path: "procurement",
    icon: "▱",
  },
  {
    label: "Inventory",
    path: "inventory",
    icon: "▤",
  },
  {
    label: "Fuel Log",
    path: "fuel-log",
    icon: "▥",
  },
  {
    label: "BOQ & Measurement",
    path: "boq",
    icon: "▣",
  },
  {
    label: "Phases & Milestones",
    path: "phases-milestones",
    icon: "◆",
  },
  {
    label: "Cost Control",
    path: "cost-control",
    icon: "₹",
  },
  {
    label: "Profitability",
    path: "profitability",
    icon: "◈",
  },
  {
    label: "Petty Cash",
    path: "petty-cash",
    icon: "₹",
  },
  {
    label: "Documents",
    path: "documents",
    icon: "▧",
  },
]

export default function ProjectSidebar({
  projectId,
  projectName,
}: Props) {
  const pathname = usePathname()

  return (
    <aside className="flex min-h-screen w-[250px] flex-col bg-[#0f172a] text-white">

      {/* LOGO */}

      <div className="border-b border-slate-800 px-6 py-5">
        <Link
          href="/dashboard/owner"
          className="text-xl font-bold"
        >
          OpenBC
        </Link>
      </div>

      {/* ALL PROJECTS */}

      <div className="px-4 pt-4">
        <Link
          href="/dashboard/owner/projects"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <span className="text-lg">←</span>
          All Projects
        </Link>
      </div>

      {/* PROJECT NAME */}

      <div className="px-6 pb-3 pt-6">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
          {projectName}
        </p>
      </div>

      {/* MENU */}

      <nav className="flex-1 space-y-1 px-4">
        {projectMenus.map((menu) => {
          const href =
            `/dashboard/owner/projects/${projectId}/${menu.path}`

          const active =
            pathname === href ||
            pathname.startsWith(`${href}/`)

          return (
            <Link
              key={menu.path}
              href={href}
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-200 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <span className="flex w-5 items-center justify-center text-base">
                {menu.icon}
              </span>

              <span>{menu.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* LOGOUT */}

      <div className="border-t border-slate-800 p-4">
        <Link
          href="/logout"
          className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm text-slate-200 hover:bg-slate-800"
        >
          <span>↪</span>
          Logout
        </Link>
      </div>

    </aside>
  )
}