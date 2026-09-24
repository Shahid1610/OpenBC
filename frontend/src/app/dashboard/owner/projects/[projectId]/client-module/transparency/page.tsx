import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/server/friendly-errors";
import { ErrorBanner } from "@/components/ui/error-banner";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ToggleSwitch } from "./toggle-client";
import { VISIBILITY_CATEGORIES } from "./types";
import type { VisibilityCategory } from "./types";

export default async function TransparencyPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createClient();

  let settings: Record<string, boolean> = {};

  try {
    const { data, error } = await supabase
      .from("project_visibility_settings")
      .select("*")
      .eq("project_id", projectId)
      .single();

    if (error || !data) {
      throw new Error(
        friendlyDbError(error, "Couldn't load transparency settings. Please try again.")
      );
    }

    settings = data as Record<string, boolean>;
  } catch (error) {
    return (
      <div className="p-4 md:p-6">
        <ErrorBanner title="Couldn't load transparency settings">
          {error instanceof Error
            ? error.message
            : "Something went wrong. Please refresh the page and try again."}
        </ErrorBanner>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Transparency Console</CardTitle>
          <CardDescription>
            Control which categories the client can see. Toggle off to hide a category from the
            client portal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {VISIBILITY_CATEGORIES.map((category) => (
              <ToggleSwitch
                key={category}
                category={category}
                projectId={projectId}
                initialValue={settings[category as VisibilityCategory] as boolean}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      <Link
        href={`/dashboard/owner/audit?project=${projectId}`}
        className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        View audit history for this project →
      </Link>
    </div>
  );
}
