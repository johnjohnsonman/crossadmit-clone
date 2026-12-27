import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "개인정보처리방침 · Privacy Policy | CrossAdmit",
  description:
    "CrossAdmit 개인정보처리방침 — 비로그인·익명 원칙, 얼굴 사진·연락처 비공개 보장, 결제 정보 처리(Polar.sh) 및 삭제 요청 안내(support@crossadmit.com).",
  alternates: { canonical: "https://www.crossadmit.com/privacy" },
};

export default function PrivacyPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-8 sm:py-12 space-y-8">
      <header className="nb-box bg-white p-6 sm:p-8 space-y-2">
        <span className="inline-block rounded bg-[#A3E635] border border-[#18181B] px-2.5 py-0.5 text-[11px] font-black text-[#111111]">
          PRIVACY · ZERO-PII ARCHITECTURE
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-[#111111]">
          개인정보처리방침 (Privacy Policy)
        </h1>
        <p className="text-xs sm:text-sm font-medium text-stone-500">
          최종 업데이트 / Last Updated: December 27, 2026 · Privacy Inquiries:{" "}
          <a href="mailto:support@crossadmit.com" className="underline font-bold text-[#111111]">
            support@crossadmit.com
          </a>
        </p>
      </header>

      <article className="nb-box bg-white p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-stone-700">
        <section className="space-y-2">
          <h2 className="text-lg font-black text-[#111111]">1. 비로그인·최소 수집 원칙 (Minimal Collection)</h2>
          <p>
            CrossAdmit은 회원가입 없이 대부분의 기능을 이용할 수 있도록 설계되었습니다. 공개 페이지(합격 DB,
            커뮤니티, 커넥팅 멘토 프로필)에는 <strong>실명, 얼굴 사진, 이메일, 전화번호를 절대 공개하지 않습니다.</strong>
          </p>
          <p className="text-xs text-stone-500">
            CrossAdmit operates on a no-login, privacy-first design. We never publish real names, face photos, email
            addresses, or phone numbers on any public page or API endpoint.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-black text-[#111111]">2. 수집하는 정보 및 이용 목적 (Data We Process)</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>유료 패스 결제</strong>: 카드 번호 등 결제 수단 정보는 CrossAdmit 서버에 저장되지 않으며,
              결제 대행사 <strong>Polar.sh / Stripe</strong>가 직접 암호화 처리합니다. CrossAdmit은 패스 권한
              확인 및 이메일 복원을 위해 결제 이메일과 주문 ID만 보관합니다.
            </li>
            <li>
              <strong>커넥팅(1:1 선배 연결)</strong>: 멘토 등록 시 입력하는 비공개 연락처 및 질문자의 회신
              연락처는 오직 1:1 연결 알림 전달 목적으로만 비공개 저장되며 외부에 절대 노출되지 않습니다.
            </li>
            <li>
              <strong>익명 작성물 삭제 비밀번호</strong>: 합격 기록·댓글·멘토 프로필 삭제용 비밀번호는 평문이 아닌
              단방향 SHA-256 해시로만 저장됩니다.
            </li>
            <li>
              <strong>방문 통계</strong>: 서비스 품질 개선을 위해 Google Analytics(GA4) 및 익명 쿠키(언어·테마·패스
              권한 유지)를 사용합니다.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-black text-[#111111]">3. 데이터 삭제 요청 (Right to Deletion)</h2>
          <p>
            본인이 작성한 합격 기록·댓글·멘토 프로필은 해당 페이지의 삭제 버튼으로 즉시 삭제할 수 있으며, 추가
            삭제·정정 요청은{" "}
            <a href="mailto:support@crossadmit.com" className="underline font-bold text-[#111111]">
              support@crossadmit.com
            </a>
            으로 연락 주시면 신속히 처리해 드립니다.
          </p>
          <p className="text-xs text-stone-500">
            You can delete your own submissions directly on-site or email support@crossadmit.com for immediate data
            removal requests. Also see our{" "}
            <Link href="/terms" className="underline font-bold text-[#111111]">
              Terms of Service &amp; Refund Policy
            </Link>
            .
          </p>
        </section>
      </article>
    </main>
  );
}
