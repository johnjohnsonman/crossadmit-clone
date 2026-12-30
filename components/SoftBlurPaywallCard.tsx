"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap, Loader2, Lock, Zap } from "lucide-react";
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
  const priceUsd = PASS_PLANS.season.priceDisplayUsd;
  const priceKrw = PASS_PLANS.season.priceDisplayKrw;

  const titleText = contextLabel
    ? isKo
      ? `${contextLabel} 실측 스펙·후기 ${lockedStr}건 더 보기`
      : `Unlock ${lockedStr} more ${contextLabel} profiles`
    : pickLang(lang, {
        ko: `실측 합격 스펙·후기 ${lockedStr}건 더 보기`,
        en: `Unlock ${lockedStr} more verified admission profiles`,
        ja: `合格スペック・体験談をあともう${lockedStr}件見る`,
        zh: `解锁其余 ${lockedStr} 条真实录取数据`,
      });

  return (
    <div
      ref={cardRef}
      className={`mx-auto rounded-2xl border-[2.5px] border-[#18181B] bg-[#FFFBEB] shadow-[5px_5px_0_#18181B] text-left ${
        compact ? "max-w-2xl p-4 sm:p-5 space-y-3" : "max-w-3xl p-5 sm:p-6 space-y-4"
      }`}
    >
      {(toastMessage || errMsg) && (
        <div className="rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-2 text-xs font-black">
          {errMsg || toastMessage}
        </div>
      )}

      {/* Minimal 1-line headline */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base sm:text-xl font-black text-[#111111] inline-flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>{titleText}</span>
        </h3>
        <Link
          href="/premium#restore"
          className="text-[11px] font-bold text-stone-500 hover:text-[#111111] underline"
        >
          {isKo ? "이미 결제했다면 이메일 복원" : "Restore by email"}
        </Link>
      </div>

      {/* Giant 2-Choice CTA Buttons: Free Data Submit vs 3-Year Unlimited Pass */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Choice 1: Data Collection Primary CTA */}
        <Link
          href={`/go?unlock=1&returnTo=${encodeURIComponent(resolvedReturn)}&ref=paywall_${source}`}
          onClick={() =>
            trackGaEvent("vs_submit_cta_click", {
              source_path: resolvedReturn,
              placement: `paywall_${source}`,
            })
          }
          className="flex flex-col justify-between rounded-xl border-[2.5px] border-[#18181B] bg-[#A3E635] hover:bg-[#BEF264] text-[#111111] shadow-[3px_3px_0_#18181B] px-4 py-4 transition"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm sm:text-base font-black leading-snug">
              <GraduationCap className="w-5 h-5 shrink-0" />
              <span>
                {isKo
                  ? "내 등록 대학 입력하고 무료로 보기"
                  : "Enter Enrolled College & View Free"}
              </span>
            </span>
            <ArrowRight className="w-5 h-5 shrink-0" />
          </div>
          <p className="mt-1.5 pl-7 text-xs font-bold text-[#18181B]/80">
            {isKo
              ? `로그인 없음 · 10초 완료 → ${G2G_ADMISSION_DAYS}일 무료`
              : `No login · 10s anonymous → ${G2G_ADMISSION_DAYS}-day free`}
          </p>
        </Link>

        {/* Choice 2: Instant 3-Year Pass CTA */}
        <button
          type="button"
          disabled={busyTier !== null}
          onClick={() => void handleInstantCheckout("season")}
          className="flex flex-col justify-between text-left rounded-xl border-[2.5px] border-[#18181B] bg-[#18181B] hover:bg-stone-800 text-white shadow-[3px_3px_0_#FDE047] px-4 py-4 transition cursor-pointer disabled:opacity-60"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm sm:text-base font-black text-[#FDE047] leading-snug">
              {busyTier === "season" ? (
                <Loader2 className="w-5 h-5 shrink-0 animate-spin" />
              ) : (
                <Zap className="w-5 h-5 shrink-0" />
              )}
              <span>
                {busyTier === "season"
                  ? isKo
                    ? "결제창 여는 중..."
                    : "Opening checkout..."
                  : isKo
                    ? `${priceKrw}으로 3년 무제한 이용하기`
                    : `3-Year Unlimited Data (${priceUsd})`}
              </span>
            </span>
            <ArrowRight className="w-5 h-5 shrink-0 text-[#FDE047]" />
          </div>
          <p className="mt-1.5 pl-7 text-xs font-bold text-stone-300">
            {isKo
              ? "1회 결제($4.5) · 자동결제 없음 · 바로 열림"
              : "One-time · No auto-renewal · Instant unlock"}
          </p>
        </button>
      </div>

      {/* Slim 1-line secondary links */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-stone-500">
        <span>
          {isKo
            ? "Polar.sh 안전 결제 (해외카드 · Apple Pay · 7일 환불)"
            : "Polar.sh secure checkout (Card · Apple Pay · 7-day refund)"}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={busyTier !== null}
            onClick={() => void handleInstantCheckout("pro")}
            className="hover:text-[#111111] underline cursor-pointer"
          >
            {isKo
              ? `평생 Pro (${PASS_PLANS.pro.priceDisplayKrw}) →`
              : `Lifetime Pro (${PASS_PLANS.pro.priceDisplayUsd}) →`}
          </button>
          <Link href="/premium" className="hover:text-[#111111] underline">
            {isKo ? "전체 안내" : "Details"}
          </Link>
        </div>
      </div>
    </div>
  );
}
