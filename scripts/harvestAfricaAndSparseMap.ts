/**
 * Harvests REAL universities from Wikidata (Stage A SPARQL + Stage B/C wbgetentities)
 * across ALL 54 African countries + every visually sparse global region on the world map:
 * - Africa (all 54 nations: North, West, Central, East, Southern Africa + Indian Ocean)
 * - Central Asia & Caucasus & Mongolia & Siberia
 * - Middle East sparse nations
 * - South & Central America + Caribbean sparse nations
 * - Eastern Europe / Balkans / Baltics / Iceland / Cyprus / Malta
 * - South/SE Asia & Oceania regional fill (Australia interior/coasts, NZ, Sri Lanka, Nepal, Myanmar, Cambodia, PNG, Fiji)
 */
import fs from "fs";
import path from "path";
import type { UniversityProfile, WorldRegion, UniversityMajor } from "../lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const UNI_PATH = path.join(DATA_DIR, "universities.json");
const UNI_LITE_PATH = path.join(DATA_DIR, "universities-lite.json");
const CACHE_PATH =
  "C:\\Users\\p\\.gemini\\antigravity\\brain\\878bc2a1-9249-4e4b-aeab-dd967471d0ef\\scratch\\wikidata_africa_sparse_raw.json";

const UA = "CrossAdmitAtlasHarvester/3.0 (https://www.crossadmit.com; ops@crossadmit.com)";

interface CountryTarget {
  cc: string;
  country: string;
  region: WorldRegion;
  qid: string;
  limit: number;
  minSitelinks: number;
}

const UNI_TYPES = [
  "wd:Q3918", // university
  "wd:Q875538", // public university
  "wd:Q902104", // private university
  "wd:Q62078547", // public research university
  "wd:Q1371037", // technical university
  "wd:Q15936437", // research university
  "wd:Q3354859", // collegiate university
  "wd:Q1365560", // institute of technology
  "wd:Q38723", // higher education institution
];

