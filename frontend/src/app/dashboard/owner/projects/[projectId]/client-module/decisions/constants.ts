export const DECISION_STATUSES = ["draft", "sent_to_client", "responded", "closed"] as const;

export type DecisionStatus = (typeof DECISION_STATUSES)[number];

export const STATUS_LABELS: Record<DecisionStatus, string> = {
  draft: "Draft",
  sent_to_client: "Sent to Client",
  responded: "Responded",
  closed: "Closed",
};

export const STATUS_COLORS: Record<DecisionStatus, string> = {
  draft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  sent_to_client: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  responded: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  closed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
};

export const VALID_TRANSITIONS: Partial<Record<DecisionStatus, DecisionStatus>> = {
  draft: "sent_to_client",
  sent_to_client: "responded",
  responded: "closed",
};

export function isValidTransition(from: string, to: string): boolean {
  return VALID_TRANSITIONS[from as DecisionStatus] === to;
}

export function isOverdue(dueDate: string | null, status: string): boolean {
  if (!dueDate) return false;
  if (status !== "sent_to_client") return false;
  const today = new Date().toISOString().split("T")[0];
  return dueDate < today;
}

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
