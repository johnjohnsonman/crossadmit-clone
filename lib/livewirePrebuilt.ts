import fs from "fs";
import path from "path";
import zlib from "zlib";
import { getUniversitiesLite, type UniversityLite } from "./dataStore";
import { SPECIAL_TRACKS, matchesSpecialTrack, type SpecialTrackKey } from "./specialTracks";
import type {
  CrossAdmitSubmission,
  AdmissionRecord,
  WorldRegion,
} from "./types";
import type {
  LiveWireRecord,
  LiveWireSchoolBadge,
  LiveWireSchoolFacet,
  ProgramTrack,
  TestCategory,
} from "@/app/api/livewire/route";

export interface CompactBadge {
  s?: string;
  n?: string;
  m?: string;
}

export interface CompactLiveWireRecord {
  id: string;
  dh: string;
  rs?: string;
  ru?: string;
  rr: WorldRegion;
  mj: string;
  mc?: string;
  aa: CompactBadge[];
  wl?: CompactBadge[];
  apl?: CompactBadge[];
  rj?: CompactBadge[];
  rg: WorldRegion[];
  oc: number;
  yr: number;
  pt: ProgramTrack;
  at: string;
  st: "등록" | "합격" | "대기" | "지원" | "불합격";
  gp?: string;
  ts?: string;
  tc?: TestCategory;
  ap?: string;
  sc?: string;
  ex?: string[];
  rv?: string;
  rt?: string[];
  vf?: 1;
  us?: 1;
  sl: string;
  ca: string;
  tk?: number;
}

export interface LiveWireMetaPayload {
  version: number;
  builtAt: string;
  schoolFacets: LiveWireSchoolFacet[];
  regionCounts: Record<string, number>;
  admissionTypeFacets: Array<{ label: string; count: number }>;
  majorFacets: Array<{ label: string; count: number }>;
  topPairs: Array<{
    pairSlug: string;
    leftShort: string;
    rightShort: string;
    leftName: string;
    rightName: string;
    count: number;
  }>;
  summary: {
    total: number;
    multi2Plus: number;
    multi3Plus: number;
    multi4Plus: number;
    withSpecs: number;
    withReview: number;
    withScholarship: number;
    withRejected: number;
    withWaitlisted: number;
    withApplied?: number;
  };
  availableYears: number[];
  specialTrackCounts: Record<SpecialTrackKey, number>;
}

interface PrebuiltBundleRaw extends LiveWireMetaPayload {
  records: CompactLiveWireRecord[];
}

export interface CompactIndexedDataset extends LiveWireMetaPayload {
  records: CompactLiveWireRecord[];
  recordIdSet: Set<string>;
  uniBySlug: Map<string, UniversityLite>;
  uniByName: Map<string, UniversityLite>;
  facetBySlug: Map<string, LiveWireSchoolFacet>;
  bySchoolSlug: Map<string, CompactLiveWireRecord[]>;
  byRegion: Map<string, CompactLiveWireRecord[]>;
  byCountry: Map<string, CompactLiveWireRecord[]>;
  countryCounts: Record<string, number>;
}

const DATA_DIR = path.join(process.cwd(), "data");

let cachedMeta: LiveWireMetaPayload | null = null;
let cachedBaseCompact: CompactIndexedDataset | null = null;

export const TRACK_BIT_BY_KEY: Record<SpecialTrackKey, number> = SPECIAL_TRACKS.reduce(
  (acc, tr, idx) => {
    acc[tr.key] = 1 << idx;
    return acc;
  },
  {} as Record<SpecialTrackKey, number>
);

export function loadPrebuiltMeta(): LiveWireMetaPayload | null {
  if (cachedMeta) return cachedMeta;
  try {
    const metaPath = path.join(DATA_DIR, "livewire-meta.json");
    if (!fs.existsSync(metaPath)) return null;
    cachedMeta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as LiveWireMetaPayload;
    return cachedMeta;
  } catch (err) {
    console.error("[livewirePrebuilt] Failed to load livewire-meta.json:", err);
    return null;
  }
}

