"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Calculator,
  CheckSquare,
  FileDown,
  Clock,
  ArrowRight,
  Sparkles,
  Check,
  Square,
  Building2,
  Globe2,
} from "lucide-react";
import { useApp } from "./AppContext";
import {
  GUIDE_ARTICLES,
  DOWNLOADABLE_RESOURCES,
  type GuideCategory,
  type GuideArticle,
} from "@/lib/guidesData";

type HubSection = "blog" | "calculator" | "checklist" | "resources";
type CurrencyCode = "KRW" | "USD" | "CNY" | "VND" | "JPY";

const FX_RATES: Record<CurrencyCode, { symbol: string; perKrw: number; label: string }> = {
  KRW: { symbol: "₩", perKrw: 1, label: "🇰🇷 KRW (원)" },
  USD: { symbol: "$", perKrw: 1 / 1380, label: "🇺🇸 USD ($)" },
  CNY: { symbol: "¥", perKrw: 1 / 192, label: "🇨🇳 CNY (人民币)" },
  VND: { symbol: "₫", perKrw: 18.4, label: "🇻🇳 VND (Đồng)" },
  JPY: { symbol: "¥", perKrw: 1 / 9.2, label: "🇯🇵 JPY (円)" },
};

const TUITION_OPTIONS = [
  { id: "national", labelKo: "국립대 (서울대·부산대·경북대)", labelEn: "National Univ (SNU · PNU · KNU)", annualKrw: 4_800_000 },
  { id: "stem", labelKo: "이공계 과기원 (KAIST·UNIST·GIST)", labelEn: "STEM Institute (KAIST · UNIST)", annualKrw: 6_800_000 },
  { id: "private_seoul", labelKo: "서울 사립 명문 (연세·고려·성균관·한양)", labelEn: "Top Seoul Private (Yonsei · KU · SKKU)", annualKrw: 9_200_000 },
  { id: "private_general", labelKo: "수도권·지방 사립대 일반", labelEn: "General Private University", annualKrw: 7_400_000 },
];

const SCHOLARSHIP_OPTIONS = [
  { id: "none", labelKo: "장학금 없음 (자비)", labelEn: "No Scholarship (Self-Funded)", tuitionPct: 0, stipendAnnualKrw: 0 },
  { id: "topik4", labelKo: "TOPIK 4급 (등록금 30% 감면)", labelEn: "TOPIK Level 4 (30% Tuition Off)", tuitionPct: 30, stipendAnnualKrw: 0 },
  { id: "topik5", labelKo: "TOPIK 5급 (등록금 50% 감면)", labelEn: "TOPIK Level 5 (50% Tuition Off)", tuitionPct: 50, stipendAnnualKrw: 0 },
  { id: "topik6", labelKo: "TOPIK 6급 / 성적우수 (등록금 100% 면제)", labelEn: "TOPIK Level 6 / Merit (100% Tuition Waiver)", tuitionPct: 100, stipendAnnualKrw: 0 },
  { id: "gks", labelKo: "🏆 GKS 정부초청장학금 (전액 + 월 ₩100만 생활비)", labelEn: "🏆 GKS Full Scholarship (100% + ₩1M/mo)", tuitionPct: 100, stipendAnnualKrw: 12_000_000 },
];

const HOUSING_OPTIONS = [
  { id: "dorm", labelKo: "대학 기숙사 (월 ₩28만)", labelEn: "University Dorm (₩280K/mo)", monthlyKrw: 280_000 },
  { id: "goshiwon", labelKo: "고시원 무보증 (월 ₩46만)", labelEn: "Goshiwon No-Deposit (₩460K/mo)", monthlyKrw: 460_000 },
  { id: "studio", labelKo: "신촌·안암 원룸/쉐어하우스 (월 ₩70만)", labelEn: "Seoul Studio / Sharehouse (₩700K/mo)", monthlyKrw: 700_000 },
  { id: "coliving", labelKo: "프리미엄 코리빙 (월 ₩105만)", labelEn: "Premium Co-Living (₩1.05M/mo)", monthlyKrw: 1_050_000 },
];

