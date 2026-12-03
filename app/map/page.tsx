import type { Metadata } from "next";
import WorldUniversityMap from "@/components/WorldUniversityMap";

export const metadata: Metadata = {
  title: "세계 지도로 대학 찾기 | World University Map",
  description:
    "전 세계 108개 명문 대학과 한국 유학(Study in Korea) 대학을 인터랙티브 세계 지도에서 탐색하고 공지사항·선택 통계·커뮤니티 라운지로 바로 이동하세요.",
};

export default function MapPage() {
  return <WorldUniversityMap />;
}
