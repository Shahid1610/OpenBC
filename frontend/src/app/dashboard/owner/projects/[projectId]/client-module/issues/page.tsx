import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { ErrorBanner } from "@/components/ui/error-banner";
import { IssueList } from "./issue-list";

interface IssueRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  client_visible: boolean;
  resolution_notes: string | null;
  due_date: string | null;
  reporter_id: string | null;
  assignee_id: string | null;
  created_at: string;
  updated_at: string;
}

interface MemberRow {
  user_id: string;
  profiles: { full_name: string; email: string } | null;
}

export default async function IssuesPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();

  let issueList: Array<IssueRow & { reporter_name: string | null; assignee_name: string | null }> = [];
  let memberList: MemberRow[] = [];

  try {
    const { data: issues, error } = await supabase
      .from("issues")
      .select("id, title, description, status, priority, client_visible, resolution_notes, due_date, reporter_id, assignee_id, created_at, updated_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(
        friendlyDbError(error, "Couldn't load issues. Please try again.")
      );
    }

    const { data: members } = await supabase
      .from("project_members")
      .select("user_id, profiles!project_members_user_id_fkey(full_name, email)")
      .eq("project_id", projectId)
      .eq("status", "active");

    memberList = (members ?? []) as unknown as MemberRow[];

    issueList = (issues ?? []).map((issue) => {
      const typed = issue as unknown as IssueRow;
      const reporter = memberList.find((m) => m.user_id === typed.reporter_id);
      const assignee = memberList.find((m) => m.user_id === typed.assignee_id);
      return {
        ...typed,
        reporter_name: reporter?.profiles?.full_name ?? null,
        assignee_name: assignee?.profiles?.full_name ?? null,
      };
    });
  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load issues">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  return (
    <IssueList
      projectId={projectId}
      initialIssues={issueList}
      members={memberList}
    />
  );
}
