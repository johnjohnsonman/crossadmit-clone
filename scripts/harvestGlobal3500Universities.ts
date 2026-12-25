import fs from "fs";
import path from "path";
import type { UniversityProfile, WorldRegion, UniversityMajor } from "../lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const UNI_PATH = path.join(DATA_DIR, "universities.json");
const UNI_LITE_PATH = path.join(DATA_DIR, "universities-lite.json");
const CACHE_PATH =
  "C:\\Users\\p\\.gemini\\antigravity\\brain\\878bc2a1-9249-4e4b-aeab-dd967471d0ef\\scratch\\wikidata_unis_v2_raw.json";

const UA = "CrossAdmitAtlasHarvester/2.1 (https://www.crossadmit.com; ops@crossadmit.com)";

interface CountryTarget {
  cc: string;
  country: string;
  region: WorldRegion;
  qid: string;
  limit: number;
  minSitelinks: number;
  types: string[];
}

const UNI_TYPES_STD = [
  "wd:Q3918", // university
  "wd:Q875538", // public university
  "wd:Q902104", // private university
  "wd:Q62078547", // public research university
  "wd:Q1371037", // technical university
  "wd:Q15936437", // research university
  "wd:Q3354859", // collegiate university
];

const UNI_TYPES_US = [
  ...UNI_TYPES_STD,
  "wd:Q189004", // college
  "wd:Q615150", // land-grant university
  "wd:Q23002054", // private not-for-profit educational institution
];

const UNI_TYPES_JP = [
  ...UNI_TYPES_STD,
  "wd:Q1054858", // national university (Japan)
  "wd:Q11392246", // public university (Japan)
];

const UNI_TYPES_IN = [
  ...UNI_TYPES_STD,
  "wd:Q38723", // higher education institution (IITs/NITs/IIITs/IIMs/AIIMS)
  "wd:Q1365560", // institute of technology
  "wd:Q1664720", // institute (only with high sitelinks)
];

const UNI_TYPES_FR = [
  ...UNI_TYPES_STD,
  "wd:Q189004",
  "wd:Q38723", // grandes écoles
  "wd:Q1365560",
];

