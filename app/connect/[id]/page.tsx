import type { Metadata } from "next";
import { notFound } from "next/navigation";
import StructuredData from "@/components/StructuredData";
import ConnectProfileClient from "@/components/ConnectProfileClient";
import { getConnectMentorById, queryConnectMentors } from "@/lib/connectStore";
import { sanitizePublicMentor } from "@/lib/connectTypes";

const BASE_URL = "https://www.crossadmit.com";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await Promise.resolve(params);
  const mentor = await getConnectMentorById(decodeURIComponent(id));
  if (!mentor) {
    return {
      title: "Mentor Not Found | CrossAdmit Connect",
      robots: { index: false, follow: true },
    };
  }

  const ps = mentor.primarySchool;
  const isKr = ps.countryCode === "KR";
  const title = isKr
    ? `${ps.name.ko} ${ps.major} 선배 커넥팅 (${mentor.nickname}) | CrossAdmit`
    : `${ps.name.en} ${ps.major} Student Mentor (${mentor.nickname}) | CrossAdmit Connect`;
  const description = (
    mentor.greeting ||
    mentor.intro ||
    `${ps.name.ko}(${ps.name.en}) ${ps.major} 실제 재학생·졸업생에게 커리큘럼, 입시, 유학, 진로를 1:1로 물어보세요.`
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 155);

  // Only index richer profiles (active with intro/reviews) to preserve Google 2026 crawl budget
  const isIndexable = mentor.isActiveLegacy && (mentor.intro.length >= 30 || mentor.reviews.length > 0);

  return {
    title,
    description,
    alternates: { canonical: `${BASE_URL}/connect/${encodeURIComponent(mentor.id)}` },
    robots: { index: isIndexable, follow: true },
    openGraph: {
      title,
      description,
      url: `${BASE_URL}/connect/${encodeURIComponent(mentor.id)}`,
      siteName: "CrossAdmit",
      type: "profile",
    },
  };
}

export default async function ConnectMentorProfilePage({ params }: PageProps) {
  const { id } = await Promise.resolve(params);
  const raw = await getConnectMentorById(decodeURIComponent(id));
  if (!raw) notFound();

  const mentor = sanitizePublicMentor(raw);
  const relatedFeed = await queryConnectMentors({
    school: mentor.primarySchool.slug || undefined,
    region: mentor.primarySchool.slug
      ? "all"
      : mentor.primarySchool.countryCode === "KR"
      ? "KR"
      : "INTL",
    limit: 6,
  });
  const related = relatedFeed.mentors.filter((m) => m.id !== mentor.id).slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: `${mentor.primarySchool.name.en} ${mentor.primarySchool.major} Mentor`,
    url: `${BASE_URL}/connect/${encodeURIComponent(mentor.id)}`,
    mainEntity: {
      "@type": "Person",
      name: mentor.nickname,
      affiliation: {
        "@type": "CollegeOrUniversity",
        name: mentor.primarySchool.name.en,
      },
      description: mentor.greeting || mentor.intro || `${mentor.primarySchool.major} student mentor`,
    },
  };

  return (
    <>
      <StructuredData data={jsonLd} />
      <ConnectProfileClient mentor={mentor} related={related} />
    </>
  );
}
