"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe2,
  Search,
  Sparkles,
  ArrowRight,
  ArrowDown,
} from "lucide-react";
import { useApp } from "./AppContext";
import {
  AMAZON_COUNTRY_LIST,
  AMAZON_HERO_IMAGES,
  AMAZON_MARKETPLACES,
  AMAZON_STUDENT_ITEMS,
  buildAmazonSearchUrl,
  buildPrimeStudentUrl,
  buildUniversityMerchQuery,
  getAmazonItemImage,
  getAmazonMarketplace,
  resolveAmazonCountry,
  trackAmazonClick,
  type AmazonCountryCode,
  type AmazonStoreCategory,
  type AmazonStudentItem,
} from "@/lib/amazonAffiliates";

export interface StoreUniLite {
  slug: string;
  nameKo: string;
  nameEn: string;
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
  { slug: "oxford", label: "Oxford", nameEn: "University of Oxford" },
  { slug: "yonsei", label: "Yonsei", nameEn: "Yonsei University" },
  { slug: "utokyo", label: "UTokyo", nameEn: "University of Tokyo" },
];

export default function AmazonStoreClient({
  universities,
}: {
  universities: StoreUniLite[];
}) {
  const { lang } = useApp();
  const isKo = lang === "ko";
  const isZh = lang === "zh";
  const isJa = lang === "ja";

  const [amazonCountry, setAmazonCountry] = useState<AmazonCountryCode>(() =>
    resolveAmazonCountry(lang, "")
  );
  const [userPickedCountry, setUserPickedCountry] = useState(false);
  const [category, setCategory] = useState<AmazonStoreCategory | "all">("all");
  const [uniQuery, setUniQuery] = useState("");
  const [selectedUni, setSelectedUni] = useState<{ nameEn: string; label: string }>({
    nameEn: "Harvard University",
    label: "Harvard University",
  });

  // Hero carousel state
  const [slideIdx, setSlideIdx] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const merchFinderRef = useRef<HTMLElement | null>(null);
  const catalogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!active || userPickedCountry) return;
        const cc = typeof j?.countryCode === "string" ? j.countryCode : "";
        setAmazonCountry(resolveAmazonCountry(lang, cc));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lang, userPickedCountry]);

  const mp = getAmazonMarketplace(amazonCountry);
  const primeUrl = buildPrimeStudentUrl(amazonCountry);

  const heroSlides = useMemo(
    () => [
      {
        id: "merch",
        image: AMAZON_HERO_IMAGES.merch,
        kicker: isKo ? "1,142 UNIVERSITIES · OFFICIAL MERCH" : "1,142 UNIVERSITIES · OFFICIAL MERCH",
        title: isKo
          ? "내 합격 대학 공식 후드티"
          : isZh
          ? "名校官方卫衣与校园周边"
          : isJa
          ? "合格大学の公式フーディー"
          : "Official College Hoodies & Merch",
        subtitle: isKo
          ? "하버드 · 스탠포드 · UCLA · 옥스퍼드 · 연세대"
          : "Harvard · Stanford · MIT · UCLA · Oxford · Yonsei",
        ctaLabel: isKo ? "대학 굿즈 바로 찾기" : "Find Your University Merch",
        action: "scroll_merch" as const,
      },
      {
        id: "prime",
        image: AMAZON_HERO_IMAGES.prime,
        kicker: isKo ? "STUDENT EXCLUSIVE · 6개월 무료" : "STUDENT EXCLUSIVE · $0 FOR 6 MONTHS",
        title: isKo
          ? "Amazon Prime Student 6개월 무료"
          : isZh
          ? "Amazon Prime Student 6个月免费"
          : isJa
          ? "Prime Student 6ヶ月無料体験"
          : "Amazon Prime Student — 6 Months Free",
        subtitle: isKo
          ? "대학생 .edu 인증 · 빠른 기숙사 배송 · Prime Video 무료"
          : "Verify .edu or age 18–24 · Fast Dorm Delivery & Deals",
        ctaLabel: isKo ? `${mp.label}에서 6개월 무료 시작` : `Claim 6-Month Free Trial`,
        action: "external_prime" as const,
      },
      {
        id: "dorm-tech",
        image: AMAZON_HERO_IMAGES.dormTech,
        kicker: isKo ? "DORM & CAMPUS TECH" : "DORM & CAMPUS TECH",
        title: isKo
          ? "기숙사 · 도서관 필수 테크 TOP"
          : isZh
          ? "宿舍入住与学习数码精选"
          : isJa
          ? "学生寮・キャンパステック定番"
          : "Dorm Move-In & Study Tech",
        subtitle: isKo
          ? "노이즈캔슬링 헤드폰 · 아이패드 · 메모리폼 토퍼"
          : "ANC Headphones · iPad Air · Gel Memory Foam Toppers",
        ctaLabel: isKo ? "테크 · 기숙사 베스트 보기" : "Shop Dorm & Tech",
        action: "filter_tech" as const,
      },
      {
        id: "korea",
        image: AMAZON_HERO_IMAGES.korea,
        kicker: isKo ? "MED · LAW · MBA · STUDY IN KOREA" : "MED · LAW · MBA · STUDY IN KOREA",
        title: isKo
          ? "의대 · 로스쿨 · 한국 유학 필수템"
          : isZh
          ? "医学院 · 法学院 · 韩国留学必备"
          : isJa
          ? "医学部・ロースクール・韓国留学グッズ"
          : "Med, Law, MBA & Study in Korea",
        subtitle: isKo
          ? "리트만 청진기 · MCAT · LSAT · TTMIK · 220V 어댑터"
          : "Littmann Stethoscope · MCAT · LSAT · TTMIK · 220V Adapter",
        ctaLabel: isKo ? "유학 · 전문대학원 컬렉션" : "Explore Prep & Korea Kit",
        action: "filter_books" as const,
      },
    ],
    [isKo, isZh, isJa, mp.label]
  );

  // Auto-advance carousel every 5.5 seconds unless hovered
  useEffect(() => {
    if (carouselPaused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [carouselPaused, heroSlides.length]);

  const activeSlide = heroSlides[slideIdx] || heroSlides[0];

  const handleSlideAction = (action: (typeof heroSlides)[number]["action"]) => {
    if (action === "scroll_merch") {
      merchFinderRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (action === "filter_tech") {
      setCategory("tech");
      catalogRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (action === "filter_books") {
      setCategory("books");
      catalogRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const uniMatches = useMemo(() => {
    const q = uniQuery.trim().toLowerCase();
    if (!q) return [];
    return universities
      .filter(
        (u) =>
          u.nameEn.toLowerCase().includes(q) ||
          u.nameKo.toLowerCase().includes(q) ||
          u.shortName.toLowerCase().includes(q)
      )
      .slice(0, 7);
  }, [uniQuery, universities]);

  const visibleItems = useMemo(() => {
    if (category === "all") return AMAZON_STUDENT_ITEMS;
    return AMAZON_STUDENT_ITEMS.filter((i) => i.category === category);
  }, [category]);

  const pickTitle = (item: AmazonStudentItem) => {
    if (isKo) return item.titleKo;
    if (isZh) return item.titleZh;
    if (isJa) return item.titleJa;
    return item.titleEn;
  };

  const getQuery = (item: AmazonStudentItem) =>
    amazonCountry === "JP" && item.searchQueryJa ? item.searchQueryJa : item.searchQuery;

  const tabs: Array<{ id: AmazonStoreCategory | "all"; ko: string; en: string }> = [
    { id: "all", ko: "전체", en: "All" },
    { id: "merch", ko: "대학 굿즈", en: "College Merch" },
    { id: "dorm", ko: "기숙사", en: "Dorm" },
    { id: "tech", ko: "캠퍼스 테크", en: "Tech" },
    { id: "books", ko: "의대·로스쿨·MBA", en: "Med · Law · MBA" },
    { id: "korea", ko: "한국 유학", en: "Study in Korea" },
  ];

  const merchCards = [
    {
      type: "hoodie" as const,
      image: "/images/store/merch-ivy-hoodie.webp",
      ko: "공식 후드티",
      en: "Official Hoodie",
    },
    {
      type: "apparel" as const,
      image: "/images/store/merch-uc-gear.webp",
      ko: "맨투맨 · 볼캡",
      en: "Crewneck & Cap",
    },
    {
      type: "hat" as const,
      image: "/images/store/hero-merch.webp",
      ko: "자수 캠퍼스 모자",
      en: "Campus Cap",
    },
    {
      type: "pennant" as const,
      image: "/images/store/hero-dorm-tech.webp",
      ko: "기숙사 배너 · 굿즈",
      en: "Dorm Wall Flag",
    },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 py-5 sm:py-8 space-y-10 sm:space-y-14">
      {/* 1. FULL-BLEED VISUAL HERO CAROUSEL */}
      <section
        className="space-y-3"
        onMouseEnter={() => setCarouselPaused(true)}
        onMouseLeave={() => setCarouselPaused(false)}
      >
        <div className="relative rounded-3xl overflow-hidden border-[3px] border-[#18181B] shadow-[0_8px_0_#18181B] bg-[#111111] h-[390px] sm:h-[470px] lg:h-[520px]">
          {/* Slide Background Images with Smooth Crossfade */}
          {heroSlides.map((slide, idx) => (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ${
                idx === slideIdx ? "opacity-100 z-0" : "opacity-0 pointer-events-none z-0"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.image}
                alt={slide.title}
                className="w-full h-full object-cover object-center scale-[1.01]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />
            </div>
          ))}

          {/* Top Bar Inside Carousel: Brand Pill + Slide Counter */}
          <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 pt-5 sm:pt-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDE047] text-[#111111] px-3.5 py-1.5 text-xs font-black tracking-wide shadow">
              <Sparkles className="w-3.5 h-3.5" />
              <span>CROSSADMIT CAMPUS STORE</span>
            </span>

            <span className="rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white px-3 py-1 text-xs font-black tabular-nums">
              {mp.flag} {mp.label} · {slideIdx + 1} / {heroSlides.length}
            </span>
          </div>

          {/* Bottom-Left Big Clean Headline + Single Bold CTA */}
          <div className="absolute inset-x-0 bottom-0 z-10 px-5 sm:px-10 pb-14 sm:pb-16 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <span className="inline-block rounded-md bg-white/15 backdrop-blur-md border border-white/25 text-[#FDE047] px-2.5 py-1 text-[11px] font-black tracking-wider uppercase">
                {activeSlide.kicker}
              </span>
              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black text-white tracking-tight leading-[1.08] drop-shadow">
                {activeSlide.title}
              </h1>
              <p className="text-sm sm:text-lg font-bold text-stone-200">
                {activeSlide.subtitle}
              </p>
            </div>

            <div className="shrink-0">
              {activeSlide.action === "external_prime" ? (
                <a
                  href={primeUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() =>
                    trackAmazonClick("carousel_prime_student", amazonCountry, "/store", lang)
                  }
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#A3E635] hover:bg-[#bef264] text-[#111111] border-2 border-[#18181B] px-6 py-4 text-sm sm:text-base font-black shadow-[0_4px_0_#18181B] transition"
                >
                  <span>{activeSlide.ctaLabel}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSlideAction(activeSlide.action)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#FDE047] hover:bg-[#fef08a] text-[#111111] border-2 border-[#18181B] px-6 py-4 text-sm sm:text-base font-black shadow-[0_4px_0_#18181B] cursor-pointer transition"
                >
                  <span>{activeSlide.ctaLabel}</span>
                  <ArrowDown className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Left / Right Arrows */}
          <button
            type="button"
            onClick={() =>
              setSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
            }
            aria-label="Previous slide"
            className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 hover:bg-[#FDE047] text-white hover:text-[#111111] backdrop-blur-md border border-white/20 flex items-center justify-center cursor-pointer transition"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx((prev) => (prev + 1) % heroSlides.length)}
            aria-label="Next slide"
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 hover:bg-[#FDE047] text-white hover:text-[#111111] backdrop-blur-md border border-white/20 flex items-center justify-center cursor-pointer transition"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          {/* Bottom Interactive Slide Dots */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            {heroSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  idx === slideIdx
                    ? "w-9 bg-[#FDE047]"
                    : "w-2.5 bg-white/45 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Sleek Single-Line 8-Country Marketplace Bar + Prime Quick Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#18181B] bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-black text-stone-500 mr-1">
              <Globe2 className="w-4 h-4" />
              <span>{isKo ? "국가" : "Store"}</span>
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
                  className={`rounded-xl px-3 py-1.5 text-xs font-black cursor-pointer transition border ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-stone-50 text-stone-700 border-stone-200 hover:border-[#18181B]"
                  }`}
                >
                  {m.flag} {m.country}
                </button>
              );
            })}
          </div>

          <a
            href={primeUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackAmazonClick("store_bar_prime", amazonCountry, "/store", lang)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#A3E635] hover:bg-[#bef264] border-2 border-[#18181B] px-3.5 py-1.5 text-xs font-black text-[#111111] transition"
          >
            <span>🎁 {isKo ? "Prime Student 6개월 무료" : "Prime Student 6M Free"}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      {/* 2. BIG VISUAL 1,142-UNIVERSITY OFFICIAL MERCH FINDER */}
      <section ref={merchFinderRef} className="space-y-5 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-black text-amber-700 uppercase tracking-wider">
              1,142 UNIVERSITIES
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-[#111111] tracking-tight">
              {isKo ? "내 대학 공식 굿즈 바로 찾기" : "Official Merch by University"}
            </h2>
          </div>

          {/* Big Clean Search Input */}
          <div className="relative w-full md:w-[400px]">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={uniQuery}
              onChange={(e) => setUniQuery(e.target.value)}
              placeholder={
                isKo
                  ? "대학명 입력 (Harvard, UCLA, 연세대...)"
                  : "Type any university (Harvard, UCLA...)"
              }
              className="w-full rounded-2xl border-2 border-[#18181B] bg-white pl-12 pr-4 py-3.5 text-sm sm:text-base font-black outline-none focus:ring-2 focus:ring-[#FDE047]"
            />
            {uniMatches.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl border-2 border-[#18181B] bg-white shadow-2xl divide-y divide-stone-100 max-h-64 overflow-y-auto">
                {uniMatches.map((u) => (
                  <button
                    key={u.slug}
                    type="button"
                    onClick={() => {
                      setSelectedUni({
                        nameEn: u.nameEn,
                        label: isKo ? u.nameKo : u.nameEn,
                      });
                      setUniQuery("");
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-[#FEF9C3] flex items-center justify-between text-sm font-black cursor-pointer"
                  >
                    <span>{isKo ? u.nameKo : u.nameEn}</span>
                    <span className="text-xs text-stone-400">{u.shortName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Clean Popular School Chips */}
        <div className="flex flex-wrap gap-2">
          {FEATURED_MERCH_SCHOOLS.map((s) => {
            const active = selectedUni.nameEn === s.nameEn;
            return (
              <button
                key={s.slug}
                type="button"
                onClick={() => setSelectedUni({ nameEn: s.nameEn, label: s.nameEn })}
                className={`rounded-full border-2 px-4 py-2 text-xs sm:text-sm font-black cursor-pointer transition ${
                  active
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        {/* 4 BIG VISUAL MERCH PHOTO CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {merchCards.map((card) => (
            <a
              key={card.type}
              href={buildAmazonSearchUrl(
                buildUniversityMerchQuery(selectedUni.nameEn, card.type),
                amazonCountry
              )}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() =>
                trackAmazonClick(
                  `merch_${card.type}_${selectedUni.nameEn.toLowerCase().replace(/\W+/g, "_").slice(0, 18)}`,
                  amazonCountry,
                  "/store",
                  lang
                )
              }
              className="group rounded-2xl overflow-hidden border-2 border-[#18181B] bg-white hover:shadow-[0_6px_0_#18181B] hover:-translate-y-1 transition flex flex-col"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={card.image}
                  alt={`${selectedUni.label} ${card.en}`}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
                <span className="absolute top-3 left-3 rounded-lg bg-[#18181B]/85 backdrop-blur text-[#FDE047] px-2.5 py-1 text-[10px] font-black uppercase">
                  {selectedUni.label}
                </span>
              </div>
              <div className="p-4 flex items-center justify-between gap-2">
                <div className="text-base sm:text-lg font-black text-[#111111] truncate">
                  {isKo ? card.ko : card.en}
                </div>
                <span className="w-8 h-8 rounded-full bg-stone-100 group-hover:bg-[#FDE047] flex items-center justify-center shrink-0 transition">
                  <ExternalLink className="w-4 h-4 text-[#111111]" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* 3. BIG 3-COLUMN VISUAL CURATED PRODUCT GRID */}
      <section ref={catalogRef} className="space-y-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-4xl font-black text-[#111111] tracking-tight">
            {isKo ? "합격생 · 신입생 베스트 컬렉션" : "Student Best-Sellers"}
          </h2>

          {/* Clean Big Category Pills */}
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`rounded-full border-2 px-4 py-2 text-xs sm:text-sm font-black cursor-pointer transition ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
                  }`}
                >
                  {isKo ? tab.ko : tab.en}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleItems.map((item) => {
            const title = pickTitle(item);
            const href = buildAmazonSearchUrl(getQuery(item), amazonCountry);
            const imgSrc = getAmazonItemImage(item.id);
            return (
              <a
                key={item.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={() => trackAmazonClick(item.id, amazonCountry, "/store", lang)}
                className="group rounded-3xl overflow-hidden border-2 border-[#18181B] bg-white hover:shadow-[0_8px_0_#18181B] hover:-translate-y-1 transition flex flex-col"
              >
                {/* Big Crisp Studio Photograph */}
                <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imgSrc}
                    alt={title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <span
                    className="ca-light-badge absolute top-3.5 left-3.5 rounded-lg border border-[#18181B] px-2.5 py-1 text-[11px] font-black text-[#111111] shadow-sm"
                    style={{ backgroundColor: item.accentBg }}
                  >
                    {item.badge}
                  </span>
                </div>

                {/* Minimal, Big, Scannable Card Body */}
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                  <h3 className="text-lg sm:text-xl font-black text-[#111111] leading-snug line-clamp-2 group-hover:underline">
                    {title}
                  </h3>

                  <div className="rounded-xl bg-[#18181B] group-hover:bg-[#FDE047] text-white group-hover:text-[#111111] px-4 py-3 text-sm font-black flex items-center justify-between transition">
                    <span>
                      {mp.flag} {isKo ? `${mp.label}에서 보기` : `Shop on ${mp.label}`}
                    </span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* 4. CLEAN MINIMAL DISCLOSURE & FOOTER BAR */}
      <section className="rounded-2xl border-2 border-stone-200 bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <p className="text-stone-500 font-semibold">
          As an Amazon Associate, CrossAdmit earns from qualifying purchases. Live prices &amp; availability on {mp.label}.
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/premium"
            className="rounded-xl bg-[#FDE047] border border-[#18181B] px-3.5 py-2 font-black text-[#111111]"
          >
            {isKo ? "3년 패스 ($9.90)" : "3-Year Pass ($9.90)"}
          </Link>
          <Link
            href="/raw"
            className="rounded-xl bg-[#18181B] px-3.5 py-2 font-black text-white inline-flex items-center gap-1"
          >
            <span>{isKo ? "합격 DB" : "Raw DB"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </main>
  );
}
