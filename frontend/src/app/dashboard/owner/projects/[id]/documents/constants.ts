export const DOCUMENT_CATEGORIES = [
  "drawings",
  "contracts",
  "approvals",
  "specifications",
  "reports",
  "other",
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  drawings: "Drawings",
  contracts: "Contracts",
  approvals: "Approvals",
  specifications: "Specifications",
  reports: "Reports",
  other: "Other",
};

export const CATEGORY_COLORS: Record<DocumentCategory, string> = {
  drawings: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  contracts:
    "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  approvals:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  specifications:
    "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  reports:
    "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  other: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
};

export const DOCUMENT_STATUSES = ["draft", "published"] as const;

export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const STATUS_LABELS: Record<DocumentStatus, string> = {
  draft: "Draft",
  published: "Published",
};

export const STATUS_COLORS: Record<DocumentStatus, string> = {
  draft: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  published:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
};

export function formatDate(date: string | null): string {
  if (!date) return "";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(date: string | null): string {
  if (!date) return "";
  return new Date(date).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx + 1).toUpperCase() : "FILE";
}
