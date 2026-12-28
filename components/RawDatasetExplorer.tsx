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
  SlidersHorizontal,
  Globe2,
  MoreHorizontal,
  Shuffle,
  Flame,
  MessageSquare,
  Star,
  EyeOff,
} from "lucide-react";
import type { LiveWireRecord, LiveWireSchoolFacet } from "@/app/api/livewire/route";
import UniversityEmblem from "./UniversityEmblem";
import AmazonContextualShelf from "./AmazonContextualShelf";
import SoftBlurPaywallCard from "./SoftBlurPaywallCard";
import LikeButton from "./admission/LikeButton";
import { useApp } from "./AppContext";
import { usePassEntitlement } from "./usePassEntitlement";
import { FREE_RAW_LIMIT, PASS_PLANS } from "@/lib/premium";
import { formatUniversityName, getDefaultRawScopeForLang } from "@/lib/i18n";
import { pickLang } from "@/lib/siteTranslations";
import { getUi12, fmt12, localizeAdmissionType, localizeStatus, localizeAppliedLabel } from "@/lib/locales12";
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
  withApplied?: number;
}

interface AdmissionTypeFacet {
  label: string;
  count: number;
}

interface ScopeOption {
  value: string; // "ALL", "CC:FR", "EU", etc.
  flag: string;
  labels: { ko: string; en: string; ja?: string; zh?: string; fr?: string; de?: string; es?: string; pt?: string };
  group: "country" | "region";
}

const COUNTRY_SCOPE_OPTIONS: ScopeOption[] = [
  { value: "CC:US", flag: "🇺🇸", labels: { ko: "미국", en: "United States", ja: "アメリカ", zh: "美国", fr: "États-Unis", de: "USA", es: "Estados Unidos", pt: "EUA" }, group: "country" },
  { value: "CC:JP", flag: "🇯🇵", labels: { ko: "일본", en: "Japan", ja: "日本", zh: "日本", fr: "Japon", de: "Japan", es: "Japón", pt: "Japão" }, group: "country" },
  { value: "CC:KR", flag: "🇰🇷", labels: { ko: "한국", en: "South Korea", ja: "韓国", zh: "韩国", fr: "Corée du Sud", de: "Südkorea", es: "Corea del Sur", pt: "Coreia do Sul" }, group: "country" },
  { value: "CC:GB", flag: "🇬🇧", labels: { ko: "영국", en: "United Kingdom", ja: "イギリス", zh: "英国", fr: "Royaume-Uni", de: "Großbritannien", es: "Reino Unido", pt: "Reino Unido" }, group: "country" },
  { value: "CC:FR", flag: "🇫🇷", labels: { ko: "프랑스", en: "France", ja: "フランス", zh: "法国", fr: "France", de: "Frankreich", es: "Francia", pt: "França" }, group: "country" },
  { value: "CC:DE", flag: "🇩🇪", labels: { ko: "독일", en: "Germany", ja: "ドイツ", zh: "德国", fr: "Allemagne", de: "Deutschland", es: "Alemania", pt: "Alemanha" }, group: "country" },
  { value: "CC:CA", flag: "🇨🇦", labels: { ko: "캐나다", en: "Canada", ja: "カナダ", zh: "加拿大", fr: "Canada", de: "Kanada", es: "Canadá", pt: "Canadá" }, group: "country" },
  { value: "CC:CN", flag: "🇨🇳", labels: { ko: "중국", en: "China", ja: "中国", zh: "中国", fr: "Chine", de: "China", es: "China", pt: "China" }, group: "country" },
  { value: "CC:IN", flag: "🇮🇳", labels: { ko: "인도", en: "India", ja: "インド", zh: "印度", fr: "Inde", de: "Indien", es: "India", pt: "Índia" }, group: "country" },
  { value: "CC:BR", flag: "🇧🇷", labels: { ko: "브라질", en: "Brazil", ja: "ブラジル", zh: "巴西", fr: "Brésil", de: "Brasilien", es: "Brasil", pt: "Brasil" }, group: "country" },
  { value: "CC:ES", flag: "🇪🇸", labels: { ko: "스페인", en: "Spain", ja: "スペイン", zh: "西班牙", fr: "Espagne", de: "Spanien", es: "España", pt: "Espanha" }, group: "country" },
  { value: "CC:AU", flag: "🇦🇺", labels: { ko: "호주", en: "Australia", ja: "オーストラリア", zh: "澳大利亚", fr: "Australie", de: "Australien", es: "Australia", pt: "Austrália" }, group: "country" },
  { value: "CC:MX", flag: "🇲🇽", labels: { ko: "멕시코", en: "Mexico", ja: "メキシコ", zh: "墨西哥", fr: "Mexique", de: "Mexiko", es: "México", pt: "México" }, group: "country" },
  { value: "CC:CH", flag: "🇨🇭", labels: { ko: "스위스", en: "Switzerland", ja: "スイス", zh: "瑞士", fr: "Suisse", de: "Schweiz", es: "Suiza", pt: "Suíça" }, group: "country" },
  { value: "CC:NL", flag: "🇳🇱", labels: { ko: "네덜란드", en: "Netherlands", ja: "オランダ", zh: "荷兰", fr: "Pays-Bas", de: "Niederlande", es: "Países Bajos", pt: "Países Baixos" }, group: "country" },
  { value: "CC:IT", flag: "🇮🇹", labels: { ko: "이탈리아", en: "Italy", ja: "イタリア", zh: "意大利", fr: "Italie", de: "Italien", es: "Italia", pt: "Itália" }, group: "country" },
  { value: "CC:SG", flag: "🇸🇬", labels: { ko: "싱가포르", en: "Singapore", ja: "シンガポール", zh: "新加坡", fr: "Singapour", de: "Singapur", es: "Singapur", pt: "Singapura" }, group: "country" },
  { value: "CC:HK", flag: "🇭🇰", labels: { ko: "홍콩", en: "Hong Kong", ja: "香港", zh: "香港", fr: "Hong Kong", de: "Hongkong", es: "Hong Kong", pt: "Hong Kong" }, group: "country" },
  { value: "CC:ID", flag: "🇮🇩", labels: { ko: "인도네시아", en: "Indonesia", ja: "インドネシア", zh: "印度尼西亚", fr: "Indonésie", de: "Indonesien", es: "Indonesia", pt: "Indonésia" }, group: "country" },
  { value: "CC:TH", flag: "🇹🇭", labels: { ko: "태국", en: "Thailand", ja: "タイ", zh: "泰国", fr: "Thaïlande", de: "Thailand", es: "Tailandia", pt: "Tailândia" }, group: "country" },
  { value: "CC:VN", flag: "🇻🇳", labels: { ko: "베트남", en: "Vietnam", ja: "ベトナム", zh: "越南", fr: "Vietnam", de: "Vietnam", es: "Vietnam", pt: "Vietnã" }, group: "country" },
];

const REGION_SCOPE_OPTIONS: ScopeOption[] = [
  { value: "EU", flag: "🇪🇺", labels: { ko: "유럽 전체", en: "All Europe", ja: "ヨーロッパ全体", zh: "欧洲全部", fr: "Toute l'Europe", de: "Ganz Europa", es: "Toda Europa", pt: "Toda a Europa" }, group: "region" },
  { value: "LATAM", flag: "🌎", labels: { ko: "중남미 전체", en: "Latin America", ja: "中南米", zh: "拉丁美洲", fr: "Amérique latine", de: "Lateinamerika", es: "Latinoamérica", pt: "América Latina" }, group: "region" },
  { value: "ASIA", flag: "🌏", labels: { ko: "아시아 전체", en: "All Asia", ja: "アジア全体", zh: "亚洲全部", fr: "Toute l'Asie", de: "Ganz Asien", es: "Toda Asia", pt: "Toda a Ásia" }, group: "region" },
  { value: "MEA", flag: "🌍", labels: { ko: "중동·아프리카", en: "Middle East & Africa", ja: "中東・アフリカ", zh: "中东和非洲", fr: "Moyen-Orient & Afrique", de: "Naher Osten & Afrika", es: "Oriente Medio y África", pt: "Oriente Médio e África" }, group: "region" },
];

function getScopeLabel(opt: ScopeOption, lang: Lang): string {
  const map = opt.labels as Record<string, string | undefined>;
  return map[lang] || opt.labels.en;
}

