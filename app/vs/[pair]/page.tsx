import type { Metadata } from "next";
import VsDetailClient from "@/components/VsDetailClient";
import { getUniversityOrTrackBySlugOrName } from "@/lib/dataStore";

const BASE_URL = "https://www.crossadmit.com";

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
  const left = getUniversityOrTrackBySlugOrName(lSlug);
  const right = getUniversityOrTrackBySlugOrName(rSlug);

  if (!left || !right) {
    return { title: "University Cross-Admit Comparison | CrossAdmit" };
  }

  const bothKr = left.region === "KR" && right.region === "KR";
  const canonicalUrl = `${BASE_URL}/vs/${encodeURIComponent(left.slug)}-vs-${encodeURIComponent(right.slug)}`;
  const ogUrl = `${BASE_URL}/api/og/vs?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`;

  const title = bothKr
    ? `${left.name.ko} vs ${right.name.ko} 동시합격 선택률 · 스펙 · 공식 공시 비교 | CrossAdmit`
    : `${left.name.en} vs ${right.name.en} Cross-Admit Preference & Admissions Stats | CrossAdmit`;

  const description = bothKr
    ? `${left.name.ko}와 ${right.name.ko}에 동시 합격한 학생들의 실제 Cross-Admit 선택 비율, 합격자 스펙·선택 사유, 교육부 대학알리미 공식 경쟁률·수시/정시 비율을 비교하세요.`
    : `Compare real Cross-Admit revealed preference between ${left.name.en} and ${right.name.en}: where dual-admitted students actually enroll, decision drivers, official admissions stats, and real applicant reviews.`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    keywords: [
      `${left.name.en} vs ${right.name.en}`,
      `${left.name.en} vs ${right.name.en} cross admit`,
      `${left.shortName} vs ${right.shortName}`,
      `${left.name.ko} vs ${right.name.ko}`,
      `${left.name.ko} ${right.name.ko} 동시합격`,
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
  const left = getUniversityOrTrackBySlugOrName(leftSlug);
  const right = getUniversityOrTrackBySlugOrName(rightSlug);

  const jsonLd =
    left && right
      ? {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "CrossAdmit", item: BASE_URL },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: `${left.name.en} vs ${right.name.en}`,
                  item: `${BASE_URL}/vs/${left.slug}-vs-${right.slug}`,
                },
              ],
            },
            {
              "@type": "FAQPage",
              mainEntity: [
                {
                  "@type": "Question",
                  name: `What is Cross-Admit between ${left.name.en} and ${right.name.en}?`,
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: `Cross-Admit measures revealed university preference: when an applicant is admitted to both ${left.name.en} and ${right.name.en}, it tracks the percentage who choose to enroll at each university along with their real decision reasons and specs.`,
                  },
                },
                {
                  "@type": "Question",
                  name: `${left.name.ko}와 ${right.name.ko}에 동시 합격하면 어디를 더 많이 선택하나요?`,
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: `CrossAdmit에서 ${left.name.ko}와 ${right.name.ko} 동시합격자의 실제 등록 선택률, 핵심 선택 요인(장학금·전공·캠퍼스·진로), 공식 입시 통계를 무료로 확인할 수 있습니다.`,
                  },
                },
              ],
            },
          ],
        }
      : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <VsDetailClient leftSlug={leftSlug} rightSlug={rightSlug} />
    </>
  );
}
