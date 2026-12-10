import type { Metadata } from "next";
import WorldUniversityMap, { type MapUniversity } from "@/components/WorldUniversityMap";
import { getUniversities } from "@/lib/dataStore";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "전 세계 1,142개 대학 지도 · 캠퍼스 위성 아틀라스 | World University Map",
  description:
    "전 세계 120개국 1,142개 명문 대학과 한국 유학(Study in Korea 252개교) 캠퍼스를 일반·위성·다크 인터랙티브 세계 지도에서 탐색하고 대학 라운지·VS 비교·합격 DB로 바로 이동하세요.",
  alternates: { canonical: "https://www.crossadmit.com/map" },
};

export default function MapPage() {
  const initialUniversities: MapUniversity[] = getUniversities().map((u) => ({
    slug: u.slug,
    name: u.name,
    shortName: u.shortName,
    country: u.country,
    countryCode: u.countryCode,
    region: u.region,
    city: u.city,
    lat: u.lat,
    lng: u.lng,
    color: u.color,
    type: u.type,
    hasMedical: u.hasMedical,
    studyInKorea: u.studyInKorea,
    yieldRate: u.yieldRate,
    members: u.members,
    logoUrl: u.logoUrl,
    coverPhotoUrl: u.coverPhotoUrl,
    coverGradient: u.coverGradient,
    topNotice: u.notices?.[0] || null,
    counts: {
      notices: u.notices?.length || 0,
      news: u.news?.length || 0,
      gallery: u.gallery?.length || 0,
      youtube: u.youtube?.length || 0,
      free: u.freePosts?.length || 0,
    },
  }));

  return <WorldUniversityMap initialUniversities={initialUniversities} />;
}
