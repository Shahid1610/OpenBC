import type { EstimateStatus } from "./actions"

export const ESTIMATE_STATUS_LABELS: Record<EstimateStatus, string> = {
  draft: "Draft",
  shared: "Shared with Client",
  confirmed: "Confirmed",
  converted: "Project",
}

export const ESTIMATE_STATUS_CLASSES: Record<EstimateStatus, string> = {
  draft: "bg-gray-100 text-gray-700 dark:bg-zinc-800 dark:text-zinc-400",
  shared:
    "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  confirmed:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  converted:
    "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
}

export const PROJECT_TYPES = [
  "Residential",
  "Commercial",
  "Industrial",
  "Renovation",
  "Infrastructure",
  "Other",
]

export const PROJECT_STATUS_OPTIONS = [
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "archived", label: "Archived" },
]

export const LABOUR_MODEL_OPTIONS = [
  {
    value: "direct_workers",
    label: "Direct Workers",
    description: "Builder hires named daily-wage workers (masons, helpers).",
  },
  {
    value: "contractor_crews",
    label: "Contractor Crews",
    description: "Subcontracted crews tracked as headcounts (no names).",
  },
  {
    value: "hybrid",
    label: "Hybrid",
    description: "Named direct workers + contractor headcounts on the same site.",
  },
]

export function formatLakhs(value: number): string {
  const amount = Number(value || 0)

  if (amount === 0) {
    return "₹0"
  }

  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)}Cr`
  }

  return `₹${(amount / 100000).toFixed(2)}L`
}

export function initials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean)

  if (words.length === 0) {
    return "E"
  }

  if (words.length === 1) {
    return words[0].slice(0, 1).toLowerCase()
  }

  return (words[0][0] + words[1][0]).toUpperCase()
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}