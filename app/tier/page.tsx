import { Suspense } from "react";
import type { Metadata } from "next";
import CrossAdmitTierStudio from "@/components/CrossAdmitTierStudio";

export const metadata: Metadata = {
  title: "Cross-Admit 대학 선호도 티어표 · 16강 월드컵 · 숏폼 카드 스튜디오 | CrossAdmit",
  description:
    "미국·글로벌 입시의 진짜 대학 선호도 지표 Cross-Admit(동시합격 선택률) 기반으로 전 세계 120개국 1,142개 대학 S~D 티어표, 16강 월드컵, 틱톡/쇼츠/인스타/페북 카드를 확인하고 공유하세요.",
  alternates: { canonical: "https://www.crossadmit.com/tier" },
};

export default function TierStudioPage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-7xl mx-auto px-4 py-12">
          <div className="nb-box bg-white p-10 text-center text-sm font-black text-stone-500">
            Cross-Admit 선호도 스튜디오를 불러오는 중입니다...
          </div>
        </main>
      }
    >
      <CrossAdmitTierStudio />
    </Suspense>
  );
}
