import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function BackToDashboard() {
  return (
    <Link href="/dashboard/owner" className="inline-flex">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-1 h-7 px-2 text-muted-foreground"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M10 19l-7-7m0 0l7-7m-7 7h18"
          />
        </svg>
        Back to Dashboard
      </Button>
    </Link>
  );
}