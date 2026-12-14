"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  Search,
  FilePlus2,
  Building2,
  Map as MapIcon,
  Table2,
  RotateCcw,
  Download,
  Navigation,
  ChevronDown,
  ChevronRight,
  Database,
  Award,
  ArrowUpDown,
} from "lucide-react";
import type {
  LiveWireRecord,
  LiveWireSchoolFacet,
  ProgramTrack,
  TestCategory,
} from "@/app/api/livewire/route";
import LiveDecisionTicker, { type TickerItem } from "@/components/LiveDecisionTicker";
import { COUNTRY_VIEWS } from "@/components/LiveWireChairpediaMap";

const UniversityOfferMap = dynamic(
  () => import("@/components/LiveWireChairpediaMap"),
  {
    ssr: false,
    loading: () => (
      <div className="nb-box bg-white h-[420px] lg:h-[640px] flex items-center justify-center text-sm font-black">
        분포 지도를 불러오는 중입니다...
      </div>
    ),
  }
);

const PAGE_SIZE = 50;
const REGION_ORDER = ["ALL", "US", "JP", "KR", "CA", "EU", "CN", "IN", "LATAM", "ASIA", "AU", "MEA"] as const;

const TRACK_LABELS: Record<ProgramTrack | "ALL", string> = {
  ALL: "전체 과정",
  undergrad: "해외 학부",
  kr: "국내 수시·정시",
  mba: "MBA",
  grad: "대학원 (MS/PhD)",
  law: "로스쿨 (JD)",
  transfer: "편입 (Transfer)",
};

const TEST_LABELS: Record<TestCategory | "ALL", string> = {
  ALL: "전체 시험",
  "SAT/ACT": "SAT / ACT",
  "GMAT/GRE": "GMAT / GRE",
  LSAT: "LSAT",
  KR: "수능 / 내신 / TOPIK",
  "IB/AP": "IB / AP / A-Level",
  OTHER: "기타",
};

interface SummaryStats {
  total: number;
  multi2Plus: number;
  multi3Plus: number;
  multi4Plus: number;
  withSpecs: number;
  withReview: number;
  withScholarship: number;
}

