import { fetchAccounts } from "../actions";
import { AccountsPage } from "./accounts-page";

export default async function AdminAccountsPage() {
  const rows: Awaited<ReturnType<typeof fetchAccounts>> = await fetchAccounts();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Accounts</h1>
        <p className="mt-1 text-muted-foreground">
          Billing periods across all organizations — record, verify, and track payments
        </p>
      </div>
      <AccountsPage rows={rows} />
    </div>
  );
}