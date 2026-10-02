"use client";

import Link from "next/link";
import { useLinkStatus } from "next/link";

import { cn } from "@/lib/utils";
import { type Icon as TablerIcon } from "@tabler/icons-react";

function PendingLinkHint() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span className="ml-auto h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
  ) : null;
}

interface SidebarLinkProps {
  href: string;
  label: string;
  icon: TablerIcon;
  active?: boolean;
  compact?: boolean;
  className?: string;
  onClick?: () => void;
}

export function SidebarLink({
  href,
  label,
  icon: Icon,
  active = false,
  compact = false,
  className,
  onClick,
}: SidebarLinkProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group inline-flex w-full shrink-0 items-center justify-start gap-3 rounded-lg whitespace-nowrap text-sm font-medium transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        compact ? "h-10 pl-6" : "h-11 px-2.5",
        active
          ? "bg-blue-600 text-white hover:bg-blue-600 hover:text-white"
          : "hover:bg-muted hover:text-foreground dark:hover:bg-muted/50",
        className
      )}
    >
      <Icon className="h-5 w-5 shrink-0" />
      <span className="truncate flex-1 text-left">{label}</span>
      <PendingLinkHint />
    </Link>
  );
}