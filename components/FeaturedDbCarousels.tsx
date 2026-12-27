"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Shuffle } from "lucide-react";
import { useRouteLang } from "./usePageEffectiveLang";
import { formatUniversityName } from "@/lib/i18n";
import { pickLang, SITE_COPY } from "@/lib/siteTranslations";
import { getUi12, localizeAdmissionType, localizeStatus } from "@/lib/locales12";
import UniversityEmblem from "./UniversityEmblem";
import type { LiveWireRecord } from "@/app/api/livewire/route";
import type { ComputedComparison } from "@/lib/dataStore";
import type { PickerUniversity } from "@/lib/homeSnapshot";
import type { Lang } from "@/lib/types";

export type FeaturedTheme =
  | "all"
  | "popular"
  | "snu_med"
  | "twist_rej"
  | "multi4"
  | "scholarship"
  | "kr_regional";

const REGIONAL_KR_SLUGS = new Set([
  "pnu",
  "knu",
  "jnu",
  "cnu-daejeon",
  "jbnu",
  "cbnu",
  "gnu",
  "kangwon",
  "jejunu",
  "pknu",
  "yu",
  "kmu",
  "donga",
  "chosun",
  "wku",
  "ulsan-med",
  "hallym",
  "sch",
  "inje",
  "handong",
  "koreatech",
  "changwon-u",
  "snue",
  "ginue",
  "knue",
]);

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isSnuVsMed(r: LiveWireRecord): boolean {
  const hasSnu =
    r.registeredSlug === "snu" ||
    r.alsoAdmitted.some((a) => a.slug === "snu");
  if (!hasSnu) return false;
  const hay = `${r.major} ${r.review || ""}`.replace(
    /한의예과?|한의학과?|한의대|치의예과?|치의학과?|수의예과?|수의학과?/g,
    " "
  );
  return /(?<![한치수])(?:의예|의대|의학과)/.test(hay);
}

function isHighSpecTwist(r: LiveWireRecord): boolean {
  const hasRej = (r.rejectedSchools?.length || 0) >= 2 || r.status === "불합격";
  if (!hasRej) return false;
  const hasHighSpec =
    /3\.9|4\.0|내신\s*1\.[0-4]/.test(r.gpa || "") ||
    /15[2-9]\d|1600|\b3[456]\b|9[89]\./.test(r.testScore || "");
  return hasHighSpec && (r.review?.length || 0) >= 90;
}

function isKrRegional(r: LiveWireRecord): boolean {
  return (
    r.registeredRegion === "KR" &&
    Boolean(r.registeredSlug && REGIONAL_KR_SLUGS.has(r.registeredSlug))
  );
}

function getEditorialLabel(r: LiveWireRecord, lang: Lang): string {
  if (isSnuVsMed(r)) return pickLang(lang, SITE_COPY.featuredDb.tabSnuMed);
  if (r.status === "불합격")
    return pickLang(lang, { ko: "고스펙 불합격 사례", en: "Rejection Case", zh: "高分被拒案例", ja: "高スペック不合格", es: "Caso de Rechazo", pt: "Caso de Rejeição", vi: "Hồ sơ bị từ chối" });
  if (isHighSpecTwist(r))
    return pickLang(lang, { ko: "합격·불합격 반전", en: "Split Decision", zh: "录拒反转", ja: "合否逆転", es: "Decisión Dividida", pt: "Decisão Dividida", vi: "Kết quả bất ngờ" });
  if (r.scholarship) return pickLang(lang, SITE_COPY.featuredDb.tabScholarship);
  if (r.offerCount >= 4) return `${r.offerCount} ${pickLang(lang, SITE_COPY.featuredDb.offersSuffix)}`;
  if (isKrRegional(r)) return pickLang(lang, SITE_COPY.featuredDb.tabKrRegional);
  return pickLang(lang, { ko: "복수합격 선택", en: "Cross-Admit", zh: "双录取选择", ja: "複数合格選択", es: "Doble Admisión", pt: "Dupla Aprovação", vi: "Đậu nhiều trường" });
}

