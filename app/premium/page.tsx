import type { Metadata } from "next";
import PremiumPassClient from "@/components/PremiumPassClient";

export const metadata: Metadata = {
  title: "크로스어드밋 시즌 패스 — 105,700+ 실측 합격 로우 DB & 스펙 매칭 | CrossAdmit",
  description:
    "구독 없는 1회 결제(크로스어드밋 시즌 패스 4,500원 · 평생 Pro 39,000원)로 전 세계 7,054개 대학 105,700+건 실제 합격·복수합격 로우 데이터, 스펙 매칭, CSV/JSON 추출을 무제한 이용하세요.",
  alternates: { canonical: "https://www.crossadmit.com/premium" },
};

export default function PremiumPage() {
  return <PremiumPassClient />;
}