const CURATED_SCOPE_CHIPS: Record<string, Array<{ slug: string; label?: string }>> = {
  "CC:KR": [
    { slug: "snu" }, { slug: "yonsei" }, { slug: "korea" }, { slug: "skku" },
    { slug: "hanyang" }, { slug: "sogang" }, { slug: "kaist" }, { slug: "cau" },
  ],
  "CC:US": [
    { slug: "harvard" }, { slug: "stanford" }, { slug: "mit" }, { slug: "ucla" },
    { slug: "uc-berkeley" }, { slug: "columbia" }, { slug: "upenn" }, { slug: "princeton" },
  ],
  "CC:JP": [
    { slug: "utokyo" }, { slug: "kyoto" }, { slug: "waseda" }, { slug: "keio" },
    { slug: "osaka" }, { slug: "tohoku" }, { slug: "hitotsubashi" }, { slug: "meiji" },
  ],
  "CC:FR": [
    { slug: "sorbonne" }, { slug: "polytechnique" }, { slug: "hec-paris" }, { slug: "sciences-po" },
    { slug: "insead" }, { slug: "essec" }, { slug: "psl" }, { slug: "ens-lyon" },
  ],
  "CC:DE": [
    { slug: "tum" }, { slug: "rwth-aachen" }, { slug: "lmu-munich" }, { slug: "heidelberg" },
    { slug: "kit" }, { slug: "tu-berlin" }, { slug: "tu-dresden" }, { slug: "mannheim" },
  ],
  "CC:GB": [
    { slug: "oxford" }, { slug: "cambridge" }, { slug: "imperial" }, { slug: "lse" },
    { slug: "ucl" }, { slug: "edinburgh" }, { slug: "kcl" }, { slug: "warwick" },
  ],
  "CC:CN": [
    { slug: "tsinghua" }, { slug: "peking" }, { slug: "fudan" }, { slug: "sjtu" },
    { slug: "zju" }, { slug: "ustc" }, { slug: "duke-kunshan" }, { slug: "nyu-shanghai" },
  ],
  "CC:IN": [
    { slug: "iit-bombay" }, { slug: "iit-delhi" }, { slug: "iit-madras" }, { slug: "iit-kanpur" },
    { slug: "iisc" }, { slug: "bits-pilani" }, { slug: "iiit-hyderabad" }, { slug: "iit-roorkee" },
  ],
  "CC:BR": [
    { slug: "usp" }, { slug: "unicamp" }, { slug: "ufrj" }, { slug: "fgv" },
    { slug: "ita-br" }, { slug: "unesp" }, { slug: "ufmg" }, { slug: "ufrgs" },
  ],
  "CC:ES": [
    { slug: "ie-university" }, { slug: "ucm-spain" }, { slug: "esade" }, { slug: "iese" },
    { slug: "upf" }, { slug: "upc-spain" }, { slug: "ub-spain" }, { slug: "navarra" },
  ],
  "CC:CA": [
    { slug: "utoronto" }, { slug: "waterloo" }, { slug: "mcgill" }, { slug: "ubc" },
    { slug: "mcmaster" }, { slug: "sfu" }, { slug: "ualberta" },
  ],
  "CC:AU": [
    { slug: "unsw" }, { slug: "usyd" }, { slug: "unimelb" }, { slug: "anu" },
    { slug: "monash" }, { slug: "uq" },
  ],
  "CC:ID": [
    { slug: "ui-id" }, { slug: "itb-id" }, { slug: "ugm-id" }, { slug: "binus-id" },
  ],
  "CC:TH": [
    { slug: "mahidol" }, { slug: "chula" }, { slug: "kasetsart" }, { slug: "thammasat" },
  ],
  "CC:VN": [
    { slug: "vnu-hcm" }, { slug: "vinuni-vn" }, { slug: "vnu-hanoi" }, { slug: "hust-vn" },
  ],
};

function normalizeScopeKey(raw: string): string {
  const up = raw.toUpperCase();
  if (up === "US" || up === "KR" || up === "JP" || up === "CN" || up === "IN" || up === "CA" || up === "AU") {
    return `CC:${up}`;
  }
  if (up === "UK") return "CC:GB";
  return up;
}

