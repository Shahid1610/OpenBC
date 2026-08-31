"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DECISION_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
  isOverdue,
} from "./constants";
import { CreateDecisionDialog } from "./create-decision-dialog";
import { DecisionDetailDialog } from "./decision-detail-dialog";

interface DecisionOption {
  id: string;
  label: string;
  description: string | null;
  sequence: number;
  price_impact: number | null;
  schedule_impact_days: number | null;
}

interface DecisionResponse {
  id: string;
  client_name: string | null;
  selected_option: { id: string; label: string } | null;
  response_notes: string | null;
  responded_at: string;
}

interface DecisionItem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  created_by: string | null;
  creator_name: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  options: DecisionOption[];
  response: DecisionResponse | null;
}

interface DecisionListProps {
  projectId: string;
  initialDecisions: DecisionItem[];
}

export function DecisionList({
  projectId,
  initialDecisions,
}: DecisionListProps) {
  const [decisions, setDecisions] = useState(initialDecisions);
  const [filter, setFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [detailDecision, setDetailDecision] = useState<DecisionItem | null>(null);

  const filteredDecisions =
    filter === "all" ? decisions : decisions.filter((d) => d.status === filter);

  const statusCounts = DECISION_STATUSES.reduce(
    (acc, s) => {
      acc[s] = decisions.filter((d) => d.status === s).length;
      return acc;
    },
    {} as Record<string, number>
  );

  function handleDecisionCreated(newDecision: DecisionItem) {
    setDecisions((prev) => [newDecision, ...prev]);
    setCreateOpen(false);
  }

  function handleDecisionUpdated(updated: Partial<DecisionItem> & { id: string }) {
    setDecisions((list) =>
      list.map((d) => (d.id === updated.id ? { ...d, ...updated } : d))
    );
    setDetailDecision(null);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setFilter("all")}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === "all"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
          >
            All ({decisions.length})
          </button>
          {DECISION_STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                filter === s
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {STATUS_LABELS[s]} ({statusCounts[s] ?? 0})
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          New Decision
        </Button>
      </div>

      {/* Decision list */}
      {filteredDecisions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <p className="text-sm text-muted-foreground">
            {filter === "all"
              ? "No decisions yet. Create one to get started."
              : `No ${STATUS_LABELS[filter as keyof typeof STATUS_LABELS].toLowerCase()} decisions.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredDecisions.map((decision) => {
            const overdue = isOverdue(decision.due_date, decision.status);
            const hasResponse = decision.response !== null;
            return (
              <div
                key={decision.id}
                className={`flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-accent/30 ${
                  overdue
                    ? "border-red-200 bg-red-50/50 dark:border-red-900/30 dark:bg-red-950/20"
                    : ""
                }`}
              >
                {/* Main content */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {decision.title}
                    </span>
                    <Badge
                      variant="secondary"
                      className={`text-xs shrink-0 ${STATUS_COLORS[decision.status as keyof typeof STATUS_COLORS] ?? ""}`}
                    >
                      {STATUS_LABELS[decision.status as keyof typeof STATUS_LABELS] ?? decision.status}
                    </Badge>
                    {overdue && (
                      <Badge
                        variant="secondary"
                        className="text-xs bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800"
                      >
                        Overdue
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      {decision.options.length} option{decision.options.length !== 1 ? "s" : ""}
                    </span>
                    {decision.due_date && (
                      <span>
                        Due{" "}
                        {new Date(decision.due_date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    )}
                    {decision.creator_name && (
                      <span>by {decision.creator_name}</span>
                    )}
                    {hasResponse && (
                      <span className="text-amber-600 dark:text-amber-400">
                        ✓ Client responded
                      </span>
                    )}
                  </div>
                  {decision.description && (
                    <p className="mt-1 text-xs text-muted-foreground/70 truncate max-w-lg">
                      {decision.description}
                    </p>
                  )}
                </div>

                {/* View button */}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs shrink-0"
                  onClick={() => setDetailDecision(decision)}
                >
                  View
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <CreateDecisionDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projectId={projectId}
        onDecisionCreated={handleDecisionCreated}
      />

      {/* Detail dialog */}
      {detailDecision && (
        <DecisionDetailDialog
          decision={detailDecision}
          projectId={projectId}
          onClose={() => setDetailDecision(null)}
          onDecisionUpdated={handleDecisionUpdated}
        />
      )}
    </div>
  );
}
