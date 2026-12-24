"use client";

import React, { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Database,
  Search,
  Download,
  RotateCcw,
  ArrowUpDown,
  ArrowUp,
  BadgeCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FilePlus2,
  AlignJustify,
  List,
  Copy,
  Check,
  BarChart3,
  FileJson,
  Sparkles,
  X,
  Plus,
  Building2,
  Lock,
  Crown,
} from "lucide-react";
import type { LiveWireRecord, LiveWireSchoolFacet } from "@/app/api/livewire/route";
import UniversityEmblem from "./UniversityEmblem";
import AmazonContextualShelf from "./AmazonContextualShelf";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { FREE_RAW_LIMIT, PASS_PLANS } from "@/lib/premium";
import { formatUniversityName, getDefaultRegionForLang } from "@/lib/i18n";
import { pickLang } from "@/lib/siteTranslations";
import {
  SPECIAL_TRACKS,
  isSpecialTrackKey,
  type SpecialTrackKey,
} from "@/lib/specialTracks";
import type { Lang } from "@/lib/types";

interface SummaryStats {
  total: number;
  multi2Plus: number;
  multi3Plus: number;
  multi4Plus: number;
  withSpecs: number;
  withReview: number;
  withScholarship: number;
  withRejected?: number;
  withWaitlisted?: number;
}

interface AdmissionTypeFacet {
  label: string;
  count: number;
}

const REGION_TABS: Array<{ key: string; label: string }> = [
  { key: "ALL", label: "전체" },
  { key: "US", label: "🇺🇸 미국" },
  { key: "JP", label: "🇯🇵 일본" },
  { key: "KR", label: "🇰🇷 한국" },
  { key: "CA", label: "🇨🇦 캐나다" },
  { key: "EU", label: "🇪🇺 유럽" },
  { key: "CN", label: "🇨🇳 중국" },
  { key: "IN", label: "🇮🇳 인도" },
  { key: "LATAM", label: "🌎 남미" },
  { key: "ASIA", label: "🌏 아시아" },
  { key: "AU", label: "🇦🇺 호주·NZ" },
  { key: "MEA", label: "🌍 중동·아프리카" },
];

function getPopularSchoolsForLang(lang: Lang): Array<{ slug: string; label: string }> {
  if (lang === "ja") {
    return [
      { slug: "utokyo", label: "東京大学" },
      { slug: "kyoto", label: "京都大学" },
      { slug: "waseda", label: "早稲田大学" },
      { slug: "keio", label: "慶應義塾大学" },
      { slug: "osaka", label: "大阪大学" },
      { slug: "tohoku", label: "東北大学" },
      { slug: "science-tokyo", label: "東京科学大" },
      { slug: "nagoya", label: "名古屋大学" },
      { slug: "hitotsubashi", label: "一橋大学" },
      { slug: "kyushu", label: "九州大学" },
    ];
  }
  if (lang === "zh") {
    return [
      { slug: "tsinghua", label: "清华大学" },
      { slug: "peking", label: "北京大学" },
      { slug: "fudan", label: "复旦大学" },
      { slug: "sjtu", label: "上海交大" },
      { slug: "zju", label: "浙江大学" },
      { slug: "ustc", label: "中科大" },
      { slug: "hku", label: "香港大学" },
      { slug: "cuhk", label: "港中文" },
      { slug: "snu", label: "首尔大学" },
      { slug: "yonsei", label: "延世大学" },
    ];
  }
  if (lang === "hi") {
    return [
      { slug: "iit-bombay", label: "IIT Bombay" },
      { slug: "iit-delhi", label: "IIT Delhi" },
      { slug: "iit-madras", label: "IIT Madras" },
      { slug: "iit-kanpur", label: "IIT Kanpur" },
      { slug: "iisc", label: "IISc" },
      { slug: "iim-ahmedabad", label: "IIM Ahmedabad" },
      { slug: "iim-bangalore", label: "IIM Bangalore" },
      { slug: "bits-pilani", label: "BITS Pilani" },
      { slug: "iiit-hyderabad", label: "IIIT-H" },
      { slug: "aiims-delhi", label: "AIIMS Delhi" },
    ];
  }
  if (lang === "pt") {
    return [
      { slug: "usp", label: "USP" },
      { slug: "unicamp", label: "UNICAMP" },
      { slug: "ita-br", label: "ITA" },
      { slug: "ufrj", label: "UFRJ" },
      { slug: "fgv", label: "FGV" },
      { slug: "ufmg", label: "UFMG" },
      { slug: "puc-rio", label: "PUC-Rio" },
      { slug: "ufrgs", label: "UFRGS" },
      { slug: "unesp", label: "UNESP" },
      { slug: "harvard", label: "Harvard" },
    ];
  }
  if (lang === "es") {
    return [
      { slug: "unam", label: "UNAM" },
      { slug: "tec-monterrey", label: "Tec de Monterrey" },
      { slug: "uc-chile", label: "UC Chile" },
      { slug: "uchile", label: "U. de Chile" },
      { slug: "uba", label: "UBA" },
      { slug: "uniandes", label: "Uniandes" },
      { slug: "unal", label: "UNAL" },
      { slug: "pucp", label: "PUCP" },
      { slug: "ipn-mx", label: "IPN" },
      { slug: "itam", label: "ITAM" },
    ];
  }
  if (lang === "de" || lang === "fr") {
    return [
      { slug: "eth-zurich", label: "ETH Zurich" },
      { slug: "epfl", label: "EPFL" },
      { slug: "tum", label: "TU Munich" },
      { slug: "lmu-munich", label: "LMU Munich" },
      { slug: "sorbonne", label: "Sorbonne" },
      { slug: "polytechnique", label: "Polytechnique" },
      { slug: "hec-paris", label: "HEC Paris" },
      { slug: "oxford", label: "Oxford" },
      { slug: "cambridge", label: "Cambridge" },
      { slug: "tu-delft", label: "TU Delft" },
    ];
  }
  if (lang === "en") {
    return [
      { slug: "harvard", label: "Harvard" },
      { slug: "stanford", label: "Stanford" },
      { slug: "mit", label: "MIT" },
      { slug: "ucla", label: "UCLA" },
      { slug: "uc-berkeley", label: "UC Berkeley" },
      { slug: "oxford", label: "Oxford" },
      { slug: "cambridge", label: "Cambridge" },
      { slug: "columbia", label: "Columbia" },
      { slug: "upenn", label: "UPenn" },
      { slug: "princeton", label: "Princeton" },
    ];
  }
  return [
    { slug: "snu", label: "서울대" },
    { slug: "yonsei", label: "연세대" },
    { slug: "korea", label: "고려대" },
    { slug: "skku", label: "성균관대" },
    { slug: "hanyang", label: "한양대" },
    { slug: "sogang", label: "서강대" },
    { slug: "cau", label: "중앙대" },
    { slug: "khu", label: "경희대" },
    { slug: "kaist", label: "KAIST" },
    { slug: "ewha", label: "이화여대" },
    { slug: "harvard", label: "Harvard" },
    { slug: "ucla", label: "UCLA" },
  ];
}

// Common Korean / English abbreviations for effortless search
const SCHOOL_ALIASES: Record<string, string[]> = {
  snu: ["서울대", "설대", "snu", "seoul national"],
  yonsei: ["연세대", "연대", "yonsei"],
  korea: ["고려대", "고대", "korea", "ku"],
  skku: ["성균관대", "성대", "skku", "sungkyunkwan"],
  hanyang: ["한양대", "한대", "hanyang", "hyu"],
  sogang: ["서강대", "서강", "sogang"],
  cau: ["중앙대", "중대", "cau", "chung-ang"],
  khu: ["경희대", "경희", "khu", "kyung hee"],
  hufs: ["한국외대", "외대", "hufs"],
  uos: ["서울시립대", "시립대", "uos"],
  konkuk: ["건국대", "건대", "konkuk"],
  dongguk: ["동국대", "동대", "dongguk"],
  hongik: ["홍익대", "홍대", "hongik"],
  ewha: ["이화여대", "이대", "ewha"],
  sookmyung: ["숙명여대", "숙대", "sookmyung"],
  kaist: ["카이스트", "과기원", "kaist"],
  postech: ["포스텍", "포항공대", "포공", "postech"],
  gist: ["지스트", "광주과기원", "gist"],
  dgist: ["디지스트", "대구과기원", "dgist"],
  unist: ["유니스트", "울산과기원", "unist"],
  ajou: ["아주대", "ajou"],
  inha: ["인하대", "inha"],
  knu: ["경북대", "경대", "knu"],
  pnu: ["부산대", "부대", "pnu"],
  "uc-berkeley": ["버클리", "ucb", "berkeley", "uc berkeley"],
  ucla: ["유씨엘에이", "ucla"],
  usc: ["남가주", "usc", "southern california"],
  harvard: ["하버드", "harvard"],
  stanford: ["스탠포드", "스탠퍼드", "stanford"],
  mit: ["엠아이티", "mit"],
  upenn: ["유펜", "펜실베이니아", "upenn", "penn"],
  columbia: ["컬럼비아", "콜롬비아", "columbia"],
  cornell: ["코넬", "cornell"],
  nyu: ["뉴욕대", "nyu"],
  utokyo: ["도쿄대", "동경대", "utokyo"],
  kyoto: ["교토대", "kyoto"],
};

const INITIAL_BATCH = 60;
const AUTO_LOAD_STEP = 80;
const EXPAND_BATCH = 250;

interface SingleSchoolStats {
  total: number;
  enrolled: number;
  admittedTotal: number;
  waitlisted: number;
  rejected: number;
  topCompanions: Array<{ slug: string; count: number; facet?: LiveWireSchoolFacet }>;
}

interface PairChoiceSummary {
  total: number;
  choseA: number;
  choseB: number;
  choseOther: number;
  pctA: number;
  pctB: number;
}

interface RawMetaCache {
  schoolFacets: LiveWireSchoolFacet[];
  regionCounts: Record<string, number>;
  admissionTypeFacets: AdmissionTypeFacet[];
  majorFacets: AdmissionTypeFacet[];
  summary: SummaryStats | null;
  availableYears: number[];
  specialTrackCounts: Record<SpecialTrackKey, number>;
}

let cachedRawMeta: RawMetaCache | null = null;

