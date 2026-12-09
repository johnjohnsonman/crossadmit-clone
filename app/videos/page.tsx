import type { Metadata } from "next";
import UniversityVideosClient from "@/components/UniversityVideosClient";
import { buildUniversityVideosCatalog } from "@/lib/videosCatalog";

export const revalidate = 300;

const BASE_URL = "https://www.crossadmit.com";

export const metadata: Metadata = {
  title: "전 세계 대학별 유튜브 영상 아카이브 — 캠퍼스 투어·합격 후기·브이로그·유학",
  description:
    "서울대·연세대·고려대·KAIST·서울예대부터 Harvard·MIT·Oxford·도쿄대·칭화대·USP까지 전 세계 주요 대학의 유튜브 캠퍼스 투어, 합격 후기, 재학생 브이로그, 한국유학 영상을 주제별·대학별 필터로 한눈에 모아보세요.",
  alternates: {
    canonical: `${BASE_URL}/videos`,
    languages: {
      ko: `${BASE_URL}/videos?lang=ko`,
      en: `${BASE_URL}/videos?lang=en`,
      zh: `${BASE_URL}/videos?lang=zh`,
      ja: `${BASE_URL}/videos?lang=ja`,
      es: `${BASE_URL}/videos?lang=es`,
      pt: `${BASE_URL}/videos?lang=pt`,
      "x-default": `${BASE_URL}/videos`,
    },
  },
};

export default function UniversityVideosPage() {
  const { videos, uniSummaries } = buildUniversityVideosCatalog();

  // Pass top 48 curated videos on SSR for lean <520KB HTML (matches 36-card initial viewport); client hydrates full 4,597 catalog via /api/videos
  const initialVideos = videos.slice(0, 48);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "CrossAdmit Global University YouTube Video Archive",
    description: `${videos.length.toLocaleString()} YouTube campus tours, admissions reviews, student vlogs, and study abroad videos across ${uniSummaries.length.toLocaleString()} universities worldwide.`,
    url: `${BASE_URL}/videos`,
    numberOfItems: videos.length,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <UniversityVideosClient
        videos={initialVideos}
        totalVideoCount={videos.length}
        universities={uniSummaries}
      />
    </>
  );
}
