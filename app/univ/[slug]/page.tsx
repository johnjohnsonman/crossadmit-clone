import type { Metadata } from "next";
import { notFound } from "next/navigation";
import UniversityLoungeClient from "@/components/UniversityLoungeClient";
import AmazonContextualShelf from "@/components/AmazonContextualShelf";
import StructuredData from "@/components/StructuredData";
import {
  getUniversityBySlugOrName,
  buildAllComparisons,
  getAdmissionRecords,
} from "@/lib/dataStore";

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
  const title = isKr
    ? `${uni.name.ko} 라운지 · 자유게시판 · 공지사항 · 합격/불합격 스펙 DB`
    : `${uni.name.en} (${uni.name.ko}) Lounge · Admissions Results, Notices & Cross-Admit`;

  const description = isKr
    ? `${uni.name.ko}(${uni.name.en}) 자유게시판, 학교 공식 공지사항, 실제 합격·대기·불합격 스펙 데이터와 복수합격 선택률(${uni.yieldRate}%)을 한곳에서 확인하세요.`
    : `Explore ${uni.name.en} (${uni.city}, ${uni.country}) student lounge, official notices, real admitted/waitlisted/rejected profiles, and cross-admit yield (${uni.yieldRate}%).`;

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

  return (
    <>
      <StructuredData data={jsonLd} />
      <UniversityLoungeClient
        slug={baseUni.slug}
        initialUniversity={safeUni}
        initialComparisons={comparisons}
        initialAdmissions={admissions}
        initialRawCount={initialRawCount}
      />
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