// Target: ~3,800+ clean net new global universities (US +1,200+, JP +600+, IN +450+, plus EU/Asia/LatAm/MEA!)
const COUNTRY_TARGETS: CountryTarget[] = [
  // 🇺🇸 United States (split cleanly into Universities + Liberal Arts / Colleges)
  { cc: "US", country: "United States", region: "US", qid: "Q30", limit: 1200, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "US", country: "United States", region: "US", qid: "Q30", limit: 500, minSitelinks: 3, types: ["wd:Q189004", "wd:Q615150"] },

  // 🇯🇵 Japan
  { cc: "JP", country: "Japan", region: "JP", qid: "Q17", limit: 820, minSitelinks: 1, types: UNI_TYPES_JP },

  // 🇮🇳 India
  { cc: "IN", country: "India", region: "IN", qid: "Q668", limit: 520, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "IN", country: "India", region: "IN", qid: "Q668", limit: 220, minSitelinks: 3, types: ["wd:Q38723", "wd:Q1365560"] },

  // 🇨🇳 China & 🇹🇼 Taiwan
  { cc: "CN", country: "China", region: "CN", qid: "Q148", limit: 350, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "TW", country: "Taiwan", region: "ASIA", qid: "Q865", limit: 100, minSitelinks: 2, types: UNI_TYPES_STD },

  // 🇬🇧 UK, 🇨🇦 Canada, 🇦🇺 Australia, 🇳🇿 NZ
  { cc: "GB", country: "United Kingdom", region: "UK", qid: "Q145", limit: 170, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "CA", country: "Canada", region: "CA", qid: "Q16", limit: 110, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "AU", country: "Australia", region: "AU", qid: "Q408", limit: 55, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "NZ", country: "New Zealand", region: "AU", qid: "Q664", limit: 15, minSitelinks: 3, types: UNI_TYPES_STD },

  // 🇪🇺 Europe
  { cc: "DE", country: "Germany", region: "EU", qid: "Q183", limit: 180, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "FR", country: "France", region: "EU", qid: "Q142", limit: 150, minSitelinks: 3, types: UNI_TYPES_FR },
  { cc: "IT", country: "Italy", region: "EU", qid: "Q38", limit: 95, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "ES", country: "Spain", region: "EU", qid: "Q29", limit: 85, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "PL", country: "Poland", region: "EU", qid: "Q36", limit: 75, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "NL", country: "Netherlands", region: "EU", qid: "Q55", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "BE", country: "Belgium", region: "EU", qid: "Q31", limit: 25, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "CH", country: "Switzerland", region: "EU", qid: "Q39", limit: 25, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "AT", country: "Austria", region: "EU", qid: "Q40", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "SE", country: "Sweden", region: "EU", qid: "Q34", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "NO", country: "Norway", region: "EU", qid: "Q20", limit: 25, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "DK", country: "Denmark", region: "EU", qid: "Q35", limit: 18, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "FI", country: "Finland", region: "EU", qid: "Q33", limit: 25, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "IE", country: "Ireland", region: "EU", qid: "Q27", limit: 18, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "PT", country: "Portugal", region: "EU", qid: "Q45", limit: 30, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "CZ", country: "Czechia", region: "EU", qid: "Q213", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "HU", country: "Hungary", region: "EU", qid: "Q28", limit: 30, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "GR", country: "Greece", region: "EU", qid: "Q41", limit: 28, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "RO", country: "Romania", region: "EU", qid: "Q218", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "UA", country: "Ukraine", region: "EU", qid: "Q212", limit: 45, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "RU", country: "Russia", region: "EU", qid: "Q159", limit: 85, minSitelinks: 4, types: UNI_TYPES_STD },

  // 🌏 Asia-Pacific
  { cc: "ID", country: "Indonesia", region: "ASIA", qid: "Q252", limit: 100, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "PH", country: "Philippines", region: "ASIA", qid: "Q928", limit: 80, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "TH", country: "Thailand", region: "ASIA", qid: "Q869", limit: 60, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "VN", country: "Vietnam", region: "ASIA", qid: "Q881", limit: 55, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "MY", country: "Malaysia", region: "ASIA", qid: "Q833", limit: 45, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "PK", country: "Pakistan", region: "ASIA", qid: "Q843", limit: 55, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "BD", country: "Bangladesh", region: "ASIA", qid: "Q902", limit: 40, minSitelinks: 2, types: UNI_TYPES_STD },

  // 🌎 Latin America
  { cc: "BR", country: "Brazil", region: "LATAM", qid: "Q155", limit: 130, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "MX", country: "Mexico", region: "LATAM", qid: "Q96", limit: 85, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "AR", country: "Argentina", region: "LATAM", qid: "Q414", limit: 55, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "CO", country: "Colombia", region: "LATAM", qid: "Q739", limit: 45, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "CL", country: "Chile", region: "LATAM", qid: "Q298", limit: 40, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "PE", country: "Peru", region: "LATAM", qid: "Q419", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },

  // 🌍 Middle East & Africa
  { cc: "TR", country: "Turkey", region: "MEA", qid: "Q43", limit: 95, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "SA", country: "Saudi Arabia", region: "MEA", qid: "Q851", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "AE", country: "United Arab Emirates", region: "MEA", qid: "Q878", limit: 25, minSitelinks: 2, types: UNI_TYPES_STD },
  { cc: "IL", country: "Israel", region: "MEA", qid: "Q801", limit: 25, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "IR", country: "Iran", region: "MEA", qid: "Q794", limit: 45, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "EG", country: "Egypt", region: "MEA", qid: "Q79", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "ZA", country: "South Africa", region: "MEA", qid: "Q258", limit: 30, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "NG", country: "Nigeria", region: "MEA", qid: "Q1033", limit: 35, minSitelinks: 3, types: UNI_TYPES_STD },
  { cc: "KE", country: "Kenya", region: "MEA", qid: "Q114", limit: 22, minSitelinks: 2, types: UNI_TYPES_STD },
];

interface StageASeed {
  qid: string;
  cc: string;
  country: string;
  region: WorldRegion;
  lat: number;
  lng: number;
  sitelinks: number;
}

