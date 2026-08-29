export type NotificationType =
  | "site_update"
  | "issue"
  | "change_order"
  | "decision"
  | "task"
  | "document"
  | "document_published"
  | "media"
  | "photo";

interface NotificationMeta {
  label: string;
  route: string;
  color: string;
}

export const NOTIFICATION_META: Record<string, NotificationMeta> = {
  site_update: {
    label: "Site Update",
    route: "site-updates",
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  },
  issue: {
    label: "Issue",
    route: "issues",
    color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  },
  change_order: {
    label: "Change Order",
    route: "change-orders",
    color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  },
  decision: {
    label: "Decision",
    route: "decisions",
    color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  },
  task: {
    label: "Task",
    route: "tasks",
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  },
  document: {
    label: "Document",
    route: "documents",
    color: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  },
  document_published: {
    label: "Document Published",
    route: "documents",
    color: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
  },
  media: {
    label: "Media",
    route: "media",
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  },
  photo: {
    label: "Photo",
    route: "media",
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  },
};

export const DEFAULT_NOTIFICATION_META: NotificationMeta = {
  label: "Notification",
  route: "overview",
  color: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
};

export function getNotificationMeta(type: string | null): NotificationMeta {
  if (type && NOTIFICATION_META[type]) {
    return NOTIFICATION_META[type];
  }
  return DEFAULT_NOTIFICATION_META;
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
