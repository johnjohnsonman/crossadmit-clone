import type { Metadata } from "next";
import PremiumPassClient from "@/components/PremiumPassClient";

export const metadata: Metadata = {
  title: "CrossAdmit Pass — 83,577+ 실측 합격 로우 DB & CSV 추출 패스 | CrossAdmit",
  description:
    "구독 없는 1회 결제($9.90 시즌 패스 / $29 평생 Pro)로 전 세계 1,142개 대학 83,577+건 실제 합격·복수합격 로우 데이터와 CSV/JSON 내보내기를 무제한 이용하세요.",
  alternates: { canonical: "https://www.crossadmit.com/premium" },
};

export default function PremiumPage() {
  return <PremiumPassClient />;
}
