"use client";

import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function buildPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: (number | "...")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("...");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("...");
  pages.push(total);

  return pages;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  className,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);

  return (
    <nav
      className={cn(
        "flex flex-wrap items-center justify-center gap-1 py-3",
        className
      )}
      aria-label="Pagination"
    >
      <Button
        variant="outline"
        size="icon-sm"
        className="text-muted-foreground"
        disabled={safePage <= 1}
        onClick={() => onPageChange(safePage - 1)}
        aria-label="Previous page"
      >
        <IconChevronLeft className="size-3.5" />
      </Button>

      {buildPageNumbers(safePage, totalPages).map((item, index) =>
        item === "..." ? (
          <span
            key={`ellipsis-${index}`}
            className="px-1 text-xs text-muted-foreground"
            aria-hidden="true"
          >
            …
          </span>
        ) : (
          <Button
            key={item}
            variant={item === safePage ? "default" : "ghost"}
            size="icon-sm"
            className={cn("text-xs", item !== safePage && "text-muted-foreground")}
            onClick={() => onPageChange(item)}
            aria-current={item === safePage ? "page" : undefined}
            aria-label={`Page ${item}`}
          >
            {item}
          </Button>
        )
      )}

      <Button
        variant="outline"
        size="icon-sm"
        className="text-muted-foreground"
        disabled={safePage >= totalPages}
        onClick={() => onPageChange(safePage + 1)}
        aria-label="Next page"
      >
        <IconChevronRight className="size-3.5" />
      </Button>
    </nav>
  );
}