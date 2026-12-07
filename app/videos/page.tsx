import type { Metadata } from "next";
import { getUniversities } from "@/lib/dataStore";
import UniversityVideosClient, {
  type AggregatedUniversityVideo,
  type VideoUniversitySummary,
} from "@/components/UniversityVideosClient";

export const revalidate = 300;

const BASE_URL = "https://www.crossadmit.com";

export const metadata: Metadata = {
  title: "전 세계 대학별 유튜브 영상 아카이브 — 캠퍼스 투어·입시·재학생 브이로그",
  description:
    "서울대·연세대·고려대·KAIST부터 Harvard·MIT·Oxford·도쿄대·칭화대·USP까지 전 세계 주요 대학의 공식 유튜브 영상, 캠퍼스 투어, 입시 안내, 재학생 브이로그를 한눈에 모아보세요.",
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
  keywords: [
    "대학 유튜브",
    "캠퍼스 투어",
    "대학교 브이로그",
    "university campus tour",
    "college vlog",
    "서울대 유튜브",
    "연세대 유튜브",
    "해외 대학 캠퍼스 투어",
    "韓国大学 キャンパスツアー",
    "韩国大学 校园游览",
  ],
};

export default function UniversityVideosPage() {
  const unis = getUniversities();

  const videos: AggregatedUniversityVideo[] = [];
  const uniSummaries: VideoUniversitySummary[] = [];

  for (const u of unis) {
    const valid = (u.youtube || []).filter((v) => Boolean(v.youtubeId));
    if (valid.length === 0) continue;

    uniSummaries.push({
      slug: u.slug,
      name: u.name,
      shortName: u.shortName,
      region: u.region,
      country: u.country,
      countryCode: u.countryCode,
      city: u.city,
      color: u.color,
      logoUrl: u.logoUrl,
      videoCount: valid.length,
      yieldRate: u.yieldRate,
    });

    for (const v of valid) {
      videos.push({
        id: v.id,
        youtubeId: v.youtubeId!,
        title: v.title,
        channel: v.channel,
        duration: v.duration,
        views: v.views,
        tag: v.tag || "공식 채널",
        univSlug: u.slug,
        univName: u.name,
        univShort: u.shortName,
        univRegion: u.region,
        univCountryCode: u.countryCode,
        univColor: u.color,
        univLogoUrl: u.logoUrl,
      });
    }
  }

  // Prioritize KR + high-yield global universities first, interleaved cleanly
  uniSummaries.sort((a, b) => {
    const krA = a.region === "KR" ? 1 : 0;
    const krB = b.region === "KR" ? 1 : 0;
    if (krB !== krA) return krB - krA;
    return b.yieldRate - a.yieldRate || b.videoCount - a.videoCount;
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "CrossAdmit Global University YouTube Video Archive",
    description: `${videos.length.toLocaleString()} official campus tours, admissions guides, and student life videos across ${uniSummaries.length.toLocaleString()} universities worldwide.`,
    url: `${BASE_URL}/videos`,
    numberOfItems: videos.length,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <UniversityVideosClient videos={videos} universities={uniSummaries} />
    </>
  );
}
