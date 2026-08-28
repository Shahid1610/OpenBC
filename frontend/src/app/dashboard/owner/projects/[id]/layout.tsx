import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const TABS = [
  { label: "Overview", href: "overview" },
  { label: "Tasks", href: "tasks" },
  { label: "Site Updates", href: "site-updates" },
  { label: "Issues", href: "issues" },
  { label: "Media", href: "media" },
  { label: "Documents", href: "documents" },
  { label: "Decisions", href: "decisions" },
  { label: "Change Orders", href: "change-orders" },
  { label: "Transparency", href: "transparency" },
  { label: "Team", href: "team" },
];

async function authorizeProject(projectId: string) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .single();

  if (membershipError || !membership) {
    notFound();
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name, code, status")
    .eq("id", projectId)
    .eq("organization_id", membership.organization_id)
    .single();

  if (projectError || !project) {
    notFound();
  }

  return { project };
}

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project } = await authorizeProject(id);

  return (
    <div className="space-y-6">
      <Link href="/dashboard/owner" className="inline-flex">
        <Button variant="ghost" size="sm" className="-ml-1 h-7 px-2 text-muted-foreground">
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
          Back to Projects
        </Button>
      </Link>

      <div>
        <h1 className="text-2xl font-bold">{project.name}</h1>
        {project.code && (
          <p className="text-sm text-muted-foreground font-mono">{project.code}</p>
        )}
      </div>

      <nav className="flex gap-1 overflow-x-auto border-b pb-px">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={`/dashboard/owner/projects/${id}/${tab.href}`}
            className="whitespace-nowrap px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors rounded-t-md hover:bg-accent/50"
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <div>{children}</div>
    </div>
  );
}
