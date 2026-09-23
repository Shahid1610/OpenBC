"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/error-banner";
import {
  ROLE_LABELS,
  STATUS_LABELS,
  formatAssignedDate,
  initials,
} from "./constants";
import { removeMemberFromProject } from "./actions";
import { AssignMemberDialog } from "./assign-member-dialog";
import { RemoveMemberDialog } from "./remove-member-dialog";
import type { TeamMember, EligibleEngineer } from "./page";

interface TeamListProps {
  initialMembers: TeamMember[];
  eligibleEngineers: EligibleEngineer[];
  projectId: string;
}

export function TeamList({
  initialMembers,
  eligibleEngineers,
  projectId,
}: TeamListProps) {
  const router = useRouter();
  const [members, setMembers] = useState<TeamMember[]>(initialMembers);
  const [assignOpen, setAssignOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeMembers = members.filter((m) => m.status === "active");
  const count = activeMembers.length;

  function handleAssigned() {
    setAssignOpen(false);
    // Page returns no member payload; refresh to re-fetch list + eligible engineers.
    router.refresh();
  }

  function handleRemoveCancelled() {
    setRemoveTarget(null);
  }

  async function handleRemoveConfirmed() {
    if (!removeTarget) return;

    const prev = members;
    setMembers((list) => list.filter((m) => m.id !== removeTarget.id));
    setError(null);

    const result = await removeMemberFromProject(projectId, removeTarget.id);

    if (!result.success) {
      setMembers(prev);
      setError(result.error ?? "Unable to remove member");
      return;
    }

    setRemoveTarget(null);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold">Team</h2>
          <span className="text-sm text-muted-foreground">
            {count} member{count !== 1 ? "s" : ""}
          </span>
        </div>
        <Button size="sm" onClick={() => setAssignOpen(true)}>
          Assign Member
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Manage the staff assigned to this project.
      </p>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      {/* Member list */}
      {members.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <p className="text-lg font-medium text-muted-foreground">
            No staff assigned yet
          </p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            Assign a Site Engineer to this project to get started.
          </p>
          <Button
            size="sm"
            className="mt-4"
            onClick={() => setAssignOpen(true)}
          >
            Assign Member
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {members.map((member) => {
            const isOwner = member.role === "owner";
            const isActive = member.status === "active";
            return (
              <div
                key={member.id}
                className={`flex items-center gap-4 rounded-lg border p-4 transition-colors ${
                  isActive ? "hover:bg-accent/30" : "opacity-70"
                }`}
              >
                {/* Avatar / initials */}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">
                  {member.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={member.avatarUrl}
                      alt={member.fullName}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <span>{initials(member.fullName)}</span>
                  )}
                </div>

                {/* Main content */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {member.fullName}
                    </span>
                    <Badge variant="secondary" className="text-xs shrink-0">
                      {ROLE_LABELS[member.role] ?? member.role}
                    </Badge>
                    <Badge variant="secondary" className="text-xs shrink-0">
                      {STATUS_LABELS[member.status] ?? member.status}
                    </Badge>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    {member.email && <span className="truncate">{member.email}</span>}
                    <span>Assigned {formatAssignedDate(member.assignedAt)}</span>
                  </div>
                </div>

                {/* Remove action (not for the project Owner) */}
                {!isOwner && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs shrink-0"
                    onClick={() => setRemoveTarget(member)}
                  >
                    Remove
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Assign dialog */}
      <AssignMemberDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        projectId={projectId}
        eligibleEngineers={eligibleEngineers}
        onAssigned={handleAssigned}
      />

      {/* Remove confirmation dialog */}
      {removeTarget && (
        <RemoveMemberDialog
          member={removeTarget}
          onCancel={handleRemoveCancelled}
          onConfirm={handleRemoveConfirmed}
        />
      )}
    </div>
  );
}
