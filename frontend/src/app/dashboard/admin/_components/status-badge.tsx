import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  active: "bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  trial: "bg-blue-600/10 text-blue-700 dark:text-blue-300",
  expiring: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  grace: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  overdue: "bg-red-500/10 text-red-700 dark:text-red-300",
  expired: "",
  pending: "",
  suspended: "",
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label: string;
  className?: string;
}) {
  const variant =
    status === "active"
      ? "secondary"
      : status === "expired" || status === "suspended" || status === "overdue"
        ? "destructive"
        : "outline";
  return (
    <Badge variant={variant} className={cn(STYLES[status], className)}>
      {label}
    </Badge>
  );
}