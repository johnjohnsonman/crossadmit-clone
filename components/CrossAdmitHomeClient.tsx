"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Map as MapIcon,
  Search,
  ArrowRight,
  Database,
  Building2,
  Award,
  Trophy,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "./AppContext";
import { pickText, formatUniversityName, formatShortLabel } from "@/lib/i18n";
import InteractiveVsHero from "./InteractiveVsHero";
import { FeaturedHeroCarousel, FeaturedDbShelf, HeroSideDigest } from "./FeaturedDbCarousels";
import UniversityEmblem from "./UniversityEmblem";
import type { ComputedComparison } from "@/lib/dataStore";
import type { HomeSsrSnapshot, PickerUniversity } from "@/lib/homeSnapshot";
import type { WorldRegion } from "@/lib/types";
import type { LiveWireRecord } from "@/app/api/livewire/route";
import type { HomeRegion } from "@/app/api/geo/route";

const HOME_REGIONS: Array<{
  id: HomeRegion;
  flag: string;
  labelKo: string;
  labelEn: string;
}> = [
  { id: "KR", flag: "🇰🇷", labelKo: "한국", labelEn: "Korea" },
  { id: "US", flag: "🇺🇸", labelKo: "미국·캐나다", labelEn: "US / CA" },
  { id: "JP", flag: "🇯🇵", labelKo: "일본", labelEn: "Japan" },
  { id: "CN", flag: "🇨🇳", labelKo: "중국", labelEn: "China" },
  { id: "UK", flag: "🇬🇧", labelKo: "영국", labelEn: "UK" },
  { id: "IN", flag: "🇮🇳", labelKo: "인도", labelEn: "India" },
  { id: "LATAM", flag: "🌎", labelKo: "남미", labelEn: "LatAm" },
  { id: "MEA", flag: "🌍", labelKo: "중동·아프리카", labelEn: "Middle East & Africa" },
  { id: "ASIA", flag: "🌏", labelKo: "아시아·태평양", labelEn: "Asia-Pacific" },
  { id: "EU", flag: "🇪🇺", labelKo: "유럽", labelEn: "Europe" },
  { id: "ALL", flag: "🌐", labelKo: "글로벌 전체", labelEn: "All Global" },
];

const VALID_HOME_REGIONS = new Set<string>(HOME_REGIONS.map((r) => r.id));

function regionMatches(uniRegion: WorldRegion | undefined, selected: HomeRegion): boolean {
  if (selected === "ALL") return true;
  if (!uniRegion) return false;
  if (selected === "US") return uniRegion === "US" || uniRegion === "CA";
  if (selected === "ASIA") return uniRegion === "ASIA" || uniRegion === "AU";
  return uniRegion === selected;
}

type CompactUniversity = PickerUniversity;

function buildRecentMix(allRecs: LiveWireRecord[]): LiveWireRecord[] {
  const multi = allRecs.filter((r) => r.offerCount >= 2);
  const kr = multi.filter((r) => r.registeredRegion === "KR").slice(0, 4);
  const gl = multi.filter((r) => r.registeredRegion !== "KR").slice(0, 4);
  const mixed: LiveWireRecord[] = [];
  for (let i = 0; i < 4; i++) {
    if (kr[i]) mixed.push(kr[i]);
    if (gl[i]) mixed.push(gl[i]);
  }
  return mixed;
}

const REGION_FLAG: Record<string, string> = {
  KR: "🇰🇷",
  US: "🇺🇸",
  UK: "🇬🇧",
  CA: "🇨🇦",
  JP: "🇯🇵",
  CN: "🇨🇳",
  ASIA: "🌏",
  EU: "🇪🇺",
  AU: "🇦🇺",
  IN: "🇮🇳",
  LATAM: "🌎",
  MEA: "🌍",
};

