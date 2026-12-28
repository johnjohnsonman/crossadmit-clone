import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "이용약관 및 환불정책 · Terms of Service & Refund Policy | CrossAdmit",
  description:
    "CrossAdmit 이용약관, 디지털 패스(크로스어드밋 시즌 패스 / 평생 Pro) 7일 100% 환불정책, 데이터 이용 기준 및 공식 고객지원 연락처(support@crossadmit.com).",
  alternates: { canonical: "https://www.crossadmit.com/terms" },
};

export default function TermsPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-8 sm:py-12 space-y-8">
      <header className="nb-box bg-white p-6 sm:p-8 space-y-2">
        <span className="inline-block rounded bg-[#FDE047] border border-[#18181B] px-2.5 py-0.5 text-[11px] font-black text-[#111111]">
          LEGAL · TERMS &amp; REFUND POLICY
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-[#111111]">
          이용약관 및 환불정책 (Terms of Service &amp; Refunds)
        </h1>
        <p className="text-xs sm:text-sm font-medium text-stone-500">
          최종 업데이트 / Last Updated: December 27, 2026 · Official Support:{" "}
          <a href="mailto:support@crossadmit.com" className="underline font-bold text-[#111111]">
            support@crossadmit.com
          </a>
        </p>
      </header>

      <article className="nb-box bg-white p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-stone-700">
        <section className="space-y-2">
          <h2 className="text-lg font-black text-[#111111]">1. 서비스 개요 (Service Overview)</h2>
          <p>
            CrossAdmit(<strong>https://www.crossadmit.com</strong>)은 전 세계 대학의 복수합격 선택 통계(Cross-Admit
            Revealed Preference), 익명 합격·불합격 데이터셋, 대학별 익명 커뮤니티 및 선배 1:1 커넥팅 요청 기능을
            제공하는 정보 아카이브 플랫폼입니다.
          </p>
          <p className="text-xs text-stone-500">
            CrossAdmit provides global university revealed-preference statistics, anonymized admissions datasets,
            student community boards, and 1:1 department mentor connection requests for informational research purposes.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-black text-[#111111]">
            2. 유료 패스 결제 및 7일 100% 환불정책 (One-Time Pass &amp; 7-Day Refund Policy)
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>1회 결제(구독 없음)</strong>: 크로스어드밋 시즌 패스(4,500원 · 3년 무제한 / 정가 9,900원) 및 Pro 평생
              패스(39,000원)는 모두 <strong>자동갱신이 없는 단건 1회 결제</strong>입니다.
            </li>
            <li>
              <strong>결제 대행(Merchant of Record)</strong>: 모든 글로벌 카드·Apple Pay·Google Pay 결제는 공식
              Merchant of Record인 <strong>Polar Software, Inc. (Polar.sh)</strong>를 통해 안전하게 처리됩니다.
            </li>
            <li>
              <strong>7일 100% 환불 보장</strong>: 결제일로부터 <strong>7일 이내</strong>에 불만족하거나 실수로 결제하신
              경우, 결제 이메일과 주문번호를{" "}
              <a href="mailto:support@crossadmit.com" className="underline font-bold text-[#111111]">
                support@crossadmit.com
              </a>
              으로 보내주시면 영업일 2일 이내에 전액 환불 처리해 드립니다.
            </li>
            <li>
              <strong>기기 간 복원</strong>: 결제 시 입력하신 이메일로{" "}
              <Link href="/premium#restore" className="underline font-bold text-[#111111]">
                /premium
              </Link>{" "}
              페이지에서 언제든 PC·모바일 권한을 복원할 수 있습니다.
            </li>
          </ul>
          <p className="text-xs text-stone-500">
            All CrossAdmit passes are one-time payments with zero recurring billing, processed by Polar.sh. If you are
            not satisfied for any reason within 7 days of purchase, email support@crossadmit.com with your order email
            for a full 100% refund.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-black text-[#111111]">3. 데이터 이용 및 면책 (Acceptable Use &amp; Disclaimer)</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              모든 합격 통계 및 스펙 데이터는 참고용 아카이브이며, 특정 대학의 공식 입학 결과를 보장하지 않습니다.
            </li>
            <li>
              허위·비방·타인의 개인정보(실명·전화번호·계좌 등)를 포함한 게시물이나 자동 크롤링/무단 재판매는 사전
              통보 없이 삭제 또는 차단될 수 있습니다.
            </li>
          </ul>
        </section>

        <section className="space-y-2 border-t border-stone-200 pt-4">
          <h2 className="text-lg font-black text-[#111111]">4. 공식 문의처 (Official Contacts)</h2>
          <ul className="space-y-1 text-sm font-semibold">
            <li>
              결제 · 환불 · 고객지원:{" "}
              <a href="mailto:support@crossadmit.com" className="underline font-black text-[#111111]">
                support@crossadmit.com
              </a>
            </li>
            <li>
              일반 문의 · 데이터 정정:{" "}
              <a href="mailto:hello@crossadmit.com" className="underline font-black text-[#111111]">
                hello@crossadmit.com
              </a>
            </li>
            <li>
              대학 · 입시학원 · 유학원 광고 및 제휴:{" "}
              <a href="mailto:sales@crossadmit.com" className="underline font-black text-[#111111]">
                sales@crossadmit.com
              </a>
            </li>
          </ul>
        </section>
      </article>
    </main>
  );
}
