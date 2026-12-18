import type { Metadata } from "next";
import GuidesHubClient from "@/components/GuidesHubClient";
import StructuredData from "@/components/StructuredData";
import AffiliateToolkitStrip from "@/components/AffiliateToolkitStrip";
import AmazonContextualShelf from "@/components/AmazonContextualShelf";
import LeadMagnetModal from "@/components/LeadMagnetModal";
import { GUIDE_ARTICLES } from "@/lib/guidesData";

export const revalidate = 300;

const BASE_URL = "https://www.crossadmit.com";

export const metadata: Metadata = {
  title: "입시 · 한국 유학 가이드 블로그 & 무료 자료실 (비용 계산기 · D-Day 체크리스트) | CrossAdmit",
  description:
    "2026–2027 한국 유학 1년 총비용 계산기, GKS 정부초청장학금, TOPIK 장학, D-2/D-4 비자·ARC 체크리스트, 서울 유학생 주거, 영어트랙 TOP 15 및 실제 합격 데이터 분석 블로그와 무료 PDF 자료실.",
  alternates: { canonical: `${BASE_URL}/guides` },
  openGraph: {
    title: "CrossAdmit Guides, Study in Korea Cost Calculator & Free PDF Resource Library",
    description:
      "Data-backed Study in Korea & global admissions guides, interactive 1-year budget calculator, D-Day arrival checklist, and free PDF starter kit.",
    url: `${BASE_URL}/guides`,
    siteName: "CrossAdmit",
    type: "website",
  },
};

export default function GuidesPage() {
  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "CrossAdmit Admissions & Study in Korea Guides & Resource Library",
    url: `${BASE_URL}/guides`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: GUIDE_ARTICLES.map((a, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${BASE_URL}/guides/${a.slug}`,
        name: a.title.en,
      })),
    },
  };

  return (
    <>
      <StructuredData data={itemListSchema} />
      <GuidesHubClient />
      <div className="max-w-7xl mx-auto px-4 pb-6 space-y-5">
        <AffiliateToolkitStrip context="study-in-korea" sourcePath="/guides" />
        <AmazonContextualShelf mode="korea" sourcePath="/guides" />
      </div>
      <LeadMagnetModal sourcePath="/guides" />
    </>
  );
}
