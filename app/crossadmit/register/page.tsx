import type { Metadata } from "next";
import { Suspense } from "react";
import QuickGoRegisterClient from "@/components/QuickGoRegisterClient";

export const metadata: Metadata = {
  title: "10초 익명 기록 — 내 합격 · 최종 등록 대학 남기기 | CrossAdmit",
  description:
    "회원가입·로그인 없이 10초 만에 합격·최종 등록(및 선택적으로 불합격·대기·지원) 대학을 익명으로 남기고 10만+ 실측 합격 DB와 커뮤니티 학교 배지를 바로 받아가세요.",
  alternates: { canonical: "https://www.crossadmit.com/crossadmit/register" },
};

export default function CrossAdmitRegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-2xl mx-auto px-4 py-12">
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
