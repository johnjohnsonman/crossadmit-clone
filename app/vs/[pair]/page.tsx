import type { Metadata } from "next";
import Link from "next/link";
import VsDetailClient from "@/components/VsDetailClient";
import { buildVsPairData } from "@/lib/vsData";
import { buildAllComparisons, getCuratedMatchups } from "@/lib/dataStore";
import { getHubsForUniversity } from "@/lib/rankingHubs";

export const revalidate = 300;
export const dynamicParams = true;

const BASE_URL = "https://www.crossadmit.com";

const PREBUILT_TOP_PAIRS = [
  "snu-vs-yonsei",
  "snu-vs-korea",
  "yonsei-vs-korea",
  "skku-vs-korea",
  "skku-vs-hanyang",
  "sogang-vs-skku",
  "sogang-vs-hanyang",
  "hanyang-vs-korea",
  "yonsei-vs-kaist",
  "kaist-vs-snu",
  "kaist-vs-postech",
  "med-vs-snu",
  "pharm-vs-snu",
  "dent-vs-snu",
  "oriental-vs-snu",
  "cau-vs-khu",
  "hufs-vs-uos",
  "ewha-vs-cau",
  "konkuk-vs-dongguk",
  "dongguk-vs-hongik",
  "pnu-vs-knu",
  "gist-vs-unist",
  "inha-vs-ajou",
  "seoularts-vs-dima",
  "harvard-vs-stanford",
  "mit-vs-stanford",
  "stanford-vs-uc-berkeley",
  "yale-vs-princeton",
  "uc-berkeley-vs-ucla",
  "ucla-vs-usc",
  "columbia-vs-upenn",
  "cornell-vs-brown",
  "uchicago-vs-columbia",
  "duke-vs-northwestern",
  "nyu-vs-bu",
  "cmu-vs-uc-berkeley",
  "oxford-vs-cambridge",
  "imperial-vs-ucl",
  "lse-vs-ucl",
  "utokyo-vs-kyoto",
  "waseda-vs-keio",
  "osaka-vs-tohoku",
  "tsinghua-vs-peking",
  "fudan-vs-sjtu",
  "zju-vs-ustc",
  "hku-vs-cuhk",
  "hku-vs-hkust",
  "usp-vs-unicamp",
  "unam-vs-tec-monterrey",
  "uc-chile-vs-uchile",
  "uniandes-vs-unal",
  "uba-vs-utdt",
  "koc-vs-metu",
  "nyu-abudhabi-vs-khalifa",
  "kaust-vs-kfupm",
  "technion-vs-tel-aviv",
  "iit-bombay-vs-iit-delhi",
  "iit-madras-vs-iit-kanpur",
  "bits-pilani-vs-iiit-hyderabad",
  "eth-zurich-vs-epfl",
  "tum-vs-lmu-munich",
  "tum-vs-rwth-aachen",
  "sciences-po-vs-hec-paris",
  "bocconi-vs-polimi",
  "nus-vs-ntu-sg",
  "utoronto-vs-waterloo",
  "ubc-vs-mcgill",
  "unimelb-vs-usyd",
  "anu-vs-unsw",
  "chula-vs-mahidol",
  "ui-id-vs-itb-id",
];

export function generateStaticParams() {
  const pairSet = new Set<string>(PREBUILT_TOP_PAIRS);
  for (const m of getCuratedMatchups()) {
    if (m.leftSlug && m.rightSlug) {
      pairSet.add(`${m.leftSlug}-vs-${m.rightSlug}`);
    }
  }
  return [...pairSet].map((pair) => ({ pair }));
}

