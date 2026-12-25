"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Search,
  Globe2,
  Award,
  MapPin,
  Building2,
  ArrowRight,
  LayoutGrid,
  Table2,
  PlaySquare,
  BarChart3,
  Database,
  ChevronDown,
  X,
  BookOpen,
} from "lucide-react";
import { useApp } from "./AppContext";
import { pickText } from "@/lib/i18n";
import { getUi12 } from "@/lib/locales12";
import UniversityEmblem from "./UniversityEmblem";
import type { CoreLang, LocalizedText, StudyInKoreaInfo } from "@/lib/types";

export interface StudyInKoreaUniversity {
  slug: string;
  name: LocalizedText;
  shortName: string;
  city: string;
  type: string;
  color: string;
  logoUrl?: string;
  yieldRate: number;
  studyInKorea?: StudyInKoreaInfo;
}

export interface StudyInKoreaComparison {
  pairSlug: string;
  leftSlug: string;
  rightSlug: string;
  leftName: { ko: string; en: string; zh: string; ja: string };
  rightName: { ko: string; en: string; zh: string; ja: string };
  leftShort: string;
  rightShort: string;
  leftColor: string;
  rightColor: string;
  leftPct: number;
  rightPct: number;
  totalAdmitted: number;
}

type TrackTab = "top" | "english" | "gks" | "seoul" | "all";

const TOP_INTL_SLUGS = new Set([
  "snu",
  "yonsei",
  "korea",
  "kaist",
  "postech",
  "skku",
  "sogang",
  "hanyang",
  "cau",
  "khu",
  "hufs",
  "uos",
  "ewha",
  "konkuk",
  "dongguk",
  "hongik",
  "unist",
  "gist",
  "pnu",
  "knu",
  "karts",
  "seoularts",
  "ajou",
  "inha",
]);

const COPY: Record<
  CoreLang,
  {
    badge: string;
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    compareHeading: string;
    compareAllBtn: string;
    directoryHeading: string;
    openLounge: string;
    compareVsSnu: string;
    loadMore: string;
    tabs: Record<TrackTab, string>;
    quickMenuTitle: string;
  }
> = {
  ko: {
    badge: "STUDY IN KOREA · 2027 HUB",
    title: "한국 유학 핵심 가이드 & 대학 비교",
    subtitle:
      "복잡하게 흩어진 정보를 한눈에 압축했습니다. 영어트랙·GKS 장학금·TOPIK 요건·실제 크로스어드밋 스코어·유튜브 캠퍼스 투어까지 관심 있는 메뉴만 골라 바로 확인하세요.",
    searchPlaceholder: "원하는 한국 대학 검색 (예: 연세대, KAIST, 성균관대, 서울예대)...",
    compareHeading: "유학생 인기 대학 VS 선택률 TOP 6",
    compareAllBtn: "전체 대학 자유 VS 비교 →",
    directoryHeading: "관심 트랙별 한국 대학 모아보기",
    openLounge: "상세·라운지",
    compareVsSnu: "VS 비교",
    loadMore: "대학 더 보기",
    tabs: {
      top: "⭐ 유학 인기 TOP",
      english: "🇬🇧 영어트랙",
      gks: "🏆 GKS 장학",
      seoul: "🏙️ 서울 소재",
      all: "🔍 전체 대학",
    },
    quickMenuTitle: "관심 있는 메뉴로 바로 이동",
  },
  en: {
    badge: "STUDY IN KOREA · 2027 HUB",
    title: "Study in Korea — Quick Hub & University Comparison",
    subtitle:
      "Compare top Korean universities by English-taught tracks, GKS scholarships, TOPIK requirements, real Cross-Admit enrollment stats, and campus YouTube tours — without endless scrolling.",
    searchPlaceholder: "Search Korean university (e.g. Yonsei, KAIST, SNU, SKKU)...",
    compareHeading: "Top 6 Korean Cross-Admit Matchups",
    compareAllBtn: "Compare Any Korean Universities →",
    directoryHeading: "Browse Korean Universities by Track",
    openLounge: "Details",
    compareVsSnu: "VS Stats",
    loadMore: "Show More Universities",
    tabs: {
      top: "⭐ Top for Int'l",
      english: "🇬🇧 English Track",
      gks: "🏆 GKS Scholarship",
      seoul: "🏙️ Seoul Campuses",
      all: "🔍 All Universities",
    },
    quickMenuTitle: "Jump to What You Need",
  },
  zh: {
    badge: "韩国留学 · 2027 精选中心",
    title: "韩国留学核心指南与名校对比",
    subtitle:
      "精简核心信息：按英文授课项目、GKS韩国政府奖学金、TOPIK要求、真实双录取选择率及校园视频分类筛选，点击感兴趣的项目即可深入查看。",
    searchPlaceholder: "搜索韩国大学（如：延世、高丽、成均馆、首尔大）...",
    compareHeading: "热门韩国名校双录取选择率 TOP 6",
    compareAllBtn: "自由对比任意韩国大学 →",
    directoryHeading: "按留学方向筛选韩国大学",
    openLounge: "查看详情",
    compareVsSnu: "双录取对比",
    loadMore: "展开更多大学",
    tabs: {
      top: "⭐ 热门名校",
      english: "🇬🇧 英文授课",
      gks: "🏆 GKS奖学金",
      seoul: "🏙️ 首尔地区",
      all: "🔍 全部大学",
    },
    quickMenuTitle: "快速进入感兴趣栏目",
  },
  ja: {
    badge: "韓国留学 · 2027 ガイドハブ",
    title: "韓国留学ガイド & 人気大学比較ハブ",
    subtitle:
      "英語トラック・GKS奨学金・TOPIK要件・実際のW合格進学率・キャンパス動画まで、知りたい項目だけをコンパクトに比較できます。",
    searchPlaceholder: "韓国の大学を検索（例：延世、高麗、ソウル大、KAIST）...",
    compareHeading: "韓国人気大学 W合格進学率 TOP 6",
    compareAllBtn: "韓国大学を自由に比較 →",
    directoryHeading: "目的別・韓国大学ピックアップ",
    openLounge: "詳細を見る",
    compareVsSnu: "VS比較",
    loadMore: "さらに表示",
    tabs: {
      top: "⭐ 留学人気TOP",
      english: "🇬🇧 英語トラック",
      gks: "🏆 GKS奨学金",
      seoul: "🏙️ ソウル所在",
      all: "🔍 全大学",
    },
    quickMenuTitle: "気になるメニューへ移動",
  },
};

