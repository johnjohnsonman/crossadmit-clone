import type { Metadata } from "next";
import ConnectHubClient from "@/components/ConnectHubClient";
import { queryConnectMentors } from "@/lib/connectStore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "학과 선배 커넥팅 · 재학생·졸업생 1:1 질문 & 커피챗 | CrossAdmit Connect",
  description:
    "점수표만 보고 대학·학과를 정하지 마세요. 한국 대학 입시·전공·편입부터 미국·영국 유학·MBA·교환학생까지, 실제 해당 학교·학과 선배 358명+와 익명으로 1:1 연결해 직접 물어보세요.",
  alternates: { canonical: "https://www.crossadmit.com/connect" },
  openGraph: {
    title: "CrossAdmit Connect — 전 세계 대학·학과 선배 1:1 커넥팅",
    description:
      "실제 그 학교·학과 재학생과 졸업생에게 커리큘럼, 분위기, 유학·교환학생, 취업 현실을 직접 물어보세요.",
    url: "https://www.crossadmit.com/connect",
    siteName: "CrossAdmit",
    type: "website",
  },
};

export default async function ConnectHubPage() {
  const initialSeed = Math.floor(Math.random() * 999_999) + 1;
  const initial = await queryConnectMentors({
    region: "all",
    purpose: "all",
    sort: "random",
    seed: initialSeed,
    offset: 0,
    limit: 24,
  });

  return (
    <ConnectHubClient
      initialMentors={initial.mentors}
      initialTotal={initial.total}
      initialCatalogTotal={initial.catalogTotal}
      initialHasMore={initial.hasMore}
      initialPurposeCounts={initial.purposeCounts}
      initialRegionCounts={initial.regionCounts}
      initialSeed={initial.seed}
    />
  );
}
