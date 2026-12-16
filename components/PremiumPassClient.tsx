"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Crown,
  Database,
  Download,
  Lock,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Mail,
  Zap,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { PASS_PLANS, type PassTier } from "@/lib/premium";

export default function PremiumPassClient() {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const { unlocked, tier: activeTier, email: activeEmail, startCheckout, restoreByEmail } =
    usePassEntitlement();

  const [busyTier, setBusyTier] = useState<PassTier | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreEmail, setRestoreEmail] = useState("");
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleCheckout = async (tier: PassTier) => {
    setErrorMsg(null);
    setBusyTier(tier);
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
        isKo
          ? "패스 복원이 완료되었습니다! 이제 전체 83,577+건 로우 데이터와 CSV 내보내기를 자유롭게 이용할 수 있습니다."
          : "Pass restored! You now have full access to all 83,577+ records and exports."
      );
    } else {
      setRestoreStatus(res.error);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 sm:py-12 space-y-10">
      {/* Hero Header */}
      <section className="nb-box bg-[#18181B] text-white p-6 sm:p-10 space-y-5 relative overflow-hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-1 text-xs font-black">
            <Crown className="w-3.5 h-3.5" />
            <span>{isKo ? "CROSSADMIT PASS · 1회 결제 (구독 없음)" : "CROSSADMIT PASS · ONE-TIME PAYMENT"}</span>
          </span>
          <span className="rounded-md bg-white/10 border border-white/15 px-2.5 py-1 text-xs font-bold text-stone-200">
            {isKo ? "실측 합격 DB 83,577+건 · 120개국 1,142개 대학" : "83,577+ Real Decisions · 1,142 Universities"}
          </span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight max-w-3xl">
          {isKo
            ? "추측이 아닌 83,577건 실측 합격 스펙으로\n가장 확실한 대학 선택을 하세요."
            : "Make the highest-stakes decision of your life with 83,577+ real cross-admit records."}
        </h1>
        <p className="text-sm sm:text-base text-stone-300 font-medium max-w-2xl leading-relaxed">
          {isKo
            ? "자동갱신 월 구독이 아닙니다. 단 한 번의 결제($9.90)로 3년 내내(수시·정시·편입·대학원·유학까지) 의대·SKY·아이비리그·도쿄대·MBA·로스쿨 전 세계 동시합격 스펙·후기 원본과 CSV/JSON 데이터 추출을 무제한 이용하세요."
            : "No recurring subscription traps. One simple $9.90 payment unlocks 3 full years of all 83,577+ raw admissions profiles, full CSV/JSON exports, and deep Medical/Law/MBA/Ivy cross-admit filters."}
        </p>

        {unlocked && (
          <div className="rounded-xl bg-[#A3E635] text-[#111111] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-black">
              <ShieldCheck className="w-5 h-5" />
              <span>
                {isKo
                  ? `현재 ${activeTier === "pro" ? "Pro 평생 패스" : "3년 무제한 패스"} 활성화됨${activeEmail ? ` (${activeEmail})` : ""}`
                  : `${activeTier === "pro" ? "Lifetime Pro Pass" : "3-Year All-Access Pass"} Active${activeEmail ? ` (${activeEmail})` : ""}`}
              </span>
            </div>
            <Link
              href="/raw"
              className="rounded-lg bg-[#18181B] text-[#FDE047] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1"
            >
              <span>{isKo ? "전체 로우 DB 바로가기" : "Open Full Raw DB"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </section>

      {errorMsg && (
        <div className="rounded-xl border-2 border-red-600 bg-red-50 px-4 py-3 text-xs sm:text-sm font-bold text-red-800">
          {errorMsg}
        </div>
      )}

      {/* 4-Tier Pricing Cards (with High-Ticket Enterprise Anchor) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
        {/* Tier 1: Free */}
        <div className="nb-box bg-white p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="text-xs font-black text-stone-500 uppercase">FREE</div>
            <div>
              <h2 className="text-xl font-black text-[#111111]">
                {isKo ? "무료 기본 탐색" : "Free Explorer"}
              </h2>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-3xl font-black tabular">$0</span>
                <span className="text-xs font-bold text-stone-500">
                  {isKo ? "영구 무료" : "Forever free"}
                </span>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-sm font-semibold text-stone-700 pt-2 border-t border-stone-200">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{isKo ? "전 세계 1,142개 대학 VS 선호도 비교 무제한" : "Unlimited 1,142-university VS scoreboards"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{isKo ? "로우 데이터셋 필터당 상위 30건 무료 열람" : "First 30 raw dataset records per query"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{isKo ? "대학별 라운지·게시판·유학 가이드 전체 무료" : "All university lounges, boards & guides"}</span>
              </li>
              <li className="flex items-start gap-2 text-stone-400">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{isKo ? "31건 이후 전체 DB·CSV/JSON 추출 제한" : "Full 83,577+ records & CSV/JSON locked"}</span>
              </li>
            </ul>
          </div>

          <Link
            href="/raw"
            className="w-full text-center rounded-xl border-2 border-stone-300 hover:border-[#18181B] bg-stone-50 hover:bg-stone-100 py-2.5 text-xs sm:text-sm font-black text-stone-800 transition"
          >
            {isKo ? "무료로 계속 둘러보기" : "Continue Free"}
          </Link>
        </div>

        {/* Tier 2: Season Pass (Recommended Anchor) */}
        <div className="nb-box bg-[#FFFBEB] border-[3px] border-[#18181B] p-6 flex flex-col justify-between space-y-6 relative shadow-[6px_6px_0_#18181B]">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[11px] font-black">
              <Sparkles className="w-3 h-3" />
              <span>{isKo ? PASS_PLANS.season.badgeKo : PASS_PLANS.season.badgeEn}</span>
            </span>
            <div>
              <h2 className="text-xl font-black text-[#111111]">
                {isKo ? PASS_PLANS.season.nameKo : PASS_PLANS.season.nameEn}
              </h2>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-black tabular text-[#111111]">
                  {PASS_PLANS.season.priceDisplayUsd}
                </span>
                <span className="text-xs font-black text-amber-800 bg-[#FDE047] px-2 py-0.5 rounded">
                  {PASS_PLANS.season.priceDisplayKrw}
                </span>
              </div>
              <p className="text-xs font-bold text-stone-600 mt-1">
                {isKo ? PASS_PLANS.season.periodKo : PASS_PLANS.season.periodEn}
              </p>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-sm font-bold text-stone-800 pt-2 border-t border-stone-300">
              <li className="flex items-start gap-2">
                <Database className="w-4 h-4 text-[#18181B] shrink-0 mt-0.5" />
                <span>{isKo ? "전체 83,577+건 합격·복수합격·불합격 로우 DB 무제한 열람" : "Unlimited access to all 83,577+ raw admissions records"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Download className="w-4 h-4 text-[#18181B] shrink-0 mt-0.5" />
                <span>{isKo ? "필터링 결과 CSV · JSON 파일 즉시 다운로드 (회당 1,000건)" : "Instant CSV & JSON exports (up to 1,000 rows/export)"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{isKo ? "의대·치대·약대·로스쿨·MBA·석박사 특별 트랙 전체 스펙·후기" : "All Med, Law (JD), MBA, PhD & global tracks unlocked"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{isKo ? "3년 내내 추가되는 2027·2028 신규 합격 DB 자동 무료 포함" : "3 full years including all 2027–2029 dataset updates free"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{isKo ? "카드·애플페이·구글페이 글로벌 즉시 결제 (Polar.sh 보안)" : "Instant Apple Pay, Google Pay & Card via Polar.sh"}</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={busyTier !== null}
            onClick={() => void handleCheckout("season")}
            className="w-full nb-btn bg-[#18181B] hover:bg-stone-800 text-[#FDE047] py-3 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Zap className="w-4 h-4" />
            <span>
              {busyTier === "season"
                ? isKo
                  ? "안전 결제창으로 이동 중..."
                  : "Opening secure checkout..."
                : isKo
                ? "3년 패스 $9.90 바로 열기 →"
                : "Unlock 3-Year Pass ($9.90) →"}
            </span>
          </button>
        </div>

        {/* Tier 3: Lifetime Pro / Counselor */}
        <div className="nb-box bg-white p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-1 text-[11px] font-black">
              <Crown className="w-3 h-3" />
              <span>{isKo ? PASS_PLANS.pro.badgeKo : PASS_PLANS.pro.badgeEn}</span>
            </span>
            <div>
              <h2 className="text-xl font-black text-[#111111]">
                {isKo ? PASS_PLANS.pro.nameKo : PASS_PLANS.pro.nameEn}
              </h2>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-black tabular text-[#111111]">
                  {PASS_PLANS.pro.priceDisplayUsd}
                </span>
                <span className="text-xs font-bold text-stone-600 bg-stone-100 px-2 py-0.5 rounded">
                  {PASS_PLANS.pro.priceDisplayKrw}
                </span>
              </div>
              <p className="text-xs font-bold text-stone-500 mt-1">
                {isKo ? PASS_PLANS.pro.periodKo : PASS_PLANS.pro.periodEn}
              </p>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-sm font-semibold text-stone-700 pt-2 border-t border-stone-200">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{isKo ? "3년 패스의 모든 혜택 평생 무제한 이용" : "Everything in 3-Year Pass — Lifetime access"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{isKo ? "대용량 CSV · JSON 일괄 추출 (회당 최대 5,000건)" : "Bulk CSV & JSON exports (up to 5,000 rows/export)"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{isKo ? "향후 추가되는 2027·2028 합격 DB 무료 자동 포함" : "All future 2027/2028 datasets included free"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{isKo ? "입시 컨설턴트·학원·학부모 심층 리서치 최적화" : "Built for counselors, academies & families"}</span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={busyTier !== null}
            onClick={() => void handleCheckout("pro")}
            className="w-full nb-btn bg-[#A3E635] hover:bg-[#bef264] text-[#111111] py-3 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Crown className="w-4 h-4" />
            <span>
              {busyTier === "pro"
                ? isKo
                  ? "안전 결제창으로 이동 중..."
                  : "Opening secure checkout..."
                : isKo
                ? "Pro 평생 패스 $29 시작하기 →"
                : "Get Lifetime Pro ($29) →"}
            </span>
          </button>
        </div>

        {/* Tier 4: Academy / Agency / Institution Enterprise Anchor ($199/mo) */}
        <div className="nb-box bg-[#18181B] text-white p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1 rounded-md bg-white/10 border border-white/20 text-[#FDE047] px-2.5 py-1 text-[11px] font-black">
              <Sparkles className="w-3 h-3" />
              <span>{isKo ? "B2B 기관 · 입시학원 · 유학원" : "B2B ENTERPRISE · ACADEMIES"}</span>
            </span>
            <div>
              <h2 className="text-xl font-black text-white">
                {isKo ? "학원 · 기관 Enterprise" : "Academy & Institution"}
              </h2>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-black tabular text-[#FDE047]">$199</span>
                <span className="text-xs font-bold text-stone-300">
                  {isKo ? "/ 월 (약 ₩269,000)" : "/ month"}
                </span>
              </div>
              <p className="text-xs font-bold text-stone-400 mt-1">
                {isKo
                  ? "입시컨설팅·유학원·대학 입학처 팀 전용"
                  : "For admissions consultancies, agencies & universities"}
              </p>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-sm font-semibold text-stone-200 pt-2 border-t border-white/15">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>{isKo ? "최대 10명 팀원 동시 이용 + 무제한 Excel/CSV 일괄 추출" : "Up to 10 team seats + unlimited bulk CSV/Excel exports"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>{isKo ? "지정 대학 VS 비교 페이지 · 라운지 공식 파트너 배지" : "Official partner spotlight on target VS & university pages"}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
                <span>{isKo ? "분기별 학과·의치한·유학 입시 리포트 & 세금계산서 발행" : "Quarterly custom admissions reports & corporate invoicing"}</span>
              </li>
            </ul>
          </div>

          <Link
            href="/partners#partner-inquiry-form"
            className="w-full text-center rounded-xl border-2 border-[#FDE047] bg-[#FDE047] hover:bg-[#FEF08A] py-3 text-sm font-black text-[#111111] transition"
          >
            {isKo ? "기관 · 학원 도입 문의 →" : "Contact Enterprise Sales →"}
          </Link>
        </div>
      </section>

      {/* Restore Pass + Trust Bar */}
      <section className="nb-box bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-black text-[#111111] flex items-center gap-1.5">
            <Mail className="w-4 h-4 text-stone-600" />
            <span>{isKo ? "이미 패스를 결제하셨나요?" : "Already purchased a CrossAdmit Pass?"}</span>
          </div>
          <p className="text-xs font-medium text-stone-500">
            {isKo
              ? "결제 시 입력한 이메일을 넣으면 다른 기기·브라우저에서도 1초 만에 권한이 복원됩니다."
              : "Enter your purchase email to instantly restore access on any device or browser."}
          </p>
        </div>

        {!restoreOpen ? (
          <button
            type="button"
            onClick={() => setRestoreOpen(true)}
            className="rounded-lg border-2 border-[#18181B] bg-stone-50 hover:bg-[#FEF9C3] px-4 py-2 text-xs font-black text-[#111111] cursor-pointer shrink-0"
          >
            {isKo ? "결제 이메일로 패스 복원" : "Restore Pass by Email"}
          </button>
        ) : (
          <form onSubmit={handleRestore} className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              required
              value={restoreEmail}
              onChange={(e) => setRestoreEmail(e.target.value)}
              placeholder="name@example.com"
              className="rounded-lg border-2 border-[#18181B] px-3 py-1.5 text-xs font-bold w-56 focus:outline-none"
            />
            <button
              type="submit"
              disabled={restoring}
              className="rounded-lg bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer disabled:opacity-50"
            >
              {restoring ? "..." : isKo ? "권한 복원" : "Restore"}
            </button>
          </form>
        )}
      </section>

      {restoreStatus && (
        <div className="rounded-xl border border-stone-300 bg-[#FEF9C3] px-4 py-3 text-xs font-black text-[#111111]">
          {restoreStatus}
        </div>
      )}

      {/* B2B Partner Cross-Link */}
      <section className="rounded-2xl border-2 border-dashed border-stone-300 bg-[#FAFAF9] p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-black text-stone-500 uppercase">FOR ACADEMIES &amp; AGENCIES</div>
          <div className="text-sm sm:text-base font-black text-[#111111]">
            {isKo
              ? "입시학원 · 유학원 · 어학당이신가요? 월 337만+ 누적 수험생에게 브랜드를 노출하세요."
              : "Running an admissions consultancy or study-abroad agency? Sponsor high-intent VS pages."}
          </div>
        </div>
        <Link
          href="/partners"
          className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2 text-xs font-black inline-flex items-center gap-1"
        >
          <span>{isKo ? "광고·파트너 입점 안내 →" : "Explore Sponsorships →"}</span>
        </Link>
      </section>
    </main>
  );
}
