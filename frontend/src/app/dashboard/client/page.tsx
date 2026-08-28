import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function ClientPortal() {
  const supabase = await createClient();

  // 1. Get the currently authenticated user
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  // 2. Find the client's active session
  const { data: clientSession, error: sessionError } = await supabase
    .from("client_sessions")
    .select("*")
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (sessionError) {
    throw new Error("Unable to load client session.");
  }

  if (!clientSession) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold">No active client session</h2>
          <p className="mt-2 text-muted-foreground">
            Your client session is missing, expired, or has been revoked.
          </p>
        </div>
      </div>
    );
  }

  // 3. Get the project connected to this client session
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", clientSession.project_id)
    .single();

  if (projectError || !project) {
    throw new Error("Unable to load project.");
  }

  // 4. Get the project's visibility settings
  const { data: visibility, error: visibilityError } = await supabase
    .from("project_visibility_settings")
    .select("*")
    .eq("project_id", project.id)
    .maybeSingle();

  if (visibilityError) {
    throw new Error("Unable to load project visibility settings.");
  }

  return (
    <div className="space-y-8">
      {/* Project header */}
      <div>
        <h1 className="text-3xl font-bold">{project.name}</h1>

        <p className="mt-2 text-muted-foreground">{project.address}</p>
      </div>

      {/* Project information */}
      <div className="rounded-lg border bg-white p-6 shadow-sm dark:bg-zinc-950">
        <h2 className="text-xl font-semibold">Project Overview</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <p className="font-medium">{project.status}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Progress</p>
            <p className="font-medium">{project.progress_percentage}%</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Start Date</p>
            <p className="font-medium">{project.start_date ?? "Not set"}</p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Target Completion</p>
            <p className="font-medium">
              {project.target_completion_date ?? "Not set"}
            </p>
          </div>
        </div>
      </div>

      {/* Visibility settings */}
      <div className="rounded-lg border bg-white p-6 shadow-sm dark:bg-zinc-950">
        <h2 className="text-xl font-semibold">Client Dashboard Visibility</h2>

        {visibility ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <VisibilityItem name="Progress" enabled={visibility.progress} />

            <VisibilityItem name="Milestones" enabled={visibility.milestones} />

            <VisibilityItem
              name="Site Updates"
              enabled={visibility.site_updates}
            />

            <VisibilityItem name="Photos" enabled={visibility.photos} />

            <VisibilityItem name="Documents" enabled={visibility.documents} />

            <VisibilityItem name="Issues" enabled={visibility.issues} />

            <VisibilityItem name="Decisions" enabled={visibility.decisions} />

            <VisibilityItem
              name="Change Orders"
              enabled={visibility.change_orders}
            />
          </div>
        ) : (
          <p className="mt-4 text-muted-foreground">
            No visibility settings have been configured.
          </p>
        )}
      </div>
    </div>
  );
}

function VisibilityItem({ name, enabled }: { name: string; enabled: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-md border p-3">
      <span>{name}</span>

      <span
        className={
          enabled
            ? "font-medium text-green-600"
            : "font-medium text-muted-foreground"
        }
      >
        {enabled ? "Enabled" : "Disabled"}
      </span>
    </div>
  );
}
