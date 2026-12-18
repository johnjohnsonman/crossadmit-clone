"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Search,
  ShoppingBag,
  Sparkles,
  GraduationCap,
  CheckCircle2,
  Globe2,
} from "lucide-react";
import { useApp } from "./AppContext";
import {
  AMAZON_COUNTRY_LIST,
  AMAZON_MARKETPLACES,
  AMAZON_STUDENT_ITEMS,
  buildAmazonSearchUrl,
  buildPrimeStudentUrl,
  buildUniversityMerchQuery,
  getAmazonItemsByCategory,
  getAmazonMarketplace,
  resolveAmazonCountry,
  trackAmazonClick,
  type AmazonCountryCode,
  type AmazonStoreCategory,
  type AmazonStudentItem,
} from "@/lib/amazonAffiliates";

export interface StoreUniLite {
  slug: string;
  nameEn: string;
  nameKo: string;
  shortName: string;
  countryCode: string;
}

const FEATURED_MERCH_SCHOOLS = [
  { slug: "harvard", label: "Harvard", nameEn: "Harvard University" },
  { slug: "stanford", label: "Stanford", nameEn: "Stanford University" },
  { slug: "mit", label: "MIT", nameEn: "MIT" },
  { slug: "ucla", label: "UCLA", nameEn: "UCLA" },
  { slug: "uc-berkeley", label: "UC Berkeley", nameEn: "UC Berkeley" },
  { slug: "nyu", label: "NYU", nameEn: "New York University" },
  { slug: "columbia", label: "Columbia", nameEn: "Columbia University" },
  { slug: "yale", label: "Yale", nameEn: "Yale University" },
  { slug: "oxford", label: "Oxford", nameEn: "University of Oxford" },
  { slug: "utokyo", label: "UTokyo", nameEn: "University of Tokyo" },
];