const CHECKLIST_ITEMS = [
  {
    id: "step1",
    dday: "D-180",
    titleKo: "목표 대학 3~5곳 비교 & 영어트랙·GKS 여부 확인",
    titleEn: "Compare 3–5 Korean universities & check English/GKS tracks",
    tipKo: "CrossAdmit VS와 Study in Korea에서 등록금·선호도·TOPIK 조건을 먼저 비교하세요.",
    tipEn: "Use CrossAdmit VS & Study in Korea hub to shortlist by tuition, English track & yield.",
    ctaHref: "/study-in-korea",
    ctaKo: "대학 비교 →",
    ctaEn: "Compare →",
  },
  {
    id: "step2",
    dday: "D-120",
    titleKo: "어학 성적 확보 (TOPIK 3~6급 또는 IELTS 6.5+)",
    titleEn: "Secure language score (TOPIK 3–6 or IELTS 6.5+)",
    tipKo: "TOPIK 4급 이상 취득 시 입학 첫 학기 등록금 30~100% 감면 혜택이 열립니다.",
    tipEn: "TOPIK 4–6 unlocks automatic 30%–100% tuition scholarships at most universities.",
    ctaHref: "/guides/topik-level-scholarships-korea",
    ctaKo: "TOPIK 장학 보기 →",
    ctaEn: "TOPIK Guide →",
  },
  {
    id: "step3",
    dday: "D-90",
    titleKo: "온라인 원서 접수 · 아포스티유 공증 · 은행 잔고증명",
    titleEn: "Submit applications, Apostille docs & bank balance ($16K–$20K)",
    tipKo: "내 스펙과 유사한 실제 합격자 사례를 확인하고 자소서 4단 공식을 적용하세요.",
    tipEn: "Check real admitted profiles on Spec Matcher and download our free SOP template.",
    ctaHref: "/match",
    ctaKo: "스펙 매칭 →",
    ctaEn: "Spec Match →",
  },
  {
    id: "step4",
    dday: "D-45",
    titleKo: "등록금 납부(해외송금) → 표준입학허가서(CoA) → D-2/D-4 비자 신청",
    titleEn: "Pay tuition → Receive CoA → Apply for D-2 / D-4 Visa",
    tipKo: "해외송금 수수료 비교(SentBe·Flywire) 및 현지 대사관 비자 서류를 미리 예약하세요.",
    tipEn: "Compare low-fee remittance options and book your Korean embassy visa slot early.",
    ctaHref: "/guides/d2-d4-visa-arc-checklist-korea",
    ctaKo: "비자 가이드 →",
    ctaEn: "Visa Guide →",
  },
  {
    id: "step5",
    dday: "D-21",
    titleKo: "기숙사 결과 확인 & 무보증 외국인 숙소(신촌·안암·혜화) 예약",
    titleEn: "Confirm dorm or book low-deposit student housing (ARC-eligible)",
    tipKo: "계약 전 반드시 ARC 주소 등록(거주숙소제공확인서) 가능 여부를 확인하세요.",
    tipEn: "Always verify the landlord/co-living provides residency proof for ARC registration.",
    ctaHref: "/guides/foreign-student-housing-seoul-guide",
    ctaKo: "서울 주거 가이드 →",
    ctaEn: "Housing Guide →",
  },
  {
    id: "step6",
    dday: "D-7",
    titleKo: "입국 전 여권 개통 010 유심(eSIM) & 인천공항 픽업·이사 예약",
    titleEn: "Pre-order passport 010 SIM/eSIM & Incheon airport pickup",
    tipKo: "입국 즉시 010 번호가 있어야 배달·카카오T·은행·학교 인증이 막히지 않습니다.",
    tipEn: "Having a local 010 number on Day 1 avoids lockouts on banking, transit & school apps.",
    ctaHref: "/partners",
    ctaKo: "정착 파트너 →",
    ctaEn: "Partners →",
  },
  {
    id: "step7",
    dday: "D+3",
    titleKo: "외국인등록증(ARC) 지문 등록 신청 & 국민건강보험(NHIS) 확인",
    titleEn: "File Alien Registration Card (ARC) & verify NHIS health insurance",
    tipKo: "입국 첫 주에 학교 국제처 단체접수 또는 하이코리아/비자 앱으로 신청하세요.",
    tipEn: "Apply in Week 1 via your university group filing or HiKorea appointment.",
    ctaHref: "/guides/d2-d4-visa-arc-checklist-korea",
    ctaKo: "ARC 절차 →",
    ctaEn: "ARC Steps →",
  },
  {
    id: "step8",
    dday: "D+30",
    titleKo: "한국 은행 계좌 개설 · 기후동행카드 · 합법 알바(시간제취업) 허가",
    titleEn: "Open Korean bank account, Climate Card & Part-Time Work Permit",
    tipKo: "D-2 유학생은 출입국 시간제취업 허가 후 학기 중 주 20~30시간 합법 근무 가능합니다.",
    tipEn: "Never work before filing HiKorea part-time permission (up to 25–30 hrs/wk with TOPIK).",
    ctaHref: "/guides/korean-student-part-time-job-d2-rules",
    ctaKo: "알바 규정 →",
    ctaEn: "Work Rules →",
  },
];

