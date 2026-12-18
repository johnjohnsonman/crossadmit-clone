import type { Metadata } from "next";
import StudyInKoreaClient, {
  type StudyInKoreaComparison,
  type StudyInKoreaUniversity,
} from "@/components/StudyInKoreaClient";
import AffiliateToolkitStrip from "@/components/AffiliateToolkitStrip";
import AmazonContextualShelf from "@/components/AmazonContextualShelf";
import LeadMagnetModal from "@/components/LeadMagnetModal";
import { getUniversities, buildAllComparisons } from "@/lib/dataStore";

const BASE_URL = "https://www.crossadmit.com";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Study in Korea 2027 — 252 Korean Universities, GKS Scholarship & English Track | 한국 유학 · 韩国留学 · 韓国留学",
  description:
    "Compare 252 Korean universities (SNU, Yonsei, Korea, KAIST, SKKU, Hanyang) by GKS scholarships, English tracks, TOPIK requirements, tuition, and real Cross-Admit enrollment statistics.",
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
    title: "Study in Korea 2027 — 252 Korean Universities, GKS Scholarship & English Track",
    description:
      "Compare 252 Korean universities (SNU, Yonsei, Korea, KAIST, SKKU, Hanyang) by GKS scholarships, English tracks, TOPIK requirements, tuition, and real Cross-Admit enrollment statistics.",
    url: `${BASE_URL}/study-in-korea`,
    type: "website",
  },
};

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
      <div className="max-w-7xl mx-auto px-4 pb-6 space-y-5">
        <AffiliateToolkitStrip context="study-in-korea" sourcePath="/study-in-korea" />
        <AmazonContextualShelf mode="korea" sourcePath="/study-in-korea" />
      </div>
      <LeadMagnetModal sourcePath="/study-in-korea" />
    </>
  );
}