export default function CrossAdmitHomeClient({
  initialSnapshot,
}: {
  initialSnapshot?: HomeSsrSnapshot;
}) {
  const { lang, verifiedOnly, toggleVerifiedOnly, t } = useApp();
  const [comparisons, setComparisons] = useState<ComputedComparison[]>(
    () => initialSnapshot?.comparisons || []
  );
  const [universities, setUniversities] = useState<CompactUniversity[]>(
    () => initialSnapshot?.universities || []
  );
  const [allRawRecords, setAllRawRecords] = useState<LiveWireRecord[]>(
    () => initialSnapshot?.featuredRecords || []
  );
  const [recentRaw, setRecentRaw] = useState<LiveWireRecord[]>(() =>
    initialSnapshot ? buildRecentMix(initialSnapshot.featuredRecords) : []
  );
  const [totalRawCount, setTotalRawCount] = useState<number>(
    () => initialSnapshot?.totalRawCount || 9093
  );
  const [category, setCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showAllVs, setShowAllVs] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(() => !initialSnapshot);
  const [selectedRegion, setSelectedRegion] = useState<HomeRegion>(() =>
    lang === "ko" ? "KR" : "ALL"
  );
  const [autoGeoCountry, setAutoGeoCountry] = useState<string | null>(null);

  // Initialize Region from URL (?region=...) -> saved user preference -> Vercel Geo IP auto-detection
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const paramReg = (params.get("region") || "").toUpperCase();
    if (VALID_HOME_REGIONS.has(paramReg)) {
      setSelectedRegion(paramReg as HomeRegion);
      return;
    }
    const saved = window.localStorage.getItem("crossadmit_home_region");
    if (saved && VALID_HOME_REGIONS.has(saved)) {
      setSelectedRegion(saved as HomeRegion);
      return;
    }
    // Auto-detect visitor country via Vercel edge header (/api/geo)
    fetch("/api/geo")
      .then((r) => r.json())
      .then((geo) => {
        const reg = geo?.region as HomeRegion | undefined;
        const cc = geo?.countryCode as string | null;
        if (cc) setAutoGeoCountry(cc);
        if (reg && VALID_HOME_REGIONS.has(reg) && reg !== "ALL") {
          // If Korean visitor on /, stays KR; if overseas visitor on /en or non-KR IP, auto-tailor!
          if (lang !== "ko" || reg !== "KR") {
            setSelectedRegion(reg);
          }
        }
      })
      .catch(() => {});
  }, [lang]);

  const handleSelectRegion = (reg: HomeRegion) => {
    setSelectedRegion(reg);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("crossadmit_home_region", reg);
      const url = new URL(window.location.href);
      if (reg === "ALL") url.searchParams.delete("region");
      else url.searchParams.set("region", reg);
      window.history.replaceState({}, "", url.toString());
    }
  };

  useEffect(() => {
    // If SSR snapshot already populated everything and user hasn't toggled verifiedOnly, skip redundant initial fetch!
    if (initialSnapshot && !verifiedOnly) {
      setComparisons(initialSnapshot.comparisons);
      setLoading(false);
      return;
    }

    let active = true;
    const load = async () => {
      try {
        if (initialSnapshot && verifiedOnly) {
          // Only refetch verified comparisons (~18 KB) when user toggles verifiedOnly
          const caRes = await fetch("/api/crossadmit?verified=true");
          const caJson = await caRes.json();
          if (!active) return;
          if (caJson.success) setComparisons(caJson.comparisons || []);
          return;
        }
        // Fallback when rendered without SSR snapshot: use lightweight endpoints (~250 KB total instead of 27 MB!)
        const [caRes, uniRes, rawRes] = await Promise.all([
          fetch(`/api/crossadmit?verified=${verifiedOnly ? "true" : "false"}`),
          fetch("/api/universities?mode=picker&includeTracks=true"),
          fetch("/api/livewire?mode=featured"),
        ]);
        const caJson = await caRes.json();
        const uniJson = await uniRes.json();
        const rawJson = await rawRes.json();
        if (!active) return;
        if (caJson.success) setComparisons(caJson.comparisons || []);
        if (uniJson.success) setUniversities(uniJson.universities || []);
        if (rawJson.success) {
          const allRecs: LiveWireRecord[] = rawJson.records || [];
          setAllRawRecords(allRecs);
          setTotalRawCount(rawJson.summary?.total || rawJson.stats?.ALL || allRecs.length || 9093);
          setRecentRaw(buildRecentMix(allRecs));
        }
      } catch (err) {
        console.error("[Home] Load error:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [verifiedOnly, initialSnapshot]);

  const uniBySlug = useMemo(
    () => new Map(universities.map((u) => [u.slug, u])),
    [universities]
  );

  // Scope featured records & comparisons to the selected Country/Region (with graceful global fallback)
  const regionRecords = useMemo(() => {
    if (selectedRegion === "ALL") return allRawRecords;
    const matched = allRawRecords.filter(
      (r) =>
        regionMatches(r.registeredRegion, selectedRegion) ||
        r.alsoAdmitted.some((a) => regionMatches(a.region, selectedRegion))
    );
    return matched.length >= 2 ? matched : allRawRecords;
  }, [allRawRecords, selectedRegion]);

  const regionRecentRaw = useMemo(() => {
    if (selectedRegion === "ALL") return recentRaw;
    const matched = regionRecords.filter((r) => r.offerCount >= 2).slice(0, 8);
    return matched.length >= 2 ? matched : recentRaw;
  }, [regionRecords, recentRaw, selectedRegion]);

  const regionComparisons = useMemo(() => {
    if (selectedRegion === "ALL") return comparisons;
    const inRegion: ComputedComparison[] = [];
    const rest: ComputedComparison[] = [];
    for (const c of comparisons) {
      const r1 = c.slug1 ? uniBySlug.get(c.slug1)?.region : undefined;
      const r2 = c.slug2 ? uniBySlug.get(c.slug2)?.region : undefined;
      if (regionMatches(r1, selectedRegion) || regionMatches(r2, selectedRegion)) {
        inRegion.push(c);
      } else {
        rest.push(c);
      }
    }
    return inRegion.length >= 2 ? [...inRegion, ...rest] : comparisons;
  }, [comparisons, selectedRegion, uniBySlug]);

  const filteredComparisons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return regionComparisons.filter((c) => {
      if (!c.isCurated && (c.percentage1 === 100 || c.percentage2 === 100)) return false;
      if (category !== "all" && c.category !== category) return false;
      if (!q) return true;
      return (
        c.university1.toLowerCase().includes(q) ||
        c.university2.toLowerCase().includes(q) ||
        c.title.ko.toLowerCase().includes(q) ||
        c.title.en.toLowerCase().includes(q) ||
        c.title.zh.toLowerCase().includes(q) ||
        c.title.ja.toLowerCase().includes(q) ||
        c.tag.toLowerCase().includes(q)
      );
    });
  }, [regionComparisons, category, searchQuery]);

  const visibleComparisons = showAllVs
    ? filteredComparisons
    : filteredComparisons.slice(0, 12);

  const catKeys = ["all", "medical", "global", "koreaStudy", "rival", "contract"] as const;
  const activeRegionMeta = HOME_REGIONS.find((r) => r.id === selectedRegion) || HOME_REGIONS[0];

  return (
    <main className="max-w-7xl mx-auto px-4 py-5 sm:py-7 space-y-8 sm:space-y-10">
      {/* 0. INDEPENDENT COUNTRY / REGION SWITCHER (Separated from Language) */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border-2 border-[#18181B] rounded-xl px-3.5 py-2.5 shadow-[3px_3px_0px_0px_#18181B]">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <span className="shrink-0 text-[11px] font-black uppercase tracking-wider text-stone-500 pr-1 border-r border-stone-200">
            {lang === "ko" ? "국가·권역" : "Region"}
          </span>
          {HOME_REGIONS.map((r) => {
            const active = selectedRegion === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleSelectRegion(r.id)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black transition cursor-pointer border ${
                  active
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-[#FEF9C3] hover:text-[#111111]"
                }`}
              >
                <span>{r.flag}</span>
                <span>{lang === "ko" ? r.labelKo : r.labelEn}</span>
              </button>
            );
          })}
        </div>
        <div className="shrink-0 hidden lg:flex items-center gap-1.5 text-[11px] font-bold text-stone-500">
          <span>
            {lang === "ko"
              ? `${activeRegionMeta.flag} ${activeRegionMeta.labelKo} 중심 보기`
              : `${activeRegionMeta.flag} Viewing ${activeRegionMeta.labelEn}`}
          </span>
          {autoGeoCountry && (
            <span className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 font-black text-[10px]">
              GEO:{autoGeoCountry}
            </span>
          )}
        </div>
      </section>

      {/* 1. CORE HERO: Interactive VS Comparator (Left) + Calm Editorial Random Featured Carousel (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 flex flex-col">
          <InteractiveVsHero
            universities={universities}
            compact
            selectedRegion={selectedRegion}
          />
        </div>
        <div className="xl:col-span-4 flex flex-col gap-4">
          <FeaturedHeroCarousel records={regionRecords} loading={loading} />
          <HeroSideDigest
            comparisons={regionComparisons}
            universities={universities}
            totalRawCount={totalRawCount}
          />
        </div>
      </div>

      {/* 2. FEATURED DB HORIZONTAL CAROUSEL (Curated / Random Shuffled Real Decisions) */}
      <FeaturedDbShelf records={regionRecords} totalCount={totalRawCount} />

      {/* 3. CORE PRODUCT: Focused CrossAdmit VS Grid */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <span className="text-[11px] font-black text-stone-500 uppercase tracking-wider">
              {t.home.vsSectionKicker}
            </span>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              {t.home.vsSectionTitle}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full border-2 border-[#111111] bg-white pl-8 pr-3 py-1.5 text-xs font-bold focus:outline-none focus:bg-[#FEF9C3]"
              />
            </div>
            <button
              type="button"
              onClick={toggleVerifiedOnly}
              className={`nb-btn px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                verifiedOnly ? "bg-[#FDE047] text-[#111111]" : "bg-white text-stone-700"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{verifiedOnly ? t.home.verifiedOnlyBtn : t.home.allSamplesBtn}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {catKeys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setCategory(key);
                setShowAllVs(false);
              }}
              className={`nb-btn px-3 py-1.5 text-xs font-black cursor-pointer ${
                category === key ? "bg-[#111111] text-[#FDE047]" : "bg-white text-[#111111]"
              }`}
            >
              {t.cats[key]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleComparisons.map((c) => {
            const u1 = c.slug1 ? uniBySlug.get(c.slug1) : undefined;
            const u2 = c.slug2 ? uniBySlug.get(c.slug2) : undefined;
            const targetHref =
              c.slug1 && c.slug2 ? `/vs/${c.slug1}-vs-${c.slug2}` : `/crossadmit/${c.id}`;
            const short1Display =
              u1 && (lang === "zh" || lang === "ja")
                ? formatUniversityName(u1.name, lang, u1.countryCode)
                : formatShortLabel(c.short1, lang);
            const short2Display =
              u2 && (lang === "zh" || lang === "ja")
                ? formatUniversityName(u2.name, lang, u2.countryCode)
                : formatShortLabel(c.short2, lang);
            return (
              <Link
                key={c.id}
                href={targetHref}
                className="bg-white border-2 border-stone-200 hover:border-[#18181B] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 hover:shadow-[0_6px_0_#18181B] hover:-translate-y-0.5 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold bg-stone-100 text-stone-700 rounded-md px-2.5 py-0.5">
                      {c.tag}
                    </span>
                    <span className="font-bold text-stone-500 tabular">
                      {t.home.samplePrefix} n={c.totalAdmitted.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <UniversityEmblem
                      shortName={formatShortLabel(c.short1, lang)}
                      color={u1?.color || "#1D4ED8"}
                      logoUrl={u1?.logoUrl}
                      size="md"
                    />
                    <span className="text-xs font-black bg-[#18181B] text-[#FDE047] rounded-full w-8 h-8 flex items-center justify-center shrink-0">
                      VS
                    </span>
                    <UniversityEmblem
                      shortName={formatShortLabel(c.short2, lang)}
                      color={u2?.color || "#0F766E"}
                      logoUrl={u2?.logoUrl}
                      size="md"
                    />
                    <h3 className="text-base sm:text-lg font-black leading-snug ml-1 line-clamp-2">
                      {u1 && u2
                        ? `${formatUniversityName(u1.name, lang, u1.countryCode)} vs ${formatUniversityName(u2.name, lang, u2.countryCode)}`
                        : pickText(c.title, lang)}
                    </h3>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex justify-between text-sm font-black tabular gap-2">
                    <span className="truncate" style={{ color: c.percentage1 >= c.percentage2 ? u1?.color || "#111" : "#71717A" }}>
                      {short1Display} {c.percentage1.toFixed(1)}%
                    </span>
                    <span className="truncate text-right" style={{ color: c.percentage2 > c.percentage1 ? u2?.color || "#111" : "#71717A" }}>
                      {c.percentage2.toFixed(1)}% {short2Display}
                    </span>
                  </div>
                  <div className="h-3.5 rounded-full bg-stone-100 flex overflow-hidden">
                    <div style={{ width: `${c.percentage1}%`, backgroundColor: c.color1 }} />
                    <div style={{ width: `${c.percentage2}%`, backgroundColor: c.color2 }} />
                  </div>
                  <div className="flex justify-between items-center text-xs font-semibold text-stone-500 pt-1">
                    <span className="tabular">95% CI {c.ciMargin}</span>
                    <span className="text-[#111111] font-black">
                      {t.home.detailsLink}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {filteredComparisons.length > 12 && !showAllVs && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setShowAllVs(true)}
              className="nb-btn bg-white px-5 py-2 text-xs font-black cursor-pointer"
            >
              {t.home.moreVsPrefix}{filteredComparisons.length - 12}{t.home.moreVsSuffix}
            </button>
          </div>
        )}

        {filteredComparisons.length === 0 && !loading && (
          <div className="nb-box bg-white p-8 text-center text-sm font-black">
            {t.home.noSearchResults}
          </div>
        )}
      </section>

      {/* 3. RAW DATASET PREVIEW TABLE */}
      <section className="nb-box bg-white overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 bg-[#111111] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#FDE047]" />
            <div>
              <h2 className="text-sm sm:text-base font-black">
                {t.home.rawPreviewTitle}
              </h2>
              <p className="text-[11px] text-stone-300 font-semibold">
                {t.home.rawPreviewDescPrefix}{totalRawCount.toLocaleString()}{t.home.rawPreviewDescSuffix}
              </p>
            </div>
          </div>
          <Link
            href="/raw"
            className="nb-btn bg-[#FDE047] text-[#111111] px-3.5 py-1.5 text-xs font-black inline-flex items-center gap-1"
          >
            <span>
              {t.home.openFullRawPrefix}{totalRawCount.toLocaleString()}{t.home.openFullRawSuffix}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#FEF9C3] border-b-2 border-[#111111] text-[11px] font-black text-stone-800">
                <th className="text-left px-3 py-2.5 whitespace-nowrap">{t.home.colYear}</th>
                <th className="text-left px-3 py-2.5 whitespace-nowrap">{t.home.colRegion}</th>
                <th className="text-left px-3 py-2.5 whitespace-nowrap">{t.home.colEnrolled}</th>
                <th className="text-left px-3 py-2.5 whitespace-nowrap">{t.home.colAlso}</th>
                <th className="text-left px-3 py-2.5 whitespace-nowrap">{t.home.colSpecs}</th>
                <th className="text-left px-3 py-2.5">{t.home.colReview}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 font-mono">
              {regionRecentRaw.map((r) => (
                <tr key={r.id} className="hover:bg-[#FFFBEB] transition">
                  <td className="px-3 py-2.5 font-bold tabular whitespace-nowrap">{r.year}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap font-sans font-bold">
                    {REGION_FLAG[r.registeredRegion] || "🌐"} {r.registeredRegion}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap font-sans">
                    <Link
                      href={r.detailHref}
                      className="font-black hover:underline inline-flex items-center gap-1.5"
                    >
                      {r.registeredLogoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={r.registeredLogoUrl}
                          alt={r.registeredShort}
                          className="w-5 h-5 object-contain bg-white border border-[#111111] p-0.5 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: r.registeredColor }}
                        />
                      )}
                      <span>
                        {r.registeredNameLocalized
                          ? formatUniversityName(r.registeredNameLocalized, lang, r.registeredRegion)
                          : r.registeredUniversity}
                      </span>
                    </Link>
                    <span className="text-stone-500 text-[11px] ml-1.5">{r.major}</span>
                  </td>
                  <td className="px-3 py-2.5 font-sans">
                    <div className="flex flex-wrap gap-1">
                      {r.alsoAdmitted.slice(0, 3).map((a, i) =>
                        r.registeredSlug && a.slug ? (
                          <Link
                            key={i}
                            href={`/vs/${r.registeredSlug}-vs-${a.slug}`}
                            className="bg-stone-100 hover:bg-[#FDE047] border border-[#111111]/40 px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap"
                          >
                            {a.shortName}
                          </Link>
                        ) : (
                          <span
                            key={i}
                            className="bg-stone-100 border border-stone-300 px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap"
                          >
                            {a.shortName}
                          </span>
                        )
                      )}
                      {r.alsoAdmitted.length > 3 && (
                        <span className="text-[10px] font-bold text-stone-400">
                          +{r.alsoAdmitted.length - 3}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-[11px] font-semibold text-stone-700">
                    {[r.gpa ? `GPA ${r.gpa}` : "", r.testScore || "", r.scholarship || ""]
                      .filter(Boolean)
                      .slice(0, 2)
                      .join(" · ") || "—"}
                  </td>
                  <td className="px-3 py-2.5 font-sans text-stone-600 max-w-[260px] truncate">
                    {r.review ? `“${r.review}”` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Minimal 4-Card Utility Strip (Rankings / Tier Studio / Map / Lounges) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Link
          href="/rankings"
          className="nb-box-sm bg-[#FDE047] hover:bg-[#FEF08A] p-4 flex items-center justify-between gap-3 transition"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black inline-flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>{t.home.cardRankingsTitle}</span>
            </div>
            <p className="text-[11px] font-bold text-[#111111]/75">
              {t.home.cardRankingsDesc}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>

        <Link
          href="/tier"
          className="nb-box-sm bg-white hover:bg-[#FEF9C3] p-4 flex items-center justify-between gap-3 transition"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black inline-flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              <span>{t.home.cardTierTitle}</span>
            </div>
            <p className="text-[11px] font-semibold text-stone-600">
              {t.home.cardTierDesc}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>

        <Link
          href="/map"
          className="nb-box-sm bg-white hover:bg-[#FEF9C3] p-4 flex items-center justify-between gap-3 transition"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black inline-flex items-center gap-1.5">
              <MapIcon className="w-4 h-4" />
              <span>{t.home.cardMapTitle}</span>
            </div>
            <p className="text-[11px] font-semibold text-stone-600">
              {t.home.cardMapDesc}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>

        <Link
          href="/lounge"
          className="nb-box-sm bg-white hover:bg-[#FEF9C3] p-4 flex items-center justify-between gap-3 transition"
        >
          <div className="space-y-0.5">
            <div className="text-xs font-black inline-flex items-center gap-1.5">
              <Building2 className="w-4 h-4" />
              <span>{t.home.cardLoungeTitle}</span>
            </div>
            <p className="text-[11px] font-semibold text-stone-600">
              {t.home.cardLoungeDesc}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </Link>
      </section>
    </main>
  );
}
