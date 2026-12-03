import type { Metadata } from "next";
import CrossAdmitTierStudio from "@/components/CrossAdmitTierStudio";

export const metadata: Metadata = {
  title: "Cross-Admit 대학 선호도 티어표 · 16강 월드컵 · 숏폼 카드 스튜디오 | CrossAdmit",
  description:
    "미국·글로벌 입시의 진짜 대학 선호도 지표 Cross-Admit(동시합격 선택률) 기반으로 전 세계 48개국 410개 대학 S~D 티어표, 16강 월드컵, 틱톡/쇼츠/인스타/페북 카드를 확인하고 공유하세요.",
};

export default function TierStudioPage() {
  return <CrossAdmitTierStudio />;
}
