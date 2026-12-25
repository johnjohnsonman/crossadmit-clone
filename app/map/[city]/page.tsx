import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import WorldUniversityMap from "@/components/WorldUniversityMap";
import {
  getMapCityBySlug,
  getMapFeaturedCities,
  getMapSummaryBundle,
} from "@/lib/mapStore";
import type { MapUniSummary } from "@/lib/mapTypes";

export const revalidate = 300;
export const dynamicParams = true;

export function generateStaticParams() {
  return getMapFeaturedCities().map((c) => ({ city: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city: citySlug } = await params;
  const city = getMapCityBySlug(citySlug);
  if (!city) {
    return { title: "City Map Not Found | CrossAdmit" };
  }
  const isKr = city.countryCode === "KR";
  const title = isKr
    ? `${city.name.ko} 대학교 지도 · ${city.universityCount}개교 CrossAdmit 순위 & 합격 DB | ${city.name.en} Universities`
    : `${city.name.en} (${city.name.ko}) Universities Map · ${city.universityCount} Schools CrossAdmit Rankings & DB`;
  const description = isKr
    ? `${city.summary.ko} 각 대학의 CrossAdmit Rate, 국내·글로벌 순위, 최다 중복합격 라이벌과 누적 합격 DB를 지도와 리스트로 한눈에 비교하세요.`
    : `${city.summary.en} Compare CrossAdmit preference rates, global rankings, top cross-admit rivals, and real admissions records on an interactive map.`;
  const canonical = `https://www.crossadmit.com/map/${city.slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "CrossAdmit",
      type: "website",
    },
  };
}

export default async function CityMapPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city: citySlug } = await params;
  const city = getMapCityBySlug(citySlug);
  if (!city) notFound();

  const bundle = getMapSummaryBundle();
  const uniBySlug = new Map(bundle.universities.map((u) => [u.slug, u]));
  const cityUnis: MapUniSummary[] = city.universitySlugs
    .map((sl) => uniBySlug.get(sl))
    .filter((u): u is MapUniSummary => Boolean(u));

  const relatedCities = getMapFeaturedCities()
    .filter((c) => c.slug !== city.slug)
    .sort((a, b) => {
      const aSame = a.countryCode === city.countryCode ? 1 : 0;
      const bSame = b.countryCode === city.countryCode ? 1 : 0;
      if (aSame !== bSame) return bSame - aSame;
      return b.totalDbCount - a.totalDbCount;
    })
    .slice(0, 12);

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${city.name.en} (${city.name.ko}) Universities — CrossAdmit Map`,
    url: `https://www.crossadmit.com/map/${city.slug}`,
    numberOfItems: cityUnis.length,
    itemListElement: cityUnis.map((u, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: u.name.en,
      url: `https://www.crossadmit.com/univ/${u.slug}`,
    })),
  };

  return (
    <div className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }}
      />

      {/* Interactive Split-Screen Map Focused Directly on This City (lean SSR props + cached /api/map/summary!) */}
      <WorldUniversityMap
        initialUniversities={cityUnis}
        initialCities={[city, ...relatedCities]}
        totalUniversitiesHint={bundle.totalUniversities}
        totalDbRecords={bundle.totalDbRecords}
        initialCitySlug={city.slug}
      />

      {/* Chairpedia-style SSR City Board: Concise City Intro + Complete University Table */}
      <section className="max-w-7xl mx-auto px-4 py-10 border-t border-slate-800/70 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Link href="/map" className="hover:text-[#FDE047]">
                World Map
              </Link>
              <span>/</span>
              <span>{city.country}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              {city.name.ko} ({city.name.en}) 대학 게시판
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              {city.summary.ko}
            </p>
            <p className="text-xs text-slate-500">
              {city.summary.en}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-xl border border-slate-800 bg-[#0E1523] px-4 py-2.5">
              <div className="text-[10px] text-slate-400">소속 대학</div>
              <div className="text-base font-black font-mono mt-0.5">
                {city.universityCount}개교
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0E1523] px-4 py-2.5">
              <div className="text-[10px] text-slate-400">도시 누적 DB</div>
              <div className="text-base font-black font-mono text-[#FDE047] mt-0.5">
                {city.totalDbCount.toLocaleString()}건
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0E1523] px-4 py-2.5">
              <div className="text-[10px] text-slate-400">평균 Rate</div>
              <div className="text-base font-black font-mono text-emerald-400 mt-0.5">
                {city.avgCrossAdmitRate.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        {/* Clean Minimalist University List Table */}
        <div className="rounded-2xl border border-slate-800 bg-[#0E1523] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-bold text-slate-400">
                <th className="py-3 px-4 w-12 text-right">#</th>
                <th className="py-3 px-4">대학 (University)</th>
                <th className="py-3 px-4 text-right">크로스어드밋 스코어</th>
                <th className="py-3 px-4 text-right">크로스어드밋 스코어 순위</th>
                <th className="py-3 px-4 text-right">누적 DB</th>
                <th className="py-3 px-4">최다 중복합격 라이벌</th>
                <th className="py-3 px-4 text-right">바로가기</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {cityUnis.map((u, idx) => (
                <tr key={u.slug} className="hover:bg-[#141E30] transition">
                  <td className="py-3 px-4 text-right font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-3 px-4">
                    <Link
                      href={`/univ/${u.slug}`}
                      className="inline-flex items-center gap-2.5 font-bold hover:text-[#FDE047]"
                    >
                      {u.logoUrl && (
                        <span className="w-6 h-6 rounded-md bg-white p-0.5 inline-flex items-center justify-center shrink-0">
                          <img
                            src={u.logoUrl}
                            alt={u.shortName}
                            loading="lazy"
                            className="w-full h-full object-contain"
                          />
                        </span>
                      )}
                      <span>
                        {u.region === "KR" ? u.name.ko : `${u.name.en} (${u.name.ko})`}
                      </span>
                    </Link>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-black text-emerald-400">
                    {u.crossAdmitRate.toFixed(1)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-slate-300">
                    #{u.countryRank} ({u.countryCode}) · G#{u.globalRank}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-100">
                    {u.dbCount.toLocaleString()}건
                  </td>
                  <td className="py-3 px-4">
                    {u.topRival ? (
                      <Link
                        href={`/vs/${u.topRival.pairSlug}`}
                        className="text-slate-300 hover:text-[#FDE047] hover:underline"
                      >
                        vs {u.topRival.koName} ({u.topRival.total}건 · {u.topRival.winRate}%)
                      </Link>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    <Link
                      href={`/raw?schools=${encodeURIComponent(u.slug)}`}
                      className="text-[#FDE047] hover:underline font-bold"
                    >
                      DB
                    </Link>
                    <Link
                      href={`/univ/${u.slug}`}
                      className="text-slate-400 hover:text-white"
                    >
                      라운지
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Related City Boards */}
        <div>
          <h3 className="text-xs font-bold text-slate-400 mb-3">
            다른 주요 대학 도시 · Other University Cities
          </h3>
          <div className="flex flex-wrap gap-2">
            {relatedCities.map((c) => (
              <Link
                key={c.slug}
                href={`/map/${c.slug}`}
                className="rounded-lg border border-slate-800 bg-[#0E1523] hover:border-[#FDE047]/70 px-3 py-1.5 text-xs font-semibold text-slate-200 transition"
              >
                {c.name.ko} <span className="font-mono text-[#FDE047] ml-1">{c.universityCount}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
