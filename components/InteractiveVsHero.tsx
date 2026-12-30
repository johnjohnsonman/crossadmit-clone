"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  BarChart3,
  FilePlus2,
  Building2,
  Database,
  ChevronDown,
  ChevronUp,
  BadgeCheck,
  ExternalLink,
  Shuffle,
  Loader2,
} from "lucide-react";
import { useApp } from "./AppContext";
import { useRouteLang } from "./usePageEffectiveLang";
import { I18N, formatUniversityName, formatShortLabel } from "@/lib/i18n";
import { getUi12, localizeAdmissionType } from "@/lib/locales12";
import { pickLang } from "@/lib/siteTranslations";
import UniversityEmblem from "./UniversityEmblem";
import UniversityAutocomplete, { type AutocompleteUniversity } from "./UniversityAutocomplete";
import { VsAnimatedBar, useAnimatedPct } from "./VsAnimatedBar";
import type { Lang, LocalizedText, WorldRegion } from "@/lib/types";
import type { HomeRegion } from "@/app/api/geo/route";

interface VsStatsResult {
  leftPct: number;
  rightPct: number;
  choseLeft: number;
  choseRight: number;
  totalAdmitted: number;
  ciMargin: string;
  dataSource: "curated" | "direct" | "none" | "estimated";
  matchedComparisonId: string | null;
}

interface RawPairRow {
  id: string;
  detailHref?: string;
  year?: number | null;
  admissionType?: string;
  registeredUniversity: string;
  registeredNameLocalized?: LocalizedText;
  registeredRegion?: WorldRegion;
  registeredLogoUrl?: string;
  registeredSlug?: string;
  registeredMajor: string;
  admittedUniversities: string[];
  admittedDetails?: Array<{
    name: LocalizedText;
    displayName: string;
    shortName: string;
    slug?: string;
    major?: string;
    region?: WorldRegion;
    logoUrl?: string;
  }>;
  review?: string;
  quote?: string;
  specs?: {
    gpa?: string;
    testScore?: string;
    extracurricular?: string;
    scholarship?: string;
  };
  verified?: boolean;
  date?: string;
  choiceSide?: "LEFT" | "RIGHT" | "OTHER";
}

function getDefaultPair(lang: Lang): [string, string] {
  if (lang === "ko") return ["ajou", "inha"];
  if (lang === "zh") return ["zju", "ustc"];
  if (lang === "ja") return ["doshisha", "ritsumeikan"];
  if (lang === "hi") return ["bits-pilani", "iiit-hyderabad"];
  if (lang === "de") return ["tum", "rwth-aachen"];
  if (lang === "fr") return ["sciences-po", "sorbonne"];
  if (lang === "pt") return ["ufmg", "ufrgs"];
  if (lang === "es") return ["uc-chile", "uchile"];
  return ["ucsb", "ucsd"];
}

function getQuickPresets(lang: Lang): Array<{ label: string; left: string; right: string }> {
  if (lang === "zh") {
    return [
      { label: "浙大 vs 中科大", left: "zju", right: "ustc" },
      { label: "港大 vs 港中文", left: "hku", right: "cuhk" },
      { label: "昆山杜克 vs 上纽大", left: "duke-kunshan", right: "nyu-shanghai" },
      { label: "台大 vs 清华(台湾)", left: "ntu-tw", right: "nthu-tw" },
      { label: "同志社 vs 立命馆", left: "doshisha", right: "ritsumeikan" },
      { label: "普渡 vs UIUC", left: "purdue", right: "uiuc" },
      { label: "UCSB vs UCSD", left: "ucsb", right: "ucsd" },
      { label: "爱丁堡 vs 曼彻斯特", left: "edinburgh", right: "manchester" },
    ];
  }
  if (lang === "ja") {
    return [
      { label: "同志社 vs 立命館", left: "doshisha", right: "ritsumeikan" },
      { label: "明治 vs 青山学院", left: "meiji", right: "aoyama" },
      { label: "明治 vs 立教", left: "meiji", right: "rikkyo" },
      { label: "中央 vs 法政", left: "chuo", right: "hosei" },
      { label: "日本大学 vs 東洋大学", left: "nihon-u", right: "toyo-jp" },
      { label: "近畿大学 vs 龍谷大学", left: "kindai", right: "ryukoku-u" },
      { label: "千葉大 vs 筑波大", left: "chiba", right: "tsukuba" },
      { label: "武蔵美 vs 多摩美", left: "musabi", right: "tamabi" },
    ];
  }
  if (lang === "hi") {
    return [
      { label: "BITS Pilani vs IIIT-H", left: "bits-pilani", right: "iiit-hyderabad" },
      { label: "BITS Pilani vs NIT Trichy", left: "bits-pilani", right: "nit-trichy" },
      { label: "IIIT-H vs IIT Roorkee", left: "iiit-hyderabad", right: "iit-roorkee" },
      { label: "Delhi Univ vs Ashoka", left: "delhi-univ", right: "ashoka" },
      { label: "Purdue vs UIUC", left: "purdue", right: "uiuc" },
      { label: "UCSB vs UCSD", left: "ucsb", right: "ucsd" },
      { label: "Manchester vs Warwick", left: "manchester", right: "warwick" },
      { label: "UNSW vs USyd", left: "unsw", right: "usyd" },
    ];
  }
  if (lang === "pt") {
    return [
      { label: "UFMG vs UFRGS", left: "ufmg", right: "ufrgs" },
      { label: "UFRJ vs PUC-Rio", left: "ufrj", right: "puc-rio" },
      { label: "USP vs UNICAMP", left: "usp", right: "unicamp" },
      { label: "USP vs FGV", left: "usp", right: "fgv" },
      { label: "USP vs ITA", left: "usp", right: "ita-br" },
      { label: "UC Chile vs U. de Chile", left: "uc-chile", right: "uchile" },
      { label: "UCSB vs UCSD", left: "ucsb", right: "ucsd" },
      { label: "Purdue vs UIUC", left: "purdue", right: "uiuc" },
    ];
  }
  if (lang === "es") {
    return [
      { label: "UC Chile vs U. de Chile", left: "uc-chile", right: "uchile" },
      { label: "UNAM vs IPN", left: "unam", right: "ipn-mx" },
      { label: "ITAM vs Tec de Monterrey", left: "itam", right: "tec-monterrey" },
      { label: "UBA vs ITBA", left: "uba", right: "itba-ar" },
      { label: "Uniandes vs UNAL", left: "uniandes", right: "unal" },
      { label: "PUCP vs UNMSM", left: "pucp", right: "unmsm-pe" },
      { label: "UCM vs UPF (España)", left: "ucm-spain", right: "upf" },
      { label: "ESADE vs IE", left: "esade", right: "ie-university" },
    ];
  }
  if (lang === "de" || lang === "fr") {
    return [
      { label: "TU Berlin vs TU Dresden", left: "tu-berlin", right: "tu-dresden" },
      { label: "KIT vs Stuttgart", left: "kit", right: "stuttgart" },
      { label: "RWTH Aachen vs TU Delft", left: "rwth-aachen", right: "tu-delft" },
      { label: "Heidelberg vs LMU Munich", left: "heidelberg", right: "lmu-munich" },
      { label: "Leiden vs Utrecht", left: "leiden", right: "utrecht" },
      { label: "Ghent vs KU Leuven", left: "ghent", right: "ku-leuven" },
      { label: "Lund vs Uppsala", left: "lund", right: "uppsala" },
      { label: "Bristol vs Durham", left: "bristol", right: "durham" },
    ];
  }
  if (lang === "ko") {
    return [
      { label: "아주대 vs 인하대", left: "ajou", right: "inha" },
      { label: "동아대 vs 부경대", left: "donga", right: "pknu" },
      { label: "명지대 vs 상명대", left: "myongji", right: "sangmyung" },
      { label: "인천대 vs 경기대", left: "inu", right: "kyonggi" },
      { label: "강남대 vs 수원대", left: "kangnam-u", right: "suwon-u" },
      { label: "백석대 vs 한남대", left: "baekseok", right: "hannam" },
      { label: "동양미래 vs 인하공전", left: "dongyang", right: "inhatc" },
      { label: "전남대 vs 충남대", left: "jnu", right: "cnu-daejeon" },
    ];
  }
  return [
    { label: "UCSB vs UCSD", left: "ucsb", right: "ucsd" },
    { label: "Purdue vs UIUC", left: "purdue", right: "uiuc" },
    { label: "BU vs Northeastern", left: "bu", right: "northeastern" },
    { label: "Ohio State vs Penn State", left: "ohio-state", right: "penn-state" },
    { label: "UCI vs UCSB", left: "uci", right: "ucsb" },
    { label: "UNC vs UVA", left: "unc", right: "uva" },
    { label: "Bristol vs Durham", left: "bristol", right: "durham" },
    { label: "Doshisha vs Ritsumeikan", left: "doshisha", right: "ritsumeikan" },
  ];
}

