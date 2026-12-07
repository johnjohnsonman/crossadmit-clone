import type { Metadata } from "next";
import StudyInKoreaClient, {
  type StudyInKoreaComparison,
  type StudyInKoreaUniversity,
} from "@/components/StudyInKoreaClient";
import { getUniversities, buildAllComparisons } from "@/lib/dataStore";

const BASE_URL = "https://www.crossadmit.com";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const lang = (sp?.lang || "").toLowerCase();

  let title = "Study in Korea 2027 — 252 Korean Universities, GKS Scholarship & English Track";
  let description =
    "Compare 252 Korean universities (SNU, Yonsei, Korea, KAIST, SKKU, Hanyang) by GKS scholarships, English tracks, TOPIK requirements, tuition, and real Cross-Admit enrollment statistics.";

  if (lang === "zh") {
    title = "2027韩国留学指南 — 252所韩国大学双录取对比 · 延世/高丽/成均馆/首尔大 · GKS奖学金与TOPIK要求";
    description =
      "一站式对比韩国252所大学（首尔大、延世大学、高丽大学、KAIST、成均馆、汉阳大）的真实双录取选择率、英文授课项目、TOPIK成绩要求、GKS政府奖学金与学费。";
  } else if (lang === "ja") {
    title = "2027韓国留学ガイド — 韓国252大学W合格比較・ソウル大/延世/高麗/成均館・GKS奨学金・TOPIK要件";
    description =
      "韓国252大学（ソウル大・延世大・高麗大・KAIST・成均館大・漢陽大）のW合格進学率、英語トラック、TOPIK基準、GKS奨学金、学費をリアルデータで比較。";
  } else if (lang === "vi") {
    title = "Du học Hàn Quốc 2027 — So sánh 252 Đại học Hàn Quốc, Học bổng GKS & Hệ tiếng Anh";
    description =
      "So sánh 252 trường đại học Hàn Quốc (SNU, Yonsei, Korea, KAIST, SKKU, Hanyang) về tỷ lệ chọn nhập học Cross-Admit, học bổng GKS, yêu cầu TOPIK và học phí.";
  } else if (lang === "ko") {
    title = "한국 유학 (Study in Korea 2027) — 252개 한국 대학 외국인 전형 · GKS 장학금 · 영어트랙 비교";
    description =
      "한국 유학 252개 대학의 영어트랙, GKS 장학금, TOPIK 요건, 등록금 및 외국인 유학생 실제 동시합격 선택 통계를 비교하세요.";
  }

  return {
    title,
    description,
    alternates: {
      canonical: `${BASE_URL}/study-in-korea`,
      languages: {
        en: `${BASE_URL}/study-in-korea?lang=en`,
        ko: `${BASE_URL}/study-in-korea?lang=ko`,
        zh: `${BASE_URL}/study-in-korea?lang=zh`,
        ja: `${BASE_URL}/study-in-korea?lang=ja`,
        vi: `${BASE_URL}/study-in-korea?lang=vi`,
        "x-default": `${BASE_URL}/study-in-korea`,
      },
    },
    keywords: [
      "Study in Korea",
      "한국 유학",
      "GKS scholarship",
      "Korean universities English track",
      "SNU vs Yonsei",
      "Yonsei vs Korea University",
      "KAIST vs POSTECH",
      "TOPIK admission",
      "韓国留学 延世 高麗 比較",
      "韩国留学 延世大学 高丽大学 成均馆",
      "Du học Hàn Quốc học bổng GKS",
    ],
    openGraph: {
      title,
      description,
      url: `${BASE_URL}/study-in-korea`,
      type: "website",
    },
  };
}

