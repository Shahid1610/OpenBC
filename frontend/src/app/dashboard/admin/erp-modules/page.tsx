import { fetchModuleCatalog, fetchEnabledModuleKeys, fetchOrganizations } from "../actions";
import { ErpModulesPage } from "./erp-modules-page";

export default async function AdminErpModulesPage() {
  const [modules, enabledMap, orgs] = await Promise.all([
    fetchModuleCatalog(),
    fetchEnabledModuleKeys(),
    fetchOrganizations(),
  ]);

  const counts = new Map<string, number>();
  for (const orgId of enabledMap.keys()) {
    for (const key of enabledMap.get(orgId) ?? []) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return <ErpModulesPage modules={modules} counts={counts} orgs={orgs} />;
}