function seededRand(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Stratified random sampler across top / mid-regional / long-tail tiers so the top chip bar
 * always surfaces an interesting mix (지방대·거점국립대·사립대·해외 주립대 등) rather than only SKY/Ivy.
 */
function pickStratifiedRandomSchools(
  pool: LiveWireSchoolFacet[],
  count: number,
  seed: number
): LiveWireSchoolFacet[] {
  if (pool.length <= count) return shuffleWithRng(pool, seededRand(seed));
  const rng = seededRand(seed);
  // Prefer universities with meaningful data first (count >= 4) so chips never open empty lists
  const viable = pool.filter((f) => f.count >= 4);
  const src = (viable.length >= count * 2 ? viable : pool)
    .slice()
    .sort((a, b) => b.count - a.count);

  const n = src.length;
  const topCut = Math.max(4, Math.min(12, Math.floor(n * 0.12)));
  const midCut = Math.max(topCut + 4, Math.floor(n * 0.5));

  const topBucket = shuffleWithRng(src.slice(0, topCut), rng);
  const midBucket = shuffleWithRng(src.slice(topCut, midCut), rng);
  const tailBucket = shuffleWithRng(src.slice(midCut), rng);

  const picked: LiveWireSchoolFacet[] = [];
  const used = new Set<string>();
  const takeFrom = (bucket: LiveWireSchoolFacet[], k: number) => {
    for (const item of bucket) {
      if (picked.length >= count || k <= 0) break;
      if (used.has(item.slug)) continue;
      used.add(item.slug);
      picked.push(item);
      k--;
    }
  };

  // 1 top-tier + 3-4 mid/regional flagship + 3-4 local/long-tail gems
  takeFrom(topBucket, count >= 6 ? 1 : 0);
  takeFrom(midBucket, Math.ceil((count - picked.length) * 0.5));
  takeFrom(tailBucket, count - picked.length);
  // Fill any remainder from mid then top
  takeFrom(midBucket, count - picked.length);
  takeFrom(topBucket, count - picked.length);

  return shuffleWithRng(picked, rng);
}

function getQuickChipsForScope(
  scope: string,
  lang: Lang,
  schoolFacets: LiveWireSchoolFacet[],
  facetBySlug: Map<string, LiveWireSchoolFacet>,
  seed: number
): Array<{ slug: string; label: string }> {
  const norm = normalizeScopeKey(scope);
  const toChip = (f: LiveWireSchoolFacet) => ({
    slug: f.slug,
    label: formatUniversityName(f.nameLocalized, lang, f.region),
  });

  if (schoolFacets.length > 0) {
    if (norm.startsWith("CC:")) {
      const cc = norm.slice(3);
      const pool = schoolFacets.filter((f) => f.countryCode?.toUpperCase() === cc);
      if (pool.length > 0) {
        return pickStratifiedRandomSchools(pool, 8, seed).map(toChip);
      }
    } else if (norm !== "ALL") {
      const pool = schoolFacets.filter((f) =>
        norm === "EU" ? f.region === "EU" || f.region === "UK" : f.region === norm
      );
      if (pool.length > 0) {
        return pickStratifiedRandomSchools(pool, 8, seed).map(toChip);
      }
    } else {
      // Global "ALL": blend 5 diverse home-country schools (including 지방대/regional/mid) + 3 random global schools!
      const homeScope = getDefaultRawScopeForLang(lang);
      const homeCc = homeScope.startsWith("CC:") ? homeScope.slice(3) : "US";
      const homePool = schoolFacets.filter((f) => f.countryCode?.toUpperCase() === homeCc);
      const globalPool = schoolFacets.filter((f) => f.countryCode?.toUpperCase() !== homeCc);
      const homePicked = pickStratifiedRandomSchools(homePool, 5, seed);
      const globalPicked = pickStratifiedRandomSchools(globalPool, 3, seed + 131);
      const combined = shuffleWithRng([...homePicked, ...globalPicked], seededRand(seed + 7));
      if (combined.length > 0) {
        return combined.map(toChip);
      }
    }
  }

  // Fallback before schoolFacets hydrate (initial paint)
  const homeScope = norm.startsWith("CC:") ? norm : getDefaultRawScopeForLang(lang);
  const homeCurated = CURATED_SCOPE_CHIPS[homeScope] || CURATED_SCOPE_CHIPS["CC:US"];
  return shuffleWithRng(homeCurated, seededRand(seed))
    .slice(0, 8)
    .map((item) => {
      const meta = facetBySlug.get(item.slug);
      return {
        slug: item.slug,
        label: meta ? formatUniversityName(meta.nameLocalized, lang, meta.region) : item.label || item.slug,
      };
    });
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
  applied?: number;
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
  countryCounts: Record<string, number>;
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
): "ENROLLED" | "ADMITTED" | "WAITLISTED" | "APPLIED" | "REJECTED" | null {
  if (!slug || slug === "ALL") return null;
  if (r.registeredSlug === slug) {
    if (r.status === "등록") return "ENROLLED";
    if (r.status === "대기") return "WAITLISTED";
    if (r.status === "지원") return "APPLIED";
    if (r.status === "불합격") return "REJECTED";
    return "ADMITTED";
  }
  if (r.alsoAdmitted.some((a) => a.slug === slug)) return "ADMITTED";
  if ((r.waitlistedSchools || []).some((w) => w.slug === slug)) return "WAITLISTED";
  if ((r.appliedSchools || []).some((a) => a.slug === slug)) return "APPLIED";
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

  const [records, setRecords] = useState<LiveWireRecord[]>([]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [schoolFacets, setSchoolFacets] = useState<LiveWireSchoolFacet[]>(
    () => cachedRawMeta?.schoolFacets || []
  );
  const [regionCounts, setRegionCounts] = useState<Record<string, number>>(
    () => cachedRawMeta?.regionCounts || {}
  );
  const [countryCounts, setCountryCounts] = useState<Record<string, number>>(
    () => cachedRawMeta?.countryCounts || {}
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
    "ALL" | "ENROLLED" | "ADMITTED" | "WAITLISTED" | "APPLIED" | "REJECTED"
  >("ALL");
  const [pairChoiceSide, setPairChoiceSide] = useState<"ALL" | "A" | "B">("ALL");
  const [outcomeFilter, setOutcomeFilter] = useState<
    "ALL" | "ENROLLED" | "ADMITTED" | "HAS_WAITLIST" | "HAS_APPLIED" | "APPLIED_ONLY" | "HAS_REJECTED" | "REJECTED_ONLY"
  >((searchParams.get("outcome") as "ALL" | "ENROLLED" | "ADMITTED" | "HAS_WAITLIST" | "HAS_APPLIED" | "APPLIED_ONLY" | "HAS_REJECTED" | "REJECTED_ONLY") || "ALL");

  const urlTrackParam = searchParams.get("track");
  const initialTrack: SpecialTrackKey | "ALL" = isSpecialTrackKey(urlTrackParam)
    ? (urlTrackParam.toLowerCase() as SpecialTrackKey)
    : "ALL";
  const [trackFilter, setTrackFilter] = useState<SpecialTrackKey | "ALL">(initialTrack);

  const hasUrlScope = Boolean(searchParams.get("region") || searchParams.get("country"));
  const [regionFilter, setRegionFilter] = useState<string>(() => {
    const ccParam = searchParams.get("country");
    if (ccParam && ccParam.toUpperCase() !== "ALL") return `CC:${ccParam.toUpperCase() === "UK" ? "GB" : ccParam.toUpperCase()}`;
    const regParam = searchParams.get("region");
    if (regParam) return normalizeScopeKey(regParam);
    if (initialSchools.length > 0 || initialTrack !== "ALL") return "ALL";
    return getDefaultRawScopeForLang(lang);
  });

  const userPickedScopeRef = useRef<boolean>(hasUrlScope);
  const prevLangNonceRef = useRef<number>(langChangeNonce);

  // Automatically sync main DB country to visitor's default/browser language on mount,
  // and immediately switch to that country's universities whenever the user changes Navbar language!
  useEffect(() => {
    const userSwitchedLang = prevLangNonceRef.current !== langChangeNonce;
    prevLangNonceRef.current = langChangeNonce;
    if (userSwitchedLang) {
      userPickedScopeRef.current = false;
      setSelectedSchools([]);
      setTrackFilter("ALL");
      setRegionFilter(getDefaultRawScopeForLang(lang));
      return;
    }
    if (userPickedScopeRef.current || initialSchools.length > 0 || trackFilter !== "ALL") return;
    setRegionFilter(getDefaultRawScopeForLang(lang));
  }, [lang, langChangeNonce, initialSchools.length, trackFilter]);

  const [filtersOpen, setFiltersOpen] = useState<boolean>(() =>
    Boolean(
      searchParams.get("outcome") ||
        searchParams.get("offers") ||
        searchParams.get("year") ||
        searchParams.get("type") ||
        searchParams.get("major") ||
        searchParams.get("specs") === "1" ||
        searchParams.get("review") === "1" ||
        searchParams.get("q")
    )
  );
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const [offerFilter, setOfferFilter] = useState<"ALL" | "2+" | "3+" | "4+">(
    (searchParams.get("offers") as "ALL" | "2+" | "3+" | "4+") || "ALL"
  );
  const [yearFilter, setYearFilter] = useState<string>(searchParams.get("year") || "ALL");
  const [typeFilter, setTypeFilter] = useState<string>(searchParams.get("type") || "ALL");
  const [majorFilter, setMajorFilter] = useState<string>(searchParams.get("major") || "ALL");
  const [specsOnly, setSpecsOnly] = useState<boolean>(searchParams.get("specs") === "1");
  const [reviewOnly, setReviewOnly] = useState<boolean>(searchParams.get("review") === "1");
  const [scholarshipOnly, setScholarshipOnly] = useState<boolean>(
    searchParams.get("scholarship") === "1"
  );
  const [query, setQuery] = useState<string>(searchParams.get("q") || "");
  const [debouncedQuery, setDebouncedQuery] = useState<string>(searchParams.get("q") || "");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const submittedIdParam = searchParams.get("submitted");
  const [submittedId, setSubmittedId] = useState<string | null>(submittedIdParam);

  const rawSortParam = searchParams.get("sort");
  const initialSort: "random" | "popular" | "rich" | "latest" | "year_desc" | "year_asc" | "offers_desc" | "univ_asc" =
    rawSortParam === "popular" ||
    rawSortParam === "rich" ||
    rawSortParam === "latest" ||
    rawSortParam === "year_desc" ||
    rawSortParam === "year_asc" ||
    rawSortParam === "offers_desc" ||
    rawSortParam === "univ_asc" ||
    rawSortParam === "random"
      ? rawSortParam
      : submittedIdParam
        ? "latest"
        : "random";
  const [sortBy, setSortBy] = useState<
    "random" | "popular" | "rich" | "latest" | "year_desc" | "year_asc" | "offers_desc" | "univ_asc"
  >(initialSort);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPickedIds, setAdminPickedIds] = useState<Record<string, boolean>>({});
  const [adminHiddenIds, setAdminHiddenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch("/api/admin/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.isAdmin) setIsAdmin(true);
      })
      .catch(() => {});
  }, []);

  const handleAdminTogglePick = async (e: React.MouseEvent, recId: string, currentlyPicked: boolean) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/picks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: currentlyPicked ? "remove" : "add",
          recordId: recId,
          badge: "인기 추천",
        }),
      });
      if (res.ok) {
        setAdminPickedIds((prev) => ({ ...prev, [recId]: !currentlyPicked }));
        setRecords((prev) =>
          prev.map((r) =>
            r.id === recId
              ? { ...r, isPopularPick: !currentlyPicked, popularBadge: !currentlyPicked ? "인기 추천" : undefined }
              : r
          )
        );
      }
    } catch {
      // ignore
    }
  };

  const handleAdminHideRecord = async (e: React.MouseEvent, recId: string) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/hidden", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "hide", recordId: recId }),
      });
      if (res.ok) {
        setAdminHiddenIds((prev) => ({ ...prev, [recId]: true }));
        setRecords((prev) => prev.filter((r) => r.id !== recId));
      }
    } catch {
      // ignore
    }
  };
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => {
    const sParam = Number(searchParams.get("seed") || 0);
    if (Number.isFinite(sParam) && sParam > 0) return Math.floor(sParam);
    return Math.floor(Math.random() * 999_999) + 1;
  });

  // Persist current /raw filters directly into URL history entry so Browser Back from /admissions/[id] restores exact view!
  const rawUrlMountedRef = useRef<boolean>(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!rawUrlMountedRef.current) {
      rawUrlMountedRef.current = true;
      return;
    }
    try {
      const url = new URL(window.location.href);
      const setOrDel = (k: string, v: string | null | undefined) => {
        if (v) url.searchParams.set(k, v);
        else url.searchParams.delete(k);
      };
      url.searchParams.delete("school");
      url.searchParams.delete("left");
      url.searchParams.delete("right");
      setOrDel("schools", selectedSchools.length > 0 ? selectedSchools.join(",") : null);
      setOrDel("track", trackFilter !== "ALL" ? trackFilter : null);
      if (regionFilter.startsWith("CC:")) {
        url.searchParams.set("country", regionFilter.slice(3));
        url.searchParams.delete("region");
      } else if (regionFilter !== "ALL") {
        url.searchParams.set("region", regionFilter);
        url.searchParams.delete("country");
      } else {
        url.searchParams.delete("country");
        if (userPickedScopeRef.current) url.searchParams.set("region", "ALL");
        else url.searchParams.delete("region");
      }
      setOrDel("outcome", outcomeFilter !== "ALL" ? outcomeFilter : null);
      setOrDel("offers", offerFilter !== "ALL" ? offerFilter : null);
      setOrDel("year", yearFilter !== "ALL" ? yearFilter : null);
      setOrDel("type", typeFilter !== "ALL" ? typeFilter : null);
      setOrDel("major", majorFilter !== "ALL" ? majorFilter : null);
      setOrDel("specs", specsOnly ? "1" : null);
      setOrDel("review", reviewOnly ? "1" : null);
      setOrDel("scholarship", scholarshipOnly ? "1" : null);
      setOrDel("q", debouncedQuery.trim() || null);
      setOrDel("sort", sortBy !== "random" ? sortBy : null);
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      const curHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextHref !== curHref) {
        window.history.replaceState(window.history.state, "", nextHref);
      }
    } catch {
      // ignore history errors
    }
  }, [
    selectedSchools,
    trackFilter,
    regionFilter,
    outcomeFilter,
    offerFilter,
    yearFilter,
    typeFilter,
    majorFilter,
    specsOnly,
    reviewOnly,
    scholarshipOnly,
    debouncedQuery,
    sortBy,
  ]);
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
      if (regionFilter.startsWith("CC:")) p.set("country", regionFilter.slice(3));
      else if (regionFilter !== "ALL") p.set("region", regionFilter);
      if (offerFilter !== "ALL") p.set("offers", offerFilter);
      if (outcomeFilter !== "ALL") p.set("outcome", outcomeFilter);
      if (yearFilter !== "ALL") p.set("year", yearFilter);
      if (typeFilter !== "ALL") p.set("type", typeFilter);
      if (majorFilter !== "ALL") p.set("major", majorFilter);
      if (specsOnly) p.set("specs", "1");
      if (reviewOnly) p.set("review", "1");
      if (scholarshipOnly) p.set("scholarship", "1");
      if (debouncedQuery.trim()) p.set("q", debouncedQuery.trim());
      p.set("sort", sortBy);
      if (sortBy === "random") p.set("seed", String(shuffleSeed));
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
      shuffleSeed,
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
          countryCounts: json.countryCounts || {},
          admissionTypeFacets: json.admissionTypeFacets || [],
          majorFacets: json.majorFacets || [],
          summary: json.summary || null,
          availableYears: json.availableYears || [],
          specialTrackCounts: json.specialTrackCounts || EMPTY_TRACK_COUNTS,
        };
        cachedRawMeta = meta;
        setSchoolFacets(meta.schoolFacets);
        setRegionCounts(meta.regionCounts);
        setCountryCounts(meta.countryCounts);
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
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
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

  const [chipSeed, setChipSeed] = useState<number>(42);
  useEffect(() => {
    setChipSeed(Math.floor(Math.random() * 1_000_000) + 1);
  }, []);

  const popularSchools = useMemo(() => {
    const base = getQuickChipsForScope(regionFilter, lang, schoolFacets, facetBySlug, chipSeed);
    // Keep any currently selected school visible at the front so users can see & untoggle it
    if (selectedSchools.length === 0) return base;
    const baseSlugs = new Set(base.map((b) => b.slug));
    const pinned = selectedSchools
      .filter((sl) => !baseSlugs.has(sl))
      .map((sl) => {
        const meta = facetBySlug.get(sl);
        return {
          slug: sl,
          label: meta ? formatUniversityName(meta.nameLocalized, lang, meta.region) : sl,
        };
      });
    return [...pinned, ...base].slice(0, 10);
  }, [regionFilter, lang, schoolFacets, facetBySlug, chipSeed, selectedSchools]);

  // Show only ONE randomly-selected specialty/grad track pill (woven randomly among the university chips,
  // or pinned right after "All" when actively filtered) instead of crowding the front with all 6!
  const featuredTrackChip = useMemo(() => {
    const showKoreanMed =
      lang === "ko" || regionFilter === "CC:KR" || regionFilter === "KR";
    const keys: SpecialTrackKey[] = showKoreanMed
      ? ["med", "dent", "oriental", "pharm", "vet", "law", "mba"]
      : ["med", "dent", "pharm", "mba", "law"];
    const pool = keys
      .map((k) => SPECIAL_TRACKS.find((tr) => tr.key === k))
      .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));
    if (pool.length === 0) return null;

    if (trackFilter !== "ALL") {
      const activeHit = SPECIAL_TRACKS.find((tr) => tr.key === trackFilter);
      if (activeHit) return { track: activeHit, insertIndex: 0 };
    }
    const idx = Math.abs(chipSeed) % pool.length;
    // Place naturally at a random slot inside the row (1..8) instead of fixed at the front
    const insertIndex = 1 + (Math.abs(chipSeed * 7 + 3) % Math.max(1, Math.min(8, popularSchools.length)));
    return { track: pool[idx], insertIndex };
  }, [lang, regionFilter, chipSeed, trackFilter, popularSchools.length]);

  const getScopeCount = useCallback(
    (scopeVal: string): number => {
      if (scopeVal === "ALL") return summary?.total ?? regionCounts.ALL ?? 0;
      if (scopeVal.startsWith("CC:")) {
        const cc = scopeVal.slice(3);
        if (countryCounts[cc] != null) return countryCounts[cc];
        if (cc === "US" || cc === "KR" || cc === "JP" || cc === "CN" || cc === "IN" || cc === "CA" || cc === "AU") {
          return regionCounts[cc] ?? 0;
        }
        return 0;
      }
      return regionCounts[scopeVal] ?? 0;
    },
    [summary, regionCounts, countryCounts]
  );

  const visibleSpecialTracks = useMemo(() => {
    const showKoreanMed =
      lang === "ko" || regionFilter === "CC:KR" || regionFilter === "KR" || trackFilter === "oriental";
    return SPECIAL_TRACKS.filter((tr) => tr.key !== "oriental" || showKoreanMed);
  }, [lang, regionFilter, trackFilter]);

  const activeAdvancedCount =
    (outcomeFilter !== "ALL" ? 1 : 0) +
    (offerFilter !== "ALL" ? 1 : 0) +
    (yearFilter !== "ALL" ? 1 : 0) +
    (typeFilter !== "ALL" ? 1 : 0) +
    (majorFilter !== "ALL" ? 1 : 0) +
    (specsOnly ? 1 : 0) +
    (reviewOnly ? 1 : 0) +
    (scholarshipOnly ? 1 : 0) +
    (query.trim() ? 1 : 0);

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
    const facet = facetBySlug.get(slug);
    // If user picks a school outside the current country/region scope, automatically widen scope to ALL so it never yields 0 rows!
    if (facet && regionFilter !== "ALL") {
      if (regionFilter.startsWith("CC:")) {
        const cc = regionFilter.slice(3);
        if (facet.countryCode && facet.countryCode.toUpperCase() !== cc) {
          userPickedScopeRef.current = true;
          setRegionFilter("ALL");
        }
      } else if (
        regionFilter === "EU"
          ? facet.region !== "EU" && facet.region !== "UK"
          : facet.region !== regionFilter
      ) {
        userPickedScopeRef.current = true;
        setRegionFilter("ALL");
      }
    }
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
    userPickedScopeRef.current = false;
    setRegionFilter(getDefaultRawScopeForLang(lang));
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
    setSortBy("random");
    setShuffleSeed(Math.floor(Math.random() * 999_999) + 1);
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
      setPaywallToast(getUi12(lang).raw.exportToast);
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
      setPaywallToast(getUi12(lang).raw.exportToast);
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
      if (regionFilter.startsWith("CC:")) params.set("country", regionFilter.slice(3));
      else if (regionFilter !== "ALL") params.set("region", regionFilter);
      if (trackFilter !== "ALL") params.set("track", trackFilter);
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

  const defaultScopeForLang = getDefaultRawScopeForLang(lang);
  const hasActiveFilter =
    selectedSchools.length > 0 ||
    trackFilter !== "ALL" ||
    regionFilter !== defaultScopeForLang ||
    activeAdvancedCount > 0;

  const homeScopeOption = useMemo(
    () =>
      COUNTRY_SCOPE_OPTIONS.find((o) => o.value === defaultScopeForLang) ||
      REGION_SCOPE_OPTIONS.find((o) => o.value === defaultScopeForLang) ||
      COUNTRY_SCOPE_OPTIONS[0],
    [defaultScopeForLang]
  );

  const visibleRows = passUnlocked ? records : records.slice(0, FREE_RAW_LIMIT);
  const remainingCount = Math.max(0, totalFiltered - visibleRows.length);
  const isPaywallGated = !passUnlocked && totalFiltered > FREE_RAW_LIMIT;
  const isKo = lang === "ko";
  const ui = getUi12(lang);
  const rui = {
    inclCount: (n: number) => `${n.toLocaleString()}${ui.common.records}`,
    allOffers: ui.raw.allOffers,
    multi2: ui.raw.offers2Plus,
    multi3: ui.raw.offers3Plus,
    multi4: ui.raw.offers4Plus,
    allYears: ui.raw.allYears,
    yearSuffix: isKo ? "학년도" : lang === "ja" ? "年度" : lang === "zh" ? "年" : "",
    year2022Below: ui.raw.yearEarlier,
    allTypes: ui.raw.allRounds,
    loungeArrow: ui.raw.loungeBtn,
    narrowPair: ui.raw.narrowBySchool,
    pairSampleSuffix: "Cross-Admit",
    countUnit: ui.common.records,
    allLabel: ui.common.all,
    choseLabel: ui.common.enrolled,
    vsStatsLink: ui.raw.vsStatsBtn,
    showingCount: (v: number, tot: number) => fmt12(ui.raw.showingOf, { v: v.toLocaleString(), tot: tot.toLocaleString() }),
    fastLoading: `· ${ui.common.loading}`,
    autoScrollHint: ui.raw.autoScrollNote,
    allShownHint: ui.raw.allShownNote,
    loadingMore: ui.common.loading,
    expandAllRem: (n: number) => fmt12(ui.raw.expandRemainingBtn, { rem: n.toLocaleString() }),
    loadBatch: (n: number) => fmt12(ui.raw.loadMoreBtn, { n }),
    generalRound: ui.common.regular,
    offersBadge: (n: number) => `${n}${ui.common.offers}`,
    gpaLabel: isKo ? "내신/GPA" : "GPA",
    detailTitle: ui.raw.viewFullRecord,
    finalEnrolled: `${ui.common.enrolled}:`,
    statsWord: "VS",
    detailBoardBtn: ui.raw.viewFullRecord,
    specActLabel: ui.raw.specAndAct,
    testLabel: ui.raw.testLabel,
    scholarLabel: ui.raw.aidLabel,
    scrollNextLoading: ui.common.loading,
    scrollNextIdle: (n: number) => `${ui.raw.autoScrollNote} (${n.toLocaleString()})`,
    allDoneMsg: (n: number) => fmt12(ui.raw.allDone, { tot: n.toLocaleString() }),
    backToTop: ui.common.backToTop,
    vsSnuSuffix: "vs SNU →",
  };

  return (
    <main className="max-w-[1640px] mx-auto px-3 sm:px-5 py-3 sm:py-4 space-y-3">
      <section className="nb-box bg-white overflow-visible">
        {/* Ultra-Clean Compact Header + 1-Tap Popular DB Toggle */}
        <div className="bg-[#18181B] text-white px-4 py-2.5 rounded-t-[10px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 bg-[#FDE047] text-[#111111] rounded-md px-2 py-0.5 text-[11px] font-black shrink-0">
              <Database className="w-3 h-3" />
              <span>RAW DB</span>
            </span>
            <h1 className="text-sm sm:text-base font-black tracking-tight truncate">
              {t.raw.title}
            </h1>
            <span className="rounded-md bg-white/10 border border-white/15 px-2 py-0.5 text-[11px] font-black tabular text-[#FDE047] shrink-0">
              {loading
                ? t.hero.loading
                : `${totalFiltered.toLocaleString()} / ${(summary?.total || totalFiltered).toLocaleString()}`}
            </span>

            {/* Popular DB vs All DB 1-Tap Mode Switcher */}
            <div className="inline-flex items-center rounded-lg bg-white/10 p-0.5 border border-white/15">
              <button
                type="button"
                onClick={() => setSortBy("popular")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition ${
                  sortBy === "popular"
                    ? "bg-[#FDE047] text-[#111111]"
                    : "text-stone-200 hover:text-white"
                }`}
              >
                <Flame className="w-3 h-3" />
                <span>{isKo ? "인기 DB" : "Popular DB"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSortBy("random");
                  setShuffleSeed(Math.floor(Math.random() * 999_999) + 1);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition ${
                  sortBy !== "popular"
                    ? "bg-white text-[#111111]"
                    : "text-stone-200 hover:text-white"
                }`}
              >
                <Shuffle className="w-3 h-3" />
                <span>{isKo ? "전체 랜덤" : "All Random"}</span>
              </button>
            </div>
          </div>

          {/* Single Compact Export / Share Menu */}
          <div ref={exportMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
              title={isKo ? "내보내기 및 링크 복사" : "Export & Share"}
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isKo ? "내보내기 · 공유" : lang === "ja" ? "出力・共有" : lang === "fr" ? "Exporter" : "Export"}
              </span>
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-48 rounded-xl border-2 border-[#18181B] bg-white text-[#111111] shadow-xl py-1 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyShareUrl();
                    setExportMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-bold hover:bg-stone-100 flex items-center gap-2 cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-stone-500" />}
                  <span>{copiedUrl ? t.raw.copiedLink : t.raw.copyLink}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    void handleExportCsv();
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-bold hover:bg-stone-100 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Download className="w-3.5 h-3.5 text-stone-500" />
                    <span>{t.raw.exportCsv}</span>
                  </span>
                  {!passUnlocked && <Lock className="w-3 h-3 text-amber-600" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    void handleExportJson();
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-bold hover:bg-stone-100 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <FileJson className="w-3.5 h-3.5 text-stone-500" />
                    <span>Export JSON</span>
                  </span>
                  {!passUnlocked && <Lock className="w-3 h-3 text-amber-600" />}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Clean 2-Row Workbench Bar (+ Collapsible Advanced Filters) */}
        <div className="p-3 bg-[#FAFAF9] border-b border-stone-200 space-y-2">
          {/* ROW 1: Country/Region Scope + School Autocomplete + Pro/Grad Track + Collapsible Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Language-First Country & Region Selector */}
            <div className="relative flex items-center shrink-0">
              <Globe2 className="w-3.5 h-3.5 absolute left-2.5 text-stone-500 pointer-events-none" />
              <select
                aria-label={isKo ? "국가 및 지역 선택" : "Country or Region"}
                value={regionFilter}
                onChange={(e) => {
                  userPickedScopeRef.current = true;
                  setRegionFilter(e.target.value);
                  setSelectedSchools([]);
                  setSingleRoleFilter("ALL");
                  setPairChoiceSide("ALL");
                  setExpandedRowId(null);
                }}
                className="rounded-xl border-2 border-[#18181B] bg-white pl-8 pr-7 py-1.5 text-xs font-black text-[#111111] cursor-pointer focus:outline-none max-w-[205px]"
              >
                <option value={homeScopeOption.value}>
                  {homeScopeOption.flag} {getScopeLabel(homeScopeOption, lang)}
                  {getScopeCount(homeScopeOption.value) > 0
                    ? ` (${getScopeCount(homeScopeOption.value).toLocaleString()})`
                    : ""}
                </option>
                <option value="ALL">
                  🌐 {isKo ? "전 세계 전체" : lang === "ja" ? "全世界" : lang === "fr" ? "Monde entier" : lang === "de" ? "Weltweit" : "Global All"}
                  {getScopeCount("ALL") > 0 ? ` (${getScopeCount("ALL").toLocaleString()})` : ""}
                </option>
                <optgroup label={isKo ? "국가별 DB" : lang === "ja" ? "国別" : lang === "fr" ? "Pays" : "Countries"}>
                  {COUNTRY_SCOPE_OPTIONS.filter((o) => o.value !== homeScopeOption.value).map((opt) => {
                    const cnt = getScopeCount(opt.value);
                    return (
                      <option key={opt.value} value={opt.value}>
                        {opt.flag} {getScopeLabel(opt, lang)}
                        {cnt > 0 ? ` (${cnt.toLocaleString()})` : ""}
                      </option>
                    );
                  })}
                </optgroup>
                <optgroup label={isKo ? "대륙·권역별" : lang === "ja" ? "地域別" : lang === "fr" ? "Régions" : "Regions"}>
                  {REGION_SCOPE_OPTIONS.filter((o) => o.value !== homeScopeOption.value).map((opt) => {
                    const cnt = getScopeCount(opt.value);
                    return (
                      <option key={opt.value} value={opt.value}>
                        {opt.flag} {getScopeLabel(opt, lang)}
                        {cnt > 0 ? ` (${cnt.toLocaleString()})` : ""}
                      </option>
                    );
                  })}
                </optgroup>
              </select>
            </div>

            {/* 2. Flexible School Picker (1 school = all records, 2+ = co-admitted!) */}
            <div ref={schoolPickerRef} className="relative flex-1 min-w-[220px]">
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border-2 border-stone-300 focus-within:border-[#18181B] bg-white px-2.5 py-1 transition">
                <Search className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                {selectedSchools.map((slug) => {
                  const meta = facetBySlug.get(slug);
                  return (
                    <span
                      key={slug}
                      className="inline-flex items-center gap-1 rounded-md bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-xs font-black"
                    >
                      {meta?.logoUrl && (
                        <span className="w-3.5 h-3.5 rounded bg-white p-[1px] inline-flex items-center justify-center shrink-0">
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
                        title="Remove"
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
                  className="flex-1 min-w-[130px] text-xs font-bold text-[#111111] placeholder:text-stone-400 focus:outline-none bg-transparent py-0.5"
                />
              </div>

              {/* Autocomplete Dropdown with Official University Logos */}
              {schoolDropdownOpen && schoolSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border-2 border-[#18181B] rounded-xl shadow-xl max-h-72 overflow-y-auto divide-y divide-stone-100">
                  <div className="px-3 py-1.5 bg-[#FAFAF9] text-[10px] font-black text-stone-500">
                    {selectedSchools.length === 0
                      ? isKo
                        ? "학교 선택 시 최종 등록 · 합격 · 대기(WL) · 불합격 기록이 모두 표시됩니다"
                        : "Shows all applicants who applied to this school (Enrolled, Admitted, WL & Rejected)"
                      : isKo
                      ? "추가 선택 시 선택한 대학들에 모두 합격·지원한 기록만 필터링됩니다"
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

            {/* 3. Compact Pro & Grad Track Selector (Replaces the 9 noisy colored pills!) */}
            <select
              aria-label={isKo ? "전문·대학원 트랙" : "Pro & Grad Track"}
              value={trackFilter}
              onChange={(e) => {
                const val = e.target.value as SpecialTrackKey | "ALL";
                setTrackFilter(val);
                if (val !== "ALL") {
                  userPickedScopeRef.current = true;
                  setRegionFilter("ALL");
                }
                setExpandedRowId(null);
              }}
              className={`rounded-xl border px-2.5 py-1.5 text-xs font-black cursor-pointer focus:outline-none shrink-0 ${
                trackFilter !== "ALL"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
              }`}
            >
              <option value="ALL">
                {pickLang(lang, {
                  ko: "트랙: 전체",
                  en: "Track: All",
                  zh: "类别: 全部",
                  ja: "トラック: すべて",
                  fr: "Filière: Toutes",
                  de: "Track: Alle",
                  es: "Área: Todas",
                  pt: "Área: Todas",
                })}
              </option>
              {visibleSpecialTracks.map((tr) => {
                const cnt = specialTrackCounts[tr.key] || 0;
                return (
                  <option key={tr.key} value={tr.key}>
                    {tr.icon} {pickLang(lang, tr.label)}
                    {cnt > 0 ? ` (${cnt.toLocaleString()})` : ""}
                  </option>
                );
              })}
            </select>

            {/* 4. Collapsible Advanced Filters Toggle */}
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                filtersOpen || activeAdvancedCount > 0
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:border-[#18181B]"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                {pickLang(lang, {
                  ko: "상세 필터",
                  en: "Filters",
                  ja: "詳細フィルター",
                  zh: "筛选",
                  fr: "Filtres",
                  de: "Filter",
                  es: "Filtros",
                  pt: "Filtros",
                })}
              </span>
              {activeAdvancedCount > 0 && (
                <span className="rounded-full bg-[#FDE047] text-[#111111] px-1.5 py-0 text-[10px] font-black tabular">
                  {activeAdvancedCount}
                </span>
              )}
              {filtersOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                title={t.raw.resetFilters}
                className="rounded-xl border border-stone-300 bg-white hover:bg-stone-100 px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.raw.resetFilters}</span>
              </button>
            )}
          </div>

          {/* ROW 2: Randomized Diverse Universities + 1 Randomly-Woven Specialty Track Chip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedSchools([]);
                setTrackFilter("ALL");
                setSingleRoleFilter("ALL");
                setPairChoiceSide("ALL");
                setExpandedRowId(null);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition whitespace-nowrap shrink-0 ${
                selectedSchools.length === 0 && trackFilter === "ALL"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
              }`}
            >
              {isKo ? "전체" : lang === "ja" ? "すべて" : lang === "fr" ? "Tous" : "All"}
            </button>

            {(() => {
              const items: Array<
                | { kind: "school"; chip: (typeof popularSchools)[number] }
                | { kind: "track"; tr: NonNullable<typeof featuredTrackChip>["track"] }
              > = popularSchools.map((chip) => ({ kind: "school", chip }));

              if (featuredTrackChip) {
                const pos = Math.min(featuredTrackChip.insertIndex, items.length);
                items.splice(pos, 0, { kind: "track", tr: featuredTrackChip.track });
              }

              return items.map((item) => {
                if (item.kind === "track") {
                  const tr = item.tr;
                  const active = trackFilter === tr.key;
                  return (
                    <button
                      key={`tr-${tr.key}`}
                      type="button"
                      onClick={() => {
                        setTrackFilter(active ? "ALL" : tr.key);
                        setExpandedRowId(null);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                          : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B] hover:bg-[#FEF9C3]"
                      }`}
                    >
                      <span>{tr.icon}</span>
                      <span>{pickLang(lang, tr.shortLabel)}</span>
                    </button>
                  );
                }

                const chip = item.chip;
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
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                        : "bg-white text-stone-700 border-stone-200 hover:border-[#18181B] hover:bg-[#FEF9C3]"
                    }`}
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
              });
            })()}

            <button
              type="button"
              onClick={() => setChipSeed((s) => s + Math.floor(Math.random() * 997) + 17)}
              title={isKo ? "다른 랜덤 대학 보기" : "Shuffle random universities"}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:bg-[#FEF9C3] hover:border-[#18181B] px-2 py-1 text-xs font-black text-stone-700 cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <Shuffle className="w-3 h-3" />
              <span>
                {pickLang(lang, {
                  ko: "랜덤",
                  en: "Shuffle",
                  ja: "ランダム",
                  zh: "换一批",
                  fr: "Aléatoire",
                  de: "Zufall",
                  es: "Aleatorio",
                  pt: "Aleatório",
                })}
              </span>
            </button>

            {activeTrackMeta?.vsPairHref && (
              <Link
                href={activeTrackMeta.vsPairHref}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] px-2.5 py-1 text-xs font-black text-[#111111] whitespace-nowrap shrink-0"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>{pickLang(lang, activeTrackMeta.shortLabel)} {rui.vsSnuSuffix}</span>
              </Link>
            )}
          </div>

          {/* COLLAPSIBLE ADVANCED FILTERS DRAWER (Hidden by default for crisp zero-clutter layout!) */}
          {filtersOpen && (
            <div className="pt-2.5 border-t border-stone-200/80 flex flex-wrap items-center gap-1.5">
              <select
                value={outcomeFilter}
                onChange={(e) =>
                  setOutcomeFilter(
                    e.target.value as
                      | "ALL"
                      | "ENROLLED"
                      | "ADMITTED"
                      | "HAS_WAITLIST"
                      | "HAS_APPLIED"
                      | "APPLIED_ONLY"
                      | "HAS_REJECTED"
                      | "REJECTED_ONLY"
                  )
                }
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="ALL">{ui.raw.allOutcomes}</option>
                <option value="ENROLLED">{ui.raw.outcomeEnrolled}</option>
                <option value="ADMITTED">{ui.raw.outcomeAdmitted}</option>
                <option value="HAS_WAITLIST">
                  {ui.raw.outcomeWaitlist} ({summary?.withWaitlisted?.toLocaleString() || "-"})
                </option>
                <option value="HAS_APPLIED">
                  📝 {localizeAppliedLabel(lang)} ({summary?.withApplied?.toLocaleString() || "-"})
                </option>
                <option value="APPLIED_ONLY">
                  📝 {isKo ? "지원만 확인(합격 미확정)" : `${localizeAppliedLabel(lang)} Only`}
                </option>
                <option value="HAS_REJECTED">
                  {ui.raw.outcomeRejected} ({summary?.withRejected?.toLocaleString() || "-"})
                </option>
                <option value="REJECTED_ONLY">{ui.raw.outcomeRejectedOnly}</option>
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
                <option value="ALL">{ui.raw.allMajors}</option>
                {majorFacets.map((m) => (
                  <option key={m.label} value={m.label}>
                    {m.label} ({m.count.toLocaleString()})
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.raw.searchPlaceholder}
                  className="rounded-lg border border-stone-300 bg-white pl-8 pr-3 py-1.5 text-xs font-bold w-48 focus:outline-none focus:border-[#18181B]"
                />
              </div>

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
            </div>
          )}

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
                    {ui.raw.appliedTotal}{" "}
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
                      {ui.raw.appliedTotal} ({singleSchoolStats.total.toLocaleString()})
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
                      ✓ {ui.common.enrolled} ({singleSchoolStats.enrolled.toLocaleString()})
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
                      ✓ {ui.common.admitted} ({singleSchoolStats.admittedTotal.toLocaleString()})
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
                      ⏳ {ui.common.waitlisted} ({singleSchoolStats.waitlisted.toLocaleString()})
                    </button>
                    {(singleSchoolStats.applied || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setSingleRoleFilter("APPLIED")}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                          singleRoleFilter === "APPLIED"
                            ? "bg-sky-600 text-white border-[#18181B]"
                            : "bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100"
                        }`}
                      >
                        📝 {localizeAppliedLabel(lang)} ({(singleSchoolStats.applied || 0).toLocaleString()})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSingleRoleFilter("REJECTED")}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-black cursor-pointer ${
                        singleRoleFilter === "REJECTED"
                          ? "bg-rose-600 text-white border-[#18181B]"
                          : "bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100"
                      }`}
                    >
                      ✕ {ui.common.rejected} ({singleSchoolStats.rejected.toLocaleString()})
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
                    ? `나머지 ${remainingCount.toLocaleString()}건 열기 (무료 입력 / 4,500원)`
                    : `Unlock ${remainingCount.toLocaleString()} more (Free w/ 1 Entry or $4.5)`}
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
            <button
              type="button"
              onClick={() => {
                setSortBy("random");
                setShuffleSeed(Math.floor(Math.random() * 999_999) + 1);
              }}
              className="inline-flex items-center gap-1 rounded border border-stone-300 bg-[#FAFAF9] hover:border-[#18181B] px-2 py-0.5 text-[11px] font-black text-stone-700 hover:text-[#111111] cursor-pointer transition"
              title={lang === "ko" ? "새로운 랜덤 순서로 다시 섞기" : "Shuffle rows"}
            >
              <Shuffle className="w-3 h-3" />
              <span>{lang === "ko" ? "다시 섞기" : "Shuffle"}</span>
            </button>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as
                    | "random"
                    | "popular"
                    | "rich"
                    | "latest"
                    | "year_desc"
                    | "year_asc"
                    | "offers_desc"
                    | "univ_asc"
                )
              }
              className="rounded border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-black text-stone-700"
            >
              <option value="random">
                {pickLang(lang, {
                  ko: "🔀 랜덤순",
                  en: "🔀 Random",
                  ja: "🔀 ランダム順",
                  zh: "🔀 随机排序",
                  es: "🔀 Aleatorio",
                  fr: "🔀 Aléatoire",
                  de: "🔀 Zufällig",
                  pt: "🔀 Aleatório",
                })}
              </option>
              <option value="popular">
                {pickLang(lang, {
                  ko: "🔥 인기 DB (좋아요·댓글·추천)",
                  en: "🔥 Popular DB (Likes & Comments)",
                  ja: "🔥 人気DB (いいね・コメント)",
                  zh: "🔥 热门库 (点赞与评论)",
                })}
              </option>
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
            <div className="lg:hidden divide-y divide-stone-200">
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
                          {row.admissionType && row.admissionType !== "-" ? localizeAdmissionType(row.admissionType, lang) : rui.generalRound}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-black tabular border ${
                            row.status === "불합격"
                              ? "bg-rose-100 text-rose-900 border-rose-300"
                              : row.status === "대기"
                              ? "bg-amber-100 text-amber-900 border-amber-300"
                              : row.status === "지원"
                              ? "bg-sky-100 text-sky-900 border-sky-300"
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
                            ? `✕ ${ui.common.rejected}`
                            : row.status === "대기"
                            ? `⏳ ${ui.common.waitlisted}`
                            : row.status === "지원"
                            ? `📝 ${localizeAppliedLabel(lang)}`
                            : row.offerCount >= 2
                            ? rui.offersBadge(row.offerCount)
                            : `✓ ${localizeStatus(row.status, lang)}`}
                        </span>
                      </div>
                      <Link
                        href={row.detailHref}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-black text-[#111111] shrink-0"
                      >
                        <span>{ui.common.detail}</span>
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

                    {/* Also Admitted / Waitlisted / Applied / Rejected Pills */}
                    {(row.alsoAdmitted.length > 0 ||
                      (row.waitlistedSchools && row.waitlistedSchools.length > 0) ||
                      (row.appliedSchools && row.appliedSchools.length > 0) ||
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
                        {(row.appliedSchools || []).slice(0, 3).map((ap) => (
                          <span
                            key={`m-${row.id}-apl-${ap.name}`}
                            className="inline-flex items-center rounded-md border border-sky-300 bg-sky-50 px-1.5 py-0.5 text-[10.5px] font-bold text-sky-900"
                          >
                            📝 {ap.shortName}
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

                    {/* Inline Engagement Row: Like + Comment Jump + Admin Pick */}
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1.5">
                        {row.isPopularPick && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#FDE047] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black text-[#111111]">
                            <Star className="w-2.5 h-2.5 fill-current" />
                            <span>{row.popularBadge || (isKo ? "인기" : "Hot")}</span>
                          </span>
                        )}
                        <LikeButton admissionId={row.id} initialLikes={row.likes || 0} compact />
                        <Link
                          href={`${row.detailHref}#comments`}
                          className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 hover:border-stone-400 px-2 py-0.5 text-[11px] font-black text-stone-600 tabular"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>{row.commentCount || 0}</span>
                        </Link>
                      </div>
                      {isAdmin && !adminHiddenIds[row.id] && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) =>
                              void handleAdminTogglePick(e, row.id, Boolean(adminPickedIds[row.id] ?? row.isPopularPick))
                            }
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-black cursor-pointer ${
                              (adminPickedIds[row.id] ?? row.isPopularPick)
                                ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                                : "bg-white text-stone-600 border-stone-300"
                            }`}
                          >
                            ⭐ {(adminPickedIds[row.id] ?? row.isPopularPick) ? "픽됨" : "픽"}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => void handleAdminHideRecord(e, row.id)}
                            className="rounded border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[10px] font-black text-rose-700 cursor-pointer"
                          >
                            숨김
                          </button>
                        </div>
                      )}
                    </div>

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

            {/* Desktop Full Table View (>= 1024px, 100% width, zero horizontal scroll) */}
            <div className="hidden lg:block overflow-hidden">
              <table className="w-full table-fixed text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[#FAFAF9] border-b-2 border-stone-200 text-[11px] font-black text-stone-600">
                <tr>
                  <th className="py-2.5 px-2 w-[3.5%] text-right">#</th>
                  <th className="py-2.5 px-2 w-[5%]">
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
                  <th className="py-2.5 px-2 w-[8%]">
                    {regionFilter === "US"
                      ? "ED / EA / RD"
                      : regionFilter === "KR"
                        ? lang === "ko"
                          ? "수시 · 정시"
                          : "Round"
                        : t.raw.colRound}
                  </th>
                  <th className="py-2.5 px-2 w-[7.5%]">
                    <button
                      type="button"
                      onClick={() => setSortBy("offers_desc")}
                      className="inline-flex items-center gap-0.5 hover:text-[#111111] cursor-pointer"
                    >
                      <span>#</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-2.5 w-[18%] text-[#111111]">
                    <button
                      type="button"
                      onClick={() => setSortBy("univ_asc")}
                      className="inline-flex items-center gap-0.5 hover:text-[#111111] cursor-pointer"
                    >
                      <span>{t.raw.colEnrolled}</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-2.5 w-[17%]">{t.raw.colAlso}</th>
                  <th className="py-2.5 px-2.5 w-[15%]">
                    {regionFilter === "US"
                      ? "GPA · SAT · AP"
                      : regionFilter === "KR"
                        ? lang === "ko"
                          ? "내신 · 수능"
                          : "CSAT · GPA"
                        : t.raw.colSpecs}
                  </th>
                  <th className="py-2.5 px-2.5 w-[22%]">{t.raw.colReview}</th>
                  <th className="py-2.5 px-1.5 w-[4%] text-center">+</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {visibleRows.map((row, idx) => {
                  const isExpanded = expandedRowId === row.id;
                  const formattedGpa = row.gpa
                    ? /^(내신|gpa|cgpa|ib|a-level|등급|평점)/i.test(row.gpa.trim())
                      ? row.gpa.trim()
                      : `${lang === "ko" ? "내신/GPA" : "GPA"} ${row.gpa.trim()}`
                    : null;
                  const specTags = [
                    formattedGpa,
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
                        <td className="py-3 px-2 align-top">
                          <span className="inline-block rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600 break-words max-w-full">
                            {row.admissionType && row.admissionType !== "-" ? row.admissionType : rui.generalRound}
                          </span>
                        </td>
                        <td className="py-3 px-2 align-top">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-black tabular border break-words max-w-full ${
                              row.status === "불합격"
                                ? "bg-rose-100 text-rose-900 border-rose-300"
                                : row.status === "대기"
                                ? "bg-amber-100 text-amber-900 border-amber-300"
                                : row.status === "지원"
                                ? "bg-sky-100 text-sky-900 border-sky-300"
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
                              ? `✕ ${ui.common.rejected}`
                              : row.status === "대기"
                              ? `⏳ ${ui.common.waitlisted}`
                              : row.status === "지원"
                              ? `📝 ${localizeAppliedLabel(lang)}`
                              : row.offerCount >= 2
                              ? rui.offersBadge(row.offerCount)
                              : `✓ ${localizeStatus(row.status, lang)}`}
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
                                title={row.registeredUniversity}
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
                          (row.appliedSchools && row.appliedSchools.length > 0) ||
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
                              {(row.appliedSchools || []).slice(0, 3).map((ap) => (
                                <button
                                  key={`${row.id}-apl-${ap.name}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (ap.slug) setSingleSchoolFilter(ap.slug);
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-bold transition cursor-pointer ${
                                    ap.slug && selectedSchools.includes(ap.slug)
                                      ? "bg-sky-300 border-[#18181B] text-[#111111] font-black"
                                      : "bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900"
                                  }`}
                                  title={`${ap.name} (${localizeAppliedLabel(lang)})`}
                                >
                                  <span>📝 {ap.shortName}</span>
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
                        <td className="py-2.5 px-2.5 align-top">
                          <div className="flex flex-wrap gap-1 min-w-0">
                            {specTags.map((sp, i) => (
                              <span
                                key={i}
                                className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900 break-words max-w-full"
                              >
                                {sp}
                              </span>
                            ))}
                            {row.scholarship && (
                              <span className="rounded bg-lime-100 border border-lime-300 px-1.5 py-0.5 text-[11px] font-bold text-lime-900 break-words max-w-full">
                                {row.scholarship}
                              </span>
                            )}
                            {specTags.length === 0 && !row.scholarship && (
                              <span className="text-[11px] text-stone-400">-</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2.5 align-top text-stone-700 text-[13.5px] font-medium leading-relaxed space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {row.isPopularPick && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#FDE047] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black text-[#111111]">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                <span>{row.popularBadge || (isKo ? "인기" : "Hot")}</span>
                              </span>
                            )}
                            <LikeButton admissionId={row.id} initialLikes={row.likes || 0} compact />
                            <Link
                              href={`${row.detailHref}#comments`}
                              className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 hover:border-stone-400 px-2 py-0.5 text-[11px] font-black text-stone-600 tabular"
                              title={isKo ? "댓글 보기 · 작성" : "View & post comments"}
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>{row.commentCount || 0}</span>
                            </Link>
                            {isAdmin && !adminHiddenIds[row.id] && (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    void handleAdminTogglePick(e, row.id, Boolean(adminPickedIds[row.id] ?? row.isPopularPick))
                                  }
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-black cursor-pointer ${
                                    (adminPickedIds[row.id] ?? row.isPopularPick)
                                      ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                                      : "bg-white text-stone-600 border-stone-300 hover:border-[#18181B]"
                                  }`}
                                  title="어드민 인기 DB 픽 토글"
                                >
                                  ⭐ {(adminPickedIds[row.id] ?? row.isPopularPick) ? "픽됨" : "픽"}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => void handleAdminHideRecord(e, row.id)}
                                  className="rounded border border-rose-300 bg-rose-50 hover:bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-700 inline-flex items-center gap-0.5 cursor-pointer"
                                  title="어드민 즉시 숨김"
                                >
                                  <EyeOff className="w-2.5 h-2.5" />
                                </button>
                              </>
                            )}
                          </div>
                          <div className={`[overflow-wrap:anywhere] ${expandAllReviews ? "whitespace-pre-line" : "line-clamp-3"}`}>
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

                      {/* Inline Engagement Row: Like + Comment Jump + Admin Pick */}
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1.5">
                        {row.isPopularPick && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#FDE047] border border-[#18181B] px-1.5 py-0.5 text-[10px] font-black text-[#111111]">
                            <Star className="w-2.5 h-2.5 fill-current" />
                            <span>{row.popularBadge || (isKo ? "인기" : "Hot")}</span>
                          </span>
                        )}
                        <LikeButton admissionId={row.id} initialLikes={row.likes || 0} compact />
                        <Link
                          href={`${row.detailHref}#comments`}
                          className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 hover:border-stone-400 px-2 py-0.5 text-[11px] font-black text-stone-600 tabular"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>{row.commentCount || 0}</span>
                        </Link>
                      </div>
                      {isAdmin && !adminHiddenIds[row.id] && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) =>
                              void handleAdminTogglePick(e, row.id, Boolean(adminPickedIds[row.id] ?? row.isPopularPick))
                            }
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-black cursor-pointer ${
                              (adminPickedIds[row.id] ?? row.isPopularPick)
                                ? "bg-[#FDE047] text-[#111111] border-[#18181B]"
                                : "bg-white text-stone-600 border-stone-300"
                            }`}
                          >
                            ⭐ {(adminPickedIds[row.id] ?? row.isPopularPick) ? "픽됨" : "픽"}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => void handleAdminHideRecord(e, row.id)}
                            className="rounded border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[10px] font-black text-rose-700 cursor-pointer"
                          >
                            숨김
                          </button>
                        </div>
                      )}
                    </div>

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

            {/* Auto-Infinite-Scroll Sentinel OR Value-First Blur Teaser + 1-Click Polar Paywall */}
            <div ref={sentinelRef} className="bg-[#FAFAF9] border-t border-stone-200">
              {isPaywallGated ? (
                <div className="relative">
                  {/* Real Blurred Teaser Rows peeking right behind the paywall (Blind / Glassdoor style) */}
                  {records.slice(FREE_RAW_LIMIT, FREE_RAW_LIMIT + 3).length > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none blur-[4.5px] opacity-65 divide-y divide-stone-200 bg-white px-4"
                    >
                      {records.slice(FREE_RAW_LIMIT, FREE_RAW_LIMIT + 3).map((teaser) => (
                        <div
                          key={`blur-${teaser.id}`}
                          className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono font-bold text-stone-500">{teaser.year}</span>
                            <span className="font-black text-[#111111]">{teaser.registeredUniversity}</span>
                            <span className="text-stone-600 font-bold">{teaser.major}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {teaser.gpa && (
                              <span className="rounded bg-sky-50 px-2 py-0.5 font-bold text-sky-900">
                                {teaser.gpa}
                              </span>
                            )}
                            {teaser.testScore && (
                              <span className="rounded bg-sky-50 px-2 py-0.5 font-bold text-sky-900">
                                {teaser.testScore}
                              </span>
                            )}
                            <span className="text-stone-500 truncate max-w-[220px]">
                              {teaser.review || "합격자 스펙 및 최종 선택 사유 원문"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="px-4 py-6 -mt-10 relative z-10 bg-gradient-to-t from-[#FAFAF9] via-[#FAFAF9]/95 to-transparent pt-12">
                    <SoftBlurPaywallCard
                      source="raw"
                      lockedCount={remainingCount}
                      totalCount={totalFiltered}
                      toastMessage={paywallToast}
                    />
                  </div>
                </div>
              ) : remainingCount > 0 ? (
                <div className="px-4 py-6 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-stone-500 text-center">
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
                <div className="px-4 py-6 text-xs font-black text-stone-500 text-center">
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
