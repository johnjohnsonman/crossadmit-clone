"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FileDown,
  Building2,
  GraduationCap,
  Home,
  Truck,
  FileCheck2,
  Smartphone,
  Languages,
  Landmark,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Send,
  BarChart3,
  Globe2,
} from "lucide-react";
import { useApp } from "./AppContext";
import { getUi12 } from "@/lib/locales12";

const PARTNER_CATEGORIES = [
  {
    id: "admissions",
    icon: GraduationCap,
    badgeKo: "최고 전환 카테고리",
    badgeEn: "Highest Conversion",
    titleKo: "입시 컨설팅 · 유학원",
    titleEn: "Admissions Consulting & Study Abroad",
    descKo: "외국인 특별전형(학부/대학원), GKS 장학금, SKY·서성한 자소서·면접 대비, 미국·영국·일본 해외대 입시 컨설팅",
    descEn: "International admissions (undergrad/grad), GKS scholarships, SKY/top Korean & global university prep.",
    modelKo: "월 30~80만원 또는 CPA 상담당 5~8만원",
    modelEn: "$220–$600/mo or $35–$60 per qualified lead",
  },
  {
    id: "language",
    icon: Languages,
    badgeKo: "중국·베트남·일본 수요 폭증",
    badgeEn: "Fast-Growing Demand",
    titleKo: "한국어 어학원 · TOPIK 학원",
    titleEn: "Korean Language & TOPIK Academies",
    descKo: "TOPIK 3~6급 단기 완성반, 대학 어학당 연계, 외국인 영어 트랙(IELTS/TOEFL) 및 화상 튜터링",
    descEn: "Intensive TOPIK 3–6 prep, university language programs, IELTS/TOEFL, and online Korean tutoring.",
    modelKo: "월 30~80만원 또는 수강 성사 10~15%",
    modelEn: "$220–$600/mo or 10–15% enrollment CPA",
  },
  {
    id: "housing",
    icon: Home,
    badgeKo: "입국 직전 필수 결제",
    badgeEn: "Pre-Arrival Essential",
    titleKo: "유학생 주거 · 원룸 · 쉐어하우스",
    titleEn: "Student Housing, Co-Living & Dorms",
    descKo: "신촌·안암·혜화·관악·회기 대학가 외국인 무보증/저보증 단기 원룸, 코리빙, 하숙, 기숙사 대안 주거",
    descEn: "Foreigner-friendly low-deposit studios, co-living, and sharehouses near SNU, Yonsei, Korea, SKKU & Hanyang.",
    modelKo: "월 50~80만원 또는 계약 성사 수수료",
    modelEn: "$380–$600/mo or per-booking commission",
  },
  {
    id: "moving",
    icon: Truck,
    badgeKo: "입국·방학 반복 수요",
    badgeEn: "Recurring Seasonal Demand",
    titleKo: "이사 · 해외택배 · 공항픽업 · 짐보관",
    titleEn: "Moving, Airport Pickup & Storage",
    descKo: "인천공항 픽업, 기숙사·원룸 소형 용달/포장이사, 방학 중 짐 보관, 중국·미국·일본 국제택배 특송",
    descEn: "Incheon Airport pickup, dorm/studio small moving, vacation luggage storage, and international parcel shipping.",
    modelKo: "월 30~50만원 또는 예약 건당 CPA",
    modelEn: "$220–$380/mo or per-booking CPA",
  },
  {
    id: "visa",
    icon: FileCheck2,
    badgeKo: "높은 신뢰·전문 서비스",
    badgeEn: "High-Trust Legal & Visa",
    titleKo: "비자(D-2/D-4) · 행정사 · 통번역·공증",
    titleEn: "Visa (D-2/D-4), Legal & Apostille",
    descKo: "외국인등록증(ARC), 체류 연장, 졸업 후 D-10·E-7 취업비자 전환, 아포스티유·입시서류 공증 번역",
    descEn: "ARC registration, D-2/D-4 visa support, D-10/E-7 work visa transition, apostille & certified translation.",
    modelKo: "월 30~50만원 또는 상담 리드당 정산",
    modelEn: "$220–$380/mo or per-consultation lead",
  },
  {
    id: "telecom_fintech",
    icon: Smartphone,
    badgeKo: "100% 유학생 필수 가입",
    badgeEn: "100% Student Necessity",
    titleKo: "유심(eSIM) · 통신 · 해외송금 · 보험",
    titleEn: "SIM/eSIM, Remittance & Insurance",
    descKo: "입국 전 선개통 유심/eSIM, 알뜰폰, 외국인 등록금·생활비 저수수료 해외송금, 유학생 건강·상해보험",
    descEn: "Pre-arrival Korean SIM/eSIM, low-fee tuition remittance, foreign student banking & health insurance.",
    modelKo: "CPA 개통/가입당 정산 + 상단 배너",
    modelEn: "Per-activation CPA + top banner placement",
  },
  {
    id: "university_office",
    icon: Landmark,
    badgeKo: "B2B 대학 기관 전용",
    badgeEn: "Official University Offices",
    titleKo: "대학 입학처 · 국제처 공식 홍보관",
    titleEn: "University Admissions & Intl Office",
    descKo: "대학 라운지 공식 인증, 모집요강 12개 언어 상단 고정, 공식 캠퍼스 갤러리·유튜브 큐레이션, 입학설명회 리드 수집",
    descEn: "Verified university badge, 12-language admissions notices pinned, campus media curation & prospective student leads.",
    modelKo: "연 500만원 ($3,800 / year)",
    modelEn: "$3,800 / year (Annual Institutional Pack)",
  },
];

