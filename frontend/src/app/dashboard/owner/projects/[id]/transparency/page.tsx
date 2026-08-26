import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ToggleSwitch } from "./toggle-client";
import { VISIBILITY_CATEGORIES } from "./types";
import type { VisibilityCategory } from "./types";

export default async function TransparencyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: settings } = await supabase
    .from("project_visibility_settings")
    .select("*")
    .eq("project_id", id)
    .single();

  if (!settings) {
    notFound();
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
                projectId={id}
                initialValue={settings[category as VisibilityCategory] as boolean}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
