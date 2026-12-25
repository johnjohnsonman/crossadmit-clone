import type { Metadata } from "next";
import Link from "next/link";
import GlobalRankingsClient from "@/components/GlobalRankingsClient";
import { getUniversities } from "@/lib/dataStore";
import { RANKING_HUBS } from "@/lib/rankingHubs";

const BASE_URL = "https://www.crossadmit.com";

export const metadata: Metadata = {
  title: "2026–2027 Global CrossAdmit Score Rankings | CrossAdmit Rate Leaderboard",
  description:
    "Compare 1,142 global universities across 120 countries by real CrossAdmit Score & CrossAdmit Rate (2026–2027) — Ivy League, UC Schools, US CS/MBA/Law/Med, Korea SKY, UK Russell Group, Japan & China C9.",
  alternates: { canonical: `${BASE_URL}/rankings` },
  keywords: [
    "CrossAdmit Score",
    "CrossAdmit Rate",
    "크로스어드밋 스코어",
    "크로스어드밋 레이트",
    "cross admit rankings 2026",
    "revealed preference university rankings",
    "global university rankings 2026 2027",
    "대학 순위 랭킹",
    "크로스어드밋",
  ],
  openGraph: {
    title: "2026–2027 Global CrossAdmit Score Rankings | CrossAdmit",
    description:
      "Compare real CrossAdmit Score & CrossAdmit Rate across 1,142 global universities in 120 countries.",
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
    name: "2026–2027 Global Cross-Admit Revealed Preference University Rankings",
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
      <section className="max-w-7xl mx-auto px-3 sm:px-4 pb-8">
        <div className="nb-box bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-black text-[#111111]">
              그룹·전공·국가별 크로스어드밋 스코어 랭킹 허브 (2026–2027)
            </h2>
            <span className="text-xs font-bold text-stone-500">
              Curated CrossAdmit Score Leaderboards
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {RANKING_HUBS.map((hub) => (
              <Link
                key={hub.slug}
                href={`/rankings/${hub.slug}`}
                className="rounded-xl border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] p-3 transition block group"
              >
                <div className="text-[11px] font-black text-amber-700">{hub.badge}</div>
                <div className="text-sm font-black text-[#111111] group-hover:underline mt-0.5 line-clamp-2">
                  {hub.localePrimary === "ko"
                    ? hub.titleKo.replace(/\s*\(2026–2027\)/, "")
                    : hub.titleEn.replace(/\s*\(2026–2027\)/, "")}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
