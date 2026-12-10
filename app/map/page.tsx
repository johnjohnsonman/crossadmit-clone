import type { Metadata } from "next";
import WorldUniversityMap from "@/components/WorldUniversityMap";

export const metadata: Metadata = {
  title: "전 세계 1,142개 대학 지도 · 캠퍼스 위성 아틀라스 | World University Map",
  description:
    "전 세계 120개국 1,142개 명문 대학과 한국 유학(Study in Korea 252개교) 캠퍼스를 일반·위성·다크 인터랙티브 세계 지도에서 탐색하고 대학 라운지·VS 비교·합격 DB로 바로 이동하세요.",
  alternates: { canonical: "https://www.crossadmit.com/map" },
};

export default function MapPage() {
  return <WorldUniversityMap />;
}
