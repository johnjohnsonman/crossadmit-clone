import fs from "fs";
import path from "path";
import zlib from "zlib";
import { getMapUniDetail, getMapUniSummary } from "./mapStore";
import { getTrackGroupBySlugOrName, getUniversityBySlugOrName, type ComputedComparison } from "./dataStore";
import type { UniversityProfile } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");

interface LeanUnivMaps {
  list: UniversityProfile[];
  bySlug: Map<string, UniversityProfile>;
  byName: Map<string, UniversityProfile>;
}

let cachedLean: LeanUnivMaps | null = null;

function ensureLeanUniversities(): LeanUnivMaps | null {
  if (cachedLean) return cachedLean;
  const gzPath = path.join(DATA_DIR, "univ-profiles-lean.json.gz");
  if (!fs.existsSync(gzPath)) return null;

  try {
    const raw = JSON.parse(
      zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf8")
    ) as Array<Partial<UniversityProfile>>;

    const list: UniversityProfile[] = raw.map((u) => ({
      slug: u.slug || "",
      name: u.name || { ko: "", en: "", zh: "", ja: "" },
      shortName: u.shortName || "",
      country: u.country || "",
      countryCode: u.countryCode || "",
      region: u.region || "US",
      city: u.city || "",
      lat: u.lat ?? 0,
      lng: u.lng ?? 0,
      type: u.type || "해외",
      color: u.color || "#18181B",
      logoUrl: u.logoUrl,
      coverPhotoUrl: u.coverPhotoUrl,
      coverGradient: u.coverGradient || `linear-gradient(135deg, ${u.color || "#18181B"}, #0f172a)`,
      hasMedical: Boolean(u.hasMedical),
      yieldRate: u.yieldRate ?? 50,
      members: u.members ?? 100,
      website: u.website || "",
      description: u.description || { ko: "", en: "", zh: "", ja: "" },
      officialStats: u.officialStats,
      highlights: u.highlights,
      studyInKorea: u.studyInKorea,
      majors: [],
      notices: [],
      freePosts: [],
      news: [],
      gallery: u.gallery || [],
      youtube: u.youtube || [],
      lifeQA: [],
      careerPosts: [],
    }));

    const bySlug = new Map<string, UniversityProfile>();
    const byName = new Map<string, UniversityProfile>();
    for (const u of list) {
      bySlug.set(u.slug.toLowerCase(), u);
      byName.set(u.name.ko.toLowerCase(), u);
      byName.set(u.name.en.toLowerCase(), u);
      if (u.shortName) byName.set(u.shortName.toLowerCase(), u);
    }

    cachedLean = { list, bySlug, byName };
    return cachedLean;
  } catch (err) {
    console.error("[fastUnivStore] Failed to load univ-profiles-lean.json.gz:", err);
    return null;
  }
}

const LEGACY_SLUG_MAP: Record<string, string> = {
  "seoul-national": "snu",
  sungkunkwan: "skku",
  chungang: "cau",
  "seoul-city": "uos",
  kyunghee: "khu",
  pusan: "pnu",
  berkeley: "uc-berkeley",
};

export function getLeanUniversityBySlugOrName(slugOrName: string): UniversityProfile | undefined {
  let decoded = slugOrName || "";
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // keep raw if malformed URI
  }
  const key = decoded.trim().toLowerCase();
  if (!key) return undefined;

  const track = getTrackGroupBySlugOrName(key);
  if (track) return track.profile;

  const maps = ensureLeanUniversities();
  if (!maps) {
    return getUniversityBySlugOrName(slugOrName);
  }

  const direct = maps.bySlug.get(key);
  if (direct) return direct;

  const aliasedSlug = LEGACY_SLUG_MAP[key];
  if (aliasedSlug) {
    const aliased = maps.bySlug.get(aliasedSlug);
    if (aliased) return aliased;
  }

  const exactName = maps.byName.get(key);
  if (exactName) return exactName;

  // Substring fallback (matches e.g. /univ/jeonbuk, /univ/kyungsung, /univ/서울대)
  return maps.list.find(
    (u) =>
      u.name.ko.toLowerCase().includes(key) ||
      u.name.en.toLowerCase().includes(key)
  );
}

/**
 * Builds top cross-admit comparisons for a university in <1ms using prebuilt
 * map-details.json.gz + univ-profiles-lean.json.gz (avoids parsing 91MB of crossadmit + admissions JSON!).
 */
export function buildLeanComparisonsForUniversity(uni: UniversityProfile): ComputedComparison[] {
  const detail = getMapUniDetail(uni.slug);
  if (!detail || !Array.isArray(detail.rivals) || detail.rivals.length === 0) {
    return [];
  }
  const maps = ensureLeanUniversities();

  return detail.rivals.slice(0, 40).map((r) => {
    const rivalProfile = maps?.bySlug.get(r.slug.toLowerCase());
    const total = r.total;
    const pct1 = Math.round(r.winRate * 10) / 10;
    const pct2 = Math.round((100 - pct1) * 10) / 10;
    const margin =
      total > 0 ? Math.round(1.96 * Math.sqrt((pct1 * (100 - pct1)) / total) * 10) / 10 : 0;

    return {
      id: `${uni.slug}-vs-${r.slug}`,
      isCurated: false,
      category: "rival",
      badge: "VS",
      tag: "cross-admit",
      university1: uni.name.ko,
      university2: r.name.ko,
      slug1: uni.slug,
      slug2: r.slug,
      short1: uni.shortName,
      short2: r.shortName,
      color1: uni.color || "#18181B",
      color2: rivalProfile?.color || "#52525B",
      publicGuess1: 50,
      title: {
        ko: `${uni.name.ko} vs ${r.name.ko}`,
        en: `${uni.name.en} vs ${r.name.en}`,
        zh: `${uni.name.zh || uni.name.en} vs ${r.name.zh || r.name.en}`,
        ja: `${uni.name.ja || uni.name.en} vs ${r.name.ja || r.name.en}`,
      },
      subtitle: {
        ko: `실측 복수합격 n=${total}`,
        en: `Verified cross-admits n=${total}`,
        zh: `实测同时录取 n=${total}`,
        ja: `実測W合格 n=${total}`,
      },
      insight: { ko: "", en: "", zh: "", ja: "" },
      totalAdmitted: total,
      choseUniversity1: r.wins,
      choseUniversity2: r.losses,
      percentage1: pct1,
      percentage2: pct2,
      confidenceInterval1: {
        min: Math.max(0, Math.round((pct1 - margin) * 10) / 10),
        max: Math.min(100, Math.round((pct1 + margin) * 10) / 10),
      },
      confidenceInterval2: {
        min: Math.max(0, Math.round((pct2 - margin) * 10) / 10),
        max: Math.min(100, Math.round((pct2 + margin) * 10) / 10),
      },
      ciMargin: `±${margin}%`,
      reasonsLeft: [],
      reasonsRight: [],
      subBreakdown: [],
    };
  });
}

export function getLeanUniversityDbCount(slug: string): number {
  const summary = getMapUniSummary(slug);
  return summary?.dbCount ?? 0;
}