function getRegionDefaultPair(region: HomeRegion | undefined, lang: Lang): [string, string] {
  if (region === "US") return ["ucsb", "ucsd"];
  if (region === "JP") return ["doshisha", "ritsumeikan"];
  if (region === "KR") return ["ajou", "inha"];
  if (region === "CA") return ["ubc", "mcgill"];
  if (region === "EU") return ["manchester", "warwick"];
  if (region === "UK") return ["bristol", "durham"];
  if (region === "CN") return ["zju", "ustc"];
  if (region === "IN") return ["bits-pilani", "iiit-hyderabad"];
  if (region === "LATAM") return lang === "es" ? ["uc-chile", "uchile"] : ["ufmg", "ufrgs"];
  if (region === "MEA") return ["koc", "metu"];
  if (region === "ASIA") return ["unimelb", "usyd"];
  return getDefaultPair(lang);
}

// Egalitarian rotating pool: relatable mid-tier, regional, state & specialized universities with solid real sample data (n >= 18)
function getRotatingHotPool(region: HomeRegion | undefined, lang: Lang): Array<[string, string]> {
  if (region === "KR" || ((!region || region === "ALL") && lang === "ko")) {
    return [
      ["ajou", "inha"],
      ["donga", "pknu"],
      ["myongji", "sangmyung"],
      ["inu", "kyonggi"],
      ["dongyang", "inhatc"],
      ["kangnam-u", "suwon-u"],
      ["baekseok", "hannam"],
      ["deu", "donga"],
      ["kookmin", "soongsil"],
      ["gachon", "ajou"],
      ["soongsil", "sejong"],
      ["jnu", "cnu-daejeon"],
      ["pnu", "knu"],
      ["seoultech", "soongsil"],
      ["sejong", "dankook"],
      ["dima", "seoularts"],
      ["chungkang", "kaywon"],
      ["chosun", "wku"],
      ["hoseo", "sch"],
      ["suwon-u", "yongin-u"],
      ["baekseok", "sunmoon"],
      ["daegu-u", "kmu"],
      ["kwangwoon", "soongsil"],
      ["kookmin", "seoultech"],
      ["cbnu", "cnu-daejeon"],
      ["gachon", "inha"],
    ];
  }
  if (region === "US" || ((!region || region === "ALL") && lang === "en")) {
    return [
      ["ucsb", "ucsd"],
      ["purdue", "uiuc"],
      ["bu", "northeastern"],
      ["uci", "ucsb"],
      ["ohio-state", "penn-state"],
      ["uc-davis", "ucsb"],
      ["unc", "uva"],
      ["fsu", "ufl"],
      ["ncsu", "vt"],
      ["cal-poly-slo", "uci"],
      ["umich", "ut-austin"],
      ["gatech", "uiuc"],
      ["nyu", "bu"],
      ["boston-college", "georgetown"],
      ["emory", "washu"],
      ["nyu", "usc"],
    ];
  }
  if (region === "JP" || ((!region || region === "ALL") && lang === "ja")) {
    return [
      ["doshisha", "ritsumeikan"],
      ["aoyama", "meiji"],
      ["kansai", "kwansei"],
      ["meiji", "rikkyo"],
      ["chuo", "hosei"],
      ["nihon-u", "toyo-jp"],
      ["kindai", "ryukoku-u"],
      ["komazawa-u", "senshu-u"],
      ["chiba", "tsukuba"],
      ["chiba", "ynu"],
      ["musabi", "tamabi"],
      ["kobe", "osaka"],
      ["kyushu", "nagoya"],
      ["hokkaido", "tohoku"],
    ];
  }
  if (region === "EU" || region === "UK") {
    return [
      ["edinburgh", "manchester"],
      ["manchester", "warwick"],
      ["bristol", "durham"],
      ["bath", "warwick"],
      ["birmingham", "leeds"],
      ["lancaster", "york-uk"],
      ["rwth-aachen", "tu-delft"],
      ["lund", "uppsala"],
      ["ghent", "ku-leuven"],
      ["erasmus", "uva-nl"],
      ["leiden", "utrecht"],
      ["tu-berlin", "tu-dresden"],
      ["ucm-spain", "upf"],
      ["aalto", "kth"],
    ];
  }
  const regionPresets = getRegionQuickPresets(region, lang);
  return regionPresets.map((p) => [p.left, p.right] as [string, string]);
}

function pickNextRotatingPair(
  region: HomeRegion | undefined,
  lang: Lang,
  validSlugs: Set<string>,
  excludePair?: [string, string]
): [string, string] {
  const rawPool = getRotatingHotPool(region, lang);
  const validPool = rawPool.filter(
    ([l, r]) => l !== r && validSlugs.has(l) && validSlugs.has(r)
  );
  if (validPool.length === 0) return getRegionDefaultPair(region, lang);

  const poolKey = `crossadmit_vs_rot_v2:${region || "ALL"}:${lang}`;
  try {
    const stored = window.localStorage.getItem(poolKey);
    let idx: number;
    if (stored === null) {
      idx = Math.floor(Math.random() * validPool.length);
    } else {
      const parsed = Number.parseInt(stored, 10);
      idx = Number.isFinite(parsed) ? (parsed + 1) % validPool.length : 0;
    }

    // Avoid repeating the currently displayed pair
    if (
      excludePair &&
      validPool.length > 1 &&
      ((validPool[idx][0] === excludePair[0] && validPool[idx][1] === excludePair[1]) ||
        (validPool[idx][0] === excludePair[1] && validPool[idx][1] === excludePair[0]))
    ) {
      idx = (idx + 1) % validPool.length;
    }

    window.localStorage.setItem(poolKey, String(idx));
    return validPool[idx];
  } catch {
    const fallbackPool = excludePair
      ? validPool.filter(
          ([l, r]) =>
            !(l === excludePair[0] && r === excludePair[1]) &&
            !(l === excludePair[1] && r === excludePair[0])
        )
      : validPool;
    const pool = fallbackPool.length > 0 ? fallbackPool : validPool;
    return pool[Math.floor(Math.random() * pool.length)];
  }
}

