import { Suspense } from "react";
import type { Metadata } from "next";
import RawDatasetExplorer from "@/components/RawDatasetExplorer";

export const metadata: Metadata = {
  title: "전체 로우 데이터셋 (100,000+ 합격·복수합격 원본)",
  description:
    "전 세계 170개국 7,054개 대학 100,000+건 실제 합격·복수합격 선택 로우 데이터를 연도·전형·대학 조합·스펙·후기 기준으로 한눈에 탐색하세요.",
  alternates: { canonical: "https://www.crossadmit.com/raw" },
};

export default function RawDatasetPage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-[1640px] mx-auto px-4 py-10">
          <div className="nb-box bg-white p-12 text-center text-sm font-black text-stone-500">
            전체 로우 데이터셋을 불러오는 중입니다...
          </div>
        </main>
      }
    >
      <RawDatasetExplorer />
    </Suspense>
  );
}