function buildSpotlightDeck(records: LiveWireRecord[], randomize = true): LiveWireRecord[] {
  if (records.length === 0) return [];
  const order = <T,>(arr: T[]) => (randomize ? shuffleArray(arr) : arr);
  const rich = records.filter((r) => (r.review?.length || 0) >= 70);
  const snuMed = order(rich.filter(isSnuVsMed)).slice(0, 4);
  const twists = order(rich.filter((r) => !isSnuVsMed(r) && isHighSpecTwist(r))).slice(0, 4);
  const multi = order(rich.filter((r) => r.offerCount >= 3 && Boolean(r.gpa || r.testScore))).slice(0, 4);
  const regional = order(rich.filter((r) => isKrRegional(r) && r.offerCount >= 2)).slice(0, 3);
  const scholar = order(rich.filter((r) => Boolean(r.scholarship) && r.offerCount >= 2)).slice(0, 3);

  const seen = new Set<string>();
  const combined: LiveWireRecord[] = [];
  const buckets = [snuMed, twists, multi, regional, scholar];
  for (let round = 0; round < 4; round++) {
    for (const b of buckets) {
      const item = b[round];
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
      }
    }
  }
  if (combined.length < 8) {
    for (const item of rich) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        combined.push(item);
        if (combined.length >= 16) break;
      }
    }
  }
  return combined.slice(0, 16);
}

function formatSpecLine(r: LiveWireRecord): string {
  const parts: string[] = [];
  if (r.gpa) parts.push(r.gpa.startsWith("내신") ? r.gpa : `GPA ${r.gpa}`);
  if (r.testScore) parts.push(r.testScore);
  if (r.scholarship) parts.push(r.scholarship);
  return parts.slice(0, 2).join(" · ");
}

/**
 * 1. Top-Right Hero Side Carousel (rotates horizontally, pauses on hover, zero visual clutter)
 */
