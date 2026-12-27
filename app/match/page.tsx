import type { Metadata } from "next";
import { Suspense } from "react";
import SpecMatcherClient from "@/components/SpecMatcherClient";

const BASE_URL = "https://www.crossadmit.com";

export const metadata: Metadata = {
  title: "내 스펙 유사 합격·불합격자 매칭기 · GPA/SAT/내신 입시 리얼리티 체크 | CrossAdmit",
  description:
    "실제 105,700+건의 글로벌 대학 합격·대기·불합격 데이터에서 내 GPA, SAT, ACT, 내신, 전공과 가장 비슷한 지원자들이 어디에 합격하고 어디서 불합격했는지 바로 비교하세요.",
  alternates: { canonical: `${BASE_URL}/match` },
  keywords: [
    "합격자 스펙 매칭",
    "미국 대학 합격 스펙",
    "불합격 스펙 비교",
    "GPA SAT chance me",
    "real college results matcher",
    "admitted vs rejected stats",
    "crossadmit",
  ],
  openGraph: {
    title: "내 스펙 유사 합격·불합격자 매칭기 | CrossAdmit",
    description:
      "실제 105,700+건의 합격·대기·불합격 DB에서 나와 스펙이 비슷한 지원자들의 결과를 바로 확인하세요.",
    url: `${BASE_URL}/match`,
    siteName: "CrossAdmit",
    type: "website",
  },
};

export default function SpecMatcherPage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-7xl mx-auto px-4 py-12">
          <div className="nb-box bg-white p-10 text-center text-sm font-black text-stone-600">
            유사 스펙 매칭 엔진을 불러오는 중입니다...
          </div>
        </main>
      }
    >
      <SpecMatcherClient />
    </Suspense>
  );
}
