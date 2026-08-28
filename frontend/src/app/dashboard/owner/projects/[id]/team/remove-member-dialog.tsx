"use client";

import { Button } from "@/components/ui/button";
import type { TeamMember } from "./page";

interface RemoveMemberDialogProps {
  member: TeamMember;
  onCancel: () => void;
  onConfirm: () => void;
}

export function RemoveMemberDialog({
  member,
  onCancel,
  onConfirm,
}: RemoveMemberDialogProps) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onCancel} />

      <div className="relative z-[60] w-full max-w-md rounded-lg border bg-background p-6 shadow-lg mx-4">
        <h2 className="text-lg font-semibold">Remove Site Engineer?</h2>

        <p className="mt-2 text-sm text-muted-foreground">
          This will remove{" "}
          <span className="font-medium text-foreground">{member.fullName}</span>{" "}
          from this project. They will no longer have project membership for this
          project.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="destructive" size="sm" onClick={onConfirm}>
            Remove
          </Button>
        </div>
      </div>
    </div>
  );
}