function buildUniMaps(): {
  uniBySlug: Map<string, UniversityLite>;
  uniByName: Map<string, UniversityLite>;
} {
  const universities = getUniversitiesLite();
  const uniBySlug = new Map<string, UniversityLite>();
  const uniByName = new Map<string, UniversityLite>();
  for (const u of universities) {
    uniBySlug.set(u.slug.toLowerCase(), u);
    uniByName.set(u.name.ko.toLowerCase(), u);
    uniByName.set(u.name.en.toLowerCase(), u);
    uniByName.set(u.shortName.toLowerCase(), u);
    const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
    if (stripped && !uniByName.has(stripped)) uniByName.set(stripped, u);
  }
  return { uniBySlug, uniByName };
}

function inferFallbackCountry(reg: WorldRegion | undefined): string | null {
  if (!reg) return null;
  if (reg === "UK") return "GB";
  if (reg === "KR" || reg === "US" || reg === "JP" || reg === "CN" || reg === "IN" || reg === "CA" || reg === "AU") {
    return reg;
  }
  return null;
}

export function getCompactRecordCountries(
  r: CompactLiveWireRecord,
  uniBySlug: Map<string, UniversityLite>
): Set<string> {
  const out = new Set<string>();
  const addSlug = (slug?: string) => {
    if (!slug) return;
    const cc = uniBySlug.get(slug.toLowerCase())?.countryCode;
    if (cc) out.add(cc.toUpperCase());
  };
  addSlug(r.rs);
  for (const b of r.aa) addSlug(b.s);
  if (r.wl) for (const b of r.wl) addSlug(b.s);
  if (r.apl) for (const b of r.apl) addSlug(b.s);
  if (r.rj) for (const b of r.rj) addSlug(b.s);
  if (out.size === 0) {
    const fb = inferFallbackCountry(r.rr);
    if (fb) out.add(fb);
  }
  return out;
}

function indexCompactRecords(
  records: CompactLiveWireRecord[],
  meta: LiveWireMetaPayload,
  uniBySlug: Map<string, UniversityLite>,
  uniByName: Map<string, UniversityLite>
): CompactIndexedDataset {
  const bySchoolSlug = new Map<string, CompactLiveWireRecord[]>();
  const byRegion = new Map<string, CompactLiveWireRecord[]>();
  const byCountry = new Map<string, CompactLiveWireRecord[]>();
  const recordIdSet = new Set<string>();
  const facetBySlug = new Map<string, LiveWireSchoolFacet>();
  for (const f of meta.schoolFacets) {
    facetBySlug.set(f.slug.toLowerCase(), f);
  }

  for (const r of records) {
    recordIdSet.add(r.id);

    let addedEu = false;
    for (const reg of r.rg) {
      let arr = byRegion.get(reg);
      if (!arr) {
        arr = [];
        byRegion.set(reg, arr);
      }
      arr.push(r);
      if (reg === "EU") addedEu = true;
    }
    if (!addedEu && r.rg.includes("UK")) {
      let euArr = byRegion.get("EU");
      if (!euArr) {
        euArr = [];
        byRegion.set("EU", euArr);
      }
      euArr.push(r);
    }

    const touched = new Set<string>();
    const countries = new Set<string>();
    const touchSlug = (slug?: string) => {
      if (!slug) return;
      const low = slug.toLowerCase();
      touched.add(low);
      const cc = uniBySlug.get(low)?.countryCode;
      if (cc) countries.add(cc.toUpperCase());
    };
    touchSlug(r.rs);
    for (const b of r.aa) touchSlug(b.s);
    if (r.wl) for (const b of r.wl) touchSlug(b.s);
    if (r.apl) for (const b of r.apl) touchSlug(b.s);
    if (r.rj) for (const b of r.rj) touchSlug(b.s);

    if (countries.size === 0) {
      const fb = inferFallbackCountry(r.rr);
      if (fb) countries.add(fb);
    }

    for (const cc of countries) {
      let arr = byCountry.get(cc);
      if (!arr) {
        arr = [];
        byCountry.set(cc, arr);
      }
      arr.push(r);
    }

    for (const sk of touched) {
      let arr = bySchoolSlug.get(sk);
      if (!arr) {
        arr = [];
        bySchoolSlug.set(sk, arr);
      }
      arr.push(r);
    }
  }

  const countryCounts: Record<string, number> = {};
  for (const [cc, arr] of byCountry.entries()) {
    countryCounts[cc] = arr.length;
  }

  return {
    ...meta,
    records,
    recordIdSet,
    uniBySlug,
    uniByName,
    facetBySlug,
    bySchoolSlug,
    byRegion,
    byCountry,
    countryCounts,
  };
}