const COUNTRY_TARGETS: CountryTarget[] = [
  // 🌍 AFRICA — ALL 54 COUNTRIES (North, West, Central, East, Southern, Islands)
  // North Africa
  { cc: "EG", country: "Egypt", region: "MEA", qid: "Q79", limit: 75, minSitelinks: 2 },
  { cc: "MA", country: "Morocco", region: "MEA", qid: "Q1028", limit: 50, minSitelinks: 1 },
  { cc: "DZ", country: "Algeria", region: "MEA", qid: "Q262", limit: 60, minSitelinks: 1 },
  { cc: "TN", country: "Tunisia", region: "MEA", qid: "Q948", limit: 40, minSitelinks: 1 },
  { cc: "LY", country: "Libya", region: "MEA", qid: "Q1016", limit: 30, minSitelinks: 1 },
  { cc: "SD", country: "Sudan", region: "MEA", qid: "Q1049", limit: 35, minSitelinks: 1 },
  { cc: "MR", country: "Mauritania", region: "MEA", qid: "Q1025", limit: 15, minSitelinks: 1 },

  // West Africa
  { cc: "NG", country: "Nigeria", region: "MEA", qid: "Q1033", limit: 110, minSitelinks: 2 },
  { cc: "GH", country: "Ghana", region: "MEA", qid: "Q117", limit: 50, minSitelinks: 1 },
  { cc: "SN", country: "Senegal", region: "MEA", qid: "Q1041", limit: 30, minSitelinks: 1 },
  { cc: "CI", country: "Ivory Coast", region: "MEA", qid: "Q1008", limit: 30, minSitelinks: 1 },
  { cc: "ML", country: "Mali", region: "MEA", qid: "Q912", limit: 18, minSitelinks: 1 },
  { cc: "BF", country: "Burkina Faso", region: "MEA", qid: "Q965", limit: 20, minSitelinks: 1 },
  { cc: "BJ", country: "Benin", region: "MEA", qid: "Q962", limit: 20, minSitelinks: 1 },
  { cc: "TG", country: "Togo", region: "MEA", qid: "Q945", limit: 15, minSitelinks: 1 },
  { cc: "NE", country: "Niger", region: "MEA", qid: "Q1032", limit: 15, minSitelinks: 1 },
  { cc: "GN", country: "Guinea", region: "MEA", qid: "Q1006", limit: 15, minSitelinks: 1 },
  { cc: "SL", country: "Sierra Leone", region: "MEA", qid: "Q1044", limit: 15, minSitelinks: 1 },
  { cc: "LR", country: "Liberia", region: "MEA", qid: "Q1014", limit: 15, minSitelinks: 1 },
  { cc: "GM", country: "Gambia", region: "MEA", qid: "Q1005", limit: 10, minSitelinks: 1 },
  { cc: "GW", country: "Guinea-Bissau", region: "MEA", qid: "Q1007", limit: 8, minSitelinks: 1 },
  { cc: "CV", country: "Cabo Verde", region: "MEA", qid: "Q1011", limit: 10, minSitelinks: 1 },

  // Central Africa
  { cc: "CM", country: "Cameroon", region: "MEA", qid: "Q1009", limit: 35, minSitelinks: 1 },
  { cc: "CD", country: "DR Congo", region: "MEA", qid: "Q974", limit: 45, minSitelinks: 1 },
  { cc: "CG", country: "Republic of the Congo", region: "MEA", qid: "Q971", limit: 15, minSitelinks: 1 },
  { cc: "GA", country: "Gabon", region: "MEA", qid: "Q1000", limit: 15, minSitelinks: 1 },
  { cc: "TD", country: "Chad", region: "MEA", qid: "Q657", limit: 15, minSitelinks: 1 },
  { cc: "CF", country: "Central African Republic", region: "MEA", qid: "Q929", limit: 10, minSitelinks: 1 },
  { cc: "GQ", country: "Equatorial Guinea", region: "MEA", qid: "Q983", limit: 8, minSitelinks: 1 },
  { cc: "ST", country: "São Tomé and Príncipe", region: "MEA", qid: "Q1039", limit: 6, minSitelinks: 1 },

  // East Africa & Horn of Africa
  { cc: "KE", country: "Kenya", region: "MEA", qid: "Q114", limit: 55, minSitelinks: 1 },
  { cc: "ET", country: "Ethiopia", region: "MEA", qid: "Q115", limit: 50, minSitelinks: 1 },
  { cc: "TZ", country: "Tanzania", region: "MEA", qid: "Q924", limit: 45, minSitelinks: 1 },
  { cc: "UG", country: "Uganda", region: "MEA", qid: "Q1036", limit: 45, minSitelinks: 1 },
  { cc: "RW", country: "Rwanda", region: "MEA", qid: "Q1037", limit: 25, minSitelinks: 1 },
  { cc: "BI", country: "Burundi", region: "MEA", qid: "Q967", limit: 15, minSitelinks: 1 },
  { cc: "SO", country: "Somalia", region: "MEA", qid: "Q1045", limit: 25, minSitelinks: 1 },
  { cc: "ER", country: "Eritrea", region: "MEA", qid: "Q986", limit: 10, minSitelinks: 1 },
  { cc: "DJ", country: "Djibouti", region: "MEA", qid: "Q977", limit: 8, minSitelinks: 1 },
  { cc: "SS", country: "South Sudan", region: "MEA", qid: "Q958", limit: 12, minSitelinks: 1 },

  // Southern Africa & Indian Ocean
  { cc: "ZA", country: "South Africa", region: "MEA", qid: "Q258", limit: 55, minSitelinks: 1 },
  { cc: "AO", country: "Angola", region: "MEA", qid: "Q916", limit: 30, minSitelinks: 1 },
  { cc: "MZ", country: "Mozambique", region: "MEA", qid: "Q1029", limit: 28, minSitelinks: 1 },
  { cc: "ZW", country: "Zimbabwe", region: "MEA", qid: "Q954", limit: 28, minSitelinks: 1 },
  { cc: "ZM", country: "Zambia", region: "MEA", qid: "Q953", limit: 28, minSitelinks: 1 },
  { cc: "MW", country: "Malawi", region: "MEA", qid: "Q1020", limit: 20, minSitelinks: 1 },
  { cc: "BW", country: "Botswana", region: "MEA", qid: "Q963", limit: 18, minSitelinks: 1 },
  { cc: "NA", country: "Namibia", region: "MEA", qid: "Q1030", limit: 15, minSitelinks: 1 },
  { cc: "MG", country: "Madagascar", region: "MEA", qid: "Q1019", limit: 25, minSitelinks: 1 },
  { cc: "MU", country: "Mauritius", region: "MEA", qid: "Q1027", limit: 15, minSitelinks: 1 },
  { cc: "LS", country: "Lesotho", region: "MEA", qid: "Q1013", limit: 8, minSitelinks: 1 },
  { cc: "SZ", country: "Eswatini", region: "MEA", qid: "Q1050", limit: 8, minSitelinks: 1 },
  { cc: "SC", country: "Seychelles", region: "MEA", qid: "Q1042", limit: 6, minSitelinks: 1 },
  { cc: "KM", country: "Comoros", region: "MEA", qid: "Q970", limit: 6, minSitelinks: 1 },

  // 🏔️ CENTRAL ASIA, MONGOLIA, CAUCASUS & SIBERIA
  { cc: "KZ", country: "Kazakhstan", region: "ASIA", qid: "Q232", limit: 45, minSitelinks: 1 },
  { cc: "UZ", country: "Uzbekistan", region: "ASIA", qid: "Q265", limit: 35, minSitelinks: 1 },
  { cc: "KG", country: "Kyrgyzstan", region: "ASIA", qid: "Q813", limit: 20, minSitelinks: 1 },
  { cc: "TJ", country: "Tajikistan", region: "ASIA", qid: "Q863", limit: 15, minSitelinks: 1 },
  { cc: "TM", country: "Turkmenistan", region: "ASIA", qid: "Q874", limit: 12, minSitelinks: 1 },
  { cc: "MN", country: "Mongolia", region: "ASIA", qid: "Q711", limit: 20, minSitelinks: 1 },
  { cc: "AZ", country: "Azerbaijan", region: "MEA", qid: "Q227", limit: 25, minSitelinks: 1 },
  { cc: "GE", country: "Georgia", region: "EU", qid: "Q230", limit: 25, minSitelinks: 1 },
  { cc: "AM", country: "Armenia", region: "EU", qid: "Q399", limit: 20, minSitelinks: 1 },

  // 🕌 MIDDLE EAST GAPS
  { cc: "IQ", country: "Iraq", region: "MEA", qid: "Q796", limit: 40, minSitelinks: 1 },
  { cc: "JO", country: "Jordan", region: "MEA", qid: "Q810", limit: 30, minSitelinks: 1 },
  { cc: "LB", country: "Lebanon", region: "MEA", qid: "Q822", limit: 28, minSitelinks: 1 },
  { cc: "SY", country: "Syria", region: "MEA", qid: "Q858", limit: 22, minSitelinks: 1 },
  { cc: "YE", country: "Yemen", region: "MEA", qid: "Q805", limit: 20, minSitelinks: 1 },
  { cc: "OM", country: "Oman", region: "MEA", qid: "Q842", limit: 18, minSitelinks: 1 },
  { cc: "KW", country: "Kuwait", region: "MEA", qid: "Q817", limit: 15, minSitelinks: 1 },
  { cc: "QA", country: "Qatar", region: "MEA", qid: "Q846", limit: 15, minSitelinks: 1 },
  { cc: "BH", country: "Bahrain", region: "MEA", qid: "Q398", limit: 12, minSitelinks: 1 },
  { cc: "PS", country: "Palestine", region: "MEA", qid: "Q219060", limit: 18, minSitelinks: 1 },

  // 🌎 LATIN AMERICA & CARIBBEAN GAPS
  { cc: "VE", country: "Venezuela", region: "LATAM", qid: "Q717", limit: 40, minSitelinks: 1 },
  { cc: "EC", country: "Ecuador", region: "LATAM", qid: "Q736", limit: 35, minSitelinks: 1 },
  { cc: "BO", country: "Bolivia", region: "LATAM", qid: "Q750", limit: 25, minSitelinks: 1 },
  { cc: "PY", country: "Paraguay", region: "LATAM", qid: "Q733", limit: 20, minSitelinks: 1 },
  { cc: "UY", country: "Uruguay", region: "LATAM", qid: "Q77", limit: 18, minSitelinks: 1 },
  { cc: "CU", country: "Cuba", region: "LATAM", qid: "Q241", limit: 25, minSitelinks: 1 },
  { cc: "DO", country: "Dominican Republic", region: "LATAM", qid: "Q786", limit: 20, minSitelinks: 1 },
  { cc: "GT", country: "Guatemala", region: "LATAM", qid: "Q774", limit: 18, minSitelinks: 1 },
  { cc: "CR", country: "Costa Rica", region: "LATAM", qid: "Q800", limit: 18, minSitelinks: 1 },
  { cc: "PA", country: "Panama", region: "LATAM", qid: "Q804", limit: 15, minSitelinks: 1 },
  { cc: "HN", country: "Honduras", region: "LATAM", qid: "Q783", limit: 15, minSitelinks: 1 },
  { cc: "SV", country: "El Salvador", region: "LATAM", qid: "Q792", limit: 12, minSitelinks: 1 },
  { cc: "NI", country: "Nicaragua", region: "LATAM", qid: "Q811", limit: 12, minSitelinks: 1 },
  { cc: "JM", country: "Jamaica", region: "LATAM", qid: "Q766", limit: 12, minSitelinks: 1 },
  { cc: "HT", country: "Haiti", region: "LATAM", qid: "Q790", limit: 12, minSitelinks: 1 },
  { cc: "TT", country: "Trinidad and Tobago", region: "LATAM", qid: "Q754", limit: 8, minSitelinks: 1 },
  { cc: "GY", country: "Guyana", region: "LATAM", qid: "Q734", limit: 6, minSitelinks: 1 },
  { cc: "SR", country: "Suriname", region: "LATAM", qid: "Q730", limit: 6, minSitelinks: 1 },

  // 🇪🇺 EASTERN EUROPE, BALKANS, BALTICS, NORDIC & ISLAND GAPS
  { cc: "BG", country: "Bulgaria", region: "EU", qid: "Q219", limit: 30, minSitelinks: 1 },
  { cc: "RS", country: "Serbia", region: "EU", qid: "Q403", limit: 25, minSitelinks: 1 },
  { cc: "HR", country: "Croatia", region: "EU", qid: "Q224", limit: 20, minSitelinks: 1 },
  { cc: "BY", country: "Belarus", region: "EU", qid: "Q184", limit: 28, minSitelinks: 1 },
  { cc: "SK", country: "Slovakia", region: "EU", qid: "Q214", limit: 22, minSitelinks: 1 },
  { cc: "SI", country: "Slovenia", region: "EU", qid: "Q215", limit: 12, minSitelinks: 1 },
  { cc: "LT", country: "Lithuania", region: "EU", qid: "Q37", limit: 18, minSitelinks: 1 },
  { cc: "LV", country: "Latvia", region: "EU", qid: "Q211", limit: 16, minSitelinks: 1 },
  { cc: "EE", country: "Estonia", region: "EU", qid: "Q191", limit: 12, minSitelinks: 1 },
  { cc: "BA", country: "Bosnia and Herzegovina", region: "EU", qid: "Q225", limit: 15, minSitelinks: 1 },
  { cc: "AL", country: "Albania", region: "EU", qid: "Q222", limit: 15, minSitelinks: 1 },
  { cc: "MK", country: "North Macedonia", region: "EU", qid: "Q221", limit: 12, minSitelinks: 1 },
  { cc: "MD", country: "Moldova", region: "EU", qid: "Q217", limit: 12, minSitelinks: 1 },
  { cc: "IS", country: "Iceland", region: "EU", qid: "Q189", limit: 10, minSitelinks: 1 },
  { cc: "CY", country: "Cyprus", region: "EU", qid: "Q229", limit: 14, minSitelinks: 1 },
  { cc: "MT", country: "Malta", region: "EU", qid: "Q233", limit: 6, minSitelinks: 1 },

  // 🌏 SOUTH/SE ASIA & OCEANIA GAPS
  { cc: "LK", country: "Sri Lanka", region: "ASIA", qid: "Q854", limit: 25, minSitelinks: 1 },
  { cc: "NP", country: "Nepal", region: "ASIA", qid: "Q837", limit: 20, minSitelinks: 1 },
  { cc: "MM", country: "Myanmar", region: "ASIA", qid: "Q836", limit: 25, minSitelinks: 1 },
  { cc: "KH", country: "Cambodia", region: "ASIA", qid: "Q424", limit: 18, minSitelinks: 1 },
  { cc: "LA", country: "Laos", region: "ASIA", qid: "Q819", limit: 10, minSitelinks: 1 },
  { cc: "AF", country: "Afghanistan", region: "ASIA", qid: "Q889", limit: 20, minSitelinks: 1 },
  { cc: "PG", country: "Papua New Guinea", region: "AU", qid: "Q691", limit: 10, minSitelinks: 1 },
  { cc: "FJ", country: "Fiji", region: "AU", qid: "Q712", limit: 8, minSitelinks: 1 },
  { cc: "AU", country: "Australia", region: "AU", qid: "Q408", limit: 70, minSitelinks: 2 },
  { cc: "NZ", country: "New Zealand", region: "AU", qid: "Q664", limit: 25, minSitelinks: 1 },
  { cc: "RU", country: "Russia", region: "EU", qid: "Q159", limit: 160, minSitelinks: 3 },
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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

async function fetchStageACountry(t: CountryTarget, attempt = 1): Promise<StageASeed[]> {
  const query = `SELECT ?item (SAMPLE(?c) AS ?coord) ?sl WHERE {
  VALUES ?tp { ${UNI_TYPES.join(" ")} }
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
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) {
      if ((res.status === 429 || res.status >= 500) && attempt <= 3) {
        await sleep(2200 * attempt);
        return fetchStageACountry(t, attempt + 1);
      }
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
  } catch {
    if (attempt <= 2) {
      await sleep(2000 * attempt);
      return fetchStageACountry(t, attempt + 1);
    }
    return [];
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchWbEntitiesBatch(qids: string[], props: string, attempt = 1): Promise<Record<string, any>> {
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qids.join("|")}&props=${props}&languages=en|fr|es|pt|de|ja|ko|zh&format=json`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      if ((res.status === 429 || res.status >= 500) && attempt <= 3) {
        await sleep(1500 * attempt);
        return fetchWbEntitiesBatch(qids, props, attempt + 1);
      }
      return {};
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json = (await res.json()) as { entities?: Record<string, any> };
    return json.entities || {};
  } catch {
    if (attempt <= 2) {
      await sleep(1500 * attempt);
      return fetchWbEntitiesBatch(qids, props, attempt + 1);
    }
    return {};
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function firstClaimValue(claims: any, prop: string): any {
  const arr = claims?.[prop];
  if (!Array.isArray(arr) || arr.length === 0) return undefined;
  const pref = arr.find((c) => c?.rank === "preferred") || arr[0];
  return pref?.mainsnak?.datavalue?.value;
}

const NOISE_QID_TYPES = new Set([
  "Q9826", "Q159334", "Q9842", "Q16917", "Q180958", "Q2467461", "Q7075", "Q33506", "Q41176",
]);

const NOISE_NAME_RE =
  /^(Faculty of |Department of |Campus of |Library of |University Hospital|List of |Buildings of |Alumni of )|(\bHigh School\b|\bSecondary School\b|\bElementary School\b|\bMiddle School\b|\bMuseum\b|\bLibrary\b|\bHospital\b|\bStadium\b|\bArena\b|\bStation\b|\bObservatory\b|\bSeminary\b|\bLycée\b|\bCollège d'enseignement\b|\bEscuela Secundaria\b)/i;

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

function makeShortName(en: string): string {
  const clean = en.replace(/^The\s+/i, "").replace(/\s*\([^)]*\)\s*/g, " ").trim();
  if (clean.length <= 18) return clean;
  const shortened = clean
    .replace(/^(?:University|Université|Universidad|Universidade)\s+(?:of|de|du|des|da|do)\s+/i, "U ")
    .replace(/\s+(?:University|Université|Universidad|Universidade)$/i, "")
    .replace(/\s+Institute of Technology$/i, " Tech")
    .trim();
  if (shortened.length >= 3 && shortened.length <= 20) return shortened;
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
  const isTech = /tech|engineering|polytech|science|mines|ingenier|técnic|tecnológ/i.test(nameEn);
  const isBiz = /business|economics|commerce|management|finance|économ/i.test(nameEn);
  if (isBiz) {
    return [
      { name: "경영학", nameEn: "Business Administration", track: "business" },
      { name: "경제학", nameEn: "Economics", track: "business" },
      { name: "금융·재무학", nameEn: "Finance", track: "business" },
    ];
  }
  if (isTech) {
    return [
      { name: "컴퓨터공학", nameEn: "Computer Science", track: "stem" },
      { name: "전기전자공학", nameEn: "Electrical Engineering", track: "stem" },
      { name: "기계공학", nameEn: "Mechanical Engineering", track: "stem" },
      { name: "토목·건축공학", nameEn: "Civil & Architectural Engineering", track: "stem" },
    ];
  }
  const base: UniversityMajor[] = [
    { name: "컴퓨터공학", nameEn: "Computer Science", track: "stem" },
    { name: "경영학", nameEn: "Business Administration", track: "business" },
    { name: "경제학", nameEn: "Economics", track: "business" },
    { name: "공학부", nameEn: "Engineering", track: "stem" },
    { name: "사회과학", nameEn: "Social Sciences", track: "humanities" },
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
    if (["wikipedia.org", "facebook.com", "gov.in", "edu.cn"].includes(host)) return null;
    return host;
  } catch {
    return null;
  }
}

async function runPool<T>(items: T[], concurrency: number, fn: (item: T, idx: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < items.length) {
        const idx = next++;
        await fn(items[idx], idx);
      }
    })
  );
}

