import type { Metadata } from "next";
import PartnersHubClient from "@/components/PartnersHubClient";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "비즈니스 · 광고 · Study in Korea 파트너스 입점 문의 | CrossAdmit",
  description:
    "335만+ 글로벌 수험생과 한국 유학(Study in Korea) 외국인 유학생 대상 공식 광고 단가표 PDF, 입시컨설팅·어학원·주거·이사·비자·유심 파트너 입점 안내 및 실시간 제휴 문의.",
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
