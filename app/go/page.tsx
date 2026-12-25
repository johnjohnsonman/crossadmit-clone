import type { Metadata } from "next";
import { Suspense } from "react";
import QuickGoRegisterClient from "@/components/QuickGoRegisterClient";

export const metadata: Metadata = {
  title: "로그인 없이 10초 — 내 합격·최종 등록 대학 기록하기 | CrossAdmit",
  description:
    "2027 입시 합격 축하합니다! 회원가입·로그인 없이 10초 만에 합격한 대학과 최종 등록 대학을 익명으로 남기고 실시간 선택 통계를 바로 확인하세요.",
  alternates: { canonical: "https://www.crossadmit.com/go" },
  openGraph: {
    title: "2027 입시 — 로그인 없이 10초, 내 최종 등록 대학 기록하기",
    description:
      "합격한 대학과 최종 등록 대학을 익명으로 등록하면 실시간 크로스어드밋 레이트와 스코어가 바로 공개됩니다.",
    url: "https://www.crossadmit.com/go",
    type: "website",
  },
};

export default function QuickGoPage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-xl mx-auto px-4 py-12">
          <div className="nb-box bg-white p-8 text-center text-sm font-black">
            대학 목록을 불러오는 중입니다...
          </div>
        </main>
      }
    >
      <QuickGoRegisterClient />
    </Suspense>
  );
}