const INITIAL_SHOW = 12;

export default function StudyInKoreaClient({
  universities,
  featuredComparisons,
}: {
  universities: StudyInKoreaUniversity[];
  featuredComparisons: StudyInKoreaComparison[];
}) {
  const { lang } = useApp();
  const ui = getUi12(lang);
  const baseCopy = (COPY as Record<string, typeof COPY.en>)[lang] || COPY.en;
  const copy =
    lang === "ko" || lang === "en" || lang === "ja" || lang === "zh"
      ? baseCopy
      : { ...baseCopy, title: ui.tools.sikTitle, subtitle: ui.tools.sikSub, openLounge: ui.common.detail };
  const isKo = lang === "ko";

  const [trackTab, setTrackTab] = useState<TrackTab>("top");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_SHOW);

  const stats = useMemo(() => {
    const englishCount = universities.filter((u) => u.studyInKorea?.englishTrack).length;
    const gksCount = universities.filter((u) => u.studyInKorea?.gksAvailable).length;
    const seoulCount = universities.filter(
      (u) => u.city.toLowerCase().includes("seoul") || u.city.includes("서울")
    ).length;
    return { total: universities.length, englishCount, gksCount, seoulCount };
  }, [universities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    // If user types a search query, search across ALL 252 universities automatically
    const pool = q
      ? universities
      : universities.filter((u) => {
          if (trackTab === "top") {
            return TOP_INTL_SLUGS.has(u.slug) || Boolean(u.studyInKorea?.englishTrack);
          }
          if (trackTab === "english") return Boolean(u.studyInKorea?.englishTrack);
          if (trackTab === "gks") return Boolean(u.studyInKorea?.gksAvailable);
          if (trackTab === "seoul") {
            return u.city.toLowerCase().includes("seoul") || u.city.includes("서울");
          }
          return true;
        });

    if (!q) return pool;
    return pool.filter(
      (u) =>
        u.name.ko.toLowerCase().includes(q) ||
        u.name.en.toLowerCase().includes(q) ||
        u.name.zh.toLowerCase().includes(q) ||
        u.name.ja.toLowerCase().includes(q) ||
        u.shortName.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
    );
  }, [universities, search, trackTab]);

  const visibleUnis = filtered.slice(0, visibleCount);

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-7">
      {/* 1. COMPACT HERO + 4 ACTIONABLE HUB SHORTCUTS */}
      <section className="nb-box bg-white p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="bg-[#18181B] text-[#FDE047] rounded-md px-2.5 py-1 text-xs font-black inline-flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{copy.badge}</span>
          </span>
          <span className="text-xs font-bold text-stone-500">
            {stats.total} {isKo ? "개 한국 대학 수록" : "Korean Universities"} ·{" "}
            {isKo ? `영어트랙 ${stats.englishCount}곳 · GKS ${stats.gksCount}곳` : `${stats.englishCount} English Tracks · ${stats.gksCount} GKS`}
          </span>
        </div>

        <div className="space-y-2 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{copy.title}</h1>
          <p className="text-xs sm:text-sm font-medium text-stone-600 leading-relaxed">
            {copy.subtitle}
          </p>
        </div>

        {/* 4 Clean Hub Shortcut Cards ("관심 있는 메뉴 → 더 자세히 보기") */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <Link
            href="/vs"
            className="rounded-xl border-2 border-[#18181B] bg-[#FEF9C3] hover:bg-[#FDE047] p-4 transition flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between">
              <BarChart3 className="w-5 h-5 text-[#18181B]" />
              <ArrowRight className="w-4 h-4 text-[#18181B]" />
            </div>
            <div>
              <div className="text-sm font-black">
                {isKo ? "한국 대학 VS 비교" : "Korean Univ. VS Arena"}
              </div>
              <div className="text-[11px] font-semibold text-stone-700 mt-0.5">
                {isKo ? "연대 vs 고대·서성한 실제 선택률" : "Real dual-admit enrollment splits"}
              </div>
            </div>
          </Link>

          <Link
            href="/youtube?region=KR&topic=abroad"
            className="rounded-xl border-2 border-[#18181B] bg-white hover:bg-stone-50 p-4 transition flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between">
              <PlaySquare className="w-5 h-5 text-[#DC2626]" />
              <ArrowRight className="w-4 h-4 text-stone-500" />
            </div>
            <div>
              <div className="text-sm font-black">
                {isKo ? "한국유학 · 캠퍼스 유튜브" : "Korea Campus YouTube"}
              </div>
              <div className="text-[11px] font-semibold text-stone-600 mt-0.5">
                {isKo ? "중문·일문·영문 유학 브이로그 & 투어" : "Campus tours, GKS & student vlogs"}
              </div>
            </div>
          </Link>

          <Link
            href="/raw?region=KR"
            className="rounded-xl border-2 border-[#18181B] bg-white hover:bg-stone-50 p-4 transition flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between">
              <Database className="w-5 h-5 text-blue-700" />
              <ArrowRight className="w-4 h-4 text-stone-500" />
            </div>
            <div>
              <div className="text-sm font-black">
                {isKo ? "한국 합격 로우 데이터" : "Korea Admissions Raw DB"}
              </div>
              <div className="text-[11px] font-semibold text-stone-600 mt-0.5">
                {isKo ? "TOPIK·장학금·실제 합격 후기 검색" : "Search TOPIK, specs & real reviews"}
              </div>
            </div>
          </Link>

          <Link
            href="/map?filter=studyInKorea"
            className="rounded-xl border-2 border-[#18181B] bg-white hover:bg-stone-50 p-4 transition flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between">
              <MapPin className="w-5 h-5 text-emerald-700" />
              <ArrowRight className="w-4 h-4 text-stone-500" />
            </div>
            <div>
              <div className="text-sm font-black">
                {isKo ? "한국 캠퍼스 지도 탐색" : "Interactive Korea Map"}
              </div>
              <div className="text-[11px] font-semibold text-stone-600 mt-0.5">
                {isKo ? "서울·지방 캠퍼스 위치 한눈에 보기" : "Explore Seoul & regional campuses"}
              </div>
            </div>
          </Link>
        </div>

        {/* Highlight Banner to Integrated Guides + Cost Calculator + Free PDF Library */}
        <Link
          href="/guides"
          className="rounded-xl border-2 border-[#18181B] bg-[#A3E635] hover:bg-[#bef264] px-4 py-3.5 transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#18181B] text-[#FDE047] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-black text-[#18181B]">
                {lang === "zh"
                  ? "📚 韩国留学博客 · 1年费用计算器 · D-Day签证清单 · 免费PDF资料库"
                  : lang === "ja"
                  ? "📚 韓国留学ガイド · 1年費用計算機 · D-Dayチェックリスト · 無料PDF資料室"
                  : lang === "vi"
                  ? "📚 Cẩm nang Du học Hàn Quốc · Tính chi phí bằng VND · Checklist D-2 · PDF Miễn phí"
                  : isKo
                  ? "📚 한국 유학·입시 가이드 · 1년 유학 비용 계산기 · D-Day 체크리스트 · 무료 PDF 자료실"
                  : "📚 Study in Korea Guides · 1-Year Cost Calculator · D-Day Checklist · Free PDF Kit"}
              </div>
              <div className="text-xs font-bold text-[#18181B]/80">
                {lang === "zh"
                  ? "学费/房租/TOPIK奖学金一键换算(KRW·CNY·USD) + 2026免费PDF留学指南下载"
                  : lang === "ja"
                  ? "学費・家賃・TOPIK奨学金を日本円/ウォン自動換算 + 2026無料PDF保存"
                  : lang === "vi"
                  ? "Tính học phí, nhà ở & học bổng TOPIK đổi sang VND + Tải miễn phí PDF 2026"
                  : isKo
                  ? "등록금·기숙사·원룸·TOPIK 장학금 5개 통화 자동 계산 + 2026 무료 스타터킷 PDF 다운로드"
                  : "Auto-calculate tuition, housing & TOPIK scholarships in 5 currencies + Free 2026 Starter Kit PDF"}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black shrink-0">
            {isKo ? "가이드·자료실 열기" : "Open Guides & Kit"} <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </section>

      {/* 2. TOP 6 CROSS-ADMIT MATCHUPS (FIXED CLEAN PERCENTAGES) */}
      {featuredComparisons.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              {copy.compareHeading}
            </h2>
            <Link href="/vs" className="text-xs font-black text-stone-700 hover:text-[#111111] underline">
              {copy.compareAllBtn}
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {featuredComparisons.map((c) => {
              const lPct = Number(c.leftPct.toFixed(1));
              const rPct = Number((100 - lPct).toFixed(1));
              return (
                <Link
                  key={c.pairSlug}
                  href={`/vs/${c.pairSlug}`}
                  className="nb-box-sm bg-white p-4 space-y-2.5 hover:-translate-y-0.5 transition block"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-black">
                    <span className="truncate">{pickText(c.leftName, lang)}</span>
                    <span className="bg-[#18181B] text-[#FDE047] rounded px-1.5 py-0.5 text-[10px] shrink-0">
                      VS
                    </span>
                    <span className="truncate text-right">{pickText(c.rightName, lang)}</span>
                  </div>

                  {/* Clean percentage numbers above the bar so narrow slices NEVER clip */}
                  <div className="flex items-center justify-between text-sm font-black tabular">
                    <span style={{ color: c.leftColor }}>{lPct.toFixed(1)}%</span>
                    <span style={{ color: c.rightColor }}>{rPct.toFixed(1)}%</span>
                  </div>

                  <div className="h-3 rounded-full border border-[#18181B] bg-stone-100 flex overflow-hidden">
                    <div
                      style={{ width: `${lPct}%`, backgroundColor: c.leftColor }}
                      className="h-full"
                    />
                    <div
                      style={{ width: `${rPct}%`, backgroundColor: c.rightColor }}
                      className="h-full"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-bold text-stone-500 pt-0.5">
                    <span>
                      {c.totalAdmitted > 0
                        ? `n=${c.totalAdmitted.toLocaleString()}`
                        : isKo
                        ? "선호도 모델"
                        : "Yield Model"}
                    </span>
                    <span className="text-[#18181B] font-black inline-flex items-center gap-0.5">
                      {isKo ? "자세히 보기" : "Details"} <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. COMPACT CURATED DIRECTORY (TOP 12 DEFAULT + TRACK TABS + LOAD MORE) */}
      <section className="nb-box bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              {copy.directoryHeading}
            </h2>
            <p className="text-xs font-semibold text-stone-500">
              {isKo
                ? `현재 조건 ${filtered.length}개교 중 ${visibleUnis.length}개교 표시 — 원하는 트랙을 고르거나 대학명을 검색하세요.`
                : `Showing ${visibleUnis.length} of ${filtered.length} universities — pick a track or search below.`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleCount(INITIAL_SHOW);
                }}
                placeholder={copy.searchPlaceholder}
                className="w-full rounded-lg border-2 border-[#18181B] bg-white pl-8 pr-7 py-1.5 text-xs font-bold focus:outline-none focus:bg-[#FEF9C3]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="inline-flex rounded-lg border-2 border-[#18181B] overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`px-2.5 py-1.5 text-xs font-black cursor-pointer ${
                  viewMode === "grid" ? "bg-[#18181B] text-[#FDE047]" : "bg-white text-stone-700"
                }`}
                title="Grid"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-2.5 py-1.5 text-xs font-black cursor-pointer ${
                  viewMode === "table" ? "bg-[#18181B] text-[#FDE047]" : "bg-white text-stone-700"
                }`}
                title="Table"
              >
                <Table2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Track Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {(["top", "english", "gks", "seoul", "all"] as TrackTab[]).map((tab) => {
            const active = !search && trackTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setTrackTab(tab);
                  setSearch("");
                  setVisibleCount(INITIAL_SHOW);
                }}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-black border cursor-pointer transition ${
                  active
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-[#FEF9C3]"
                }`}
              >
                {copy.tabs[tab]}
              </button>
            );
          })}
        </div>

        {/* GRID VIEW (Compact 12-card slice by default) */}
        {viewMode === "grid" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visibleUnis.map((u) => (
              <div
                key={u.slug}
                className="rounded-xl border-2 border-stone-200 hover:border-[#18181B] bg-stone-50/50 p-4 flex flex-col justify-between gap-3 transition"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <UniversityEmblem
                      shortName={u.shortName}
                      color={u.color}
                      logoUrl={u.logoUrl}
                      countryCode="KR"
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-black truncate">
                        {pickText(u.name, lang)}
                      </div>
                      <div className="text-[11px] font-semibold text-stone-500 truncate">
                        {u.city} · {u.type}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 text-[10.5px] font-black">
                    {u.studyInKorea?.englishTrack && (
                      <span className="rounded bg-blue-100 text-blue-800 px-2 py-0.5 inline-flex items-center gap-1">
                        <Globe2 className="w-3 h-3" /> English Track
                      </span>
                    )}
                    {u.studyInKorea?.gksAvailable && (
                      <span className="rounded bg-emerald-100 text-emerald-800 px-2 py-0.5 inline-flex items-center gap-1">
                        <Award className="w-3 h-3" /> GKS
                      </span>
                    )}
                    {u.studyInKorea?.topikRequirement && (
                      <span className="rounded bg-stone-200 text-stone-700 px-2 py-0.5">
                        {u.studyInKorea.topikRequirement}
                      </span>
                    )}
                  </div>

                  {u.studyInKorea?.tuitionSummary && (
                    <div className="text-[11px] font-semibold text-stone-600 line-clamp-1">
                      {isKo ? "등록금: " : "Tuition: "}
                      {u.studyInKorea.tuitionSummary}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-stone-200">
                  <Link
                    href={`/univ/${u.slug}`}
                    className="flex-1 text-center rounded-lg bg-[#18181B] text-[#FDE047] hover:bg-stone-800 py-1.5 text-xs font-black inline-flex items-center justify-center gap-1 transition"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{copy.openLounge}</span>
                  </Link>
                  <Link
                    href={u.slug === "snu" ? "/vs/snu-vs-yonsei" : `/vs/snu-vs-${u.slug}`}
                    className="rounded-lg border border-stone-300 bg-white hover:bg-[#FEF9C3] px-3 py-1.5 text-xs font-black transition"
                  >
                    {copy.compareVsSnu}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* COMPACT COMPARISON TABLE VIEW */}
        {viewMode === "table" && (
          <div className="overflow-x-auto border border-stone-200 rounded-xl">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-stone-100 border-b border-stone-200 text-left font-black text-stone-700">
                  <th className="px-3 py-2.5">{isKo ? "대학" : "University"}</th>
                  <th className="px-3 py-2.5">{isKo ? "도시" : "City"}</th>
                  <th className="px-3 py-2.5">{isKo ? "영어트랙" : "English"}</th>
                  <th className="px-3 py-2.5">GKS</th>
                  <th className="px-3 py-2.5">TOPIK</th>
                  <th className="px-3 py-2.5">{isKo ? "등록금" : "Tuition"}</th>
                  <th className="px-3 py-2.5 text-right">{isKo ? "바로가기" : "Action"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {visibleUnis.map((u) => (
                  <tr key={u.slug} className="hover:bg-[#FFFBEB]">
                    <td className="px-3 py-2.5 font-black whitespace-nowrap">
                      <Link href={`/univ/${u.slug}`} className="hover:underline inline-flex items-center gap-2">
                        <UniversityEmblem
                          shortName={u.shortName}
                          color={u.color}
                          logoUrl={u.logoUrl}
                          countryCode="KR"
                          size="xs"
                        />
                        <span>{pickText(u.name, lang)}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-stone-600 whitespace-nowrap">{u.city}</td>
                    <td className="px-3 py-2.5 font-bold">
                      {u.studyInKorea?.englishTrack ? "✓ Yes" : "-"}
                    </td>
                    <td className="px-3 py-2.5 font-bold">
                      {u.studyInKorea?.gksAvailable ? "✓ GKS" : "-"}
                    </td>
                    <td className="px-3 py-2.5 text-stone-600">
                      {u.studyInKorea?.topikRequirement || "-"}
                    </td>
                    <td className="px-3 py-2.5 text-stone-600">
                      {u.studyInKorea?.tuitionSummary || "-"}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <Link
                        href={`/univ/${u.slug}`}
                        className="font-black text-[#18181B] hover:underline"
                      >
                        {copy.openLounge} →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Load More Button (keeps initial page crisp & compact!) */}
        {filtered.length > visibleCount && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 12)}
              className="nb-btn bg-[#FDE047] text-[#18181B] px-5 py-2 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
              <span>
                {copy.loadMore} ({visibleCount} / {filtered.length})
              </span>
            </button>
          </div>
        )}
      </section>

      {/* 4. STUDY IN KOREA VERIFIED PARTNERS ECOSYSTEM & BUSINESS ONBOARDING */}
      <section className="nb-box bg-[#18181B] text-white p-5 sm:p-7 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-block rounded-md bg-[#A3E635] text-[#111111] px-2.5 py-0.5 text-[11px] font-black">
              STUDY IN KOREA · OFFICIAL PARTNERS
            </span>
            <h2 className="text-lg sm:text-2xl font-black tracking-tight">
              {isKo
                ? "한국 유학 원스톱 파트너스 — 입시·어학·주거·이사·비자·유심"
                : "Study in Korea One-Stop Partners — Admissions, Housing, Visa, Moving & SIM"}
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 font-medium leading-relaxed">
              {isKo
                ? "한국으로 유학 오는 외국인 학생들에게 입시 컨설팅, TOPIK 어학원, 외국인 원룸/쉐어하우스, 공항픽업·소형이사, D-2 비자 행정사, 유심/해외송금을 연결합니다. 공식 파트너 입점 및 광고 단가표를 확인하세요."
                : "Verified services for international students arriving in Korea: admissions consulting, TOPIK academies, student housing, airport pickup & moving, D-2 visa agencies, and eSIM/remittance. Partner with CrossAdmit today."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href="/partners"
              className="nb-btn bg-[#FDE047] text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5"
            >
              <span>{isKo ? "파트너 입점 · 광고 문의 →" : "Partner & Ad Inquiry →"}</span>
            </Link>
            <a
              href="/media-kit/CrossAdmit-Media-Kit-2026.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="nb-btn bg-white text-[#111111] px-4 py-2.5 text-xs font-black inline-flex items-center gap-1.5"
            >
              <span>{isKo ? "📄 광고 단가표 PDF" : "📄 Media Kit PDF"}</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px] font-black">
          {[
            { icon: "🎓", label: isKo ? "입시 컨설팅·유학원" : "Admissions Prep" },
            { icon: "🗣️", label: isKo ? "TOPIK·한국어학원" : "TOPIK & Korean" },
            { icon: "🏠", label: isKo ? "원룸·쉐어하우스" : "Student Housing" },
            { icon: "📦", label: isKo ? "이사·픽업·짐보관" : "Moving & Pickup" },
            { icon: "🛂", label: isKo ? "D-2 비자·행정사" : "Visa & Legal" },
            { icon: "📱", label: isKo ? "유심(eSIM)·송금" : "eSIM & Banking" },
          ].map((item) => (
            <Link
              key={item.label}
              href="/partners"
              className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 px-3 py-2.5 flex items-center gap-2 transition"
            >
              <span className="text-base">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
