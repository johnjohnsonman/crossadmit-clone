import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import UniversityLoungeClient from "@/components/UniversityLoungeClient";
import GiveToGetGuideModal from "@/components/GiveToGetGuideModal";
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
import { queryCommunityFeed } from "@/lib/communityStore";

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
  const cc = String(uni.countryCode || "").toUpperCase();
  const isKr = uni.region === "KR" || cc === "KR";
  const shortEn = uni.shortName && uni.shortName.length <= 22 ? uni.shortName : uni.name.en;
  const nameJa = uni.name.ja || uni.name.en;
  const nameZh = uni.name.zh || uni.name.en;

  let title: string;
  let description: string;
  let extraKeywords: string[] = [];

  if (isKr) {
    title = `${uni.name.ko} 크로스어드밋 스코어(${uni.yieldRate}%) · 2027 정시·수시 입결 · 합격 스펙 · 입학처`;
    description = `[2026–2027 최신] ${uni.name.ko}(${uni.name.en}) 크로스어드밋 스코어(${uni.yieldRate}%) · 합격자 스펙 · 정시/수시 입결 · 입학처 합격자 발표 일정 및 라이벌 대학 크로스어드밋 스코어 비교를 한눈에 확인하세요.`;
    extraKeywords = [
      `${uni.name.ko} 크로스어드밋 스코어`,
      `${uni.name.ko} 크로스어드밋 스코어`,
      `${uni.name.ko} 입학처`,
      `${uni.name.ko} 합격자 발표`,
      `${uni.name.ko} 입결`,
      `${uni.name.ko} 정시`,
      `${uni.name.ko} 수시`,
      `${uni.name.ko} 경쟁률`,
    ];
  } else if (cc === "JP") {
    title = `${nameJa} CrossAdmitスコア(${uni.yieldRate}%)・併願比較・合格実績・入試データ (2026–2027)`;
    description = `[2026–2027 実測] ${nameJa}（${uni.name.en}）のCrossAdmitスコア(${uni.yieldRate}%)、主要ライバル大学とのCrossAdmitスコアVS比較、合格・不合格実測データとレビューを確認できます。`;
    extraKeywords = [`${nameJa} CrossAdmitスコア`, `${nameJa} 併願`, `${nameJa} 偏差値 比較`];
  } else if (cc === "BR") {
    title = `${shortEn} — CrossAdmit Score (${uni.yieldRate}%), Notas & Comparações (2026–2027)`;
    description = `[Dados Reais 2026–2027] Veja o CrossAdmit Score da ${uni.name.en} (${uni.yieldRate}%), CrossAdmit Score contra universidades rivais, notas ENEM/SISU/FUVEST e avaliações reais.`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `${shortEn} vestibular`, `${shortEn} SISU`, `${shortEn} nota de corte`, `comparar ${shortEn}`];
  } else if (cc === "VN") {
    title = `${shortEn} — CrossAdmit Score (${uni.yieldRate}%), Điểm Chuẩn & So Sánh (2026–2027)`;
    description = `[Dữ Liệu Thực Tế 2026–2027] Xem CrossAdmit Score của ${uni.name.en} (${uni.yieldRate}%), CrossAdmit Score so sánh đối đầu, hồ sơ điểm số và đánh giá thật trên CrossAdmit.`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `${shortEn} tuyển sinh`, `so sánh ${shortEn}`, `điểm chuẩn ${shortEn}`];
  } else if (["MX", "CL", "AR", "CO", "ES", "PE", "UY", "EC"].includes(cc)) {
    title = `${shortEn} — CrossAdmit Score (${uni.yieldRate}%), Admisiones y Comparativas (2026–2027)`;
    description = `[Datos Reales 2026–2027] Consulta el CrossAdmit Score de ${uni.name.en} (${uni.yieldRate}%), CrossAdmit Score frente a universidades rivales, notas y reseñas.`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `admisión ${shortEn}`, `comparar ${shortEn}`, `becas ${shortEn}`];
  } else if (["CN", "TW", "HK", "MO"].includes(cc)) {
    title = `${nameZh} CrossAdmit 评分(${uni.yieldRate}%) · 錄取背景 · 名校對比 (2026–2027)`;
    description = `[2026–2027 真實數據] 查看 ${nameZh}（${uni.name.en}）CrossAdmit 评分(${uni.yieldRate}%)、主要競爭院校 CrossAdmit 评分 VS 對比、真實錄取與拒絕背景及學生評價。`;
    extraKeywords = [`${nameZh} CrossAdmit 评分`, `${nameZh} 錄取`, `${nameZh} 排名對比`];
  } else if (cc === "ID") {
    title = `${shortEn} — CrossAdmit Score (${uni.yieldRate}%), Nilai & Perbandingan (2026–2027)`;
    description = `[Data Nyata 2026–2027] Lihat CrossAdmit Score ${uni.name.en} (${uni.yieldRate}%), CrossAdmit Score perbandingan kampus rival, jalur SNBP/SNBT & ulasan jujur.`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `${shortEn} SNBP`, `${shortEn} SNBT`, `perbandingan ${shortEn}`];
  } else if (["FR", "BE"].includes(cc)) {
    title = `${shortEn} — CrossAdmit Score (${uni.yieldRate}%), Admissions & Comparatifs (2026–2027)`;
    description = `[Données Réelles 2026–2027] Découvrez le CrossAdmit Score de ${uni.name.en} (${uni.yieldRate}%), CrossAdmit Score face aux écoles rivales, profils admis et avis étudiants.`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `${shortEn} Parcoursup`, `classement ${shortEn}`];
  } else if (["DE", "AT"].includes(cc)) {
    title = `${shortEn} — CrossAdmit Score (${uni.yieldRate}%), Zulassungen & Uni-Vergleich (2026–2027)`;
    description = `[Echte Daten 2026–2027] Vergleiche den CrossAdmit Score der ${uni.name.en} (${uni.yieldRate}%), direkte CrossAdmit Score Uni-Duelle, Notenprofile und echte Erfahrungsberichte.`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `${shortEn} Vergleich`, `${shortEn} Zulassung`];
  } else if (cc === "TH") {
    title = `${shortEn} — CrossAdmit Score (${uni.yieldRate}%), คะแนนและเปรียบเทียบ (2026–2027)`;
    description = `[ข้อมูลจริง 2026–2027] ดู CrossAdmit Score ของ ${uni.name.en} (${uni.yieldRate}%) เปรียบเทียบ CrossAdmit Score กับมหาลัยคู่แข่ง คะแนน TCAS และรีวิวจริง`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `${shortEn} TCAS`, `เปรียบเทียบ ${shortEn}`];
  } else if (cc === "TR") {
    title = `${shortEn} — CrossAdmit Score (%${uni.yieldRate}), YKS Verileri ve Karşılaştırma (2026–2027)`;
    description = `[2026–2027 Gerçek Veri] ${uni.name.en} CrossAdmit Score (%${uni.yieldRate}), rakip üniversite CrossAdmit Score karşılaştırmaları ve öğrenci yorumları.`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `${shortEn} YKS`, `${shortEn} karşılaştırma`];
  } else {
    title = `${shortEn} CrossAdmit Score (${uni.yieldRate}%), Admissions Stats & Rivals (2026–2027)`;
    description = `[2026–2027 Real Data] ${uni.name.en} (${uni.city}, ${uni.country}) CrossAdmit Score (${uni.yieldRate}%), head-to-head CrossAdmit Score vs peer schools, real admitted/waitlisted/rejected profiles & reviews.`;
    extraKeywords = [`${shortEn} CrossAdmit Score`, `${shortEn} CrossAdmit Score`, `${shortEn} vs peer schools`];
  }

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
      ...extraKeywords,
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
  const mixHash = (str: string) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const admissions = allAdms
    .filter(
      (a) =>
        a.universitySlug === baseUni.slug ||
        a.university === baseUni.name.ko ||
        (a.universityEn || "").toLowerCase() === baseUni.name.en.toLowerCase()
    )
    .sort((a, b) => mixHash(`${a.id}|${a.year}`) - mixHash(`${b.id}|${b.year}`))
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

  const initialCommunity = await queryCommunityFeed({
    school: baseUni.slug,
    board: "all",
    limit: 30,
  });

  return (
    <>
      <StructuredData data={jsonLd} />
      <UniversityLoungeClient
        slug={baseUni.slug}
        initialUniversity={safeUni}
        initialComparisons={comparisons}
        initialAdmissions={admissions}
        initialRawCount={initialRawCount}
        initialCommunityPosts={initialCommunity.posts}
        ssrLang={nativeLang}
      />
      <GiveToGetGuideModal
        sourcePath={`/univ/${baseUni.slug}`}
        leftSlug={baseUni.slug}
        leftLabel={isKrPage ? baseUni.name.ko : baseUni.shortName || baseUni.name.en}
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
