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

const PARTNER_CATEGORIES = [
  {
    id: "admissions",
    icon: GraduationCap,
    badge: "최고 전환 카테고리",
    titleKo: "입시 컨설팅 · 유학원",
    titleEn: "Admissions Consulting & Study Abroad",
    descKo: "외국인 특별전형(학부/대학원), GKS 장학금, SKY·서성한 자소서·면접 대비, 미국·영국·일본 해외대 입시 컨설팅",
    descEn: "International admissions (undergrad/grad), GKS scholarships, SKY/top Korean & global university prep.",
    model: "월 30~80만원 또는 CPA 상담당 5~8만원",
  },
  {
    id: "language",
    icon: Languages,
    badge: "중국·베트남·일본 수요 폭증",
    titleKo: "한국어 어학원 · TOPIK 학원",
    titleEn: "Korean Language & TOPIK Academies",
    descKo: "TOPIK 3~6급 단기 완성반, 대학 어학당 연계, 외국인 영어 트랙(IELTS/TOEFL) 및 화상 튜터링",
    descEn: "Intensive TOPIK 3–6 prep, university language programs, IELTS/TOEFL, and online Korean tutoring.",
    model: "월 30~80만원 또는 수강 성사 10~15%",
  },
  {
    id: "housing",
    icon: Home,
    badge: "입국 직전 필수 결제",
    titleKo: "유학생 주거 · 원룸 · 쉐어하우스",
    titleEn: "Student Housing, Co-Living & Dorms",
    descKo: "신촌·안암·혜화·관악·회기 대학가 외국인 무보증/저보증 단기 원룸, 코리빙, 하숙, 기숙사 대안 주거",
    descEn: "Foreigner-friendly low-deposit studios, co-living, and sharehouses near SNU, Yonsei, Korea, SKKU & Hanyang.",
    model: "월 50~80만원 또는 계약 성사 수수료",
  },
  {
    id: "moving",
    icon: Truck,
    badge: "입국·방학 반복 수요",
    titleKo: "이사 · 해외택배 · 공항픽업 · 짐보관",
    titleEn: "Moving, Airport Pickup & Storage",
    descKo: "인천공항 픽업, 기숙사·원룸 소형 용달/포장이사, 방학 중 짐 보관, 중국·미국·일본 국제택배 특송",
    descEn: "Incheon Airport pickup, dorm/studio small moving, vacation luggage storage, and international parcel shipping.",
    model: "월 30~50만원 또는 예약 건당 CPA",
  },
  {
    id: "visa",
    icon: FileCheck2,
    badge: "높은 신뢰·전문 서비스",
    titleKo: "비자(D-2/D-4) · 행정사 · 통번역·공증",
    titleEn: "Visa (D-2/D-4), Legal & Apostille",
    descKo: "외국인등록증(ARC), 체류 연장, 졸업 후 D-10·E-7 취업비자 전환, 아포스티유·입시서류 공증 번역",
    descEn: "ARC registration, D-2/D-4 visa support, D-10/E-7 work visa transition, apostille & certified translation.",
    model: "월 30~50만원 또는 상담 리드당 정산",
  },
  {
    id: "telecom_fintech",
    icon: Smartphone,
    badge: "100% 유학생 필수 가입",
    titleKo: "유심(eSIM) · 통신 · 해외송금 · 보험",
    titleEn: "SIM/eSIM, Remittance & Insurance",
    descKo: "입국 전 선개통 유심/eSIM, 알뜰폰, 외국인 등록금·생활비 저수수료 해외송금, 유학생 건강·상해보험",
    descEn: "Pre-arrival Korean SIM/eSIM, low-fee tuition remittance, foreign student banking & health insurance.",
    model: "CPA 개통/가입당 정산 + 상단 배너",
  },
  {
    id: "university_office",
    icon: Landmark,
    badge: "B2B 대학 기관 전용",
    titleKo: "대학 입학처 · 국제처 공식 홍보관",
    titleEn: "University Admissions & Intl Office",
    descKo: "대학 라운지 공식 인증, 모집요강 12개 언어 상단 고정, 공식 캠퍼스 갤러리·유튜브 큐레이션, 입학설명회 리드 수집",
    descEn: "Verified university badge, 12-language admissions notices pinned, campus media curation & prospective student leads.",
    model: "연 500만원 ($3,800 / year)",
  },
];

