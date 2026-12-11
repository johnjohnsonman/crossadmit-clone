import { Suspense } from "react";
import type { Metadata } from "next";
import CrossAdmitTierStudio from "@/components/CrossAdmitTierStudio";

export const metadata: Metadata = {
  title: "대학교 이상형 월드컵 (국가별·테마별) · Cross-Admit 승률(%) 구간표 | CrossAdmit",
  description:
    "한국·미국·일본·영국·중국·유럽 등 17개 국가별·8개 테마별(캠퍼스 미모·공대/AI·의대·경영·가성비·한국유학) 대학교 이상형 월드컵과 실시간 진출 대진표, Cross-Admit 승률(%) 구간표를 즐겨보세요.",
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
