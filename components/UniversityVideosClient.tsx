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
  RefreshCw,
} from "lucide-react";
import { useApp } from "./AppContext";
import { formatUniversityName } from "@/lib/i18n";
import UniversityEmblem from "./UniversityEmblem";
import type { LocalizedText, WorldRegion } from "@/lib/types";

export interface AggregatedUniversityVideo {
  id: string;
  youtubeId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  tag: string;
  univSlug: string;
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

const REGION_TABS = [
  { id: "ALL", flag: "🌐", ko: "전체", en: "All" },
  { id: "KR", flag: "🇰🇷", ko: "한국", en: "Korea" },
  { id: "US", flag: "🇺🇸", ko: "미국·캐나다", en: "US/CA" },
  { id: "UK", flag: "🇬🇧", ko: "영국", en: "UK" },
  { id: "JP", flag: "🇯🇵", ko: "일본", en: "Japan" },
  { id: "CN", flag: "🇨🇳", ko: "중국", en: "China" },
  { id: "IN", flag: "🇮🇳", ko: "인도", en: "India" },
  { id: "LATAM", flag: "🌎", ko: "남미", en: "LatAm" },
  { id: "MEA", flag: "🌍", ko: "중동·아프리카", en: "MEA" },
  { id: "ASIA", flag: "🌏", ko: "아시아·태평양", en: "Asia-Pac" },
  { id: "EU", flag: "🇪🇺", ko: "유럽", en: "Europe" },
] as const;

const TAG_TABS = [
  { id: "ALL", ko: "전체 영상", en: "All Videos" },
  { id: "캠퍼스 투어", ko: "캠퍼스 투어", en: "Campus Tour" },
  { id: "합격·입시", ko: "합격·입시", en: "Admissions" },
  { id: "재학생 브이로그", ko: "재학생 브이로그", en: "Student Vlog" },
  { id: "공식 채널", ko: "공식 채널", en: "Official" },
] as const;

function matchesRegion(reg: WorldRegion, tab: string): boolean {
  if (tab === "ALL") return true;
  if (tab === "US") return reg === "US" || reg === "CA";
  if (tab === "ASIA") return reg === "ASIA" || reg === "AU";
  return reg === tab;
}

export default function UniversityVideosClient({
  videos,
  universities,
}: {
  videos: AggregatedUniversityVideo[];
  universities: VideoUniversitySummary[];
}) {
  const { lang } = useApp();
  const isKo = lang === "ko";

  const [regionTab, setRegionTab] = useState<string>("ALL");
  const [tagTab, setTagTab] = useState<string>("ALL");
  const [selectedUniv, setSelectedUniv] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "byUniv">("grid");
  const [visibleCount, setVisibleCount] = useState<number>(36);
  const [activeVideo, setActiveVideo] = useState<AggregatedUniversityVideo | null>(null);

  // Honor ?univ= and ?region= URL parameters on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const u = p.get("univ");
    const r = (p.get("region") || "").toUpperCase();
    if (u) setSelectedUniv(u);
    if (r && REGION_TABS.some((t) => t.id === r)) setRegionTab(r);
  }, []);

  const filteredUnis = useMemo(() => {
    return universities.filter((u) => matchesRegion(u.region, regionTab));
  }, [universities, regionTab]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (!matchesRegion(v.univRegion, regionTab)) return false;
      if (tagTab !== "ALL" && v.tag !== tagTab) return false;
      if (selectedUniv && v.univSlug !== selectedUniv) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.channel.toLowerCase().includes(q) ||
        v.univName.ko.toLowerCase().includes(q) ||
        v.univName.en.toLowerCase().includes(q) ||
        v.univShort.toLowerCase().includes(q)
      );
    });
  }, [videos, regionTab, tagTab, selectedUniv, searchQuery]);

  const groupedByUniv = useMemo(() => {
    const map = new Map<
      string,
      { uni: VideoUniversitySummary; list: AggregatedUniversityVideo[] }
    >();
    const uniMap = new Map(universities.map((u) => [u.slug, u]));
    for (const v of filteredVideos) {
      const uni = uniMap.get(v.univSlug);
      if (!uni) continue;
      const cur = map.get(v.univSlug) || { uni, list: [] };
      cur.list.push(v);
      map.set(v.univSlug, cur);
    }
    return Array.from(map.values());
  }, [filteredVideos, universities]);

  const displayedVideos = filteredVideos.slice(0, visibleCount);
  const displayedGroups = groupedByUniv.slice(0, 24);

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <section className="nb-box bg-white p-5 sm:p-7 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 bg-[#DC2626] text-white rounded-md px-2.5 py-0.5 text-xs font-black">
              <PlaySquare className="w-3.5 h-3.5" />
              <span>UNIVERSITY VIDEO ARCHIVE · AUTO-UPDATED DAILY</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {isKo
                ? "전 세계 대학별 유튜브 영상 모아보기"
                : "Global University YouTube Archive"}
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-stone-600 max-w-2xl">
              {isKo
                ? `총 ${universities.length.toLocaleString()}개 대학의 공식 캠퍼스 투어·입시 안내·재학생 브이로그 ${videos.length.toLocaleString()}편을 한곳에서 바로 재생하고, 매일 자동으로 최신 영상이 업데이트됩니다.`
                : `Watch ${videos.length.toLocaleString()} curated official campus tours, admissions videos, and student vlogs across ${universities.length.toLocaleString()} universities worldwide — automatically refreshed daily.`}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black border-2 cursor-pointer transition ${
                viewMode === "grid"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{isKo ? "영상 피드" : "Video Grid"}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("byUniv")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black border-2 cursor-pointer transition ${
                viewMode === "byUniv"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{isKo ? "대학별 모아보기" : "By University"}</span>
            </button>
          </div>
        </div>

        {/* Region Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {REGION_TABS.map((tab) => {
            const active = regionTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setRegionTab(tab.id);
                  setSelectedUniv("");
                  setVisibleCount(36);
                }}
                className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-black border cursor-pointer transition ${
                  active
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-[#FEF9C3]"
                }`}
              >
                <span>{tab.flag}</span>
                <span>{isKo ? tab.ko : tab.en}</span>
              </button>
            );
          })}
        </div>

        {/* Search + Tag Filters + University Selector */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(36);
              }}
              placeholder={
                isKo
                  ? "대학명, 영상 제목, 채널명 검색 (예: 서울대, 연세대, MIT, 캠퍼스 투어)"
                  : "Search university, video title, or channel..."
              }
              className="w-full rounded-lg border-2 border-[#18181B] bg-white pl-9 pr-8 py-2 text-xs font-bold focus:outline-none focus:bg-[#FEF9C3]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-4">
            <select
              value={selectedUniv}
              onChange={(e) => {
                setSelectedUniv(e.target.value);
                setVisibleCount(36);
              }}
              className="w-full rounded-lg border-2 border-[#18181B] bg-white px-3 py-2 text-xs font-black focus:outline-none focus:bg-[#FEF9C3]"
            >
              <option value="">
                {isKo
                  ? `전체 대학 (${filteredUnis.length}개교)`
                  : `All Universities (${filteredUnis.length})`}
              </option>
              {filteredUnis.map((u) => (
                <option key={u.slug} value={u.slug}>
                  {formatUniversityName(u.name, lang, u.countryCode)} ({u.videoCount})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {TAG_TABS.map((t) => {
              const active = tagTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTagTab(t.id);
                    setVisibleCount(36);
                  }}
                  className={`shrink-0 rounded-lg px-2.5 py-2 text-[11px] font-black border cursor-pointer transition ${
                    active
                      ? "bg-[#FDE047] text-[#18181B] border-[#18181B]"
                      : "bg-white text-stone-600 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  {isKo ? t.ko : t.en}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick University Emblem Chips (Top 16 in active region) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {selectedUniv && (
            <button
              type="button"
              onClick={() => setSelectedUniv("")}
              className="shrink-0 inline-flex items-center gap-1 rounded-full bg-stone-200 text-stone-800 px-2.5 py-1 text-[11px] font-black cursor-pointer hover:bg-stone-300"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{isKo ? "선택 해제" : "Clear"}</span>
            </button>
          )}
          {filteredUnis.slice(0, 18).map((u) => {
            const active = selectedUniv === u.slug;
            return (
              <button
                key={u.slug}
                type="button"
                onClick={() => setSelectedUniv(active ? "" : u.slug)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold border cursor-pointer transition ${
                  active
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B]"
                }`}
              >
                <UniversityEmblem
                  shortName={u.shortName}
                  color={u.color}
                  logoUrl={u.logoUrl}
                  countryCode={u.countryCode}
                  size="xs"
                />
                <span>{u.region === "KR" && isKo ? u.name.ko : u.shortName}</span>
                <span className="text-[10px] opacity-70">{u.videoCount}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Result Counter */}
      <div className="flex items-center justify-between text-xs font-bold text-stone-600 px-1">
        <span>
          {isKo
            ? `검색 결과: ${filteredVideos.length.toLocaleString()}개 영상 (${groupedByUniv.length.toLocaleString()}개 대학)`
            : `Showing ${filteredVideos.length.toLocaleString()} videos across ${groupedByUniv.length.toLocaleString()} universities`}
        </span>
      </div>

      {/* GRID VIEW */}
      {viewMode === "grid" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedVideos.map((v) => (
              <article
                key={v.id}
                className="nb-box bg-white overflow-hidden flex flex-col justify-between group"
              >
                <button
                  type="button"
                  onClick={() => setActiveVideo(v)}
                  className="text-left cursor-pointer"
                >
                  <div className="relative aspect-video bg-stone-900 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`}
                      alt={v.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/35 transition flex items-center justify-center">
                      <span className="w-12 h-12 rounded-full bg-[#DC2626] text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </div>
                    <span className="absolute top-2 left-2 rounded bg-[#18181B]/85 text-[#FDE047] px-2 py-0.5 text-[10px] font-black">
                      {v.tag}
                    </span>
                    <span className="absolute bottom-2 right-2 rounded bg-black/80 text-white px-1.5 py-0.5 text-[10px] font-bold">
                      {v.views} · {v.duration}
                    </span>
                  </div>

                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <UniversityEmblem
                        shortName={v.univShort}
                        color={v.univColor}
                        logoUrl={v.univLogoUrl}
                        countryCode={v.univCountryCode}
                        size="xs"
                      />
                      <span className="text-[11px] font-black text-stone-700 truncate">
                        {formatUniversityName(v.univName, lang, v.univCountryCode)}
                      </span>
                    </div>
                    <h2 className="text-sm font-black leading-snug line-clamp-2 text-[#111111] group-hover:underline">
                      {v.title}
                    </h2>
                    <div className="text-[11px] font-semibold text-stone-500 truncate">
                      {v.channel}
                    </div>
                  </div>
                </button>

                <div className="px-3.5 py-2.5 border-t border-stone-100 bg-stone-50/70 flex items-center justify-between text-[11px] font-bold">
                  <Link
                    href={`/univ/${v.univSlug}`}
                    className="text-stone-600 hover:text-[#111111] inline-flex items-center gap-1"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{isKo ? "대학 라운지" : "Lounge"}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(v)}
                    className="text-[#DC2626] font-black inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{isKo ? "바로 재생" : "Play"}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>

          {filteredVideos.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 36)}
                className="nb-btn bg-[#FDE047] text-[#18181B] px-6 py-2.5 text-sm font-black cursor-pointer"
              >
                {isKo
                  ? `영상 더 보기 (${visibleCount} / ${filteredVideos.length.toLocaleString()})`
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
                      {isKo ? "개 영상" : " videos"}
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
                    <span>{isKo ? "합격 데이터" : "Admissions DB"}</span>
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {list.slice(0, 8).map((v) => (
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
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 text-white px-1.5 py-0.5 text-[10px] font-bold">
                        {v.views}
                      </span>
                    </div>
                    <div className="p-2.5 space-y-1">
                      <div className="text-[10px] font-black text-stone-500">{v.tag}</div>
                      <div className="text-xs font-black line-clamp-2 group-hover:underline">
                        {v.title}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {filteredVideos.length === 0 && (
        <div className="nb-box bg-white p-10 text-center space-y-2">
          <div className="text-sm font-black">
            {isKo ? "조건에 맞는 영상이 없습니다." : "No matching university videos found."}
          </div>
          <button
            type="button"
            onClick={() => {
              setRegionTab("ALL");
              setTagTab("ALL");
              setSelectedUniv("");
              setSearchQuery("");
            }}
            className="nb-btn bg-[#FDE047] text-[#18181B] px-4 py-1.5 text-xs font-black cursor-pointer"
          >
            {isKo ? "필터 초기화" : "Reset Filters"}
          </button>
        </div>
      )}

      {/* INLINE YOUTUBE PLAYER MODAL */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="w-full max-w-4xl bg-white rounded-2xl border-2 border-[#18181B] overflow-hidden shadow-2xl"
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

            <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-stone-50">
              <div className="text-xs font-bold text-stone-600">
                {activeVideo.channel} · {activeVideo.views} · {activeVideo.tag}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/univ/${activeVideo.univSlug}`}
                  className="rounded-lg border-2 border-[#18181B] bg-white px-3 py-1.5 text-xs font-black hover:bg-stone-100 inline-flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{isKo ? "대학 라운지 가기" : "University Lounge"}</span>
                </Link>
                <Link
                  href={`/raw?schools=${encodeURIComponent(activeVideo.univSlug)}`}
                  className="rounded-lg border-2 border-[#18181B] bg-[#FDE047] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>{isKo ? "실제 합격 데이터" : "Admissions Data"}</span>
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
          </div>
        </div>
      )}
    </main>
  );
}
