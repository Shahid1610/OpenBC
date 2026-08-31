export const VISIBILITY_CATEGORIES = [
  "progress",
  "milestones",
  "site_updates",
  "photos",
  "documents",
  "issues",
  "decisions",
  "change_orders",
  "payments",
] as const;

export type VisibilityCategory = (typeof VISIBILITY_CATEGORIES)[number];
