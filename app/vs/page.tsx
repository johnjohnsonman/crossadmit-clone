import type { Metadata } from "next";
import VsHubClient from "@/components/VsHubClient";
import { buildVsHubSnapshot } from "@/lib/homeSnapshot";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "대학 비교 (VS) — 실제 복수합격 선택 통계 & 블라인드 퀴즈 | CrossAdmit",
  description:
    "두 대학에 동시 합격한 학생들의 실제 최종 등록 비율(의대 vs 서울대, 서울대 vs 연세대, Harvard vs Stanford, Oxford vs Cambridge 등)을 인기순·최신순·박빙순으로 비교하고 블라인드 예측 퀴즈로 확인하세요.",
  alternates: {
    canonical: "https://www.crossadmit.com/vs",
  },
  openGraph: {
    title: "대학 비교 (VS) | CrossAdmit",
    description:
      "전 세계 1,142개 대학 동시합격자들의 실제 최종 선택 비율을 자유롭게 비교하세요.",
    url: "https://www.crossadmit.com/vs",
    siteName: "CrossAdmit",
    type: "website",
  },
};

export default function VsHubPage() {
  const snapshot = buildVsHubSnapshot();
  return <VsHubClient initialSnapshot={snapshot} />;
}
