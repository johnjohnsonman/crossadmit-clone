import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import UniversityLoungeClient from "@/components/UniversityLoungeClient";
import AmazonContextualShelf from "@/components/AmazonContextualShelf";
import StructuredData from "@/components/StructuredData";
import {
  getUniversityBySlugOrName,
  getUniversitiesLite,
  buildAllComparisons,
  getAdmissionRecords,
} from "@/lib/dataStore";
import { getHubsForUniversity } from "@/lib/rankingHubs";
import { resolveUniNativeLang } from "@/lib/pageLang";

const BASE_URL = "https://www.crossadmit.com";

export const revalidate = 300;
export const dynamicParams = true;

const PREBUILT_TOP_UNIS = [
  "snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang",
  "cau", "khu", "hufs", "uos", "ewha", "konkuk", "dongguk", "hongik",
  "pnu", "knu", "karts", "seoularts", "ajou", "inha", "unist", "gist",
  "kookmin", "soongsil", "sejong", "sookmyung", "cnu", "jnu",
  "harvard", "stanford", "mit", "yale", "princeton", "columbia", "upenn",
  "cornell", "brown", "uchicago", "northwestern", "jhu", "uc-berkeley", "ucla",
  "usc", "nyu", "bu", "duke", "cmu", "umich", "ut-austin", "gatech", "uiuc",
  "oxford", "cambridge", "imperial", "lse", "ucl", "kcl", "edinburgh",
  "utokyo", "kyoto", "osaka", "tohoku", "waseda", "keio", "titech",
  "tsinghua", "peking", "fudan", "sjtu", "zju", "ustc",
  "eth-zurich", "epfl", "tum", "lmu-munich", "rwth-aachen", "sciences-po", "hec-paris", "bocconi", "polimi",
  "nus", "ntu-sg", "hku", "cuhk", "hkust", "chula", "mahidol", "ui-id", "itb-id",
  "usp", "unicamp", "unam", "tec-monterrey", "uc-chile", "uchile", "uniandes", "unal", "uba",
  "iit-bombay", "iit-delhi", "iit-madras", "iit-kanpur", "bits-pilani", "iiit-hyderabad",
  "koc", "metu", "kaust", "kfupm", "technion", "tel-aviv",
  "utoronto", "waterloo", "ubc", "mcgill", "unimelb", "usyd", "anu", "unsw",
];

export function generateStaticParams() {
  return PREBUILT_TOP_UNIS.map((slug) => ({ slug }));
}

interface PageProps {
  params: Promise<{ slug: string }> | { slug: string };
}

