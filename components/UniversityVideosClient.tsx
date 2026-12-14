"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Play,
  Search,
  X,
  ExternalLink,
  Building2,
  BarChart3,
  LayoutGrid,
  List,
  PlaySquare,
  SlidersHorizontal,
  RotateCcw,
  Shuffle,
  Check,
} from "lucide-react";
import { useApp } from "./AppContext";
import { formatUniversityName, getDefaultRegionForLang } from "@/lib/i18n";
import { pickLang, REGION_LABELS, SITE_COPY } from "@/lib/siteTranslations";
import UniversityEmblem from "./UniversityEmblem";
import type { LocalizedText, WorldRegion } from "@/lib/types";
import type { HomeRegion } from "@/app/api/geo/route";

export type VideoTopicKey =
  | "tour"
  | "admissions"
  | "vlog"
  | "abroad"
  | "academic"
  | "culture"
  | "career"
  | "official";

export interface AggregatedUniversityVideo {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  viewsNum: number;
  topic: VideoTopicKey;
  univSlug: string;
}

interface HydratedUniversityVideo extends AggregatedUniversityVideo {
  univName: LocalizedText;
  univShort: string;
  univRegion: WorldRegion;
  univCountryCode: string;
  univColor: string;
  univLogoUrl?: string;
}

export interface VideoUniversitySummary {
  slug: string;
  name: LocalizedText;
  shortName: string;
  region: WorldRegion;
  country: string;
  countryCode: string;
  city: string;
  color: string;
  logoUrl?: string;
  videoCount: number;
  yieldRate: number;
}

const TOPIC_META: Array<{
  id: VideoTopicKey;
  emoji: string;
  labelKey: keyof typeof SITE_COPY.youtubeHub;
  badgeClass: string;
}> = [
  { id: "tour", emoji: "🏫", labelKey: "topicTour", badgeClass: "bg-emerald-600 text-white" },
  { id: "admissions", emoji: "🎓", labelKey: "topicAdmissions", badgeClass: "bg-blue-600 text-white" },
  { id: "vlog", emoji: "🎥", labelKey: "topicVlog", badgeClass: "bg-amber-500 text-[#111111]" },
  { id: "abroad", emoji: "✈️", labelKey: "topicAbroad", badgeClass: "bg-violet-600 text-white" },
  { id: "culture", emoji: "🎉", labelKey: "topicCulture", badgeClass: "bg-rose-600 text-white" },
  { id: "academic", emoji: "📚", labelKey: "topicAcademic", badgeClass: "bg-cyan-700 text-white" },
  { id: "career", emoji: "💼", labelKey: "topicCareer", badgeClass: "bg-teal-700 text-white" },
  { id: "official", emoji: "📢", labelKey: "topicOfficial", badgeClass: "bg-stone-800 text-[#FDE047]" },
];

const TOPIC_BY_ID = Object.fromEntries(TOPIC_META.map((t) => [t.id, t])) as Record<
  VideoTopicKey,
  (typeof TOPIC_META)[number]
>;

const REGION_TABS: Array<{ id: HomeRegion; flag: string }> = [
  { id: "ALL", flag: "🌐" },
  { id: "US", flag: "🇺🇸" },
  { id: "JP", flag: "🇯🇵" },
  { id: "KR", flag: "🇰🇷" },
  { id: "CA", flag: "🇨🇦" },
  { id: "EU", flag: "🇪🇺" },
  { id: "CN", flag: "🇨🇳" },
  { id: "IN", flag: "🇮🇳" },
  { id: "LATAM", flag: "🌎" },
  { id: "ASIA", flag: "🌏" },
  { id: "MEA", flag: "🌍" },
];

type SortMode = "recommended" | "views" | "univ" | "shuffle";

function matchesRegion(reg: WorldRegion, tab: string): boolean {
  if (tab === "ALL") return true;
  if (tab === "US") return reg === "US";
  if (tab === "CA") return reg === "CA";
  if (tab === "EU") return reg === "EU" || reg === "UK";
  if (tab === "ASIA") return reg === "ASIA" || reg === "AU";
  return reg === tab;
}

