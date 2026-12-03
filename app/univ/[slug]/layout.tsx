import type { Metadata } from "next";
import { getUniversityBySlugOrName } from "@/lib/dataStore";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const uni = getUniversityBySlugOrName(slug);

  if (!uni) {
    return { title: "대학 라운지 | CrossAdmit" };
  }

  const title = `${uni.name.ko} (${uni.name.en}) 라운지 — 입시·공지·뉴스·합격DB | CrossAdmit`;
  const description = `${uni.name.ko} (${uni.city}, ${uni.country}) 공식 입학 공지, 최신 뉴스, 유튜브 영상, 복수합격 통계 및 8개 통합 게시판 아카이브.`;

  return {
    title,
    description,
    keywords: [
      uni.name.ko,
      uni.name.en,
      uni.shortName,
      "입시",
      "복수합격",
      uni.region === "KR" ? "Study in Korea" : "Global Admissions",
      "대학 라운지",
    ],
    openGraph: {
      title,
      description,
      type: "website",
    },
  };
}

export default function UniversitySlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
