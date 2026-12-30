import type { Metadata } from "next";
import PartnersHubClient from "@/components/PartnersHubClient";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "대학 입학처 홍보 · 비즈니스 · 광고 · Study in Korea 파트너스 | CrossAdmit",
  description:
    "월 18.6만+ 구글 자연 검색 노출! 한국 대학 입학처·지역대학·전문대 신입생 유치 공식 패키지, VS 비교 페이지 스폰서십, Study in Korea 유학·주거·어학 파트너스 입점 및 광고 단가표 PDF를 확인하세요.",
  alternates: { canonical: "https://www.crossadmit.com/partners" },
  openGraph: {
    title: "CrossAdmit Business, Advertising & Study-in-Korea Partners",
    description:
      "Official 2026 Media Kit PDF, transparent ad rate card, and Study-in-Korea verified partner onboarding.",
    url: "https://www.crossadmit.com/partners",
    siteName: "CrossAdmit",
    type: "website",
  },
};

export default function PartnersPage() {
  return <PartnersHubClient />;
}
