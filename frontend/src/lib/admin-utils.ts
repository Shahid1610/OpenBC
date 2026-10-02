/** Shared display helpers for the Super Admin panel. Client-safe. */

export function formatINR(amount: number | string | null | undefined): string {
  const value = Number(amount ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatBytes(bytes: number | null | undefined): string {
  const value = Number(bytes ?? 0);
  if (value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(value) / Math.log(1024)),
    units.length - 1
  );
  const scaled = value / Math.pow(1024, index);
  return `${scaled.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface DerivedStatusInput {
  payment_status: string | null;
  trial_ends?: string | null;
  next_billing_date?: string | null;
  payment?: {
    status?: string | null;
    due_date?: string | null;
    grace_until?: string | null;
  } | null;
}

/**
 * Derives the display status for a subscription (matches the Subscriptions
 * page statuses: active / trial / expiring / grace period / expired / ...).
 */
export function derivedStatus(
  sub: DerivedStatusInput
): { status: string; label: string } {
  const today = todayISO();
  const soon = addDaysISO(7);
  const paymentStatus = sub.payment_status ?? "pending";

  if (paymentStatus === "trial") {
    if (sub.trial_ends && sub.trial_ends < today) {
      return { status: "expired", label: "Trial Expired" };
    }
    if (sub.trial_ends && sub.trial_ends <= soon) {
      return { status: "expiring", label: "Trial Expiring" };
    }
    return { status: "trial", label: "Trial" };
  }

  if (paymentStatus === "overdue") {
    const p = sub.payment;
    if (p?.status === "overdue") {
      if (p.grace_until && p.grace_until < today) {
        return { status: "expired", label: "Expired" };
      }
      return { status: "grace", label: "Grace Period" };
    }
    return { status: "overdue", label: "Overdue" };
  }

  if (paymentStatus === "paid") {
    if (sub.next_billing_date && sub.next_billing_date <= soon) {
      return { status: "expiring", label: "Renewal Due Soon" };
    }
    return { status: "active", label: "Active" };
  }

  if (paymentStatus === "pending") {
    if (sub.next_billing_date && sub.next_billing_date <= soon) {
      return { status: "expiring", label: "Payment Due Soon" };
    }
    return { status: "pending", label: "Pending" };
  }

  return { status: paymentStatus, label: paymentStatus };
}