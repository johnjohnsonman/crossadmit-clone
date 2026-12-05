import type { Metadata } from "next";
import GlobalRankingsClient from "@/components/GlobalRankingsClient";
import { getUniversities } from "@/lib/dataStore";

const BASE_URL = "https://www.crossadmit.com";

export const metadata: Metadata = {
  title: "2026 Global Cross-Admit University Rankings | Revealed Preference Leaderboard",
  description:
    "Compare 1,037 global universities across 120 countries by real Cross-Admit Revealed Preference — where dual-admitted students actually enroll, head-to-head win rates, and official government admissions disclosures.",
  alternates: { canonical: `${BASE_URL}/rankings` },
  keywords: [
    "cross admit rankings",
    "revealed preference university rankings",
    "global university rankings 2026",
    "college cross admit yield",
    "동시합격 대학 순위",
    "대학 선호도 랭킹",
    "크로스어드밋",
  ],
  openGraph: {
    title: "2026 Global Cross-Admit University Rankings | CrossAdmit",
    description:
      "Where dual-admitted students actually enroll across 1,037 global universities in 120 countries.",
    url: `${BASE_URL}/rankings`,
    siteName: "CrossAdmit",
    type: "website",
  },
};

export default function RankingsPage() {
  const allUnis = getUniversities();
  const top20 = [...allUnis]
    .sort((a, b) => b.yieldRate - a.yieldRate)
    .slice(0, 20);

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "2026 Global Cross-Admit Revealed Preference University Rankings",
    url: `${BASE_URL}/rankings`,
    numberOfItems: allUnis.length,
    itemListElement: top20.map((u, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: u.name.en,
      url: `${BASE_URL}/univ/${u.slug}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }}
      />
      <GlobalRankingsClient />
    </>
  );
}