const RATE_CARD_ITEMS = [
  {
    plan: "A. 메인 · VS 상단 네이티브 스폰서",
    planEn: "A. Home & VS Top Native Sponsor",
    placementKo: "홈 상단 또는 주요 VS 비교 페이지 상단 배너 + 국가별 타겟 노출 (중국/한국/미국 등)",
    placementEn: "Top native sponsor on Home or key VS pages with geo-targeting (US, KR, CN, JP, Global).",
    priceKrw: "월 150만원",
    priceUsd: "$1,100 / mo",
    highlight: false,
  },
  {
    plan: "B. 대학 라운지 · 라이벌전 독점 스폰서",
    planEn: "B. University Lounge / Rivalry Exclusive",
    placementKo: "특정 대학(예: 연세대·고려대·성균관대) 또는 특정 VS 페이지 독점 파트너 카드 상단 고정",
    placementEn: "Exclusive pinned partner card on specific University Lounges or head-to-head VS pages.",
    priceKrw: "월 50만원 / 1교",
    priceUsd: "$380/mo (5-school bundle $1,500)",
    highlight: false,
  },
  {
    plan: "C-1. Study in Korea 파트너 입점 (Starter)",
    planEn: "C-1. Study in Korea Partner (Starter)",
    placementKo: "Study in Korea 허브 & 파트너스 공식 인증 카드 · 한/영/중/일 4개국어 소개 · 직통 상담 링크",
    placementEn: "Verified partner card on Study-in-Korea hub · 4-language listing (EN/KO/ZH/JA) · direct CTA.",
    priceKrw: "월 30만원",
    priceUsd: "$220 / mo",
    highlight: false,
  },
  {
    plan: "C-2. Study in Korea 파트너 (Featured)",
    planEn: "C-2. Study in Korea Partner (Featured)",
    placementKo: "카테고리 최상단 고정 + 유학생 실시간 상담 리드 폼 연동 + 관련 대학 라운지 사이드바 노출",
    placementEn: "Pinned top of category + live student lead form + sidebar exposure on relevant university lounges.",
    priceKrw: "월 80만원",
    priceUsd: "$600 / mo",
    highlight: true,
  },
  {
    plan: "D. 성과형 CPA / 리드 제휴",
    planEn: "D. Performance CPA / Rev-Share",
    placementKo: "실제 유학생·수험생 유효 상담 DB 또는 계약 성사 시에만 성과 정산 (어학·주거·유심·이사·컨설팅)",
    placementEn: "Pay only for qualified student consultation leads or verified conversions (housing, visa, SIM, tutoring).",
    priceKrw: "리드당 3~8만원",
    priceUsd: "$25–$60 / lead or 10–15% rev-share",
    highlight: false,
  },
  {
    plan: "E. 다국어 숏폼 브랜디드 패키지",
    planEn: "E. Multilingual Branded Shorts/Reels",
    placementKo: "공식 YouTube Shorts(@crossadmit) & Instagram Reels 현지 성우 더빙 제작·동시 발행",
    placementEn: "Custom multilingual YouTube Shorts (@crossadmit) & Instagram Reels production and distribution.",
    priceKrw: "편당 120만원",
    priceUsd: "$900 / video (3-pack $2,200)",
    highlight: false,
  },
  {
    plan: "F. 대학 입학처 · 국제처 공식 패키지",
    planEn: "F. University Official Annual Pack",
    placementKo: "대학 라운지 공식 인증 · 12개 언어 모집공지 상단 고정 · 입학설명회 리드 수집",
    placementEn: "Official university verification · 12-language admissions notices pinned · info-session lead capture.",
    priceKrw: "연 500만원",
    priceUsd: "$3,800 / yr",
    highlight: false,
  },
];

