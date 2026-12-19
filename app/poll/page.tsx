import type { Metadata } from "next";
import DecisionPollsClient from "@/components/DecisionPollsClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "어디갈까요? — 복수합격 실시간 고민 투표 보드 | CrossAdmit",
  description:
    "서울대 의대 vs 하버드, 하버드·스탠포드·MIT 3관왕, 연세대 vs 고려대, UC 버클리 vs CMU 등 실제 복수합격생들의 최종 등록 고민에 로그인 없이 1초 만에 투표하고 의견을 남겨보세요.",
  alternates: {
    canonical: "https://www.crossadmit.com/poll",
  },
  openGraph: {
    title: "어디갈까요? — CrossAdmit Decision Poll Arena",
    description:
      "Vote in 1 click on real cross-admitted students' university dilemmas across SKY, Ivy League, HYPSM, UC, UK & Asia.",
    url: "https://www.crossadmit.com/poll",
    siteName: "CrossAdmit",
    type: "website",
  },
};

export default function DecisionPollPage() {
  return <DecisionPollsClient />;
}
