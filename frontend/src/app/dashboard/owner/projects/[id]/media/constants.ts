export const MEDIA_VISIBILITY = ["all", "internal", "client_visible"] as const;

export type MediaVisibilityFilter = (typeof MEDIA_VISIBILITY)[number];

export const VISIBILITY_LABELS: Record<MediaVisibilityFilter, string> = {
  all: "All",
  internal: "Internal only",
  client_visible: "Visible to client",
};

export const VISIBILITY_COLORS: Record<string, string> = {
  internal:
    "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  client_visible:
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

export function formatCoordinates(
  latitude: number | null,
  longitude: number | null
): string | null {
  if (latitude == null || longitude == null) return null;
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}
