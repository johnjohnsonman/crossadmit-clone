import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BarChart3, ChevronRight, Flame, Trophy } from "lucide-react";
import { getRankingHubBySlug, RANKING_HUBS } from "@/lib/rankingHubs";
import { buildAllComparisons, getUniversities } from "@/lib/dataStore";
import UniversityEmblem from "@/components/UniversityEmblem";

export const revalidate = 600;
export const dynamicParams = false;

const BASE_URL = "https://www.crossadmit.com";

export function generateStaticParams() {
  return RANKING_HUBS.map((h) => ({ group: h.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ group: string }>;
}): Promise<Metadata> {
  const { group } = await params;
  const hub = getRankingHubBySlug(group);
  if (!hub) return { title: "Cross-Admit Rankings | CrossAdmit" };

  const canonical = `${BASE_URL}/rankings/${hub.slug}`;
  return {
    title: hub.seoTitle,
    description: hub.seoDescription,
    alternates: { canonical },
    keywords: hub.keywords,
    openGraph: {
      title: hub.seoTitle,
      description: hub.seoDescription,
      url: canonical,
      siteName: "CrossAdmit",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: hub.seoTitle,
      description: hub.seoDescription,
    },
  };
}

export default async function RankingHubPage({
  params,
}: {
  params: Promise<{ group: string }>;
}) {
  const { group } = await params;
  const hub = getRankingHubBySlug(group);
  if (!hub) notFound();

  const allUnis = getUniversities();
  const bySlug = new Map(allUnis.map((u) => [u.slug, u]));
  const slugSet = new Set(hub.schoolSlugs);

  const hubUnis = hub.schoolSlugs
    .map((s) => bySlug.get(s))
    .filter((u): u is NonNullable<typeof u> => Boolean(u))
    .sort((a, b) => b.yieldRate - a.yieldRate);

  const allComparisons = buildAllComparisons(false);

  // Real data-backed matchups strictly within this hub (or top cross-rivals involving hub schools)
  const internalMatchups = allComparisons
    .filter(
      (c) =>
        c.slug1 &&
        c.slug2 &&
        c.totalAdmitted >= 5 &&
        slugSet.has(c.slug1) &&
        slugSet.has(c.slug2)
    )
    .sort((a, b) => b.totalAdmitted - a.totalAdmitted)
    .slice(0, 12);

  // Compute head-to-head sample counts per school within this hub
  const h2hSamples = new Map<string, number>();
  for (const c of allComparisons) {
    if (c.slug1 && slugSet.has(c.slug1)) {
      h2hSamples.set(c.slug1, (h2hSamples.get(c.slug1) || 0) + c.totalAdmitted);
    }
    if (c.slug2 && slugSet.has(c.slug2)) {
      h2hSamples.set(c.slug2, (h2hSamples.get(c.slug2) || 0) + c.totalAdmitted);
    }
  }

  const leader = hubUnis[0];
  const runnerUp = hubUnis[1];
  const isKoPrimary = hub.localePrimary === "ko";
  const isJaPrimary = hub.localePrimary === "ja";
  const topPair = internalMatchups[0];

  const pickHubUniName = (slug: string | undefined, fallback: string) => {
    const u = slug ? bySlug.get(slug) : undefined;
    if (!u) return fallback;
    if (isKoPrimary) return u.name.ko;
    if (isJaPrimary) return u.name.ja || u.name.en;
    return u.name.en;
  };
  const hubTitle = isKoPrimary ? hub.titleKo : isJaPrimary && hub.titleJa ? hub.titleJa : hub.titleEn;
  const hubIntro = isKoPrimary ? hub.introKo : isJaPrimary && hub.introJa ? hub.introJa : hub.introEn;
  const topPairLeftName = topPair ? pickHubUniName(topPair.slug1, topPair.university1) : "";
  const topPairRightName = topPair ? pickHubUniName(topPair.slug2, topPair.university2) : "";

  const faqItems = isKoPrimary
    ? [
        {
          q: `${hub.titleKo} 1위는 어느 대학인가요?`,
          a: leader
            ? `2026–2027 CrossAdmit 실측 동시합격 선호도 기준 1위는 ${leader.name.ko}(선호도 지수 ${leader.yieldRate}%)${runnerUp ? `, 2위는 ${runnerUp.name.ko}(${runnerUp.yieldRate}%)` : ""}입니다.`
            : "실측 동시합격 표본을 기반으로 자동 집계됩니다.",
        },
        {
          q: `이 그룹에서 가장 치열한 동시합격 매치업은 무엇인가요?`,
          a: topPair
            ? `가장 많은 복수합격 표본(n=${topPair.totalAdmitted})이 집계된 대결은 ${topPairLeftName}(${topPair.percentage1}%) vs ${topPairRightName}(${topPair.percentage2}%)입니다.`
            : "상위 라이벌 대학 간 실제 등록 데이터를 지속적으로 업데이트하고 있습니다.",
        },
        {
          q: `CrossAdmit 선호도 순위는 일반 대학 랭킹과 무엇이 다른가요?`,
          a: "평판 설문이나 논문 수 공식 대신, 두 대학에 동시에 합격한 학생들이 실제로 어느 대학에 등록금을 내고 진학했는지(Revealed Preference)를 집계한 실질 선호도 순위입니다.",
        },
      ]
    : isJaPrimary
    ? [
        {
          q: `${hubTitle}で1位の大学はどこですか？`,
          a: leader
            ? `2026–2027年CrossAdmitの実測W合格データでは、1位は${leader.name.ja || leader.name.en}（選好度指数 ${leader.yieldRate}%）${runnerUp ? `、2位は${runnerUp.name.ja || runnerUp.name.en}（${runnerUp.yieldRate}%）` : ""}となっています。`
            : "実測のW合格進学先データをもとに自動集計しています。",
        },
        {
          q: `このグループで最も注目度の高いW合格対決はどれですか？`,
          a: topPair
            ? `最も多い実測標本（n=${topPair.totalAdmitted}）が集まっているのは ${topPairLeftName}（${topPair.percentage1}%）vs ${topPairRightName}（${topPair.percentage2}%）です。`
            : "各対決カードをクリックすると詳細な進学理由・併願データを確認できます。",
        },
        {
          q: `CrossAdmitのW合格ランキングは一般的な偏差値ランキングとどう違いますか？`,
          a: "模試の偏差値ではなく、2つの大学に両方合格（W合格）した受験生が実際にどちらの大学へ入学手続きをしたか（顕示選好）を集計した実測人気ランキングです。",
        },
      ]
    : [
        {
          q: `Which school ranks #1 in ${hub.titleEn}?`,
          a: leader
            ? `Based on 2026–2027 CrossAdmit revealed-preference data, ${leader.name.en} ranks #1 with a ${leader.yieldRate}% preference index${runnerUp ? `, followed by ${runnerUp.name.en} (${runnerUp.yieldRate}%)` : ""}.`
            : "Rankings are computed from observed dual-admit enrollment decisions.",
        },
        {
          q: `What is the biggest head-to-head cross-admit battle in this group?`,
          a: topPair
            ? `The largest observed dual-admit matchup is ${topPairLeftName} (${topPair.percentage1}%) vs ${topPairRightName} (${topPair.percentage2}%) with n=${topPair.totalAdmitted} recorded decisions.`
            : "Click any matchup card above to inspect detailed head-to-head stats and student decision reasons.",
        },
        {
          q: `How are Cross-Admit revealed preference rankings calculated?`,
          a: "Instead of subjective magazine formulas, CrossAdmit tracks where students admitted to multiple universities actually enroll, combining head-to-head win rates and official admissions outcomes.",
        },
      ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "CrossAdmit", item: BASE_URL },
          { "@type": "ListItem", position: 2, name: isKoPrimary ? "글로벌 랭킹" : isJaPrimary ? "ランキング" : "Rankings", item: `${BASE_URL}/rankings` },
          {
            "@type": "ListItem",
            position: 3,
            name: hubTitle,
            item: `${BASE_URL}/rankings/${hub.slug}`,
          },
        ],
      },
      {
        "@type": "ItemList",
        inLanguage: hub.localePrimary,
        name: hub.seoTitle,
        url: `${BASE_URL}/rankings/${hub.slug}`,
        numberOfItems: hubUnis.length,
        itemListElement: hubUnis.map((u, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: isKoPrimary ? u.name.ko : isJaPrimary ? u.name.ja || u.name.en : u.name.en,
          url: `${BASE_URL}/univ/${u.slug}`,
        })),
      },
      {
        "@type": "FAQPage",
        inLanguage: hub.localePrimary,
        mainEntity: faqItems.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };

  const siblingHubs = RANKING_HUBS.filter((h) => h.slug !== hub.slug);

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs font-bold text-stone-500">
        <Link href="/" className="hover:underline">CrossAdmit</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href="/rankings" className="hover:underline">
          {isKoPrimary ? "글로벌 랭킹" : isJaPrimary ? "グローバルランキング" : "Global Rankings"}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#111111] font-black">{hub.badge}</span>
      </nav>

      {/* Hero Header */}
      <section className="nb-box bg-white p-5 sm:p-7 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
            {hub.badge}
          </span>
          <span className="rounded-md bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-600">
            {isJaPrimary ? "2026–2027 最新実測" : "Updated 2026–2027 Cycle"}
          </span>
          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
            {hubUnis.length} {isKoPrimary ? "개 대학 실측 비교" : isJaPrimary ? "大学 実測比較" : "Universities Ranked"}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-[#111111] tracking-tight">
          {hubTitle}
        </h1>
        <p className="text-sm sm:text-base font-medium text-stone-600 max-w-3xl leading-relaxed">
          {hubIntro}
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/vs"
            className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
          >
            <BarChart3 className="w-4 h-4" />
            <span>{isKoPrimary ? "직접 대학 VS 비교하기" : isJaPrimary ? "2大学をW合格VS比較" : "Compare Any 2 Schools"}</span>
          </Link>
          <Link
            href="/poll"
            className="nb-btn bg-white text-[#111111] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
          >
            <Flame className="w-4 h-4 text-amber-500" />
            <span>{isKoPrimary ? "어디갈까요? 실시간 투표" : isJaPrimary ? "どっち選ぶ？リアルタイム投票" : "Live Decision Polls"}</span>
          </Link>
        </div>
      </section>

      {/* Main Leaderboard Table */}
      <section className="nb-box bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black text-[#111111] inline-flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>{isKoPrimary ? "동시합격 선호도 순위표" : isJaPrimary ? "W合格選好度ランキング" : "Revealed Preference Leaderboard"}</span>
          </h2>
          <span className="text-xs font-bold text-stone-500">
            {isKoPrimary ? "클릭 시 대학별 스펙·라이벌 DB 이동" : isJaPrimary ? "クリックで大学別併願データへ" : "Click any school for rivals & stats"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAFAF9] border-b border-stone-200 text-xs font-black text-stone-500">
                <th className="py-3 px-4 w-14 text-center">#</th>
                <th className="py-3 px-4">{isKoPrimary ? "대학" : isJaPrimary ? "大学" : "University"}</th>
                <th className="py-3 px-4 text-right">{isKoPrimary ? "선호도 지수" : isJaPrimary ? "選好度指数" : "Cross-Admit Index"}</th>
                <th className="py-3 px-4 text-right hidden sm:table-cell">{isKoPrimary ? "비교 표본" : isJaPrimary ? "比較標本" : "H2H Samples"}</th>
                <th className="py-3 px-4 text-right">{isKoPrimary ? "상세" : isJaPrimary ? "詳細" : "Profile"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {hubUnis.map((u, idx) => {
                const samples = h2hSamples.get(u.slug) || 0;
                return (
                  <tr key={u.slug} className="hover:bg-stone-50 transition">
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-black tabular ${
                          idx === 0
                            ? "bg-[#FDE047] text-[#111111]"
                            : idx === 1
                            ? "bg-stone-200 text-[#111111]"
                            : idx === 2
                            ? "bg-amber-100 text-amber-900"
                            : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Link href={`/univ/${u.slug}`} className="flex items-center gap-3 group">
                        <UniversityEmblem
                          shortName={u.shortName}
                          color={u.color}
                          logoUrl={u.logoUrl}
                          countryCode={u.countryCode}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm sm:text-base font-black text-[#111111] group-hover:underline truncate">
                            {isKoPrimary ? u.name.ko : isJaPrimary ? u.name.ja || u.name.en : u.name.en}
                          </div>
                          <div className="text-xs font-semibold text-stone-500 truncate">
                            {isKoPrimary || isJaPrimary ? u.name.en : `${u.city}, ${u.country}`}
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <div className="hidden md:block w-24 h-2 rounded-full bg-stone-200 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.min(100, Math.max(8, u.yieldRate))}%`, backgroundColor: u.color || "#3B82F6" }}
                          />
                        </div>
                        <span className="text-sm font-black text-[#111111] tabular">
                          {u.yieldRate}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right hidden sm:table-cell text-xs font-bold text-stone-500 tabular">
                      {samples > 0 ? `n=${samples.toLocaleString()}` : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/univ/${u.slug}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-[#FDE047] px-2.5 py-1 text-xs font-black text-[#111111] transition"
                      >
                        <span>{isKoPrimary ? "보기" : isJaPrimary ? "見る" : "View"}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Head-to-Head Rivalries inside this Hub (High-value SSR Internal Links) */}
      {internalMatchups.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-black text-[#111111]">
              {isKoPrimary ? "주요 라이벌 동시합격 매치업" : isJaPrimary ? "主要ライバル W合格対決" : "Top Head-to-Head Matchups"}
            </h2>
            <Link href="/vs" className="text-xs font-black text-stone-500 hover:underline">
              {isKoPrimary ? "전체 VS 비교 →" : isJaPrimary ? "全VS比較 →" : "All VS Matchups →"}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {internalMatchups.map((c) => {
              const name1 = pickHubUniName(c.slug1, c.university1);
              const name2 = pickHubUniName(c.slug2, c.university2);
              return (
                <Link
                  key={c.id}
                  href={`/vs/${encodeURIComponent(c.slug1!)}-vs-${encodeURIComponent(c.slug2!)}`}
                  className="nb-box-sm bg-white p-4 space-y-2.5 hover:border-[#FDE047] transition group block"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-[#111111] group-hover:underline truncate">
                      {name1} vs {name2}
                    </span>
                    <span className="text-xs font-bold text-stone-500 tabular shrink-0">
                      n={c.totalAdmitted}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-black tabular">
                    <span className={c.percentage1 >= c.percentage2 ? "text-[#111111]" : "text-stone-500"}>
                      {name1} {c.percentage1}%
                    </span>
                    <span className={c.percentage2 > c.percentage1 ? "text-[#111111]" : "text-stone-500"}>
                      {c.percentage2}% {name2}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full overflow-hidden flex bg-stone-200">
                    <div style={{ width: `${c.percentage1}%`, backgroundColor: c.color1 || "#2563EB" }} />
                    <div style={{ width: `${c.percentage2}%`, backgroundColor: c.color2 || "#D97706" }} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Visible Data-Backed FAQ (Great for Parents, Google & AI Search Citations) */}
      <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-black text-[#111111]">
          {isKoPrimary ? "자주 묻는 질문 (데이터 요약)" : isJaPrimary ? "よくある質問（実測データ要約）" : "Frequently Asked Questions"}
        </h2>
        <div className="divide-y divide-stone-100">
          {faqItems.map((item, idx) => (
            <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
              <h3 className="text-sm sm:text-base font-black text-[#111111]">Q. {item.q}</h3>
              <p className="text-sm font-medium text-stone-600 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Sibling Ranking Hubs Internal Link Mesh */}
      <section className="nb-box bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-[#111111]">
            {isKoPrimary ? "다른 그룹별 동시합격 랭킹 보기" : isJaPrimary ? "他のグループ別W合格ランキング" : "Explore More Cross-Admit Ranking Hubs"}
          </h2>
          <Link href="/rankings" className="text-xs font-black text-stone-500 hover:underline">
            {isKoPrimary ? "전체 1,142개교 랭킹 →" : isJaPrimary ? "全1,142大学ランキング →" : "Full 1,142-School Leaderboard →"}
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {siblingHubs.map((h) => (
            <Link
              key={h.slug}
              href={`/rankings/${h.slug}`}
              className="rounded-lg border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] px-3 py-1.5 text-xs font-bold text-stone-700 transition"
            >
              {isKoPrimary
                ? h.titleKo.replace(/\s*\(2026–2027\)/, "")
                : isJaPrimary && h.titleJa
                ? h.titleJa.replace(/\s*[（(]2026–2027[）)]/, "")
                : h.titleEn.replace(/\s*\(2026–2027\)/, "")}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