const RATE_CARD_ITEMS = [
  {
    plan: "A. 메인 · VS 상단 네이티브 스폰서",
    planEn: "A. Home & VS Top Native Sponsor",
    placement: "홈 상단 또는 주요 VS 비교 페이지 상단 배너 + 국가별 타겟 노출 (중국/한국/미국 등)",
    priceKrw: "월 150만원",
    priceUsd: "$1,100 / mo",
    highlight: false,
  },
  {
    plan: "B. 대학 라운지 · 라이벌전 독점 스폰서",
    planEn: "B. University Lounge / Rivalry Exclusive",
    placement: "특정 대학(예: 연세대·고려대·성균관대) 또는 특정 VS 페이지 독점 파트너 카드 상단 고정",
    priceKrw: "월 50만원 / 1교",
    priceUsd: "5교 패키지 월 200만원",
    highlight: false,
  },
  {
    plan: "C-1. Study in Korea 파트너 입점 (Starter)",
    planEn: "C-1. Study in Korea Partner (Starter)",
    placement: "Study in Korea 허브 & 파트너스 공식 인증 카드 · 한/영/중/일 4개국어 소개 · 직통 상담 링크",
    priceKrw: "월 30만원",
    priceUsd: "$220 / mo",
    highlight: false,
  },
  {
    plan: "C-2. Study in Korea 파트너 (Featured)",
    planEn: "C-2. Study in Korea Partner (Featured)",
    placement: "카테고리 최상단 고정 + 유학생 실시간 상담 리드 폼 연동 + 관련 대학 라운지 사이드바 노출",
    priceKrw: "월 80만원",
    priceUsd: "$600 / mo",
    highlight: true,
  },
  {
    plan: "D. 성과형 CPA / 리드 제휴",
    planEn: "D. Performance CPA / Rev-Share",
    placement: "실제 유학생·수험생 유효 상담 DB 또는 계약 성사 시에만 성과 정산 (어학·주거·유심·이사·컨설팅)",
    priceKrw: "리드당 3~8만원",
    priceUsd: "또는 성사 10~15%",
    highlight: false,
  },
  {
    plan: "E. 다국어 숏폼 브랜디드 패키지",
    planEn: "E. Multilingual Branded Shorts/Reels",
    placement: "공식 YouTube Shorts(@crossadmit) & Instagram Reels 현지 성우 더빙 제작·동시 발행",
    priceKrw: "편당 120만원",
    priceUsd: "3편 패키지 300만원",
    highlight: false,
  },
  {
    plan: "F. 대학 입학처 · 국제처 공식 패키지",
    planEn: "F. University Official Annual Pack",
    placement: "대학 라운지 공식 인증 · 12개 언어 모집공지 상단 고정 · 입학설명회 리드 수집",
    priceKrw: "연 500만원",
    priceUsd: "$3,800 / yr",
    highlight: false,
  },
];

const TARGET_COUNTRY_OPTIONS = [
  "🇨🇳 중국 (China)",
  "🇰🇷 한국 (Korea)",
  "🇺🇸 미국·캐나다 (US/CA)",
  "🇯🇵 일본 (Japan)",
  "🇻🇳 베트남·동남아 (SEA)",
  "🌍 전 세계 (Global)",
];