function countAppliedForUniversity(
  slug: string,
  koName: string,
  enName: string,
  allAdms: ReturnType<typeof getAdmissionRecords>
): number {
  const sLow = slug.toLowerCase();
  const koLow = koName.toLowerCase();
  const enLow = enName.toLowerCase();
  const matchesSchool = (val?: string) => {
    if (!val) return false;
    const v = val.trim().toLowerCase();
    return v === sLow || v === koLow || v === enLow;
  };
  let count = 0;
  for (const a of allAdms) {
    if (
      matchesSchool(a.universitySlug) ||
      matchesSchool(a.university) ||
      matchesSchool(a.universityEn) ||
      (a.alsoAdmitted || []).some(matchesSchool) ||
      (a.waitlistedSchools || []).some(matchesSchool) ||
      (a.rejectedSchools || []).some(matchesSchool)
    ) {
      count++;
    }
  }
  return count;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await Promise.resolve(params);
  const uni = getUniversityBySlugOrName(slug);
  if (!uni) {
    return {
      title: "University Lounge | CrossAdmit",
      description: "Global university lounges, official notices, admissions results, and cross-admit data.",
    };
  }

  const canonicalUrl = `${BASE_URL}/univ/${encodeURIComponent(uni.slug)}`;
  const isKr = uni.region === "KR";
  const isJa = String(uni.countryCode || "").toUpperCase() === "JP";
  const shortEn = uni.shortName && uni.shortName.length <= 22 ? uni.shortName : uni.name.en;
  const nameJa = uni.name.ja || uni.name.en;
  const title = isKr
    ? `${uni.name.ko} 동시합격 승률(${uni.yieldRate}%) · 합격 스펙 · 라이벌 비교 (2026–2027)`
    : isJa
    ? `${nameJa} W合格率(${uni.yieldRate}%)・併願比較・合格実績データ (2026–2027)`
    : `${shortEn} Cross-Admit Win Rate (${uni.yieldRate}%), Peer Schools & Stats (2026–2027)`;

  const description = isKr
    ? `[2026–2027] ${uni.name.ko}(${uni.name.en}) 동시합격 선호도(${uni.yieldRate}%), 주요 라이벌 대학 VS 비교, 실제 합격·대기·불합격 스펙 DB 및 캠퍼스 게시판을 확인하세요.`
    : isJa
    ? `[2026–2027 実測] ${nameJa}（${uni.name.en}）のW合格選択率(${uni.yieldRate}%)、主要ライバル大学との併願VS比較、合格・不合格実測データを確認できます。`
    : `[2026–2027 Data] ${uni.name.en} (${uni.city}, ${uni.country}) cross-admit win rate (${uni.yieldRate}%), head-to-head peer school rivals, real admitted/waitlisted/rejected profiles, and notices.`;

  const ogImages = uni.coverPhotoUrl
    ? [{ url: uni.coverPhotoUrl, width: 1200, height: 630, alt: `${uni.name.en} Campus` }]
    : undefined;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    keywords: [
      uni.name.en,
      uni.name.ko,
      uni.name.zh,
      uni.name.ja,
      uni.shortName,
      `${uni.name.ko} 자유게시판`,
      `${uni.name.ko} 공지사항`,
      `${uni.name.ko} 합격 스펙`,
      `${uni.name.en} admissions results`,
      `${uni.name.en} cross admit`,
      `${uni.name.en} accepted rejected stats`,
    ].filter(Boolean),
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "CrossAdmit",
      type: "website",
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: uni.coverPhotoUrl ? [uni.coverPhotoUrl] : undefined,
    },
  };
}