export function FeaturedHeroCarousel({
  records,
  loading,
}: {
  records: LiveWireRecord[];
  loading: boolean;
}) {
  const lang = useRouteLang();
  const isKo = lang === "ko";
  const ui = getUi12(lang);

  const [deck, setDeck] = useState<LiveWireRecord[]>(() =>
    buildSpotlightDeck(records, false)
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (records.length > 0) {
      setDeck(buildSpotlightDeck(records, true));
      setIndex(0);
    }
  }, [records]);

  useEffect(() => {
    if (paused || deck.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % deck.length);
    }, 6800);
    return () => clearInterval(timer);
  }, [paused, deck.length]);

  const handleReshuffle = () => {
    setDeck(buildSpotlightDeck(records));
    setIndex(0);
  };

  const handlePrev = () => {
    if (deck.length === 0) return;
    setIndex((prev) => (prev - 1 + deck.length) % deck.length);
  };

  const handleNext = () => {
    if (deck.length === 0) return;
    setIndex((prev) => (prev + 1) % deck.length);
  };

  if (loading || deck.length === 0) {
    return (
      <aside className="nb-box bg-white p-6 flex flex-col justify-between min-h-[380px]">
        <div className="space-y-3 animate-pulse">
          <div className="h-3 w-28 bg-stone-200 rounded" />
          <div className="h-6 w-48 bg-stone-200 rounded" />
          <div className="h-24 w-full bg-stone-100 rounded-xl" />
          <div className="h-20 w-full bg-stone-100 rounded-xl" />
        </div>
        <div className="text-xs font-semibold text-stone-400">
          {ui.common.loading}
        </div>
      </aside>
    );
  }

  return (
    <aside
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="nb-box bg-white flex flex-col justify-between overflow-hidden"
    >
      {/* Top hairline header + controls */}
      <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between gap-2 bg-[#FAFAF9]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-black tracking-wider uppercase text-[#111111]">
            {isKo ? "FEATURED 기록" : "FEATURED RECORD"}
          </span>
          <span className="text-[11px] font-bold text-stone-400 tabular">
            {String(index + 1).padStart(2, "0")} / {String(deck.length).padStart(2, "0")}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleReshuffle}
            title={isKo ? "랜덤 새로뽑기" : "Shuffle"}
            className="rounded-md border border-stone-200 hover:border-[#18181B] bg-white p-1.5 text-stone-600 hover:text-[#111111] cursor-pointer transition"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous featured record"
            className="rounded-md border border-stone-200 hover:border-[#18181B] bg-white p-1.5 text-stone-600 hover:text-[#111111] cursor-pointer transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next featured record"
            className="rounded-md border border-stone-200 hover:border-[#18181B] bg-white p-1.5 text-stone-600 hover:text-[#111111] cursor-pointer transition"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Horizontal sliding viewport */}
      <div className="overflow-hidden flex-1 flex flex-col">
        <div
          className="flex transition-transform duration-500 ease-out flex-1"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {deck.map((r) => {
            const schoolName = r.registeredNameLocalized
              ? formatUniversityName(r.registeredNameLocalized, lang, r.registeredRegion)
              : r.registeredUniversity;
            const specLine = formatSpecLine(r);
            const label = getEditorialLabel(r, lang);
            const statusText = localizeStatus(r.status, lang);

            return (
              <div
                key={r.id}
                className="w-full shrink-0 p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  {/* Clean editorial kicker */}
                  <div className="flex items-center justify-between text-[11px] font-bold text-stone-500">
                    <span className="text-[#111111] border-b-2 border-[#FDE047] pb-0.5 font-black">
                      {label}
                    </span>
                    <span className="tabular">
                      {r.year} · {localizeAdmissionType(r.admissionType, lang)}
                    </span>
                  </div>

                  {/* Primary School + Major */}
                  <div className="flex items-center gap-3">
                    <UniversityEmblem
                      shortName={r.registeredShort}
                      color={r.registeredColor}
                      logoUrl={r.registeredLogoUrl}
                      countryCode={r.registeredCountryCode}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                            r.status === "불합격"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-stone-100 text-[#111111] border border-stone-200"
                          }`}
                        >
                          {statusText}
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-black tracking-tight text-[#111111] truncate mt-0.5">
                        {schoolName}
                      </h3>
                      <p className="text-xs font-semibold text-stone-500 truncate">{r.major}</p>
                    </div>
                  </div>

                  {/* Specs */}
                  {specLine && (
                    <div className="text-xs font-bold text-stone-700 bg-[#FAFAF9] border border-stone-200 rounded-lg px-3 py-2 tabular truncate">
                      {specLine}
                    </div>
                  )}

                  {/* Declined & Rejected compact rows */}
                  {(r.alsoAdmitted.length > 0 || (r.rejectedSchools?.length || 0) > 0) && (
                    <div className="space-y-1.5 text-[11px]">
                      {r.alsoAdmitted.length > 0 && (
                        <div className="flex items-baseline gap-2">
                          <span className="font-bold text-stone-400 shrink-0 w-12">
                            {ui.common.admitted}
                          </span>
                          <span className="font-bold text-stone-800 truncate">
                            {r.alsoAdmitted
                              .slice(0, 3)
                              .map((a) => a.shortName)
                              .join(", ")}
                            {r.alsoAdmitted.length > 3 ? ` +${r.alsoAdmitted.length - 3}` : ""}
                          </span>
                        </div>
                      )}
                      {(r.rejectedSchools?.length || 0) > 0 && (
                        <div className="flex items-baseline gap-2">
                          <span className="font-bold text-rose-500/80 shrink-0 w-12">
                            {ui.common.rejected}
                          </span>
                          <span className="font-semibold text-stone-600 truncate">
                            {r.rejectedSchools
                              .slice(0, 3)
                              .map((j) => j.shortName)
                              .join(", ")}
                            {r.rejectedSchools.length > 3
                              ? ` +${r.rejectedSchools.length - 3}`
                              : ""}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Real applicant quote */}
                  {r.review && (
                    <blockquote className="border-l-2 border-stone-300 pl-3 text-xs sm:text-[13px] text-stone-700 leading-relaxed line-clamp-5">
                      {r.review}
                    </blockquote>
                  )}
                </div>

                {/* Clean footer links */}
                <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
                  <Link
                    href={r.detailHref}
                    className="font-black text-[#111111] hover:underline inline-flex items-center gap-1"
                  >
                    <span>{ui.raw.viewFullRecord}</span>
                  </Link>
                  <Link
                    href={
                      r.registeredSlug
                        ? `/match?school=${encodeURIComponent(r.registeredSlug)}`
                        : "/match"
                    }
                    className="font-semibold text-stone-500 hover:text-[#111111] transition"
                  >
                    {ui.lounge.matchCardCta}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Up-Next compact queue (3 clickable records so the Featured DB box is dense & scannable) */}
      {deck.length > 1 && (
        <div className="border-t border-stone-200 divide-y divide-stone-100 bg-white">
          <div className="px-4 py-1.5 bg-[#FAFAF9] text-[10px] font-black tracking-wider uppercase text-stone-400">
            {isKo ? "다음 추천 기록" : "UP NEXT"}
          </div>
          {[1, 2, 3].map((offset) => {
            const targetIdx = (index + offset) % deck.length;
            const item = deck[targetIdx];
            if (!item) return null;
            const nm = item.registeredNameLocalized
              ? formatUniversityName(item.registeredNameLocalized, lang, item.registeredRegion)
              : item.registeredUniversity;
            return (
              <button
                key={`${item.id}-${offset}`}
                type="button"
                onClick={() => setIndex(targetIdx)}
                className="w-full text-left px-4 py-2 hover:bg-[#FAFAF9] transition flex items-center gap-2.5 cursor-pointer group"
              >
                <UniversityEmblem
                  shortName={item.registeredShort}
                  color={item.registeredColor}
                  logoUrl={item.registeredLogoUrl}
                  countryCode={item.registeredCountryCode}
                  size="xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black text-[#111111] truncate group-hover:underline">
                    {nm}
                  </div>
                  <div className="text-[10px] font-semibold text-stone-500 truncate">
                    {item.major} · {item.year}
                  </div>
                </div>
                <span className="text-[10px] font-bold text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded shrink-0">
                  {getEditorialLabel(item, lang)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal dot indicators */}
      <div className="px-5 py-2.5 border-t border-stone-200 flex items-center justify-between bg-[#FAFAF9]">
        <div className="flex items-center gap-1">
          {deck.slice(0, 10).map((item, i) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Slide ${i + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                index % 10 === i ? "w-5 bg-[#18181B]" : "w-1.5 bg-stone-300 hover:bg-stone-400"
              }`}
            />
          ))}
        </div>
        <span className="text-[10px] font-semibold text-stone-400">
          {paused
            ? isKo
              ? "일시정지"
              : "Paused"
            : isKo
            ? "자동 전환"
            : "Auto"}
        </span>
      </div>
    </aside>
  );
}