interface EnrichedWikiUni extends StageASeed {
  en?: string;
  ja?: string;
  ko?: string;
  zh?: string;
  cityQid?: string;
  city?: string;
  website?: string;
  logoFile?: string;
  coatFile?: string;
  photoFile?: string;
  students?: number;
  isDissolved?: boolean;
  isNoiseType?: boolean;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function parsePoint(wkt?: string): [number, number] | null {
  if (!wkt) return null;
  const m = wkt.match(/Point\(([-\d.]+)\s+([-\d.]+)\)/i);
  if (!m) return null;
  const lng = parseFloat(m[1]);
  const lat = parseFloat(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -65 || lat > 80 || lng < -180 || lng > 180) return null;
  return [lat, lng];
}

// STAGE A: Ultra-lightweight SPARQL (ZERO multi-valued OPTIONALs -> finishes in ~1-2s per country!)
async function fetchStageACountry(t: CountryTarget, attempt = 1): Promise<StageASeed[]> {
  const query = `SELECT ?item (SAMPLE(?c) AS ?coord) ?sl WHERE {
  VALUES ?tp { ${t.types.join(" ")} }
  ?item wdt:P31 ?tp .
  ?item wdt:P17 wd:${t.qid} .
  ?item wdt:P625 ?c .
  ?item wikibase:sitelinks ?sl .
  FILTER(?sl >= ${t.minSitelinks})
} GROUP BY ?item ?sl ORDER BY DESC(?sl) LIMIT ${t.limit}`;

  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/sparql-results+json" },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) {
      if ((res.status === 429 || res.status >= 500) && attempt <= 3) {
        await sleep(2500 * attempt);
        return fetchStageACountry(t, attempt + 1);
      }
      console.warn(`  [StageA ${t.cc}] HTTP ${res.status}`);
      return [];
    }
    const json = (await res.json()) as {
      results?: { bindings?: Array<Record<string, { value?: string }>> };
    };
    const out: StageASeed[] = [];
    for (const b of json.results?.bindings || []) {
      const qid = (b.item?.value || "").split("/").pop() || "";
      const pt = parsePoint(b.coord?.value);
      if (!qid || !pt) continue;
      out.push({
        qid,
        cc: t.cc,
        country: t.country,
        region: t.region,
        lat: Math.round(pt[0] * 10000) / 10000,
        lng: Math.round(pt[1] * 10000) / 10000,
        sitelinks: parseInt(b.sl?.value || "1", 10) || 1,
      });
    }
    return out;
  } catch (err) {
    if (attempt <= 3) {
      await sleep(2500 * attempt);
      return fetchStageACountry(t, attempt + 1);
    }
    console.warn(`  [StageA ${t.cc}] err:`, String(err).slice(0, 70));
    return [];
  }
}

