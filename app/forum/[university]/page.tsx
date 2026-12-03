import { redirect } from "next/navigation";
import { getUniversityBySlugOrName } from "@/lib/dataStore";

export default async function LegacyForumUniversityPage({
  params,
}: {
  params: Promise<{ university: string }>;
}) {
  const { university } = await params;
  const found = getUniversityBySlugOrName(university);
  if (found) {
    redirect(`/univ/${found.slug}`);
  }
  redirect("/lounge");
}