export default function PartnersHubClient() {
  const { lang } = useApp();
  const isEn = lang !== "ko";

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
        setErrorMsg(json.error || "문의 접수에 실패했습니다. 입력 내용을 확인해 주세요.");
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
      setErrorMsg("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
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
                STUDY IN KOREA 공식 파트너 모집
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {isEn
                ? "Reach 3.35M+ High-Intent Global & Study-in-Korea Applicants"
                : "335만+ 글로벌 수험생 · 한국 유학(Study in Korea) 핵심 수요와 귀사를 직접 연결합니다"}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-medium leading-relaxed">
              {isEn
                ? "Partner with CrossAdmit to connect directly with dual-admitted students choosing their university, housing, Korean language academy, visa agency, moving service, and SIM/banking right before enrollment."
                : "입시 컨설팅·한국어 어학원·유학생 주거(원룸/쉐어하우스)·이사/공항픽업·비자/행정사·유심/해외송금·대학 입학처까지 — 입학과 유학 정착 직전의 최고 구매의도 타겟에게 브랜드와 상담 창구를 바로 연결하세요."}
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
            { num: "3.35M+", label: isEn ? "Cumulative Visitors" : "누적 방문자 수", sub: "10년+ 글로벌 오가닉" },
            { num: "1,700+", label: isEn ? "Daily Active Visits" : "일 평균 실시간 유입", sub: "중국·미국·한국·아시아" },
            { num: "1,142", label: isEn ? "Universities (120 Countries)" : "글로벌 대학 (한국 252)", sub: "12개 언어 자동 지원" },
            { num: "100 / 100", label: isEn ? "SEO & AI Search (GEO)" : "구글 1페이지 · AI 검색", sub: "31,200+ 합격 DB 색인" },
          ].map((k) => (
            <div key={k.label} className="rounded-xl border border-white/15 bg-white/5 p-3.5">
              <div className="text-xl sm:text-2xl font-black text-[#FDE047] tabular">{k.num}</div>
              <div className="text-xs font-bold text-white mt-0.5">{k.label}</div>
              <div className="text-[11px] text-stone-400">{k.sub}</div>
            </div>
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
            <span>Study in Korea 허브 보기 →</span>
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
                      {cat.badge}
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
                    <span>{cat.model}</span>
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
                  <td className="p-3 font-medium text-stone-700 leading-relaxed">{item.placement}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <div className="font-black text-[#111111] tabular">{item.priceKrw}</div>
                    <div className="text-[11px] font-bold text-stone-500 tabular">{item.priceUsd}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border-2 border-[#18181B] bg-[#ECFCCB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="font-bold text-[#111111] leading-relaxed">
            🎁 <strong>런칭 얼리버드 파트너 혜택 (선착순 20개사):</strong> 첫 1개월 50% 할인(또는 2+1개월) · 한/영/중/일 4개국어 파트너 소개 무료 번역 · 공식 인증 배지 우선 부여
          </div>
          <a
            href="/media-kit/CrossAdmit-Media-Kit-2026.pdf"
            download="CrossAdmit-Media-Kit-2026.pdf"
            className="shrink-0 rounded-lg bg-[#18181B] text-[#FDE047] px-3.5 py-2 font-black text-center"
          >
            PDF 저장 →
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
              접수 번호: <span className="font-mono font-black bg-white px-2 py-0.5 rounded border border-emerald-300">{submittedRef}</span>
              <br />
              담당자가 확인 후 입력해 주신 이메일/연락처로 24시간 이내 회신드리겠습니다.
            </p>
            <button
              type="button"
              onClick={() => setSubmittedRef(null)}
              className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer"
            >
              추가 문의 작성하기
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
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
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-black text-[#111111]">문의 유형 *</span>
                <select
                  value={inquiryType}
                  onChange={(e) => setInquiryType(e.target.value)}
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-[#FAFAF9] px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none"
                >
                  <option value="Study in Korea 파트너 입점">Study in Korea 공식 파트너 입점</option>
                  <option value="광고 집행 문의">배너 · 대학/VS 스폰서 광고 집행</option>
                  <option value="CPA / 성과형 리드 제휴">CPA · 성과형 상담 리드 제휴</option>
                  <option value="숏폼 브랜디드 협업">다국어 YouTube Shorts / Reels 협업</option>
                  <option value="대학 입학처·국제처 공식 제휴">대학 입학처 · 국제처 공식 제휴</option>
                  <option value="기타 비즈니스 제휴">기타 비즈니스 / 데이터 제휴</option>
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-black text-[#111111]">업종 · 파트너 분야 *</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-[#FAFAF9] px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none"
                >
                  {PARTNER_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.titleKo}>
                      {c.titleKo}
                    </option>
                  ))}
                  <option value="기타 서비스 / 브랜드">기타 서비스 / 브랜드</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-black text-[#111111]">회사 / 학원 / 기관명 *</span>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="예: 크로스유학컨설팅 / OO어학원 / OO스테이"
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold outline-none"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-black text-[#111111]">담당자명 / 직함 *</span>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="예: 김OO 팀장"
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs font-black text-[#111111]">이메일 *</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold outline-none"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-black text-[#111111]">연락처 (전화 / 카카오 / WeChat)</span>
                <input
                  type="text"
                  value={phoneOrMessenger}
                  onChange={(e) => setPhoneOrMessenger(e.target.value)}
                  placeholder="예: 010-0000-0000 / Kakao ID"
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold outline-none"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-black text-[#111111]">희망 월 예산 / 정산 방식</span>
                <select
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                  className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-[#FAFAF9] px-3.5 py-2.5 text-xs sm:text-sm font-bold outline-none"
                >
                  <option value="월 30~80만원 (파트너 입점)">월 30~80만원 (파트너 입점)</option>
                  <option value="월 100~200만원 (배너/대학 스폰서)">월 100~200만원 (배너·대학 스폰서)</option>
                  <option value="월 250만원 이상 (풀퍼널·숏폼 포함)">월 250만원+ (풀퍼널·숏폼 포함)</option>
                  <option value="CPA / 성과형 리드 정산 희망">CPA / 성과형 리드 정산 희망</option>
                  <option value="대학 기관 연간 패키지 (연 500만원)">대학 입학처·국제처 연간 패키지</option>
                </select>
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-black text-[#111111]">홈페이지 / SNS 링크 (선택)</span>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-semibold outline-none"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-black text-[#111111] block">희망 타겟 국가 / 유학생 권역</span>
              <div className="flex flex-wrap gap-2">
                {TARGET_COUNTRY_OPTIONS.map((c) => {
                  const active = targetCountries.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCountry(c)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                        active
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                          : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-black text-[#111111]">상세 문의 내용</span>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="희망 노출 대학/지면, 제공하시는 유학생 서비스 특징, 희망 시작 시기 등을 자유롭게 적어주세요."
                className="w-full rounded-xl border-2 border-stone-300 focus:border-[#18181B] bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium outline-none resize-y"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-[11px] font-semibold text-stone-500">
                접수 내용은 CrossAdmit 파트너스 DB에 안전하게 저장되며, 외부에 절대 공개되지 않습니다.
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="nb-btn bg-[#18181B] text-[#FDE047] disabled:opacity-50 px-6 py-3 text-xs sm:text-sm font-black inline-flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? "접수 중..." : "비즈니스 · 파트너 문의 제출 →"}</span>
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
