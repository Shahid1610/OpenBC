import { fetchPlatformSettings, fetchPlans } from "../actions";
import { SettingsPanel } from "./settings-panel";

export default async function AdminSettingsPage() {
  const [settings, plans] = await Promise.all([
    fetchPlatformSettings(),
    fetchPlans(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-muted-foreground">
          Platform configuration — registration, billing defaults, email, and pricing
        </p>
      </div>
      <SettingsPanel settings={settings} plans={plans} />
    </div>
  );
}