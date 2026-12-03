import type { Metadata } from "next";
import StudyInKoreaClient, {
  type StudyInKoreaComparison,
} from "@/components/StudyInKoreaClient";
import { getUniversities, buildAllComparisons } from "@/lib/dataStore";

export const metadata: Metadata = {
  title: "Study in Korea 2027 — 72 Korean Universities, GKS Scholarship & English Track | CrossAdmit",
  description:
    "한국 유학(Study in Korea) 72개 주요 대학의 영어트랙, GKS 장학금, TOPIK 요건, 등록금, 외국인 전형 D-Day 공지 및 실제 동시합격 선택 통계를 비교하세요.",
  keywords: [
    "Study in Korea",
    "한국 유학",
    "GKS scholarship",
    "Korean universities English track",
    "SNU vs Yonsei",
    "KAIST vs POSTECH",
    "TOPIK admission",
    "韓国留学",
    "韩国留学",
  ],
  openGraph: {
    title: "Study in Korea 2027 — 36 Korean Universities & Cross-Admit Hub | CrossAdmit",
    description:
      "Compare 36 Korean universities by English-taught tracks, GKS scholarships, TOPIK requirements, D-Day deadlines, and real cross-admit enrollment stats.",
    type: "website",
  },
};

export default function StudyInKoreaPage() {
  const allUnis = getUniversities();
  const krUnis = allUnis
    .filter((u) => u.region === "KR")
    .sort((a, b) => b.yieldRate - a.yieldRate);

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
        leftPct,
        rightPct: 100 - leftPct,
        totalAdmitted,
      };
    })
    .filter(Boolean) as StudyInKoreaComparison[];

  return (
    <StudyInKoreaClient
      universities={krUnis}
      featuredComparisons={featuredComparisons}
    />
  );
}
