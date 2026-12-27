import type { Metadata } from "next";
import { Suspense } from "react";
import ConnectApplyClient from "@/components/ConnectApplyClient";

export const metadata: Metadata = {
  title: "30초 선배 멘토 등록 — 내 학과 후배·유학생에게 알려주기 | CrossAdmit Connect",
  description:
    "얼굴 사진·로그인 없이 30초 만에 학교·학과 선배로 등록하세요. 후배와 유학생에게 학과 분위기·입시·진로를 알려주고 10만+ 전체 합격 DB 30일 무료 이용권도 바로 받으세요.",
  alternates: { canonical: "https://www.crossadmit.com/connect/apply" },
};

export default function ConnectApplyPage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-2xl mx-auto px-4 py-12">
          <div className="nb-box bg-white p-8 text-center text-sm font-black">로딩 중...</div>
        </main>
      }
    >
      <ConnectApplyClient />
    </Suspense>
  );
}