function escapeCsvCell(v: string | number | undefined): string {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  if (s.includes(",") || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

interface AdmMetaCache {
  schoolFacets: LiveWireSchoolFacet[];
  regionCounts: Record<string, number>;
  summary: SummaryStats | null;
}

let cachedAdmMeta: AdmMetaCache | null = null;

function AdmissionsDatasetInner() {
  const searchParams = useSearchParams();

  const [records, setRecords] = useState<LiveWireRecord[]>([]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [mapCounts, setMapCounts] = useState<Array<{ slug: string; enrolled: number; also: number }>>([]);
  const [schoolFacets, setSchoolFacets] = useState<LiveWireSchoolFacet[]>(
    () => cachedAdmMeta?.schoolFacets || []
  );
  const [regionCounts, setRegionCounts] = useState<Record<string, number>>(
    () => cachedAdmMeta?.regionCounts || {}
  );
  const [summary, setSummary] = useState<SummaryStats | null>(() => cachedAdmMeta?.summary || null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Filters
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(t);
  }, [query]);

  const [regionFilter, setRegionFilter] = useState<string>(
    (searchParams.get("region") || "ALL").toUpperCase()
  );
  const [schoolSlug, setSchoolSlug] = useState<string>(searchParams.get("school") || "ALL");
  const [offerFilter, setOfferFilter] = useState<"ALL" | "2+" | "3+" | "4+" | "1">(
    (searchParams.get("offers") as "ALL" | "2+" | "3+" | "4+" | "1") || "ALL"
  );
  const [trackFilter, setTrackFilter] = useState<ProgramTrack | "ALL">("ALL");
  const [yearFilter, setYearFilter] = useState<string>("ALL");
  const [testFilter, setTestFilter] = useState<TestCategory | "ALL">("ALL");
  const [specsOnly, setSpecsOnly] = useState(false);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [scholarshipOnly, setScholarshipOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"rich" | "offers" | "year">("rich");

  // Layout: Clean Raw Dataset Table by default, or Split Table + Map!
  const [showMap, setShowMap] = useState<boolean>(
    searchParams.get("view") === "map"
  );
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [focusedRecord, setFocusedRecord] = useState<LiveWireRecord | null>(null);

  const buildQueryParams = useCallback(
    (opts: { offset: number; limit: number; includeMeta?: boolean; includeMap?: boolean; isExport?: boolean }) => {
      const p = new URLSearchParams();
      p.set("mode", "query");
      p.set("offset", String(opts.offset));
      p.set("limit", String(opts.limit));
      if (opts.includeMeta) p.set("meta", "1");
      if (opts.includeMap) p.set("includeMap", "1");
      if (opts.isExport) p.set("export", "1");
      if (regionFilter !== "ALL") p.set("region", regionFilter);
      if (schoolSlug !== "ALL") p.set("schools", schoolSlug);
      if (offerFilter !== "ALL") p.set("offers", offerFilter);
      if (trackFilter !== "ALL") p.set("programTrack", trackFilter);
      if (yearFilter !== "ALL") p.set("year", yearFilter);
      if (testFilter !== "ALL") p.set("test", testFilter);
      if (specsOnly) p.set("specs", "1");
      if (reviewOnly) p.set("review", "1");
      if (scholarshipOnly) p.set("scholarship", "1");
      if (debouncedQuery.trim()) p.set("q", debouncedQuery.trim());
      if (sortBy !== "rich") p.set("sort", sortBy);
      return p;
    },
    [
      regionFilter,
      schoolSlug,
      offerFilter,
      trackFilter,
      yearFilter,
      testFilter,
      specsOnly,
      reviewOnly,
      scholarshipOnly,
      debouncedQuery,
      sortBy,
    ]
  );

  // Shared globally CDN-cached metadata fetch (~15ms cold, ~40ms CDN HIT)
  useEffect(() => {
    if (cachedAdmMeta) return;
    let active = true;
    fetch("/api/livewire?mode=meta")
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json.success || !json.schoolFacets) return;
        cachedAdmMeta = {
          schoolFacets: json.schoolFacets || [],
          regionCounts: json.regionCounts || {},
          summary: json.summary || null,
        };
        setSchoolFacets(cachedAdmMeta.schoolFacets);
        setRegionCounts(cachedAdmMeta.regionCounts);
        setSummary(cachedAdmMeta.summary);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const qs = buildQueryParams({
      offset: 0,
      limit: PAGE_SIZE,
      includeMeta: false,
      includeMap: showMap,
    });
    fetch(`/api/livewire?${qs.toString()}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((json) => {
        if (controller.signal.aborted) return;
        if (json.success) {
          setRecords(json.records || []);
          setTotalFiltered(typeof json.totalFiltered === "number" ? json.totalFiltered : (json.records || []).length);
          setHasMore(Boolean(json.hasMore));
          if (Array.isArray(json.mapCounts)) setMapCounts(json.mapCounts);
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError") console.error("[/admissions] query failed:", err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [buildQueryParams, showMap]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const qs = buildQueryParams({
        offset: records.length,
        limit: PAGE_SIZE,
        includeMeta: false,
      });
      const res = await fetch(`/api/livewire?${qs.toString()}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.records)) {
        setRecords((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          return [...prev, ...json.records.filter((r: LiveWireRecord) => !seen.has(r.id))];
        });
        setHasMore(Boolean(json.hasMore));
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const resetFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setRegionFilter("ALL");
    setSchoolSlug("ALL");
    setOfferFilter("ALL");
    setTrackFilter("ALL");
    setYearFilter("ALL");
    setTestFilter("ALL");
    setSpecsOnly(false);
    setReviewOnly(false);
    setScholarshipOnly(false);
    setSortBy("rich");
    setFocusedRecord(null);
  };

  const regionFilteredFacets = useMemo(() => {
    if (regionFilter === "ALL") return schoolFacets;
    if (regionFilter === "EU") return schoolFacets.filter((f) => f.region === "EU" || f.region === "UK");
    return schoolFacets.filter((f) => f.region === regionFilter);
  }, [schoolFacets, regionFilter]);

  const dynamicBottomTickerItems = useMemo<TickerItem[]>(() => {
    const source = records.filter((r) => r.offerCount >= 2).slice(0, 20);
    if (source.length < 4) return [];
    return source.map((r) => {
      const otherSlug = r.alsoAdmitted.find((a) => a.slug)?.slug;
      return {
        id: `dyn-${r.id}`,
        href:
          r.registeredSlug && otherSlug
            ? `/vs/${r.registeredSlug}-vs-${otherSlug}`
            : r.detailHref,
        offerCount: r.offerCount,
        registeredShort: r.registeredShort,
        registeredName: r.registeredUniversity,
        registeredColor: r.registeredColor,
        major: r.major,
        alsoShorts: r.alsoAdmitted.slice(0, 3).map((a) => a.shortName),
        specBadge: [r.gpa ? `GPA ${r.gpa}` : "", r.testScore || ""].filter(Boolean).join(" · "),
        scholarship: r.scholarship,
        reviewSnippet: r.review ? r.review.slice(0, 68) : undefined,
        year: r.year,
      };
    });
  }, [records]);

  const handleExportCsv = async () => {
    let exportList = records;
    if (records.length < totalFiltered) {
      const qs = buildQueryParams({
        offset: 0,
        limit: Math.min(5000, Math.max(totalFiltered, 500)),
        includeMeta: false,
        isExport: true,
      });
      const res = await fetch(`/api/livewire?${qs.toString()}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.records)) exportList = json.records;
    }
    const header = [
      "year",
      "region",
      "offer_count",
      "enrolled_university",
      "major",
      "also_admitted",
      "admission_type",
      "gpa",
      "test_score",
      "scholarship",
      "review",
    ];
    const rows = exportList.map((r) => [
      r.year,
      r.registeredRegion,
      r.offerCount,
      r.registeredUniversity,
      r.major,
      r.alsoAdmitted.map((a) => a.name).join(" | "),
      r.admissionType,
      r.gpa || "",
      r.testScore || "",
      r.scholarship || "",
      r.review || "",
    ]);
    const csv =
      "\uFEFF" +
      [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crossadmit-dataset-${regionFilter.toLowerCase()}-${exportList.length}rows.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleRecords = records;
  const hasActiveFilter =
    query !== "" ||
    regionFilter !== "ALL" ||
    schoolSlug !== "ALL" ||
    offerFilter !== "ALL" ||
    trackFilter !== "ALL" ||
    yearFilter !== "ALL" ||
    testFilter !== "ALL" ||
    specsOnly ||
    reviewOnly ||
    scholarshipOnly;

  const handleSelectRegion = (reg: string) => {
    setRegionFilter(reg);
    setSchoolSlug("ALL");
    setFocusedRecord(null);
  };

  const handleLocateRecordOnMap = (r: LiveWireRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMap(true);
    setFocusedRecord(focusedRecord?.id === r.id ? null : r);
  };

  return (
    <div className="space-y-0">
      <main
        className={`${
          showMap ? "max-w-[1460px]" : "max-w-7xl"
        } mx-auto px-4 py-5 sm:py-6 space-y-4`}
      >
        {/* 1. Crisp Dataset Header Strip */}
        <section className="nb-box bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold">
                <span className="bg-[#111111] text-[#FDE047] px-2 py-0.5 inline-flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  <span>OPEN ADMISSION DATASET</span>
                </span>
                <span className="text-stone-600">
                  rows: <strong>{(summary?.total || records.length).toLocaleString()}</strong> ·
                  multi-offer: <strong>{(summary?.multi2Plus || 0).toLocaleString()}</strong> ·
                  specs: <strong>{(summary?.withSpecs || 0).toLocaleString()}</strong> ·
                  reviews: <strong>{(summary?.withReview || 0).toLocaleString()}</strong>
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                글로벌 복수합격 로우 데이터셋
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Clean 2-Mode Toggle: Raw Table vs Table + Map */}
              <div className="flex border-2 border-[#111111] bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowMap(false)}
                  className={`px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                    !showMap ? "bg-[#111111] text-[#FDE047]" : "bg-white text-[#111111]"
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>데이터 표</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowMap(true)}
                  className={`px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer border-l-2 border-[#111111] ${
                    showMap ? "bg-[#111111] text-[#FDE047]" : "bg-white text-[#111111]"
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>지도 + 표</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                className="nb-btn bg-white px-3 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                title="현재 필터링된 데이터셋을 CSV 파일로 내려받기"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV ({totalFiltered.toLocaleString()})</span>
              </button>

              <Link
                href="/crossadmit/register"
                className="nb-btn bg-[#A3E635] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>기록 추가</span>
              </Link>
            </div>
          </div>

          {/* Row 1: Country Filter Pills + Offer Count Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-stone-200">
            <div className="flex flex-wrap items-center gap-1">
              {REGION_ORDER.map((reg) => {
                const info = COUNTRY_VIEWS[reg];
                const cnt = regionCounts[reg] ?? 0;
                const active = regionFilter === reg;
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => handleSelectRegion(reg)}
                    className={`border-2 border-[#111111] px-2 py-1 text-[11px] font-black cursor-pointer inline-flex items-center gap-1 transition ${
                      active ? "bg-[#111111] text-[#FDE047]" : "bg-[#FFFBEB] hover:bg-[#FEF9C3]"
                    }`}
                  >
                    <span>
                      {info.flag} {info.label}
                    </span>
                    <span className="font-mono text-[10px] opacity-80">{cnt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {[
                { key: "ALL" as const, label: "전체" },
                { key: "2+" as const, label: "2개교+" },
                { key: "3+" as const, label: "3개교+" },
                { key: "4+" as const, label: "4개교+" },
              ].map((o) => {
                const active = offerFilter === o.key;
                return (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => {
                      setOfferFilter(o.key);
                    }}
                    className={`border-2 border-[#111111] px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                      active ? "bg-[#FDE047] text-[#111111]" : "bg-white text-stone-700"
                    }`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Compact Inline Query & Facet Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                }}
                placeholder="대학, 학과, SAT/GPA/GMAT/수능, 장학금, 후기 키워드 필터..."
                className="w-full border-2 border-[#111111] bg-[#FFFBEB] pl-8 pr-2.5 py-1.5 text-xs font-bold focus:outline-none focus:bg-[#FEF9C3]"
              />
            </div>

            <select
              value={schoolSlug}
              onChange={(e) => {
                setSchoolSlug(e.target.value);
                setFocusedRecord(null);
              }}
              className="border-2 border-[#111111] bg-white px-2 py-1.5 text-xs font-bold max-w-[200px]"
            >
              <option value="ALL">대학 전체 ({regionFilteredFacets.length})</option>
              {regionFilteredFacets.map((sf) => (
                <option key={sf.slug} value={sf.slug}>
                  {sf.name} ({sf.count})
                </option>
              ))}
            </select>

            <select
              value={trackFilter}
              onChange={(e) => {
                setTrackFilter(e.target.value as ProgramTrack | "ALL");
              }}
              className="border-2 border-[#111111] bg-white px-2 py-1.5 text-xs font-bold"
            >
              {(Object.keys(TRACK_LABELS) as Array<ProgramTrack | "ALL">).map((k) => (
                <option key={k} value={k}>
                  {TRACK_LABELS[k]}
                </option>
              ))}
            </select>

            <select
              value={testFilter}
              onChange={(e) => {
                setTestFilter(e.target.value as TestCategory | "ALL");
              }}
              className="border-2 border-[#111111] bg-white px-2 py-1.5 text-xs font-bold"
            >
              {(Object.keys(TEST_LABELS) as Array<TestCategory | "ALL">).map((k) => (
                <option key={k} value={k}>
                  {TEST_LABELS[k]}
                </option>
              ))}
            </select>

            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
              }}
              className="border-2 border-[#111111] bg-white px-2 py-1.5 text-xs font-bold"
            >
              <option value="ALL">전체 연도</option>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
              <option value="2023">2023</option>
              <option value="2022-">2022 이전</option>
            </select>

            <button
              type="button"
              onClick={() => setSpecsOnly((v) => !v)}
              className={`border-2 border-[#111111] px-2 py-1.5 text-[11px] font-black cursor-pointer ${
                specsOnly ? "bg-[#38BDF8]" : "bg-white"
              }`}
            >
              스펙
            </button>
            <button
              type="button"
              onClick={() => setReviewOnly((v) => !v)}
              className={`border-2 border-[#111111] px-2 py-1.5 text-[11px] font-black cursor-pointer ${
                reviewOnly ? "bg-[#A3E635]" : "bg-white"
              }`}
            >
              후기
            </button>
            <button
              type="button"
              onClick={() => setScholarshipOnly((v) => !v)}
              className={`border-2 border-[#111111] px-2 py-1.5 text-[11px] font-black cursor-pointer ${
                scholarshipOnly ? "bg-[#FDE047]" : "bg-white"
              }`}
            >
              장학
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-black text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>초기화</span>
              </button>
            )}
          </div>
        </section>

        {/* 2. RAW DATASET TABLE (+ Optional Split Map) */}
        <div
          className={
            showMap
              ? "grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
              : "space-y-4"
          }
        >
          {/* Optional Right Map Panel */}
          {showMap && (
            <div className="lg:col-span-5 lg:order-2 lg:sticky lg:top-24">
              <UniversityOfferMap
                filteredRecords={visibleRecords}
                schoolFacets={schoolFacets}
                serverMapCounts={mapCounts}
                regionFilter={regionFilter}
                selectedSchoolSlug={schoolSlug}
                focusedRecord={focusedRecord}
                onSelectSchool={(slug) => {
                  setSchoolSlug(slug);
                  setFocusedRecord(null);
                }}
                onClearFocusedRecord={() => setFocusedRecord(null)}
                onSelectRegion={handleSelectRegion}
              />
            </div>
          )}

          {/* Raw Dataset Table Panel */}
          <div className={showMap ? "lg:col-span-7 lg:order-1" : "w-full"}>
            <div className="nb-box bg-white overflow-hidden">
              {/* Table Meta Bar */}
              <div className="px-3.5 py-2 bg-[#111111] text-white flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span>
                  SHOWING <strong>{visibleRecords.length}</strong> /{" "}
                  <strong>{totalFiltered.toLocaleString()}</strong> ROWS (행 클릭 시 원문 후기·활동 펼침)
                </span>
                <div className="flex items-center gap-2">
                  <ArrowUpDown className="w-3 h-3 text-[#FDE047]" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "rich" | "offers" | "year")}
                    className="bg-[#111111] text-[#FDE047] font-bold text-[11px] border border-white/30 px-1.5 py-0.5 focus:outline-none"
                  >
                    <option value="rich">정렬: 데이터 완성도순</option>
                    <option value="offers">정렬: 동시합격 개수순</option>
                    <option value="year">정렬: 최신 연도순</option>
                  </select>
                </div>
              </div>

              {loading ? (
                <div className="p-12 text-center text-sm font-black">
                  데이터셋을 불러오는 중입니다...
                </div>
              ) : totalFiltered === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <div className="text-sm font-black">조건에 일치하는 행이 없습니다.</div>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="nb-btn bg-[#FDE047] px-4 py-1.5 text-xs font-black cursor-pointer"
                  >
                    필터 초기화
                  </button>
                </div>
              ) : (
                <>
                  {/* Mobile Zero-Horizontal-Scroll Cards (< 768px) */}
                  <div className="md:hidden divide-y divide-stone-200">
                    {visibleRecords.map((r) => {
                      const isExpanded = expandedRowId === r.id;
                      const firstOtherSlug = r.alsoAdmitted.find((a) => a.slug)?.slug;
                      const vsHref =
                        r.registeredSlug && firstOtherSlug
                          ? `/vs/${r.registeredSlug}-vs-${firstOtherSlug}`
                          : null;
                      const specParts = [
                        r.gpa ? `GPA ${r.gpa}` : "",
                        r.testScore || "",
                        r.apIb || "",
                        r.scholarship ? `🏆 ${r.scholarship}` : "",
                      ].filter(Boolean);

                      return (
                        <article
                          key={`m-adm-${r.id}`}
                          onClick={() => setExpandedRowId(isExpanded ? null : r.id)}
                          className={`p-3.5 space-y-2 cursor-pointer transition ${
                            isExpanded ? "bg-[#FFFBEB]" : "bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap text-xs">
                              <span className="font-mono font-black tabular text-stone-800">{r.year}</span>
                              <span>{COUNTRY_VIEWS[r.registeredRegion]?.flag || "🌐"}</span>
                              <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700">
                                {r.admissionType || "일반"}
                              </span>
                            </div>
                            <Link
                              href={r.detailHref}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-black text-[#111111] shrink-0"
                            >
                              <span>상세 →</span>
                            </Link>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {r.registeredLogoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={r.registeredLogoUrl}
                                alt={r.registeredShort}
                                className="w-7 h-7 object-contain bg-white border border-stone-300 rounded p-0.5 shrink-0"
                                loading="lazy"
                              />
                            ) : (
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: r.registeredColor }}
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-black text-sm text-[#111111] break-words">
                                {r.registeredUniversity}
                              </div>
                              <div className="text-xs font-semibold text-stone-500 break-words">
                                {r.major}
                              </div>
                            </div>
                          </div>

                          {r.alsoAdmitted.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[11px] font-black text-stone-400">동시합격</span>
                              {r.alsoAdmitted.map((a) => (
                                <span
                                  key={a.name}
                                  className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700"
                                >
                                  {a.shortName}
                                </span>
                              ))}
                            </div>
                          )}

                          {specParts.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {specParts.map((sp, i) => (
                                <span
                                  key={i}
                                  className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900"
                                >
                                  {sp}
                                </span>
                              ))}
                            </div>
                          )}

                          {r.review && (
                            <p className={`text-[13px] font-medium text-stone-700 leading-relaxed break-words ${isExpanded ? "" : "line-clamp-3"}`}>
                              “{r.review}”
                            </p>
                          )}

                          {isExpanded && (
                            <div className="pt-2 border-t border-amber-200 flex flex-wrap gap-2">
                              <Link
                                href={r.detailHref}
                                onClick={(e) => e.stopPropagation()}
                                className="nb-btn bg-[#111111] text-[#FDE047] px-3 py-1 text-xs font-black"
                              >
                                상세 페이지 열기 →
                              </Link>
                              {vsHref && (
                                <Link
                                  href={vsHref}
                                  onClick={(e) => e.stopPropagation()}
                                  className="nb-btn bg-[#FDE047] px-3 py-1 text-xs font-black"
                                >
                                  VS 비교 분석
                                </Link>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  {/* Desktop Full Table (>= 768px) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-[13px] border-collapse">
                    <thead>
                      <tr className="bg-stone-100 border-b-2 border-[#18181B] text-xs font-black text-stone-700 whitespace-nowrap">
                        <th className="w-8 px-2.5 py-3 text-center">#</th>
                        <th className="px-3 py-3 text-left">연도</th>
                        <th className="px-3 py-3 text-left">국가</th>
                        <th className="px-3 py-3 text-left">최종 등록 (Enrolled)</th>
                        <th className="px-3 py-3 text-left">동시 합격 (Also Admitted)</th>
                        <th className="px-3 py-3 text-left">전형</th>
                        <th className="px-3 py-3 text-left">스펙 (GPA · 시험 · 장학)</th>
                        {!showMap && <th className="px-3 py-3 text-left">후기 요약</th>}
                        <th className="px-3 py-3 text-right">지도</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {visibleRecords.map((r) => {
                        const isExpanded = expandedRowId === r.id;
                        const isFocused = focusedRecord?.id === r.id;
                        const firstOtherSlug = r.alsoAdmitted.find((a) => a.slug)?.slug;
                        const vsHref =
                          r.registeredSlug && firstOtherSlug
                            ? `/vs/${r.registeredSlug}-vs-${firstOtherSlug}`
                            : null;
                        const specParts = [
                          r.gpa ? `GPA ${r.gpa}` : "",
                          r.testScore || "",
                          r.apIb || "",
                          r.scholarship ? `🏆 ${r.scholarship}` : "",
                        ].filter(Boolean);

                        return (
                          <React.Fragment key={r.id}>
                            <tr
                              onClick={() => setExpandedRowId(isExpanded ? null : r.id)}
                              className={`cursor-pointer transition ${
                                isFocused
                                  ? "bg-[#FEF9C3]"
                                  : isExpanded
                                    ? "bg-[#FFFBEB]"
                                    : "hover:bg-[#FFFBEB]"
                              }`}
                            >
                              <td className="px-2 py-2.5 text-center text-stone-400">
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 inline text-[#111111]" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 inline" />
                                )}
                              </td>

                              <td className="px-2.5 py-2.5 font-mono font-bold tabular whitespace-nowrap">
                                {r.year}
                              </td>

                              <td className="px-2.5 py-2.5 whitespace-nowrap font-bold">
                                <span title={r.registeredCountry}>
                                  {COUNTRY_VIEWS[r.registeredRegion]?.flag || "🌐"}{" "}
                                  <span className="font-mono text-[10.5px]">
                                    {r.registeredRegion}
                                  </span>
                                </span>
                              </td>

                              <td className="px-2.5 py-2.5 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  {r.registeredLogoUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={r.registeredLogoUrl}
                                      alt={r.registeredShort}
                                      className="w-6 h-6 object-contain bg-white border border-[#111111] p-0.5 shrink-0"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#111111]/40"
                                      style={{ backgroundColor: r.registeredColor }}
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <div className="font-black text-[#111111] leading-tight">
                                      {r.registeredUniversity}
                                    </div>
                                    <div className="text-[10.5px] font-semibold text-stone-500 truncate max-w-[180px]">
                                      {r.major}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td className="px-2.5 py-2.5">
                                {r.alsoAdmitted.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1 max-w-[240px]">
                                    <span
                                      className={`font-mono text-[10px] font-black px-1 py-0.5 border border-[#111111] ${
                                        r.offerCount >= 4
                                          ? "bg-[#FDE047]"
                                          : r.offerCount >= 3
                                            ? "bg-[#A3E635]"
                                            : "bg-[#38BDF8]/50"
                                      }`}
                                    >
                                      {r.offerCount}
                                    </span>
                                    {r.alsoAdmitted.slice(0, 3).map((a, idx) =>
                                      r.registeredSlug && a.slug ? (
                                        <Link
                                          key={idx}
                                          href={`/vs/${r.registeredSlug}-vs-${a.slug}`}
                                          onClick={(e) => e.stopPropagation()}
                                          className="bg-stone-100 hover:bg-[#FDE047] border border-[#111111]/40 px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap"
                                          title={`${r.registeredUniversity} vs ${a.name} 비교`}
                                        >
                                          {a.shortName}
                                        </Link>
                                      ) : (
                                        <span
                                          key={idx}
                                          className="bg-stone-100 border border-stone-300 px-1.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap"
                                        >
                                          {a.shortName}
                                        </span>
                                      )
                                    )}
                                    {r.alsoAdmitted.length > 3 && (
                                      <span className="text-[10px] font-mono text-stone-500">
                                        +{r.alsoAdmitted.length - 3}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-stone-400 font-mono text-[11px]">단일</span>
                                )}
                              </td>

                              <td className="px-2.5 py-2.5 whitespace-nowrap text-[11px] font-semibold text-stone-600">
                                {r.admissionType}
                              </td>

                              <td className="px-2.5 py-2.5 font-mono text-[11px] font-semibold text-stone-800 whitespace-nowrap max-w-[240px] truncate">
                                {specParts.length > 0 ? specParts.slice(0, 2).join(" · ") : "—"}
                              </td>

                              {!showMap && (
                                <td className="px-2.5 py-2.5 text-[11px] text-stone-600 max-w-[240px] truncate">
                                  {r.review || "—"}
                                </td>
                              )}

                              <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                                {r.registeredLat && r.registeredLng ? (
                                  <button
                                    type="button"
                                    onClick={(e) => handleLocateRecordOnMap(r, e)}
                                    className={`border border-[#111111] px-1.5 py-0.5 text-[10px] font-black cursor-pointer inline-flex items-center gap-0.5 ${
                                      isFocused
                                        ? "bg-[#111111] text-[#FDE047]"
                                        : "bg-[#FFFBEB] hover:bg-[#A3E635]"
                                    }`}
                                    title="지도에서 이 기록 위치·경로 보기"
                                  >
                                    <Navigation className="w-2.5 h-2.5" />
                                    <span>지도</span>
                                  </button>
                                ) : (
                                  <span className="text-stone-300">—</span>
                                )}
                              </td>
                            </tr>

                            {/* Expandable Raw Record Inspector Row */}
                            {isExpanded && (
                              <tr className="bg-[#FFFBEB] border-b-2 border-[#111111]">
                                <td colSpan={showMap ? 8 : 9} className="p-4 space-y-3">
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                                    <div className="bg-white border border-[#111111] p-2.5 space-y-1">
                                      <div className="text-[10px] font-mono font-bold text-stone-500">
                                        ENROLLED & ALSO ADMITTED ({r.offerCount})
                                      </div>
                                      <div className="font-black">
                                        ✓ {r.registeredUniversity} ({r.major})
                                      </div>
                                      {r.alsoAdmitted.length > 0 && (
                                        <div className="flex flex-wrap gap-1 pt-1">
                                          {r.alsoAdmitted.map((a, idx) =>
                                            r.registeredSlug && a.slug ? (
                                              <Link
                                                key={idx}
                                                href={`/vs/${r.registeredSlug}-vs-${a.slug}`}
                                                className="bg-[#FEF9C3] hover:bg-[#FDE047] border border-[#111111] px-1.5 py-0.5 text-[10.5px] font-bold"
                                              >
                                                {a.name} VS
                                              </Link>
                                            ) : (
                                              <span
                                                key={idx}
                                                className="bg-stone-100 border border-stone-300 px-1.5 py-0.5 text-[10.5px] font-bold"
                                              >
                                                {a.name}
                                              </span>
                                            )
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    <div className="bg-white border border-[#111111] p-2.5 space-y-1">
                                      <div className="text-[10px] font-mono font-bold text-stone-500">
                                        SPECS & EXTRACURRICULARS
                                      </div>
                                      <div className="font-mono text-[11px] font-bold">
                                        {specParts.length > 0 ? specParts.join(" · ") : "스펙 미기재"}
                                      </div>
                                      {r.extracurriculars && r.extracurriculars.length > 0 && (
                                        <ul className="space-y-0.5 pt-1 text-[11px] text-stone-700">
                                          {r.extracurriculars.map((ec, i) => (
                                            <li key={i} className="flex items-start gap-1">
                                              <Award className="w-3 h-3 shrink-0 mt-0.5 text-stone-500" />
                                              <span>{ec}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>

                                    <div className="bg-white border border-[#111111] p-2.5 space-y-1">
                                      <div className="text-[10px] font-mono font-bold text-stone-500">
                                        APPLICANT REVIEW ({r.sourceLabel})
                                      </div>
                                      <p className="text-xs font-semibold text-stone-800 leading-relaxed">
                                        {r.review ? `“${r.review}”` : "등록된 후기가 없습니다."}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                                    <div className="flex flex-wrap gap-2">
                                      <Link
                                        href={r.detailHref}
                                        className="nb-btn bg-[#111111] text-[#FDE047] px-3 py-1 text-[11px]"
                                      >
                                        상세 페이지 열기 →
                                      </Link>
                                      {vsHref && (
                                        <Link
                                          href={vsHref}
                                          className="nb-btn bg-[#FDE047] px-3 py-1 text-[11px]"
                                        >
                                          VS 비교 분석
                                        </Link>
                                      )}
                                      {r.registeredSlug && (
                                        <Link
                                          href={`/univ/${r.registeredSlug}`}
                                          className="nb-btn bg-white px-3 py-1 text-[11px] inline-flex items-center gap-1"
                                        >
                                          <Building2 className="w-3 h-3" />
                                          <span>{r.registeredShort} 라운지</span>
                                        </Link>
                                      )}
                                    </div>
                                    <span className="font-mono text-[10px] text-stone-500">
                                      ID: {r.id}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              )}

              {/* Pagination Load More Footer */}
              {hasMore && (
                <div className="p-3 bg-[#FFFBEB] border-t-2 border-[#111111] text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void handleLoadMore()}
                    className="nb-btn bg-[#111111] text-[#FDE047] disabled:opacity-50 px-5 py-2 text-xs font-black cursor-pointer"
                  >
                    {loadingMore
                      ? "불러오는 중..."
                      : `+50행 더 불러오기 (${visibleRecords.length.toLocaleString()} / ${totalFiltered.toLocaleString()})`}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AdmissionsDatabasePage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-7xl mx-auto px-4 py-12">
          <div className="nb-box bg-white p-10 text-center text-sm font-black">
            데이터셋을 불러오는 중입니다...
          </div>
        </main>
      }
    >
      <AdmissionsDatasetInner />
    </Suspense>
  );
}