export default function AmazonStoreClient({
  universities,
}: {
  universities: StoreUniLite[];
}) {
  const { lang } = useApp();
  const isKo = lang === "ko";

  const [amazonCountry, setAmazonCountry] = useState<AmazonCountryCode>("US");
  const [userPickedCountry, setUserPickedCountry] = useState(false);
  const [category, setCategory] = useState<AmazonStoreCategory | "all">("all");
  const [uniQuery, setUniQuery] = useState("");
  const [selectedUni, setSelectedUni] = useState<{ nameEn: string; label: string }>({
    nameEn: "Harvard University",
    label: "Harvard University",
  });

  useEffect(() => {
    if (userPickedCountry) return;
    let active = true;
    fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!active) return;
        const cc = typeof j?.countryCode === "string" ? j.countryCode : "";
        setAmazonCountry(resolveAmazonCountry(lang, cc));
      })
      .catch(() => {
        if (active) setAmazonCountry(resolveAmazonCountry(lang, null));
      });
    return () => {
      active = false;
    };
  }, [lang, userPickedCountry]);

  const mp = getAmazonMarketplace(amazonCountry);
  const primeUrl = buildPrimeStudentUrl(amazonCountry);

  const uniMatches = useMemo(() => {
    const q = uniQuery.trim().toLowerCase();
    if (!q) return [];
    return universities
      .filter(
        (u) =>
          u.nameEn.toLowerCase().includes(q) ||
          u.nameKo.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q) ||
          u.slug.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [uniQuery, universities]);

  const visibleItems = useMemo(() => getAmazonItemsByCategory(category), [category]);

  const pickText = (item: AmazonStudentItem) => {
    if (lang === "ko") return { title: item.titleKo, desc: item.descKo };
    if (lang === "zh") return { title: item.titleZh, desc: item.descZh };
    if (lang === "ja") return { title: item.titleJa, desc: item.descJa };
    return { title: item.titleEn, desc: item.descEn };
  };

  const getQuery = (item: AmazonStudentItem) =>
    amazonCountry === "JP" && item.searchQueryJa ? item.searchQueryJa : item.searchQuery;

  const tabs: Array<{ id: AmazonStoreCategory | "all"; labelKo: string; labelEn: string }> = [
    { id: "all", labelKo: `전체 (${AMAZON_STUDENT_ITEMS.length})`, labelEn: `All (${AMAZON_STUDENT_ITEMS.length})` },
    { id: "merch", labelKo: "🎓 대학 굿즈 · 백팩", labelEn: "🎓 College Merch & Gear" },
    { id: "dorm", labelKo: "🛏️ 기숙사 입주 필수템", labelEn: "🛏️ Dorm Move-In" },
    { id: "tech", labelKo: "💻 캠퍼스 테크", labelEn: "💻 Campus Tech" },
    { id: "books", labelKo: "📚 SAT·의대·로스쿨·MBA", labelEn: "📚 Med·Law·MBA·SAT" },
    { id: "korea", labelKo: "🇰🇷 한국 유학 준비물", labelEn: "🇰🇷 Study in Korea" },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-7">
      {/* HERO BANNER */}
      <section className="nb-box bg-[#18181B] text-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FDE047] text-[#111111] px-2.5 py-0.5 text-xs font-black">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>CROSSADMIT ADMIT &amp; CAMPUS STORE</span>
              </span>
              <span className="rounded-md bg-white/10 border border-white/15 px-2.5 py-0.5 text-xs font-bold text-[#A3E635]">
                {mp.flag} {mp.label} · 8개국 자동 스토어 지원
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
              {isKo
                ? "합격자 · 신입생 캠퍼스 필수템 & 대학 공식 굿즈 스토어"
                : "Admitted Student Gear, Dorm Essentials & Official College Merch"}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-medium leading-relaxed">
              {isKo
                ? "하버드·스탠포드·UCLA 등 전 세계 1,142개 대학 공식 후드티부터 기숙사 입주 필수템, 의대 청진기·MCAT·LSAT·GMAT 필독서, 한국 유학 준비물까지 거주 국가 아마존 스토어로 바로 연결됩니다."
                : "Curated campus essentials for newly admitted undergraduates, Med/Law/MBA students, and Study-in-Korea travelers — automatically routed to your local Amazon marketplace."}
            </p>
          </div>

          {/* Prime Student Highlight Box ($3 Bounty) */}
          <a
            href={primeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("store_hero_prime_student", amazonCountry, "/store", lang)}
            className="shrink-0 lg:w-80 rounded-2xl border-2 border-[#FDE047] bg-[#27272A] hover:bg-stone-800 p-5 space-y-2.5 transition block"
          >
            <span className="inline-flex items-center gap-1 rounded bg-[#A3E635] text-[#111111] px-2 py-0.5 text-[10px] font-black">
              <Sparkles className="w-3 h-3" />
              <span>STUDENT EXCLUSIVE · $0 FOR 6 MONTHS</span>
            </span>
            <div className="text-base font-black text-[#FDE047]">
              {isKo ? "🎁 Amazon Prime Student 6개월 무료" : "🎁 Amazon Prime Student — 6 Months Free"}
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              {isKo
                ? "대학 이메일(.edu) 또는 만 18~24세 인증 시 6개월 무료 빠른 배송 · 교재 할인 · Prime Video 무료."
                : "Verify with your .edu email or age 18–24 for 6 months of free fast dorm delivery, deals & Prime Video."}
            </p>
            <div className="inline-flex items-center gap-1 text-xs font-black text-white pt-1">
              <span>{isKo ? `${mp.label}에서 6개월 무료 시작` : `Claim 6-Month Trial on ${mp.label}`}</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#FDE047]" />
            </div>
          </a>
        </div>

        {/* 8-Country Marketplace Switcher */}
        <div className="pt-4 border-t border-white/15 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-black text-stone-400 mr-1">
            <Globe2 className="w-3.5 h-3.5" />
            <span>{isKo ? "아마존 스토어 선택:" : "Amazon Store:"}</span>
          </span>
          {AMAZON_COUNTRY_LIST.map((code) => {
            const m = AMAZON_MARKETPLACES[code];
            const active = amazonCountry === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setAmazonCountry(code);
                  setUserPickedCountry(true);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-black cursor-pointer transition border ${
                  active
                    ? "bg-[#FDE047] text-[#111111] border-[#FDE047]"
                    : "bg-white/5 text-stone-300 border-white/15 hover:bg-white/15"
                }`}
              >
                {m.flag} {m.country}
              </button>
            );
          })}
        </div>
      </section>

      {/* 1,142-UNIVERSITY OFFICIAL MERCH INSTANT FINDER */}
      <section className="nb-box bg-[#FFFBEB] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-amber-800 uppercase">
              <GraduationCap className="w-4 h-4" />
              <span>1,142 UNIVERSITIES · INSTANT MERCH FINDER</span>
            </span>
            <h2 className="text-lg sm:text-xl font-black text-[#111111]">
              {isKo
                ? "내 합격 대학 공식 후드티 · 맨투맨 · 모자 바로 찾기"
                : "Find Official Hoodies, Caps & Dorm Flags for Any Admitted University"}
            </h2>
          </div>
          <span className="text-xs font-black text-stone-600">
            {isKo ? `선택된 대학: ${selectedUni.label}` : `Selected: ${selectedUni.label}`}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-4 items-start">
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={uniQuery}
                onChange={(e) => setUniQuery(e.target.value)}
                placeholder={
                  isKo
                    ? "대학명 검색 (예: Harvard, Stanford, UCLA, Oxford, 연세대, 도쿄대...)"
                    : "Search any of 1,142 universities (e.g. Harvard, UCLA, Michigan, Oxford...)"
                }
                className="w-full rounded-xl border-2 border-[#18181B] bg-white pl-10 pr-4 py-2.5 text-sm font-bold outline-none"
              />
              {uniMatches.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border-2 border-[#18181B] bg-white shadow-xl divide-y divide-stone-100 max-h-60 overflow-y-auto">
                  {uniMatches.map((u) => (
                    <button
                      key={u.slug}
                      type="button"
                      onClick={() => {
                        setSelectedUni({
                          nameEn: u.nameEn,
                          label: isKo ? `${u.nameKo} (${u.shortName})` : u.nameEn,
                        });
                        setUniQuery("");
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-[#FEF9C3] flex items-center justify-between text-xs font-black cursor-pointer"
                    >
                      <span>{isKo ? u.nameKo : u.nameEn}</span>
                      <span className="text-stone-400">{u.nameEn}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FEATURED_MERCH_SCHOOLS.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => setSelectedUni({ nameEn: s.nameEn, label: s.nameEn })}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                    selectedUni.nameEn === s.nameEn
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Instant Merch Action Buttons for Selected School */}
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { type: "hoodie" as const, icon: "🧥", ko: "공식 후드티", en: "Official Hoodie" },
                { type: "apparel" as const, icon: "👕", ko: "맨투맨 · 티셔츠", en: "Crewneck & Tee" },
                { type: "hat" as const, icon: "🧢", ko: "자수 볼캡 · 모자", en: "Embroidered Cap" },
                { type: "pennant" as const, icon: "🚩", ko: "기숙사 벽걸이 배너", en: "Dorm Wall Flag" },
              ] as const
            ).map((btn) => (
              <a
                key={btn.type}
                href={buildAmazonSearchUrl(
                  buildUniversityMerchQuery(selectedUni.nameEn, btn.type),
                  amazonCountry
                )}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() =>
                  trackAmazonClick(
                    `merch_${btn.type}_${selectedUni.nameEn.toLowerCase().replace(/\W+/g, "_").slice(0, 20)}`,
                    amazonCountry,
                    "/store",
                    lang
                  )
                }
                className="rounded-xl border-2 border-[#18181B] bg-white hover:bg-[#FDE047] p-3 flex items-center justify-between gap-2 transition"
              >
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#111111] truncate">
                    {btn.icon} {isKo ? btn.ko : btn.en}
                  </div>
                  <div className="text-[10px] font-bold text-stone-500 truncate">
                    {selectedUni.label}
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#111111]" />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORY TABS & CURATED ITEM GRID */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`rounded-xl border-2 px-3.5 py-2 text-xs font-black cursor-pointer transition ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
                  }`}
                >
                  {isKo ? tab.labelKo : tab.labelEn}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-bold text-stone-500">
            {mp.flag} {mp.label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visibleItems.map((item) => {
            const text = pickText(item);
            const href = buildAmazonSearchUrl(getQuery(item), amazonCountry);
            return (
              <a
                key={item.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() => trackAmazonClick(item.id, amazonCountry, "/store", lang)}
                className="group nb-box bg-white hover:bg-[#FFFDF5] p-4 flex flex-col justify-between gap-3 transition hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#18181B]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="rounded-md border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]"
                      style={{ backgroundColor: item.accentBg }}
                    >
                      {item.emoji} {item.badge}
                    </span>
                    <span className="text-[10px] font-bold text-stone-400 uppercase">
                      {mp.country}
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-[#111111] leading-snug group-hover:underline">
                    {text.title}
                  </h3>
                  <p className="text-xs font-medium text-stone-600 leading-relaxed">{text.desc}</p>
                </div>

                <div className="pt-2.5 border-t border-stone-200 flex items-center justify-between text-xs font-black text-[#111111]">
                  <span>{isKo ? `${mp.label}에서 확인` : `View on ${mp.label}`}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-stone-500 group-hover:text-[#111111]" />
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* BOTTOM VALUE STRIP + MANDATORY AMAZON DISCLOSURE */}
      <section className="nb-box bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div className="space-y-1">
          <div className="font-black text-[#111111] inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>
              {isKo
                ? "투명한 제휴 고지 (Amazon Associates Disclosure)"
                : "Transparent Affiliate Disclosure"}
            </span>
          </div>
          <p className="text-stone-600 font-medium leading-relaxed">
            As an Amazon Associate, CrossAdmit earns from qualifying purchases at no extra cost to
            students. Prices and availability are shown live on {mp.label}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            href="/premium"
            className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2 font-black"
          >
            {isKo ? "3년 무제한 패스 ($9.90) →" : "3-Year Pass ($9.90) →"}
          </Link>
          <Link
            href="/raw"
            className="rounded-lg border-2 border-[#18181B] bg-white hover:bg-stone-100 px-4 py-2 font-black text-[#111111]"
          >
            {isKo ? "합격 로우 DB →" : "Raw Dataset →"}
          </Link>
        </div>
      </section>
    </main>
  );
}
