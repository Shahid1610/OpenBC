import { fetchBackupRecords, fetchPlatformSettings } from "../actions";
import { BackupPanel } from "./backup-panel";

export default async function AdminBackupPage() {
  const [records, settings] = await Promise.all([
    fetchBackupRecords(),
    fetchPlatformSettings(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Backup</h1>
        <p className="mt-1 text-muted-foreground">
          Backup status and records — automatic engine will be wired to this page later
        </p>
      </div>
      <BackupPanel records={records} settings={settings} />
    </div>
  );
}