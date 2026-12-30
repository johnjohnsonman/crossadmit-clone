"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Crown,
  GraduationCap,
  Loader2,
  Mail,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { G2G_ADMISSION_DAYS, PASS_PLANS, type PassTier } from "@/lib/premium";
import { trackGaEvent } from "@/lib/analytics";

export default function PremiumPassClient() {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const { unlocked, email: activeEmail, startCheckout, restoreByEmail } =
    usePassEntitlement();

  const [busyTier, setBusyTier] = useState<PassTier | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreEmail, setRestoreEmail] = useState("");
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleDirectPay = async (tier: PassTier) => {
    setErrorMsg(null);
    setBusyTier(tier);
    trackGaEvent("checkout_start", {
      source: "premium_page",
      tier,
      price_usd: PASS_PLANS[tier].priceUsd,
    });
    const result = await startCheckout(tier, { returnPath: "/raw" });
    if (!result.ok) {
      setErrorMsg(result.error);
      setBusyTier(null);
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreEmail.trim()) return;
    setRestoring(true);
    setRestoreStatus(null);
    const res = await restoreByEmail(restoreEmail.trim());
    setRestoring(false);
    if (res.ok) {
      setRestoreStatus(
        isKo ? "패스 권한이 복원되었습니다!" : "Pass restored successfully!"
      );
    } else {
      setRestoreStatus(res.error);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 py-8 sm:py-12 space-y-6">
      {/* Minimal 1-Line Header */}
      <header className="text-center space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#18181B] bg-[#FDE047] px-3 py-0.5 text-xs font-black text-[#111111]">
          105,700+ {isKo ? "실측 합격 DB · 7,054개 대학" : "Verified Admits · 7,054 Universities"}
        </span>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-[#111111]">
          {isKo
            ? "원하는 방식으로 전체 데이터 바로 열기"
            : "Choose How to Unlock All Data"}
        </h1>
      </header>

      {unlocked && (
        <div className="rounded-xl border-2 border-[#18181B] bg-[#A3E635] text-[#111111] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-black">
            <ShieldCheck className="w-5 h-5" />
            <span>
              {isKo ? "현재 전체 데이터 이용 권한이 활성화되어 있습니다" : "Your Pass is active"}
              {activeEmail ? ` (${activeEmail})` : ""}
            </span>
          </div>
          <Link
            href="/raw"
            className="rounded-lg bg-[#18181B] text-[#FDE047] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <span>{isKo ? "전체 DB 보러 가기" : "Open Full DB"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border-2 border-red-600 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-red-800">
          {errorMsg}
        </div>
      )}

      {/* MAIN 2-CHOICE BIG CTA CARDS — Immediately Above the Fold */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        {/* Card 1: FREE — Submit Enrolled University (Data Collection First!) */}
        <div className="nb-box bg-white border-[3px] border-[#18181B] p-6 flex flex-col justify-between space-y-6 shadow-[5px_5px_0_#18181B]">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#A3E635] border border-[#18181B] px-2.5 py-1 text-[11px] font-black text-[#111111]">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{isKo ? `10초 익명 입력 · ${G2G_ADMISSION_DAYS}일 무료` : `10s ANONYMOUS · ${G2G_ADMISSION_DAYS} DAYS FREE`}</span>
            </span>

            <div>
              <h2 className="text-xl sm:text-2xl font-black text-[#111111]">
                {isKo ? "내 등록 대학 입력하고 무료로 보기" : "Enter Enrolled College & View Free"}
              </h2>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-black tabular text-[#111111]">
                  {isKo ? "0원" : "$0"}
                </span>
                <span className="text-xs font-bold text-stone-500">
                  {isKo ? "로그인·회원가입 없음" : "No login required"}
                </span>
              </div>
            </div>

            <ul className="space-y-2 text-sm font-bold text-stone-700 pt-3 border-t border-stone-200">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{isKo ? "합격·등록 대학 1건만 10초 입력" : "Share 1 decision in 10 seconds"}</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{isKo ? `전체 105,700+건 DB ${G2G_ADMISSION_DAYS}일 즉시 무료` : `All 105,700+ records free for ${G2G_ADMISSION_DAYS} days`}</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{isKo ? "개인정보 0 · 100% 익명 처리" : "Zero personal info · 100% anonymous"}</span>
              </li>
            </ul>
          </div>

          <Link
            href="/go?unlock=1&returnTo=/raw&ref=premium_card"
            onClick={() =>
              trackGaEvent("vs_submit_cta_click", {
                source_path: "/premium",
                placement: "premium_free_card",
              })
            }
            className="w-full nb-btn bg-[#A3E635] hover:bg-[#BEF264] text-[#111111] py-3.5 px-4 text-sm sm:text-base font-black inline-flex items-center justify-center gap-2"
          >
            <span>{isKo ? "내 등록 대학 입력하고 무료로 보기 →" : "Enter College & Unlock Free →"}</span>
          </Link>
        </div>

        {/* Card 2: PAID — 4,500 KRW / $4.5 for 3-Year Unlimited Data */}
        <div className="nb-box bg-[#FFFBEB] border-[3px] border-[#18181B] p-6 flex flex-col justify-between space-y-6 shadow-[5px_5px_0_#18181B]">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[11px] font-black">
              <Zap className="w-3.5 h-3.5" />
              <span>{isKo ? "55% OFF · 1회 결제 · 자동결제 없음" : "55% OFF · ONE-TIME · NO AUTO-RENEW"}</span>
            </span>

            <div>
              <h2 className="text-xl sm:text-2xl font-black text-[#111111]">
                {isKo ? "4,500원으로 3년 무제한 이용하기" : "3-Year Unlimited Data Pass"}
              </h2>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-lg font-bold text-stone-400 line-through tabular">
                  {isKo ? PASS_PLANS.season.originalPriceDisplayKrw : PASS_PLANS.season.originalPriceDisplayUsd}
                </span>
                <span className="text-4xl font-black tabular text-[#111111]">
                  {isKo ? PASS_PLANS.season.priceDisplayKrw : PASS_PLANS.season.priceDisplayUsd}
                </span>
                <span className="text-xs font-bold text-stone-600">
                  {isKo ? "($4.5 · 3년 일시불)" : "(3-year one-time)"}
                </span>
              </div>
            </div>

            <ul className="space-y-2 text-sm font-bold text-stone-800 pt-3 border-t border-stone-300">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{isKo ? "입력 없이 105,700+건 합격·후기 3년 무제한" : "Instant 3-year access to all 105,700+ records"}</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{isKo ? "유사 스펙 매칭 · 다자 비교 · CSV 추출" : "Full Spec Match · Multi-VS · CSV export"}</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{isKo ? "2027~2029 신규 DB 포함 · 7일 100% 환불" : "2027–2029 updates included · 7-day refund"}</span>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={busyTier !== null}
              onClick={() => void handleDirectPay("season")}
              className="w-full nb-btn bg-[#18181B] hover:bg-stone-800 text-[#FDE047] py-3.5 px-4 text-sm sm:text-base font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busyTier === "season" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Zap className="w-4 h-4" />
              )}
              <span>
                {busyTier === "season"
                  ? isKo
                    ? "결제창 여는 중..."
                    : "Opening checkout..."
                  : isKo
                    ? "4,500원으로 3년 무제한 시작하기 →"
                    : "Unlock 3-Year Pass ($4.5) →"}
              </span>
            </button>
            <p className="text-[11px] font-bold text-stone-500 text-center">
              {isKo
                ? "Polar.sh 글로벌 안전 결제 ($4.5 USD · 해외결제 카드 · Apple Pay)"
                : "Secured by Polar.sh · Card · Apple Pay · Google Pay"}
            </p>
          </div>
        </div>
      </section>

      {/* Compact Secondary Bar: Lifetime Pro ($29 / 29,000원) + Email Restore */}
      <section
        id="restore"
        className="rounded-2xl border-2 border-[#18181B] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 text-[11px] font-black">
            <Crown className="w-3 h-3" />
            <span>{isKo ? "평생 Pro" : "Lifetime Pro"}</span>
          </span>
          <span className="text-xs sm:text-sm font-black text-[#111111]">
            {isKo
              ? `${PASS_PLANS.pro.priceDisplayKrw} ($29 · 평생 소장 + 5,000건 대량 CSV)`
              : `${PASS_PLANS.pro.priceDisplayUsd} Lifetime + 5,000-row CSV`}
          </span>
          <button
            type="button"
            disabled={busyTier !== null}
            onClick={() => void handleDirectPay("pro")}
            className="rounded-lg border-2 border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] px-3 py-1.5 text-xs font-black text-[#111111] cursor-pointer disabled:opacity-60"
          >
            {busyTier === "pro" ? "..." : isKo ? "평생 패스 결제 →" : "Get Lifetime →"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!restoreOpen ? (
            <button
              type="button"
              onClick={() => setRestoreOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 hover:border-[#18181B] bg-stone-50 px-3 py-1.5 text-xs font-black text-stone-700 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{isKo ? "이미 결제했다면 이메일 복원" : "Restore by Email"}</span>
            </button>
          ) : (
            <form onSubmit={handleRestore} className="flex items-center gap-1.5">
              <input
                type="email"
                required
                value={restoreEmail}
                onChange={(e) => setRestoreEmail(e.target.value)}
                placeholder="name@example.com"
                className="rounded-lg border-2 border-[#18181B] px-2.5 py-1 text-xs font-bold w-48 focus:outline-none"
              />
              <button
                type="submit"
                disabled={restoring}
                className="rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {restoring ? "..." : isKo ? "복원" : "Restore"}
              </button>
            </form>
          )}
        </div>
      </section>

      {restoreStatus && (
        <div className="rounded-xl border border-stone-300 bg-[#FEF9C3] px-4 py-2.5 text-xs font-black text-[#111111]">
          {restoreStatus}
        </div>
      )}

      {/* Slim 1-Line Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-semibold text-stone-500">
        <span>support@crossadmit.com · {isKo ? "7일 환불 보장" : "7-day refund"}</span>
        <div className="flex flex-wrap items-center gap-3 font-bold">
          <Link href="/partners" className="underline hover:text-[#111111]">
            {isKo ? "입시학원·유학원 B2B 문의" : "Enterprise / B2B"}
          </Link>
          <Link href="/terms" className="underline hover:text-[#111111]">
            {isKo ? "이용약관·환불" : "Terms"}
          </Link>
          <Link href="/privacy" className="underline hover:text-[#111111]">
            {isKo ? "개인정보" : "Privacy"}
          </Link>
        </div>
      </footer>
    </main>
  );
}