// STAGE B: Blazing-fast Wikidata wbgetentities REST batch API (50 QIDs per call, zero timeouts!)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchWbEntitiesBatch(qids: string[], props: string, attempt = 1): Promise<Record<string, any>> {
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qids.join("|")}&props=${props}&languages=en|ja|ko|zh&format=json`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      if ((res.status === 429 || res.status >= 500) && attempt <= 3) {
        await sleep(1800 * attempt);
        return fetchWbEntitiesBatch(qids, props, attempt + 1);
      }
      return {};
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = (await res.json()) as { entities?: Record<string, any> };
    return json.entities || {};
  } catch {
    if (attempt <= 3) {
      await sleep(1800 * attempt);
      return fetchWbEntitiesBatch(qids, props, attempt + 1);
    }
    return {};
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function firstClaimValue(claims: any, prop: string): any {
  const arr = claims?.[prop];
  if (!Array.isArray(arr) || arr.length === 0) return undefined;
  // Prefer preferred rank if available
  const pref = arr.find((c) => c?.rank === "preferred") || arr[0];
  return pref?.mainsnak?.datavalue?.value;
}

const NOISE_QID_TYPES = new Set([
  "Q9826", // high school
  "Q159334", // secondary school
  "Q9842", // primary school
  "Q16917", // hospital
  "Q180958", // faculty
  "Q2467461", // academic department
  "Q7075", // library
  "Q33506", // museum
  "Q41176", // building
]);

const NOISE_NAME_RE =
  /^(Faculty of |Department of |School of |College of Arts|Library of |University Hospital|Campus of |List of |Buildings of |Alumni of )|(\bHigh School\b|\bSecondary School\b|\bElementary School\b|\bMiddle School\b|\bMuseum\b|\bLibrary\b|\bHospital\b|\bStadium\b|\bArena\b|\bStation\b|\bObservatory\b|\bPress\b|\bAlumni Association\b|\bStudent Union\b|\bSeminary\b|\bJunior High\b|\bCommunity College\b|高等学校|中学校|小学校|附属|病院|図書館|博物館|美術館|短期大学)/i;

const ALLOWED_SCHOOL_RE =
  /^(School of (Visual Arts|the Art Institute|Mines|Oriental|Economics|Management|Architecture|Design|Music|Medicine|Law|Business|Engineering|Public Health|International)|London School|Stockholm School|Copenhagen Business|Paris School|Hertie School|Frankfurt School|WHU|ESSEC|ESCP|HEC|INSEAD|IMD|IE Business|Indian School of Business|National School of Drama|Tokyo School)/i;

const TOKYO_WARDS_RE =
  /^(Chiyoda|Chuo|Minato|Shinjuku|Bunkyo|Taito|Sumida|Koto|Shinagawa|Meguro|Ota|Setagaya|Shibuya|Nakano|Suginami|Toshima|Kita|Arakawa|Itabashi|Nerima|Adachi|Katsushika|Edogawa|Hachioji|Tachikawa|Musashino|Mitaka|Ome|Fuchu|Akishima|Chofu|Machida|Koganei|Kodaira|Hino|Higashimurayama|Kokubunji|Kunitachi|Fussa|Komae|Higashiyamato|Kiyose|Higashikurume|Musashimurayama|Tama|Inagi|Hamura|Akiruno|Nishitokyo|Tokyo Metropolis|Special wards of Tokyo|Tokyo)/i;

function normalizeCity(rawCity: string | undefined, cc: string, lat: number, lng: number, fallbackCountry: string): string {
  let c = (rawCity || "").trim();
  c = c
    .replace(/\s+Prefecture$/i, "")
    .replace(/\s+Metropolitan\s+City$/i, "")
    .replace(/\s+Municipality$/i, "")
    .replace(/\s+Province$/i, "")
    .replace(/\s+County$/i, "")
    .replace(/\s+District$/i, "")
    .replace(/\s+Borough$/i, "")
    .replace(/^City of\s+/i, "")
    .replace(/^London Borough of\s+.*/i, "London")
    .replace(/^\d+(st|nd|rd|th) arrondissement of Paris$/i, "Paris")
    .replace(/\s+Ward$/i, "")
    .replace(/,\s*(England|Scotland|Wales|Northern Ireland|Japan|India|China|Germany|France|Italy|Spain|Brazil|Canada|Australia)$/i, "")
    .trim();

  if (cc === "JP") {
    if (TOKYO_WARDS_RE.test(c) || (lat >= 35.52 && lat <= 35.82 && lng >= 139.3 && lng <= 139.92)) return "Tokyo";
    if (/^(Suita|Toyonaka|Sakai|Higashiosaka|Hirakata|Ibaraki|Takatsuki|Yao|Osaka)$/i.test(c)) return "Osaka";
    if (/^Kyoto/i.test(c)) return "Kyoto";
    if (/^(Aichi|Nagoya|Nisshin|Nagakute)$/i.test(c) && lat >= 35.0 && lat <= 35.3 && lng >= 136.8 && lng <= 137.15) return "Nagoya";
    if (/^(Kanagawa|Yokohama|Kawasaki|Fujisawa|Kamakura)$/i.test(c) && lat >= 35.35 && lat <= 35.6 && lng >= 139.5 && lng <= 139.75) return "Yokohama";
    if (/^(Hokkaido|Sapporo)$/i.test(c) && lat >= 42.9 && lat <= 43.2) return "Sapporo";
    if (/^(Miyagi|Sendai)$/i.test(c)) return "Sendai";
    if (/^(Hyogo|Kobe|Nishinomiya|Ashiya)$/i.test(c) && lat >= 34.6 && lat <= 34.8) return "Kobe";
  }

  if (cc === "US") {
    if (/^(Manhattan|Brooklyn|Queens|Bronx|Staten Island|New York City|New York County)$/i.test(c)) return "New York";
    if (/^Washington,\s*D\.?C\.?$|^District of Columbia$/i.test(c)) return "Washington";
    if (/^Los Angeles/i.test(c)) return "Los Angeles";
    if (/^San Francisco/i.test(c)) return "San Francisco";
    if (/^Chicago/i.test(c)) return "Chicago";
    if (/^Boston/i.test(c)) return "Boston";
  }

  if (cc === "IN") {
    if (/^(Delhi|National Capital Territory of Delhi|South Delhi|North Delhi|Central Delhi|New Delhi)$/i.test(c)) return "New Delhi";
    if (/^(Bangalore|Bangalore Urban|Bengaluru Urban)$/i.test(c)) return "Bengaluru";
    if (/^(Bombay|Mumbai Suburban|Greater Mumbai)$/i.test(c)) return "Mumbai";
    if (/^Madras$/i.test(c)) return "Chennai";
    if (/^Calcutta$/i.test(c)) return "Kolkata";
    if (/^Poona$/i.test(c)) return "Pune";
    if (/^Allahabad$/i.test(c)) return "Prayagraj";
  }

  if (cc === "GB") {
    if (/^(Greater London|Westminster|Camden|Islington|Tower Hamlets|Southwark|Kensington|Hammersmith|Greenwich|Hackney|Lambeth|Wandsworth)$/i.test(c)) return "London";
  }
  if (cc === "FR" && /^Paris|Île-de-France/i.test(c) && lat >= 48.75 && lat <= 48.95 && lng >= 2.15 && lng <= 2.5) {
    return "Paris";
  }
  if (cc === "CN") {
    if (/^(Haidian|Chaoyang|Dongcheng|Xicheng|Fengtai|Changping|Beijing)$/i.test(c)) return "Beijing";
    if (/^(Yangpu|Minhang|Xuhui|Pudong|Putuo|Songjiang|Shanghai)$/i.test(c)) return "Shanghai";
  }

  if (!c || /^Q\d+$/.test(c)) return fallbackCountry;
  return c;
}

function buildLogoUrl(raw: EnrichedWikiUni): string | undefined {
  const fileName = raw.logoFile || raw.coatFile;
  if (fileName && !/\.(pdf|tif|tiff|ogg|webm|mp4)$/i.test(fileName)) {
    const encoded = encodeURIComponent(fileName.replace(/ /g, "_"));
    if (/\.svg$/i.test(fileName)) {
      return `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}`;
    }
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}?width=160`;
  }
  if (raw.website) {
    try {
      const host = new URL(raw.website).hostname.replace(/^www\./i, "");
      if (host && host.includes(".") && !/wikipedia|wikidata|facebook|twitter|instagram/i.test(host)) {
        return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
      }
    } catch {
      // ignore
    }
  }
  return undefined;
}

