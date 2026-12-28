"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Crown, Lock, ShieldCheck, Zap, ArrowRight, Loader2 } from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { G2G_ADMISSION_DAYS, PASS_PLANS } from "@/lib/premium";
import { trackGaEvent } from "@/lib/analytics";
import { pickLang } from "@/lib/siteTranslations";

export interface SoftBlurPaywallCardProps {
  source: "raw" | "vs_raw" | "univ_raw" | "match" | "multi_vs";
  lockedCount: number;
  totalCount: number;
  contextLabel?: string;
  returnPath?: string;
  compact?: boolean;
  toastMessage?: string | null;
}

export default function SoftBlurPaywallCard({
  source,
  lockedCount,
  totalCount,
  contextLabel,
  returnPath,
  compact = false,
  toastMessage = null,
}: SoftBlurPaywallCardProps) {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const { startCheckout } = usePassEntitlement();
  const [busyTier, setBusyTier] = useState<"season" | "pro" | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const viewedRef = useRef(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || viewedRef.current) return;
    if (typeof IntersectionObserver === "undefined") {
      viewedRef.current = true;
      trackGaEvent("paywall_view", { source, locked_count: lockedCount, total_count: totalCount });
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !viewedRef.current) {
          viewedRef.current = true;
          trackGaEvent("paywall_view", {
            source,
            locked_count: lockedCount,
            total_count: totalCount,
          });
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [source, lockedCount, totalCount]);

  const resolvedReturn =
    returnPath ||
    (typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : "/raw");

  const handleInstantCheckout = async (tier: "season" | "pro") => {
    if (busyTier) return;
    setErrMsg(null);
    setBusyTier(tier);
    trackGaEvent("checkout_start", {
      source,
      tier,
      price_usd: PASS_PLANS[tier].priceUsd,
      locked_count: lockedCount,
    });
    const res = await startCheckout(tier, { returnPath: resolvedReturn });
    if (!res.ok) {
      setErrMsg(res.error);
      setBusyTier(null);
    }
  };

  const lockedStr = Math.max(1, lockedCount).toLocaleString();
  const totalStr = Math.max(lockedCount, totalCount).toLocaleString();
  const priceUsd = PASS_PLANS.season.priceDisplayUsd;
  const origUsd = PASS_PLANS.season.originalPriceDisplayUsd || "$9.9";
  const priceKrw = PASS_PLANS.season.priceDisplayKrw;
  const origKrw = PASS_PLANS.season.originalPriceDisplayKrw || "9,900원";

  const titleText = contextLabel
    ? isKo
      ? `${contextLabel} 실제 스펙·후기 ${lockedStr}건이 더 있습니다`
      : `${lockedStr} more verified ${contextLabel} profiles locked`
    : pickLang(lang, {
        ko: `현재 조건에 맞는 실제 합격 스펙·후기 ${lockedStr}건이 더 있습니다`,
        en: `${lockedStr} more verified admission profiles match your filter`,
        ja: `条件に一致する合格スペック・体験談があと${lockedStr}件あります`,
        zh: `当前筛选条件下还有 ${lockedStr} 条真实录取数据`,
      });

  return (
    <div
      ref={cardRef}
      className={`mx-auto rounded-2xl border-2 border-[#18181B] bg-[#FFFBEB] shadow-[4px_4px_0_#18181B] text-left ${
        compact ? "max-w-2xl p-4 sm:p-5 space-y-3" : "max-w-3xl p-5 sm:p-6 space-y-4"
      }`}
    >
      {(toastMessage || errMsg) && (
        <div className="rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-2 text-xs font-black">
          {errMsg || toastMessage}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[11px] font-black">
          <Lock className="w-3.5 h-3.5" />
          <span>
            {isKo
              ? `얼리버드 55% OFF · 나머지 ${lockedStr}건 잠금 해제`
              : `EARLY BIRD 55% OFF · UNLOCK ${lockedStr} MORE`}
          </span>
        </span>
        <Link
          href="/premium#restore"
          className="text-[11px] font-black text-stone-600 hover:text-[#111111] underline"
        >
          {isKo ? "이미 결제하셨나요? 이메일 1초 복원 →" : "Already paid? Restore by email →"}
        </Link>
      </div>

      <div className="space-y-1">
        <h3 className="text-base sm:text-xl font-black text-[#111111] leading-snug">
          {titleText}
        </h3>
        <p className="text-xs sm:text-sm font-semibold text-stone-600 leading-relaxed">
          {isKo
            ? "단 1회 결제(구독·자동결제 없음)로 전 세계 7,054개 대학 105,700+건 합격·불합격 스펙, 유사 스펙 매칭, 3~6개 대학 다자 비교, CSV 추출까지 3년 내내 무제한 열람하세요."
            : "One-time payment (zero auto-renewal) unlocks all 105,700+ verified records across 7,054 universities, full Spec Matcher results, 3–6 school Multi-VS, and CSV/JSON exports for 3 years."}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* PRIMARY: 1-Click Direct Polar Checkout (4,500원 / $4.5) */}
        <div className="md:col-span-7 rounded-xl border-2 border-[#18181B] bg-[#18181B] text-white p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-block rounded bg-[#FDE047] px-2 py-0.5 text-[10px] font-black text-[#111111]">
                {isKo ? "가장 빠름 · 10초 즉시 열람" : "INSTANT UNLOCK · SEASON PASS"}
              </span>
              <span className="text-[11px] font-bold text-stone-400 line-through tabular">
                {isKo ? origKrw : origUsd}
              </span>
              <span className="text-sm font-black text-[#FDE047] tabular">
                {isKo ? priceKrw : priceUsd}
              </span>
            </div>
            <h4 className="text-sm sm:text-base font-black text-white">
              {isKo
                ? `데이터 입력 없이 크로스어드밋 시즌 패스 바로 열기 (월 125원 꼴)`
                : `CrossAdmit Season Pass — ${priceUsd} One-Time`}
            </h4>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-stone-300">
              <span>✓ {isKo ? "정기구독·자동결제 0원" : "No auto-renewal"}</span>
              <span>✓ {isKo ? "카드·Apple Pay·Google Pay" : "Card / Apple Pay"}</span>
              <span>✓ {isKo ? "7일 100% 환불" : "7-day refund"}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              disabled={busyTier !== null}
              onClick={() => void handleInstantCheckout("season")}
              className="nb-btn bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] w-full py-2.5 px-4 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {busyTier === "season" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Zap className="w-4 h-4" />
              )}
              <span>
                {busyTier === "season"
                  ? isKo
                    ? "안전 결제창 여는 중..."
                    : "Opening secure checkout..."
                  : isKo
                    ? `${priceKrw}으로 전체 ${totalStr}건 바로 열기 →`
                    : `Unlock All ${totalStr} Records (${priceUsd}) →`}
              </span>
            </button>

            <div className="flex items-center justify-between text-[11px] text-stone-400 px-0.5">
              <button
                type="button"
                disabled={busyTier !== null}
                onClick={() => void handleInstantCheckout("pro")}
                className="hover:text-[#A3E635] underline cursor-pointer font-bold"
              >
                {busyTier === "pro"
                  ? isKo
                    ? "이동 중..."
                    : "Opening..."
                  : isKo
                    ? `학부모·컨설턴트용 평생 Pro (${PASS_PLANS.pro.priceDisplayKrw}) →`
                    : "Lifetime Pro ($29) →"}
              </button>
              <Link href="/premium" className="hover:text-white underline font-bold">
                {isKo ? "혜택 자세히 보기" : "Compare plans"}
              </Link>
            </div>
          </div>
        </div>

        {/* SECONDARY: Give-to-Get 7-Day Free Trial (Only for users with real admission records) */}
        <div className="md:col-span-5 rounded-xl border-2 border-[#18181B] bg-white p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <span className="inline-block rounded bg-[#A3E635] border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]">
              {isKo
                ? `합격자 전용 · ${G2G_ADMISSION_DAYS}일 무료 체험`
                : `ADMITS ONLY · ${G2G_ADMISSION_DAYS}-DAY FREE TRIAL`}
            </span>
            <h4 className="text-sm font-black text-[#111111]">
              {isKo ? "내 합격 기록 1건 익명 등록하기" : "Share 1 Real Admission Record"}
            </h4>
            <p className="text-[11.5px] font-medium text-stone-600 leading-relaxed">
              {isKo
                ? `대학 합격·불합격 기록이 있으시다면 로그인 없이 10초 등록 후 ${G2G_ADMISSION_DAYS}일간 전체 DB를 무료로 체험할 수 있습니다.`
                : `Have your own admit/reject decision? Share 1 anonymous result in 10s to unlock a ${G2G_ADMISSION_DAYS}-day trial.`}
            </p>
          </div>
          <Link
            href={`/crossadmit/register?unlock=1&returnTo=${encodeURIComponent(resolvedReturn)}`}
            className="nb-btn bg-[#A3E635] hover:bg-[#bef264] text-[#111111] w-full py-2 px-3 text-xs font-black inline-flex items-center justify-center gap-1"
          >
            <span>
              {isKo ? `1건 등록 · ${G2G_ADMISSION_DAYS}일 무료` : `Submit 1 · ${G2G_ADMISSION_DAYS}d Free`}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-stone-500 pt-0.5">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
          <span>
            {isKo
              ? "Polar.sh 글로벌 보안 결제 · 결제 이메일 1개로 PC/모바일 무제한 복원"
              : "Secured by Polar.sh · Restore anytime across devices with your email"}
          </span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Crown className="w-3 h-3 text-amber-600" />
          <span>{isKo ? "커넥팅 1:1 질문 우선 배지 포함" : "Includes Connect Priority Badge"}</span>
        </span>
      </div>
    </div>
  );
}
