import RecordCardStudio from "@/components/RecordCardStudio";

export default async function CardDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  return <RecordCardStudio submissionId={id} isNew={sp.new === "1"} />;
}
