import { fetchBuilders, type OrgBuildersRow } from "../actions";
import { BuildersList } from "./_components/builders-list";

export default async function AdminBuildersPage() {
  const rows: OrgBuildersRow[] = await fetchBuilders();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Builders</h1>
          <p className="mt-1 text-muted-foreground">
            All construction companies on the platform
          </p>
        </div>
      </div>
      <BuildersList rows={rows} />
    </div>
  );
}