const TARGET_COUNTRY_OPTIONS = [
  { val: "🇨🇳 중국 (China)", ko: "🇨🇳 중국 (China)", en: "🇨🇳 China" },
  { val: "🇰🇷 한국 (Korea)", ko: "🇰🇷 한국 (Korea)", en: "🇰🇷 Korea" },
  { val: "🇺🇸 미국·캐나다 (US/CA)", ko: "🇺🇸 미국·캐나다 (US/CA)", en: "🇺🇸 US & Canada" },
  { val: "🇯🇵 일본 (Japan)", ko: "🇯🇵 일본 (Japan)", en: "🇯🇵 Japan" },
  { val: "🇻🇳 베트남·동남아 (SEA)", ko: "🇻🇳 베트남·동남아 (SEA)", en: "🇻🇳 Southeast Asia" },
  { val: "🌍 전 세계 (Global)", ko: "🌍 전 세계 (Global)", en: "🌍 Global" },
];

export default function PartnersHubClient() {
  const { lang } = useApp();
  const isEn = lang !== "ko";
  const ui = getUi12(lang);

  const [inquiryType, setInquiryType] = useState("Study in Korea 파트너 입점");
  const [category, setCategory] = useState("입시 컨설팅 · 유학원");
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneOrMessenger, setPhoneOrMessenger] = useState("");
  const [website, setWebsite] = useState("");
  const [budgetRange, setBudgetRange] = useState("월 30~80만원 (파트너 입점)");
  const [targetCountries, setTargetCountries] = useState<string[]>(["🇨🇳 중국 (China)", "🇰🇷 한국 (Korea)"]);
  const [message, setMessage] = useState("");
  const [hp, setHp] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [showOptional, setShowOptional] = useState(false);

  const toggleCountry = (c: string) => {
    setTargetCountries((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  };

  const jumpToFormWithCategory = (catLabel: string, typeLabel = "Study in Korea 파트너 입점") => {
    setCategory(catLabel);
    setInquiryType(typeLabel);
    const el = document.getElementById("partner-inquiry-form");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/partners/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiryType,
          category,
          companyName,
          contactName,
          email,
          phoneOrMessenger,
          website,
          budgetRange,
          targetCountries,
          message,
          companyWebsiteHp: hp,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(
          json.error ||
            (isEn
              ? "Failed to submit inquiry. Please check your entries."
              : "문의 접수에 실패했습니다. 입력 내용을 확인해 주세요.")
        );
        return;
      }
      setSubmittedRef(json.referenceId || "BIZ-OK");
      setCompanyName("");
      setContactName("");
      setEmail("");
      setPhoneOrMessenger("");
      setWebsite("");
      setMessage("");
    } catch {
      setErrorMsg(ui.common.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-8">
      {/* HERO: Media Kit Download + Platform Authority */}
      <section className="nb-box bg-[#18181B] text-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                CROSSADMIT BUSINESS &amp; PARTNERS
              </span>
              <span className="rounded-md bg-[#A3E635] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                {ui.partners.badge}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {ui.partners.heroTitle}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-medium leading-relaxed">
              {ui.partners.heroSub}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <a
              href="/media-kit/CrossAdmit-Media-Kit-2026.pdf"
              download="CrossAdmit-Media-Kit-2026.pdf"
              className="nb-btn bg-[#FDE047] text-[#111111] px-5 py-3 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2"
            >
              <FileDown className="w-4 h-4" />
              <span>{isEn ? "Download 2026 Media Kit & Rate Card (PDF)" : "2026 광고 단가표 · 소개서 PDF 다운로드"}</span>
            </a>
            <button
              type="button"
              onClick={() => jumpToFormWithCategory("입시 컨설팅 · 유학원", "광고 집행 문의")}
              className="nb-btn bg-[#A3E635] text-[#111111] px-5 py-3 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{isEn ? "Submit Partner / Ad Inquiry →" : "광고 · 파트너 입점 바로 문의 →"}</span>
            </button>
          </div>
        </div>

        {/* Live Scale KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/15">
          {[
            { num: "3.37M+", label: isEn ? "Cumulative Visitors" : "누적 방문자 수", sub: isEn ? "10+ yrs global organic" : "10년+ 글로벌 오가닉" },
            { num: "101,500+", label: isEn ? "Verified Raw Records" : "실측 합격·복수합격 DB", sub: isEn ? "Undergrad · Med · Law · MBA" : "학부·의치약·로스쿨·MBA" },
            { num: "7,054", label: isEn ? "Universities (170 Countries)" : "글로벌 대학 (한국 252)", sub: isEn ? "12 languages supported" : "12개 언어 자동 지원" },
            { num: "100 / 100", label: isEn ? "SEO & AI Search (GEO)" : "구글 1페이지 · AI 검색", sub: isEn ? "Cited by ChatGPT & Perplexity" : "ChatGPT·Perplexity 인용" },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-white/15 bg-white/5 p-3.5">
              <div className="text-xl sm:text-2xl font-black text-[#FDE047] tabular">{k.num}</div>
              <div className="text-xs font-bold text-white mt-0.5">{k.label}</div>
              <div className="text-[11px] text-stone-400">{k.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 0: KOREAN UNIVERSITY ADMISSIONS & STUDENT RECRUITMENT OFFICIAL PACKAGE */}
      <section
        id="university-promo"
        className="nb-box bg-gradient-to-br from-[#FFFBEB] via-white to-[#F0FDF4] p-5 sm:p-7 space-y-5 scroll-mt-24"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] text-[#FDE047] px-3 py-1 text-[11px] font-black">
              <Landmark className="w-3.5 h-3.5" />
              <span>
                {isEn
                  ? "UNIVERSITY ADMISSIONS & RECRUITMENT SPONSORSHIP"
                  : "대학 입학처 · 지역대학 · 전문대 신입생 유치 공식 패키지"}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#111111] tracking-tight">
              {isEn
                ? "Reach High-Intent Applicants Directly on Head-to-Head VS Pages"
                : "수험생이 경쟁 대학과 마지막으로 고민하는 바로 그 페이지에서 우리 대학의 강점을 알리세요"}
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-stone-600 leading-relaxed">
              {isEn
                ? "CrossAdmit ranks on Page 1 of Google across 16,800+ Korean regional, mid-tier, branch-campus, and junior-college comparison queries (186K+ monthly impressions, 55–72% engagement rate)."
                : "크로스어드밋은 구글 자연 검색 월 18.6만+ 노출, 16,800+개 대학 비교 페이지 1페이지 상위 점유(평균 참여율 55~72%)를 기록 중입니다. 원서 접수·등록 결정 직전의 진성 수험생과 학부모에게 장학금·취업률·신설학과·기숙사 혜택을 공식 카드로 직접 전달합니다."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setInquiryType("대학 입학처 · 신입생 유치 홍보");
              setCategory("대학 입학처 · 국제처 공식 홍보관");
              setBudgetRange("연 350만원~ (대학 입학처 패키지)");
              setTargetCountries(["🇰🇷 한국 (Korea)"]);
              document.getElementById("partner-inquiry-form")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2.5 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>{isEn ? "Request University Media Kit" : "대학 입학처 맞춤 제안서 요청"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              tag: isEn ? "HIGHEST INTENT" : "결정 직전 수험생 타겟",
              title: isEn ? "VS Rivalry Official Card Pin" : "① VS 라이벌전 공식 강점 카드 고정",
              price: isEn ? "$380 / mo (Season $900)" : "월 50만원 · 수시/정시 시즌 120만원",
              points: isEn
                ? [
                    "Pinned official scholarship, employment & major card on top rival VS pages",
                    "Direct CTA button to your Official Admissions Guide & Info Session",
                    "Monthly click, impression & applicant interest report",
                  ]
                : [
                    "우리 대학 vs 주요 경쟁 대학 비교 페이지 상단에 공식 장학·취업·학과 카드 고정",
                    "입학처 모집요강 · 수시/정시 입학설명회 · 입시 상담 직통 버튼 연동",
                    "월간 검색 노출 · 클릭 · 주요 비교 상대 리포트 제공",
                  ],
              highlight: true,
            },
            {
              tag: isEn ? "REGIONAL & COLLEGE SPECIAL" : "지역대학 · 분교 · 전문대 특화",
              title: isEn ? "Verified Campus Showcase Hub" : "② 대학 공식 홍보관 인증 + 리드 수집",
              price: isEn ? "$2,600 / year" : "연 350만원 (얼리버드 특가)",
              points: isEn
                ? [
                    "Official Verified University badge + custom high-res campus gallery",
                    "Highlight new departments, dorm rates, scholarships & career outcomes",
                    "Real-time admissions consultation / open-house lead form integration",
                  ]
                : [
                    "/univ/[우리대학] 공식 인증 배지 + 고화질 캠퍼스 사진·홍보영상 큐레이션",
                    "신설학과·장학금·취업률·기숙사 핵심 강점 4종 공식 검증 및 상단 노출",
                    "수험생·외국인 유학생 입학상담/설명회 사전 신청 DB 실시간 전달",
                  ],
              highlight: false,
            },
            {
              tag: isEn ? "FULL ADMISSIONS SEASON" : "수시·정시 올인원 부스트",
              title: isEn ? "Season Full Pack + Short-Form" : "③ 수시·정시 집중 패키지 (웹 + 숏폼)",
              price: isEn ? "$3,600 / season" : "시즌 490만원 (3개월 집중)",
              points: isEn
                ? [
                    "Exclusive VS rivalry sponsorship + Verified Campus Hub included",
                    "Branded YouTube Shorts & Instagram Reels spotlighting your strengths",
                    "12-language international recruitment support for foreign applicants",
                  ]
                : [
                    "핵심 라이벌전 독점 스폰서 + 대학 공식 홍보관 인증 전 항목 포함",
                    "크로스어드밋 공식 유튜브 쇼츠·릴스 우리 대학 강점 브랜디드 영상 제작",
                    "12개국어 자동 번역으로 외국인 유학생(D-2/어학당) 유치까지 동시 지원",
                  ],
              highlight: false,
            },
          ].map((pkg) => (
            <article
              key={pkg.title}
              className={`rounded-2xl border-2 p-5 flex flex-col justify-between gap-4 transition ${
                pkg.highlight
                  ? "bg-[#18181B] text-white border-[#18181B] shadow-[5px_5px_0_#A3E635]"
                  : "bg-white text-[#111111] border-[#18181B] shadow-[4px_4px_0_#18181B]"
              }`}
            >
              <div className="space-y-2.5">
                <span
                  className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-black ${
                    pkg.highlight
                      ? "bg-[#A3E635] text-[#111111]"
                      : "bg-[#FEF9C3] text-[#111111] border border-amber-300"
                  }`}
                >
                  {pkg.tag}
                </span>
                <h3 className="text-base font-black leading-snug">{pkg.title}</h3>
                <div
                  className={`text-sm font-black tabular ${
                    pkg.highlight ? "text-[#FDE047]" : "text-emerald-700"
                  }`}
                >
                  {pkg.price}
                </div>
                <ul className="space-y-1.5 pt-1 text-xs font-medium leading-relaxed">
                  {pkg.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-1.5">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          pkg.highlight ? "text-[#A3E635]" : "text-emerald-600"
                        }`}
                      />
                      <span className={pkg.highlight ? "text-stone-200" : "text-stone-700"}>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInquiryType("대학 입학처 · 신입생 유치 홍보");
                  setCategory("대학 입학처 · 국제처 공식 홍보관");
                  setMessage(`[${pkg.title}] 관련하여 우리 대학 맞춤 노출 지면 및 제안서를 요청합니다.`);
                  setTargetCountries(["🇰🇷 한국 (Korea)"]);
                  document.getElementById("partner-inquiry-form")?.scrollIntoView({ behavior: "smooth" });
                }}
                className={`w-full rounded-xl py-2.5 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  pkg.highlight
                    ? "bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111]"
                    : "border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-[#FDE047] text-[#111111]"
                }`}
              >
                <span>{isEn ? "Inquire for This Package" : "이 패키지 문의하기"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 1: STUDY IN KOREA PARTNERS DIRECTORY (7 CATEGORIES) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-stone-500">
              STUDY IN KOREA · ONE-STOP PARTNER ECOSYSTEM
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-[#111111]">
              {isEn
                ? "7 Official Study-in-Korea Partner Categories Open for Onboarding"
                : "한국 유학 외국인 대상 7대 공식 파트너스 입점 분야"}
            </h2>
          </div>
          <Link
            href="/study-in-korea"
            className="text-xs font-black text-stone-600 hover:text-[#111111] underline inline-flex items-center gap-1"
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>{isEn ? "Open Study in Korea Hub →" : "Study in Korea 허브 보기 →"}</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PARTNER_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <article
                key={cat.id}
                className="nb-box bg-white p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-[#18181B] text-[#FDE047] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="rounded-md bg-[#FEF9C3] border border-amber-300 px-2 py-0.5 text-[10px] font-black text-[#111111]">
                      {isEn ? cat.badgeEn : cat.badgeKo}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-[#111111]">
                    {isEn ? cat.titleEn : cat.titleKo}
                  </h3>
                  <p className="text-xs text-stone-600 font-medium leading-relaxed">
                    {isEn ? cat.descEn : cat.descKo}
                  </p>
                </div>

                <div className="pt-3 border-t border-stone-100 space-y-2.5">
                  <div className="text-[11px] font-black text-emerald-700 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? cat.modelEn : cat.modelKo}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpToFormWithCategory(cat.titleKo)}
                    className="w-full rounded-lg border-2 border-[#18181B] bg-[#FAFAF9] hover:bg-[#FDE047] py-2 text-xs font-black text-[#111111] inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    <span>{isEn ? "Apply for this Category" : "이 분야 파트너 입점 신청"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: TRANSPARENT AD RATE CARD + PDF PREVIEW CTA */}
      <section className="nb-box bg-white p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-stone-500">
              TRANSPARENT AD RATE CARD · 2026–2027
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-[#111111] flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              <span>{isEn ? "Official Advertising & Sponsorship Rate Card" : "공식 광고 · 스폰서십 단가표"}</span>
            </h2>
          </div>

          <a
            href="/media-kit/CrossAdmit-Media-Kit-2026.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
          >
            <FileDown className="w-4 h-4" />
            <span>{isEn ? "Open Full PDF Media Kit" : "단가표 PDF 열기 / 다운로드"}</span>
          </a>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#18181B] text-[#FDE047]">
                <th className="p-3 font-black rounded-tl-lg">{isEn ? "Product" : "상품 구분"}</th>
                <th className="p-3 font-black">{isEn ? "Placement & Deliverables" : "노출 지면 및 제공 혜택"}</th>
                <th className="p-3 font-black text-right rounded-tr-lg">{isEn ? "Official Rate" : "공식 단가 (VAT 별도)"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {RATE_CARD_ITEMS.map((item) => (
                <tr
                  key={item.plan}
                  className={item.highlight ? "bg-[#FFFBEB]" : "hover:bg-stone-50"}
                >
                  <td className="p-3 font-black text-[#111111] whitespace-nowrap">
                    <div>{isEn ? item.planEn : item.plan}</div>
                    {item.highlight && (
                      <span className="inline-block mt-1 rounded bg-[#A3E635] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black">
                        MOST POPULAR
                      </span>
                    )}
                  </td>
                  <td className="p-3 font-medium text-stone-700 leading-relaxed">
                    {isEn ? item.placementEn : item.placementKo}
                  </td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <div className="font-black text-[#111111] tabular">
                      {isEn ? item.priceUsd : item.priceKrw}
                    </div>
                    {!isEn && (
                      <div className="text-[11px] font-bold text-stone-500 tabular">{item.priceUsd}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border-2 border-[#18181B] bg-[#ECFCCB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="font-bold text-[#111111] leading-relaxed">
            {isEn ? (
              <>
                🎁 <strong>Launch Early-Bird Offer (First 20 Partners):</strong> 50% off Month 1 (or 2+1 months free) · Free 4-language partner translation (EN/KO/ZH/JA) · Priority Verified Badge.
              </>
            ) : (
              <>
                🎁 <strong>런칭 얼리버드 파트너 혜택 (선착순 20개사):</strong> 첫 1개월 50% 할인(또는 2+1개월) · 한/영/중/일 4개국어 파트너 소개 무료 번역 · 공식 인증 배지 우선 부여
              </>
            )}
          </div>
          <a
            href="/media-kit/CrossAdmit-Media-Kit-2026.pdf"
            download="CrossAdmit-Media-Kit-2026.pdf"
            className="shrink-0 rounded-lg bg-[#18181B] text-[#FDE047] px-3.5 py-2 font-black text-center"
          >
            {isEn ? "Save PDF →" : "PDF 저장 →"}
          </a>
        </div>
      </section>

      {/* SECTION 3: LIVE BUSINESS / ADVERTISING / PARTNER INQUIRY FORM */}
      <section id="partner-inquiry-form" className="nb-box bg-white p-6 sm:p-8 space-y-5 scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-stone-500">
              DIRECT INQUIRY · 24H RESPONSE
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-[#111111] flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              <span>{isEn ? "Business, Advertising & Partner Application Form" : "비즈니스 · 광고 · 파트너 입점 문의"}</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 font-medium mt-1">
              {isEn
                ? "Submit your inquiry below — our partnerships team responds within 24 business hours with custom placement options."
                : "아래 폼으로 접수해 주시면 영업일 기준 24시간 이내에 맞춤 노출 지면과 제휴 제안서를 회신드립니다."}
            </p>
          </div>
        </div>

        {submittedRef ? (
          <div className="rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-6 space-y-3 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h3 className="text-lg font-black text-emerald-950">
              {isEn ? "Inquiry Received Successfully!" : "비즈니스·파트너 문의가 정상 접수되었습니다!"}
            </h3>
            <p className="text-xs sm:text-sm font-semibold text-emerald-900">
              {isEn ? "Reference ID: " : "접수 번호: "}
              <span className="font-mono font-black bg-white px-2 py-0.5 rounded border border-emerald-300">{submittedRef}</span>
              <br />
              {isEn
                ? "Our partnerships team will respond to your email within 24 business hours."
                : "담당자가 확인 후 입력해 주신 이메일/연락처로 24시간 이내 회신드리겠습니다."}
            </p>
            <button
              type="button"
              onClick={() => setSubmittedRef(null)}
              className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer"
            >
              {isEn ? "Submit Another Inquiry" : "추가 문의 작성하기"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Hidden honeypot */}
            <input
              type="text"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            {errorMsg && (
              <div className="rounded-xl border-2 border-rose-400 bg-rose-50 px-4 py-3 text-sm font-black text-rose-800">
                {errorMsg}
              </div>
            )}

            {/* STEP 1: GIANT 4-TILE INQUIRY TYPE */}
            <div className="space-y-2.5">
              <div className="text-base sm:text-lg font-black text-[#111111]">
                {isEn ? "1. Select Inquiry Type" : "1. 어떤 제휴를 원하시나요?"}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    value: "Study in Korea 파트너 입점",
                    emoji: "🤝",
                    title: isEn ? "Partner Listing" : "파트너 입점",
                    sub: isEn ? "Housing · Visa · Academy" : "학원·유학·주거·이사·유심",
                  },
                  {
                    value: "광고 집행 문의",
                    emoji: "📢",
                    title: isEn ? "Banner / Sponsor" : "배너 · 스폰서 광고",
                    sub: isEn ? "Top pages & VS hubs" : "메인·대학·VS 고정 노출",
                  },
                  {
                    value: "CPA / 성과형 리드 제휴",
                    emoji: "🎯",
                    title: isEn ? "Lead Gen (CPA)" : "성과형 상담 리드",
                    sub: isEn ? "Pay per qualified lead" : "실제 상담 신청 건당 정산",
                  },
                  {
                    value: "대학 입학처 · 신입생 유치 홍보",
                    emoji: "🏫",
                    title: isEn ? "University Admissions" : "대학 입학처 · 신입생 홍보",
                    sub: isEn ? "VS cards · Verified Hub · Shorts" : "VS 공식카드·홍보관·숏폼",
                  },
                ].map((opt) => {
                  const active = inquiryType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setInquiryType(opt.value)}
                      className={`rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                        active
                          ? "bg-[#18181B] text-white border-[#18181B] shadow-[4px_4px_0_#A3E635]"
                          : "bg-[#FAFAF9] text-[#111111] border-stone-300 hover:border-[#18181B]"
                      }`}
                    >
                      <div className="text-2xl">{opt.emoji}</div>
                      <div className={`text-base font-black mt-1 ${active ? "text-[#FDE047]" : "text-[#111111]"}`}>
                        {opt.title}
                      </div>
                      <div className={`text-xs font-semibold mt-0.5 ${active ? "text-stone-300" : "text-stone-600"}`}>
                        {opt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 2: JUST 3 BIG REQUIRED INPUTS */}
            <div className="space-y-3 rounded-2xl border-2 border-[#18181B] bg-[#FFFBEB] p-5 sm:p-6">
              <div className="text-base sm:text-lg font-black text-[#111111]">
                {isEn ? "2. Essential Info (Only 3 Fields!)" : "2. 기본 정보 딱 3칸만 입력하세요"}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="space-y-1.5 block">
                  <span className="text-sm font-black text-[#111111] block">
                    {isEn ? "Company / School *" : "회사 · 학원 · 기관명 *"}
                  </span>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder={isEn ? "e.g. Seoul Stay / ABC Academy" : "예: OO어학원 / OO스테이"}
                    className="w-full rounded-xl border-2 border-[#18181B] bg-white px-4 py-4 text-base font-bold outline-none"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-sm font-black text-[#111111] block">
                    {isEn ? "Contact Name *" : "담당자 성함 *"}
                  </span>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={isEn ? "e.g. Alex Kim" : "예: 김OO 팀장"}
                    className="w-full rounded-xl border-2 border-[#18181B] bg-white px-4 py-4 text-base font-bold outline-none"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-sm font-black text-[#111111] block">
                    {isEn ? "Work Email *" : "회신 이메일 *"}
                  </span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-xl border-2 border-[#18181B] bg-white px-4 py-4 text-base font-bold outline-none"
                  />
                </label>
              </div>

              <label className="space-y-1.5 block pt-1">
                <span className="text-sm font-black text-stone-700 block">
                  {isEn ? "Quick Note or Phone / Messenger (Optional)" : "간단한 문의 내용 · 전화/카카오 연락처 (선택)"}
                </span>
                <textarea
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    isEn
                      ? "Tell us your service or preferred start month (optional)"
                      : "원하시는 노출 지면, 연락처, 시작 시기 등을 편하게 1~2줄 적어주세요."
                  }
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-4 py-3 text-base font-medium outline-none resize-y"
                />
              </label>

              {/* Expandable Optional Details */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowOptional((v) => !v)}
                  className="text-sm font-black text-stone-700 hover:text-[#111111] underline cursor-pointer"
                >
                  {showOptional
                    ? isEn
                      ? "▲ Hide optional details"
                      : "▲ 세부 조건 닫기"
                    : isEn
                    ? "▼ Add optional details (category, budget, target countries, website)"
                    : "▼ 세부 조건 추가 입력하기 (업종·예산·타겟 국가·홈페이지 — 선택)"}
                </button>

                {showOptional && (
                  <div className="mt-4 pt-4 border-t border-amber-200 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <label className="space-y-1.5 block">
                        <span className="text-xs font-black text-[#111111]">
                          {isEn ? "Partner Category" : "업종 · 파트너 분야"}
                        </span>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className="w-full rounded-xl border-2 border-stone-300 bg-white px-3.5 py-3 text-sm font-bold outline-none"
                        >
                          {PARTNER_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.titleKo}>
                              {isEn ? c.titleEn : c.titleKo}
                            </option>
                          ))}
                          <option value="기타 서비스 / 브랜드">
                            {isEn ? "Other Service / Brand" : "기타 서비스 / 브랜드"}
                          </option>
                        </select>
                      </label>

                      <label className="space-y-1.5 block">
                        <span className="text-xs font-black text-[#111111]">
                          {isEn ? "Estimated Monthly Budget" : "희망 월 예산 / 정산 방식"}
                        </span>
                        <select
                          value={budgetRange}
                          onChange={(e) => setBudgetRange(e.target.value)}
                          className="w-full rounded-xl border-2 border-stone-300 bg-white px-3.5 py-3 text-sm font-bold outline-none"
                        >
                          <option value="월 30~80만원 (파트너 입점)">
                            {isEn ? "$220–$600/mo (Partner Listing)" : "월 30~80만원 (파트너 입점)"}
                          </option>
                          <option value="월 100~200만원 (배너/대학 스폰서)">
                            {isEn ? "$750–$1,500/mo (Banner / Sponsor)" : "월 100~200만원 (배너·대학 스폰서)"}
                          </option>
                          <option value="월 250만원 이상 (풀퍼널·숏폼 포함)">
                            {isEn ? "$1,800+/mo (Full Funnel & Shorts)" : "월 250만원+ (풀퍼널·숏폼 포함)"}
                          </option>
                          <option value="CPA / 성과형 리드 정산 희망">
                            {isEn ? "Performance CPA / Per-Lead" : "CPA / 성과형 리드 정산 희망"}
                          </option>
                          <option value="대학 기관 연간 패키지 (연 500만원)">
                            {isEn ? "University Annual Pack ($3,800/yr)" : "대학 입학처·국제처 연간 패키지"}
                          </option>
                        </select>
                      </label>

                      <label className="space-y-1.5 block">
                        <span className="text-xs font-black text-[#111111]">
                          {isEn ? "Phone / Messenger / Website" : "전화 / 카카오 / 홈페이지"}
                        </span>
                        <input
                          type="text"
                          value={phoneOrMessenger}
                          onChange={(e) => setPhoneOrMessenger(e.target.value)}
                          placeholder={isEn ? "+1 / WhatsApp / https://..." : "010-0000-0000 또는 https://..."}
                          className="w-full rounded-xl border-2 border-stone-300 bg-white px-3.5 py-3 text-sm font-semibold outline-none"
                        />
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-black text-[#111111] block">
                        {isEn ? "Target Student Regions" : "희망 타겟 국가 / 유학생 권역"}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {TARGET_COUNTRY_OPTIONS.map((c) => {
                          const active = targetCountries.includes(c.val);
                          return (
                            <button
                              key={c.val}
                              type="button"
                              onClick={() => toggleCountry(c.val)}
                              className={`rounded-lg border-2 px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                                active
                                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                                  : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                              }`}
                            >
                              {isEn ? c.en : c.ko}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <span className="text-xs sm:text-sm font-semibold text-stone-500">
                🔒 {isEn ? "Strictly private. We reply within 24 business hours." : "접수 내용은 안전하게 비공개 저장되며 24시간 내 회신드립니다."}
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="nb-btn bg-[#18181B] text-[#FDE047] disabled:opacity-50 px-8 py-4 text-base sm:text-lg font-black inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-5 h-5" />
                <span>{submitting ? (isEn ? "Sending..." : "접수 중...") : isEn ? "Submit Partner Inquiry →" : "비즈니스 · 파트너 문의 제출 →"}</span>
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
