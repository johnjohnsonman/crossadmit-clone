import type { Metadata } from "next";
import VsDetailClient from "@/components/VsDetailClient";
import VsSeoBottomSection from "@/components/VsSeoBottomSection";
import { buildVsPairData } from "@/lib/vsData";
import { buildAllComparisons, getCuratedMatchups, getUniversitiesLite } from "@/lib/dataStore";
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
  const uniNameBySlug = new Map(getUniversitiesLite().map((u) => [u.slug, u.name]));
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
        <VsSeoBottomSection
          leftNameKo={initialData.left.name.ko}
          leftNameEn={initialData.left.name.en}
          leftShort={initialData.left.shortName}
          rightNameKo={initialData.right.name.ko}
          rightNameEn={initialData.right.name.en}
          rightShort={initialData.right.shortName}
          leftPct={initialData.stats.leftPct}
          rightPct={initialData.stats.rightPct}
          totalAdmitted={initialData.stats.totalAdmitted}
          hasRealPageData={hasRealPageData}
          relatedMatchups={relatedMatchups.map((c) => {
            const u1 = uniNameBySlug.get(c.slug1!);
            const u2 = uniNameBySlug.get(c.slug2!);
            return {
              id: c.id,
              slug1: c.slug1!,
              slug2: c.slug2!,
              university1Ko: u1?.ko || c.university1,
              university1En: u1?.en || c.university1,
              university2Ko: u2?.ko || c.university2,
              university2En: u2?.en || c.university2,
              percentage1: c.percentage1,
              percentage2: c.percentage2,
              totalAdmitted: c.totalAdmitted,
            };
          })}
          relatedHubs={relatedHubs.map((h) => ({
            slug: h.slug,
            titleKo: h.titleKo,
            titleEn: h.titleEn,
          }))}
        />
      )}
    </>
  );
}