function escapeCsvCell(v: string | number | undefined): string {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  if (s.includes(",") || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function getSchoolRoleInRecord(
  r: LiveWireRecord,
  slug: string
): "ENROLLED" | "ADMITTED" | "WAITLISTED" | "REJECTED" | null {
  if (!slug || slug === "ALL") return null;
  if (r.registeredSlug === slug) {
    if (r.status === "등록") return "ENROLLED";
    if (r.status === "대기") return "WAITLISTED";
    if (r.status === "불합격") return "REJECTED";
    return "ADMITTED";
  }
  if (r.alsoAdmitted.some((a) => a.slug === slug)) return "ADMITTED";
  if ((r.waitlistedSchools || []).some((w) => w.slug === slug)) return "WAITLISTED";
  if ((r.rejectedSchools || []).some((j) => j.slug === slug)) return "REJECTED";
  return null;
}

function matchesSchoolFacet(facet: LiveWireSchoolFacet, term: string): boolean {
  const q = term.trim().toLowerCase();
  if (!q) return true;
  if (
    facet.name.toLowerCase().includes(q) ||
    facet.nameLocalized?.ko?.toLowerCase().includes(q) ||
    facet.nameLocalized?.en?.toLowerCase().includes(q) ||
    facet.shortName.toLowerCase().includes(q) ||
    facet.slug.toLowerCase().includes(q) ||
    facet.country.toLowerCase().includes(q)
  ) {
    return true;
  }
  const aliases = SCHOOL_ALIASES[facet.slug] || [];
  return aliases.some((a) => a.toLowerCase().includes(q) || q.includes(a.toLowerCase()));
}

const EMPTY_TRACK_COUNTS: Record<SpecialTrackKey, number> = {
  law: 0,
  mba: 0,
  med: 0,
  dent: 0,
  pharm: 0,
  oriental: 0,
  vet: 0,
  grad: 0,
};

export default function RawDatasetExplorer() {
  const searchParams = useSearchParams();
  const { lang, langChangeNonce, t } = useApp();
  const { unlocked: passUnlocked, tier: passTier, startCheckout } = usePassEntitlement();
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [paywallToast, setPaywallToast] = useState<string | null>(null);
  const popularSchools = useMemo(() => getPopularSchoolsForLang(lang), [lang]);

  const [records, setRecords] = useState<LiveWireRecord[]>([]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [schoolFacets, setSchoolFacets] = useState<LiveWireSchoolFacet[]>(
    () => cachedRawMeta?.schoolFacets || []
  );
  const [regionCounts, setRegionCounts] = useState<Record<string, number>>(
    () => cachedRawMeta?.regionCounts || {}
  );
  const [admissionTypeFacets, setAdmissionTypeFacets] = useState<AdmissionTypeFacet[]>(
    () => cachedRawMeta?.admissionTypeFacets || []
  );
  const [majorFacets, setMajorFacets] = useState<AdmissionTypeFacet[]>(
    () => cachedRawMeta?.majorFacets || []
  );
  const [summary, setSummary] = useState<SummaryStats | null>(() => cachedRawMeta?.summary || null);
  const [availableYears, setAvailableYears] = useState<number[]>(
    () => cachedRawMeta?.availableYears || []
  );
  const [specialTrackCounts, setSpecialTrackCounts] = useState<Record<SpecialTrackKey, number>>(
    () => cachedRawMeta?.specialTrackCounts || EMPTY_TRACK_COUNTS
  );
  const [singleSchoolStats, setSingleSchoolStats] = useState<SingleSchoolStats | null>(null);
  const [pairChoiceSummary, setPairChoiceSummary] = useState<PairChoiceSummary | null>(null);

  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Initial selected schools from URL (?schools=skku,hanyang or ?left=yonsei&right=korea or ?school=skku)
  const initialSchools = useMemo(() => {
    const out: string[] = [];
    const schoolsParam = searchParams.get("schools");
    if (schoolsParam) {
      for (const s of schoolsParam.split(",")) {
        const clean = s.trim();
        if (clean && !out.includes(clean)) out.push(clean);
      }
    }
    const single = searchParams.get("school");
    const left = searchParams.get("left");
    const right = searchParams.get("right");
    for (const cand of [single, left, right]) {
      if (cand && cand !== "ALL" && !out.includes(cand)) out.push(cand);
    }
    return out;
  }, [searchParams]);

  const [selectedSchools, setSelectedSchools] = useState<string[]>(initialSchools);
  const [schoolSearchInput, setSchoolSearchInput] = useState<string>("");
  const [schoolDropdownOpen, setSchoolDropdownOpen] = useState<boolean>(false);

  const [singleRoleFilter, setSingleRoleFilter] = useState<
    "ALL" | "ENROLLED" | "ADMITTED" | "WAITLISTED" | "REJECTED"
  >("ALL");
  const [pairChoiceSide, setPairChoiceSide] = useState<"ALL" | "A" | "B">("ALL");
  const [outcomeFilter, setOutcomeFilter] = useState<
    "ALL" | "ENROLLED" | "ADMITTED" | "HAS_WAITLIST" | "HAS_REJECTED" | "REJECTED_ONLY"
  >((searchParams.get("outcome") as "ALL" | "ENROLLED" | "ADMITTED" | "HAS_WAITLIST" | "HAS_REJECTED" | "REJECTED_ONLY") || "ALL");

  const urlTrackParam = searchParams.get("track");
  const initialTrack: SpecialTrackKey | "ALL" = isSpecialTrackKey(urlTrackParam)
    ? (urlTrackParam.toLowerCase() as SpecialTrackKey)
    : "ALL";
  const [trackFilter, setTrackFilter] = useState<SpecialTrackKey | "ALL">(initialTrack);

  const hasUrlRegion = Boolean(searchParams.get("region"));
  const [regionFilter, setRegionFilter] = useState<string>(() => {
    const param = searchParams.get("region");
    if (param) return param.toUpperCase();
    if (initialSchools.length > 0 || initialTrack !== "ALL") return "ALL";
    return getDefaultRegionForLang(lang);
  });

  useEffect(() => {
    if (hasUrlRegion || initialSchools.length > 0 || trackFilter !== "ALL") return;
    setRegionFilter(getDefaultRegionForLang(lang));
  }, [lang, langChangeNonce, hasUrlRegion, initialSchools.length, trackFilter]);

  const [offerFilter, setOfferFilter] = useState<"ALL" | "2+" | "3+" | "4+">(
    (searchParams.get("offers") as "ALL" | "2+" | "3+" | "4+") || "ALL"
  );
  const [yearFilter, setYearFilter] = useState<string>(searchParams.get("year") || "ALL");
  const [typeFilter, setTypeFilter] = useState<string>(searchParams.get("type") || "ALL");
  const [majorFilter, setMajorFilter] = useState<string>(searchParams.get("major") || "ALL");
  const [specsOnly, setSpecsOnly] = useState<boolean>(searchParams.get("specs") === "1");
  const [reviewOnly, setReviewOnly] = useState<boolean>(searchParams.get("review") === "1");
  const [scholarshipOnly, setScholarshipOnly] = useState<boolean>(false);
  const [query, setQuery] = useState<string>(searchParams.get("q") || "");
  const [debouncedQuery, setDebouncedQuery] = useState<string>(searchParams.get("q") || "");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const submittedIdParam = searchParams.get("submitted");
  const [submittedId, setSubmittedId] = useState<string | null>(submittedIdParam);

  const initialSort =
    searchParams.get("sort") === "latest" || Boolean(submittedIdParam) ? "latest" : "rich";
  const [sortBy, setSortBy] = useState<
    "rich" | "latest" | "year_desc" | "year_asc" | "offers_desc" | "univ_asc"
  >(initialSort);
  const [expandAllReviews, setExpandAllReviews] = useState<boolean>(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(submittedIdParam);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const schoolPickerRef = useRef<HTMLDivElement | null>(null);
  const freshConsumedRef = useRef<boolean>(false);

  const buildQueryParams = useCallback(
    (opts: { offset: number; limit: number; includeMeta?: boolean; isExport?: boolean; fresh?: boolean }) => {
      const p = new URLSearchParams();
      p.set("mode", "query");
      p.set("offset", String(opts.offset));
      p.set("limit", String(opts.limit));
      if (opts.includeMeta) p.set("meta", "1");
      if (opts.isExport) p.set("export", "1");
      if (opts.fresh) {
        p.set("fresh", "1");
        p.set("t", String(Date.now()));
      }
      if (selectedSchools.length > 0) p.set("schools", selectedSchools.join(","));
      if (singleRoleFilter !== "ALL") p.set("singleRole", singleRoleFilter);
      if (pairChoiceSide !== "ALL") p.set("pairSide", pairChoiceSide);
      if (trackFilter !== "ALL") p.set("track", trackFilter);
      if (regionFilter !== "ALL") p.set("region", regionFilter);
      if (offerFilter !== "ALL") p.set("offers", offerFilter);
      if (outcomeFilter !== "ALL") p.set("outcome", outcomeFilter);
      if (yearFilter !== "ALL") p.set("year", yearFilter);
      if (typeFilter !== "ALL") p.set("type", typeFilter);
      if (majorFilter !== "ALL") p.set("major", majorFilter);
      if (specsOnly) p.set("specs", "1");
      if (reviewOnly) p.set("review", "1");
      if (scholarshipOnly) p.set("scholarship", "1");
      if (debouncedQuery.trim()) p.set("q", debouncedQuery.trim());
      if (sortBy !== "rich") p.set("sort", sortBy);
      if (submittedId) p.set("submitted", submittedId);
      return p;
    },
    [
      selectedSchools,
      singleRoleFilter,
      pairChoiceSide,
      trackFilter,
      regionFilter,
      offerFilter,
      outcomeFilter,
      yearFilter,
      typeFilter,
      majorFilter,
      specsOnly,
      reviewOnly,
      scholarshipOnly,
      debouncedQuery,
      sortBy,
      submittedId,
    ]
  );

  // Load shared CDN-cached metadata ONCE in parallel (~15ms cold, ~40ms CDN HIT!)
  useEffect(() => {
    if (cachedRawMeta) return;
    let active = true;
    fetch("/api/livewire?mode=meta")
      .then((r) => r.json())
      .then((json) => {
        if (!active || !json.success || !json.schoolFacets) return;
        const meta: RawMetaCache = {
          schoolFacets: json.schoolFacets || [],
          regionCounts: json.regionCounts || {},
          admissionTypeFacets: json.admissionTypeFacets || [],
          majorFacets: json.majorFacets || [],
          summary: json.summary || null,
          availableYears: json.availableYears || [],
          specialTrackCounts: json.specialTrackCounts || EMPTY_TRACK_COUNTS,
        };
        cachedRawMeta = meta;
        setSchoolFacets(meta.schoolFacets);
        setRegionCounts(meta.regionCounts);
        setAdmissionTypeFacets(meta.admissionTypeFacets);
        setMajorFacets(meta.majorFacets);
        setSummary(meta.summary);
        setAvailableYears(meta.availableYears);
        setSpecialTrackCounts(meta.specialTrackCounts);
      })
      .catch(() => {
        // non-fatal; query still renders rows
      });
    return () => {
      active = false;
    };
  }, []);

  // Fast server-side rows-only query whenever filters or sort change (~90KB raw / ~18KB brotli!)
  useEffect(() => {
    const controller = new AbortController();
    const shouldFresh = Boolean(submittedIdParam && !freshConsumedRef.current);
    if (shouldFresh) freshConsumedRef.current = true;

    const qs = buildQueryParams({
      offset: 0,
      limit: INITIAL_BATCH,
      includeMeta: false,
      fresh: shouldFresh,
    });

    setFetching(true);
    fetch(`/api/livewire?${qs.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (controller.signal.aborted) return;
        if (json.success) {
          setRecords(json.records || []);
          setTotalFiltered(typeof json.totalFiltered === "number" ? json.totalFiltered : (json.records || []).length);
          setHasMore(Boolean(json.hasMore));
          setSingleSchoolStats(json.singleSchoolStats || null);
          setPairChoiceSummary(json.pairChoiceSummary || null);
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          console.error("[RawDatasetExplorer] query failed:", err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setFetching(false);
        }
      });

    return () => controller.abort();
  }, [buildQueryParams, submittedIdParam]);

  const loadMore = useCallback(
    async (step = AUTO_LOAD_STEP) => {
      if (loadingMore || fetching || !hasMore) return;
      setLoadingMore(true);
      try {
        const qs = buildQueryParams({
          offset: records.length,
          limit: step,
          includeMeta: false,
        });
        const res = await fetch(`/api/livewire?${qs.toString()}`);
        const json = await res.json();
        if (json.success && Array.isArray(json.records)) {
          setRecords((prev) => {
            const seen = new Set(prev.map((r) => r.id));
            const next = json.records.filter((r: LiveWireRecord) => !seen.has(r.id));
            return [...prev, ...next];
          });
          setTotalFiltered(typeof json.totalFiltered === "number" ? json.totalFiltered : totalFiltered);
          setHasMore(Boolean(json.hasMore));
        }
      } catch (err) {
        console.error("[RawDatasetExplorer] loadMore failed:", err);
      } finally {
        setLoadingMore(false);
      }
    },
    [loadingMore, fetching, hasMore, buildQueryParams, records.length, totalFiltered]
  );

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 500);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (schoolPickerRef.current && !schoolPickerRef.current.contains(e.target as Node)) {
        setSchoolDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const facetBySlug = useMemo(() => {
    const m = new Map<string, LiveWireSchoolFacet>();
    for (const f of schoolFacets) m.set(f.slug, f);
    return m;
  }, [schoolFacets]);

  const schoolSuggestions = useMemo(() => {
    return schoolFacets
      .filter((f) => !selectedSchools.includes(f.slug) && matchesSchoolFacet(f, schoolSearchInput))
      .slice(0, 14);
  }, [schoolFacets, selectedSchools, schoolSearchInput]);

  const isSingleMode = selectedSchools.length === 1;
  const isPairMode = selectedSchools.length === 2;
  const primarySchoolSlug = selectedSchools[0] || null;
  const secondSchoolSlug = selectedSchools[1] || null;
  const primarySchoolMeta = primarySchoolSlug ? facetBySlug.get(primarySchoolSlug) : undefined;
  const secondSchoolMeta = secondSchoolSlug ? facetBySlug.get(secondSchoolSlug) : undefined;

  const addSchoolFilter = (slug: string) => {
    if (!slug || selectedSchools.includes(slug)) return;
    setSelectedSchools((prev) => [...prev, slug]);
    setSingleRoleFilter("ALL");
    setPairChoiceSide("ALL");
    setSchoolSearchInput("");
    setSchoolDropdownOpen(false);
    setExpandedRowId(null);
  };

  const setSingleSchoolFilter = (slug: string) => {
    setSelectedSchools([slug]);
    setSingleRoleFilter("ALL");
    setPairChoiceSide("ALL");
    setRegionFilter("ALL");
    setOfferFilter("ALL");
    setSchoolSearchInput("");
    setSchoolDropdownOpen(false);
    setExpandedRowId(null);
  };

  const removeSchoolFilter = (slug: string) => {
    setSelectedSchools((prev) => prev.filter((s) => s !== slug));
    setSingleRoleFilter("ALL");
    setPairChoiceSide("ALL");
    setExpandedRowId(null);
  };

  const activeTrackMeta = useMemo(
    () => (trackFilter !== "ALL" ? SPECIAL_TRACKS.find((t) => t.key === trackFilter) || null : null),
    [trackFilter]
  );

  // Automatic seamless infinite scroll (only when CrossAdmit Pass is unlocked!)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !passUnlocked || !hasMore || loadingMore || fetching) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore(AUTO_LOAD_STEP);
        }
      },
      { rootMargin: "900px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [passUnlocked, hasMore, loadingMore, fetching, loadMore]);

  const resetFilters = () => {
    setSelectedSchools([]);
    setSchoolSearchInput("");
    setSingleRoleFilter("ALL");
    setPairChoiceSide("ALL");
    setTrackFilter("ALL");
    setRegionFilter("ALL");
    setOfferFilter("ALL");
    setOutcomeFilter("ALL");
    setYearFilter("ALL");
    setTypeFilter("ALL");
    setMajorFilter("ALL");
    setSpecsOnly(false);
    setReviewOnly(false);
    setScholarshipOnly(false);
    setQuery("");
    setDebouncedQuery("");
    setSortBy("rich");
    setExpandedRowId(null);
  };

  const handleQuickPassCheckout = async (tier: "season" | "pro") => {
    setCheckoutBusy(true);
    setPaywallToast(null);
    const res = await startCheckout(tier, { returnPath: typeof window !== "undefined" ? window.location.pathname + window.location.search : "/raw" });
    if (!res.ok) {
      setPaywallToast(res.error);
      setCheckoutBusy(false);
    }
  };

  const fetchRowsForExport = async (): Promise<LiveWireRecord[]> => {
    const maxExport = passTier === "pro" ? PASS_PLANS.pro.exportLimit : PASS_PLANS.season.exportLimit;
    if (records.length >= Math.min(totalFiltered, maxExport)) return records.slice(0, maxExport);
    const qs = buildQueryParams({
      offset: 0,
      limit: Math.min(maxExport, Math.max(totalFiltered, 500)),
      includeMeta: false,
      isExport: true,
    });
    const res = await fetch(`/api/livewire?${qs.toString()}`);
    const json = await res.json();
    return json.success && Array.isArray(json.records) ? json.records : records;
  };

  const handleExportCsv = async () => {
    if (!passUnlocked) {
      setPaywallToast(
        lang === "ko"
          ? "CSV · JSON 일괄 내보내기는 합격 1건 익명 등록(30일 무료) 또는 $9.90 3년 패스로 바로 이용할 수 있습니다."
          : "Bulk CSV & JSON export unlocks instantly when you share 1 admission result (30d free) or grab the $9.90 Pass."
      );
      sentinelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (exporting) return;
    setExporting(true);
    try {
      const exportList = await fetchRowsForExport();
      const header = [
        "year",
        "admission_type",
        "region",
        "status",
        "offer_count",
        "primary_university",
        "major",
        "also_admitted",
        "waitlisted_schools",
        "rejected_schools",
        "gpa",
        "test_score",
        "scholarship",
        "review",
      ];
      const rows = exportList.map((r) => [
        r.year,
        r.admissionType,
        r.registeredRegion,
        r.status,
        r.offerCount,
        r.registeredUniversity,
        r.major,
        r.alsoAdmitted.map((a) => a.name).join(" | "),
        (r.waitlistedSchools || []).map((w) => w.name).join(" | "),
        (r.rejectedSchools || []).map((j) => j.name).join(" | "),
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
      a.download = `crossadmit-raw-${exportList.length}rows.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const handleExportJson = async () => {
    if (!passUnlocked) {
      setPaywallToast(
        lang === "ko"
          ? "CSV · JSON 일괄 내보내기는 합격 1건 익명 등록(30일 무료) 또는 $9.90 3년 패스로 바로 이용할 수 있습니다."
          : "Bulk CSV & JSON export unlocks instantly when you share 1 admission result (30d free) or grab the $9.90 Pass."
      );
      sentinelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (exporting) return;
    setExporting(true);
    try {
      const exportList = await fetchRowsForExport();
      const slim = exportList.map((r) => ({
        year: r.year,
        admissionType: r.admissionType,
        region: r.registeredRegion,
        status: r.status,
        offerCount: r.offerCount,
        primaryUniversity: r.registeredUniversity,
        major: r.major,
        alsoAdmitted: r.alsoAdmitted.map((a) => a.name),
        waitlistedSchools: (r.waitlistedSchools || []).map((w) => w.name),
        rejectedSchools: (r.rejectedSchools || []).map((j) => j.name),
        gpa: r.gpa || null,
        testScore: r.testScore || null,
        scholarship: r.scholarship || null,
        review: r.review || null,
      }));
      const blob = new Blob([JSON.stringify(slim, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `crossadmit-raw-${exportList.length}rows.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const handleCopyShareUrl = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedSchools.length === 1) params.set("school", selectedSchools[0]);
      else if (selectedSchools.length === 2) {
        params.set("left", selectedSchools[0]);
        params.set("right", selectedSchools[1]);
      } else if (selectedSchools.length > 2) {
        params.set("schools", selectedSchools.join(","));
      }
      if (regionFilter !== "ALL") params.set("region", regionFilter);
      if (offerFilter !== "ALL") params.set("offers", offerFilter);
      if (outcomeFilter !== "ALL") params.set("outcome", outcomeFilter);
      if (yearFilter !== "ALL") params.set("year", yearFilter);
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      if (majorFilter !== "ALL") params.set("major", majorFilter);
      if (specsOnly) params.set("specs", "1");
      if (reviewOnly) params.set("review", "1");
      if (query.trim()) params.set("q", query.trim());
      const qs = params.toString();
      const url = `${window.location.origin}/raw${qs ? `?${qs}` : ""}`;
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const hasActiveFilter =
    selectedSchools.length > 0 ||
    regionFilter !== "ALL" ||
    offerFilter !== "ALL" ||
    outcomeFilter !== "ALL" ||
    yearFilter !== "ALL" ||
    typeFilter !== "ALL" ||
    majorFilter !== "ALL" ||
    specsOnly ||
    reviewOnly ||
    scholarshipOnly ||
    query !== "";

  const visibleRows = passUnlocked ? records : records.slice(0, FREE_RAW_LIMIT);
  const remainingCount = Math.max(0, totalFiltered - visibleRows.length);
  const isPaywallGated = !passUnlocked && totalFiltered > FREE_RAW_LIMIT;
  const isKo = lang === "ko";
  const rui = {
    inclCount: (n: number) =>
      pickLang(lang, {
        ko: `포함 ${n.toLocaleString()}건`,
        en: `${n.toLocaleString()} records`,
        ja: `${n.toLocaleString()}件`,
        zh: `含 ${n.toLocaleString()} 条`,
      }),
    allOffers: pickLang(lang, { ko: "전체 합격수", en: "All Offers", ja: "全合格数", zh: "全部录取数", es: "Todas ofertas", fr: "Toutes offres", de: "Alle Zusagen", pt: "Todas ofertas" }),
    multi2: pickLang(lang, { ko: "복수합격 2관왕+", en: "2+ Offers", ja: "2校以上合格", zh: "2校+双录取", es: "2+ Ofertas", fr: "2+ Offres", de: "2+ Zusagen", pt: "2+ Aprovações" }),
    multi3: pickLang(lang, { ko: "3관왕+", en: "3+ Offers", ja: "3校以上", zh: "3校+", es: "3+ Ofertas", fr: "3+ Offres", de: "3+ Zusagen", pt: "3+ Aprovações" }),
    multi4: pickLang(lang, { ko: "4관왕+", en: "4+ Offers", ja: "4校以上", zh: "4校+", es: "4+ Ofertas", fr: "4+ Offres", de: "4+ Zusagen", pt: "4+ Aprovações" }),
    allYears: pickLang(lang, { ko: "전체 연도", en: "All Years", ja: "全年度", zh: "全部年份", es: "Todos los años", fr: "Toutes années", de: "Alle Jahre", pt: "Todos os anos" }),
    yearSuffix: pickLang(lang, { ko: "학년도", en: "", ja: "年度", zh: "年" }),
    year2022Below: pickLang(lang, { ko: "2022 이하", en: "2022 & Earlier", ja: "2022以前", zh: "2022及以前" }),
    allTypes: pickLang(lang, { ko: "전체 전형", en: "All Rounds", ja: "全入試方式", zh: "全部批次", es: "Todas rondas", fr: "Toutes voies", de: "Alle Runden", pt: "Todas modalidades" }),
    loungeArrow: pickLang(lang, { ko: "라운지 →", en: "Board →", ja: "掲示板 →", zh: "讨论区 →" }),
    narrowPair: pickLang(lang, { ko: "동시합격 조합으로 좁히기 (+클릭):", en: "Narrow by co-admitted school (+click):", ja: "同時合格校で絞り込む (+クリック):", zh: "按双录取院校筛选 (+点击):" }),
    pairSampleSuffix: pickLang(lang, { ko: "동시합격 실측", en: "Cross-Admit", ja: "同時合格実測", zh: "双录取实测" }),
    countUnit: pickLang(lang, { ko: "건", en: "", ja: "件", zh: "条" }),
    allLabel: pickLang(lang, { ko: "전체", en: "All", ja: "すべて", zh: "全部" }),
    choseLabel: pickLang(lang, { ko: "선택", en: "Chose", ja: "選択", zh: "选择" }),
    vsStatsLink: pickLang(lang, { ko: "VS 통계 페이지로 →", en: "Open VS Stats →", ja: "VS統計ページへ →", zh: "查看 VS 统计 →" }),
    showingCount: (v: number, tot: number) =>
      pickLang(lang, {
        ko: `${v.toLocaleString()} / ${tot.toLocaleString()}건 표시 중`,
        en: `Showing ${v.toLocaleString()} / ${tot.toLocaleString()} records`,
        ja: `${v.toLocaleString()} / ${tot.toLocaleString()}件を表示中`,
        zh: `显示 ${v.toLocaleString()} / ${tot.toLocaleString()} 条`,
      }),
    fastLoading: pickLang(lang, { ko: "· 빠르게 불러오는 중...", en: "· Loading...", ja: "· 読み込み中...", zh: "· 正在加载..." }),
    autoScrollHint: pickLang(lang, { ko: "· 아래로 스크롤하면 끊김 없이 자동으로 계속 불러옵니다", en: "· Scroll down to load more automatically", ja: "· 下へスクロールすると自動で続きを読み込みます", zh: "· 向下滚动自动加载更多" }),
    allShownHint: pickLang(lang, { ko: "· 필터된 전체 로우 데이터를 모두 표시했습니다", en: "· All matching records displayed", ja: "· 条件に一致する全データを表示しました", zh: "· 已显示全部匹配记录" }),
    loadingMore: pickLang(lang, { ko: "불러오는 중...", en: "Loading...", ja: "読み込み中...", zh: "加载中..." }),
    expandAllRem: (n: number) =>
      pickLang(lang, {
        ko: `남은 ${n.toLocaleString()}건 전부 펼치기`,
        en: `Load all ${n.toLocaleString()} remaining`,
        ja: `残り${n.toLocaleString()}件をすべて表示`,
        zh: `展开剩余 ${n.toLocaleString()} 条`,
      }),
    loadBatch: (n: number) =>
      pickLang(lang, {
        ko: `${n}건 더 불러오기`,
        en: `Load ${n} more`,
        ja: `さらに${n}件読み込む`,
        zh: `再加载 ${n} 条`,
      }),
    generalRound: pickLang(lang, { ko: "일반", en: "Regular", ja: "一般", zh: "常规" }),
    offersBadge: (n: number) =>
      pickLang(lang, { ko: `${n}관왕`, en: `${n} Offers`, ja: `${n}冠`, zh: `${n}校录取` }),
    gpaLabel: isKo ? "내신/GPA" : "GPA",
    detailTitle: pickLang(lang, { ko: "개별 상세 페이지 열기", en: "Open record detail", ja: "詳細ページを開く", zh: "查看详情页" }),
    finalEnrolled: pickLang(lang, { ko: "최종 등록:", en: "Enrolled:", ja: "最終進学:", zh: "最终入读:" }),
    statsWord: pickLang(lang, { ko: "통계", en: "Stats", ja: "統計", zh: "数据" }),
    detailBoardBtn: pickLang(lang, { ko: "개별 상세 페이지 보기", en: "View Full Record", ja: "個別詳細ページを見る", zh: "查看完整档案" }),
    specActLabel: pickLang(lang, { ko: "상세 스펙 · 활동:", en: "Profile & Activities:", ja: "スコア・活動:", zh: "背景成绩与活动:" }),
    testLabel: pickLang(lang, { ko: "시험:", en: "Test:", ja: "試験:", zh: "考试:" }),
    scholarLabel: pickLang(lang, { ko: "장학:", en: "Aid:", ja: "奨学金:", zh: "奖学金:" }),
    scrollNextLoading: pickLang(lang, { ko: "다음 기록을 빠르게 불러오는 중입니다...", en: "Loading next batch...", ja: "次のデータを読み込み中...", zh: "正在加载更多记录..." }),
    scrollNextIdle: (n: number) =>
      pickLang(lang, {
        ko: `스크롤하면 다음 기록이 자동 로드됩니다 (남은 ${n.toLocaleString()}건)`,
        en: `Scroll to auto-load more (${n.toLocaleString()} remaining)`,
        ja: `スクロールで自動読み込み (残り${n.toLocaleString()}件)`,
        zh: `滚动自动加载更多 (剩余 ${n.toLocaleString()} 条)`,
      }),
    allDoneMsg: (n: number) =>
      pickLang(lang, {
        ko: `총 ${n.toLocaleString()}건의 로우 데이터를 모두 확인했습니다.`,
        en: `You have viewed all ${n.toLocaleString()} matching records.`,
        ja: `合計 ${n.toLocaleString()}件のローデータをすべて表示しました。`,
        zh: `已浏览全部 ${n.toLocaleString()} 条原始记录。`,
      }),
    backToTop: pickLang(lang, { ko: "맨 위로", en: "Back to top", ja: "トップへ", zh: "返回顶部" }),
    vsSnuSuffix: pickLang(lang, { ko: "vs 서울대 통계 →", en: "vs SNU Stats →", ja: "vs ソウル大 統計 →", zh: "vs 首尔大 数据 →" }),
  };

  return (
    <main className="max-w-[1640px] mx-auto px-3 sm:px-5 py-4 space-y-3">
      <section className="nb-box bg-white overflow-hidden">
        {/* Compact Dark Workbench Header */}
        <div className="bg-[#18181B] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 bg-[#FDE047] text-[#111111] rounded-md px-2.5 py-1 text-xs font-black">
              <Database className="w-3.5 h-3.5" />
              <span>{t.raw.kicker}</span>
            </span>
            <h1 className="text-base sm:text-lg font-black tracking-tight">
              {t.raw.title}
            </h1>
            <span className="rounded-md bg-white/10 border border-white/15 px-2.5 py-0.5 text-xs font-black tabular text-[#FDE047]">
              {loading
                ? t.hero.loading
                : `${totalFiltered.toLocaleString()} / ${(summary?.total || totalFiltered).toLocaleString()}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#A3E635]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? t.raw.copiedLink : t.raw.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-lg bg-white text-[#111111] hover:bg-[#FEF9C3] px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              {passUnlocked ? <Download className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3 text-amber-600" />}
              <span>{t.raw.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="rounded-lg bg-white/10 border border-white/20 hover:bg-white/20 text-white px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {passUnlocked ? <FileJson className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3 text-[#FDE047]" />}
              <span>JSON</span>
            </button>
            <Link
              href="/premium"
              className={`rounded-lg px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1 transition ${
                passUnlocked
                  ? "bg-emerald-400/20 border border-emerald-400/50 text-emerald-300"
                  : "bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {passUnlocked
                  ? lang === "ko"
                    ? "PASS 활성"
                    : "PASS ACTIVE"
                  : lang === "ko"
                  ? "전체 열람 ($9.90)"
                  : "Unlock All ($9.90)"}
              </span>
            </Link>
            <Link
              href="/crossadmit/register"
              className="rounded-lg bg-[#A3E635] text-[#111111] px-3 py-1.5 text-xs font-black inline-flex items-center gap-1"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{t.nav.registerShort}</span>
            </Link>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-3 sm:p-4 bg-[#FAFAF9] border-b border-stone-200 space-y-2.5">
          {/* Primary Admission Track Switcher: Global / US / KR */}
          <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-stone-200/80">
            <span className="text-[11px] font-black uppercase tracking-wider text-stone-500 mr-0.5">
              {lang === "ko" ? "입시 구분" : "Track"}
            </span>
            {[
              {
                key: "ALL",
                label: lang === "ko" ? "전체 · 글로벌" : "Global All",
                sub: "",
              },
              {
                key: "US",
                label: lang === "ko" ? "🇺🇸 미국입시" : "🇺🇸 US Admissions",
                sub: "GPA · SAT · AP",
              },
              {
                key: "KR",
                label: lang === "ko" ? "🇰🇷 한국입시" : "🇰🇷 Korea Admissions",
                sub: lang === "ko" ? "수능 · 내신 · 학종" : "CSAT · GPA",
              },
            ].map((item) => {
              const active = regionFilter === item.key;
              const cnt = regionCounts[item.key] ?? 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setRegionFilter(item.key);
                    setTrackFilter("ALL");
                    setExpandedRowId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-black cursor-pointer transition ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B] shadow-[2px_2px_0px_#FDE047]"
                      : "bg-white text-stone-800 border-stone-300 hover:border-[#18181B] hover:bg-[#FEFCE8]"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.sub && (
                    <span
                      className={`hidden sm:inline text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        active ? "bg-white/15 text-white" : "bg-stone-100 text-stone-500"
                      }`}
                    >
                      {item.sub}
                    </span>
                  )}
                  {cnt > 0 && (
                    <span className={`text-[10px] font-mono tabular ${active ? "text-[#FDE047]/90" : "text-stone-400"}`}>
                      {cnt.toLocaleString()}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Row 1: Flexible University Include Search (1 school = all records containing it, 2+ = co-admitted!) */}
          <div className="flex flex-wrap items-center gap-2">
            <div ref={schoolPickerRef} className="relative flex-1 min-w-[260px] max-w-[540px]">
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border-2 border-[#18181B] bg-white px-2.5 py-1.5">
                <span className="text-[11px] font-black text-stone-500 whitespace-nowrap">
                  {lang === "ko"
                    ? "지원한 학교 필터"
                    : lang === "zh"
                    ? "申请院校筛选"
                    : lang === "ja"
                    ? "出願大学フィルター"
                    : "Applied School"}
                </span>
                {selectedSchools.map((slug) => {
                  const meta = facetBySlug.get(slug);
                  return (
                    <span
                      key={slug}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-xs font-black"
                    >
                      {meta?.logoUrl && (
                        <span className="w-4 h-4 rounded bg-white p-0.5 inline-flex items-center justify-center shrink-0">
                          <img
                            src={meta.logoUrl}
                            alt={meta.shortName}
                            className="w-full h-full object-contain"
                          />
                        </span>
                      )}
                      <span>
                        {meta ? formatUniversityName(meta.nameLocalized, lang, meta.region) : slug}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSchoolFilter(slug)}
                        className="hover:text-white cursor-pointer ml-0.5"
                        title="필터 제거"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
                <input
                  type="text"
                  value={schoolSearchInput}
                  onFocus={() => setSchoolDropdownOpen(true)}
                  onChange={(e) => {
                    setSchoolSearchInput(e.target.value);
                    setSchoolDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && schoolSuggestions.length > 0) {
                      e.preventDefault();
                      addSchoolFilter(schoolSuggestions[0].slug);
                    } else if (e.key === "Backspace" && !schoolSearchInput && selectedSchools.length > 0) {
                      removeSchoolFilter(selectedSchools[selectedSchools.length - 1]);
                    }
                  }}
                  placeholder={t.raw.schoolSearchPlaceholder}
                  className="flex-1 min-w-[140px] text-xs font-bold text-[#111111] placeholder:text-stone-400 focus:outline-none bg-transparent py-0.5"
                />
              </div>

              {/* Autocomplete Dropdown with Official University Logos */}
              {schoolDropdownOpen && schoolSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border-2 border-[#18181B] rounded-xl shadow-xl max-h-72 overflow-y-auto divide-y divide-stone-100">
                  <div className="px-3 py-1.5 bg-[#FAFAF9] text-[10px] font-black text-stone-500">
                    {selectedSchools.length === 0
                      ? lang === "ko"
                        ? "지원한 학교 선택 시 최종 등록 · 합격 · 대기(WL) · 불합격 기록이 모두 표시됩니다"
                        : "Shows all applicants who applied to this school (Enrolled, Admitted, Waitlisted & Rejected)"
                      : lang === "ko"
                      ? "추가 선택 시 선택한 대학들에 모두 지원·포함된 기록만 필터링됩니다"
                      : "Filters records that include all selected universities"}
                  </div>
                  {schoolSuggestions.map((f) => (
                    <button
                      key={f.slug}
                      type="button"
                      onClick={() => addSchoolFilter(f.slug)}
                      className="w-full px-3 py-2 hover:bg-[#FEF9C3] flex items-center justify-between gap-2 text-left cursor-pointer transition"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UniversityEmblem
                          shortName={f.shortName}
                          color={f.color}
                          logoUrl={f.logoUrl}
                          countryCode={f.countryCode}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-[#111111] truncate">
                            {formatUniversityName(f.nameLocalized, lang, f.region)}
                          </div>
                          <div className="text-[10px] font-semibold text-stone-400">
                            {f.shortName} · {f.country}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-md bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-black tabular text-stone-700 shrink-0">
                        {rui.inclCount(f.count)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* One-Click Popular Single School Chips (with official logos!) */}
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={resetFilters}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer transition ${
                  !hasActiveFilter
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
                }`}
              >
                {t.raw.allOffers}
              </button>
              {popularSchools.map((chip) => {
                const meta = facetBySlug.get(chip.slug);
                const active = selectedSchools.includes(chip.slug);
                return (
                  <button
                    key={chip.slug}
                    type="button"
                    onClick={() => {
                      if (active) removeSchoolFilter(chip.slug);
                      else setSingleSchoolFilter(chip.slug);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold cursor-pointer transition ${
                      active
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-white text-stone-700 border-stone-300 hover:bg-[#FEF9C3]"
                    }`}
                    title={`${meta?.name || chip.label} 포함 전체 데이터 보기`}
                  >
                    {meta?.logoUrl && (
                      <span className="w-3.5 h-3.5 rounded bg-white p-[1px] inline-flex items-center justify-center shrink-0">
                        <img
                          src={meta.logoUrl}
                          alt={chip.label}
                          loading="lazy"
                          className="w-full h-full object-contain"
                        />
                      </span>
                    )}
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 1.5: Special Categories & Professional Schools (Law, MBA, Med/MD, Dent/DDS, Pharm, Oriental, Vet, PhD) */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-200/80">
            <span className="text-[11px] font-black uppercase tracking-wider text-stone-500 mr-1">
              {pickLang(lang, {
                ko: "특별 카테고리",
                en: "Pro & Grad Tracks",
                zh: "专业学院",
                ja: "専門大学院",
                es: "Especiales",
                pt: "Especiais",
              })}
              :
            </span>
            <button
              type="button"
              onClick={() => setTrackFilter("ALL")}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                trackFilter === "ALL"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-600 border-stone-300 hover:bg-stone-100"
              }`}
            >
              <span>{lang === "ko" ? "전체" : "All"}</span>
            </button>
            {SPECIAL_TRACKS.map((tr) => {
              const active = trackFilter === tr.key;
              const cnt = specialTrackCounts[tr.key] || 0;
              return (
                <button
                  key={tr.key}
                  type="button"
                  onClick={() => {
                    const next = active ? "ALL" : tr.key;
                    setTrackFilter(next);
                    if (next !== "ALL") {
                      setRegionFilter("ALL");
                    }
                    setExpandedRowId(null);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B] shadow-[2px_2px_0px_#FDE047]"
                      : `${tr.accentBg} ${tr.accentText} ${tr.accentBorder} hover:border-[#18181B]`
                  }`}
                  title={pickLang(lang, tr.description)}
                >
                  <span>{tr.icon}</span>
                  <span>{pickLang(lang, tr.label)}</span>
                  {cnt > 0 && (
                    <span className={`text-[10px] font-mono tabular ${active ? "text-[#FDE047]/90" : "opacity-75"}`}>
                      {cnt.toLocaleString()}
                    </span>
                  )}
                </button>
              );
            })}
            {activeTrackMeta?.vsPairHref && (
              <Link
                href={activeTrackMeta.vsPairHref}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] px-2.5 py-1 text-xs font-black text-[#111111]"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{pickLang(lang, activeTrackMeta.shortLabel)} {rui.vsSnuSuffix}</span>
              </Link>
            )}
          </div>

          {/* Row 2: Region + Offer Count + Year + Admission Type + Toggles + Search */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex flex-wrap items-center gap-1 bg-white border border-stone-200 rounded-lg p-0.5">
                {REGION_TABS.map((reg) => {
                  const cnt = regionCounts[reg.key] ?? 0;
                  if (reg.key !== "ALL" && cnt === 0) return null;
                  const active = regionFilter === reg.key;
                  return (
                    <button
                      key={reg.key}
                      type="button"
                      onClick={() => setRegionFilter(reg.key)}
                      className={`rounded-md px-2 py-1 text-[11px] font-black cursor-pointer transition ${
                        active
                          ? "bg-[#18181B] text-[#FDE047]"
                          : "text-stone-600 hover:bg-stone-100"
                      }`}
                    >
                      {(t.regions as Record<string, string>)[reg.key] || reg.label}
                      <span className="ml-1 opacity-70 tabular">{cnt.toLocaleString()}</span>
                    </button>
                  );
                })}
              </div>

              <select
                value={outcomeFilter}
                onChange={(e) =>
                  setOutcomeFilter(
                    e.target.value as
                      | "ALL"
                      | "ENROLLED"
                      | "ADMITTED"
                      | "HAS_WAITLIST"
                      | "HAS_REJECTED"
                      | "REJECTED_ONLY"
                  )
                }
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="ALL">
                  {lang === "ko" ? "전체 결과 (합격·대기·불합격)" : lang === "zh" ? "全部结果 (录取·候补·拒信)" : lang === "ja" ? "全結果 (合格・補欠・不合格)" : "All Outcomes"}
                </option>
                <option value="ENROLLED">
                  {lang === "ko" ? "✓ 최종 등록 (Enrolled)" : lang === "zh" ? "✓ 最终入读" : lang === "ja" ? "✓ 最終進学" : "✓ Enrolled"}
                </option>
                <option value="ADMITTED">
                  {lang === "ko" ? "✓ 합격 (등록·합격)" : lang === "zh" ? "✓ 录取 (含入读)" : lang === "ja" ? "✓ 合格" : "✓ Admitted"}
                </option>
                <option value="HAS_WAITLIST">
                  {lang === "ko"
                    ? `⏳ 대기(WL) 포함 (${summary?.withWaitlisted?.toLocaleString() || "-"})`
                    : `⏳ Waitlisted (${summary?.withWaitlisted?.toLocaleString() || "-"})`}
                </option>
                <option value="HAS_REJECTED">
                  {lang === "ko"
                    ? `✕ 불합격 포함 (${summary?.withRejected?.toLocaleString() || "-"})`
                    : `✕ With Rejections (${summary?.withRejected?.toLocaleString() || "-"})`}
                </option>
                <option value="REJECTED_ONLY">
                  {lang === "ko" ? "✕ 불합격 단독 기록" : "✕ Rejected Records Only"}
                </option>
              </select>

              <select
                value={offerFilter}
                onChange={(e) => setOfferFilter(e.target.value as "ALL" | "2+" | "3+" | "4+")}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="ALL">{rui.allOffers}</option>
                <option value="2+">{rui.multi2} ({summary?.multi2Plus?.toLocaleString() || "-"})</option>
                <option value="3+">{rui.multi3} ({summary?.multi3Plus?.toLocaleString() || "-"})</option>
                <option value="4+">{rui.multi4} ({summary?.multi4Plus?.toLocaleString() || "-"})</option>
              </select>

              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="ALL">{rui.allYears}</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}{rui.yearSuffix}
                  </option>
                ))}
                <option value="2022-">{rui.year2022Below}</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold max-w-[165px]"
              >
                <option value="ALL">{rui.allTypes}</option>
                {admissionTypeFacets.map((t) => (
                  <option key={t.label} value={t.label}>
                    {t.label} ({t.count})
                  </option>
                ))}
              </select>

              <select
                value={majorFilter}
                onChange={(e) => setMajorFilter(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold max-w-[195px]"
              >
                <option value="ALL">
                  {lang === "ko" ? "전체 학과·전공" : lang === "zh" ? "全部专业" : lang === "ja" ? "全学部・専攻" : "All Majors"}
                </option>
                {majorFacets.map((m) => (
                  <option key={m.label} value={m.label}>
                    {m.label} ({m.count.toLocaleString()})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSpecsOnly((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer ${
                  specsOnly
                    ? "bg-[#38BDF8] text-[#111111] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
              >
                {t.raw.specsOnly}
              </button>

              <button
                type="button"
                onClick={() => setReviewOnly((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer ${
                  reviewOnly
                    ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
              >
                {t.raw.reviewOnly}
              </button>

              <button
                type="button"
                onClick={() => setScholarshipOnly((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer ${
                  scholarshipOnly
                    ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300"
                }`}
              >
                {t.raw.scholarshipOnly}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExpandAllReviews((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1 cursor-pointer transition ${
                  expandAllReviews
                    ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                    : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
                }`}
              >
                {expandAllReviews ? (
                  <AlignJustify className="w-3.5 h-3.5" />
                ) : (
                  <List className="w-3.5 h-3.5" />
                )}
                <span>{expandAllReviews ? t.raw.collapseAll : t.raw.expandAll}</span>
              </button>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.raw.searchPlaceholder}
                  className="rounded-lg border border-stone-300 bg-white pl-8 pr-3 py-1.5 text-xs font-bold w-56 focus:outline-none focus:border-[#18181B]"
                />
              </div>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.raw.resetFilters}</span>
                </button>
              )}
            </div>
          </div>

          {/* LIVE SINGLE-SCHOOL SUMMARY RIBBON (등록 + 동시합격 모두 포함!) */}
          {isSingleMode && primarySchoolMeta && singleSchoolStats && (
            <div className="rounded-xl border-2 border-[#18181B] bg-white px-4 py-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <UniversityEmblem
                    shortName={primarySchoolMeta.shortName}
                    color={primarySchoolMeta.color}
                    logoUrl={primarySchoolMeta.logoUrl}
                    countryCode={primarySchoolMeta.countryCode}
                    size="sm"
                  />
                  <span className="text-sm font-black text-[#111111]">
                    {formatUniversityName(primarySchoolMeta.nameLocalized, lang, primarySchoolMeta.region)}{" "}
                    {lang === "ko" ? "지원 전체" : lang === "zh" ? "申请全部" : lang === "ja" ? "出願合計" : "Applied Total"}{" "}
                    {singleSchoolStats.total.toLocaleString()}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSingleRoleFilter("ALL")}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                        singleRoleFilter === "ALL"
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                          : "bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100"
                      }`}
                    >
                      {lang === "ko" ? "지원 전체" : "All Applied"} ({singleSchoolStats.total.toLocaleString()})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleRoleFilter("ENROLLED")}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                        singleRoleFilter === "ENROLLED"
                          ? "text-white border-[#18181B]"
                          : "bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100"
                      }`}
                      style={
                        singleRoleFilter === "ENROLLED"
                          ? { backgroundColor: primarySchoolMeta.color }
                          : undefined
                      }
                    >
                      ✓ {lang === "ko" ? "최종 등록" : "Enrolled"} ({singleSchoolStats.enrolled.toLocaleString()})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleRoleFilter("ADMITTED")}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                        singleRoleFilter === "ADMITTED"
                          ? "bg-emerald-600 text-white border-[#18181B]"
                          : "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
                      }`}
                    >
                      ✓ {lang === "ko" ? "합격 전체" : "Admitted"} ({singleSchoolStats.admittedTotal.toLocaleString()})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleRoleFilter("WAITLISTED")}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                        singleRoleFilter === "WAITLISTED"
                          ? "bg-amber-500 text-white border-[#18181B]"
                          : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
                      }`}
                    >
                      ⏳ {lang === "ko" ? "대기 (WL)" : "Waitlisted"} ({singleSchoolStats.waitlisted.toLocaleString()})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleRoleFilter("REJECTED")}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                        singleRoleFilter === "REJECTED"
                          ? "bg-rose-600 text-white border-[#18181B]"
                          : "bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100"
                      }`}
                    >
                      ✕ {lang === "ko" ? "불합격" : "Rejected"} ({singleSchoolStats.rejected.toLocaleString()})
                    </button>
                  </div>
                </div>

                <Link
                  href={`/univ/${encodeURIComponent(primarySchoolMeta.slug)}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 hover:bg-stone-100 px-3 py-1 text-xs font-black text-stone-800"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{primarySchoolMeta.shortName} {rui.loungeArrow}</span>
                </Link>
              </div>

              {singleSchoolStats.topCompanions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-100 text-[11px]">
                  <span className="font-black text-stone-500">
                    {rui.narrowPair}
                  </span>
                  {singleSchoolStats.topCompanions.map((comp) => (
                    <button
                      key={comp.slug}
                      type="button"
                      onClick={() => addSchoolFilter(comp.slug)}
                      className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-[#FAFAF9] hover:bg-[#FEF9C3] hover:border-[#18181B] px-2 py-0.5 font-bold text-stone-700 cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3 text-stone-400" />
                      {comp.facet?.logoUrl && (
                        <img
                          src={comp.facet.logoUrl}
                          alt={comp.facet.shortName}
                          loading="lazy"
                          className="w-3.5 h-3.5 object-contain"
                        />
                      )}
                      <span>{comp.facet ? formatUniversityName(comp.facet.nameLocalized, lang, comp.facet.region) : comp.slug}</span>
                      <span className="text-stone-400 tabular">({comp.count})</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* LIVE PAIR SUMMARY RIBBON (2 universities selected) */}
          {isPairMode && primarySchoolMeta && secondSchoolMeta && pairChoiceSummary && (
            <div className="rounded-xl border-2 border-[#18181B] bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-black text-[#111111]">
                  {formatUniversityName(primarySchoolMeta.nameLocalized, lang, primarySchoolMeta.region)} × {formatUniversityName(secondSchoolMeta.nameLocalized, lang, secondSchoolMeta.region)} {rui.pairSampleSuffix}{" "}
                  {pairChoiceSummary.total.toLocaleString()}{rui.countUnit}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPairChoiceSide("ALL")}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-black cursor-pointer ${
                      pairChoiceSide === "ALL"
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-stone-50 text-stone-700 border-stone-300"
                    }`}
                  >
                    {rui.allLabel} ({pairChoiceSummary.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPairChoiceSide("A")}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-black cursor-pointer ${
                      pairChoiceSide === "A"
                        ? "text-white border-[#18181B]"
                        : "bg-stone-50 text-stone-700 border-stone-300"
                    }`}
                    style={
                      pairChoiceSide === "A"
                        ? { backgroundColor: primarySchoolMeta.color }
                        : undefined
                    }
                  >
                    {primarySchoolMeta.shortName} {rui.choseLabel} ({pairChoiceSummary.choseA} ·{" "}
                    {pairChoiceSummary.pctA}%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPairChoiceSide("B")}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-black cursor-pointer ${
                      pairChoiceSide === "B"
                        ? "text-white border-[#18181B]"
                        : "bg-stone-50 text-stone-700 border-stone-300"
                    }`}
                    style={
                      pairChoiceSide === "B"
                        ? { backgroundColor: secondSchoolMeta.color }
                        : undefined
                    }
                  >
                    {secondSchoolMeta.shortName} {rui.choseLabel} ({pairChoiceSummary.choseB} ·{" "}
                    {pairChoiceSummary.pctB}%)
                  </button>
                </div>
              </div>
              <Link
                href={`/vs/${encodeURIComponent(primarySchoolMeta.slug)}-vs-${encodeURIComponent(
                  secondSchoolMeta.slug
                )}`}
                className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1 text-xs font-black"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{rui.vsStatsLink}</span>
              </Link>
            </div>
          )}
        </div>

        {/* Submitted confirmation banner (clean, no card studio clutter) */}
        {submittedId && (
          <div className="px-4 py-3 bg-[#FEF9C3] border-b border-stone-300 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-black text-[#111111]">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#18181B] text-[#FDE047] text-[11px]">
                ✓
              </span>
              <span>
                {lang === "ko"
                  ? "방금 등록한 입시 기록이 로우 데이터셋 최신순 최상단에 반영되었습니다."
                  : "Your new admission record is now live at the top of the dataset."}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {(() => {
                const subRec = records.find((r) => r.id === submittedId);
                return subRec?.registeredSlug ? (
                  <Link
                    href={`/univ/${subRec.registeredSlug}`}
                    className="rounded-md border border-[#18181B] bg-white hover:bg-stone-100 px-2.5 py-1 font-black text-[#111111]"
                  >
                    {subRec.registeredShort} {lang === "ko" ? "라운지 →" : "Lounge →"}
                  </Link>
                ) : null;
              })()}
              <button
                type="button"
                onClick={() => setSubmittedId(null)}
                className="text-stone-500 hover:text-[#111111] font-black px-1.5 cursor-pointer"
                aria-label="Dismiss banner"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Status Bar */}
        <div className="px-4 py-2 bg-white border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-stone-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular text-[#111111] font-black">
              {rui.showingCount(visibleRows.length, totalFiltered)}
            </span>
            {fetching && !loading ? (
              <span className="text-amber-600 font-black animate-pulse">{rui.fastLoading}</span>
            ) : isPaywallGated ? (
              <span className="text-amber-700 font-black">
                {lang === "ko"
                  ? `· 무료 미리보기 ${FREE_RAW_LIMIT}건 표시 중 (나머지 ${remainingCount.toLocaleString()}건 Pass로 즉시 열람)`
                  : `· Showing ${FREE_RAW_LIMIT} free rows (${remainingCount.toLocaleString()} more with Pass)`}
              </span>
            ) : remainingCount > 0 ? (
              <span>{rui.autoScrollHint}</span>
            ) : (
              <span>{rui.allShownHint}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {remainingCount > 0 && isPaywallGated && (
              <button
                type="button"
                onClick={() => sentinelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
                className="inline-flex items-center gap-1 rounded-md border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] px-2.5 py-0.5 text-[11px] font-black text-[#111111] cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>
                  {lang === "ko"
                    ? `나머지 ${remainingCount.toLocaleString()}건 열기 (무료 입력 / $9.90)`
                    : `Unlock ${remainingCount.toLocaleString()} more (Free w/ 1 Entry or $9.90)`}
                </span>
              </button>
            )}
            {remainingCount > 0 && !isPaywallGated && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMore(Math.min(remainingCount, EXPAND_BATCH))}
                className="inline-flex items-center gap-1 rounded-md border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] disabled:opacity-50 px-2.5 py-0.5 text-[11px] font-black text-[#111111] cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>
                  {loadingMore
                    ? rui.loadingMore
                    : remainingCount <= EXPAND_BATCH
                    ? rui.expandAllRem(remainingCount)
                    : rui.loadBatch(EXPAND_BATCH)}
                </span>
              </button>
            )}
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as "rich" | "latest" | "year_desc" | "year_asc" | "offers_desc" | "univ_asc"
                )
              }
              className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-black text-stone-700"
            >
              <option value="latest">{lang === "ko" ? "최신 등록순" : "Latest Submitted"}</option>
              <option value="rich">{t.raw.sortRich}</option>
              <option value="year_desc">{t.raw.sortYearDesc}</option>
              <option value="year_asc">{t.raw.sortYearAsc}</option>
              <option value="offers_desc">{t.raw.sortOffersDesc}</option>
              <option value="univ_asc">{t.raw.sortUnivAsc}</option>
            </select>
          </div>
        </div>

        {/* Full-Width Spreadsheet-Style Raw Table */}
        {loading ? (
          <div className="p-4 sm:p-6 space-y-2.5">
            <div className="text-center text-xs font-black text-stone-500 pb-2">{t.raw.loading}</div>
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-lg bg-stone-100 animate-pulse border border-stone-200/70"
              />
            ))}
          </div>
        ) : totalFiltered === 0 ? (
          <div className="p-14 text-center space-y-3">
            <div className="text-sm font-black text-stone-700">
              {t.raw.empty}
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="nb-btn bg-[#FDE047] px-4 py-2 text-xs font-black cursor-pointer"
            >
              {t.raw.resetFilters}
            </button>
          </div>
        ) : (
          <>
            {/* Mobile-First Zero-Horizontal-Scroll Card Feed (< 768px) */}
            <div className="md:hidden divide-y divide-stone-200">
              {visibleRows.map((row, idx) => {
                const isExpanded = expandedRowId === row.id;
                const specTags = [
                  row.gpa ? `${rui.gpaLabel} ${row.gpa}` : null,
                  row.testScore || null,
                  row.apIb || null,
                ].filter(Boolean) as string[];
                const regDisplay = row.registeredNameLocalized
                  ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                  : row.registeredUniversity;

                return (
                  <article
                    key={`m-${row.id}`}
                    onClick={() => setExpandedRowId(isExpanded ? null : row.id)}
                    className={`p-3.5 space-y-2.5 transition cursor-pointer ${
                      isExpanded ? "bg-[#FEFCE8]" : idx % 2 === 1 ? "bg-[#FCFCFB]" : "bg-white"
                    }`}
                  >
                    {/* Top Meta Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center flex-wrap gap-1.5">
                        {submittedId && row.id === submittedId && (
                          <span className="rounded bg-[#18181B] text-[#FDE047] px-1.5 py-0.5 text-[10px] font-black">
                            NEW
                          </span>
                        )}
                        <span className="font-mono text-xs font-black text-stone-800 tabular">
                          {row.year}
                        </span>
                        <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700">
                          {row.admissionType && row.admissionType !== "-" ? row.admissionType : rui.generalRound}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-black tabular border ${
                            row.status === "불합격"
                              ? "bg-rose-100 text-rose-900 border-rose-300"
                              : row.status === "대기"
                              ? "bg-amber-100 text-amber-900 border-amber-300"
                              : row.offerCount >= 4
                              ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                              : row.offerCount === 3
                              ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                              : row.offerCount === 2
                              ? "bg-sky-50 text-sky-900 border-sky-200"
                              : "bg-stone-50 text-stone-600 border-stone-200"
                          }`}
                        >
                          {row.status === "불합격"
                            ? lang === "ko"
                              ? "✕ 불합격"
                              : "✕ Rej"
                            : row.status === "대기"
                            ? lang === "ko"
                              ? "⏳ 대기"
                              : "⏳ WL"
                            : row.offerCount >= 2
                            ? rui.offersBadge(row.offerCount)
                            : row.status === "등록"
                            ? lang === "ko"
                              ? "✓ 등록"
                              : "✓ Enr"
                            : lang === "ko"
                            ? "✓ 합격"
                            : "✓ Adm"}
                        </span>
                      </div>
                      <Link
                        href={row.detailHref}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-black text-[#111111] shrink-0"
                      >
                        <span>{lang === "ko" ? "상세" : "View"}</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>

                    {/* Primary Enrolled University & Major */}
                    <div className="flex items-start gap-2.5">
                      <UniversityEmblem
                        shortName={row.registeredShort}
                        color={row.registeredColor}
                        logoUrl={row.registeredLogoUrl}
                        countryCode={row.registeredCountryCode}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-black text-[#111111] leading-snug flex items-center gap-1 flex-wrap break-words">
                          <span>{regDisplay}</span>
                          {row.verified && (
                            <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        <div className="text-xs font-bold text-stone-600 mt-0.5 break-words">
                          {row.major}
                        </div>
                      </div>
                    </div>

                    {/* Also Admitted / Waitlisted / Rejected Pills */}
                    {(row.alsoAdmitted.length > 0 ||
                      (row.waitlistedSchools && row.waitlistedSchools.length > 0) ||
                      (row.rejectedSchools && row.rejectedSchools.length > 0)) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-black text-stone-400">
                          {lang === "ko" ? "함께 합격" : "Also"}
                        </span>
                        {row.alsoAdmitted.map((other) => (
                          <button
                            key={`m-${row.id}-adm-${other.name}`}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (other.slug) setSingleSchoolFilter(other.slug);
                            }}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold max-w-full ${
                              other.slug && selectedSchools.includes(other.slug)
                                ? "bg-[#FEF08A] border-[#18181B] text-[#111111] font-black"
                                : "bg-white border-stone-200 text-stone-700"
                            }`}
                          >
                            {other.logoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={other.logoUrl}
                                alt={other.shortName}
                                loading="lazy"
                                className="w-3.5 h-3.5 object-contain shrink-0"
                              />
                            ) : (
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: other.color }}
                              />
                            )}
                            <span className="truncate">{other.shortName}</span>
                            {other.major && (
                              <span className="text-[10px] font-semibold text-stone-500 truncate max-w-[110px]">
                                · {other.major}
                              </span>
                            )}
                          </button>
                        ))}
                        {(row.waitlistedSchools || []).slice(0, 3).map((wl) => (
                          <span
                            key={`m-${row.id}-wl-${wl.name}`}
                            className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-900"
                          >
                            ⏳ {wl.shortName}
                          </span>
                        ))}
                        {(row.rejectedSchools || []).slice(0, 3).map((rej) => (
                          <span
                            key={`m-${row.id}-rej-${rej.name}`}
                            className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10.5px] font-bold text-rose-800"
                          >
                            ✕ {rej.shortName}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Specs & Scholarship */}
                    {(specTags.length > 0 || row.scholarship) && (
                      <div className="flex flex-wrap gap-1.5">
                        {specTags.map((sp, i) => (
                          <span
                            key={i}
                            className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900"
                          >
                            {sp}
                          </span>
                        ))}
                        {row.scholarship && (
                          <span className="rounded-md bg-lime-100 border border-lime-300 px-2 py-0.5 text-[11px] font-bold text-lime-900">
                            {row.scholarship}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Readable Review Quote */}
                    {row.review && (
                      <p
                        className={`text-[13px] font-medium text-stone-700 leading-relaxed break-words ${
                          isExpanded || expandAllReviews ? "whitespace-pre-line" : "line-clamp-3"
                        }`}
                      >
                        {row.review}
                      </p>
                    )}

                    {isExpanded && (
                      <div className="pt-2 border-t border-amber-200 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-stone-500">
                          {row.sourceLabel}
                        </span>
                        <Link
                          href={row.detailHref}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-1.5 text-xs font-black"
                        >
                          <span>{lang === "ko" ? "전체 상세 페이지 보기 →" : "Full Record →"}</span>
                        </Link>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Desktop Full Table View (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[#FAFAF9] border-b-2 border-stone-200 text-[11px] font-black text-stone-600">
                <tr>
                  <th className="py-2.5 px-3 w-[48px] text-right">#</th>
                  <th className="py-2.5 px-2.5 w-[68px]">
                    <button
                      type="button"
                      onClick={() =>
                        setSortBy((s) => (s === "year_desc" ? "year_asc" : "year_desc"))
                      }
                      className="inline-flex items-center gap-0.5 hover:text-[#111111] cursor-pointer"
                    >
                      <span>{t.raw.colYear}</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-2.5 w-[108px]">
                    {regionFilter === "US"
                      ? "ED / EA / RD"
                      : regionFilter === "KR"
                        ? lang === "ko"
                          ? "수시 · 정시"
                          : "Round"
                        : t.raw.colRound}
                  </th>
                  <th className="py-2.5 px-2.5 w-[76px]">
                    <button
                      type="button"
                      onClick={() => setSortBy("offers_desc")}
                      className="inline-flex items-center gap-0.5 hover:text-[#111111] cursor-pointer"
                    >
                      <span>#</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 min-w-[220px] text-[#111111]">
                    <button
                      type="button"
                      onClick={() => setSortBy("univ_asc")}
                      className="inline-flex items-center gap-0.5 hover:text-[#111111] cursor-pointer"
                    >
                      <span>{t.raw.colEnrolled}</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 min-w-[200px]">{t.raw.colAlso}</th>
                  <th className="py-2.5 px-3 min-w-[190px]">
                    {regionFilter === "US"
                      ? "GPA · SAT · AP"
                      : regionFilter === "KR"
                        ? lang === "ko"
                          ? "내신 · 수능"
                          : "CSAT · GPA"
                        : t.raw.colSpecs}
                  </th>
                  <th className="py-2.5 px-3 min-w-[290px]">{t.raw.colReview}</th>
                  <th className="py-2.5 px-2.5 w-[44px] text-center">+</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {visibleRows.map((row, idx) => {
                  const isExpanded = expandedRowId === row.id;
                  const specTags = [
                    row.gpa ? `내신/GPA ${row.gpa}` : null,
                    row.testScore || null,
                    row.apIb || null,
                  ].filter(Boolean) as string[];

                  return (
                    <Fragment key={row.id}>
                      <tr
                        onClick={() => setExpandedRowId(isExpanded ? null : row.id)}
                        className={`cursor-pointer transition ${
                          isExpanded
                            ? "bg-[#FEFCE8]"
                            : idx % 2 === 1
                            ? "bg-[#FCFCFB] hover:bg-stone-50"
                            : "bg-white hover:bg-stone-50"
                        }`}
                      >
                        <td className="py-2.5 px-3 text-right font-mono text-[11px] text-stone-400 align-top tabular">
                          {submittedId && row.id === submittedId ? (
                            <span className="inline-block rounded bg-[#18181B] text-[#FDE047] px-1.5 py-0.5 text-[10px] font-black">
                              NEW
                            </span>
                          ) : (
                            idx + 1
                          )}
                        </td>
                        <td className="py-3 px-2.5 text-[11px] font-semibold tabular text-stone-400 align-top whitespace-nowrap">
                          {row.year}
                        </td>
                        <td className="py-3 px-2.5 align-top">
                          <span className="inline-block rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600 whitespace-nowrap">
                            {row.admissionType && row.admissionType !== "-" ? row.admissionType : rui.generalRound}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 align-top whitespace-nowrap">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-black tabular border ${
                              row.status === "불합격"
                                ? "bg-rose-100 text-rose-900 border-rose-300"
                                : row.status === "대기"
                                ? "bg-amber-100 text-amber-900 border-amber-300"
                                : row.offerCount >= 4
                                ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                                : row.offerCount === 3
                                ? "bg-[#A3E635] text-[#111111] border-[#18181B]"
                                : row.offerCount === 2
                                ? "bg-sky-50 text-sky-900 border-sky-200"
                                : "bg-stone-50 text-stone-600 border-stone-200"
                            }`}
                          >
                            {row.status === "불합격"
                              ? lang === "ko"
                                ? "✕ 불합격"
                                : "✕ Rej"
                              : row.status === "대기"
                              ? lang === "ko"
                                ? "⏳ 대기"
                                : "⏳ WL"
                              : row.offerCount >= 2
                              ? rui.offersBadge(row.offerCount)
                              : row.status === "등록"
                              ? lang === "ko"
                                ? "✓ 등록"
                                : "✓ Enr"
                              : lang === "ko"
                              ? "✓ 합격"
                              : "✓ Adm"}
                          </span>
                        </td>
                        <td className="py-3 px-3 align-top border-l-2 border-l-stone-200">
                          <div className="flex items-start gap-2.5">
                            <UniversityEmblem
                              shortName={row.registeredShort}
                              color={row.registeredColor}
                              logoUrl={row.registeredLogoUrl}
                              countryCode={row.registeredCountryCode}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (row.registeredSlug) setSingleSchoolFilter(row.registeredSlug);
                                }}
                                className="text-[15px] font-black text-[#111111] hover:underline flex items-center gap-1 flex-wrap leading-snug text-left cursor-pointer"
                                title={`${row.registeredUniversity} 포함 전체 데이터 보기`}
                              >
                                <span>
                                  {row.registeredNameLocalized
                                    ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                                    : row.registeredUniversity}
                                </span>
                                {row.verified && (
                                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                              </button>
                              {row.major && row.major !== "-" && (
                                <span className="inline-block mt-1 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-600 leading-tight">
                                  {row.major}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          {row.alsoAdmitted.length > 0 ||
                          (row.waitlistedSchools && row.waitlistedSchools.length > 0) ||
                          (row.rejectedSchools && row.rejectedSchools.length > 0) ? (
                            <div className="flex flex-wrap gap-1.5">
                              {row.alsoAdmitted.map((other) => {
                                const isHighlighted = Boolean(
                                  other.slug && selectedSchools.includes(other.slug)
                                );
                                return (
                                  <button
                                    key={`${row.id}-adm-${other.name}`}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (other.slug) {
                                        setSingleSchoolFilter(other.slug);
                                      }
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                                      isHighlighted
                                        ? "bg-[#FEF08A] border-[#18181B] text-[#111111] font-black"
                                        : "bg-white hover:bg-[#FEF9C3] border-stone-200 hover:border-[#18181B] text-stone-700"
                                    }`}
                                    title={`${other.name}${other.major ? ` · ${other.major}` : ""} (${lang === "ko" ? "합격" : "Admitted"})`}
                                  >
                                    {other.logoUrl ? (
                                      <img
                                        src={other.logoUrl}
                                        alt={other.shortName}
                                        loading="lazy"
                                        className="w-3.5 h-3.5 object-contain shrink-0"
                                      />
                                    ) : (
                                      <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: other.color }}
                                      />
                                    )}
                                    <span>{other.shortName}</span>
                                    {other.major && (
                                      <span className="text-[10px] font-semibold text-stone-500 max-w-[90px] truncate">
                                        · {other.major}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                              {(row.waitlistedSchools || []).slice(0, 3).map((wl) => (
                                <button
                                  key={`${row.id}-wl-${wl.name}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (wl.slug) setSingleSchoolFilter(wl.slug);
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-bold transition cursor-pointer ${
                                    wl.slug && selectedSchools.includes(wl.slug)
                                      ? "bg-amber-300 border-[#18181B] text-[#111111] font-black"
                                      : "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900"
                                  }`}
                                  title={`${wl.name} (${lang === "ko" ? "대기 WL" : "Waitlisted"})`}
                                >
                                  <span>⏳ {wl.shortName}</span>
                                </button>
                              ))}
                              {(row.rejectedSchools || []).slice(0, 3).map((rej) => (
                                <button
                                  key={`${row.id}-rej-${rej.name}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (rej.slug) setSingleSchoolFilter(rej.slug);
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-bold transition cursor-pointer ${
                                    rej.slug && selectedSchools.includes(rej.slug)
                                      ? "bg-rose-300 border-[#18181B] text-[#111111] font-black"
                                      : "bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-800"
                                  }`}
                                  title={`${rej.name} (${lang === "ko" ? "불합격" : "Rejected"})`}
                                >
                                  <span>✕ {rej.shortName}</span>
                                </button>
                              ))}
                              {(row.rejectedSchools?.length || 0) > 3 && (
                                <span className="text-[10px] font-bold text-rose-500 self-center">
                                  +{(row.rejectedSchools?.length || 0) - 3}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-stone-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <div className="flex flex-wrap gap-1">
                            {specTags.map((sp, i) => (
                              <span
                                key={i}
                                className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900"
                              >
                                {sp}
                              </span>
                            ))}
                            {row.scholarship && (
                              <span className="rounded bg-lime-100 border border-lime-300 px-1.5 py-0.5 text-[11px] font-bold text-lime-900">
                                {row.scholarship}
                              </span>
                            )}
                            {specTags.length === 0 && !row.scholarship && (
                              <span className="text-[11px] text-stone-400">-</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-stone-700 text-[14px] font-medium leading-relaxed">
                          <div className={expandAllReviews ? "whitespace-pre-line" : "line-clamp-3"}>
                            {row.review || <span className="text-stone-400">—</span>}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top text-center">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={row.detailHref}
                              onClick={(e) => e.stopPropagation()}
                              className="p-1 rounded hover:bg-stone-200 text-stone-500 hover:text-[#111111]"
                              title={rui.detailTitle}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-[#111111]" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                            )}
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#FEFCE8]/80">
                          <td colSpan={9} className="px-5 py-4 border-t border-amber-200">
                            <div className="space-y-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black">
                                    {row.year}{rui.yearSuffix}
                                  </span>
                                  <span className="rounded bg-white border border-stone-300 px-2 py-0.5 text-[11px] font-bold">
                                    {row.admissionType}
                                  </span>
                                  <span className="rounded bg-white border border-stone-300 px-2 py-0.5 text-[11px] font-bold">
                                    {row.registeredCountry} ({row.registeredRegion})
                                  </span>
                                  <span className="font-black text-[#111111]">
                                    {rui.finalEnrolled}{" "}
                                    {row.registeredNameLocalized
                                      ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                                      : row.registeredUniversity}{" "}
                                    · {row.major}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  {row.registeredSlug && row.alsoAdmitted[0]?.slug && (
                                    <Link
                                      href={`/vs/${encodeURIComponent(row.registeredSlug)}-vs-${encodeURIComponent(
                                        row.alsoAdmitted[0].slug
                                      )}`}
                                      className="inline-flex items-center gap-1 rounded-md border border-[#18181B] bg-[#FDE047] px-2.5 py-1 text-[11px] font-black text-[#111111]"
                                    >
                                      <BarChart3 className="w-3 h-3" />
                                      <span>
                                        {row.registeredShort} vs {row.alsoAdmitted[0].shortName} {rui.statsWord}
                                      </span>
                                    </Link>
                                  )}
                                  <Link
                                    href={row.detailHref}
                                    className="inline-flex items-center gap-1 rounded-md border border-[#18181B] bg-white hover:bg-stone-100 px-2.5 py-1 text-[11px] font-black text-[#111111]"
                                  >
                                    <span>{rui.detailBoardBtn}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </Link>
                                </div>
                              </div>

                                {row.alsoAdmitted.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-black text-emerald-700">
                                    ✓ {lang === "ko" ? `동시 합격 대학 (${row.offerCount}관왕):` : `Admitted (${row.offerCount}):`}
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] text-white px-2.5 py-1 text-[11px] font-black">
                                    {row.registeredLogoUrl && (
                                      <span className="w-4 h-4 rounded bg-white p-0.5 inline-flex items-center justify-center shrink-0">
                                        <img
                                          src={row.registeredLogoUrl}
                                          alt={row.registeredShort}
                                          loading="lazy"
                                          className="w-full h-full object-contain"
                                        />
                                      </span>
                                    )}
                                    <span>
                                      ✓ {row.registeredUniversity}
                                      {row.major ? ` (${row.major})` : ""}
                                    </span>
                                  </span>
                                  {row.alsoAdmitted.map((other) => (
                                    <span
                                      key={other.name}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-stone-300 px-2.5 py-1 text-[11px] font-bold text-stone-800"
                                    >
                                      {other.logoUrl && (
                                        <img
                                          src={other.logoUrl}
                                          alt={other.shortName}
                                          loading="lazy"
                                          className="w-4 h-4 object-contain shrink-0"
                                        />
                                      )}
                                      <span>{other.name}</span>
                                      {other.major && (
                                        <span className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-black text-sky-900">
                                          {other.major}
                                        </span>
                                      )}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {row.waitlistedSchools && row.waitlistedSchools.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-black text-amber-800">
                                    ⏳ {lang === "ko" ? `대기 / Deferred (${row.waitlistedSchools.length}):` : `Waitlisted (${row.waitlistedSchools.length}):`}
                                  </span>
                                  {row.waitlistedSchools.map((wl) => (
                                    <span
                                      key={`exp-wl-${wl.name}`}
                                      className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-900"
                                    >
                                      <span>{wl.name}</span>
                                    </span>
                                  ))}
                                </div>
                              )}

                              {row.rejectedSchools && row.rejectedSchools.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-black text-rose-700">
                                    ✕ {lang === "ko" ? `불합격 (${row.rejectedSchools.length}):` : `Rejected (${row.rejectedSchools.length}):`}
                                  </span>
                                  {row.rejectedSchools.map((rej) => (
                                    <span
                                      key={`exp-rej-${rej.name}`}
                                      className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-bold text-rose-800"
                                    >
                                      <span>{rej.name}</span>
                                    </span>
                                  ))}
                                </div>
                              )}

                              {(row.gpa ||
                                row.testScore ||
                                row.apIb ||
                                row.scholarship ||
                                (row.extracurriculars && row.extracurriculars.length > 0)) && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-black text-stone-500">
                                    {rui.specActLabel}
                                  </span>
                                  {row.gpa && (
                                    <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                                      {rui.gpaLabel}: {row.gpa}
                                    </span>
                                  )}
                                  {row.testScore && (
                                    <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                                      {rui.testLabel} {row.testScore}
                                    </span>
                                  )}
                                  {row.apIb && (
                                    <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                                      AP/IB: {row.apIb}
                                    </span>
                                  )}
                                  {row.scholarship && (
                                    <span className="rounded bg-lime-100 border border-lime-300 px-2 py-0.5 text-[11px] font-bold text-lime-900">
                                      {rui.scholarLabel} {row.scholarship}
                                    </span>
                                  )}
                                  {(row.extracurriculars || []).map((ex, i) => (
                                    <span
                                      key={i}
                                      className="rounded bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-700"
                                    >
                                      {ex}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {row.review && (
                                <div className="rounded-lg bg-white border border-stone-200 p-3.5 text-xs font-medium text-stone-800 leading-relaxed whitespace-pre-line">
                                  {row.review}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            </div>

            {/* Auto-Infinite-Scroll Sentinel OR Value-First CrossAdmit Pass Soft Paywall */}
            <div ref={sentinelRef} className="px-4 py-6 bg-[#FAFAF9] border-t border-stone-200">
              {isPaywallGated ? (
                <div className="max-w-3xl mx-auto rounded-2xl border-2 border-[#18181B] bg-[#FFFBEB] p-5 sm:p-6 shadow-[4px_4px_0_#18181B] text-left space-y-4">
                  {paywallToast && (
                    <div className="rounded-lg bg-[#18181B] text-[#FDE047] px-3 py-2 text-xs font-black">
                      {paywallToast}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] text-[#FDE047] px-2.5 py-1 text-[11px] font-black">
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {lang === "ko"
                          ? `나머지 ${remainingCount.toLocaleString()}건 더 보기 · 2가지 해제 방법`
                          : `UNLOCK ${remainingCount.toLocaleString()} MORE RECORDS · 2 WAYS`}
                      </span>
                    </span>
                    <Link
                      href="/premium"
                      className="text-[11px] font-black text-stone-600 hover:text-[#111111] underline"
                    >
                      {lang === "ko" ? "이미 결제하셨나요? 이메일 복원 →" : "Already have a Pass? Restore →"}
                    </Link>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-base sm:text-xl font-black text-[#111111]">
                      {lang === "ko"
                        ? `현재 조건에 맞는 ${remainingCount.toLocaleString()}건의 합격 스펙·후기가 더 있습니다`
                        : `${remainingCount.toLocaleString()} more real cross-admit profiles match your filter`}
                    </h3>
                    <p className="text-xs sm:text-sm font-semibold text-stone-600 leading-relaxed">
                      {lang === "ko"
                        ? "바로 결제하지 않으셔도 됩니다. 내 합격 데이터 1건만 익명으로 남기면 즉시 무료로 열리고, 입력 없이 바로 보고 싶으시면 $9.90 3년 패스로 열 수 있습니다."
                        : "No need to pay right away — share 1 anonymous admission result to unlock everything free for 30 days, or skip input with the $9.90 3-Year Pass."}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {/* Option 1: Give-to-Get Free Instant Unlock (Primary for data growth) */}
                    <div className="rounded-xl border-2 border-[#18181B] bg-white p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <span className="inline-block rounded bg-[#A3E635] border border-[#18181B] px-2 py-0.5 text-[10px] font-black text-[#111111]">
                          {lang === "ko" ? "추천 · 0원 무료 즉시 해제 (30일)" : "RECOMMENDED · FREE 30-DAY UNLOCK"}
                        </span>
                        <h4 className="text-sm sm:text-base font-black text-[#111111]">
                          {lang === "ko"
                            ? "내 합격 데이터 1건 입력하고 무료로 열기"
                            : "Share 1 Admission Result — Unlock Free"}
                        </h4>
                        <p className="text-xs font-medium text-stone-600 leading-relaxed">
                          {lang === "ko"
                            ? "로그인 없음 · 100% 익명 · 30초 입력. 등록 버튼을 누르는 즉시 전체 101,501건 로우 DB + 3~6개 대학 동시 비교 + CSV/JSON이 열립니다."
                            : "No login · 100% anonymous · 30 seconds. Unlocks all 101,501+ raw records, 3–6 school Multi-VS & CSV/JSON the second you submit."}
                        </p>
                      </div>
                      <Link
                        href={`/crossadmit/register?unlock=1&returnTo=${encodeURIComponent(
                          typeof window !== "undefined"
                            ? `${window.location.pathname}${window.location.search}`
                            : "/raw"
                        )}`}
                        className="nb-btn bg-[#A3E635] hover:bg-[#bef264] text-[#111111] w-full py-2.5 px-4 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5"
                      >
                        <span>
                          {lang === "ko"
                            ? "🎁 데이터 1건 입력하고 무료로 바로 열기 →"
                            : "🎁 Share 1 Result & Unlock Free Now →"}
                        </span>
                      </Link>
                    </div>

                    {/* Option 2: Direct One-Time Pass ($9.90) */}
                    <div className="rounded-xl border-2 border-[#18181B] bg-[#18181B] text-white p-4 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <span className="inline-block rounded bg-[#FDE047] px-2 py-0.5 text-[10px] font-black text-[#111111]">
                          {lang === "ko" ? "입력 없이 바로 · 3년 무제한" : "SKIP INPUT · 3-YEAR ACCESS"}
                        </span>
                        <h4 className="text-sm sm:text-base font-black text-white">
                          {lang === "ko"
                            ? "데이터 입력 없이 $9.90 패스로 바로 열기"
                            : "Skip Input · 3-Year Pass ($9.90)"}
                        </h4>
                        <p className="text-xs font-medium text-stone-300 leading-relaxed">
                          {lang === "ko"
                            ? "구독 없는 1회 결제($9.90 / 약 ₩13,900)로 학부모·컨설턴트·수험생 누구나 3년 내내 101,501건 전체 열람 + CSV/JSON 무제한."
                            : "One-time $9.90 payment (no subscription) unlocks 3 full years of all 101,501+ records, future updates & CSV/JSON exports."}
                        </p>
                      </div>
                      <Link
                        href={`/premium?from=raw&locked=${remainingCount}`}
                        className="nb-btn bg-[#FDE047] hover:bg-[#FEF08A] text-[#111111] w-full py-2.5 px-4 text-xs sm:text-sm font-black inline-flex items-center justify-center gap-1.5"
                      >
                        <Crown className="w-4 h-4" />
                        <span>
                          {lang === "ko"
                            ? `3년 패스 ($9.90) · 전체 ${totalFiltered.toLocaleString()}건 열기 →`
                            : `3-Year Pass ($9.90) · Unlock All ${totalFiltered.toLocaleString()} →`}
                        </span>
                      </Link>
                    </div>
                  </div>
                </div>
              ) : remainingCount > 0 ? (
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-stone-500 text-center">
                  <span>
                    {loadingMore
                      ? rui.scrollNextLoading
                      : rui.scrollNextIdle(remainingCount)}
                  </span>
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void loadMore(Math.min(remainingCount, EXPAND_BATCH))}
                    className="rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] disabled:opacity-50 px-3 py-1 text-xs font-black text-[#111111] cursor-pointer"
                  >
                    {loadingMore
                      ? rui.loadingMore
                      : remainingCount <= EXPAND_BATCH
                      ? rui.expandAllRem(remainingCount)
                      : rui.loadBatch(EXPAND_BATCH)}
                  </button>
                </div>
              ) : (
                <div className="text-xs font-black text-stone-500 text-center">
                  {rui.allDoneMsg(totalFiltered)}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Contextual Amazon Track & Prep Shelf */}
      <AmazonContextualShelf
        mode="track"
        sourcePath="/raw"
        track={trackFilter === "ALL" ? undefined : trackFilter}
      />

      {showBackToTop && (
        <div className="fixed bottom-12 right-5 z-40 flex items-center gap-2">
          <div className="hidden sm:block rounded-full bg-[#18181B]/90 text-white px-3 py-1.5 text-[11px] font-black tabular shadow-lg">
            {visibleRows.length.toLocaleString()} / {totalFiltered.toLocaleString()}{rui.countUnit}
          </div>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="rounded-full border-2 border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] p-2.5 text-[#111111] shadow-lg cursor-pointer"
            title={rui.backToTop}
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      )}
    </main>
  );
}