function getRegionQuickPresets(
  region: HomeRegion | undefined,
  lang: Lang
): Array<{ label: string; left: string; right: string }> {
  if (region === "US") {
    return [
      { label: "UCSB vs UCSD", left: "ucsb", right: "ucsd" },
      { label: "Purdue vs UIUC", left: "purdue", right: "uiuc" },
      { label: "BU vs Northeastern", left: "bu", right: "northeastern" },
      { label: "Ohio State vs Penn State", left: "ohio-state", right: "penn-state" },
      { label: "UCI vs UCSB", left: "uci", right: "ucsb" },
      { label: "UNC vs UVA", left: "unc", right: "uva" },
      { label: "FSU vs UFL", left: "fsu", right: "ufl" },
      { label: "Cal Poly SLO vs UCI", left: "cal-poly-slo", right: "uci" },
    ];
  }
  if (region === "UK") {
    return [
      { label: "Bristol vs Durham", left: "bristol", right: "durham" },
      { label: "Manchester vs Warwick", left: "manchester", right: "warwick" },
      { label: "Edinburgh vs Manchester", left: "edinburgh", right: "manchester" },
      { label: "Bath vs Warwick", left: "bath", right: "warwick" },
      { label: "Birmingham vs Leeds", left: "birmingham", right: "leeds" },
      { label: "Lancaster vs York", left: "lancaster", right: "york-uk" },
    ];
  }
  if (region === "JP") {
    return [
      { label: lang === "ja" ? "同志社 vs 立命館" : lang === "ko" ? "도시샤 vs 리쓰메이칸" : "Doshisha vs Ritsumeikan", left: "doshisha", right: "ritsumeikan" },
      { label: lang === "ja" ? "明治 vs 青山学院" : lang === "ko" ? "메이지 vs 아오야마" : "Meiji vs Aoyama", left: "meiji", right: "aoyama" },
      { label: lang === "ja" ? "明治 vs 立教" : lang === "ko" ? "메이지 vs 릿쿄" : "Meiji vs Rikkyo", left: "meiji", right: "rikkyo" },
      { label: lang === "ja" ? "中央 vs 法政" : lang === "ko" ? "주오 vs 호세이" : "Chuo vs Hosei", left: "chuo", right: "hosei" },
      { label: lang === "ja" ? "日本大 vs 東洋大" : lang === "ko" ? "니혼대 vs 도요대" : "Nihon vs Toyo", left: "nihon-u", right: "toyo-jp" },
      { label: lang === "ja" ? "千葉大 vs 筑波大" : lang === "ko" ? "치바대 vs 쓰쿠바대" : "Chiba vs Tsukuba", left: "chiba", right: "tsukuba" },
    ];
  }
  if (region === "CN") {
    return [
      { label: lang === "zh" ? "浙大 vs 中科大" : lang === "ko" ? "저장대 vs 중과대" : "ZJU vs USTC", left: "zju", right: "ustc" },
      { label: lang === "ko" ? "홍콩대 vs 홍콩중문대" : "HKU vs CUHK", left: "hku", right: "cuhk" },
      { label: lang === "ko" ? "홍콩대 vs 홍콩과기대" : "HKU vs HKUST", left: "hku", right: "hkust" },
      { label: lang === "zh" ? "昆山杜克 vs 上纽大" : "Duke Kunshan vs NYU Shanghai", left: "duke-kunshan", right: "nyu-shanghai" },
      { label: lang === "ko" ? "대만대 vs 대만청화대" : "NTU vs NTHU Taiwan", left: "ntu-tw", right: "nthu-tw" },
    ];
  }
  if (region === "IN") {
    return [
      { label: "BITS Pilani vs IIIT Hyderabad", left: "bits-pilani", right: "iiit-hyderabad" },
      { label: "BITS Pilani vs NIT Trichy", left: "bits-pilani", right: "nit-trichy" },
      { label: "IIIT-H vs IIT Roorkee", left: "iiit-hyderabad", right: "iit-roorkee" },
      { label: "Delhi Univ vs Ashoka", left: "delhi-univ", right: "ashoka" },
    ];
  }
  if (region === "LATAM") {
    return [
      { label: "UFMG vs UFRGS", left: "ufmg", right: "ufrgs" },
      { label: "UFRJ vs PUC-Rio", left: "ufrj", right: "puc-rio" },
      { label: "UC Chile vs UChile", left: "uc-chile", right: "uchile" },
      { label: "ITAM vs Tec de Monterrey", left: "itam", right: "tec-monterrey" },
      { label: "Uniandes vs UNAL", left: "uniandes", right: "unal" },
      { label: "PUCP vs UNMSM", left: "pucp", right: "unmsm-pe" },
      { label: "UBA vs ITBA", left: "uba", right: "itba-ar" },
    ];
  }
  if (region === "MEA") {
    return [
      { label: "Koç vs METU", left: "koc", right: "metu" },
      { label: "NYU Abu Dhabi vs Khalifa", left: "nyu-abudhabi", right: "khalifa" },
      { label: "KFUPM vs KSU", left: "kfupm", right: "ksu-sa" },
      { label: "Technion vs Tel Aviv", left: "technion", right: "tel-aviv" },
      { label: "UCT vs Wits", left: "uct", right: "wits" },
    ];
  }
  if (region === "ASIA") {
    return [
      { label: "UNSW vs USyd", left: "unsw", right: "usyd" },
      { label: "Melbourne vs Sydney", left: "unimelb", right: "usyd" },
      { label: "UI vs ITB (Indonesia)", left: "ui-id", right: "itb-id" },
      { label: "Chula vs Mahidol", left: "chula", right: "mahidol" },
      { label: "NTU vs NTHU Taiwan", left: "ntu-tw", right: "nthu-tw" },
      { label: "HKUST vs NTU SG", left: "hkust", right: "ntu-sg" },
    ];
  }
  if (region === "CA") {
    return [
      { label: "UBC vs McGill", left: "ubc", right: "mcgill" },
      { label: "UBC vs Waterloo", left: "ubc", right: "waterloo" },
      { label: "McMaster vs Waterloo", left: "mcmaster", right: "waterloo" },
      { label: "McMaster vs UofT", left: "mcmaster", right: "utoronto" },
      { label: "McGill vs McMaster", left: "mcgill", right: "mcmaster" },
    ];
  }
  if (region === "EU") {
    return [
      { label: "Manchester vs Warwick", left: "manchester", right: "warwick" },
      { label: "Bristol vs Durham", left: "bristol", right: "durham" },
      { label: "RWTH Aachen vs TU Delft", left: "rwth-aachen", right: "tu-delft" },
      { label: "Lund vs Uppsala", left: "lund", right: "uppsala" },
      { label: "Ghent vs KU Leuven", left: "ghent", right: "ku-leuven" },
      { label: "Leiden vs Utrecht", left: "leiden", right: "utrecht" },
    ];
  }
  if (region === "KR") {
    return [
      { label: "아주대 vs 인하대", left: "ajou", right: "inha" },
      { label: "동아대 vs 부경대", left: "donga", right: "pknu" },
      { label: "명지대 vs 상명대", left: "myongji", right: "sangmyung" },
      { label: "인천대 vs 경기대", left: "inu", right: "kyonggi" },
      { label: "강남대 vs 수원대", left: "kangnam-u", right: "suwon-u" },
      { label: "백석대 vs 한남대", left: "baekseok", right: "hannam" },
      { label: "동양미래 vs 인하공전", left: "dongyang", right: "inhatc" },
      { label: "청강대 vs 계원예대", left: "chungkang", right: "kaywon" },
    ];
  }
  return getQuickPresets(lang);
}

