export const CLIENT_STATUSES = ["active", "inactive"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  active: "Active",
  inactive: "Inactive",
};

export const CLIENT_STATUS_COLORS: Record<ClientStatus, string> = {
  active:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  inactive:
    "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-500",
};

export const ACCESS_STATUSES = ["active", "revoked"] as const;
export type AccessStatus = (typeof ACCESS_STATUSES)[number];

export const ACCESS_STATUS_LABELS: Record<AccessStatus, string> = {
  active: "Linked",
  revoked: "Revoked",
};

export const ACCESS_STATUS_COLORS: Record<AccessStatus, string> = {
  active:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  revoked:
    "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

export const TOKEN_STATUSES = ["valid", "expired", "revoked"] as const;
export type TokenStatus = (typeof TOKEN_STATUSES)[number];

export const TOKEN_STATUS_LABELS: Record<TokenStatus, string> = {
  valid: "Valid",
  expired: "Expired",
  revoked: "Revoked",
};

export const TOKEN_STATUS_COLORS: Record<TokenStatus, string> = {
  valid:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  expired:
    "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-500",
  revoked:
    "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

export function formatDate(date: string | null | undefined): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
