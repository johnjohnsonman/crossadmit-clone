import { NextResponse } from "next/server";
import {
  fetchLiveCrossAdmitsFromSupabase,
  fetchLiveAdmissionsFromSupabase,
} from "@/lib/supabase";
import { buildHomeSsrSnapshot } from "@/lib/homeSnapshot";
import {
  isSpecialTrackKey,
  type SpecialTrackKey,
} from "@/lib/specialTracks";
import { getReviewQualityBoost } from "@/lib/reviewQuality";
import {
  getDbEngageIndex,
  getHiddenRecordIds,
  getPopularDbPicks,
} from "@/lib/dbEngageStore";
import {
  loadPrebuiltMeta,
  loadPrebuiltBaseDataset,
  overlayLiveSupabaseRecords,
  hydrateCompactRecord,
  getCompactSchoolRole,
  getCompactSearchText,
  getCompactRecordCountries,
  TRACK_BIT_BY_KEY,
  type CompactIndexedDataset,
  type CompactLiveWireRecord,
} from "@/lib/livewirePrebuilt";
import type {
  LocalizedText,
  WorldRegion,
} from "@/lib/types";

export type ProgramTrack = "undergrad" | "mba" | "grad" | "law" | "transfer" | "kr";
export type TestCategory = "SAT/ACT" | "GMAT/GRE" | "LSAT" | "KR" | "IB/AP" | "OTHER";

export interface LiveWireSchoolBadge {
  name: string;
  nameLocalized?: LocalizedText;
  slug?: string;
  shortName: string;
  color: string;
  logoUrl?: string;
  major?: string;
  region?: WorldRegion;
  country?: string;
  countryCode?: string;
  lat?: number;
  lng?: number;
}

export interface LiveWireSchoolFacet {
  slug: string;
  name: string;
  nameLocalized: LocalizedText;
  shortName: string;
  color: string;
  logoUrl?: string;
  region: WorldRegion;
  country: string;
  countryCode: string;
  city: string;
  lat: number;
  lng: number;
  count: number; // Total applied (enrolled + admitted + waitlisted + rejected)
  enrolledCount: number;
  alsoAdmittedCount: number;
  waitlistedCount: number;
  appliedCount?: number;
  rejectedCount: number;
  yieldRate: number;
  coverPhotoUrl?: string;
}

export interface LiveWireRecord {
  id: string;
  detailHref: string;
  registeredUniversity: string;
  registeredNameLocalized?: LocalizedText;
  registeredSlug?: string;
  registeredShort: string;
  registeredColor: string;
  registeredLogoUrl?: string;
  registeredRegion: WorldRegion;
  registeredCountry: string;
  registeredCountryCode: string;
  registeredLat?: number;
  registeredLng?: number;
  major: string;
  majorCategory?: string;
  alsoAdmitted: LiveWireSchoolBadge[];
  waitlistedSchools: LiveWireSchoolBadge[];
  appliedSchools?: LiveWireSchoolBadge[];
  rejectedSchools: LiveWireSchoolBadge[];
  regions: WorldRegion[];
  offerCount: number;
  year: number;
  programTrack: ProgramTrack;
  admissionType: string;
  status: "등록" | "합격" | "대기" | "지원" | "불합격";
  gpa?: string;
  testScore?: string;
  testCategory?: TestCategory;
  apIb?: string;
  scholarship?: string;
  extracurriculars?: string[];
  review?: string;
  reasonTags?: string[];
  verified: boolean;
  isUserSubmitted?: boolean;
  sourceLabel: string;
  createdAt: string;
  likes?: number;
  commentCount?: number;
  isPopularPick?: boolean;
  popularBadge?: string;
}

const CDN_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
};