export default function UniversityVideosClient({
  videos,
  totalVideoCount,
  universities,
}: {
  videos: AggregatedUniversityVideo[];
  totalVideoCount?: number;
  universities: VideoUniversitySummary[];
}) {
  const { lang, langChangeNonce } = useApp();
  const isKo = lang === "ko";

  const [allVideos, setAllVideos] = useState<AggregatedUniversityVideo[]>(videos);
  const [regionTab, setRegionTab] = useState<string>(() => getDefaultRegionForLang(lang));

  useEffect(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      if (p.get("region") || p.get("univ")) return;
    }
    setRegionTab(getDefaultRegionForLang(lang));
    setVisibleCount(36);
  }, [lang, langChangeNonce]);
  const [selectedTopics, setSelectedTopics] = useState<VideoTopicKey[]>([]);
  const [selectedUnivs, setSelectedUnivs] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [univFilterSearch, setUnivFilterSearch] = useState<string>("");
  const [sortMode, setSortMode] = useState<SortMode>("recommended");
  const [shuffleSeed, setShuffleSeed] = useState<number>(1);
  const [viewMode, setViewMode] = useState<"grid" | "byUniv">("grid");
  const [visibleCount, setVisibleCount] = useState<number>(36);
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);
  const [activeVideo, setActiveVideo] = useState<HydratedUniversityVideo | null>(null);

  // Seamlessly hydrate full 4,500+ video catalog after fast lean SSR paint
  useEffect(() => {
    if (totalVideoCount && allVideos.length >= totalVideoCount) return;
    let active = true;
    fetch("/api/videos")
      .then((r) => r.json())
      .then((j) => {
        if (active && j?.success && Array.isArray(j.videos) && j.videos.length > allVideos.length) {
          setAllVideos(j.videos);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [totalVideoCount, allVideos.length]);

  const uniBySlug = useMemo(
    () => new Map(universities.map((u) => [u.slug, u])),
    [universities]
  );

  // Hydrate university metadata on the client in O(n) to keep SSR HTML ~5x lighter
  const hydratedVideos = useMemo<HydratedUniversityVideo[]>(() => {
    const out: HydratedUniversityVideo[] = [];
    for (const v of allVideos) {
      const u = uniBySlug.get(v.univSlug);
      if (!u) continue;
      out.push({
        ...v,
        univName: u.name,
        univShort: u.shortName,
        univRegion: u.region,
        univCountryCode: u.countryCode,
        univColor: u.color,
        univLogoUrl: u.logoUrl,
      });
    }
    return out;
  }, [allVideos, uniBySlug]);

  // Honor ?univ=, ?region=, ?topic= URL params
  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const u = p.get("univ");
    const r = (p.get("region") || "").toUpperCase();
    const tp = p.get("topic") as VideoTopicKey | null;
    if (u) setSelectedUnivs(u.split(",").filter(Boolean));
    if (r && REGION_TABS.some((t) => t.id === r)) setRegionTab(r);
    if (tp && TOPIC_BY_ID[tp]) setSelectedTopics([tp]);
  }, []);

  const toggleTopic = (t: VideoTopicKey) => {
    setSelectedTopics((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
    setVisibleCount(36);
  };

  const toggleUniv = (slug: string) => {
    setSelectedUnivs((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug]
    );
    setVisibleCount(36);
  };

  const resetAllFilters = () => {
    setRegionTab("ALL");
    setSelectedTopics([]);
    setSelectedUnivs([]);
    setSearchQuery("");
    setUnivFilterSearch("");
    setSortMode("recommended");
    setVisibleCount(36);
  };

  // Counts per region
  const regionCounts = useMemo(() => {
    const out: Record<string, number> = { ALL: hydratedVideos.length };
    for (const tab of REGION_TABS) {
      if (tab.id === "ALL") continue;
      out[tab.id] = hydratedVideos.filter((v) => matchesRegion(v.univRegion, tab.id)).length;
    }
    return out;
  }, [hydratedVideos]);

  // Base videos filtered by Region + Selected Universities + Search (used for live Topic counts)
  const preTopicVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const uSet = new Set(selectedUnivs);
    return hydratedVideos.filter((v) => {
      if (!matchesRegion(v.univRegion, regionTab)) return false;
      if (uSet.size > 0 && !uSet.has(v.univSlug)) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.channel.toLowerCase().includes(q) ||
        v.univName.ko.toLowerCase().includes(q) ||
        v.univName.en.toLowerCase().includes(q) ||
        v.univShort.toLowerCase().includes(q)
      );
    });
  }, [hydratedVideos, regionTab, selectedUnivs, searchQuery]);

  // Live topic counts
  const topicCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of preTopicVideos) {
      map[v.topic] = (map[v.topic] || 0) + 1;
    }
    return map;
  }, [preTopicVideos]);

  // Sidebar university list filtered by active region + sidebar search
  const sidebarUnis = useMemo(() => {
    const q = univFilterSearch.trim().toLowerCase();
    return universities.filter((u) => {
      if (!matchesRegion(u.region, regionTab)) return false;
      if (!q) return true;
      return (
        u.name.ko.toLowerCase().includes(q) ||
        u.name.en.toLowerCase().includes(q) ||
        u.shortName.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
      );
    });
  }, [universities, regionTab, univFilterSearch]);

  // Final filtered & sorted videos
  const filteredVideos = useMemo(() => {
    const tSet = new Set(selectedTopics);
    const list =
      tSet.size === 0
        ? preTopicVideos
        : preTopicVideos.filter((v) => tSet.has(v.topic));

    if (sortMode === "views") {
      return [...list].sort((a, b) => b.viewsNum - a.viewsNum);
    }
    if (sortMode === "univ") {
      return [...list].sort((a, b) =>
        a.univName.ko.localeCompare(b.univName.ko, isKo ? "ko" : "en")
      );
    }
    if (sortMode === "shuffle") {
      return [...list].sort((a, b) => {
        const hA = ((a.youtubeId.charCodeAt(0) * 31 + a.youtubeId.charCodeAt(3) * 17 + shuffleSeed * 97) % 997);
        const hB = ((b.youtubeId.charCodeAt(0) * 31 + b.youtubeId.charCodeAt(3) * 17 + shuffleSeed * 97) % 997);
        return hA - hB;
      });
    }
    return list;
  }, [preTopicVideos, selectedTopics, sortMode, shuffleSeed, isKo]);

  const groupedByUniv = useMemo(() => {
    const map = new Map<
      string,
      { uni: VideoUniversitySummary; list: HydratedUniversityVideo[] }
    >();
    for (const v of filteredVideos) {
      const uni = uniBySlug.get(v.univSlug);
      if (!uni) continue;
      const cur = map.get(v.univSlug) || { uni, list: [] };
      cur.list.push(v);
      map.set(v.univSlug, cur);
    }
    return Array.from(map.values());
  }, [filteredVideos, uniBySlug]);

  const displayedVideos = filteredVideos.slice(0, visibleCount);
  const displayedGroups = groupedByUniv.slice(0, 24);
  const hasAnyFilter =
    regionTab !== "ALL" ||
    selectedTopics.length > 0 ||
    selectedUnivs.length > 0 ||
    searchQuery.trim().length > 0;

  // Related videos in the same university for the modal player
  const modalRelated = useMemo(() => {
    if (!activeVideo) return [];
    return hydratedVideos
      .filter((v) => v.univSlug === activeVideo.univSlug && v.youtubeId !== activeVideo.youtubeId)
      .slice(0, 6);
  }, [activeVideo, hydratedVideos]);

  const primarySelectedUni =
    selectedUnivs.length === 1 ? uniBySlug.get(selectedUnivs[0]) : undefined;

  return (
    <main className="max-w-7xl mx-auto px-4 py-5 sm:py-7 space-y-5">
      {/* 1. COMPACT YOUTUBE ARCHIVE HEADER */}
      <section className="nb-box bg-[#18181B] text-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 bg-[#DC2626] text-white rounded-md px-2.5 py-0.5 text-[11px] font-black tracking-wide">
              <PlaySquare className="w-3.5 h-3.5" />
              <span>YOUTUBE ARCHIVE · {Math.max(allVideos.length, totalVideoCount || 0).toLocaleString()} VIDEOS · {universities.length} UNIVERSITIES</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {pickLang(lang, SITE_COPY.home.youtubeTitle)}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 font-medium">
              {pickLang(lang, SITE_COPY.home.youtubeDesc)}
            </p>
          </div>

          {/* Search + View Toggle */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 lg:w-[460px]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(36);
                }}
                placeholder={pickLang(lang, SITE_COPY.youtubeHub.searchPlaceholder)}
                className="w-full rounded-lg border-2 border-stone-600 bg-stone-900 text-white placeholder:text-stone-400 pl-9 pr-8 py-2 text-xs font-bold focus:outline-none focus:border-[#FDE047]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileFilterOpen((o) => !o)}
              className="lg:hidden inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FDE047] text-[#18181B] px-3 py-2 text-xs font-black cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                {isKo ? "주제·대학 필터" : "Filters"}
                {hasAnyFilter ? ` (${selectedTopics.length + selectedUnivs.length + (regionTab !== "ALL" ? 1 : 0)})` : ""}
              </span>
            </button>
          </div>
        </div>

        {/* Quick Topic Strip right inside Hero (clean wrap, zero awkward right-edge clipping) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-800">
          <button
            type="button"
            onClick={() => {
              setSelectedTopics([]);
              setVisibleCount(36);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-black transition cursor-pointer ${
              selectedTopics.length === 0
                ? "bg-[#FDE047] text-[#18181B]"
                : "bg-stone-800 text-stone-200 hover:bg-stone-700"
            }`}
          >
            🎬 {pickLang(lang, SITE_COPY.youtubeHub.topicAll)} ({preTopicVideos.length.toLocaleString()})
          </button>
          {TOPIC_META.map((tp) => {
            const active = selectedTopics.includes(tp.id);
            const cnt = topicCounts[tp.id] || 0;
            return (
              <button
                key={tp.id}
                type="button"
                onClick={() => toggleTopic(tp.id)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-black transition cursor-pointer ${
                  active
                    ? "bg-[#DC2626] text-white ring-2 ring-white/50"
                    : "bg-stone-800 text-stone-200 hover:bg-stone-700"
                }`}
              >
                <span>{tp.emoji}</span>
                <span>{pickLang(lang, SITE_COPY.youtubeHub[tp.labelKey])}</span>
                <span className="text-[10px] opacity-75">({cnt})</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. MAIN WORKSPACE: LEFT STICKY POWER FILTER SIDEBAR + RIGHT YOUTUBE THUMBNAIL FEED */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT SIDEBAR: MULTI-FACET FILTERS */}
        <aside
          className={`lg:col-span-3 space-y-4 lg:sticky lg:top-[76px] lg:max-h-[calc(100vh-92px)] lg:overflow-y-auto lg:pr-1 ${
            mobileFilterOpen ? "block" : "hidden lg:block"
          }`}
        >
          {/* Active Filter Reset Header */}
          <div className="nb-box bg-white p-4 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-stone-200">
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-stone-800">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{isKo ? "강력 필터" : "Power Filters"}</span>
              </div>
              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-rose-600 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isKo ? "초기화" : "Reset"}</span>
                </button>
              )}
            </div>

            {/* A. Region / Country Filter */}
            <div className="space-y-2">
              <div className="text-[11px] font-black text-stone-500 uppercase">
                {isKo ? "1. 국가 · 권역" : "1. Region / Country"}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {REGION_TABS.map((r) => {
                  const active = regionTab === r.id;
                  const cnt = regionCounts[r.id] || 0;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setRegionTab(r.id);
                        setVisibleCount(36);
                      }}
                      className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-[11px] font-bold border cursor-pointer transition ${
                        active
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B] font-black"
                          : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-[#FEF9C3]"
                      }`}
                    >
                      <span className="truncate">
                        {r.flag} {pickLang(lang, REGION_LABELS[r.id])}
                      </span>
                      <span className="text-[10px] opacity-75 ml-1">{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* B. Multi-Select Topic Filter */}
            <div className="space-y-2 pt-2 border-t border-stone-200">
              <div className="text-[11px] font-black text-stone-500 uppercase">
                {isKo ? "2. 주제별 (중복 선택 가능)" : "2. Topics (Multi-select)"}
              </div>
              <div className="space-y-1">
                {TOPIC_META.map((tp) => {
                  const active = selectedTopics.includes(tp.id);
                  const cnt = topicCounts[tp.id] || 0;
                  return (
                    <button
                      key={tp.id}
                      type="button"
                      onClick={() => toggleTopic(tp.id)}
                      className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-bold border cursor-pointer transition ${
                        active
                          ? "bg-[#FEF9C3] border-[#18181B] text-[#111111] font-black"
                          : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            active
                              ? "bg-[#18181B] border-[#18181B] text-[#FDE047]"
                              : "border-stone-300 bg-white"
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                        </span>
                        <span>{tp.emoji}</span>
                        <span className="truncate">{pickLang(lang, SITE_COPY.youtubeHub[tp.labelKey])}</span>
                      </span>
                      <span className="text-[11px] font-black text-stone-500">{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* C. Multi-Select University Filter with Live Search */}
            <div className="space-y-2 pt-2 border-t border-stone-200">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-stone-500 uppercase">
                  {isKo
                    ? `3. 대학별 선택 (${sidebarUnis.length}개교)`
                    : `3. Universities (${sidebarUnis.length})`}
                </span>
                {selectedUnivs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedUnivs([])}
                    className="text-[10px] font-black text-rose-600 hover:underline cursor-pointer"
                  >
                    {isKo ? `${selectedUnivs.length}개 해제` : `Clear ${selectedUnivs.length}`}
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={univFilterSearch}
                  onChange={(e) => setUnivFilterSearch(e.target.value)}
                  placeholder={isKo ? "대학 검색 (예: 서울대, MIT, 도쿄대)" : "Filter universities..."}
                  className="w-full rounded-lg border border-stone-300 bg-stone-50 pl-8 pr-7 py-1.5 text-xs font-bold focus:outline-none focus:bg-white focus:border-[#18181B]"
                />
                {univFilterSearch && (
                  <button
                    type="button"
                    onClick={() => setUnivFilterSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
                {sidebarUnis.slice(0, 120).map((u) => {
                  const active = selectedUnivs.includes(u.slug);
                  return (
                    <button
                      key={u.slug}
                      type="button"
                      onClick={() => toggleUniv(u.slug)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs font-bold border cursor-pointer transition ${
                        active
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B] font-black"
                          : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <UniversityEmblem
                          shortName={u.shortName}
                          color={u.color}
                          logoUrl={u.logoUrl}
                          countryCode={u.countryCode}
                          size="xs"
                        />
                        <span className="truncate">
                          {formatUniversityName(u.name, lang, u.countryCode)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[10px] font-black opacity-75">
                        {u.videoCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT MAIN CONTENT: TOOLBAR + THUMBNAIL GRID */}
        <section className="lg:col-span-9 space-y-4">
          {/* Toolbar: Result count + Sort + View Mode */}
          <div className="nb-box bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-[#111111]">
                {isKo
                  ? `영상 ${filteredVideos.length.toLocaleString()}편`
                  : `${filteredVideos.length.toLocaleString()} Videos`}
              </span>
              <span className="text-xs font-bold text-stone-500">
                ({groupedByUniv.length.toLocaleString()}
                {isKo ? "개 대학" : " schools"})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sortMode}
                onChange={(e) => {
                  const next = e.target.value as SortMode;
                  setSortMode(next);
                  if (next === "shuffle") setShuffleSeed((s) => s + 1);
                }}
                className="rounded-lg border-2 border-[#18181B] bg-white px-2.5 py-1.5 text-xs font-black focus:outline-none"
              >
                <option value="recommended">{isKo ? "추천순 (투어·입시·브이로그 우선)" : "Recommended"}</option>
                <option value="views">{isKo ? "조회수 인기순" : "Most Viewed"}</option>
                <option value="univ">{isKo ? "대학 이름순" : "By University Name"}</option>
                <option value="shuffle">{isKo ? "랜덤 셔플" : "Random Shuffle"}</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  setSortMode("shuffle");
                  setShuffleSeed((s) => s + 1);
                }}
                className="rounded-lg border border-stone-300 bg-stone-50 hover:bg-[#FEF9C3] px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                title={isKo ? "영상 랜덤 섞기" : "Shuffle"}
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isKo ? "섞기" : "Shuffle"}</span>
              </button>

              <div className="inline-flex rounded-lg border-2 border-[#18181B] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-[#18181B] text-[#FDE047]"
                      : "bg-white text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>{isKo ? "썸네일" : "Grid"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("byUniv")}
                  className={`px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer ${
                    viewMode === "byUniv"
                      ? "bg-[#18181B] text-[#FDE047]"
                      : "bg-white text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>{isKo ? "대학별" : "By School"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Active Selected Filter Pills + Direct YouTube Search Shortcuts */}
          {(selectedUnivs.length > 0 || selectedTopics.length > 0) && (
            <div className="bg-[#FEF9C3]/70 border-2 border-[#18181B] rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedUnivs.map((slug) => {
                  const u = uniBySlug.get(slug);
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => toggleUniv(slug)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[11px] font-black cursor-pointer"
                    >
                      <span>{u ? formatUniversityName(u.name, lang, u.countryCode) : slug}</span>
                      <X className="w-3 h-3" />
                    </button>
                  );
                })}
                {selectedTopics.map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => toggleTopic(tp)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] text-white px-2.5 py-1 text-[11px] font-black cursor-pointer"
                  >
                    <span>
                      {TOPIC_BY_ID[tp].emoji} {pickLang(lang, SITE_COPY.youtubeHub[TOPIC_BY_ID[tp].labelKey])}
                    </span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>

              {primarySelectedUni && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-300/70 text-[11px]">
                  <span className="font-black text-stone-700">
                    {isKo ? "YouTube 바로 검색:" : "More on YouTube:"}
                  </span>
                  {[
                    { label: isKo ? "캠퍼스 투어" : "Campus Tour", q: isKo ? `${primarySelectedUni.name.ko} 캠퍼스 투어` : `${primarySelectedUni.name.en} campus tour` },
                    { label: isKo ? "합격 후기·입결" : "Admissions Stats", q: isKo ? `${primarySelectedUni.name.ko} 합격 후기` : `${primarySelectedUni.name.en} admissions stats` },
                    { label: isKo ? "재학생 브이로그" : "Student Vlog", q: isKo ? `${primarySelectedUni.name.ko} 브이로그` : `${primarySelectedUni.name.en} day in the life vlog` },
                  ].map((s) => (
                    <a
                      key={s.label}
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(s.q)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md bg-white border border-stone-300 hover:border-[#18181B] px-2 py-0.5 font-bold text-stone-700"
                    >
                      <span>{s.label}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* THUMBNAIL GRID VIEW */}
          {viewMode === "grid" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {displayedVideos.map((v, idx) => {
                  const tpMeta = TOPIC_BY_ID[v.topic] || TOPIC_BY_ID.official;
                  return (
                    <article
                      key={v.id}
                      className="nb-box bg-white overflow-hidden flex flex-col justify-between group"
                    >
                      <div>
                        {/* Clickable HD Thumbnail */}
                        <button
                          type="button"
                          onClick={() => setActiveVideo(v)}
                          className="relative block w-full aspect-video bg-stone-900 overflow-hidden cursor-pointer"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`}
                            alt={v.title}
                            loading={idx < 12 ? "eager" : "lazy"}
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          <div className="absolute inset-0 bg-black/15 group-hover:bg-black/35 transition flex items-center justify-center">
                            <span className="w-12 h-12 rounded-full bg-[#DC2626]/95 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </span>
                          </div>
                          <span
                            className={`absolute top-2 left-2 rounded-md px-2 py-0.5 text-[10px] font-black shadow ${tpMeta.badgeClass}`}
                          >
                            {tpMeta.emoji} {pickLang(lang, SITE_COPY.youtubeHub[tpMeta.labelKey])}
                          </span>
                          <span className="absolute bottom-2 right-2 rounded bg-black/85 text-white px-1.5 py-0.5 text-[10px] font-bold">
                            {v.views} · {v.duration}
                          </span>
                        </button>

                        {/* Meta Info */}
                        <div className="p-3.5 space-y-2">
                          <button
                            type="button"
                            onClick={() => toggleUniv(v.univSlug)}
                            className="flex items-center gap-2 max-w-full hover:underline cursor-pointer"
                            title={isKo ? "이 대학 영상만 필터링" : "Filter by this university"}
                          >
                            <UniversityEmblem
                              shortName={v.univShort}
                              color={v.univColor}
                              logoUrl={v.univLogoUrl}
                              countryCode={v.univCountryCode}
                              size="xs"
                            />
                            <span className="text-[11px] font-black text-stone-800 truncate">
                              {formatUniversityName(v.univName, lang, v.univCountryCode)}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveVideo(v)}
                            className="text-left block w-full cursor-pointer"
                          >
                            <h2 className="text-[13px] font-black leading-snug line-clamp-2 text-[#111111] group-hover:text-[#DC2626] transition">
                              {v.title}
                            </h2>
                          </button>

                          <div className="text-[11px] font-semibold text-stone-500 truncate">
                            {v.channel}
                          </div>
                        </div>
                      </div>

                      {/* Bottom Action Bar */}
                      <div className="px-3.5 py-2 border-t border-stone-100 bg-stone-50 flex items-center justify-between gap-2 text-[11px] font-bold">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setActiveVideo(v)}
                            className="text-[#DC2626] font-black inline-flex items-center gap-1 cursor-pointer hover:underline"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>{isKo ? "바로 재생" : "Play"}</span>
                          </button>
                          <a
                            href={`https://www.youtube.com/watch?v=${v.youtubeId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-stone-600 hover:text-[#111111] inline-flex items-center gap-0.5"
                          >
                            <span>YouTube</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <Link
                          href={`/univ/${v.univSlug}`}
                          className="text-stone-500 hover:text-[#111111] inline-flex items-center gap-1"
                        >
                          <Building2 className="w-3 h-3" />
                          <span>{isKo ? "라운지" : "Lounge"}</span>
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              {filteredVideos.length > visibleCount && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 36)}
                    className="nb-btn bg-[#FDE047] text-[#18181B] px-6 py-2.5 text-sm font-black cursor-pointer"
                  >
                    {isKo
                      ? `유튜브 영상 더 보기 (${visibleCount} / ${filteredVideos.length.toLocaleString()}편)`
                      : `Load More Videos (${visibleCount} / ${filteredVideos.length.toLocaleString()})`}
                  </button>
                </div>
              )}
            </>
          )}

          {/* GROUPED BY UNIVERSITY VIEW */}
          {viewMode === "byUniv" && (
            <div className="space-y-5">
              {displayedGroups.map(({ uni, list }) => (
                <section key={uni.slug} className="nb-box bg-white p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-200">
                    <div className="flex items-center gap-2.5">
                      <UniversityEmblem
                        shortName={uni.shortName}
                        color={uni.color}
                        logoUrl={uni.logoUrl}
                        countryCode={uni.countryCode}
                        size="sm"
                      />
                      <div>
                        <h2 className="text-base font-black">
                          {formatUniversityName(uni.name, lang, uni.countryCode)}
                        </h2>
                        <div className="text-[11px] font-semibold text-stone-500">
                          {uni.city}, {uni.country} · {list.length}
                          {isKo ? "편" : " videos"}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/univ/${uni.slug}`}
                        className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-bold hover:bg-stone-100 inline-flex items-center gap-1"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{isKo ? "라운지" : "Lounge"}</span>
                      </Link>
                      <Link
                        href={`/raw?schools=${encodeURIComponent(uni.slug)}`}
                        className="rounded-lg border border-[#18181B] bg-[#FEF9C3] px-2.5 py-1 text-xs font-black hover:bg-[#FDE047] inline-flex items-center gap-1"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>{isKo ? "합격 DB" : "Raw DB"}</span>
                      </Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    {list.slice(0, 8).map((v) => {
                      const tpMeta = TOPIC_BY_ID[v.topic] || TOPIC_BY_ID.official;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setActiveVideo(v)}
                          className="text-left rounded-xl border border-stone-200 overflow-hidden hover:border-[#18181B] transition group cursor-pointer bg-stone-50"
                        >
                          <div className="relative aspect-video bg-stone-900">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`}
                              alt={v.title}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            <span className={`absolute top-1.5 left-1.5 rounded px-1.5 py-0.5 text-[9.5px] font-black ${tpMeta.badgeClass}`}>
                              {tpMeta.emoji} {pickLang(lang, SITE_COPY.youtubeHub[tpMeta.labelKey])}
                            </span>
                            <span className="absolute bottom-1.5 right-1.5 rounded bg-black/85 text-white px-1.5 py-0.5 text-[10px] font-bold">
                              {v.views}
                            </span>
                          </div>
                          <div className="p-2.5">
                            <div className="text-xs font-black line-clamp-2 group-hover:text-[#DC2626]">
                              {v.title}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          {filteredVideos.length === 0 && (
            <div className="nb-box bg-white p-10 text-center space-y-3">
              <div className="text-sm font-black">
                {isKo
                  ? "선택한 필터 조건에 맞는 유튜브 영상이 없습니다."
                  : "No YouTube videos match your current filters."}
              </div>
              <button
                type="button"
                onClick={resetAllFilters}
                className="nb-btn bg-[#FDE047] text-[#18181B] px-4 py-1.5 text-xs font-black cursor-pointer"
              >
                {isKo ? "모든 필터 초기화" : "Reset All Filters"}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* 3. INLINE YOUTUBE THEATER PLAYER MODAL + SAME-SCHOOL PLAYLIST */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="w-full max-w-4xl bg-white rounded-2xl border-2 border-[#18181B] overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#18181B] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <UniversityEmblem
                  shortName={activeVideo.univShort}
                  color={activeVideo.univColor}
                  logoUrl={activeVideo.univLogoUrl}
                  countryCode={activeVideo.univCountryCode}
                  size="xs"
                />
                <span className="text-xs sm:text-sm font-black truncate">
                  {formatUniversityName(activeVideo.univName, lang, activeVideo.univCountryCode)} —{" "}
                  {activeVideo.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-video bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${activeVideo.youtubeId}?autoplay=1&rel=0`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>

            <div className="p-4 space-y-3 bg-stone-50">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold text-stone-600">
                  {activeVideo.channel} · {activeVideo.views} · {activeVideo.duration}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/univ/${activeVideo.univSlug}`}
                    className="rounded-lg border-2 border-[#18181B] bg-white px-3 py-1.5 text-xs font-black hover:bg-stone-100 inline-flex items-center gap-1"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{isKo ? "대학 라운지" : "Lounge"}</span>
                  </Link>
                  <Link
                    href={`/raw?schools=${encodeURIComponent(activeVideo.univSlug)}`}
                    className="rounded-lg border-2 border-[#18181B] bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>{isKo ? "실제 합격 DB" : "Admissions DB"}</span>
                  </Link>
                  <a
                    href={`https://www.youtube.com/watch?v=${activeVideo.youtubeId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>YouTube</span>
                  </a>
                </div>
              </div>

              {modalRelated.length > 0 && (
                <div className="pt-2.5 border-t border-stone-200 space-y-2">
                  <div className="text-[11px] font-black text-stone-500">
                    {isKo
                      ? `${formatUniversityName(activeVideo.univName, lang, activeVideo.univCountryCode)} 다른 영상 바로 보기`
                      : `More from ${formatUniversityName(activeVideo.univName, lang, activeVideo.univCountryCode)}`}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {modalRelated.slice(0, 3).map((rv) => (
                      <button
                        key={rv.id}
                        type="button"
                        onClick={() => setActiveVideo(rv)}
                        className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white hover:border-[#18181B] p-1.5 text-left cursor-pointer"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://i.ytimg.com/vi/${rv.youtubeId}/default.jpg`}
                          alt={rv.title}
                          className="w-14 h-10 object-cover rounded shrink-0"
                        />
                        <span className="text-[11px] font-bold line-clamp-2 leading-tight">
                          {rv.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