/**
 * 1-B. Dense Editorial Key Matchups Panel below Hero Carousel (packed top-to-bottom, zero dead whitespace)
 */
export function HeroSideDigest({
  comparisons,
  universities = [],
  totalRawCount,
}: {
  comparisons: ComputedComparison[];
  universities?: PickerUniversity[];
  totalRawCount: number;
}) {
  const lang = useRouteLang();
  const isKo = lang === "ko";
  const ui = getUi12(lang);

  const uniBySlug = useMemo(
    () => new Map(universities.map((u) => [u.slug, u])),
    [universities]
  );

  const topPicks = useMemo(() => {
    const preferredIds = isKo
      ? [
          "med-vs-snu",
          "snu-vs-yonsei",
          "yonsei-vs-korea",
          "kaist-vs-snu",
          "pharm-vs-snu",
          "harvard-vs-stanford",
          "oxford-vs-cambridge",
          "ucla-vs-usc",
          "utokyo-vs-kyoto",
        ]
      : [
          "harvard-vs-stanford",
          "oxford-vs-cambridge",
          "uc-berkeley-vs-ucla",
          "mit-vs-stanford",
          "ucla-vs-usc",
          "med-vs-snu",
          "snu-vs-yonsei",
          "utokyo-vs-kyoto",
          "tsinghua-vs-peking",
        ];
    const byId = new Map(comparisons.map((c) => [c.id, c]));
    const picked: ComputedComparison[] = [];
    for (const id of preferredIds) {
      const found = byId.get(id);
      if (found && picked.length < 8) picked.push(found);
    }
    if (picked.length < 8) {
      for (const c of comparisons) {
        if (!picked.some((p) => p.id === c.id) && picked.length < 8) picked.push(c);
      }
    }
    return picked;
  }, [comparisons, isKo]);

  return (
    <div className="nb-box bg-white flex flex-col flex-1 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-stone-200 flex items-center justify-between bg-[#FAFAF9]">
        <span className="text-[11px] font-black tracking-wider uppercase text-[#111111]">
          {isKo ? "실시간 주요 VS TOP 8" : "KEY MATCHUPS TOP 8"}
        </span>
        <Link
          href="/raw"
          className="text-[11px] font-bold text-stone-500 hover:text-[#111111] tabular transition"
        >
          {totalRawCount.toLocaleString()}{getUi12(lang).common.records} →
        </Link>
      </div>

      <div className="divide-y divide-stone-100 flex-1 flex flex-col">
        {topPicks.map((c) => {
          const href = c.slug1 && c.slug2 ? `/vs/${c.slug1}-vs-${c.slug2}` : `/crossadmit/${c.id}`;
          const u1 = c.slug1 ? uniBySlug.get(c.slug1) : undefined;
          const u2 = c.slug2 ? uniBySlug.get(c.slug2) : undefined;
          return (
            <Link
              key={c.id}
              href={href}
              className="flex-1 flex flex-col justify-center px-4 py-2 hover:bg-[#FAFAF9] transition group"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-black text-[#111111]">
                <span className="flex items-center gap-1.5 min-w-0">
                  {u1 && (
                    <UniversityEmblem
                      shortName={u1.shortName}
                      color={u1.color}
                      logoUrl={u1.logoUrl}
                      size="xs"
                      className="!w-5 !h-5 !p-0.5"
                    />
                  )}
                  <span className="truncate group-hover:underline">
                    {c.short1} vs {c.short2}
                  </span>
                  {u2 && (
                    <UniversityEmblem
                      shortName={u2.shortName}
                      color={u2.color}
                      logoUrl={u2.logoUrl}
                      size="xs"
                      className="!w-5 !h-5 !p-0.5"
                    />
                  )}
                </span>
                <span className="text-[11px] font-black text-stone-700 tabular shrink-0">
                  {c.percentage1.toFixed(1)}% : {c.percentage2.toFixed(1)}%
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-stone-200 overflow-hidden flex">
                  <div
                    className="h-full bg-[#18181B]"
                    style={{ width: `${c.percentage1}%` }}
                  />
                  <div
                    className="h-full bg-[#FDE047]"
                    style={{ width: `${c.percentage2}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold text-stone-400 tabular shrink-0">
                  n={c.totalAdmitted.toLocaleString()}
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <Link
        href="/match"
        className="px-4 py-3 border-t border-stone-200 bg-[#FAFAF9] hover:bg-[#FEF9C3]/60 transition flex items-center justify-between gap-3 group"
      >
        <div className="min-w-0">
          <div className="text-xs font-black text-[#111111]">
            {getUi12(lang).lounge.matchCardTitle}
          </div>
          <div className="text-[11px] font-medium text-stone-500 truncate">
            {getUi12(lang).lounge.matchCardDesc}
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-stone-500 group-hover:text-[#111111] group-hover:translate-x-0.5 transition shrink-0" />
      </Link>
    </div>
  );
}

/**
 * 2. Calm Editorial Featured DB Grid (Static 3x2 grid — ZERO horizontal scroll!)
 * Theme tabs + random shuffle + prominent "전체 합격 DB 보기" CTA
 */
export function FeaturedDbShelf({
  records,
  totalCount,
}: {
  records: LiveWireRecord[];
  totalCount: number;
}) {
  const lang = useRouteLang();
  const isKo = lang === "ko";
  const ui = getUi12(lang);

  const [theme, setTheme] = useState<FeaturedTheme>("all");
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [livePopular, setLivePopular] = useState<LiveWireRecord[]>([]);

  // Hydration-safe random shuffle + live Admin-Picked Popular DB fetch on mount
  useEffect(() => {
    setShuffleSeed(1 + Math.floor(Math.random() * 99_999));
    fetch("/api/livewire?mode=query&sort=popular&limit=6")
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && Array.isArray(j.records) && j.records.length > 0) {
          setLivePopular(j.records);
        }
      })
      .catch(() => {});
  }, []);

  const tabs: Array<{ key: FeaturedTheme; label: string }> = [
    { key: "all", label: pickLang(lang, SITE_COPY.featuredDb.tabAll) },
    { key: "popular", label: isKo ? "🔥 인기 DB (추천·좋아요)" : "🔥 Popular DB" },
    { key: "snu_med", label: pickLang(lang, SITE_COPY.featuredDb.tabSnuMed) },
    { key: "twist_rej", label: pickLang(lang, SITE_COPY.featuredDb.tabTwist) },
    { key: "multi4", label: pickLang(lang, SITE_COPY.featuredDb.tabMulti4) },
    { key: "scholarship", label: pickLang(lang, SITE_COPY.featuredDb.tabScholarship) },
    { key: "kr_regional", label: pickLang(lang, SITE_COPY.featuredDb.tabKrRegional) },
  ];

  const items = useMemo(() => {
    void shuffleSeed;
    if (theme === "popular" && livePopular.length > 0) {
      return livePopular.slice(0, 6);
    }
    if (records.length === 0) return [];
    const rich = records.filter((r) => (r.review?.length || 0) >= 60);
    let pool: LiveWireRecord[] = [];

    if (theme === "all") {
      // Pin any Admin-Picked Popular DB records first on Home, then fresh random spotlight deck!
      const adminPicked = livePopular.filter((r) => r.isPopularPick);
      const spotlight = buildSpotlightDeck(records, shuffleSeed > 0);
      const seen = new Set(adminPicked.map((r) => r.id));
      pool = [...adminPicked, ...spotlight.filter((r) => !seen.has(r.id))];
    } else if (theme === "popular") {
      pool = buildSpotlightDeck(records, false);
    } else if (theme === "snu_med") {
      pool = shuffleSeed > 0 ? shuffleArray(rich.filter(isSnuVsMed)) : rich.filter(isSnuVsMed);
    } else if (theme === "twist_rej") {
      pool = shuffleSeed > 0 ? shuffleArray(rich.filter(isHighSpecTwist)) : rich.filter(isHighSpecTwist);
    } else if (theme === "multi4") {
      pool = shuffleSeed > 0 ? shuffleArray(rich.filter((r) => r.offerCount >= 4)) : rich.filter((r) => r.offerCount >= 4);
    } else if (theme === "scholarship") {
      pool = shuffleSeed > 0 ? shuffleArray(rich.filter((r) => Boolean(r.scholarship))) : rich.filter((r) => Boolean(r.scholarship));
    } else if (theme === "kr_regional") {
      pool = shuffleSeed > 0 ? shuffleArray(rich.filter(isKrRegional)) : rich.filter(isKrRegional);
    }

    if (pool.length === 0) pool = buildSpotlightDeck(records, false);
    return pool.slice(0, 6);
  }, [records, theme, shuffleSeed, livePopular]);

  if (records.length === 0) return null;

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <span className="text-[11px] font-black text-stone-500 uppercase tracking-wider">
            FEATURED ADMISSIONS DB · {totalCount.toLocaleString()} RECORDS
          </span>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111]">
            {pickLang(lang, SITE_COPY.home.featuredTitle)}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-stone-500">
            {pickLang(lang, SITE_COPY.home.featuredDesc)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShuffleSeed((s) => s + 1)}
            className="rounded-lg border border-stone-300 hover:border-[#18181B] bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:text-[#111111] inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{pickLang(lang, SITE_COPY.home.shuffleBtn)}</span>
          </button>
          <Link
            href="/raw?sort=popular"
            className="rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] px-3 py-2 text-xs font-black text-[#111111] inline-flex items-center gap-1 transition"
          >
            <span>{isKo ? "🔥 인기 DB" : "🔥 Popular DB"}</span>
          </Link>
          <Link
            href="/raw"
            className="nb-btn bg-[#18181B] text-[#FDE047] px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
          >
            <span>
              {pickLang(lang, SITE_COPY.home.viewAllRaw)} ({totalCount.toLocaleString()})
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Clean wrapping theme tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {tabs.map((tab) => {
          const active = theme === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTheme(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold border cursor-pointer transition ${
                active
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B] font-black"
                  : "bg-white text-stone-600 border-stone-200 hover:border-stone-400 hover:text-[#111111]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Clean Static 3x2 Card Grid (Zero Horizontal Scroll) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((r) => {
          const schoolName = r.registeredNameLocalized
            ? formatUniversityName(r.registeredNameLocalized, lang, r.registeredRegion)
            : r.registeredUniversity;
          const specLine = formatSpecLine(r);

          return (
            <Link
              key={r.id}
              href={r.detailHref}
              className="rounded-2xl border-2 border-stone-200 hover:border-[#18181B] hover:shadow-[0_6px_0_#18181B] hover:-translate-y-0.5 bg-white p-5 flex flex-col justify-between gap-4 transition group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-stone-400">
                  <span className="text-[#111111] bg-[#FEF9C3] border border-[#18181B]/20 px-2 py-0.5 rounded font-black">
                    {getEditorialLabel(r, lang)}
                  </span>
                  <span className="tabular">
                    {r.year} · {r.registeredCountryCode}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <UniversityEmblem
                    shortName={r.registeredShort}
                    color={r.registeredColor}
                    logoUrl={r.registeredLogoUrl}
                    countryCode={r.registeredCountryCode}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="text-base font-black text-[#111111] truncate group-hover:underline">
                      {schoolName}
                    </div>
                    <div className="text-xs font-semibold text-stone-500 truncate">
                      {r.major} · {r.admissionType}
                    </div>
                  </div>
                </div>

                {specLine && (
                  <div className="text-xs font-bold text-stone-700 bg-[#FAFAF9] border border-stone-200 rounded-lg px-3 py-2 tabular truncate">
                    {specLine}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                  {r.alsoAdmitted.slice(0, 2).map((a, i) => (
                    <span
                      key={`a-${i}`}
                      className="rounded-md bg-stone-100 border border-stone-200 px-2 py-0.5 text-stone-700"
                    >
                      {pickLang(lang, SITE_COPY.featuredDb.admShort)} {a.shortName}
                    </span>
                  ))}
                  {r.alsoAdmitted.length > 2 && (
                    <span className="text-stone-400 px-1 py-0.5">
                      +{r.alsoAdmitted.length - 2}
                    </span>
                  )}
                  {(r.rejectedSchools || []).slice(0, 2).map((j, i) => (
                    <span
                      key={`j-${i}`}
                      className="rounded-md bg-rose-50/70 border border-rose-200/80 px-2 py-0.5 text-rose-700"
                    >
                      {pickLang(lang, SITE_COPY.featuredDb.rejShort)} {j.shortName}
                    </span>
                  ))}
                </div>

                {r.review && (
                  <p className="text-xs text-stone-600 leading-relaxed line-clamp-3">
                    {r.review}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-bold text-stone-500">
                <span>
                  {r.offerCount >= 2
                    ? `${r.offerCount} ${pickLang(lang, SITE_COPY.featuredDb.offersSuffix)}`
                    : r.status === "등록"
                    ? pickLang(lang, { ko: "최종 등록", en: "Enrolled", ja: "進学確定", zh: "已入读", es: "Matriculado", fr: "Inscrit", de: "Eingeschrieben", pt: "Matriculado", vi: "Đã nhập học" })
                    : r.status === "불합격"
                    ? pickLang(lang, { ko: "불합격", en: "Rejected", ja: "不合格", zh: "被拒", es: "Rechazado", fr: "Refusé", de: "Abgelehnt", pt: "Rejeitado", vi: "Từ chối" })
                    : r.status === "대기"
                    ? pickLang(lang, { ko: "대기", en: "Waitlisted", ja: "補欠", zh: "候补", es: "Lista de espera", fr: "Liste d'attente", de: "Warteliste", pt: "Lista de espera", vi: "Danh sách chờ" })
                    : pickLang(lang, { ko: "합격", en: "Admitted", ja: "合格", zh: "录取", es: "Admitido", fr: "Admis", de: "Zugelassen", pt: "Aprovado", vi: "Trúng tuyển" })}
                </span>
                <span className="text-[#111111] font-black inline-flex items-center gap-1">
                  {pickLang(lang, SITE_COPY.featuredDb.readRecord)}
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
