import { fetchBuilders, type OrgBuildersRow } from "../actions";
import { SubscriptionsList } from "./subscriptions-list";

export default async function AdminSubscriptionsPage() {
  const rows: OrgBuildersRow[] = await fetchBuilders();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Subscriptions</h1>
        <p className="mt-1 text-muted-foreground">
          Plan, billing cycle, and status for every organization
        </p>
      </div>
      <SubscriptionsList rows={rows} />
    </div>
  );
}