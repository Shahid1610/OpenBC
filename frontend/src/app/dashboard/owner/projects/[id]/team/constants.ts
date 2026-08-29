export const ORG_ROLES = ["owner", "site_engineer"] as const;

export type OrgRole = (typeof ORG_ROLES)[number];

export const ROLE_LABELS: Record<OrgRole, string> = {
  owner: "Owner",
  site_engineer: "Site Engineer",
};

export const ROLE_COLORS: Record<OrgRole, string> = {
  owner:
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  site_engineer:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
};

export const MEMBERSHIP_STATUSES = ["active", "inactive"] as const;

export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const STATUS_LABELS: Record<MembershipStatus, string> = {
  active: "Active",
  inactive: "Inactive",
};

export const STATUS_COLORS: Record<MembershipStatus, string> = {
  active:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  inactive:
    "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-500",
};

export function formatAssignedDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