export function loadPrebuiltBaseDataset(): CompactIndexedDataset | null {
  if (cachedBaseCompact) return cachedBaseCompact;
  try {
    const gzPath = path.join(DATA_DIR, "livewire-prebuilt.json.gz");
    if (!fs.existsSync(gzPath)) return null;
    const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf8")) as PrebuiltBundleRaw;
    const { uniBySlug, uniByName } = buildUniMaps();
    cachedBaseCompact = indexCompactRecords(raw.records, raw, uniBySlug, uniByName);
    if (!cachedMeta) {
      cachedMeta = {
        version: raw.version,
        builtAt: raw.builtAt,
        schoolFacets: raw.schoolFacets,
        regionCounts: raw.regionCounts,
        admissionTypeFacets: raw.admissionTypeFacets,
        majorFacets: raw.majorFacets,
        topPairs: raw.topPairs,
        summary: raw.summary,
        availableYears: raw.availableYears,
        specialTrackCounts: raw.specialTrackCounts,
      };
    }
    return cachedBaseCompact;
  } catch (err) {
    console.error("[livewirePrebuilt] Failed to load livewire-prebuilt.json.gz:", err);
    return null;
  }
}

function hydrateBadge(
  b: CompactBadge,
  uniBySlug: Map<string, UniversityLite>
): LiveWireSchoolBadge {
  const u = b.s ? uniBySlug.get(b.s.toLowerCase()) : undefined;
  const fallbackName = b.n || b.s || "";
  return {
    name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : fallbackName,
    nameLocalized: u?.name,
    slug: u?.slug || b.s,
    shortName: u?.shortName || fallbackName.slice(0, 8),
    color: u?.color || "#334155",
    logoUrl: u?.logoUrl,
    major: b.m,
    region: u?.region,
    country: u?.country,
    countryCode: u?.countryCode,
    lat: u?.lat,
    lng: u?.lng,
  };
}

export function hydrateCompactRecord(
  c: CompactLiveWireRecord,
  uniBySlug: Map<string, UniversityLite>
): LiveWireRecord {
  const regUni = c.rs ? uniBySlug.get(c.rs.toLowerCase()) : undefined;
  const regFallback = c.ru || c.rs || "";
  return {
    id: c.id,
    detailHref: c.dh,
    registeredUniversity: regUni
      ? regUni.region === "KR"
        ? regUni.name.ko
        : regUni.name.en
      : regFallback,
    registeredNameLocalized: regUni?.name,
    registeredSlug: regUni?.slug || c.rs,
    registeredShort: regUni?.shortName || regFallback.slice(0, 8),
    registeredColor: regUni?.color || "#111111",
    registeredLogoUrl: regUni?.logoUrl,
    registeredRegion: c.rr,
    registeredCountry: regUni?.country || (c.rr === "KR" ? "South Korea" : "United States"),
    registeredCountryCode: regUni?.countryCode || (c.rr === "KR" ? "KR" : "US"),
    registeredLat: regUni?.lat,
    registeredLng: regUni?.lng,
    major: c.mj,
    majorCategory: c.mc,
    alsoAdmitted: c.aa.map((b) => hydrateBadge(b, uniBySlug)),
    waitlistedSchools: (c.wl || []).map((b) => hydrateBadge(b, uniBySlug)),
    appliedSchools: (c.apl || []).map((b) => hydrateBadge(b, uniBySlug)),
    rejectedSchools: (c.rj || []).map((b) => hydrateBadge(b, uniBySlug)),
    regions: c.rg,
    offerCount: c.oc,
    year: c.yr,
    programTrack: c.pt,
    admissionType: c.at,
    status: c.st,
    gpa: c.gp,
    testScore: c.ts,
    testCategory: c.tc,
    apIb: c.ap,
    scholarship: c.sc,
    extracurriculars: c.ex,
    review: c.rv,
    reasonTags: c.rt,
    verified: c.vf === 1,
    isUserSubmitted: c.us === 1,
    sourceLabel: c.sl,
    createdAt: c.ca,
  };
}

