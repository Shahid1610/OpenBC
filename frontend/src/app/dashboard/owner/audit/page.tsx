import { Suspense } from "react";
import { getAuditLogs, getOrgProjects } from "./actions";
import { AuditLogList } from "./audit-log-list";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import BackToDashboard from "@/components/shared/back-to-dashboard";

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; project?: string }>;
}) {
  const params = await searchParams;
  const page = Number(params.page) || 1;
  const projectFilter = params.project || null;

  const [auditData, projects] = await Promise.all([
    getAuditLogs(page, projectFilter),
    getOrgProjects(),
  ]);

  return (
    <div className="space-y-6">
      <BackToDashboard />
      <Card>
        <CardHeader>
          <CardTitle>Audit Log</CardTitle>
          <CardDescription>
            Track changes across your organization. Every visibility toggle and project action is
            recorded here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
            <AuditLogList
              entries={auditData.entries}
              total={auditData.total}
              page={auditData.page}
              pageSize={auditData.pageSize}
              projects={projects}
              selectedProjectId={projectFilter}
            />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
