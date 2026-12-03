import type { Metadata } from "next";
import { getUniversityBySlugOrName } from "@/lib/dataStore";

const BASE_URL = "https://www.crossadmit.com";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const uni = getUniversityBySlugOrName(slug);
  if (!uni) {
    return { title: "University Lounge | CrossAdmit" };
  }

  const canonicalUrl = `${BASE_URL}/univ/${encodeURIComponent(uni.slug)}`;
  const isKr = uni.region === "KR";
  const title = isKr
    ? `${uni.name.ko} (${uni.name.en}) 합격 DB · 동시합격 VS · 공식 공시 · 자유게시판 | CrossAdmit`
    : `${uni.name.en} Cross-Admit Stats, Admissions DB, Campus Tours & Lounge | CrossAdmit`;

  const statSnippet = uni.officialStats?.competitionRate
    ? `공식 경쟁률 ${uni.officialStats.competitionRate}:1, 수시 ${uni.officialStats.susiRatio ?? "-"}% / 정시 ${uni.officialStats.jeongsiRatio ?? "-"}%.`
    : uni.officialStats?.acceptanceRate
    ? `Official Acceptance Rate ${uni.officialStats.acceptanceRate}%, Official Yield ${uni.officialStats.officialYieldRate ?? uni.yieldRate}%.`
    : uni.officialStats?.totalStudents
    ? `Official Enrollment ${uni.officialStats.totalStudents.toLocaleString()} students, Cross-Admit Preference Yield ${uni.yieldRate}%.`
    : `Cross-Admit Preference Yield ${uni.yieldRate}%.`;

  const description = isKr
    ? `${uni.name.ko} 실제 합격자 스펙·복수합격 선택 통계·대학알리미 공식 공시(${statSnippet})·캠퍼스 유튜브·로그인 없는 자유게시판을 한눈에 확인하세요.`
    : `Explore ${uni.name.en} (${uni.city}, ${uni.country}) real cross-admit enrollment stats, applicant specs & reviews, ${statSnippet} campus tour videos, and open student lounge.`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    keywords: [
      uni.name.en,
      uni.name.ko,
      uni.shortName,
      `${uni.name.en} cross admit`,
      `${uni.name.en} admissions`,
      `${uni.name.en} yield rate`,
      `${uni.name.ko} 합격 스펙`,
      `${uni.name.ko} 동시합격`,
    ],
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "CrossAdmit",
      type: "website",
      ...(uni.coverPhotoUrl ? { images: [{ url: uni.coverPhotoUrl }] } : {}),
    },
  };
}

export default async function UniversityLoungeLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const uni = getUniversityBySlugOrName(slug);

  const jsonLd = uni
    ? {
        "@context": "https://schema.org",
        "@type": "CollegeOrUniversity",
        name: uni.name.en,
        alternateName: [uni.name.ko, uni.shortName],
        url: uni.website,
        sameAs: [`${BASE_URL}/univ/${uni.slug}`],
        address: {
          "@type": "PostalAddress",
          addressLocality: uni.city,
          addressCountry: uni.countryCode,
        },
        ...(uni.coverPhotoUrl ? { image: uni.coverPhotoUrl } : {}),
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  );
}