async function main() {
  const t0 = Date.now();
  let enriched: EnrichedWikiUni[] = [];

  if (fs.existsSync(CACHE_PATH) && process.argv.includes("--use-cache")) {
    enriched = JSON.parse(fs.readFileSync(CACHE_PATH, "utf8")) as EnrichedWikiUni[];
    console.log(`Loaded ${enriched.length} cached enriched rows.`);
  } else {
    const seenQid = new Set<string>();
    const seeds: StageASeed[] = [];
    let doneC = 0;

    await runPool(COUNTRY_TARGETS, 2, async (t) => {
      const rows = await fetchStageACountry(t);
      let added = 0;
      for (const r of rows) {
        if (seenQid.has(r.qid)) continue;
        seenQid.add(r.qid);
        seeds.push(r);
        added++;
      }
      doneC++;
      if (doneC % 15 === 0 || doneC === COUNTRY_TARGETS.length) {
        console.log(`[Stage A ${doneC}/${COUNTRY_TARGETS.length}] last=${t.cc}(+${added}) | total seeds=${seeds.length}`);
      }
      await sleep(220);
    });
    console.log(`Stage A complete: ${seeds.length} unique university QIDs in ${Math.round((Date.now() - t0) / 1000)}s`);

    // Stage B: Hydrate labels & claims (50 per batch, concurrency 5)
    const batches: StageASeed[][] = [];
    for (let i = 0; i < seeds.length; i += 50) batches.push(seeds.slice(i, i + 50));

    const cityQids = new Set<string>();
    const enrichedMap = new Map<string, EnrichedWikiUni>();
    let doneB = 0;

    await runPool(batches, 5, async (batch) => {
      const qids = batch.map((s) => s.qid);
      const entities = await fetchWbEntitiesBatch(qids, "labels|claims");
      for (const s of batch) {
        const ent = entities[s.qid];
        if (!ent) continue;
        const claims = ent.claims || {};
        const isDissolved = Array.isArray(claims.P576) && claims.P576.length > 0;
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

        const enLbl =
          ent.labels?.en?.value ||
          ent.labels?.fr?.value ||
          ent.labels?.es?.value ||
          ent.labels?.pt?.value ||
          ent.labels?.de?.value;

        enrichedMap.set(s.qid, {
          ...s,
          en: enLbl,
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
      doneB++;
      if (doneB % 20 === 0 || doneB === batches.length) {
        console.log(`[Stage B] hydrated ${doneB}/${batches.length} batches (${enrichedMap.size} unis)`);
      }
    });

    // Stage C: City names
    const cityArr = Array.from(cityQids);
    const cityBatches: string[][] = [];
    for (let i = 0; i < cityArr.length; i += 50) cityBatches.push(cityArr.slice(i, i + 50));
    const cityLabelMap = new Map<string, string>();
    await runPool(cityBatches, 5, async (batch) => {
      const entities = await fetchWbEntitiesBatch(batch, "labels");
      for (const cid of batch) {
        const lbl =
          entities[cid]?.labels?.en?.value ||
          entities[cid]?.labels?.fr?.value ||
          entities[cid]?.labels?.es?.value ||
          entities[cid]?.labels?.pt?.value;
        if (lbl) cityLabelMap.set(cid, lbl);
      }
    });
    console.log(`[Stage C] hydrated ${cityLabelMap.size}/${cityArr.length} city names`);

    enriched = Array.from(enrichedMap.values()).map((u) => ({
      ...u,
      city: u.cityQid ? cityLabelMap.get(u.cityQid) : undefined,
    }));
    fs.writeFileSync(CACHE_PATH, JSON.stringify(enriched), "utf8");
  }

  // Merge into data/universities.json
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
        .filter((w) => w.length >= 3 && !["university", "universite", "universidad", "universidade", "college", "institute", "school", "national", "state", "the", "and", "for"].includes(w))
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
  let skippedNoise = 0;
  let skippedDup = 0;
  const addedByCC: Record<string, number> = {};

  for (const r of enriched) {
    if (r.isDissolved || r.isNoiseType) {
      skippedNoise++;
      continue;
    }
    const enName = (r.en || "").trim();
    if (!enName || enName.length < 4 || /^Q\d+$/.test(enName)) {
      skippedNoise++;
      continue;
    }
    if (NOISE_NAME_RE.test(enName)) {
      skippedNoise++;
      continue;
    }
    // Require website OR logo OR sitelinks >= 2 for larger countries (sitelinks >= 1 allowed for underrepresented African/small nations!)
    if (!r.website && !r.logoFile && !r.coatFile && r.sitelinks < 2 && ["RU", "AU", "EG", "NG", "ZA"].includes(r.cc)) {
      skippedNoise++;
      continue;
    }

    const enKey = normNameKey(enName);
    const koKey = r.ko ? normNameKey(r.ko) : "";
    const dom = extractDomain(r.website);

    if ((dom && existingDomains.has(dom)) || existingNameKeys.has(enKey) || (koKey && existingNameKeys.has(koKey))) {
      skippedDup++;
      continue;
    }

    const rTokens = tokenize(enName);
    let coordDup = false;
    for (const ex of existingCoords) {
      if (Math.abs(ex.lat - r.lat) < 0.015 && Math.abs(ex.lng - r.lng) < 0.015) {
        let overlap = 0;
        for (const tok of rTokens) if (ex.tokens.has(tok)) overlap++;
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
    if (!slug || slug.length < 3) slug = `uni-${r.qid.toLowerCase()}`;
    if (existingSlugs.has(slug)) {
      const withCc = `${slug}-${r.cc.toLowerCase()}`;
      slug = existingSlugs.has(withCc) ? `${slug}-${r.qid.toLowerCase()}` : withCc;
    }

    const city = (r.city || r.country)
      .replace(/\s+(Province|Governorate|Region|District|State|Department|Municipality|Prefecture|Oblast|County|Metropolitan\s+City)$/i, "")
      .replace(/^City of\s+/i, "")
      .trim() || r.country;

    const color = pickColor(slug);
    const logoUrl = buildLogoUrl(r);
    const coverPhotoUrl = buildPhotoUrl(r);
    const hasMedical = /medical|medicine|health sciences|pharmacy|dental|médecine|medicina/i.test(enName);
    const yieldRate = Math.round(Math.min(66, Math.max(24, 24 + Math.log2(r.sitelinks + 1) * 7.0)) * 10) / 10;
    const members = Math.max(120, Math.min(4000, Math.round(r.sitelinks * 30 + 130)));

    const profile: UniversityProfile = {
      slug,
      name: {
        ko: r.ko || enName,
        en: enName,
        zh: r.zh || enName,
        ja: r.ja || enName,
      },
      shortName: makeShortName(enName),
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
      majors: makeCompactMajors(enName, hasMedical),
      yieldRate,
      members,
      coverGradient: `linear-gradient(135deg, ${color} 0%, #0f172a 100%)`,
      description: {
        ko: `${city}(${r.country})에 위치한 ${r.ko || enName}의 CrossAdmit 동시합격 통계, 합격 DB 및 대학 라운지입니다.`,
        en: `Cross-admit statistics, admissions records, and university hub for ${enName} in ${city}, ${r.country}.`,
        zh: `位于 ${city}（${r.country}）的 ${r.zh || enName} CrossAdmit 双录取统计与招生主页。`,
        ja: `${city}（${r.country}）にある${r.ja || enName}のCrossAdmit併願統計・合格DBページ。`,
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
    if (koKey) existingNameKeys.add(koKey);
    if (dom) existingDomains.set(dom, profile);
    existingCoords.push({ lat: r.lat, lng: r.lng, tokens: rTokens, u: profile });

    addedCount++;
    addedByCC[r.cc] = (addedByCC[r.cc] || 0) + 1;
  }

  fs.writeFileSync(UNI_PATH, JSON.stringify(existing), "utf8");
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
  fs.writeFileSync(UNI_LITE_PATH, JSON.stringify(lite), "utf8");

  const afSet = new Set(["ZA","EG","NG","KE","MA","DZ","TN","GH","ET","TZ","UG","SN","CI","CM","ZW","ZM","BW","NA","RW","SD","LY","AO","MZ","MG","MU","ML","BF","BJ","TG","NE","TD","CD","CG","GA","MW","SL","LR","GM","SO","ER","DJ","SC","CV","SZ","LS","MR","GN","GW","GQ","CF","SS","BI","KM","ST"]);
  const afTotal = existing.filter((u) => afSet.has(u.countryCode)).length;
  const afCountries = new Set(existing.filter((u) => afSet.has(u.countryCode)).map((u) => u.countryCode)).size;
  const allCountries = new Set(existing.map((u) => u.countryCode)).size;

  console.log("\n=== AFRICA & SPARSE WORLD MAP EXPANSION COMPLETE ===");
  console.log({
    elapsedSec: Math.round((Date.now() - t0) / 1000),
    addedCount,
    totalUniversities: existing.length,
    totalCountries: allCountries,
    africaTotalUnis: afTotal,
    africaCountriesCovered: afCountries,
    skippedNoise,
    skippedDup,
  });
  console.log(
    "Top 30 countries added:",
    Object.entries(addedByCC)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
      .map(([k, v]) => `${k}:+${v}`)
      .join(", ")
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