function pickGuideTitle(g: GuideArticle, lang: string): string {
  if (lang === "zh") return g.title.zh || g.title.en;
  if (lang === "ja") return g.title.ja || g.title.en;
  if (lang === "vi" && g.title.vi) return g.title.vi;
  if (lang === "ko") return g.title.ko;
  return g.title.en;
}

function pickGuideSummary(g: GuideArticle, lang: string): string {
  if (lang === "zh") return g.summary.zh || g.summary.en;
  if (lang === "ja") return g.summary.ja || g.summary.en;
  if (lang === "vi" && g.summary.vi) return g.summary.vi;
  if (lang === "ko") return g.summary.ko;
  return g.summary.en;
}

export default function GuidesHubClient() {
  const { lang } = useApp();
  const isKo = lang === "ko";

  const [section, setSection] = useState<HubSection>("blog");
  const [catFilter, setCatFilter] = useState<"all" | GuideCategory>("all");

  // Calculator state
  const [tuitionId, setTuitionId] = useState("private_seoul");
  const [scholarshipId, setScholarshipId] = useState("topik5");
  const [housingId, setHousingId] = useState("studio");
  const [monthlyLivingKrw, setMonthlyLivingKrw] = useState(550_000);
  const [currency, setCurrency] = useState<CurrencyCode>(lang === "zh" ? "CNY" : lang === "vi" ? "VND" : lang === "ja" ? "JPY" : lang === "ko" ? "KRW" : "USD");

  // Checklist state (persisted in localStorage)
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ca_study_kr_checklist_v1");
      if (saved) setCheckedMap(JSON.parse(saved));
    } catch {}
  }, []);

  const toggleCheck = (id: string) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem("ca_study_kr_checklist_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Cost calculation
  const tuitionOpt = TUITION_OPTIONS.find((x) => x.id === tuitionId) || TUITION_OPTIONS[2];
  const schOpt = SCHOLARSHIP_OPTIONS.find((x) => x.id === scholarshipId) || SCHOLARSHIP_OPTIONS[0];
  const houseOpt = HOUSING_OPTIONS.find((x) => x.id === housingId) || HOUSING_OPTIONS[2];

  const tuitionDiscount = Math.round((tuitionOpt.annualKrw * schOpt.tuitionPct) / 100);
  const netTuition = Math.max(0, tuitionOpt.annualKrw - tuitionDiscount);
  const annualHousing = houseOpt.monthlyKrw * 12;
  const annualLiving = monthlyLivingKrw * 12;
  const annualNhis = 912_000;
  const grossTotal = tuitionOpt.annualKrw + annualHousing + annualLiving + annualNhis;
  const netTotal = Math.max(0, netTuition + annualHousing + annualLiving + annualNhis - schOpt.stipendAnnualKrw);
  const totalSavings = Math.max(0, grossTotal - netTotal);

  const fx = FX_RATES[currency];
  const fmtMoney = (krw: number) => {
    const val = Math.round(krw * fx.perKrw);
    return `${fx.symbol}${val.toLocaleString()}`;
  };

  const filteredArticles =
    catFilter === "all"
      ? GUIDE_ARTICLES
      : GUIDE_ARTICLES.filter((a) => a.category === catFilter);

  const completedCount = CHECKLIST_ITEMS.filter((i) => checkedMap[i.id]).length;

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* HERO HEADER + 4-IN-1 HUB SWITCHER */}
      <section className="nb-box bg-[#18181B] text-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                CROSSADMIT GUIDES &amp; RESOURCE LIBRARY
              </span>
              <span className="rounded-md bg-[#A3E635] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                STUDY IN KOREA 2026–2027
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {isKo
                ? "입시 · 한국 유학 가이드 블로그 & 무료 자료실"
                : "Global Admissions & Study-in-Korea Guides, Calculator & Free Resources"}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-medium leading-relaxed">
              {isKo
                ? "실제 31,200+건 합격 데이터와 한국 유학 최신 2026 정책을 바탕으로 만든 심층 가이드, 1년 유학 비용·장학금 계산기, D-Day 입국 체크리스트, 무료 PDF 스타터킷을 한곳에서 이용하세요."
                : "Data-backed Study in Korea & global admissions guides, interactive 1-year budget calculator (KRW/USD/CNY/VND/JPY), D-Day arrival checklist, and free printable PDF starter kits."}
            </p>
          </div>

          <a
            href="/resources/Study-in-Korea-2026-Starter-Kit.pdf"
            download="Study-in-Korea-2026-Starter-Kit.pdf"
            className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-3 text-xs font-black inline-flex items-center gap-2 shrink-0"
          >
            <FileDown className="w-4 h-4" />
            <span>{isKo ? "2026 한국 유학 스타터킷 PDF 무료 저장" : "Download Free 2026 Korea Starter Kit (PDF)"}</span>
          </a>
        </div>

        {/* 4 Unified Hub Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          {[
            {
              key: "blog" as HubSection,
              icon: BookOpen,
              title: isKo ? `심층 가이드 · 블로그 (${GUIDE_ARTICLES.length})` : `Guides & Blog (${GUIDE_ARTICLES.length})`,
              sub: isKo ? "유학·장학·비자·합격 데이터" : "Cost, GKS, Visa & Real Data",
            },
            {
              key: "calculator" as HubSection,
              icon: Calculator,
              title: isKo ? "유학 1년 비용 계산기" : "Korea Cost Calculator",
              sub: "KRW · USD · CNY · VND · JPY",
            },
            {
              key: "checklist" as HubSection,
              icon: CheckSquare,
              title: isKo ? `입국 D-Day 체크리스트 (${completedCount}/8)` : `D-Day Checklist (${completedCount}/8)`,
              sub: isKo ? "D-180 → D+30 자동 저장" : "D-180 to D+30 Interactive",
            },
            {
              key: "resources" as HubSection,
              icon: FileDown,
              title: isKo ? `무료 PDF 자료실 (${DOWNLOADABLE_RESOURCES.length})` : `Free PDF Library (${DOWNLOADABLE_RESOURCES.length})`,
              sub: isKo ? "예산표·자소서·단가표 PDF" : "Starter Kit & Media Kit PDF",
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = section === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSection(t.key)}
                className={`rounded-xl p-3.5 text-left transition cursor-pointer border-2 ${
                  active
                    ? "bg-[#A3E635] text-[#111111] border-white shadow-[3px_3px_0_#FDE047]"
                    : "bg-white/10 text-white border-white/15 hover:bg-white/20"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t.title}</span>
                </div>
                <div className={`text-[10px] font-bold mt-0.5 ${active ? "text-stone-800" : "text-stone-400"}`}>
                  {t.sub}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== TAB 1: BLOG & GUIDES ==================== */}
      {section === "blog" && (
        <section className="space-y-5">
          {/* Quick Interactive Tools Promo Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSection("calculator")}
              className="nb-box bg-[#FFFBEB] hover:bg-[#FEF9C3] p-4 text-left flex items-center justify-between gap-3 cursor-pointer transition"
            >
              <div className="space-y-0.5">
                <div className="text-xs font-black text-amber-800 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4" />
                  <span>{isKo ? "실시간 유학 비용·장학금 계산기" : "Interactive Korea Budget Calculator"}</span>
                </div>
                <p className="text-xs font-semibold text-stone-700">
                  {isKo
                    ? "대학 등록금 + 숙소 + TOPIK/GKS 장학 감면을 5개 통화로 3초 만에 계산"
                    : "Calculate tuition + Seoul rent − TOPIK/GKS waivers in KRW, USD, CNY, VND, JPY"}
                </p>
              </div>
              <span className="rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black shrink-0">
                {isKo ? "계산하기 →" : "Open →"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection("checklist")}
              className="nb-box bg-[#ECFCCB] hover:bg-[#D9F99D] p-4 text-left flex items-center justify-between gap-3 cursor-pointer transition"
            >
              <div className="space-y-0.5">
                <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4" />
                  <span>{isKo ? `D-2/D-4 입국 준비 체크리스트 (${completedCount}/8 완료)` : `D-Day Arrival Checklist (${completedCount}/8 Done)`}</span>
                </div>
                <p className="text-xs font-semibold text-stone-700">
                  {isKo
                    ? "비자 · 010 유심 · 무보증 원룸 · ARC 외국인등록증 · 알바 허가까지 한눈에 체크"
                    : "Visa, 010 SIM, student housing, ARC & part-time permit saved automatically"}
                </p>
              </div>
              <span className="rounded-lg bg-[#18181B] text-[#A3E635] px-3 py-1.5 text-xs font-black shrink-0">
                {isKo ? "체크하기 →" : "Open →"}
              </span>
            </button>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { k: "all" as const, label: isKo ? `전체 가이드 (${GUIDE_ARTICLES.length})` : `All Guides (${GUIDE_ARTICLES.length})` },
              { k: "cost-scholarship" as const, label: isKo ? "💰 유학 비용 · 장학금" : "💰 Cost & Scholarships" },
              { k: "visa-settlement" as const, label: isKo ? "🛂 비자 · 주거 · 알바" : "🛂 Visa, Housing & Work" },
              { k: "study-in-korea" as const, label: isKo ? "🇰🇷 한국 유학 · 영어트랙" : "🇰🇷 Study in Korea" },
              { k: "admissions-data" as const, label: isKo ? "📊 합격·동시합격 데이터" : "📊 Admissions Data" },
            ].map((c) => (
              <button
                key={c.k}
                type="button"
                onClick={() => setCatFilter(c.k)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                  catFilter === c.k
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Guide Article Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredArticles.map((art) => (
              <Link
                key={art.slug}
                href={`/guides/${art.slug}`}
                className="nb-box bg-white p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:bg-[#FFFDF5] transition group"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="rounded-md bg-[#FDE047] border border-[#18181B] px-2 py-0.5 font-black text-[#111111]">
                      {isKo ? art.badgeKo : art.badgeEn}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-stone-400">
                      <Clock className="w-3 h-3" />
                      <span>{art.readTimeMin} min · {art.updatedAt}</span>
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-[#111111] group-hover:underline leading-snug">
                    {pickGuideTitle(art, lang)}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-stone-600 leading-relaxed line-clamp-2">
                    {pickGuideSummary(art, lang)}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5">
                    {art.keyStats.slice(0, 2).map((st) => (
                      <div key={st.labelEn} className="rounded-lg bg-[#FAFAF9] border border-stone-200 px-2.5 py-1.5">
                        <div className="text-[10px] font-bold text-stone-500">{isKo ? st.labelKo : st.labelEn}</div>
                        <div className="text-xs font-black text-[#111111] tabular">{st.value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs font-black text-[#18181B]">
                    <span>{isKo ? "전문 읽기 & FAQ 확인" : "Read Full Guide & FAQ"}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ==================== TAB 2: INTERACTIVE KOREA BUDGET CALCULATOR ==================== */}
      {section === "calculator" && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 nb-box bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-[#111111]">
                  🧮 {isKo ? "한국 유학 1년 총비용 & 장학금 계산기" : "Study in Korea 1-Year Cost & Scholarship Calculator"}
                </h2>
                <p className="text-xs text-stone-500 font-semibold mt-0.5">
                  {isKo
                    ? "대학 유형·장학금·숙소·월 생활비를 고르면 5개 통화로 1년 실제 자비 부담액을 계산합니다."
                    : "Estimate your real 1-year out-of-pocket budget across 5 currencies."}
                </p>
              </div>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="rounded-lg border-2 border-[#18181B] bg-[#FDE047] px-3 py-1.5 text-xs font-black cursor-pointer"
              >
                {(Object.keys(FX_RATES) as CurrencyCode[]).map((c) => (
                  <option key={c} value={c}>
                    {FX_RATES[c].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-black text-[#111111]">
                  1. {isKo ? "목표 대학 유형" : "University Type"}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TUITION_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setTuitionId(o.id)}
                      className={`rounded-xl border-2 p-3 text-left text-xs font-black cursor-pointer transition ${
                        tuitionId === o.id
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                          : "bg-[#FAFAF9] text-[#111111] border-stone-200 hover:border-[#18181B]"
                      }`}
                    >
                      <div>{isKo ? o.labelKo : o.labelEn}</div>
                      <div className={`text-[11px] mt-0.5 tabular ${tuitionId === o.id ? "text-stone-300" : "text-stone-500"}`}>
                        {fmtMoney(o.annualKrw)} / yr
                      </div>
                    </button>
                  ))}
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-black text-[#111111]">
                  2. {isKo ? "예상 장학금 (TOPIK / GKS)" : "Expected Scholarship (TOPIK / GKS)"}
                </span>
                <select
                  value={scholarshipId}
                  onChange={(e) => setScholarshipId(e.target.value)}
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-black"
                >
                  {SCHOLARSHIP_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {isKo ? o.labelKo : o.labelEn}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-black text-[#111111]">
                  3. {isKo ? "숙소 유형 (월세 × 12개월)" : "Housing Type (12 Months)"}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {HOUSING_OPTIONS.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setHousingId(o.id)}
                      className={`rounded-xl border-2 p-3 text-left text-xs font-black cursor-pointer transition ${
                        housingId === o.id
                          ? "bg-[#18181B] text-[#A3E635] border-[#18181B]"
                          : "bg-[#FAFAF9] text-[#111111] border-stone-200 hover:border-[#18181B]"
                      }`}
                    >
                      <div>{isKo ? o.labelKo : o.labelEn}</div>
                      <div className={`text-[11px] mt-0.5 tabular ${housingId === o.id ? "text-stone-300" : "text-stone-500"}`}>
                        {fmtMoney(o.monthlyKrw * 12)} / yr
                      </div>
                    </button>
                  ))}
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-black">
                  <span>4. {isKo ? "월 식비 · 교통 · 통신비" : "Monthly Food, Transit & Mobile"}</span>
                  <span className="text-emerald-700 tabular">{fmtMoney(monthlyLivingKrw)} / mo</span>
                </div>
                <input
                  type="range"
                  min={350_000}
                  max={1_200_000}
                  step={50_000}
                  value={monthlyLivingKrw}
                  onChange={(e) => setMonthlyLivingKrw(Number(e.target.value))}
                  className="w-full accent-[#18181B] cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Live Output Card + Partner CTAs */}
          <div className="lg:col-span-5 space-y-4">
            <div className="nb-box bg-[#18181B] text-white p-6 space-y-4">
              <div className="text-xs font-black text-[#FDE047] uppercase">
                {isKo ? "예상 1년 최종 자비 부담액" : "Estimated 1-Year Net Budget"}
              </div>
              <div className="text-3xl sm:text-4xl font-black text-[#A3E635] tabular">
                {fmtMoney(netTotal)}
                <span className="text-sm font-bold text-stone-400 ml-1.5">/ yr</span>
              </div>
              {totalSavings > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#FDE047] text-[#111111] px-3 py-1 text-xs font-black">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isKo
                      ? `장학금으로 연 ${fmtMoney(totalSavings)} 절약!`
                      : `Saving ${fmtMoney(totalSavings)}/yr via scholarship!`}
                  </span>
                </div>
              )}

              <div className="space-y-2 pt-3 border-t border-white/15 text-xs">
                <div className="flex justify-between">
                  <span className="text-stone-300">{isKo ? "연간 등록금 (장학 적용 후)" : "Net Annual Tuition"}</span>
                  <span className="font-black tabular">{fmtMoney(netTuition)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-300">{isKo ? "연간 주거비 (12개월)" : "Annual Housing"}</span>
                  <span className="font-black tabular">{fmtMoney(annualHousing)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-300">{isKo ? "연간 생활비 · 교통 · 통신" : "Annual Food & Living"}</span>
                  <span className="font-black tabular">{fmtMoney(annualLiving)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-300">{isKo ? "외국인 건강보험 (NHIS)" : "NHIS Health Insurance"}</span>
                  <span className="font-black tabular">{fmtMoney(annualNhis)}</span>
                </div>
                {schOpt.stipendAnnualKrw > 0 && (
                  <div className="flex justify-between text-[#A3E635]">
                    <span>{isKo ? "GKS 생활비 지원 차감" : "GKS Stipend Credit"}</span>
                    <span className="font-black tabular">-{fmtMoney(schOpt.stipendAnnualKrw)}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <a
                  href="/resources/Study-in-Korea-2026-Starter-Kit.pdf"
                  download="Study-in-Korea-2026-Starter-Kit.pdf"
                  className="nb-btn bg-[#FDE047] text-[#111111] py-2.5 text-xs font-black text-center inline-flex items-center justify-center gap-1.5"
                >
                  <FileDown className="w-4 h-4" />
                  <span>{isKo ? "예산표 + 체크리스트 PDF 저장" : "Download Budget & Checklist PDF"}</span>
                </a>
                <Link
                  href="/partners"
                  className="rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 py-2.5 text-xs font-black text-center text-white transition"
                >
                  {isKo ? "🏠 무보증 숙소 · 저수수료 송금 파트너 보기 →" : "🏠 Verified Housing & Remittance Partners →"}
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== TAB 3: INTERACTIVE D-DAY CHECKLIST ==================== */}
      {section === "checklist" && (
        <section className="nb-box bg-white p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#111111]">
                ✅ {isKo ? "한국 유학 D-2 / D-4 입국 준비 D-Day 체크리스트" : "Study in Korea D-2 / D-4 Arrival Master Checklist"}
              </h2>
              <p className="text-xs text-stone-500 font-semibold mt-0.5">
                {isKo
                  ? "체크한 항목은 브라우저에 자동 저장됩니다. 입국 6개월 전부터 입국 30일 후까지 빠짐없이 준비하세요."
                  : "Progress saves automatically in your browser from D-180 to D+30."}
              </p>
            </div>
            <div className="rounded-xl bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black tabular">
              {completedCount} / {CHECKLIST_ITEMS.length} {isKo ? "완료" : "Completed"}
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden">
            <div
              style={{ width: `${Math.round((completedCount / CHECKLIST_ITEMS.length) * 100)}%` }}
              className="h-full bg-[#A3E635] transition-all duration-300"
            />
          </div>

          <div className="space-y-2.5">
            {CHECKLIST_ITEMS.map((item) => {
              const done = Boolean(checkedMap[item.id]);
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    done ? "border-emerald-300 bg-emerald-50/70" : "border-stone-200 bg-[#FAFAF9] hover:border-[#18181B]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    className="flex items-start gap-3 text-left flex-1 cursor-pointer"
                  >
                    <span className="mt-0.5 shrink-0 text-[#18181B]">
                      {done ? (
                        <span className="w-5 h-5 rounded bg-emerald-600 text-white inline-flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <Square className="w-5 h-5 text-stone-400" />
                      )}
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[10px] font-black tabular">
                          {item.dday}
                        </span>
                        <span className={`text-xs sm:text-sm font-black ${done ? "line-through text-stone-500" : "text-[#111111]"}`}>
                          {isKo ? item.titleKo : item.titleEn}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-stone-600">
                        {isKo ? item.tipKo : item.tipEn}
                      </p>
                    </div>
                  </button>

                  <Link
                    href={item.ctaHref}
                    className="shrink-0 rounded-lg border-2 border-[#18181B] bg-white hover:bg-[#FDE047] px-3 py-1.5 text-xs font-black text-[#111111] text-center transition"
                  >
                    {isKo ? item.ctaKo : item.ctaEn}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================== TAB 4: FREE PDF RESOURCE LIBRARY ==================== */}
      {section === "resources" && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DOWNLOADABLE_RESOURCES.map((res) => (
              <article key={res.id} className="nb-box bg-white p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-[#A3E635] border border-[#18181B] px-2 py-0.5 text-[10px] font-black">
                      {res.badge}
                    </span>
                    <span className="text-xs font-bold text-stone-500">{res.format}</span>
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-[#111111] leading-snug">
                    {isKo ? res.titleKo : res.titleEn}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600 font-medium leading-relaxed">
                    {isKo ? res.descKo : res.descEn}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <a
                    href={res.href}
                    download
                    className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>{isKo ? "PDF 무료 다운로드" : "Download PDF Free"}</span>
                  </a>
                  <a
                    href={res.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border-2 border-stone-300 hover:border-[#18181B] px-4 py-2.5 text-xs font-black text-[#111111]"
                  >
                    {isKo ? "새 탭에서 미리보기" : "Preview PDF"}
                  </a>
                </div>
              </article>
            ))}
          </div>

          <div className="nb-box bg-[#FFFBEB] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#18181B] text-[#FDE047] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-black text-[#111111]">
                  {isKo ? "유학 컨설팅 · 어학원 · 주거 · 이사 파트너 입점을 원하시나요?" : "Want to list your student service as an official CrossAdmit partner?"}
                </div>
                <div className="text-xs font-semibold text-stone-600">
                  {isKo ? "공식 파트너스 페이지에서 단가표와 입점 혜택을 바로 확인하세요." : "View transparent rates and apply in 2 minutes on our Partners hub."}
                </div>
              </div>
            </div>
            <Link
              href="/partners"
              className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2 text-xs font-black shrink-0 inline-flex items-center gap-1"
            >
              <Globe2 className="w-3.5 h-3.5" />
              <span>{isKo ? "파트너스 · 광고 문의 →" : "Partners & Ads →"}</span>
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
