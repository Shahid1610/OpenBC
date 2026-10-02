import { fetchSuperAdmins, type SuperAdminRow } from "../actions";
import { requireSuperAdmin } from "@/lib/server/admin";
import { SecurityPanel } from "./security-panel";

export default async function AdminSecurityPage() {
  const { userId } = await requireSuperAdmin();
  const admins: SuperAdminRow[] = await fetchSuperAdmins();
  const currentAdminId = userId;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Security</h1>
        <p className="mt-1 text-muted-foreground">
          Manage who has Super Admin access to this panel
        </p>
      </div>
      <SecurityPanel admins={admins} currentAdminId={currentAdminId} />
    </div>
  );
}