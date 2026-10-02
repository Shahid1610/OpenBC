import { fetchAuditLogs, type AuditEntryRow } from "../actions";
import { AuditLogTable } from "./audit-log-table";

export default async function AdminAuditLogsPage() {
  const data = await fetchAuditLogs();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Audit Logs</h1>
        <p className="mt-1 text-muted-foreground">
          Platform-wide audit trail across all organizations
        </p>
      </div>
      <AuditLogTable
        entries={data.entries as (AuditEntryRow & { orgName: string | null })[]}
        orgNames={data.orgNames}
      />
    </div>
  );
}