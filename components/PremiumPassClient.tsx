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
  X,
  CreditCard,
  RefreshCw,
} from "lucide-react";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { PASS_PLANS, type PassTier } from "@/lib/premium";

export default function PremiumPassClient() {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const { unlocked, tier: activeTier, email: activeEmail, startCheckout, restoreByEmail } =
    usePassEntitlement();

  const [confirmTier, setConfirmTier] = useState<PassTier | null>(null);
  const [busyTier, setBusyTier] = useState<PassTier | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreEmail, setRestoreEmail] = useState("");
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleConfirmAndPay = async (tier: PassTier) => {
    setErrorMsg(null);
    setBusyTier(tier);
    const result = await startCheckout(tier, { returnPath: "/raw" });
    if (!result.ok) {
      setErrorMsg(result.error);
      setBusyTier(null);
      setConfirmTier(null);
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
            ? "추측이 아닌 101,501건 실측 합격 스펙으로\n가장 확실한 대학 선택을 하세요."
            : "Make the highest-stakes decision of your life with 101,501+ real cross-admit records."}
        </h1>
        <p className="text-sm sm:text-base text-stone-300 font-medium max-w-2xl leading-relaxed">
          {isKo
            ? "내 합격 기록 1건만 익명으로 남기면 30일간 무료로 바로 열리고, 입력 없이 바로 보고 싶다면 자동갱신 없는 1회 결제($9.90)로 3년 내내 의대·SKY·아이비리그·도쿄대·MBA·로스쿨 전체 로우 DB와 CSV/JSON을 무제한 이용하세요."
            : "Share 1 anonymous admission result to unlock everything free for 30 days — or skip input with one simple $9.90 payment (no subscription) for 3 full years of all 101,501+ records & CSV/JSON exports."}
        </p>

        {unlocked ? (
          <div className="rounded-xl bg-[#A3E635] text-[#111111] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-black">
              <ShieldCheck className="w-5 h-5" />
              <span>
                {isKo
                  ? `현재 ${
                      activeTier === "pro"
                        ? "Pro 평생 패스"
                        : activeTier === "g2g"
                        ? "데이터 기여 30일 무료 패스"
                        : "3년 무제한 패스"
                    } 활성화됨${activeEmail ? ` (${activeEmail})` : ""}`
                  : `${
                      activeTier === "pro"
                        ? "Lifetime Pro Pass"
                        : activeTier === "g2g"
                        ? "30-Day Contributor Free Pass"
                        : "3-Year All-Access Pass"
                    } Active${activeEmail ? ` (${activeEmail})` : ""}`}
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
        ) : (
          <div className="rounded-xl border-2 border-[#A3E635] bg-[#A3E635]/15 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs sm:text-sm font-black text-[#A3E635]">
                {isKo
                  ? "🎁 결제 없이 0원으로 바로 여는 방법 (Give-to-Get)"
                  : "🎁 Unlock Everything Free — Share 1 Admission Result"}
              </div>
              <p className="text-xs font-medium text-stone-200">
                {isKo
                  ? "로그인 없이 내 합격 기록 1건만 30초 익명 입력하면 전체 101,501건 로우 DB + 3~6개 대학 동시 비교가 30일간 즉시 열립니다."
                  : "No login needed. Log 1 anonymous admission result in 30s to unlock all 101,501+ records & Multi-VS free for 30 days."}
              </p>
            </div>
            <Link
              href="/crossadmit/register?unlock=1&returnTo=/raw"
              className="rounded-lg bg-[#A3E635] hover:bg-[#bef264] text-[#111111] px-4 py-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 shrink-0"
            >
              <span>{isKo ? "내 데이터 입력하고 무료로 열기" : "Share 1 Result & Unlock Free"}</span>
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

      {/* Concrete Data Volume + Zero Auto-Renewal Proof Section */}
      <section className="nb-box bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-block rounded-md bg-[#A3E635] border border-[#18181B] px-2.5 py-0.5 text-[11px] font-black text-[#111111]">
              {isKo ? "단 1회 결제 · 자동결제 절대 없음" : "ONE-TIME PAYMENT · ZERO AUTO-RENEWAL"}
            </span>
            <h2 className="mt-2 text-xl sm:text-2xl font-black text-[#111111]">
              {isKo
                ? "결제하면 정확히 이만큼의 실측 자료가 바로 열립니다"
                : "Exactly what unlocks the second you activate your Pass"}
            </h2>
          </div>
          <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
            {isKo ? "✓ 7일 이내 100% 환불 보장" : "✓ 7-Day Full Refund Guarantee"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              num: "83,577+",
              title: isKo ? "실측 합격·복수합격 원본 DB" : "Real Admissions & Cross-Admit Records",
              desc: isKo
                ? "의대·치대·약대·SKY·KAIST·아이비리그·도쿄대·MBA·로스쿨 합격자 스펙·장학금·선택 이유 원문 전체"
                : "Full verified specs, GPA, SAT/ACT, scholarships & real decision rationales across 83,577+ records.",
            },
            {
              num: "1,142",
              title: isKo ? "전 세계 120개국 대학 커버" : "Universities Across 120 Countries",
              desc: isKo
                ? "국내 수시·정시·편입·대학원부터 미국·영국·일본·중국·유럽 유학까지 3년간 무제한 비교"
                : "From Korea SKY/Med & US Ivy League to UK, Japan, China, Europe & grad schools.",
            },
            {
              num: "CSV·JSON",
              title: isKo ? "원클릭 엑셀 데이터 추출" : "Instant CSV & JSON Exports",
              desc: isKo
                ? "원하는 대학·학과·전형으로 필터링한 합격 스펙을 엑셀(CSV)로 바로 내려받아 보관"
                : "Filter by school, major, GPA, or year and download clean spreadsheets anytime.",
            },
            {
              num: "0원",
              title: isKo ? "자동결제 · 추가 청구 없음" : "Zero Recurring Billing Forever",
              desc: isKo
                ? "정기 구독이 아닙니다. 3년 뒤에도 카드에서 1원도 자동 결제되지 않으며 2027·2028 DB 무료 포함"
                : "Never a subscription. Pay once ($9.90 for 3 years) — zero surprise renewals ever.",
            },
          ].map((item) => (
            <div key={item.num} className="rounded-xl border-2 border-[#18181B] bg-[#FAFAF9] p-4 space-y-1.5">
              <div className="text-2xl font-black text-[#111111] tabular">{item.num}</div>
              <div className="text-sm font-black text-[#111111]">{item.title}</div>
              <p className="text-xs font-medium text-stone-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Real Sample Preview of What Unlocks */}
        <div className="rounded-xl border-2 border-dashed border-stone-300 bg-[#FFFBEB] p-4 space-y-2.5">
          <div className="text-xs font-black text-[#111111]">
            {isKo
              ? "🔓 패스 활성화 시 열람 가능한 실제 데이터 항목 예시 (31번째 ~ 83,577번째 전체)"
              : "🔓 Real fields unlocked across all 83,577+ records (beyond the free 30-row preview)"}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            {[
              {
                pair: isKo ? "연세대 vs 고려대 · 경제학부" : "Stanford vs MIT · Computer Science",
                spec: isKo ? "복수합격 5곳 · 최종등록 + 실제 선택 사유 원문" : "Admitted to 4+ schools · GPA/SAT + Scholarship + Decision note",
              },
              {
                pair: isKo ? "의대 vs 서울대 · 의예/공대" : "Harvard vs Yale vs Princeton",
                spec: isKo ? "전형(수시/정시) · 내신/수능 스펙 · 장학금 · 진로 코멘트" : "Early/Regular · Financial aid package · Enrolled choice",
              },
              {
                pair: isKo ? "KAIST vs 포스텍 · 컴퓨터공학" : "SNU vs UTokyo vs NUS (Global)",
                spec: isKo ? "전공별 선택 비율 · 연도별 추이 · 엑셀(CSV) 즉시 저장" : "Major-level split · Year filter · 1-click CSV download",
              },
            ].map((ex) => (
              <div key={ex.pair} className="rounded-lg border border-stone-300 bg-white px-3 py-2.5">
                <div className="font-black text-[#111111]">{ex.pair}</div>
                <div className="text-[11px] font-semibold text-stone-600 mt-0.5">{ex.spec}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Tier Pricing Cards (Mobile: 3-Year Pass FIRST, Free LAST) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
        {/* Tier 1: Free */}
        <div className="order-4 md:order-1 nb-box bg-white p-6 flex flex-col justify-between space-y-6">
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

        {/* Tier 2: Season Pass (Recommended Anchor — FIRST on mobile!) */}
        <div className="order-1 md:order-2 nb-box bg-[#FFFBEB] border-[3px] border-[#18181B] p-6 flex flex-col justify-between space-y-6 relative shadow-[6px_6px_0_#18181B]">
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
                <Crown className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{isKo ? "3~6개 대학 동시 다자 VS 비교 & N×N 승률 매트릭스 무제한 (2개 비교 무료)" : "3–6 University Multi-VS All-vs-All Matrix (2-school VS stays free)"}</span>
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

          <div className="space-y-2">
            <button
              type="button"
              disabled={busyTier !== null}
              onClick={() => setConfirmTier("season")}
              className="w-full nb-btn bg-[#18181B] hover:bg-stone-800 text-[#FDE047] py-3 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Zap className="w-4 h-4" />
              <span>
                {isKo ? "3년 패스 $9.90 결제 안내 보기 →" : "Review & Unlock 3-Year Pass ($9.90) →"}
              </span>
            </button>
            <p className="text-[11px] font-bold text-stone-600 text-center">
              {isKo ? "자동결제 없음 · 1회 결제 · 7일 100% 환불" : "One-time · No auto-renewal · 7-day refund"}
            </p>
          </div>
        </div>

        {/* Tier 3: Lifetime Pro / Counselor */}
        <div className="order-2 md:order-3 nb-box bg-white p-6 flex flex-col justify-between space-y-6">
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

          <div className="space-y-2">
            <button
              type="button"
              disabled={busyTier !== null}
              onClick={() => setConfirmTier("pro")}
              className="w-full nb-btn bg-[#A3E635] hover:bg-[#bef264] text-[#111111] py-3 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Crown className="w-4 h-4" />
              <span>
                {isKo ? "Pro 평생 패스 $29 결제 안내 보기 →" : "Review & Get Lifetime Pro ($29) →"}
              </span>
            </button>
            <p className="text-[11px] font-bold text-stone-500 text-center">
              {isKo ? "자동결제 없음 · 평생 1회 결제 · 7일 환불" : "One-time lifetime · No auto-renewal"}
            </p>
          </div>
        </div>

        {/* Tier 4: Academy / Agency / Institution Enterprise Anchor ($199/mo) */}
        <div className="order-3 md:order-4 nb-box bg-[#18181B] text-white p-6 flex flex-col justify-between space-y-6">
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

      {/* Pre-Checkout Serious Reassurance Modal (NEVER jump blindly into Polar!) */}
      {confirmTier && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!busyTier) setConfirmTier(null);
          }}
        >
          <div
            className="nb-box bg-white w-full max-w-lg p-6 sm:p-7 space-y-5 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={busyTier !== null}
              onClick={() => setConfirmTier(null)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg border border-stone-300 p-1.5 text-stone-500 hover:text-[#111111] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1.5 pr-8">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#A3E635] border border-[#18181B] px-2.5 py-0.5 text-[11px] font-black text-[#111111]">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isKo ? "결제 전 최종 안내 · 1회 결제 (자동결제 없음)" : "BEFORE YOU PAY · ONE-TIME PAYMENT ONLY"}
              </span>
              <h3 className="text-xl font-black text-[#111111]">
                {confirmTier === "pro"
                  ? isKo
                    ? "Pro 평생 패스 ($29 · 약 ₩39,900)"
                    : "Lifetime Pro Pass ($29 One-Time)"
                  : isKo
                    ? "3년 무제한 패스 ($9.90 · 약 ₩13,900)"
                    : "3-Year All-Access Pass ($9.90 One-Time)"}
              </h3>
            </div>

            <div className="rounded-xl border-2 border-[#18181B] bg-[#FFFBEB] p-4 space-y-2.5 text-xs sm:text-sm font-bold text-[#111111]">
              <div className="flex items-start gap-2">
                <RefreshCw className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  {isKo
                    ? "자동결제(정기구독) 절대 없음 — 단 1번 결제 후 추가 청구가 0원입니다."
                    : "Zero auto-renewal — this is a single one-time payment with no recurring charges."}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Database className="w-4 h-4 text-[#18181B] shrink-0 mt-0.5" />
                <span>
                  {isKo
                    ? "결제 즉시 전 세계 1,142개 대학 83,577+건 실측 DB 전체 & CSV/JSON 추출이 열립니다."
                    : "Instant access to all 83,577+ verified admissions records across 1,142 universities + CSV/JSON exports."}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  {isKo
                    ? "7일 이내 불만족 시 100% 환불 보장 · 결제 이메일 1개로 PC/모바일 평생 복원"
                    : "7-day 100% refund guarantee · Instant restore on any device with your receipt email."}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs font-semibold text-stone-600 leading-relaxed flex items-start gap-2.5">
              <CreditCard className="w-4 h-4 text-stone-700 shrink-0 mt-0.5" />
              <span>
                {isKo
                  ? "아래 버튼을 누르면 글로벌 안전 결제사 Polar.sh(영문 결제창)로 이동합니다. 해외결제 가능 VISA·Mastercard 신용/체크카드, Apple Pay, Google Pay로 10초 만에 결제됩니다."
                  : "Clicking below opens our secure merchant-of-record checkout on Polar.sh (Card, Apple Pay, Google Pay). Your pass activates immediately upon return."}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={busyTier !== null}
                onClick={() => void handleConfirmAndPay(confirmTier)}
                className="flex-1 nb-btn bg-[#18181B] hover:bg-stone-800 text-[#FDE047] py-3.5 px-4 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Zap className="w-4 h-4" />
                <span>
                  {busyTier === confirmTier
                    ? isKo
                      ? "안전 결제창으로 이동 중..."
                      : "Opening Polar checkout..."
                    : isKo
                      ? "확인했습니다 · Polar 안전 결제창 열기 →"
                      : "Continue to Secure Checkout (Polar.sh) →"}
                </span>
              </button>
              <button
                type="button"
                disabled={busyTier !== null}
                onClick={() => setConfirmTier(null)}
                className="rounded-xl border-2 border-stone-300 px-4 py-3 text-xs font-black text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                {isKo ? "닫기" : "Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
