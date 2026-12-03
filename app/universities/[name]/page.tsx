import { redirect } from "next/navigation";
import { getUniversityBySlugOrName } from "@/lib/dataStore";

export default async function LegacyUniversityNamePage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await params;
  const found = getUniversityBySlugOrName(name);
  if (found) {
    redirect(`/univ/${found.slug}`);
  }
  redirect("/lounge");
}
