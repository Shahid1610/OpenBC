export const CHANGE_ORDER_STATUSES = [
  "draft",
  "pending_client",
  "approved",
  "rejected",
  "cancelled",
] as const;

export type ChangeOrderStatus = (typeof CHANGE_ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<ChangeOrderStatus, string> = {
  draft: "Draft",
  pending_client: "Pending Client",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export const STATUS_COLORS: Record<ChangeOrderStatus, string> = {
  draft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  pending_client:
    "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  approved:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  cancelled:
    "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};

export const VALID_TRANSITIONS: Partial<
  Record<ChangeOrderStatus, ChangeOrderStatus[]>
> = {
  draft: ["pending_client", "cancelled"],
  pending_client: ["cancelled"],
};

export function isValidTransition(from: string, to: string): boolean {
  const allowed = VALID_TRANSITIONS[from as ChangeOrderStatus];
  return allowed ? allowed.includes(to as ChangeOrderStatus) : false;
}

export const CLIENT_RESPONSE_LABELS: Record<string, string> = {
  approved: "Approved",
  rejected: "Rejected",
};

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDays(days: number): string {
  if (days === 0) return "No impact";
  const sign = days > 0 ? "+" : "";
  return `${sign}${days} day${Math.abs(days) !== 1 ? "s" : ""}`;
}