function parsePairSlug(pair: string): [string, string] {
  const decoded = decodeURIComponent(pair);
  const idx = decoded.indexOf("-vs-");
  if (idx > 0) {
    return [decoded.slice(0, idx), decoded.slice(idx + 4)];
  }
  return ["snu", "yonsei"];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pair: string }>;
}): Promise<Metadata> {
  const { pair } = await params;
  const [lSlug, rSlug] = parsePairSlug(pair);
  const payload = await buildVsPairData({
    leftParam: lSlug,
    rightParam: rSlug,
    includeLiveSupabase: false,
    maxSubmissions: 1,
  });

  if (!payload) {
    return { title: "University Cross-Admit Comparison" };
  }

  const { left, right, stats } = payload;
  const { leftPct, rightPct, totalAdmitted, dataSource } = stats;
  const hasRealData = totalAdmitted > 0 && dataSource !== "none" && dataSource !== "estimated";
  const isIndexable = hasRealData && totalAdmitted >= 3;
  const bothKr = left.region === "KR" && right.region === "KR";
  const canonicalUrl = `${BASE_URL}/vs/${encodeURIComponent(left.slug)}-vs-${encodeURIComponent(right.slug)}`;
  const ogUrl = `${BASE_URL}/api/og/vs?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`;

  const winnerIsLeft = leftPct >= rightPct;
  const winPct = Math.round(winnerIsLeft ? leftPct : rightPct);
  const winNameKo = (winnerIsLeft ? left.name.ko : right.name.ko).replace(/대학교$/, "대");
  const leftShortKo = left.name.ko.replace(/대학교$/, "대");
  const rightShortKo = right.name.ko.replace(/대학교$/, "대");
  const leftShortEn = left.shortName && left.shortName.length <= 22 ? left.shortName : left.name.en;
  const rightShortEn = right.shortName && right.shortName.length <= 22 ? right.shortName : right.name.en;
  const winNameEn = winnerIsLeft ? leftShortEn : rightShortEn;

  let title: string;
  let description: string;

  if (bothKr) {
    title = hasRealData
      ? `${leftShortKo} vs ${rightShortKo}: ${winPct}% ${winNameKo} 선택 (2026–2027 동시합격)`
      : `${leftShortKo} vs ${rightShortKo} 동시합격 비교 (2026–2027)`;
    description = `${
      hasRealData
        ? `[2026–2027 실측 n=${totalAdmitted}] ${left.name.ko} ${leftPct}% vs ${right.name.ko} ${rightPct}%. `
        : `아직 실측 동시합격 데이터가 없습니다. 첫 번째 실제 선택 기록을 남겨보세요. `
    }${left.name.ko}와 ${right.name.ko} 동시 합격자의 실제 등록 선택률, 장학금·전공별 스펙 및 솔직 후기를 비교하세요.`;
  } else {
    title = hasRealData
      ? `${leftShortEn} vs ${rightShortEn}: ${winPct}% Choose ${winNameEn} (2026–2027)`
      : `${leftShortEn} vs ${rightShortEn} Cross-Admit Comparison (2026–2027)`;
    description = `${
      hasRealData
        ? `[2026–2027 Data, n=${totalAdmitted}] ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
        : `No verified dual-admit records yet for ${left.name.en} vs ${right.name.en}. Submit your real decision anonymously. `
    }Compare where dual-admitted students actually enroll between ${left.name.en} and ${right.name.en}, decision reasons, scholarships, and real reviews.`;
  }

  return {
    title,
    description,
    robots: isIndexable ? { index: true, follow: true } : { index: false, follow: true },
    alternates: {
      canonical: canonicalUrl,
    },
    keywords: [
      `${left.name.en} vs ${right.name.en}`,
      `${left.name.en} vs ${right.name.en} cross admit`,
      `${left.shortName} vs ${right.shortName}`,
      `${left.name.ko} vs ${right.name.ko}`,
      `${left.name.ko} ${right.name.ko} 동시합격`,
      `${left.name.zh} vs ${right.name.zh}`,
      `${left.name.ja} vs ${right.name.ja}`,
      "cross-admit",
      "revealed preference",
      "university comparison",
      "복수합격",
      "대학 선호도",
    ],
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "CrossAdmit",
      type: "website",
      images: [
        {
          url: ogUrl,
          width: 1200,
          height: 630,
          alt: `${left.name.en} vs ${right.name.en} Cross-Admit Comparison`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}

export default async function VsPairPage({
  params,
}: {
  params: Promise<{ pair: string }>;
}) {
  const { pair } = await params;
  const [leftSlug, rightSlug] = parsePairSlug(pair);
  const initialData = await buildVsPairData({
    leftParam: leftSlug,
    rightParam: rightSlug,
    includeLiveSupabase: false,
    maxSubmissions: 50,
  });

  const jsonLd = initialData
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "CrossAdmit", item: BASE_URL },
              { "@type": "ListItem", position: 2, name: "VS Arena", item: `${BASE_URL}/vs` },
              {
                "@type": "ListItem",
                position: 3,
                name: `${initialData.left.name.en} vs ${initialData.right.name.en}`,
                item: `${BASE_URL}/vs/${initialData.left.slug}-vs-${initialData.right.slug}`,
              },
            ],
          },
          {
            "@type": "Dataset",
            name: `${initialData.left.name.en} vs ${initialData.right.name.en} Cross-Admit Revealed Preference Dataset`,
            description:
              initialData.stats.totalAdmitted > 0 && initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated"
                ? `Head-to-head revealed preference comparison between ${initialData.left.name.en} (${initialData.stats.leftPct}%) and ${initialData.right.name.en} (${initialData.stats.rightPct}%) based on n=${initialData.stats.totalAdmitted} dual-admitted student records.`
                : `Head-to-head comparison page between ${initialData.left.name.en} and ${initialData.right.name.en}. No dual-admitted student records submitted yet.`,
            url: `${BASE_URL}/vs/${initialData.left.slug}-vs-${initialData.right.slug}`,
            creator: {
              "@type": "Organization",
              name: "CrossAdmit",
              url: BASE_URL,
            },
            keywords: [
              initialData.left.name.en,
              initialData.right.name.en,
              initialData.left.name.ko,
              initialData.right.name.ko,
              "Cross-Admit",
              "University Admissions",
            ],
          },
          {
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: `Between ${initialData.left.name.en} and ${initialData.right.name.en}, which university do dual-admitted students choose?`,
                acceptedAnswer: {
                  "@type": "Answer",
                  text:
                    initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                      ? `According to CrossAdmit revealed preference data (n=${initialData.stats.totalAdmitted}), ${initialData.stats.leftPct}% of students admitted to both choose ${initialData.left.name.en} while ${initialData.stats.rightPct}% choose ${initialData.right.name.en}. Key decision drivers include major fit, scholarships, career placement, and campus location.`
                      : `There are currently no dual-admitted student records submitted yet between ${initialData.left.name.en} and ${initialData.right.name.en}. Dual-admitted students can submit their own anonymous decision at crossadmit.com/go to build live sample data.`,
                },
              },
              {
                "@type": "Question",
                name: `${initialData.left.name.ko}와 ${initialData.right.name.ko}에 동시 합격하면 어디를 더 많이 선택하나요?`,
                acceptedAnswer: {
                  "@type": "Answer",
                  text:
                    initialData.stats.dataSource !== "none" && initialData.stats.dataSource !== "estimated" && initialData.stats.totalAdmitted > 0
                      ? `CrossAdmit 실측 동시합격 데이터(표본 n=${initialData.stats.totalAdmitted}) 기준, ${initialData.left.name.ko} 선택률은 ${initialData.stats.leftPct}%, ${initialData.right.name.ko} 선택률은 ${initialData.stats.rightPct}%입니다. 장학금·전공 적합성·진로·통학 여건 등 실제 합격자 선택 사유를 함께 확인할 수 있습니다.`
                      : `현재 ${initialData.left.name.ko}와 ${initialData.right.name.ko} 간 실측 동시합격 데이터가 아직 없습니다. 두 대학에 동시 합격한 학생이 익명으로 기록을 남기면 실시간으로 통계가 공개됩니다.`,
                },
              },
            ],
          },
        ],
      }
    : null;

  // Build SSR Related Matchups (8 high-sample rivals) & Parent Ranking Hubs for tight internal linking
  const relatedMatchups = initialData
    ? buildAllComparisons(false)
        .filter((c) => {
          if (!c.slug1 || !c.slug2 || c.totalAdmitted < 5) return false;
          const isSamePair =
            (c.slug1 === initialData.left.slug && c.slug2 === initialData.right.slug) ||
            (c.slug1 === initialData.right.slug && c.slug2 === initialData.left.slug);
          if (isSamePair) return false;
          return (
            c.slug1 === initialData.left.slug ||
            c.slug2 === initialData.left.slug ||
            c.slug1 === initialData.right.slug ||
            c.slug2 === initialData.right.slug
          );
        })
        .sort((a, b) => b.totalAdmitted - a.totalAdmitted)
        .slice(0, 8)
    : [];

  const relatedHubs = initialData
    ? Array.from(
        new Map(
          [
            ...getHubsForUniversity(initialData.left.slug, 3),
            ...getHubsForUniversity(initialData.right.slug, 3),
          ].map((h) => [h.slug, h])
        ).values()
      ).slice(0, 5)
    : [];

  const bothKrPage = Boolean(
    initialData && initialData.left.region === "KR" && initialData.right.region === "KR"
  );
  const hasRealPageData = Boolean(
    initialData &&
      initialData.stats.totalAdmitted > 0 &&
      initialData.stats.dataSource !== "none" &&
      initialData.stats.dataSource !== "estimated"
  );

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <VsDetailClient
        leftSlug={leftSlug}
        rightSlug={rightSlug}
        initialData={initialData}
      />
      {initialData && (
        <section className="max-w-5xl mx-auto px-3 sm:px-4 pb-8 space-y-4">
          {/* Visible Data-Backed FAQ + Freshness Signal (readable by parents, Googlebot & AI search) */}
          <div className="nb-box bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-black text-[#111111]">
                {bothKrPage
                  ? `${initialData.left.name.ko} vs ${initialData.right.name.ko} 핵심 요약 Q&A`
                  : `${initialData.left.name.en} vs ${initialData.right.name.en} — Key Data FAQ`}
              </h2>
              <span className="rounded-md bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-600">
                Updated 2026–2027 Cycle
              </span>
            </div>
            <div className="divide-y divide-stone-100">
              <div className="py-2.5 first:pt-0 space-y-1">
                <h3 className="text-sm font-black text-[#111111]">
                  {bothKrPage
                    ? `Q. ${initialData.left.name.ko}와 ${initialData.right.name.ko}에 동시 합격하면 어디를 더 많이 선택하나요?`
                    : `Q. Between ${initialData.left.name.en} and ${initialData.right.name.en}, which school do dual-admitted students choose?`}
                </h3>
                <p className="text-sm font-medium text-stone-600 leading-relaxed">
                  {bothKrPage
                    ? hasRealPageData
                      ? `2026–2027 CrossAdmit 실측 동시합격 데이터(표본 n=${initialData.stats.totalAdmitted}) 기준, ${initialData.left.name.ko} 선택률은 ${initialData.stats.leftPct}%, ${initialData.right.name.ko} 선택률은 ${initialData.stats.rightPct}%입니다.`
                      : `현재 두 대학 간 실측 동시합격 표본을 수집 중입니다. 동시 합격자라면 익명으로 실제 선택을 남겨 실시간 통계에 참여할 수 있습니다.`
                    : hasRealPageData
                    ? `Based on 2026–2027 CrossAdmit revealed preference data (n=${initialData.stats.totalAdmitted}), ${initialData.stats.leftPct}% of dual-admitted students choose ${initialData.left.name.en} while ${initialData.stats.rightPct}% choose ${initialData.right.name.en}.`
                    : `No verified dual-admit sample has been logged yet for ${initialData.left.name.en} vs ${initialData.right.name.en}. Admitted students can submit anonymously to start live tracking.`}
                </p>
              </div>
              <div className="py-2.5 last:pb-0 space-y-1">
                <h3 className="text-sm font-black text-[#111111]">
                  {bothKrPage
                    ? `Q. 합격자들이 최종 등록을 결정할 때 가장 크게 보는 기준은 무엇인가요?`
                    : `Q. What factors drive the final choice between ${initialData.left.shortName} and ${initialData.right.shortName}?`}
                </h3>
                <p className="text-sm font-medium text-stone-600 leading-relaxed">
                  {bothKrPage
                    ? `실제 합격자 후기에서는 전공 커리큘럼·취업 및 진학 아웃풋, 장학금·등록금 차이, 통학 거리·캠퍼스 분위기 순으로 결정적 영향을 미치는 것으로 나타납니다.`
                    : `Across verified applicant notes, the biggest deciding factors are net cost & financial aid packages, major-specific career placement, research access, and campus location.`}
                </p>
              </div>
            </div>
          </div>

          {/* SSR Related Matchups & Parent Ranking Hubs (Crawl Depth + PV Boost) */}
          {(relatedMatchups.length > 0 || relatedHubs.length > 0) && (
            <div className="nb-box bg-white p-5 space-y-4">
              {relatedMatchups.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-black text-[#111111]">
                      {bothKrPage ? "연관 라이벌 동시합격 비교" : "Related Cross-Admit Matchups"}
                    </h2>
                    <Link href="/vs" className="text-xs font-black text-stone-500 hover:underline">
                      {bothKrPage ? "전체 비교 →" : "All Matchups →"}
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {relatedMatchups.map((c) => (
                      <Link
                        key={c.id}
                        href={`/vs/${encodeURIComponent(c.slug1!)}-vs-${encodeURIComponent(c.slug2!)}`}
                        className="rounded-xl border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] p-3 space-y-1.5 transition block group"
                      >
                        <div className="text-xs font-black text-[#111111] group-hover:underline truncate">
                          {c.university1} vs {c.university2}
                        </div>
                        <div className="flex items-center justify-between text-xs font-bold text-stone-500 tabular">
                          <span>{c.percentage1}% : {c.percentage2}%</span>
                          <span>n={c.totalAdmitted}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {relatedHubs.length > 0 && (
                <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black text-stone-500">
                    {bothKrPage ? "관련 랭킹 허브:" : "Ranking Hubs:"}
                  </span>
                  {relatedHubs.map((h) => (
                    <Link
                      key={h.slug}
                      href={`/rankings/${h.slug}`}
                      className="rounded-lg border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] px-2.5 py-1 text-xs font-bold text-stone-700 transition"
                    >
                      {bothKrPage
                        ? h.titleKo.replace(/\s*\(2026–2027\)/, "")
                        : h.titleEn.replace(/\s*\(2026–2027\)/, "")}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
