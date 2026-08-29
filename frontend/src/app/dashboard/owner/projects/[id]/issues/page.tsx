import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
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
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: issues } = await supabase
    .from("issues")
    .select("id, title, description, status, priority, client_visible, resolution_notes, due_date, reporter_id, assignee_id, created_at, updated_at")
    .eq("project_id", id)
    .order("created_at", { ascending: false });

  const { data: members } = await supabase
    .from("project_members")
    .select("user_id, profiles!project_members_user_id_fkey(full_name, email)")
    .eq("project_id", id)
    .eq("status", "active");

  const memberList = (members ?? []) as unknown as MemberRow[];

  const issueList = (issues ?? []).map((issue) => {
    const typed = issue as unknown as IssueRow;
    const reporter = memberList.find((m) => m.user_id === typed.reporter_id);
    const assignee = memberList.find((m) => m.user_id === typed.assignee_id);
    return {
      ...typed,
      reporter_name: reporter?.profiles?.full_name ?? null,
      assignee_name: assignee?.profiles?.full_name ?? null,
    };
  });

  return (
    <IssueList
      projectId={id}
      initialIssues={issueList}
      members={memberList}
    />
  );
}