export default async function UniversityLoungePage({ params }: PageProps) {
  const { slug } = await Promise.resolve(params);
  const baseUni = getUniversityBySlugOrName(slug);
  if (!baseUni) {
    notFound();
  }

  const comparisons = buildAllComparisons(false)
    .filter(
      (c) =>
        c.slug1 === baseUni.slug ||
        c.slug2 === baseUni.slug ||
        c.university1 === baseUni.name.ko ||
        c.university2 === baseUni.name.ko
    )
    .slice(0, 40)
    .map((c) => ({ ...c, reasonsLeft: [], reasonsRight: [], subBreakdown: [] }));

  const allAdms = getAdmissionRecords();
  const admissions = allAdms
    .filter(
      (a) =>
        a.universitySlug === baseUni.slug ||
        a.university === baseUni.name.ko ||
        (a.universityEn || "").toLowerCase() === baseUni.name.en.toLowerCase()
    )
    .slice(0, 60);
  const initialRawCount = countAppliedForUniversity(
    baseUni.slug,
    baseUni.name.ko,
    baseUni.name.en,
    allAdms
  );

  // Strip any private passwordHash before SSR hydration
  const safeUni = {
    ...baseUni,
    freePosts: baseUni.freePosts.map(({ passwordHash: _p, ...rest }) => {
      void _p;
      return rest;
    }),
    careerPosts: baseUni.careerPosts.map(({ passwordHash: _p, ...rest }) => {
      void _p;
      return rest;
    }),
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollegeOrUniversity",
        name: baseUni.name.en,
        alternateName: [baseUni.name.ko, baseUni.name.zh, baseUni.name.ja, baseUni.shortName].filter(
          Boolean
        ),
        url: baseUni.website || `${BASE_URL}/univ/${baseUni.slug}`,
        sameAs: `${BASE_URL}/univ/${baseUni.slug}`,
        address: {
          "@type": "PostalAddress",
          addressLocality: baseUni.city,
          addressCountry: baseUni.country,
        },
        ...(baseUni.coverPhotoUrl ? { image: baseUni.coverPhotoUrl } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "CrossAdmit", item: BASE_URL },
          { "@type": "ListItem", position: 2, name: "University Lounges", item: `${BASE_URL}/lounge` },
          {
            "@type": "ListItem",
            position: 3,
            name: baseUni.name.en,
            item: `${BASE_URL}/univ/${baseUni.slug}`,
          },
        ],
      },
    ],
  };

  const topRivals = comparisons
    .filter((c) => c.slug1 && c.slug2 && c.totalAdmitted >= 3)
    .sort((a, b) => b.totalAdmitted - a.totalAdmitted)
    .slice(0, 8);
  const parentHubs = getHubsForUniversity(baseUni.slug, 4);
  const nativeLang = resolveUniNativeLang(baseUni);
  const isKrPage = nativeLang === "ko";
  const isJaPage = nativeLang === "ja";
  const uniNameMap = new Map(getUniversitiesLite().map((u) => [u.slug, u.name]));
  const pickUniLabel = (slug: string | undefined, fallback: string) => {
    const names = slug ? uniNameMap.get(slug) : undefined;
    if (!names) return fallback;
    if (isKrPage) return names.ko;
    if (isJaPage) return names.ja || names.en;
    return names.en;
  };

  return (
    <>
      <StructuredData data={jsonLd} />
      <UniversityLoungeClient
        slug={baseUni.slug}
        initialUniversity={safeUni}
        initialComparisons={comparisons}
        initialAdmissions={admissions}
        initialRawCount={initialRawCount}
        ssrLang={nativeLang}
      />
      {(topRivals.length > 0 || parentHubs.length > 0) && (
        <section className="max-w-6xl mx-auto px-4 pb-6">
          <div className="nb-box bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-black text-[#111111]">
                {isKrPage
                  ? `${baseUni.name.ko} 주요 라이벌 동시합격 비교 (2026–2027)`
                  : isJaPage
                  ? `${baseUni.name.ja || baseUni.name.en} 主要ライバル W合格比較 (2026–2027)`
                  : `${baseUni.name.en} Top Cross-Admit Peer Schools (2026–2027)`}
              </h2>
              <span className="rounded-md bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-600">
                {isJaPage ? "2026–2027 最新実測" : "Updated 2026–2027 Cycle"}
              </span>
            </div>

            {topRivals.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {topRivals.map((c) => (
                  <Link
                    key={c.id}
                    href={`/vs/${encodeURIComponent(c.slug1!)}-vs-${encodeURIComponent(c.slug2!)}`}
                    className="rounded-xl border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] p-3 space-y-1.5 transition block group"
                  >
                    <div className="text-xs font-black text-[#111111] group-hover:underline truncate">
                      {pickUniLabel(c.slug1, c.university1)} vs {pickUniLabel(c.slug2, c.university2)}
                    </div>
                    <div className="flex items-center justify-between text-xs font-bold text-stone-500 tabular">
                      <span>{c.percentage1}% : {c.percentage2}%</span>
                      <span>n={c.totalAdmitted}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {parentHubs.length > 0 && (
              <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-stone-500">
                  {isKrPage ? "소속 랭킹 허브:" : isJaPage ? "関連ランキング:" : "Featured Rankings:"}
                </span>
                {parentHubs.map((h) => (
                  <Link
                    key={h.slug}
                    href={`/rankings/${h.slug}`}
                    className="rounded-lg border border-stone-200 bg-[#FAFAF9] hover:border-[#FDE047] px-2.5 py-1 text-xs font-bold text-stone-700 transition"
                  >
                    {isKrPage
                      ? h.titleKo.replace(/\s*\(2026–2027\)/, "")
                      : isJaPage && h.titleJa
                      ? h.titleJa.replace(/\s*[（(]2026–2027[）)]/, "")
                      : h.titleEn.replace(/\s*\(2026–2027\)/, "")}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
      <div className="max-w-6xl mx-auto px-4 pb-6">
        <AmazonContextualShelf
          mode="univ"
          sourcePath={`/univ/${baseUni.slug}`}
          uniNameEn={baseUni.name.en}
          uniLabel={baseUni.name.en}
          uniLabelKo={baseUni.name.ko}
        />
      </div>
    </>
  );
}