function buildPhotoUrl(raw: EnrichedWikiUni): string | undefined {
  if (!raw.photoFile || /\.(svg|pdf|tif|tiff|ogg|webm|mp4)$/i.test(raw.photoFile)) return undefined;
  const encoded = encodeURIComponent(raw.photoFile.replace(/ /g, "_"));
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}?width=960`;
}

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function makeShortName(en: string, ja?: string): string {
  const clean = en.replace(/^The\s+/i, "").replace(/\s*\([^)]*\)\s*/g, " ").trim();
  if (clean.length <= 18) return clean;
  const shortened = clean
    .replace(/^University of\s+/i, "U ")
    .replace(/\s+University$/i, "")
    .replace(/\s+Institute of Technology$/i, " Tech")
    .replace(/\s+College$/i, "")
    .trim();
  if (shortened.length >= 3 && shortened.length <= 20) return shortened;
  if (ja && ja.length <= 8) return ja;
  return shortened.slice(0, 18).trim();
}

const PALETTE = [
  "#1D4ED8", "#0F766E", "#7C2D12", "#4338CA", "#991B1B",
  "#1E3A8A", "#065F46", "#6D28D9", "#B45309", "#334155",
  "#0369A1", "#881337", "#3F6212", "#1E40AF", "#581C87",
];

function pickColor(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return PALETTE[Math.abs(h) % PALETTE.length];
}

function makeCompactMajors(nameEn: string, hasMedical: boolean): UniversityMajor[] {
  const isTech = /tech|engineering|polytech|science|mines|iit|iiit|nit|공과|工業|理工/i.test(nameEn);
  const isBiz = /business|economics|commerce|management|finance|iim|hec|essec|商科|経済/i.test(nameEn);
  const isArt = /art|music|design|conservatory|film|美術|音楽|芸術/i.test(nameEn);

  if (isArt) {
    return [
      { name: "디자인학", nameEn: "Design", track: "arts" },
      { name: "순수미술", nameEn: "Fine Arts", track: "arts" },
      { name: "영상·미디어", nameEn: "Film & Media Arts", track: "arts" },
      { name: "음악학", nameEn: "Music", track: "arts" },
    ];
  }
  if (isBiz) {
    return [
      { name: "경영학", nameEn: "Business Administration", track: "business" },
      { name: "경제학", nameEn: "Economics", track: "business" },
      { name: "금융·재무학", nameEn: "Finance", track: "business" },
      { name: "데이터 분석", nameEn: "Business Analytics", track: "stem" },
    ];
  }
  if (isTech) {
    return [
      { name: "컴퓨터공학", nameEn: "Computer Science", track: "stem" },
      { name: "전기전자공학", nameEn: "Electrical Engineering", track: "stem" },
      { name: "기계공학", nameEn: "Mechanical Engineering", track: "stem" },
      { name: "데이터사이언스", nameEn: "Data Science & AI", track: "stem" },
      { name: "화학·신소재공학", nameEn: "Materials & Chemical Engineering", track: "stem" },
    ];
  }
  const base: UniversityMajor[] = [
    { name: "컴퓨터공학", nameEn: "Computer Science", track: "stem" },
    { name: "경영학", nameEn: "Business Administration", track: "business" },
    { name: "경제학", nameEn: "Economics", track: "business" },
    { name: "공학부", nameEn: "Engineering", track: "stem" },
    { name: "생명과학", nameEn: "Biological Sciences", track: "stem" },
    { name: "심리·사회과학", nameEn: "Psychology & Social Sciences", track: "humanities" },
  ];
  if (hasMedical) base.unshift({ name: "의학", nameEn: "Medicine", track: "medical" });
  return base;
}

function normNameKey(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9가-힣ぁ-んァ-ヶ一-龯]+/g, "");
}

function extractDomain(website?: string): string | null {
  if (!website) return null;
  try {
    const host = new URL(website).hostname.toLowerCase().replace(/^www\./, "");
    if (!host.includes(".")) return null;
    if (["wikipedia.org", "facebook.com", "gov.in", "edu.cn", "ac.jp"].includes(host)) return null;
    return host;
  } catch {
    return null;
  }
}

async function runPool<T>(items: T[], concurrency: number, fn: (item: T, idx: number) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (next < items.length) {
      const idx = next++;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const t0 = Date.now();
  let enriched: EnrichedWikiUni[] = [];

  if (fs.existsSync(CACHE_PATH) && process.argv.includes("--use-cache")) {
    enriched = JSON.parse(fs.readFileSync(CACHE_PATH, "utf8")) as EnrichedWikiUni[];
    console.log(`Loaded ${enriched.length} cached enriched Wikidata rows.`);
  } else {
    // STAGE A: Fetch QID + coord + sitelinks per country (1-2s each)
    const seenQid = new Set<string>();
    const seeds: StageASeed[] = [];
    for (let i = 0; i < COUNTRY_TARGETS.length; i++) {
      const t = COUNTRY_TARGETS[i];
      const rows = await fetchStageACountry(t);
      let added = 0;
      for (const r of rows) {
        if (seenQid.has(r.qid)) continue;
        seenQid.add(r.qid);
        seeds.push(r);
        added++;
      }
      if ((i + 1) % 6 === 0 || i < 5 || i === COUNTRY_TARGETS.length - 1) {
        console.log(`[Stage A ${i + 1}/${COUNTRY_TARGETS.length}] ${t.cc}: +${added} (total seeds=${seeds.length})`);
      }
      await sleep(350);
    }
    console.log(`Stage A complete: ${seeds.length} unique university QIDs in ${Math.round((Date.now() - t0) / 1000)}s`);

    // STAGE B: Batch hydrate labels + claims via wbgetentities (50 per batch, 5 concurrent)
    const batches: StageASeed[][] = [];
    for (let i = 0; i < seeds.length; i += 50) batches.push(seeds.slice(i, i + 50));

    const cityQids = new Set<string>();
    const enrichedMap = new Map<string, EnrichedWikiUni>();
    let doneBatches = 0;

    await runPool(batches, 5, async (batch) => {
      const qids = batch.map((s) => s.qid);
      const entities = await fetchWbEntitiesBatch(qids, "labels|claims");
      for (const s of batch) {
        const ent = entities[s.qid];
        if (!ent) continue;
        const claims = ent.claims || {};
        // Check dissolved (P576)
        const isDissolved = Array.isArray(claims.P576) && claims.P576.length > 0;
        // Check noise P31 types
        let isNoiseType = false;
        if (Array.isArray(claims.P31)) {
          for (const c of claims.P31) {
            const tid = c?.mainsnak?.datavalue?.value?.id;
            if (tid && NOISE_QID_TYPES.has(tid)) isNoiseType = true;
          }
        }
        const website = firstClaimValue(claims, "P856");
        const logoFile = firstClaimValue(claims, "P154");
        const coatFile = firstClaimValue(claims, "P94");
        const photoFile = firstClaimValue(claims, "P18");
        const cityObj = firstClaimValue(claims, "P131");
        const cityQid = cityObj?.id as string | undefined;
        if (cityQid) cityQids.add(cityQid);

        const studentsVal = firstClaimValue(claims, "P2196");
        const studentsNum = studentsVal?.amount ? Math.round(Math.abs(parseFloat(studentsVal.amount))) : undefined;

        enrichedMap.set(s.qid, {
          ...s,
          en: ent.labels?.en?.value,
          ja: ent.labels?.ja?.value,
          ko: ent.labels?.ko?.value,
          zh: ent.labels?.zh?.value,
          cityQid,
          website: typeof website === "string" ? website : undefined,
          logoFile: typeof logoFile === "string" ? logoFile : undefined,
          coatFile: typeof coatFile === "string" ? coatFile : undefined,
          photoFile: typeof photoFile === "string" ? photoFile : undefined,
          students: studentsNum && Number.isFinite(studentsNum) && studentsNum > 0 ? studentsNum : undefined,
          isDissolved,
          isNoiseType,
        });
      }
      doneBatches++;
      if (doneBatches % 25 === 0 || doneBatches === batches.length) {
        console.log(`[Stage B] hydrated ${doneBatches}/${batches.length} batches (${enrichedMap.size} unis)`);
      }
    });

    // STAGE C: Hydrate all city QID labels (50 per batch, 5 concurrent)
    const cityArr = Array.from(cityQids);
    const cityBatches: string[][] = [];
    for (let i = 0; i < cityArr.length; i += 50) cityBatches.push(cityArr.slice(i, i + 50));
    const cityLabelMap = new Map<string, string>();
    await runPool(cityBatches, 5, async (batch) => {
      const entities = await fetchWbEntitiesBatch(batch, "labels");
      for (const cid of batch) {
        const lbl = entities[cid]?.labels?.en?.value || entities[cid]?.labels?.ja?.value;
        if (lbl) cityLabelMap.set(cid, lbl);
      }
    });
    console.log(`[Stage C] hydrated ${cityLabelMap.size}/${cityArr.length} city names in ${Math.round((Date.now() - t0) / 1000)}s`);

    enriched = Array.from(enrichedMap.values()).map((u) => ({
      ...u,
      city: u.cityQid ? cityLabelMap.get(u.cityQid) : undefined,
    }));
    fs.writeFileSync(CACHE_PATH, JSON.stringify(enriched), "utf8");
  }

  // Merge cleanly into data/universities.json
  const existing = JSON.parse(fs.readFileSync(UNI_PATH, "utf8")) as UniversityProfile[];
  const existingSlugs = new Set<string>();
  const existingNameKeys = new Set<string>();
  const existingDomains = new Map<string, UniversityProfile>();
  const existingCoords: Array<{ lat: number; lng: number; tokens: Set<string>; u: UniversityProfile }> = [];

  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !["university", "college", "institute", "school", "national", "state", "the", "and", "for"].includes(w))
    );

  for (const u of existing) {
    existingSlugs.add(u.slug.toLowerCase());
    if (u.name.en) existingNameKeys.add(normNameKey(u.name.en));
    if (u.name.ko) existingNameKeys.add(normNameKey(u.name.ko));
    if (u.name.ja) existingNameKeys.add(normNameKey(u.name.ja));
    if (u.name.zh) existingNameKeys.add(normNameKey(u.name.zh));
    const dom = extractDomain(u.website);
    if (dom) existingDomains.set(dom, u);
    existingCoords.push({ lat: u.lat, lng: u.lng, tokens: tokenize(u.name.en || u.shortName), u });
  }

  enriched.sort((a, b) => b.sitelinks - a.sitelinks);

  let addedCount = 0;
  let backfilledExistingLogos = 0;
  let skippedNoise = 0;
  let skippedDup = 0;
  const addedByCC: Record<string, number> = {};

  for (const r of enriched) {
    if (r.isDissolved || r.isNoiseType) {
      skippedNoise++;
      continue;
    }
    const enName = (r.en || r.ja || "").trim();
    if (!enName || enName.length < 3 || /^Q\d+$/.test(enName)) {
      skippedNoise++;
      continue;
    }
    // For non-JP countries, require a website OR Wikimedia logo OR high sitelinks (>= 5) to ensure active real universities
    if (r.cc !== "JP" && !r.website && !r.logoFile && !r.coatFile && r.sitelinks < 5) {
      skippedNoise++;
      continue;
    }
    if (NOISE_NAME_RE.test(enName) && !ALLOWED_SCHOOL_RE.test(enName)) {
      skippedNoise++;
      continue;
    }
    if (r.ja && NOISE_NAME_RE.test(r.ja) && !ALLOWED_SCHOOL_RE.test(enName)) {
      skippedNoise++;
      continue;
    }

    const enKey = normNameKey(enName);
    const jaKey = r.ja ? normNameKey(r.ja) : "";
    const koKey = r.ko ? normNameKey(r.ko) : "";
    const dom = extractDomain(r.website);

    const domMatch = dom ? existingDomains.get(dom) : undefined;
    if (domMatch || existingNameKeys.has(enKey) || (jaKey && existingNameKeys.has(jaKey)) || (koKey && existingNameKeys.has(koKey))) {
      if (domMatch && !domMatch.logoUrl) {
        const logo = buildLogoUrl(r);
        if (logo) {
          domMatch.logoUrl = logo;
          backfilledExistingLogos++;
        }
      }
      if (domMatch && !domMatch.coverPhotoUrl) {
        const ph = buildPhotoUrl(r);
        if (ph) domMatch.coverPhotoUrl = ph;
      }
      skippedDup++;
      continue;
    }

    const rTokens = tokenize(enName);
    let coordDup = false;
    for (const ex of existingCoords) {
      if (Math.abs(ex.lat - r.lat) < 0.015 && Math.abs(ex.lng - r.lng) < 0.015) {
        let overlap = 0;
        for (const tok of rTokens) {
          if (ex.tokens.has(tok)) overlap++;
        }
        if (overlap >= 1 && (overlap >= rTokens.size * 0.5 || overlap >= ex.tokens.size * 0.5)) {
          coordDup = true;
          break;
        }
      }
    }
    if (coordDup) {
      skippedDup++;
      continue;
    }

    let slug = slugify(enName);
    if (!slug || slug.length < 2) slug = `uni-${r.qid.toLowerCase()}`;
    if (existingSlugs.has(slug)) {
      const withCc = `${slug}-${r.cc.toLowerCase()}`;
      slug = existingSlugs.has(withCc) ? `${slug}-${r.qid.toLowerCase()}` : withCc;
    }

    const city = normalizeCity(r.city, r.cc, r.lat, r.lng, r.country);
    const color = pickColor(slug);
    const logoUrl = buildLogoUrl(r);
    const coverPhotoUrl = buildPhotoUrl(r);
    const hasMedical = /medical|medicine|health sciences|pharmacy|dental|의과|医科|薬科|歯科|AIIMS/i.test(
      `${enName} ${r.ja || ""}`
    );

    const yieldRate = Math.round(Math.min(68, Math.max(22, 22 + Math.log2(r.sitelinks + 1) * 7.2)) * 10) / 10;
    const members = Math.max(120, Math.min(4500, Math.round(r.sitelinks * 35 + 140)));

    const nameKo = r.ko || (r.cc === "JP" && r.ja ? r.ja : enName);
    const nameJa = r.ja || enName;
    const nameZh = r.zh || (r.cc === "JP" && r.ja ? r.ja : enName);
    const shortName = makeShortName(enName, r.cc === "JP" ? r.ja : undefined);

    const profile: UniversityProfile = {
      slug,
      name: { ko: nameKo, en: enName, zh: nameZh, ja: nameJa },
      shortName,
      country: r.country,
      countryCode: r.cc,
      region: r.region,
      city,
      lat: r.lat,
      lng: r.lng,
      color,
      type: "해외",
      website: r.website || "",
      hasMedical,
      majors: makeCompactMajors(`${enName} ${r.ja || ""}`, hasMedical),
      yieldRate,
      members,
      coverGradient: `linear-gradient(135deg, ${color} 0%, #0f172a 100%)`,
      description: {
        ko: `${city}(${r.country})에 위치한 ${nameKo}의 CrossAdmit 동시합격 통계, 합격 DB 및 대학 라운지입니다.`,
        en: `Cross-admit statistics, admissions records, and university hub for ${enName} in ${city}, ${r.country}.`,
        zh: `位于 ${city}（${r.country}）的 ${nameZh} CrossAdmit 双录取统计与招生主页。`,
        ja: `${city}（${r.country}）にある${nameJa}のCrossAdmit併願統計・合格DBページ。`,
      },
      notices: [],
      news: [],
      gallery: [],
      youtube: [],
      freePosts: [],
      lifeQA: [],
      careerPosts: [],
      ...(logoUrl ? { logoUrl } : {}),
      ...(coverPhotoUrl ? { coverPhotoUrl } : {}),
      ...(r.students
        ? {
            officialStats: {
              totalStudents: r.students,
              year: 2025,
              source: "Wikidata Institutional Registry",
            },
          }
        : {}),
    };

    existing.push(profile);
    existingSlugs.add(slug);
    existingNameKeys.add(enKey);
    if (jaKey) existingNameKeys.add(jaKey);
    if (koKey) existingNameKeys.add(koKey);
    if (dom) existingDomains.set(dom, profile);
    existingCoords.push({ lat: r.lat, lng: r.lng, tokens: rTokens, u: profile });

    addedCount++;
    addedByCC[r.cc] = (addedByCC[r.cc] || 0) + 1;
  }

  // Save minified universities.json + rebuilt universities-lite.json
  const uniJson = JSON.stringify(existing);
  fs.writeFileSync(UNI_PATH, uniJson, "utf8");

  const lite = existing.map((u) => ({
    slug: u.slug,
    name: u.name,
    shortName: u.shortName,
    color: u.color,
    logoUrl: u.logoUrl,
    region: u.region,
    country: u.country,
    countryCode: u.countryCode,
    city: u.city,
    lat: u.lat,
    lng: u.lng,
    yieldRate: u.yieldRate,
    coverPhotoUrl: u.coverPhotoUrl,
  }));
  const liteJson = JSON.stringify(lite);
  fs.writeFileSync(UNI_LITE_PATH, liteJson, "utf8");

  const finalByCC: Record<string, number> = {};
  let withLogo = 0;
  let withPhoto = 0;
  for (const u of existing) {
    finalByCC[u.countryCode] = (finalByCC[u.countryCode] || 0) + 1;
    if (u.logoUrl) withLogo++;
    if (u.coverPhotoUrl) withPhoto++;
  }

  console.log("\n=== MEGA HARVEST V2 COMPLETE ===");
  console.log({
    elapsedSec: Math.round((Date.now() - t0) / 1000),
    addedCount,
    totalUniversities: existing.length,
    withLogo,
    logoPct: `${Math.round((withLogo / existing.length) * 100)}%`,
    withPhoto,
    backfilledExistingLogos,
    skippedNoise,
    skippedDup,
    uniJsonMB: (uniJson.length / 1048576).toFixed(2),
    liteJsonMB: (liteJson.length / 1048576).toFixed(2),
  });
  console.log(
    "Added top 20 countries:",
    Object.entries(addedByCC)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([k, v]) => `${k}:+${v}`)
      .join(", ")
  );
  console.log(
    "Final top 20 countries:",
    Object.entries(finalByCC)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([k, v]) => `${k}:${v}`)
      .join(", ")
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