export function getCompactSchoolRole(
  c: CompactLiveWireRecord,
  slug: string
): "ENROLLED" | "ADMITTED" | "WAITLISTED" | "APPLIED" | "REJECTED" | null {
  if (!slug || slug === "ALL") return null;
  const sl = slug.toLowerCase();
  if (c.rs?.toLowerCase() === sl) {
    if (c.st === "등록") return "ENROLLED";
    if (c.st === "대기") return "WAITLISTED";
    if (c.st === "지원") return "APPLIED";
    if (c.st === "불합격") return "REJECTED";
    return "ADMITTED";
  }
  if (c.aa.some((a) => a.s?.toLowerCase() === sl)) return "ADMITTED";
  if (c.wl && c.wl.some((w) => w.s?.toLowerCase() === sl)) return "WAITLISTED";
  if (c.apl && c.apl.some((a) => a.s?.toLowerCase() === sl)) return "APPLIED";
  if (c.rj && c.rj.some((j) => j.s?.toLowerCase() === sl)) return "REJECTED";
  return null;
}

const compactSearchCache = new WeakMap<CompactLiveWireRecord, string>();

export function getCompactSearchText(
  c: CompactLiveWireRecord,
  uniBySlug: Map<string, UniversityLite>
): string {
  let cached = compactSearchCache.get(c);
  if (cached !== undefined) return cached;
  const regUni = c.rs ? uniBySlug.get(c.rs.toLowerCase()) : undefined;
  const badgeText = (arr?: CompactBadge[]) =>
    (arr || []).map((b) => {
      const u = b.s ? uniBySlug.get(b.s.toLowerCase()) : undefined;
      return u ? `${u.name.ko} ${u.name.en} ${u.shortName} ${b.m || ""}` : `${b.n || b.s || ""} ${b.m || ""}`;
    });
  cached = [
    regUni ? `${regUni.name.ko} ${regUni.name.en} ${regUni.shortName} ${regUni.country}` : c.ru || "",
    c.mj,
    c.at,
    c.gp || "",
    c.ts || "",
    c.sc || "",
    c.rv || "",
    ...badgeText(c.aa),
    ...badgeText(c.wl),
    ...badgeText(c.apl),
    ...badgeText(c.rj),
    ...(c.ex || []),
  ]
    .join(" ")
    .toLowerCase();
  compactSearchCache.set(c, cached);
  return cached;
}

/**
 * Convert fresh Supabase-only user submissions (that are NOT already in livewire-prebuilt.json.gz)
 * into CompactLiveWireRecord[] and prepend them cleanly without rebuilding the 83k base!
 */
