import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{
    projectId: string;
  }>;
};

export default async function ProfitabilityRedirect({ params }: PageProps) {
  const { projectId } = await params;
  redirect(`/dashboard/owner/projects/${projectId}/accounts`);
}