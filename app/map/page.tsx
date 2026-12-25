import type { Metadata } from "next";
import Link from "next/link";
import WorldUniversityMap from "@/components/WorldUniversityMap";
import { getMapFeaturedCities, getMapSummaryBundle } from "@/lib/mapStore";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "전 세계 1,142개 대학 지도 · 도시별 CrossAdmit 순위 & DB | World University Map",
  description:
    "전 세계 120개국 1,142개 대학과 주요 대학 도시의 CrossAdmit Rate, 순위, 누적 합격 DB, 최다 중복합격 라이벌을 인터랙티브 세계 지도에서 한눈에 탐색하세요.",
  alternates: { canonical: "https://www.crossadmit.com/map" },
  openGraph: {
    title: "World University Map — CrossAdmit Rate, Rankings & Real DB",
    description:
      "Explore 1,142 universities across 167 cities with real CrossAdmit preference rates, rankings, and head-to-head overlap data.",
    url: "https://www.crossadmit.com/map",
    siteName: "CrossAdmit",
    type: "website",
  },
};

export default function MapPage() {
  const bundle = getMapSummaryBundle();
  const featuredCities = getMapFeaturedCities().slice(0, 48);

  return (
    <div className="min-h-screen">
      <WorldUniversityMap
        universities={bundle.universities}
        cities={bundle.cities}
        totalDbRecords={bundle.totalDbRecords}
      />

      {/* Chairpedia-style City Directory Below Map (SEO + direct city board entry) */}
      <section className="max-w-7xl mx-auto px-4 py-10 border-t border-slate-800/70">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-black tracking-tight">
              전 세계 주요 대학 도시 게시판 · Global University City Boards
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              도시를 선택하면 해당 도시 소개와 소속 대학들의 CrossAdmit Rate · 순위 · 누적 DB 리스트를 바로 확인할 수 있습니다.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {bundle.totalCities} cities · {bundle.totalUniversities.toLocaleString()} universities
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {featuredCities.map((c) => (
            <Link
              key={c.slug}
              href={`/map/${c.slug}`}
              className="rounded-xl border border-slate-800 bg-[#0E1523] hover:border-[#FDE047]/70 px-3.5 py-2.5 transition block group"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-100 group-hover:text-[#FDE047] truncate">
                  {c.name.ko}
                </span>
                <span className="text-[11px] font-mono font-bold text-[#FDE047] shrink-0">
                  {c.universityCount}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                {c.name.en} · DB {c.totalDbCount.toLocaleString()}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
