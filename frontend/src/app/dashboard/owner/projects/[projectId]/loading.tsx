import { PageSkeleton } from "@/components/shared/page-skeleton";

export default function ProjectLoading() {
  return <PageSkeleton title={false} cards={2} rows={8} />;
}