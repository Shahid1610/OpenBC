import { notFound } from "next/navigation";
import { fetchOrgDetail, fetchPlans } from "../../actions";
import { OrgDetail } from "./org-detail";

export default async function OrgDetailPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const [detail, plans] = await Promise.all([fetchOrgDetail(orgId), fetchPlans()]);
  if (!detail) notFound();
  return (
    <OrgDetail
      detail={detail}
      plans={plans.map((p) => ({ id: p.id, name: p.name }))}
    />
  );
}