const META_CDN_HEADERS = {
  "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400",
};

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

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function seededRecordHash(seed: number, id: string): number {
  let h = ((seed >>> 0) ^ 2166136261) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Ultra-fast, 100% duplicate-free paginated random permutation:
 * - For n <= 4,000: full seeded FNV-1a hash shuffle (< 1ms)
 * - For n > 4,000 (up to 105,000+): O(limit) bijective coprime affine permutation (< 0.05ms!)
 * Splits rich records (with specs or review) first so page 1 is always high-signal AND genuinely random!
 */
function seededRandomPageSlice(
  arr: CompactLiveWireRecord[],
  offset: number,
  limit: number,
  seed: number,
  pinnedId?: string | null
): CompactLiveWireRecord[] {
  const n = arr.length;
  if (n === 0 || offset >= n) return [];

  const s = (Math.abs(Math.floor(seed)) || 1) >>> 0;

  let pinned: CompactLiveWireRecord | null = null;
  const pool = pinnedId
    ? arr.filter((r) => {
        if (r.id === pinnedId) {
          pinned = r;
          return false;
        }
        return true;
      })
    : arr;

  const permuteSingleBucket = (
    bucket: CompactLiveWireRecord[],
    bOffset: number,
    bLimit: number,
    bSeed: number
  ): CompactLiveWireRecord[] => {
    const m = bucket.length;
    if (m === 0 || bOffset >= m || bLimit <= 0) return [];
    if (m <= 4000) {
      return [...bucket]
        .sort((a, b) => seededRecordHash(bSeed, a.id) - seededRecordHash(bSeed, b.id))
        .slice(bOffset, bOffset + bLimit);
    }
    const start = bSeed % m;
    let stride = Math.floor(((bSeed * 2654435761) >>> 0) % m);
    if (stride < 2) stride = Math.max(2, Math.floor(m * 0.61803398875));
    while (gcd(stride, m) !== 1) {
      stride = (stride + 1) % m;
      if (stride < 1) stride = 1;
    }
    const end = Math.min(m, bOffset + bLimit);
    const out: CompactLiveWireRecord[] = [];
    for (let k = bOffset; k < end; k++) {
      const idx = (start + ((k * stride) % m)) % m;
      out.push(bucket[idx]);
    }
    return out;
  };

  // Partition into rich records (has GPA / test score / review) vs rest in one O(n) pass
  const rich: CompactLiveWireRecord[] = [];
  const rest: CompactLiveWireRecord[] = [];
  for (let i = 0; i < pool.length; i++) {
    const r = pool[i];
    if (r.gp || r.ts || r.rv) rich.push(r);
    else rest.push(r);
  }

  const result: CompactLiveWireRecord[] = [];
  let remOffset = offset;
  let remLimit = limit;

  if (pinned) {
    if (remOffset === 0) {
      result.push(pinned);
      remLimit--;
    } else {
      remOffset--;
    }
  }

  if (remLimit > 0 && remOffset < rich.length) {
    const take = permuteSingleBucket(rich, remOffset, remLimit, s);
    result.push(...take);
    remLimit -= take.length;
    remOffset = 0;
  } else {
    remOffset -= rich.length;
  }

  if (remLimit > 0 && rest.length > 0) {
    const take = permuteSingleBucket(rest, Math.max(0, remOffset), remLimit, s ^ 0x9e3779b9);
    result.push(...take);
  }

  return result;
}

let liveOverlayCache: {
  at: number;
  sig: string;
  data: CompactIndexedDataset;
} | null = null;

async function getCompactDatasetCached(forceFresh = false): Promise<CompactIndexedDataset> {
  const now = Date.now();
  if (!forceFresh && liveOverlayCache && now - liveOverlayCache.at < 120_000) {
    return liveOverlayCache.data;
  }

  // Start Supabase fetch concurrently while loading prebuilt gzipped bundle from disk!
  const supaPromise = Promise.all([
    fetchLiveCrossAdmitsFromSupabase(forceFresh),
    fetchLiveAdmissionsFromSupabase(forceFresh),
  ]);

  const base = loadPrebuiltBaseDataset();
  if (!base) {
    throw new Error("livewire-prebuilt.json.gz missing");
  }

  const [liveCa, liveAdm] = await supaPromise;
  const sig = `${liveCa.length}:${liveCa[0]?.id || ""}|${liveAdm.length}:${liveAdm[0]?.id || ""}`;

  if (!forceFresh && liveOverlayCache && liveOverlayCache.sig === sig) {
    liveOverlayCache.at = now;
    return liveOverlayCache.data;
  }

  const merged = overlayLiveSupabaseRecords(base, liveCa, liveAdm);
  liveOverlayCache = { at: now, sig, data: merged };
  return merged;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode") || "full";
    const forceFresh = searchParams.get("fresh") === "1";
    const respHeaders = forceFresh
      ? { "Cache-Control": "no-store, max-age=0" }
      : CDN_HEADERS;

    // 1. Ultra-fast ticker (<15ms cold, <1ms warm)
    if (mode === "ticker") {
      const snap = buildHomeSsrSnapshot();
      const krRich = snap.featuredRecords
        .filter((r) => r.offerCount >= 2 && r.registeredRegion === "KR")
        .slice(0, 13);
      const globalRich = snap.featuredRecords
        .filter((r) => r.offerCount >= 2 && r.registeredRegion !== "KR" && (r.testScore || r.gpa || r.scholarship))
        .slice(0, 13);

      const tickerItems: Array<{
        id: string;
        href: string;
        offerCount: number;
        registeredShort: string;
        registeredName: string;
        registeredColor: string;
        major: string;
        alsoShorts: string[];
        specBadge: string;
        scholarship?: string;
        reviewSnippet?: string;
        year: number;
      }> = [];

      const maxLen = Math.max(krRich.length, globalRich.length);
      for (let i = 0; i < maxLen; i++) {
        for (const src of [krRich[i], globalRich[i]]) {
          if (!src) continue;
          const firstOtherSlug = src.alsoAdmitted.find((a) => a.slug)?.slug;
          const href =
            src.registeredSlug && firstOtherSlug
              ? `/vs/${src.registeredSlug}-vs-${firstOtherSlug}`
              : src.detailHref;
          tickerItems.push({
            id: src.id,
            href,
            offerCount: src.offerCount,
            registeredShort: src.registeredShort,
            registeredName: src.registeredUniversity,
            registeredColor: src.registeredColor,
            major: src.major,
            alsoShorts: src.alsoAdmitted.slice(0, 3).map((a) => a.shortName),
            specBadge: [src.gpa ? `GPA ${src.gpa}` : "", src.testScore || ""].filter(Boolean).join(" · "),
            scholarship: src.scholarship,
            reviewSnippet: src.review ? src.review.slice(0, 72) : undefined,
            year: src.year,
          });
        }
      }

      return NextResponse.json(
        {
          success: true,
          totalRecords: snap.totalRawCount,
          multiOfferCount: snap.multiOfferCount,
          items: tickerItems.slice(0, 26),
        },
        { headers: CDN_HEADERS }
      );
    }

    // 2. Ultra-fast featured (<15ms cold)
    if (mode === "featured") {
      const snap = buildHomeSsrSnapshot();
      return NextResponse.json(
        {
          success: true,
          summary: {
            total: snap.totalRawCount,
            multi2Plus: snap.multiOfferCount,
          },
          records: snap.featuredRecords,
        },
        { headers: CDN_HEADERS }
      );
    }

    // 3. Dedicated globally CDN-cached metadata endpoint (~15ms cold, ~40ms CDN HIT!)
    if (mode === "meta") {
      const meta = loadPrebuiltMeta();
      if (meta) {
        const baseForCountries = loadPrebuiltBaseDataset();
        const fallbackCountryCounts: Record<string, number> = {};
        if (!baseForCountries) {
          for (const f of meta.schoolFacets || []) {
            const cc = (f.countryCode || "").toUpperCase();
            if (cc) fallbackCountryCounts[cc] = (fallbackCountryCounts[cc] || 0) + f.enrolledCount;
          }
        }
        return NextResponse.json(
          {
            success: true,
            summary: meta.summary,
            regionCounts: meta.regionCounts,
            countryCounts: baseForCountries?.countryCounts || fallbackCountryCounts,
            schoolFacets: meta.schoolFacets,
            admissionTypeFacets: meta.admissionTypeFacets,
            majorFacets: meta.majorFacets,
            topPairs: meta.topPairs,
            availableYears: meta.availableYears,
            specialTrackCounts: meta.specialTrackCounts,
          },
          { headers: forceFresh ? { "Cache-Control": "no-store, max-age=0" } : META_CDN_HEADERS }
        );
      }
    }

    const dataset = await getCompactDatasetCached(forceFresh);
    const {
      records,
      uniBySlug,
      schoolFacets,
      facetBySlug,
      bySchoolSlug,
      byRegion,
      byCountry,
      regionCounts,
      countryCounts,
      admissionTypeFacets,
      majorFacets,
      topPairs,
      summary,
      availableYears,
      specialTrackCounts,
    } = dataset;

    // 4. Fast Server-Side Filtered + Paginated Query Mode (~60-120KB raw / ~18KB brotli!)
    if (mode === "query") {
      const schoolsParam = (searchParams.get("schools") || "").trim();
      const selectedSchools = schoolsParam
        ? Array.from(
            new Set(
              schoolsParam
                .split(",")
                .map((s) => s.trim().toLowerCase())
                .filter((s) => Boolean(s) && s !== "all")
            )
          )
        : [];
      const singleRoleFilter = (searchParams.get("singleRole") || "ALL").toUpperCase();
      const pairChoiceSide = (searchParams.get("pairSide") || "ALL").toUpperCase();
      const trackParam = searchParams.get("track");
      const trackFilter: SpecialTrackKey | "ALL" = isSpecialTrackKey(trackParam)
        ? (trackParam.toLowerCase() as SpecialTrackKey)
        : "ALL";
      const trackBit = trackFilter !== "ALL" ? TRACK_BIT_BY_KEY[trackFilter] : 0;
      const programTrack = (searchParams.get("programTrack") || "ALL").toLowerCase();
      const testFilter = searchParams.get("test") || "ALL";
      const regionFilterRaw = (searchParams.get("region") || "ALL").toUpperCase();
      const countryParamRaw = (searchParams.get("country") || "ALL").toUpperCase();
      // Allow either ?country=FR or ?region=CC:FR seamlessly
      const countryFilter =
        countryParamRaw !== "ALL"
          ? countryParamRaw === "UK"
            ? "GB"
            : countryParamRaw
          : regionFilterRaw.startsWith("CC:")
          ? regionFilterRaw.slice(3) === "UK"
            ? "GB"
            : regionFilterRaw.slice(3)
          : "ALL";
      const regionFilter = regionFilterRaw.startsWith("CC:") ? "ALL" : regionFilterRaw;
      const offerFilter = searchParams.get("offers") || "ALL";
      const outcomeFilter = (searchParams.get("outcome") || "ALL").toUpperCase();
      const yearFilter = searchParams.get("year") || "ALL";
      const typeFilter = searchParams.get("type") || "ALL";
      const majorFilter = searchParams.get("major") || "ALL";
      const specsOnly = searchParams.get("specs") === "1";
      const reviewOnly = searchParams.get("review") === "1";
      const scholarshipOnly = searchParams.get("scholarship") === "1";
      const qRaw = (searchParams.get("q") || "").trim();
      const q = qRaw.toLowerCase();
      const sortBy = searchParams.get("sort") || "random";
      const seedParam = parseInt(searchParams.get("seed") || "0", 10);
      const randomSeed =
        Number.isFinite(seedParam) && seedParam > 0
          ? seedParam
          : Math.floor(Math.random() * 999_999) + 1;
      const submittedId = searchParams.get("submitted") || null;
      const isExport = searchParams.get("export") === "1";
      const includeMeta = searchParams.get("meta") === "1";
      const includeMap = searchParams.get("includeMap") === "1";
      const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10) || 0);
      const maxLimit = isExport ? 5000 : 500;
      const defaultLimit = isExport ? 5000 : 60;
      const limit = Math.min(
        maxLimit,
        Math.max(1, parseInt(searchParams.get("limit") || String(defaultLimit), 10) || defaultLimit)
      );

      // Start from the smallest inverted-index pool
      let candidatePool: CompactLiveWireRecord[] = records;
      let preFilteredSchool: string | null = null;
      let preFilteredRegion = false;
      let preFilteredCountry = false;

      if (selectedSchools.length > 0) {
        let bestSlug = selectedSchools[0];
        let bestArr = bySchoolSlug.get(bestSlug) || [];
        for (let i = 1; i < selectedSchools.length; i++) {
          const arr = bySchoolSlug.get(selectedSchools[i]) || [];
          if (arr.length < bestArr.length) {
            bestArr = arr;
            bestSlug = selectedSchools[i];
          }
        }
        candidatePool = bestArr;
        preFilteredSchool = bestSlug;
      } else if (countryFilter !== "ALL") {
        candidatePool = byCountry.get(countryFilter) || [];
        preFilteredCountry = true;
      } else if (regionFilter !== "ALL") {
        candidatePool = byRegion.get(regionFilter) || [];
        preFilteredRegion = true;
      }

      const matchedAliasSlugs = q
        ? Object.entries(SCHOOL_ALIASES)
            .filter(([, aliases]) => aliases.some((a) => a.toLowerCase() === q))
            .map(([slug]) => slug)
        : [];
      const isPureMedQuery = /^(?:의예|의예과|의대|의학과)$/.test(q);
      const majorFilterLower = majorFilter !== "ALL" ? majorFilter.toLowerCase() : "";

      const isAdmittedCompactRole = (
        role: "ENROLLED" | "ADMITTED" | "WAITLISTED" | "APPLIED" | "REJECTED" | null
      ) => role === "ENROLLED" || role === "ADMITTED";

      const [engageIndex, popularPicks, hiddenIds] = await Promise.all([
        getDbEngageIndex(forceFresh),
        getPopularDbPicks(forceFresh),
        getHiddenRecordIds(forceFresh),
      ]);
      const pickById = new Map(popularPicks.map((p) => [p.recordId, p]));
      const engageCounts = engageIndex.counts || {};

      const baseFiltered = candidatePool.filter((r) => {
        if (hiddenIds.size > 0 && hiddenIds.has(r.id)) return false;
        if (selectedSchools.length >= 2) {
          // Cross-Admit comparison mode (2+ schools selected):
          // STRICTLY require the applicant to have been ADMITTED (ENROLLED or ADMITTED)
          // to EVERY selected school — NEVER count Waitlisted or Rejected as cross-admit!
          for (const slug of selectedSchools) {
            if (!isAdmittedCompactRole(getCompactSchoolRole(r, slug))) return false;
          }
        } else {
          for (const slug of selectedSchools) {
            if (slug === preFilteredSchool) continue;
            if (getCompactSchoolRole(r, slug) === null) return false;
          }
        }

        // O(1) bitmask track filter!
        if (trackBit !== 0 && ((r.tk || 0) & trackBit) === 0) {
          return false;
        }

        if (programTrack !== "all" && r.pt !== programTrack) {
          return false;
        }

        if (testFilter !== "ALL" && r.tc !== testFilter) {
          return false;
        }

        if (countryFilter !== "ALL" && !preFilteredCountry) {
          const countries = getCompactRecordCountries(r, uniBySlug);
          if (!countries.has(countryFilter)) return false;
        }

        if (regionFilter !== "ALL" && !preFilteredRegion) {
          const matchesReg = (code: string | undefined) => {
            if (!code) return false;
            if (regionFilter === "EU") return code === "EU" || code === "UK";
            return code === regionFilter;
          };
          const inRegion = matchesReg(r.rr) || r.rg.some((reg) => matchesReg(reg));
          if (!inRegion) return false;
        }

        if (offerFilter === "2+" && r.oc < 2) return false;
        if (offerFilter === "3+" && r.oc < 3) return false;
        if (offerFilter === "4+" && r.oc < 4) return false;
        if (offerFilter === "1" && r.oc !== 1) return false;

        if (outcomeFilter === "ENROLLED" && r.st !== "등록") return false;
        if (outcomeFilter === "ADMITTED" && r.st !== "등록" && r.st !== "합격") return false;
        if (outcomeFilter === "HAS_WAITLIST" && r.st !== "대기" && (!r.wl || r.wl.length === 0)) return false;
        if (outcomeFilter === "HAS_APPLIED" && r.st !== "지원" && (!r.apl || r.apl.length === 0)) return false;
        if (outcomeFilter === "APPLIED_ONLY" && r.st !== "지원") return false;
        if (outcomeFilter === "HAS_REJECTED" && r.st !== "불합격" && (!r.rj || r.rj.length === 0)) return false;
        if (outcomeFilter === "REJECTED_ONLY" && r.st !== "불합격") return false;

        if (yearFilter === "2022-") {
          if (r.yr > 2022) return false;
        } else if (yearFilter !== "ALL" && String(r.yr) !== yearFilter) {
          return false;
        }

        if (typeFilter !== "ALL" && r.at !== typeFilter) return false;
        if (majorFilter !== "ALL") {
          const cat = r.mc || "";
          const mLow = (r.mj || "").toLowerCase();
          if (cat !== majorFilter && !mLow.includes(majorFilterLower)) return false;
        }
        if (specsOnly && !r.gp && !r.ts && !r.sc) return false;
        if (reviewOnly && !r.rv) return false;
        if (scholarshipOnly && !r.sc) return false;

        if (q) {
          if (matchedAliasSlugs.some((slug) => getCompactSchoolRole(r, slug) !== null)) {
            return true;
          }
          const hay = getCompactSearchText(r, uniBySlug);
          if (isPureMedQuery) {
            if (!/(?<![한치수])(?:의예|의대|의학과|의과대)/.test(hay)) return false;
          } else if (!hay.includes(q)) {
            return false;
          }
        }

        return true;
      });

      const isSingleMode = selectedSchools.length === 1;
      const isPairMode = selectedSchools.length === 2;
      const primarySchoolSlug = selectedSchools[0] || null;
      const secondSchoolSlug = selectedSchools[1] || null;

      let singleSchoolStats: {
        total: number;
        enrolled: number;
        admittedTotal: number;
        waitlisted: number;
        applied: number;
        rejected: number;
        topCompanions: Array<{ slug: string; count: number; facet: LiveWireSchoolFacet }>;
      } | null = null;

      if (isSingleMode && primarySchoolSlug) {
        let enrolled = 0;
        let admittedTotal = 0;
        let waitlisted = 0;
        let applied = 0;
        let rejected = 0;
        const companionCounts = new Map<string, number>();

        for (const r of baseFiltered) {
          const role = getCompactSchoolRole(r, primarySchoolSlug);
          if (role === "ENROLLED") {
            enrolled++;
            admittedTotal++;
          } else if (role === "ADMITTED") {
            admittedTotal++;
          } else if (role === "WAITLISTED") {
            waitlisted++;
          } else if (role === "APPLIED") {
            applied++;
          } else if (role === "REJECTED") {
            rejected++;
          }

          if (role === "ENROLLED" || role === "ADMITTED") {
            const rs = r.rs?.toLowerCase();
            if (rs && rs !== primarySchoolSlug && (r.st === "등록" || r.st === "합격")) {
              companionCounts.set(rs, (companionCounts.get(rs) || 0) + 1);
            }
            for (const a of r.aa) {
              const as = a.s?.toLowerCase();
              if (as && as !== primarySchoolSlug) {
                companionCounts.set(as, (companionCounts.get(as) || 0) + 1);
              }
            }
          }
        }

        const topCompanions = Array.from(companionCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([slug, count]) => {
            const facet = facetBySlug.get(slug);
            return facet ? { slug: facet.slug, count, facet } : null;
          })
          .filter((x): x is { slug: string; count: number; facet: LiveWireSchoolFacet } => Boolean(x));

        singleSchoolStats = {
          total: baseFiltered.length,
          enrolled,
          admittedTotal,
          waitlisted,
          applied,
          rejected,
          topCompanions,
        };
      }

      let pairChoiceSummary: {
        total: number;
        choseA: number;
        choseB: number;
        choseOther: number;
        pctA: number;
        pctB: number;
      } | null = null;

      if (isPairMode && primarySchoolSlug && secondSchoolSlug) {
        let choseA = 0;
        let choseB = 0;
        let choseOther = 0;
        for (const r of baseFiltered) {
          const roleA = getCompactSchoolRole(r, primarySchoolSlug);
          const roleB = getCompactSchoolRole(r, secondSchoolSlug);
          if (!isAdmittedCompactRole(roleA) || !isAdmittedCompactRole(roleB)) continue;
          if (roleA === "ENROLLED") choseA++;
          else if (roleB === "ENROLLED") choseB++;
          else choseOther++;
        }
        const direct = choseA + choseB;
        const pctA = direct > 0 ? Math.round((choseA / direct) * 100) : 50;
        pairChoiceSummary = {
          total: direct,
          choseA,
          choseB,
          choseOther,
          pctA,
          pctB: 100 - pctA,
        };
      }

      const finalFiltered =
        (isSingleMode && singleRoleFilter !== "ALL") || isPairMode
          ? baseFiltered.filter((r) => {
              if (isSingleMode && primarySchoolSlug && singleRoleFilter !== "ALL") {
                const role = getCompactSchoolRole(r, primarySchoolSlug);
                if (singleRoleFilter === "ENROLLED" && role !== "ENROLLED") return false;
                if (singleRoleFilter === "ADMITTED" && role !== "ENROLLED" && role !== "ADMITTED") return false;
                if (singleRoleFilter === "WAITLISTED" && role !== "WAITLISTED") return false;
                if (singleRoleFilter === "APPLIED" && role !== "APPLIED") return false;
                if (singleRoleFilter === "REJECTED" && role !== "REJECTED") return false;
              }
              if (isPairMode && primarySchoolSlug && secondSchoolSlug) {
                const roleA = getCompactSchoolRole(r, primarySchoolSlug);
                const roleB = getCompactSchoolRole(r, secondSchoolSlug);
                // Strictly require admitted to both schools AND enrolled in A or B
                if (!isAdmittedCompactRole(roleA) || !isAdmittedCompactRole(roleB)) return false;
                if (pairChoiceSide === "A") return roleA === "ENROLLED";
                if (pairChoiceSide === "B") return roleB === "ENROLLED";
                return roleA === "ENROLLED" || roleB === "ENROLLED";
              }
              return true;
            })
          : baseFiltered;

      const decorateLiveRecord = (rec: LiveWireRecord): LiveWireRecord => {
        const ec = engageCounts[rec.id];
        const pk = pickById.get(rec.id);
        return {
          ...rec,
          likes: (rec.likes || 0) + (ec?.likes || 0),
          commentCount: ec?.comments || 0,
          ...(pk ? { isPopularPick: true, ...(pk.badge ? { popularBadge: pk.badge } : {}) } : {}),
        };
      };

      let pageRecords: LiveWireRecord[];
      const totalFiltered = finalFiltered.length;

      if (sortBy === "popular") {
        // 1. Admin Picks first (by explicit rank) -> 2. Real Likes/Comments score -> 3. Rich auto-popular fallback
        const scorePopular = (r: CompactLiveWireRecord): number => {
          const pk = pickById.get(r.id);
          if (pk) return 1_000_000 - (pk.rank || 50) * 100;
          const ec = engageCounts[r.id];
          const engScore = (ec?.likes || 0) * 30 + (ec?.comments || 0) * 55;
          if (engScore > 0) return 100_000 + engScore;
          const isUser = r.us === 1 || r.id.startsWith("user-ca-") ? 250 : 0;
          const revLen = r.rv ? Math.min(300, r.rv.length) : 0;
          const specPts = (r.gp ? 120 : 0) + (r.ts ? 120 : 0) + (r.sc ? 140 : 0);
          const offerPts = Math.min(6, r.oc) * 65;
          return isUser + revLen + specPts + offerPts + getReviewQualityBoost(r.id, r.rv, r.sl) * 20;
        };
        const popSorted = [...finalFiltered].sort((a, b) => scorePopular(b) - scorePopular(a));
        pageRecords = popSorted
          .slice(offset, offset + limit)
          .map((c) => decorateLiveRecord(hydrateCompactRecord(c, uniBySlug)));
      } else if (sortBy === "random") {
        const sliced = seededRandomPageSlice(finalFiltered, offset, limit, randomSeed, submittedId);
        pageRecords = sliced.map((c) => decorateLiveRecord(hydrateCompactRecord(c, uniBySlug)));
      } else {
        let sorted = finalFiltered;
        if (sortBy === "latest") {
          sorted = [...finalFiltered].sort((a, b) => {
            if (submittedId) {
              if (a.id === submittedId) return -1;
              if (b.id === submittedId) return 1;
            }
            const uA = a.us === 1 || a.id.startsWith("user-ca-") ? 1 : 0;
            const uB = b.us === 1 || b.id.startsWith("user-ca-") ? 1 : 0;
            if (uB !== uA) return uB - uA;
            if (b.ca !== a.ca) return b.ca > a.ca ? 1 : -1;
            return b.yr - a.yr;
          });
        } else if (sortBy === "year_desc" || sortBy === "year") {
          sorted = [...finalFiltered].sort((a, b) => b.yr - a.yr || b.oc - a.oc);
        } else if (sortBy === "year_asc") {
          sorted = [...finalFiltered].sort((a, b) => a.yr - b.yr || b.oc - a.oc);
        } else if (sortBy === "offers_desc" || sortBy === "offers") {
          sorted = [...finalFiltered].sort((a, b) => b.oc - a.oc || b.yr - a.yr);
        } else if (sortBy === "univ_asc") {
          const nameOf = (r: CompactLiveWireRecord) => {
            const u = r.rs ? uniBySlug.get(r.rs.toLowerCase()) : undefined;
            return u ? (u.region === "KR" ? u.name.ko : u.name.en) : r.ru || "";
          };
          sorted = [...finalFiltered].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "ko"));
        } else if (isPairMode && primarySchoolSlug && secondSchoolSlug) {
          const mixId = (s: string) => {
            let h = 2166136261;
            for (let i = 0; i < s.length; i++) {
              h ^= s.charCodeAt(i);
              h = Math.imul(h, 16777619);
            }
            return h >>> 0;
          };
          sorted = [...finalFiltered].sort((a, b) => {
            const rsA = a.rs?.toLowerCase();
            const rsB = b.rs?.toLowerCase();
            const dA = rsA === primarySchoolSlug || rsA === secondSchoolSlug ? 1 : 0;
            const dB = rsB === primarySchoolSlug || rsB === secondSchoolSlug ? 1 : 0;
            if (dB !== dA) return dB - dA;
            const tA = Math.floor(
              (getReviewQualityBoost(a.id, a.rv, a.sl) +
                (a.gp || a.ts ? 2 : 0) +
                (a.rv ? 2 : 0) +
                (a.at !== "-" ? 1 : 0)) / 4
            );
            const tB = Math.floor(
              (getReviewQualityBoost(b.id, b.rv, b.sl) +
                (b.gp || b.ts ? 2 : 0) +
                (b.rv ? 2 : 0) +
                (b.at !== "-" ? 1 : 0)) / 4
            );
            if (tB !== tA) return tB - tA;
            return mixId(a.id) - mixId(b.id);
          });
        }

        // Hydrate ONLY the small page slice!
        pageRecords = sorted
          .slice(offset, offset + limit)
          .map((c) => decorateLiveRecord(hydrateCompactRecord(c, uniBySlug)));
      }

      let mapCounts: Array<{ slug: string; enrolled: number; also: number }> | undefined;
      if (includeMap) {
        const mc = new Map<string, { enrolled: number; also: number }>();
        for (const r of finalFiltered) {
          if (r.rs) {
            const k = r.rs.toLowerCase();
            if (facetBySlug.has(k)) {
              const cur = mc.get(k) || { enrolled: 0, also: 0 };
              cur.enrolled++;
              mc.set(k, cur);
            }
          }
          for (const a of r.aa) {
            if (a.s) {
              const k = a.s.toLowerCase();
              if (facetBySlug.has(k)) {
                const cur = mc.get(k) || { enrolled: 0, also: 0 };
                cur.also++;
                mc.set(k, cur);
              }
            }
          }
        }
        mapCounts = Array.from(mc.entries()).map(([slug, v]) => ({
          slug: facetBySlug.get(slug)?.slug || slug,
          enrolled: v.enrolled,
          also: v.also,
        }));
      }

      const body: Record<string, unknown> = {
        success: true,
        totalFiltered,
        offset,
        limit,
        sort: sortBy,
        ...(sortBy === "random" ? { seed: randomSeed } : {}),
        hasMore: offset + pageRecords.length < totalFiltered,
        singleSchoolStats,
        pairChoiceSummary,
        records: pageRecords,
      };

      if (mapCounts) body.mapCounts = mapCounts;

      if (includeMeta) {
        body.summary = summary;
        body.regionCounts = regionCounts;
        body.countryCounts = countryCounts;
        body.schoolFacets = schoolFacets;
        body.admissionTypeFacets = admissionTypeFacets;
        body.majorFacets = majorFacets;
        body.availableYears = availableYears;
        body.specialTrackCounts = specialTrackCounts;
      }

      const queryHeaders =
        sortBy === "random" && !(seedParam > 0)
          ? { "Cache-Control": "no-store, max-age=0" }
          : respHeaders;
      return NextResponse.json(body, { headers: queryHeaders });
    }

    // 5. Fast paginated single-school endpoint (used by SchoolRawDbPanel on /univ/[slug])
    const schoolParam = (searchParams.get("school") || "").trim().toLowerCase();
    if (schoolParam) {
      const matched = bySchoolSlug.get(schoolParam) || [];
      let enrolled = 0;
      let coAdmitOther = 0;
      const companionMap = new Map<string, number>();
      const typeMap = new Map<string, number>();
      const yearSet = new Set<number>();

      for (const r of matched) {
        if (r.yr) yearSet.add(r.yr);
        if (r.at && r.at !== "-") {
          typeMap.set(r.at, (typeMap.get(r.at) || 0) + 1);
        }
        if (r.rs?.toLowerCase() === schoolParam) {
          enrolled++;
          for (const a of r.aa) {
            const s = a.s?.toLowerCase();
            if (s && s !== schoolParam) companionMap.set(s, (companionMap.get(s) || 0) + 1);
          }
        } else {
          coAdmitOther++;
          const rs = r.rs?.toLowerCase();
          if (rs && rs !== schoolParam) companionMap.set(rs, (companionMap.get(rs) || 0) + 1);
          for (const a of r.aa) {
            const s = a.s?.toLowerCase();
            if (s && s !== schoolParam) companionMap.set(s, (companionMap.get(s) || 0) + 1);
          }
        }
      }

      const topCompanions = Array.from(companionMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([slugKey, count]) => {
          const f = facetBySlug.get(slugKey);
          return f
            ? {
                slug: f.slug,
                name: f.name,
                shortName: f.shortName,
                color: f.color,
                logoUrl: f.logoUrl,
                count,
              }
            : null;
        })
        .filter(Boolean);

      const schoolAdmissionTypes = Array.from(typeMap.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);

      const roleFilter = (searchParams.get("role") || "ALL").toUpperCase();
      const companionSlug = (searchParams.get("companion") || "").trim().toLowerCase();
      const yearFilter = searchParams.get("year") || "ALL";
      const typeFilter = searchParams.get("type") || "ALL";
      const specsOnly = searchParams.get("specs") === "1";
      const q = (searchParams.get("q") || "").trim().toLowerCase();
      const returnAll = searchParams.get("all") === "1";
      const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10) || 0);
      const limitParam = searchParams.get("limit");
      const limit = returnAll
        ? matched.length
        : Math.min(300, Math.max(1, parseInt(limitParam || "40", 10) || 40));

      const [schoolEngage, schoolPicks, schoolHidden] = await Promise.all([
        getDbEngageIndex(false),
        getPopularDbPicks(false),
        getHiddenRecordIds(false),
      ]);
      const schoolPickMap = new Map(schoolPicks.map((p) => [p.recordId, p]));

      const filteredSchool = matched.filter((r) => {
        if (schoolHidden.size > 0 && schoolHidden.has(r.id)) return false;
        const isEnrolledHere = r.rs?.toLowerCase() === schoolParam;
        if (roleFilter === "ENROLLED" && !isEnrolledHere) return false;
        if (roleFilter === "CO_ADMIT" && isEnrolledHere) return false;
        if (companionSlug) {
          const hasComp =
            r.rs?.toLowerCase() === companionSlug ||
            r.aa.some((a) => a.s?.toLowerCase() === companionSlug);
          if (!hasComp) return false;
        }
        if (yearFilter !== "ALL" && String(r.yr) !== yearFilter) return false;
        if (typeFilter !== "ALL" && r.at !== typeFilter) return false;
        if (specsOnly && !r.gp && !r.ts && !r.sc) return false;
        if (q && !getCompactSearchText(r, uniBySlug).includes(q)) return false;
        return true;
      });

      const schoolSort = searchParams.get("sort") || "random";
      const schoolSeedParam = parseInt(searchParams.get("seed") || "0", 10);
      const schoolSeed =
        Number.isFinite(schoolSeedParam) && schoolSeedParam > 0
          ? schoolSeedParam
          : Math.floor(Math.random() * 999_999) + 1;

      const pageRecords = (
        schoolSort === "random"
          ? seededRandomPageSlice(filteredSchool, offset, limit, schoolSeed)
          : filteredSchool.slice(offset, offset + limit)
      ).map((c) => {
        const h = hydrateCompactRecord(c, uniBySlug);
        const ec = schoolEngage.counts?.[h.id];
        const pk = schoolPickMap.get(h.id);
        return {
          ...h,
          likes: (h.likes || 0) + (ec?.likes || 0),
          commentCount: ec?.comments || 0,
          ...(pk ? { isPopularPick: true, ...(pk.badge ? { popularBadge: pk.badge } : {}) } : {}),
        };
      });

      return NextResponse.json(
        {
          success: true,
          school: schoolParam,
          totalFiltered: filteredSchool.length,
          offset,
          limit,
          seed: schoolSeed,
          hasMore: offset + pageRecords.length < filteredSchool.length,
          availableYears: Array.from(yearSet).sort((a, b) => b - a),
          schoolStats: {
            total: matched.length,
            enrolled,
            coAdmitOther,
            topCompanions,
          },
          admissionTypeFacets: schoolAdmissionTypes,
          records: pageRecords,
        },
        {
          headers:
            schoolSort === "random" && !(schoolSeedParam > 0)
              ? { "Cache-Control": "no-store, max-age=0" }
              : CDN_HEADERS,
        }
      );
    }

    // Fallback default (capped to first 200 hydrated rows so no accidental 186MB OOM ever happens!)
    const defaultSlice = records.slice(0, 200).map((c) => hydrateCompactRecord(c, uniBySlug));
    return NextResponse.json(
      {
        success: true,
        totalFiltered: records.length,
        hasMore: records.length > defaultSlice.length,
        summary,
        regionCounts,
        schoolFacets,
        admissionTypeFacets,
        majorFacets,
        topPairs,
        records: defaultSlice,
      },
      { headers: respHeaders }
    );
  } catch (err) {
    console.error("[GET /api/livewire]", err);
    return NextResponse.json({ success: false, error: "Failed to load LiveWire feed" }, { status: 500 });
  }
}