export default function StudyInKoreaPage() {
  const allUnis = getUniversities();
  const krUnis: StudyInKoreaUniversity[] = allUnis
    .filter((u) => u.region === "KR")
    .sort((a, b) => b.yieldRate - a.yieldRate)
    .map((u) => ({
      slug: u.slug,
      name: u.name,
      shortName: u.shortName,
      city: u.city,
      type: u.type,
      color: u.color,
      logoUrl: u.logoUrl,
      yieldRate: u.yieldRate,
      studyInKorea: u.studyInKorea,
    }));

  const uniBySlug = new Map(allUnis.map((u) => [u.slug, u]));
  const comparisons = buildAllComparisons(false);

  const marqueePairs: Array<[string, string]> = [
    ["snu", "yonsei"],
    ["kaist", "postech"],
    ["yonsei", "korea"],
    ["snu", "kaist"],
    ["skku", "hanyang"],
    ["sogang", "skku"],
  ];

  const featuredComparisons: StudyInKoreaComparison[] = marqueePairs
    .map(([lSlug, rSlug]) => {
      const left = uniBySlug.get(lSlug);
      const right = uniBySlug.get(rSlug);
      if (!left || !right) return null;

      const matched = comparisons.find(
        (c) =>
          (c.slug1 === lSlug && c.slug2 === rSlug) ||
          (c.slug1 === rSlug && c.slug2 === lSlug)
      );

      let leftPct = 50;
      let totalAdmitted = 0;

      if (matched) {
        const flipped = matched.slug1 === rSlug && matched.slug2 === lSlug;
        leftPct = flipped ? matched.percentage2 : matched.percentage1;
        totalAdmitted = matched.totalAdmitted;
      } else {
        const diff = (left.yieldRate - right.yieldRate) / 10;
        leftPct = Math.min(92, Math.max(8, Math.round((1 / (1 + Math.exp(-diff))) * 100)));
      }

      const cleanLeft = Number(leftPct.toFixed(1));
      const cleanRight = Number((100 - cleanLeft).toFixed(1));

      return {
        pairSlug: `${left.slug}-vs-${right.slug}`,
        leftSlug: left.slug,
        rightSlug: right.slug,
        leftName: left.name,
        rightName: right.name,
        leftShort: left.shortName,
        rightShort: right.shortName,
        leftColor: left.color,
        rightColor: right.color,
        leftPct: cleanLeft,
        rightPct: cleanRight,
        totalAdmitted,
      };
    })
    .filter(Boolean) as StudyInKoreaComparison[];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Dataset",
        name: "Study in Korea 2027 — 252 Korean Universities International Admissions & Cross-Admit Dataset",
        description:
          "Multilingual dataset comparing 252 South Korean universities on English tracks, GKS scholarships, TOPIK requirements, and real international student cross-admit choices.",
        url: `${BASE_URL}/study-in-korea`,
        creator: { "@type": "Organization", name: "CrossAdmit", url: BASE_URL },
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "韩国留学同时录取延世大学、高丽大学和成均馆大学怎么选？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "延世大学UIC拥有最成熟的全英文授课体系且位于新村；高丽大学为优秀外国新生提供高额Global Leader奖学金；成均馆大学QS排名高且理工与商科资源雄厚。可在CrossAdmit查看真实双录取选择比例与奖学金对比。",
            },
          },
          {
            "@type": "Question",
            name: "韓国留学でソウル大・延世大・高麗大の違いは？",
            acceptedAnswer: {
              "@type": "Answer",
              text: "ソウル大学は国立で学費が最も安く研究力トップ、延世大学は英語トラック(UIC)と国際環境が強み、高麗大学は外国人向け奨学金制度とメディア・商経分野で人気です。",
            },
          },
          {
            "@type": "Question",
            name: "Which Korean universities offer 100% English undergraduate tracks and GKS scholarships?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "KAIST, POSTECH, UNIST, GIST, Yonsei University UIC, Korea University DIS, SKKU Global programs, and Seoul National University offer strong English-taught tracks and participate in the Korean Government Scholarship (GKS).",
            },
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StudyInKoreaClient
        universities={krUnis}
        featuredComparisons={featuredComparisons}
      />
    </>
  );
}
