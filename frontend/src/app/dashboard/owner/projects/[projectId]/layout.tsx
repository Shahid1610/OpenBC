import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";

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
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const { project } = await authorizeProject(projectId);

  return (
    <div className="space-y-6">
      <Link href="/dashboard/owner/projects" className="inline-flex">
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

      <div>{children}</div>
    </div>
  );
}