export default function InteractiveVsHero({
  universities,
  initialComparisons,
  compact = false,
  hideInlineRaw = false,
  externalPair,
  selectedRegion,
}: {
  universities: AutocompleteUniversity[];
  initialComparisons?: Array<{
    id: string;
    slug1?: string;
    slug2?: string;
    percentage1: number;
    percentage2: number;
    choseUniversity1?: number;
    choseUniversity2?: number;
    totalAdmitted: number;
    ciMargin?: string;
  }>;
  compact?: boolean;
  hideInlineRaw?: boolean;
  externalPair?: { left: string; right: string; nonce: number } | null;
  selectedRegion?: HomeRegion;
}) {
  const { langChangeNonce, verifiedOnly } = useApp();
  const lang = useRouteLang();
  const t = I18N[lang] || I18N.en;
  const validSlugs = useMemo(() => new Set(universities.map((u) => u.slug)), [universities]);
  const [leftSlug, setLeftSlug] = useState<string>(() => getRegionDefaultPair(selectedRegion, lang)[0]);
  const [rightSlug, setRightSlug] = useState<string>(() => getRegionDefaultPair(selectedRegion, lang)[1]);
  const [pairInitialized, setPairInitialized] = useState<boolean>(false);
  const prevLangNonceRef = useRef<number>(langChangeNonce);
  const prevRegionRef = useRef<HomeRegion | undefined>(selectedRegion);

  const initialMatch = useMemo(() => {
    const [dLeft, dRight] = getRegionDefaultPair(selectedRegion, lang);
    if (!initialComparisons || initialComparisons.length === 0) return null;
    const matched = initialComparisons.find(
      (c) =>
        (c.slug1 === dLeft && c.slug2 === dRight) ||
        (c.slug1 === dRight && c.slug2 === dLeft)
    );
    if (!matched || (matched.totalAdmitted || 0) <= 0) return null;
    const directOrder = matched.slug1 === dLeft;
    const leftPct = directOrder ? matched.percentage1 : matched.percentage2;
    const rightPct = directOrder ? matched.percentage2 : matched.percentage1;
    const total = matched.totalAdmitted || 0;
    const choseLeft =
      typeof matched.choseUniversity1 === "number" && typeof matched.choseUniversity2 === "number"
        ? directOrder
          ? matched.choseUniversity1
          : matched.choseUniversity2
        : Math.round((total * leftPct) / 100);
    const choseRight =
      typeof matched.choseUniversity1 === "number" && typeof matched.choseUniversity2 === "number"
        ? directOrder
          ? matched.choseUniversity2
          : matched.choseUniversity1
        : Math.max(0, total - choseLeft);
    return {
      leftPct,
      rightPct,
      choseLeft,
      choseRight,
      totalAdmitted: total,
      ciMargin: matched.ciMargin || "±5.0%",
      dataSource: "curated" as const,
      matchedComparisonId: matched.id,
    };
  }, [initialComparisons, selectedRegion, lang]);

  const [stats, setStats] = useState<VsStatsResult>(
    () =>
      initialMatch || {
        leftPct: 50.0,
        rightPct: 50.0,
        choseLeft: 0,
        choseRight: 0,
        totalAdmitted: 0,
        ciMargin: "±5.0%",
        dataSource: "curated",
        matchedComparisonId: null,
      }
  );
  const [pairRows, setPairRows] = useState<RawPairRow[]>([]);
  const [totalPairCount, setTotalPairCount] = useState<number>(0);
  const [rawPageHref, setRawPageHref] = useState<string | null>(null);
  const [resolvedMeta, setResolvedMeta] = useState<{
    left: AutocompleteUniversity;
    right: AutocompleteUniversity;
  } | null>(null);
  const [previewFilter, setPreviewFilter] = useState<"ALL" | "LEFT" | "RIGHT">("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(!initialMatch);
  const [hasInstantMatch, setHasInstantMatch] = useState<boolean>(Boolean(initialMatch));

  // Restore exact pair from URL (?left=...&right=... OR ?u1=...&u2=...) or browser Back;
  // on fresh visits/reloads without explicit query params, rotate through curated hot matchups!
  useEffect(() => {
    if (typeof window === "undefined") {
      setPairInitialized(true);
      return;
    }
    let restoredLeft: string | null = null;
    let restoredRight: string | null = null;
    try {
      const sp = new URLSearchParams(window.location.search);
      const qLeft = (sp.get("left") || sp.get("u1"))?.trim();
      const qRight = (sp.get("right") || sp.get("u2"))?.trim();
      const isSlugLike = (s?: string | null): s is string =>
        Boolean(s && /^[a-z0-9][a-z0-9-]{0,80}$/i.test(s));
      const [dLeft, dRight] = getRegionDefaultPair(selectedRegion, lang);
      if (isSlugLike(qLeft) && isSlugLike(qRight) && qLeft !== qRight) {
        restoredLeft = qLeft;
        restoredRight = qRight;
      } else if (isSlugLike(qLeft)) {
        restoredLeft = qLeft;
        const fallbackRight = dRight !== qLeft ? dRight : dLeft !== qLeft ? dLeft : qLeft === "harvard" ? "stanford" : "harvard";
        restoredRight = fallbackRight;
      } else if (isSlugLike(qRight)) {
        const fallbackLeft = dLeft !== qRight ? dLeft : dRight !== qRight ? dRight : qRight === "stanford" ? "harvard" : "stanford";
        restoredLeft = fallbackLeft;
        restoredRight = qRight;
      } else {
        // Only restore from sessionStorage on browser Back/Forward so returning from Full Breakdown keeps the user's matchup!
        const navEntry = window.performance?.getEntriesByType?.("navigation")?.[0] as
          | PerformanceNavigationTiming
          | undefined;
        const isBackForward = navEntry?.type === "back_forward";
        if (isBackForward) {
          const key = `crossadmit_vs_pair:${window.location.pathname}`;
          const raw = window.sessionStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw) as { left?: string; right?: string };
            if (
              isSlugLike(parsed.left) &&
              isSlugLike(parsed.right) &&
              parsed.left !== parsed.right
            ) {
              restoredLeft = parsed.left;
              restoredRight = parsed.right;
            }
          }
        }
      }
    } catch {
      // ignore storage errors
    }

    if (restoredLeft && restoredRight) {
      setLeftSlug(restoredLeft);
      setRightSlug(restoredRight);
    } else {
      const [rotLeft, rotRight] = pickNextRotatingPair(selectedRegion, lang, validSlugs);
      setLeftSlug(rotLeft);
      setRightSlug(rotRight);
    }
    prevLangNonceRef.current = langChangeNonce;
    prevRegionRef.current = selectedRegion;
    setPairInitialized(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only switch to a region/language hot pair when user ACTIVELY switches region or language after mount
  // (Uses langChangeNonce so initial localStorage hydration on Back navigation NEVER overwrites the restored pair!)
  useEffect(() => {
    if (!pairInitialized) return;
    if (prevLangNonceRef.current === langChangeNonce && prevRegionRef.current === selectedRegion) return;
    prevLangNonceRef.current = langChangeNonce;
    prevRegionRef.current = selectedRegion;
    const [rotLeft, rotRight] = pickNextRotatingPair(selectedRegion, lang, validSlugs);
    setLeftSlug(rotLeft);
    setRightSlug(rotRight);
  }, [lang, langChangeNonce, selectedRegion, pairInitialized, validSlugs]);

  // Persist current VS pair into sessionStorage + URL (?left=...&right=... on /vs) so Back from Full Breakdown restores it!
  useEffect(() => {
    if (!pairInitialized || typeof window === "undefined") return;
    if (!leftSlug || !rightSlug || leftSlug === rightSlug) return;
    try {
      const path = window.location.pathname;
      window.sessionStorage.setItem(
        `crossadmit_vs_pair:${path}`,
        JSON.stringify({ left: leftSlug, right: rightSlug })
      );
      if (path === "/vs") {
        const url = new URL(window.location.href);
        if (url.searchParams.get("left") !== leftSlug || url.searchParams.get("right") !== rightSlug) {
          url.searchParams.set("left", leftSlug);
          url.searchParams.set("right", rightSlug);
          window.history.replaceState(window.history.state, "", url.pathname + url.search);
        }
      }
    } catch {
      // ignore history/storage errors
    }
  }, [leftSlug, rightSlug, pairInitialized]);

  useEffect(() => {
    if (externalPair && externalPair.left && externalPair.right && externalPair.left !== externalPair.right) {
      setLeftSlug(externalPair.left);
      setRightSlug(externalPair.right);
    }
  }, [externalPair]);

  useEffect(() => {
    if (!pairInitialized || !leftSlug || !rightSlug || leftSlug === rightSlug) return;
    const controller = new AbortController();

    // Immediately clear stale rows from the previous pair so mismatched rows NEVER show under a new VS title!
    setPairRows([]);
    setTotalPairCount(0);
    setRawPageHref(null);
    setPreviewFilter("ALL");
    setExpandedId(null);
    setLoading(true);

    // Instant 0ms stat hydration from SSR comparisons when an exact match exists
    let instantMatched = false;
    if (!verifiedOnly && initialComparisons && initialComparisons.length > 0) {
      const matched = initialComparisons.find(
        (c) =>
          (c.slug1 === leftSlug && c.slug2 === rightSlug) ||
          (c.slug1 === rightSlug && c.slug2 === leftSlug)
      );
      if (matched && (matched.totalAdmitted || 0) > 0) {
        const directOrder = matched.slug1 === leftSlug;
        const leftPct = directOrder ? matched.percentage1 : matched.percentage2;
        const rightPct = directOrder ? matched.percentage2 : matched.percentage1;
        const total = matched.totalAdmitted || 0;
        const choseLeft =
          typeof matched.choseUniversity1 === "number" && typeof matched.choseUniversity2 === "number"
            ? directOrder
              ? matched.choseUniversity1
              : matched.choseUniversity2
            : Math.round((total * leftPct) / 100);
        const choseRight =
          typeof matched.choseUniversity1 === "number" && typeof matched.choseUniversity2 === "number"
            ? directOrder
              ? matched.choseUniversity2
              : matched.choseUniversity1
            : Math.max(0, total - choseLeft);
        setStats({
          leftPct,
          rightPct,
          choseLeft,
          choseRight,
          totalAdmitted: total,
          ciMargin: matched.ciMargin || "±5.0%",
          dataSource: "curated",
          matchedComparisonId: matched.id,
        });
        instantMatched = true;
      }
    }
    setHasInstantMatch(instantMatched);
    if (!instantMatched) {
      setStats({
        leftPct: 0,
        rightPct: 0,
        choseLeft: 0,
        choseRight: 0,
        totalAdmitted: 0,
        ciMargin: "",
        dataSource: "none",
        matchedComparisonId: null,
      });
    }

    fetch(
      `/api/vs?left=${encodeURIComponent(leftSlug)}&right=${encodeURIComponent(rightSlug)}&verified=${
        verifiedOnly ? "true" : "false"
      }`,
      { signal: controller.signal }
    )
      .then((r) => r.json())
      .then((json) => {
        if (controller.signal.aborted) return;
        if (json.success) {
          if (json.left && json.right) {
            setResolvedMeta({
              left: {
                slug: json.left.slug,
                name: json.left.name,
                shortName: json.left.shortName,
                country: json.left.country,
                countryCode: json.left.countryCode,
                city: json.left.city,
                color: json.left.color,
                logoUrl: json.left.logoUrl,
                yieldRate: json.left.yieldRate,
              },
              right: {
                slug: json.right.slug,
                name: json.right.name,
                shortName: json.right.shortName,
                country: json.right.country,
                countryCode: json.right.countryCode,
                city: json.right.city,
                color: json.right.color,
                logoUrl: json.right.logoUrl,
                yieldRate: json.right.yieldRate,
              },
            });
          }
          if (json.stats) setStats(json.stats);
          const rows: RawPairRow[] = Array.isArray(json.pairSubmissions) ? json.pairSubmissions : [];
          setPairRows(rows);
          setTotalPairCount(json.totalPairSubmissionsCount ?? rows.length);
          setRawPageHref(json.rawPageHref || null);
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          console.error("[InteractiveVsHero] /api/vs fetch failed:", err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [leftSlug, rightSlug, verifiedOnly, initialComparisons, pairInitialized]);

  // Never silently substitute universities[0] ("med") when the requested slug hasn't hydrated yet!
  const leftUni =
    universities.find((u) => u.slug === leftSlug) ||
    (resolvedMeta?.left.slug === leftSlug ? resolvedMeta.left : null) ||
    (!loading ? universities[0] : null);
  const rightUni =
    universities.find((u) => u.slug === rightSlug) ||
    (resolvedMeta?.right.slug === rightSlug ? resolvedMeta.right : null) ||
    (!loading ? universities[1] : null);

  const previewCounts = useMemo(() => {
    let l = 0;
    let r = 0;
    if (!leftUni || !rightUni) return { left: 0, right: 0 };
    for (const row of pairRows) {
      if (row.choiceSide === "LEFT") l++;
      else if (row.choiceSide === "RIGHT") r++;
      else if (row.registeredSlug === leftUni.slug || row.registeredUniversity === leftUni.name.ko) l++;
      else if (row.registeredSlug === rightUni.slug || row.registeredUniversity === rightUni.name.ko) r++;
    }
    return { left: l, right: r };
  }, [pairRows, leftUni, rightUni]);

  const filteredPreview = useMemo(() => {
    if (!leftUni || !rightUni) return [];
    return pairRows.filter((row) => {
      const isLeft =
        row.choiceSide === "LEFT" ||
        (!row.choiceSide &&
          (row.registeredSlug === leftUni.slug || row.registeredUniversity === leftUni.name.ko));
      const isRight =
        row.choiceSide === "RIGHT" ||
        (!row.choiceSide &&
          (row.registeredSlug === rightUni.slug || row.registeredUniversity === rightUni.name.ko));
      if (previewFilter === "LEFT") return isLeft;
      if (previewFilter === "RIGHT") return isRight;
      return true;
    });
  }, [pairRows, previewFilter, leftUni, rightUni]);

  const handleSwap = () => {
    setLeftSlug(rightSlug);
    setRightSlug(leftSlug);
  };

  const handleSpinHotVs = () => {
    const [nextLeft, nextRight] = pickNextRotatingPair(selectedRegion, lang, validSlugs, [
      leftSlug,
      rightSlug,
    ]);
    setLeftSlug(nextLeft);
    setRightSlug(nextRight);
  };

  const showAnalyzing = (!pairInitialized && !hasInstantMatch) || (loading && !hasInstantMatch);
  const hasRealData =
    !showAnalyzing &&
    stats.totalAdmitted > 0 &&
    stats.dataSource !== "none" &&
    stats.dataSource !== "estimated";
  const animActive = Boolean(leftUni && rightUni && hasRealData);
  const animKey = `${leftSlug}-vs-${rightSlug}-${stats.totalAdmitted}`;
  const animLeftPct = useAnimatedPct(stats.leftPct, animKey, animActive);
  const animRightPct = useAnimatedPct(stats.rightPct, animKey, animActive);

  const analyzingShort = pickLang(lang, {
    ko: "분석 중...",
    en: "Analyzing...",
    ja: "分析中...",
    zh: "分析中...",
    es: "Analizando...",
    fr: "Analyse...",
    de: "Analyse...",
    pt: "Analisando...",
    vi: "Đang phân tích...",
    id: "Menganalisis...",
    th: "กำลังวิเคราะห์...",
    hi: "विश्लेषण जारी...",
  });
  const analyzingLong = pickLang(lang, {
    ko: "실측 복수합격 데이터 분석 중...",
    en: "Analyzing live cross-admit data...",
    ja: "実測W合格データを分析中...",
    zh: "正在分析真实双录取数据...",
    es: "Analizando datos reales de doble admisión...",
    fr: "Analyse des données réelles en cours...",
    de: "Echte Cross-Admit-Daten werden analysiert...",
    pt: "Analisando dados reais de dupla aprovação...",
    vi: "Đang phân tích dữ liệu trúng tuyển thực tế...",
    id: "Menganalisis data penerimaan nyata...",
    th: "กำลังวิเคราะห์ข้อมูลการเลือกจริง...",
    hi: "वास्तविक क्रॉस-एडमिट डेटा विश्लेषण जारी...",
  });

  if (!leftUni || !rightUni) {
    return (
      <section className="nb-box bg-white p-12 text-center text-sm font-bold text-stone-500">
        {t.hero.loadingHero}
      </section>
    );
  }

  const pairUrl = `/vs/${encodeURIComponent(leftUni.slug)}-vs-${encodeURIComponent(rightUni.slug)}`;
  const ui = getUi12(lang);
  const noDataLabel = ui.common.noData;
  const leftWins = hasRealData && stats.leftPct >= stats.rightPct;
  const leftDisplayName = formatUniversityName(leftUni.name, lang, leftUni.countryCode);
  const rightDisplayName = formatUniversityName(rightUni.name, lang, rightUni.countryCode);
  const leftShortDisplay = formatShortLabel(leftUni.shortName, lang);
  const rightShortDisplay = formatShortLabel(rightUni.shortName, lang);
  const realCount = Math.max(7054, universities.length - 5);
  const presets = getRegionQuickPresets(selectedRegion, lang);

  return (
    <section
      className={`nb-box bg-white ${
        compact ? "p-5 sm:p-7 space-y-6 h-full flex flex-col justify-between" : "p-6 sm:p-10 space-y-8"
      }`}
    >
      {/* Clean Focused Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block bg-[#FDE047] border border-[#18181B] rounded-md px-2.5 py-0.5 text-xs font-black">
              CROSS-ADMIT VS · {t.hero.countriesLabel} {realCount.toLocaleString()}{t.hero.universitiesLabel}
            </span>
            <Link
              href="/tier"
              className="inline-block bg-[#18181B] text-[#A3E635] hover:bg-stone-800 rounded-md px-2.5 py-0.5 text-xs font-black transition"
            >
              {t.hero.tierLink}
            </Link>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {t.hero.headline}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-stone-600 leading-relaxed max-w-2xl">
            <strong className="text-[#111111] bg-[#FEF9C3] px-1.5 py-0.5 rounded">
              {t.hero.subHighlight}
            </strong>
            {t.hero.subMid}
            <strong className="text-[#111111]">{t.hero.subStrong}</strong>
            {t.hero.subAfter}
          </p>
        </div>
        <div className="text-xs sm:text-sm font-bold text-stone-600 bg-stone-100 border border-stone-200 rounded-lg px-3.5 py-2 tabular self-start shrink-0 inline-flex items-center gap-1.5">
          {showAnalyzing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500 shrink-0" />
              <span>{analyzingLong}</span>
            </>
          ) : !hasRealData ? (
            `${ui.common.noData} (n=0)`
          ) : (
            `${t.hero.samplePrefix} n=${stats.totalAdmitted.toLocaleString()} · 95% CI ${stats.ciMargin}`
          )}
        </div>
      </div>

      {/* Spacious Centered Logo vs Logo Stage */}
      <div className="grid grid-cols-1 md:grid-cols-11 gap-6 items-center">
        {/* LEFT UNIVERSITY */}
        <div className="md:col-span-5 bg-[#FAFAF9] border border-stone-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
          <UniversityEmblem
            shortName={leftShortDisplay}
            color={leftUni.color}
            logoUrl={leftUni.logoUrl}
            countryCode={leftUni.countryCode}
            size="xl"
          />

          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              {leftDisplayName}
            </h2>
            <div className="text-xs font-semibold text-stone-500">
              {leftUni.city}, {leftUni.country}
            </div>
          </div>

          {showAnalyzing ? (
            <div className="min-h-[54px] sm:min-h-[60px] flex items-center justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-black text-stone-600 animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin text-amber-500 shrink-0" />
                <span>{analyzingShort}</span>
              </span>
            </div>
          ) : (
            <div
              className={`${hasRealData ? "text-5xl sm:text-6xl" : "text-2xl sm:text-3xl py-2"} font-black tracking-tight tabular leading-none`}
              style={{ color: hasRealData ? (leftWins ? leftUni.color : "#71717A") : "#A1A1AA" }}
            >
              {hasRealData ? `${animLeftPct.toFixed(1)}%` : noDataLabel}
            </div>
          )}

          <div className="w-full pt-2 space-y-1.5 text-left">
            <UniversityAutocomplete
              universities={universities}
              selectedSlug={leftUni.slug}
              excludeSlug={rightUni.slug}
              fallbackLabel={leftDisplayName}
              onSelect={(u) => setLeftSlug(u.slug)}
              placeholder={t.hero.searchLeft}
            />
            {!["med", "dent", "pharm", "oriental", "vet"].includes(leftUni.slug) && (
              <div className="flex justify-end">
                <Link
                  href={`/univ/${leftUni.slug}`}
                  className="text-xs font-bold text-stone-500 hover:text-[#111111] inline-flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{leftDisplayName} {t.hero.loungeSuffix}</span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* CENTER VS + SWAP + SPIN HOT */}
        <div className="md:col-span-1 flex md:flex-col items-center justify-center gap-2.5">
          <div className="w-14 h-14 rounded-full bg-[#18181B] text-[#FDE047] flex items-center justify-center font-black text-lg shadow-md">
            VS
          </div>
          <button
            type="button"
            onClick={handleSwap}
            className="border border-stone-300 hover:border-[#18181B] bg-white rounded-lg px-3 py-1.5 text-xs font-bold text-stone-700 hover:text-[#111111] inline-flex items-center gap-1 cursor-pointer transition"
            title={t.hero.swapTitle}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span className="md:hidden">{t.hero.swapLabel}</span>
          </button>
          <button
            type="button"
            onClick={handleSpinHotVs}
            className="border border-[#18181B] bg-[#FEF9C3] hover:bg-[#FDE047] rounded-lg px-3 py-1.5 text-xs font-black text-[#111111] inline-flex items-center gap-1 cursor-pointer transition"
            title={ui.vs.nextHotVs}
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span className="md:hidden">{ui.vs.nextHotVs}</span>
          </button>
        </div>

        {/* RIGHT UNIVERSITY */}
        <div className="md:col-span-5 bg-[#FAFAF9] border border-stone-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-4">
          <UniversityEmblem
            shortName={rightShortDisplay}
            color={rightUni.color}
            logoUrl={rightUni.logoUrl}
            countryCode={rightUni.countryCode}
            size="xl"
          />

          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black tracking-tight">
              {rightDisplayName}
            </h2>
            <div className="text-xs font-semibold text-stone-500">
              {rightUni.city}, {rightUni.country}
            </div>
          </div>

          {showAnalyzing ? (
            <div className="min-h-[54px] sm:min-h-[60px] flex items-center justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-black text-stone-600 animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin text-amber-500 shrink-0" />
                <span>{analyzingShort}</span>
              </span>
            </div>
          ) : (
            <div
              className={`${hasRealData ? "text-5xl sm:text-6xl" : "text-2xl sm:text-3xl py-2"} font-black tracking-tight tabular leading-none`}
              style={{ color: hasRealData ? (!leftWins ? rightUni.color : "#71717A") : "#A1A1AA" }}
            >
              {hasRealData ? `${animRightPct.toFixed(1)}%` : noDataLabel}
            </div>
          )}

          <div className="w-full pt-2 space-y-1.5 text-left">
            <UniversityAutocomplete
              universities={universities}
              selectedSlug={rightUni.slug}
              excludeSlug={leftUni.slug}
              fallbackLabel={rightDisplayName}
              onSelect={(u) => setRightSlug(u.slug)}
              placeholder={t.hero.searchRight}
            />
            {!["med", "dent", "pharm", "oriental", "vet"].includes(rightUni.slug) && (
              <div className="flex justify-end">
                <Link
                  href={`/univ/${rightUni.slug}`}
                  className="text-xs font-bold text-stone-500 hover:text-[#111111] inline-flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{rightDisplayName} {t.hero.loungeSuffix}</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sleek Animated Split Bar */}
      <div className="space-y-4">
        {showAnalyzing ? (
          <div className="h-11 rounded-xl border-2 border-[#18181B] bg-stone-100 flex items-center justify-center gap-2 text-xs sm:text-sm font-black text-stone-600 overflow-hidden animate-pulse">
            <Loader2 className="w-4 h-4 animate-spin text-amber-500 shrink-0" />
            <span>{analyzingLong}</span>
          </div>
        ) : hasRealData ? (
          <VsAnimatedBar
            leftPct={stats.leftPct}
            rightPct={stats.rightPct}
            leftColor={leftUni.color}
            rightColor={rightUni.color}
            leftLabel={`${leftDisplayName} ${animLeftPct.toFixed(1)}%`}
            rightLabel={`${animRightPct.toFixed(1)}% ${rightDisplayName}`}
            animKey={animKey}
          />
        ) : (
          <div className="h-11 rounded-xl border-2 border-[#18181B] bg-stone-100 flex text-sm font-black tabular overflow-hidden">
            <div className="w-full flex items-center justify-center text-xs sm:text-sm font-bold text-stone-500 px-3 text-center">
              {ui.common.noData}
            </div>
          </div>
        )}

        {/* Clean Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleSpinHotVs}
              className="rounded-lg px-3 py-1.5 text-xs font-black cursor-pointer transition border border-[#18181B] bg-[#FDE047] hover:bg-[#FACC15] text-[#111111] inline-flex items-center gap-1"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{ui.vs.nextHotVs}</span>
            </button>
            {presets.map((p) => {
              const active = leftUni.slug === p.left && rightUni.slug === p.right;
              return (
                <button
                  key={`${p.left}-${p.right}`}
                  type="button"
                  onClick={() => {
                    setLeftSlug(p.left);
                    setRightSlug(p.right);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition border ${
                    active
                      ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                      : "bg-stone-100 hover:bg-[#FEF9C3] text-stone-700 border-stone-200"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`${pairUrl}#raw-data`}
              className="nb-btn bg-[#18181B] text-[#FDE047] px-5 py-2.5 text-sm font-black inline-flex items-center gap-1.5"
            >
              <BarChart3 className="w-4 h-4" />
              <span>{t.hero.detailRawCta}</span>
            </Link>
            <Link
              href={`/go?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(
                rightUni.slug
              )}`}
              className="nb-btn bg-[#A3E635] text-[#111111] px-4 py-2.5 text-sm font-black inline-flex items-center gap-1.5"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>{t.hero.logChoiceCta}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Immediate Raw Selection Dataset Preview right underneath VS (hidden on clean Homepage hero) */}
      {!hideInlineRaw && (
      <div className="border-t-2 border-stone-200 pt-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-black text-[#111111]">
              <Database className="w-4 h-4 text-stone-700" />
              <span>
                {leftDisplayName} vs {rightDisplayName} · {t.hero.rawSectionSuffix}
              </span>
            </span>
            <span className="rounded-md bg-stone-100 border border-stone-300 px-2 py-0.5 text-xs font-black tabular text-stone-700">
              {loading ? t.hero.loading : `${totalPairCount.toLocaleString()} ${t.hero.countSuffix}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewFilter("ALL")}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                previewFilter === "ALL"
                  ? "bg-[#18181B] text-[#FDE047] border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
              }`}
            >
              {t.hero.filterAll} ({pairRows.length})
            </button>
            <button
              type="button"
              onClick={() => setPreviewFilter("LEFT")}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                previewFilter === "LEFT"
                  ? "text-white border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
              }`}
              style={previewFilter === "LEFT" ? { backgroundColor: leftUni.color } : undefined}
            >
              {leftShortDisplay} {t.hero.filterChoose} ({previewCounts.left})
            </button>
            <button
              type="button"
              onClick={() => setPreviewFilter("RIGHT")}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition ${
                previewFilter === "RIGHT"
                  ? "text-white border-[#18181B]"
                  : "bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
              }`}
              style={previewFilter === "RIGHT" ? { backgroundColor: rightUni.color } : undefined}
            >
              {rightShortDisplay} {t.hero.filterChoose} ({previewCounts.right})
            </button>
            <Link
              href={
                rawPageHref ||
                `/raw?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(rightUni.slug)}`
              }
              className="rounded-lg border border-[#18181B] bg-[#FDE047] hover:bg-[#FEF08A] px-3 py-1 text-xs font-black text-[#111111] transition"
            >
              {t.hero.viewThisPair}
            </Link>
            <Link
              href="/raw"
              className="rounded-lg border border-stone-300 bg-white hover:bg-stone-100 px-3 py-1 text-xs font-bold text-stone-700 transition"
            >
              {t.hero.allRawLink}
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 overflow-hidden bg-white">
          {loading && pairRows.length === 0 ? (
            <div className="p-6 text-center text-xs font-bold text-stone-500">
              {t.hero.loadingRows}
            </div>
          ) : filteredPreview.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <div className="text-xs sm:text-sm font-bold text-stone-600">
                {pairRows.length === 0 ? t.hero.emptyPair : t.hero.emptyFilter}
              </div>
              {pairRows.length === 0 && (
                <Link
                  href={`/crossadmit/register?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(
                    rightUni.slug
                  )}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#18181B] bg-[#A3E635] px-3 py-1.5 text-xs font-black text-[#111111]"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>{t.hero.firstLogCta}</span>
                </Link>
              )}
            </div>
          ) : (
            <div className={`transition-opacity ${loading ? "opacity-50" : ""}`}>
              {/* Mobile Zero-Horizontal-Scroll Preview Cards (< 768px) */}
              <div className="lg:hidden divide-y divide-stone-200">
                {filteredPreview.slice(0, 6).map((row) => {
                  const isLeftChoice =
                    row.choiceSide === "LEFT" ||
                    (!row.choiceSide &&
                      (row.registeredSlug === leftUni.slug || row.registeredUniversity === leftUni.name.ko));
                  const isRightChoice =
                    row.choiceSide === "RIGHT" ||
                    (!row.choiceSide &&
                      (row.registeredSlug === rightUni.slug || row.registeredUniversity === rightUni.name.ko));
                  const choiceColor = isLeftChoice
                    ? leftUni.color
                    : isRightChoice
                    ? rightUni.color
                    : "#18181B";
                  const enrolledDisplay = row.registeredNameLocalized
                    ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                    : row.registeredUniversity;
                  const others =
                    row.admittedDetails && row.admittedDetails.length > 0
                      ? row.admittedDetails
                          .filter((d) => d.slug !== row.registeredSlug && d.displayName !== row.registeredUniversity)
                          .map((d) => {
                            const label = formatUniversityName(d.name, lang, d.region) || d.shortName;
                            return d.major ? `${label} · ${d.major}` : label;
                          })
                      : (row.admittedUniversities || []).filter((u) => u !== row.registeredUniversity);
                  const specParts = [row.specs?.gpa, row.specs?.testScore, row.specs?.scholarship].filter(Boolean);
                  const fullReview = row.review || row.quote || "";
                  const isExpanded = expandedId === row.id;

                  return (
                    <article
                      key={`m-hero-${row.id}`}
                      onClick={() => setExpandedId(isExpanded ? null : row.id)}
                      className={`p-3.5 space-y-2 cursor-pointer transition ${
                        isExpanded ? "bg-[#FEFCE8]" : "bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs font-black text-stone-800 tabular">
                            {row.year ? `${row.year}` : "-"}
                          </span>
                          <span className="rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700">
                            {row.admissionType && row.admissionType !== "-" ? localizeAdmissionType(row.admissionType, lang) : t.hero.regularRound}
                          </span>
                        </div>
                        {row.detailHref && (
                          <Link
                            href={row.detailHref}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-black text-[#111111] shrink-0"
                          >
                            <span>{t.hero.viewDetailBtn}</span>
                          </Link>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {row.registeredLogoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={row.registeredLogoUrl}
                            alt={enrolledDisplay}
                            loading="lazy"
                            className="w-6 h-6 object-contain shrink-0"
                          />
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: choiceColor }}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-black text-[#111111] flex items-center gap-1 flex-wrap break-words">
                            <span>{enrolledDisplay}</span>
                            {row.verified && <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                          </div>
                          <div className="text-xs font-semibold text-stone-500 break-words">
                            {row.registeredMajor || t.hero.undeclared}
                          </div>
                        </div>
                      </div>

                      {others.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[11px] font-black text-stone-400 mr-0.5">{t.hero.alsoAdmittedLabel}</span>
                          {others.slice(0, 3).map((u) => (
                            <span
                              key={u}
                              className="rounded bg-stone-50 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700"
                            >
                              {u}
                            </span>
                          ))}
                          {others.length > 3 && (
                            <span className="text-[11px] font-bold text-stone-400">+{others.length - 3}</span>
                          )}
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

                      <p
                        className={`text-xs sm:text-[13px] text-stone-700 font-medium leading-relaxed break-words ${
                          isExpanded ? "" : "line-clamp-2"
                        }`}
                      >
                        {fullReview || t.hero.defaultReview}
                      </p>
                    </article>
                  );
                })}
              </div>

              {/* Desktop Table (>= 1024px, 100% width, zero horizontal scroll) */}
              <div className="hidden lg:block overflow-hidden">
              <table className="w-full table-fixed text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAFAF9] border-b border-stone-200 text-[11px] font-black text-stone-500">
                    <th className="py-2.5 px-2.5 w-[6%]">{t.hero.colYear}</th>
                    <th className="py-2.5 px-2.5 w-[10%]">{t.hero.colRound}</th>
                    <th className="py-2.5 px-2.5 w-[21%]">{t.hero.colEnrolled}</th>
                    <th className="py-2.5 px-2.5 w-[17%]">{t.hero.colAlso}</th>
                    <th className="py-2.5 px-2.5 w-[16%]">{t.hero.colSpecs}</th>
                    <th className="py-2.5 px-2.5 w-[26%]">{t.hero.colReview}</th>
                    <th className="py-2.5 px-1.5 w-[4%]" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {filteredPreview.slice(0, 6).map((row) => {
                    const isLeftChoice =
                      row.choiceSide === "LEFT" ||
                      (!row.choiceSide &&
                        (row.registeredSlug === leftUni.slug || row.registeredUniversity === leftUni.name.ko));
                    const isRightChoice =
                      row.choiceSide === "RIGHT" ||
                      (!row.choiceSide &&
                        (row.registeredSlug === rightUni.slug || row.registeredUniversity === rightUni.name.ko));
                    const choiceColor = isLeftChoice
                      ? leftUni.color
                      : isRightChoice
                      ? rightUni.color
                      : "#18181B";
                    const enrolledDisplay = row.registeredNameLocalized
                      ? formatUniversityName(row.registeredNameLocalized, lang, row.registeredRegion)
                      : row.registeredUniversity;
                    const others =
                      row.admittedDetails && row.admittedDetails.length > 0
                        ? row.admittedDetails
                            .filter((d) => d.slug !== row.registeredSlug && d.displayName !== row.registeredUniversity)
                            .map((d) => {
                              const label = formatUniversityName(d.name, lang, d.region) || d.shortName;
                              return d.major ? `${label} · ${d.major}` : label;
                            })
                        : (row.admittedUniversities || []).filter((u) => u !== row.registeredUniversity);
                    const specParts = [
                      row.specs?.gpa,
                      row.specs?.testScore,
                      row.specs?.scholarship,
                    ].filter(Boolean);
                    const fullReview = row.review || row.quote || "";
                    const isExpanded = expandedId === row.id;

                    return (
                      <Fragment key={row.id}>
                        <tr
                          onClick={() => setExpandedId(isExpanded ? null : row.id)}
                          className={`cursor-pointer transition ${
                            isExpanded ? "bg-[#FEFCE8]" : "hover:bg-stone-50"
                          }`}
                        >
                          <td className="py-2.5 px-3 font-black tabular text-stone-700 align-top">
                            {row.year ? `${row.year}` : "-"}
                          </td>
                          <td className="py-2.5 px-2.5 align-top">
                            <span className="inline-block rounded bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-700 break-words max-w-full">
                              {row.admissionType && row.admissionType !== "-" ? localizeAdmissionType(row.admissionType, lang) : t.hero.regularRound}
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 align-top">
                            <div className="flex items-start gap-1.5 min-w-0">
                              {row.registeredLogoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={row.registeredLogoUrl}
                                  alt={enrolledDisplay}
                                  loading="lazy"
                                  className="w-4 h-4 object-contain mt-0.5 shrink-0"
                                />
                              ) : (
                                <span
                                  className="mt-1 w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: choiceColor }}
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="font-black text-[#111111] flex items-center gap-1 flex-wrap break-words">
                                  <span className="break-words">{enrolledDisplay}</span>
                                  {row.verified && (
                                    <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  )}
                                </div>
                                <div className="text-[11px] font-semibold text-stone-500 break-words">
                                  {row.registeredMajor || t.hero.undeclared}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 align-top">
                            <div className="flex flex-wrap gap-1 min-w-0">
                              {others.slice(0, 2).map((u) => (
                                <span
                                  key={u}
                                  className="rounded bg-white border border-stone-200 px-1.5 py-0.5 text-[11px] font-bold text-stone-600 break-words max-w-full"
                                >
                                  {u}
                                </span>
                              ))}
                              {others.length > 2 && (
                                <span className="text-[11px] font-bold text-stone-400">
                                  +{others.length - 2}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 align-top">
                            {specParts.length > 0 ? (
                              <div className="flex flex-wrap gap-1 min-w-0">
                                {specParts.slice(0, 2).map((sp, i) => (
                                  <span
                                    key={i}
                                    className="rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[11px] font-bold text-sky-900 [overflow-wrap:anywhere] max-w-full"
                                  >
                                    {sp}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-stone-400">{t.hero.noSpecs}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 align-top text-stone-700 font-medium">
                            <p className="line-clamp-3 leading-relaxed [overflow-wrap:anywhere]">
                              {fullReview || t.hero.defaultReview}
                            </p>
                          </td>
                          <td className="py-2.5 px-2 align-top text-stone-400">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[#111111]" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-[#FEFCE8]/70">
                            <td colSpan={7} className="px-4 py-3.5 border-t border-amber-200/70">
                              <div className="space-y-2.5 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded bg-[#18181B] text-[#FDE047] px-2 py-0.5 text-[11px] font-black">
                                      {row.year ? `${row.year}${t.hero.yearSuffix}` : t.hero.yearUnknown}
                                    </span>
                                    <span className="rounded bg-white border border-stone-300 px-2 py-0.5 text-[11px] font-bold">
                                      {row.admissionType && row.admissionType !== "-"
                                        ? localizeAdmissionType(row.admissionType, lang)
                                        : t.hero.regularRound}
                                    </span>
                                    <span className="font-black text-[#111111]">
                                      {t.hero.finalChoiceLabel} {enrolledDisplay} ({row.registeredMajor})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {row.detailHref && (
                                      <Link
                                        href={row.detailHref}
                                        className="inline-flex items-center gap-1 rounded-md border border-[#18181B] bg-white hover:bg-[#FDE047] px-2.5 py-1 text-[11px] font-black"
                                      >
                                        <span>{t.hero.viewDetailBtn}</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </Link>
                                    )}
                                  </div>
                                </div>
                                {others.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-black text-stone-500">
                                      {t.hero.alsoAdmittedLabel}
                                    </span>
                                    {others.map((u) => (
                                      <span
                                        key={u}
                                        className="rounded bg-white border border-stone-300 px-2 py-0.5 text-[11px] font-bold text-stone-700"
                                      >
                                        {u}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {(row.specs?.gpa ||
                                  row.specs?.testScore ||
                                  row.specs?.scholarship ||
                                  row.specs?.extracurricular) && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[11px] font-black text-stone-500">{t.hero.detailSpecsLabel}</span>
                                    {row.specs?.gpa && (
                                      <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                                        {t.hero.specGpa} {row.specs.gpa}
                                      </span>
                                    )}
                                    {row.specs?.testScore && (
                                      <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                                        {t.hero.specTest} {row.specs.testScore}
                                      </span>
                                    )}
                                    {row.specs?.scholarship && (
                                      <span className="rounded bg-lime-100 border border-lime-300 px-2 py-0.5 text-[11px] font-bold text-lime-900">
                                        {t.hero.specAid} {row.specs.scholarship}
                                      </span>
                                    )}
                                    {row.specs?.extracurricular && (
                                      <span className="rounded bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                                        {t.hero.specActivity} {row.specs.extracurricular}
                                      </span>
                                    )}
                                  </div>
                                )}
                                {fullReview && (
                                  <div className="rounded-lg bg-white border border-stone-200 p-3 text-xs font-medium text-stone-800 leading-relaxed whitespace-pre-line">
                                    {fullReview}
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

              <div className="bg-[#FAFAF9] border-t border-stone-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-stone-500">
                  {t.hero.clickHint} · {t.hero.previewPrefix} {Math.min(6, filteredPreview.length)} {t.hero.countSuffix}
                </span>
                <Link
                  href={
                    rawPageHref ||
                    `/raw?left=${encodeURIComponent(leftUni.slug)}&right=${encodeURIComponent(
                      rightUni.slug
                    )}`
                  }
                  className="font-black text-[#111111] hover:underline inline-flex items-center gap-1"
                >
                  <span>
                    {t.hero.viewAllPairRawPrefix} {totalPairCount.toLocaleString()} {t.hero.viewAllPairRawSuffix}
                  </span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
      )}
    </section>
  );
}
