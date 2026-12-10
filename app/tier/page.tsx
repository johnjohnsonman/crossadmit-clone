import { Suspense } from "react";
import type { Metadata } from "next";
import CrossAdmitTierStudio from "@/components/CrossAdmitTierStudio";

export const metadata: Metadata = {
  title: "Cross-Admit 승률(%) 구간표 · 16강 선호도 월드컵 | CrossAdmit",
  description:
    "실측 동시합격(Cross-Admit) 승률 % 구간별(65%+, 55~64%, 45~54%, 35~44%, 35% 미만) 글로벌 대학 분포표와 16강 선호도 월드컵을 탐색하세요.",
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
