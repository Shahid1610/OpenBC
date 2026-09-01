export const SITE_UPDATE_STATUSES = ["draft", "submitted"] as const;

export type SiteUpdateStatus = (typeof SITE_UPDATE_STATUSES)[number];

export const STATUS_LABELS: Record<SiteUpdateStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
};

export const STATUS_COLORS: Record<SiteUpdateStatus, string> = {
  draft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  submitted:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
};

export const VALID_TRANSITIONS: Partial<
  Record<SiteUpdateStatus, SiteUpdateStatus[]>
> = {
  draft: ["submitted"],
};

export function isValidTransition(from: string, to: string): boolean {
  const allowed = VALID_TRANSITIONS[from as SiteUpdateStatus];
  return allowed ? allowed.includes(to as SiteUpdateStatus) : false;
}

export function formatDate(date: string): string {
  return new Date(date + (date.length === 10 ? "T00:00:00" : "")).toLocaleDateString(
    "en-US",
    { month: "short", day: "numeric", year: "numeric" }
  );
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
