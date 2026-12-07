import type { Metadata } from "next";
import VsDetailClient from "@/components/VsDetailClient";
import {
  getUniversityOrTrackBySlugOrName,
  buildAllComparisons,
  getCrossAdmitSubmissions,
  submissionMatchesEntity,
  resolveSubmissionChoiceSide,
} from "@/lib/dataStore";

const BASE_URL = "https://www.crossadmit.com";

function parsePairSlug(pair: string): [string, string] {
  const decoded = decodeURIComponent(pair);
  const idx = decoded.indexOf("-vs-");
  if (idx > 0) {
    return [decoded.slice(0, idx), decoded.slice(idx + 4)];
  }
  return ["snu", "yonsei"];
}

function getServerPairSummary(leftSlug: string, rightSlug: string) {
  const left = getUniversityOrTrackBySlugOrName(leftSlug);
  const right = getUniversityOrTrackBySlugOrName(rightSlug);
  if (!left || !right) return null;

  const all = buildAllComparisons(false);
  const matched = all.find(
    (c) =>
      (c.slug1 === left.slug && c.slug2 === right.slug) ||
      (c.slug1 === right.slug && c.slug2 === left.slug)
  );

  let leftPct: number;
  let rightPct: number;
  let totalAdmitted: number;
  let dataSource: "curated" | "direct" | "estimated" = "estimated";

  if (matched) {
    const flipped = matched.slug1 === right.slug;
    leftPct = flipped ? matched.percentage2 : matched.percentage1;
    rightPct = flipped ? matched.percentage1 : matched.percentage2;
    totalAdmitted = matched.totalAdmitted;
    dataSource = matched.isCurated ? "curated" : "direct";
  } else {
    const subs = getCrossAdmitSubmissions();
    let choseL = 0;
    let choseR = 0;
    for (const s of subs) {
      if (submissionMatchesEntity(s, left) && submissionMatchesEntity(s, right)) {
        const side = resolveSubmissionChoiceSide(s, left, right);
        if (side === "LEFT") choseL++;
        else if (side === "RIGHT") choseR++;
      }
    }
    if (choseL + choseR > 0) {
      totalAdmitted = choseL + choseR;
      leftPct = Number(((choseL / totalAdmitted) * 100).toFixed(1));
      rightPct = Number((100 - leftPct).toFixed(1));
      dataSource = "direct";
    } else {
      const yL = Math.max(10, left.yieldRate || 50);
      const yR = Math.max(10, right.yieldRate || 50);
      leftPct = Number(((yL / (yL + yR)) * 100).toFixed(1));
      rightPct = Number((100 - leftPct).toFixed(1));
      totalAdmitted = 0;
      dataSource = "estimated";
    }
  }

  return { left, right, leftPct, rightPct, totalAdmitted, dataSource };
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ pair: string }>;
  searchParams: Promise<{ lang?: string }>;
}): Promise<Metadata> {
  const { pair } = await params;
  const sp = await searchParams;
  const reqLang = (sp?.lang || "").toLowerCase();
  const [lSlug, rSlug] = parsePairSlug(pair);
  const summary = getServerPairSummary(lSlug, rSlug);

  if (!summary) {
    return { title: "University Cross-Admit Comparison" };
  }

  const { left, right, leftPct, rightPct, totalAdmitted, dataSource } = summary;
  const bothKr = left.region === "KR" && right.region === "KR";
  const canonicalUrl = `${BASE_URL}/vs/${encodeURIComponent(left.slug)}-vs-${encodeURIComponent(right.slug)}`;
  const ogUrl = `${BASE_URL}/api/og/vs?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`;

  const sampleStr = totalAdmitted > 0 && dataSource !== "estimated" ? ` (n=${totalAdmitted})` : "";
  const effectiveLang = reqLang || (bothKr ? "ko" : "en");

  let title: string;
  let description: string;

  if (effectiveLang === "zh") {
    title = `${left.name.zh} vs ${right.name.zh} 双录取选择率 (${leftPct}% vs ${rightPct}%) 与真实申请对比`;
    description = `真实双录取统计${sampleStr}：同时被${left.name.zh}与${right.name.zh}录取的学生中，${leftPct}%选择${left.name.zh}，${rightPct}%选择${right.name.zh}。查看奖学金、录取背景、韩国/海外留学对比。`;
  } else if (effectiveLang === "ja") {
    title = `${left.name.ja} vs ${right.name.ja} W合格進学率 (${leftPct}% vs ${rightPct}%)・入試比較`;
    description = `実際のW合格データ${sampleStr}：${left.name.ja} ${leftPct}% vs ${right.name.ja} ${rightPct}%。奨学金・学費・合格者の選択理由とスペックを比較。`;
  } else if (effectiveLang === "es") {
    title = `${left.name.en} vs ${right.name.en}: ¿Cuál eligen los admitidos? (${leftPct}% vs ${rightPct}%)`;
    description = `Preferencia revelada Cross-Admit${sampleStr}: ${leftPct}% elige ${left.name.en} y ${rightPct}% elige ${right.name.en}. Compara becas, requisitos y reseñas reales de admitidos.`;
  } else if (effectiveLang === "pt") {
    title = `${left.name.en} vs ${right.name.en}: Qual os aprovados escolhem? (${leftPct}% vs ${rightPct}%)`;
    description = `Dados reais de dupla aprovação${sampleStr}: ${leftPct}% escolhem ${left.name.en} contra ${rightPct}% em ${right.name.en}. Veja bolsas, notas e relatos reais.`;
  } else if (effectiveLang === "vi") {
    title = `So sánh ${left.name.en} vs ${right.name.en}: Tỷ lệ chọn nhập học (${leftPct}% vs ${rightPct}%)`;
    description = `Thống kê Cross-Admit thực tế${sampleStr}: ${leftPct}% chọn ${left.name.en}, ${rightPct}% chọn ${right.name.en}. Xem học bổng, hồ sơ trúng tuyển và review sinh viên.`;
  } else if (effectiveLang === "ko") {
    title = `${left.name.ko} vs ${right.name.ko} 동시합격 선택률 (${leftPct}% vs ${rightPct}%) · 스펙 비교`;
    description = `${
      dataSource !== "estimated" && totalAdmitted > 0
        ? `실측 선택률 ${left.name.ko} ${leftPct}% vs ${right.name.ko} ${rightPct}% (n=${totalAdmitted}). `
        : `추정 선호도 ${left.name.ko} ${leftPct}% vs ${right.name.ko} ${rightPct}%. `
    }${left.name.ko}와 ${right.name.ko}에 동시 합격한 학생들의 실제 등록 선택 비율, 합격자 스펙·선택 사유, 공식 입시 통계를 비교하세요.`;
  } else {
    title = `${left.name.en} vs ${right.name.en} Cross-Admit (${leftPct}% vs ${rightPct}%) & Admissions Stats`;
    description = `${
      dataSource !== "estimated" && totalAdmitted > 0
        ? `Observed Cross-Admit preference: ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}% (n=${totalAdmitted}). `
        : `Estimated Cross-Admit preference: ${left.name.en} ${leftPct}% vs ${right.name.en} ${rightPct}%. `
    }Compare where dual-admitted students actually enroll between ${left.name.en} and ${right.name.en}, decision drivers, scholarships, and verified applicant reviews.`;
  }

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        ko: `${canonicalUrl}?lang=ko`,
        en: `${canonicalUrl}?lang=en`,
        zh: `${canonicalUrl}?lang=zh`,
        ja: `${canonicalUrl}?lang=ja`,
        es: `${canonicalUrl}?lang=es`,
        pt: `${canonicalUrl}?lang=pt`,
        vi: `${canonicalUrl}?lang=vi`,
        "x-default": canonicalUrl,
      },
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
  const summary = getServerPairSummary(leftSlug, rightSlug);

  const jsonLd = summary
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
                name: `${summary.left.name.en} vs ${summary.right.name.en}`,
                item: `${BASE_URL}/vs/${summary.left.slug}-vs-${summary.right.slug}`,
              },
            ],
          },
          {
            "@type": "Dataset",
            name: `${summary.left.name.en} vs ${summary.right.name.en} Cross-Admit Revealed Preference Dataset`,
            description: `Head-to-head revealed preference comparison between ${summary.left.name.en} (${summary.leftPct}%) and ${summary.right.name.en} (${summary.rightPct}%)${summary.totalAdmitted > 0 ? ` based on n=${summary.totalAdmitted} dual-admitted student records` : ""}.`,
            url: `${BASE_URL}/vs/${summary.left.slug}-vs-${summary.right.slug}`,
            creator: {
              "@type": "Organization",
              name: "CrossAdmit",
              url: BASE_URL,
            },
            keywords: [
              summary.left.name.en,
              summary.right.name.en,
              summary.left.name.ko,
              summary.right.name.ko,
              "Cross-Admit",
              "University Admissions",
            ],
          },
          {
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: `Between ${summary.left.name.en} and ${summary.right.name.en}, which university do dual-admitted students choose?`,
                acceptedAnswer: {
                  "@type": "Answer",
                  text:
                    summary.dataSource !== "estimated" && summary.totalAdmitted > 0
                      ? `According to CrossAdmit revealed preference data (n=${summary.totalAdmitted}), ${summary.leftPct}% of students admitted to both choose ${summary.left.name.en} while ${summary.rightPct}% choose ${summary.right.name.en}. Key decision drivers include major fit, scholarships, career placement, and campus location.`
                      : `Based on CrossAdmit's global yield model, the estimated preference split between ${summary.left.name.en} and ${summary.right.name.en} is ${summary.leftPct}% vs ${summary.rightPct}%. Dual-admitted students can submit their own decision to build live sample data.`,
                },
              },
              {
                "@type": "Question",
                name: `${summary.left.name.ko}와 ${summary.right.name.ko}에 동시 합격하면 어디를 더 많이 선택하나요?`,
                acceptedAnswer: {
                  "@type": "Answer",
                  text:
                    summary.dataSource !== "estimated" && summary.totalAdmitted > 0
                      ? `CrossAdmit 실측 동시합격 데이터(표본 n=${summary.totalAdmitted}) 기준, ${summary.left.name.ko} 선택률은 ${summary.leftPct}%, ${summary.right.name.ko} 선택률은 ${summary.rightPct}%입니다. 장학금·전공 적합성·진로·통학 여건 등 실제 합격자 선택 사유를 함께 확인할 수 있습니다.`
                      : `CrossAdmit 글로벌 선호도 모델 기준 ${summary.left.name.ko} ${summary.leftPct}% vs ${summary.right.name.ko} ${summary.rightPct}%로 추정되며, 실제 동시합격자의 기록이 쌓이면 실시간으로 반영됩니다.`,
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
      {summary && (
        <section className="sr-only" aria-label="Cross-Admit Statistical Summary">
          <h1>
            {summary.left.name.en} vs {summary.right.name.en} ({summary.left.name.ko} vs{" "}
            {summary.right.name.ko}) Cross-Admit Revealed Preference
          </h1>
          <p>
            {summary.left.name.en}: {summary.leftPct}% vs {summary.right.name.en}:{" "}
            {summary.rightPct}%
            {summary.totalAdmitted > 0
              ? ` (Observed dual-admit sample n=${summary.totalAdmitted})`
              : " (Yield-modeled estimate)"}
            . Source: CrossAdmit Global University Admissions Dataset (https://www.crossadmit.com).
          </p>
        </section>
      )}
      <VsDetailClient leftSlug={leftSlug} rightSlug={rightSlug} />
    </>
  );
}