export function overlayLiveSupabaseRecords(
  base: CompactIndexedDataset,
  liveCa: CrossAdmitSubmission[],
  liveAdm: AdmissionRecord[]
): CompactIndexedDataset {
  const newCa = liveCa.filter((s) => !base.recordIdSet.has(s.id));
  const consumedLiveAdmIds = new Set<string>();
  for (const s of newCa) {
    if (s.id.startsWith("bridge-")) consumedLiveAdmIds.add(s.id.slice(7));
    if (s.id.includes("-ca-")) consumedLiveAdmIds.add(s.id.replace("-ca-", "-adm-"));
  }
  const newAdm = liveAdm.filter(
    (a) =>
      !base.recordIdSet.has(a.id) &&
      !base.recordIdSet.has(`bridge-${a.id}`) &&
      !consumedLiveAdmIds.has(a.id)
  );
  if (newCa.length === 0 && newAdm.length === 0) {
    return base;
  }

  const findUni = (v?: string) => {
    if (!v) return undefined;
    const k = v.trim().toLowerCase();
    return base.uniBySlug.get(k) || base.uniByName.get(k);
  };

  const toBadges = (
    names: string[] | undefined,
    slugs: string[] | undefined,
    exclude: Set<string>,
    regionSet: Set<WorldRegion>,
    admittedMajors?: Record<string, string>
  ): CompactBadge[] => {
    const out: CompactBadge[] = [];
    const seen = new Set(exclude);
    const list = names || [];
    const sList = slugs || [];
    for (let i = 0; i < list.length; i++) {
      const nm = list[i];
      const u = findUni(sList[i]) || findUni(nm);
      const key = (u?.slug || nm).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (u?.region) regionSet.add(u.region);
      const b: CompactBadge = {};
      if (u?.slug) b.s = u.slug;
      else b.n = nm;
      const maj = admittedMajors?.[nm] || (u?.slug ? admittedMajors?.[u.slug] : undefined);
      if (maj) b.m = maj;
      out.push(b);
    }
    return out;
  };

  const extra: CompactLiveWireRecord[] = [];
  for (const s of newCa) {
    const regUni = findUni(s.registeredSlug) || findUni(s.registeredUniversity);
    const regRegion: WorldRegion = regUni?.region || (/[가-힣]/.test(s.registeredUniversity) ? "KR" : "US");
    const regionSet = new Set<WorldRegion>([regRegion]);
    const regKey = (regUni?.slug || s.registeredUniversity).toLowerCase();
    const aa = toBadges(s.admittedUniversities, s.admittedSlugs, new Set([regKey]), regionSet, s.admittedMajors);
    const admKeys = new Set([regKey, ...aa.map((b) => (b.s || b.n || "").toLowerCase())]);
    const wl = toBadges(s.waitlistedUniversities, s.waitlistedSlugs, admKeys, regionSet);
    const apl = toBadges(s.appliedUniversities, s.appliedSlugs, new Set([...admKeys, ...wl.map((b) => (b.s || b.n || "").toLowerCase())]), regionSet);
    const rj = toBadges(s.rejectedUniversities, s.rejectedSlugs, new Set([...admKeys, ...wl.map((b) => (b.s || b.n || "").toLowerCase()), ...apl.map((b) => (b.s || b.n || "").toLowerCase())]), regionSet);
    const rec: CompactLiveWireRecord = {
      id: s.id,
      dh: `/admissions/${encodeURIComponent(s.id)}`,
      rs: regUni?.slug || s.registeredSlug,
      ...(regUni ? {} : { ru: s.registeredUniversity }),
      rr: regRegion,
      mj: s.registeredMajor || "전공 미상",
      aa,
      ...(wl.length ? { wl } : {}),
      ...(apl.length ? { apl } : {}),
      ...(rj.length ? { rj } : {}),
      rg: Array.from(regionSet),
      oc: 1 + aa.length,
      yr: s.year || 2026,
      pt: regRegion === "KR" ? "kr" : "undergrad",
      at: s.admissionType || (regRegion === "KR" ? "수시/정시" : "RD / Regular"),
      st: "등록",
      ...(s.specs?.gpa ? { gp: s.specs.gpa } : {}),
      ...(s.specs?.testScore ? { ts: s.specs.testScore } : {}),
      ...(s.specs?.apIb ? { ap: s.specs.apIb } : {}),
      ...(s.specs?.scholarship ? { sc: s.specs.scholarship } : {}),
      ...(s.specs?.extracurriculars?.length ? { ex: s.specs.extracurriculars } : {}),
      ...(s.review || s.quote ? { rv: s.review || s.quote } : {}),
      ...(s.reasonTags?.length ? { rt: s.reasonTags } : {}),
      ...(s.verified ? { vf: 1 as const } : {}),
      us: 1,
      sl: s.subreddit || "Direct DB",
      ca: s.createdAt || new Date().toISOString(),
    };
    let mask = 0;
    for (let i = 0; i < SPECIAL_TRACKS.length; i++) {
      if (matchesSpecialTrack({ major: rec.mj, admissionType: rec.at, testScore: rec.ts, review: rec.rv }, SPECIAL_TRACKS[i].key)) {
        mask |= 1 << i;
      }
    }
    if (mask > 0) rec.tk = mask;
    extra.push(rec);
  }

  for (const a of newAdm) {
    const regUni = findUni(a.universitySlug) || findUni(a.university) || findUni(a.universityEn);
    const regRegion: WorldRegion = regUni?.region || (/[가-힣]/.test(a.university) ? "KR" : "US");
    const regionSet = new Set<WorldRegion>([regRegion]);
    const primaryKey = (regUni?.slug || a.university).toLowerCase();
    const st: "등록" | "합격" | "대기" | "지원" | "불합격" =
      a.status === "등록" || a.status === "대기" || a.status === "지원" || a.status === "불합격" ? a.status : "합격";
    const isPos = st === "등록" || st === "합격";
    const aa = isPos ? toBadges(a.alsoAdmitted, undefined, new Set([primaryKey]), regionSet) : [];
    const admKeys = isPos ? new Set([primaryKey, ...aa.map((b) => (b.s || b.n || "").toLowerCase())]) : new Set<string>();
    const wl = toBadges(a.waitlistedSchools, undefined, admKeys, regionSet);
    const apl = toBadges(a.appliedSchools, undefined, new Set([...admKeys, ...wl.map((b) => (b.s || b.n || "").toLowerCase())]), regionSet);
    const rj = toBadges(a.rejectedSchools, undefined, new Set([...admKeys, ...wl.map((b) => (b.s || b.n || "").toLowerCase()), ...apl.map((b) => (b.s || b.n || "").toLowerCase())]), regionSet);
    const rec: CompactLiveWireRecord = {
      id: a.id,
      dh: `/admissions/${encodeURIComponent(a.id)}`,
      rs: regUni?.slug || a.universitySlug,
      ...(regUni ? {} : { ru: a.universityEn || a.university }),
      rr: regRegion,
      mj: a.major || "전공 미상",
      aa,
      ...(wl.length ? { wl } : {}),
      ...(apl.length ? { apl } : {}),
      ...(rj.length ? { rj } : {}),
      rg: Array.from(regionSet),
      oc: isPos ? 1 + aa.length : 0,
      yr: a.year || 2026,
      pt: regRegion === "KR" ? "kr" : "undergrad",
      at: a.admissionType || "-",
      st,
      ...(a.gpa?.unweighted ? { gp: a.gpa.unweighted } : {}),
      ...(a.testScores?.score ? { ts: a.testScores.score } : {}),
      ...(a.review ? { rv: a.review } : {}),
      us: 1,
      sl: "Direct DB",
      ca: typeof a.createdAt === "string" ? a.createdAt : a.createdAt instanceof Date ? a.createdAt.toISOString() : new Date().toISOString(),
    };
    extra.push(rec);
  }

  const mergedRecords = [...extra, ...base.records];
  const mergedMeta: LiveWireMetaPayload = {
    ...base,
    summary: {
      ...base.summary,
      total: mergedRecords.length,
    },
  };
  return indexCompactRecords(mergedRecords, mergedMeta, base.uniBySlug, base.uniByName);
}
