import type { Metadata } from "next";
import PollDetailClient from "@/components/PollDetailClient";
import { SEED_DECISION_POLLS } from "@/lib/decisionPolls";

export const revalidate = 60;
export const dynamicParams = true;

export function generateStaticParams() {
  return SEED_DECISION_POLLS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const seed = SEED_DECISION_POLLS.find((p) => p.id === id);
  if (!seed) {
    return {
      title: "어디갈까요? 고민 투표 상세 | CrossAdmit",
      description: "복수합격생의 실제 최종 등록 고민에 로그인 없이 1초 투표하고 조언을 남겨보세요.",
    };
  }
  const total = seed.options.reduce((s, o) => s + o.votes, 0);
  const optSummary = seed.options
    .map((o) => `${o.labelKo} ${total > 0 ? Math.round((o.votes / total) * 100) : 0}%`)
    .join(" vs ");

  return {
    title: `${seed.titleKo} | 어디갈까요? CrossAdmit`,
    description: `${optSummary} (총 ${total.toLocaleString()}명 참여) — ${seed.bodyKo}`,
    alternates: { canonical: `https://www.crossadmit.com/poll/${seed.id}` },
    openGraph: {
      title: `${seed.titleKo} — ${optSummary}`,
      description: seed.bodyKo,
      url: `https://www.crossadmit.com/poll/${seed.id}`,
      siteName: "CrossAdmit",
      type: "article",
    },
  };
}

export default async function PollDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const seed = SEED_DECISION_POLLS.find((p) => p.id === id) || null;
  return <PollDetailClient pollId={id} initialPoll={seed} />;
}
