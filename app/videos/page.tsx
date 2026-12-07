import type { Metadata } from "next";
import { getUniversities } from "@/lib/dataStore";
import UniversityVideosClient, {
  type AggregatedUniversityVideo,
  type VideoUniversitySummary,
  type VideoTopicKey,
} from "@/components/UniversityVideosClient";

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

function classifyRichTopic(title: string, rawTag?: string): VideoTopicKey {
  const t = `${rawTag || ""} ${title}`;
  if (/유학·장학금|scholarship|international|study abroad|study in korea|exchange|gks|topik|유학|장학|교환학생|韩国留学|韓国留学|외국인/i.test(t)) {
    return "abroad";
  }
  if (/캠퍼스 투어|tour|campus|walk|캠퍼스|투어|탐방|구경|기숙사|도서관/i.test(t)) {
    return "tour";
  }
  if (/합격·입시|admit|admission|apply|accept|합격|입학|입시|모집|전형|수시|정시|면접|논술|stats/i.test(t)) {
    return "admissions";
  }
  if (/재학생 브이로그|vlog|day in|student life|week in|life at|재학생|브이로그|생활|일상|하루|학식|공부/i.test(t)) {
    return "vlog";
  }
  if (/축제·동아리|festival|sport|club|music|concert|cheer|축제|동아리|응원|연고전|고연전|아카라카|입실렌티|스포츠|공연/i.test(t)) {
    return "culture";
  }
  if (/lecture|professor|research|science|ai|tech|engineering|medicine|교수|강의|특강|연구|반도체|의대|학과|전공|실험/i.test(t)) {
    return "academic";
  }
  if (/commencement|graduation|career|alumni|job|startup|졸업|취업|진로|동문|창업|선배/i.test(t)) {
    return "career";
  }
  return "official";
}

function parseNumericViews(v?: string): number {
  if (!v) return 0;
  const s = v.trim().toLowerCase();
  const koMan = s.match(/([\d.]+)\s*만/);
  if (koMan) return Math.round(parseFloat(koMan[1]) * 10_000);
  const koCheon = s.match(/([\d.]+)\s*천/);
  if (koCheon) return Math.round(parseFloat(koCheon[1]) * 1_000);
  const m = s.match(/([\d.]+)\s*m/);
  if (m) return Math.round(parseFloat(m[1]) * 1_000_000);
  const k = s.match(/([\d.]+)\s*k/);
  if (k) return Math.round(parseFloat(k[1]) * 1_000);
  const plain = parseFloat(s.replace(/[^0-9.]/g, ""));
  return Number.isFinite(plain) ? Math.round(plain) : 0;
}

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
      const topic = classifyRichTopic(v.title, v.tag);
      videos.push({
        id: v.id,
        youtubeId: v.youtubeId!,
        title: v.title,
        channel: v.channel,
        duration: v.duration || "YouTube",
        views: v.views || "YouTube",
        viewsNum: parseNumericViews(v.views),
        topic,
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

  uniSummaries.sort((a, b) => {
    const krA = a.region === "KR" ? 1 : 0;
    const krB = b.region === "KR" ? 1 : 0;
    if (krB !== krA) return krB - krA;
    return b.videoCount - a.videoCount || b.yieldRate - a.yieldRate;
  });

  // Sort default feed so high-signal topic videos (tour/admissions/vlog/abroad/culture) & popular views shine first!
  const TOPIC_BOOST: Record<VideoTopicKey, number> = {
    tour: 5,
    admissions: 5,
    vlog: 5,
    abroad: 4,
    culture: 4,
    academic: 2,
    career: 2,
    official: 1,
  };
  videos.sort((a, b) => {
    const scoreA = TOPIC_BOOST[a.topic] * 100 + Math.log10(Math.max(10, a.viewsNum)) * 20 + (a.univRegion === "KR" ? 15 : 0);
    const scoreB = TOPIC_BOOST[b.topic] * 100 + Math.log10(Math.max(10, b.viewsNum)) * 20 + (b.univRegion === "KR" ? 15 : 0);
    return scoreB - scoreA;
  });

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
      <UniversityVideosClient videos={videos} universities={uniSummaries} />
    </>
  );
}
