import type { Metadata } from "next";
import VsDetailClient from "@/components/VsDetailClient";
import { getUniversityOrTrackBySlugOrName } from "@/lib/dataStore";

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
    return { title: "대학 비교 | CrossAdmit" };
  }

  const title = `${left.name.ko} vs ${right.name.ko} (${left.name.en} vs ${right.name.en}) | CrossAdmit`;
  const description = `${left.name.ko}와 ${right.name.ko} 동시합격자 선택 통계, 일반 정보(설립·공식 합격률·Yield·의대·영어트랙·등록금·학과), 최신 공지사항을 한눈에 비교하세요.`;
  const ogUrl = `/api/og/vs?left=${encodeURIComponent(left.slug)}&right=${encodeURIComponent(right.slug)}`;

  return {
    title,
    description,
    keywords: [
      `${left.name.ko} vs ${right.name.ko}`,
      `${left.name.en} vs ${right.name.en}`,
      `${left.shortName} vs ${right.shortName}`,
      "cross-admit",
      "복수합격",
      "대학 비교",
      "admission yield",
    ],
    openGraph: {
      title,
      description,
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
  return <VsDetailClient leftSlug={leftSlug} rightSlug={rightSlug} />;
}
