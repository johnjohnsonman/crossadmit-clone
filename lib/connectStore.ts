import fs from "fs";
import path from "path";
import zlib from "zlib";
import {
  deleteConnectMentorFromBlob,
  fetchConnectMentorsFromBlob,
  fetchConnectRequestsFromBlob,
  fetchSingleConnectMentorFromBlob,
  saveConnectMentorToBlob,
  saveConnectRequestToBlob,
} from "./blobStore";
import {
  sanitizePublicMentor,
  type ConnectMentor,
  type ConnectRequestRecord,
} from "./connectTypes";

interface PrebuiltConnectBundle {
  version: number;
  builtAt: string;
  total: number;
  mentors: ConnectMentor[];
}

interface ConnectSeedIndex {
  mentors: ConnectMentor[];
  byId: Map<string, ConnectMentor>;
  bySchoolSlug: Map<string, ConnectMentor[]>;
}

const LOCAL_LIVE_MENTORS = new Map<string, ConnectMentor>();
const LOCAL_DELETED_MENTOR_IDS = new Set<string>();
const LOCAL_CONNECT_REQUESTS = new Map<string, ConnectRequestRecord>();
let SEED_CACHE: ConnectSeedIndex | null = null;

function loadSeedIndex(): ConnectSeedIndex {
  if (SEED_CACHE) return SEED_CACHE;
  let mentors: ConnectMentor[] = [];
  const gzPath = path.join(process.cwd(), "data", "connect-mentors.json.gz");
  if (fs.existsSync(gzPath)) {
    try {
      const parsed = JSON.parse(
        zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf8")
      ) as PrebuiltConnectBundle;
      mentors = Array.isArray(parsed.mentors) ? parsed.mentors : [];
    } catch (err) {
      console.error("[connectStore] Failed to load connect-mentors.json.gz:", err);
    }
  }

  const byId = new Map<string, ConnectMentor>();
  const bySchoolSlug = new Map<string, ConnectMentor[]>();
  for (const m of mentors) {
    byId.set(m.id, m);
    const seenSlugs = new Set<string>();
    for (const s of m.schools || []) {
      if (!s.slug) continue;
      const k = s.slug.toLowerCase();
      if (seenSlugs.has(k)) continue;
      seenSlugs.add(k);
      const arr = bySchoolSlug.get(k);
      if (arr) arr.push(m);
      else bySchoolSlug.set(k, [m]);
    }
  }

  SEED_CACHE = { mentors, byId, bySchoolSlug };
  return SEED_CACHE;
}

export async function getAllConnectMentors(forceFresh = false): Promise<ConnectMentor[]> {
  const seed = loadSeedIndex();
  const blobMentors = await fetchConnectMentorsFromBlob<ConnectMentor>(forceFresh);

  if (blobMentors.length === 0 && LOCAL_LIVE_MENTORS.size === 0) {
    return seed.mentors;
  }

  // Live 2026-2027 mentors always appear FIRST, followed by legacy active (145) -> legacy open (213)
  const liveById = new Map<string, ConnectMentor>();
  for (const b of blobMentors) {
    if (b && typeof b.id === "string" && !LOCAL_DELETED_MENTOR_IDS.has(b.id)) liveById.set(b.id, b);
  }
  for (const [id, lm] of LOCAL_LIVE_MENTORS.entries()) {
    if (!LOCAL_DELETED_MENTOR_IDS.has(id)) liveById.set(id, lm);
  }

  const liveSorted = Array.from(liveById.values()).sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  const seedFiltered = seed.mentors.filter(
    (m) => !liveById.has(m.id) && !LOCAL_DELETED_MENTOR_IDS.has(m.id)
  );
  return [...liveSorted, ...seedFiltered];
}

export async function getConnectMentorById(id: string): Promise<ConnectMentor | null> {
  if (!id || LOCAL_DELETED_MENTOR_IDS.has(id)) return null;
  if (LOCAL_LIVE_MENTORS.has(id)) return LOCAL_LIVE_MENTORS.get(id)!;

  const seedHit = loadSeedIndex().byId.get(id);
  if (seedHit) return seedHit;

  // Direct single-blob lookup with forceFresh bypasses stale list caches right after mentor signup
  const direct = await fetchSingleConnectMentorFromBlob<ConnectMentor>(id, true);
  if (direct && direct.id === id) {
    LOCAL_LIVE_MENTORS.set(id, direct);
    return direct;
  }

  const live = await fetchConnectMentorsFromBlob<ConnectMentor>(true);
  const found = live.find((m) => m.id === id) || null;
  if (found) LOCAL_LIVE_MENTORS.set(id, found);
  return found;
}

export async function persistNewConnectMentor(mentor: ConnectMentor): Promise<{ ok: boolean }> {
  LOCAL_DELETED_MENTOR_IDS.delete(mentor.id);
  LOCAL_LIVE_MENTORS.set(mentor.id, mentor);
  const res = await saveConnectMentorToBlob(mentor);
  return { ok: res.ok || true };
}

export async function deleteConnectMentorById(id: string): Promise<{ ok: boolean }> {
  LOCAL_LIVE_MENTORS.delete(id);
  LOCAL_DELETED_MENTOR_IDS.add(id);
  await deleteConnectMentorFromBlob(id);
  return { ok: true };
}

export async function persistConnectRequest(rec: ConnectRequestRecord): Promise<{ ok: boolean }> {
  LOCAL_CONNECT_REQUESTS.set(rec.id, rec);
  const res = await saveConnectRequestToBlob(rec);
  return { ok: res.ok || true };
}

export async function getAllConnectRequests(forceFresh = false): Promise<ConnectRequestRecord[]> {
  const blobReqs = await fetchConnectRequestsFromBlob<ConnectRequestRecord>(forceFresh);
  const byId = new Map<string, ConnectRequestRecord>();
  for (const r of blobReqs) {
    if (r && typeof r.id === "string") byId.set(r.id, r);
  }
  for (const [id, r] of LOCAL_CONNECT_REQUESTS.entries()) {
    byId.set(id, r);
  }
  return Array.from(byId.values()).sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
}

export async function updateConnectRequestStatus(
  id: string,
  status: ConnectRequestRecord["status"]
): Promise<ConnectRequestRecord | null> {
  const all = await getAllConnectRequests(true);
  const target = all.find((r) => r.id === id);
  if (!target) return null;
  const updated: ConnectRequestRecord = { ...target, status };
  LOCAL_CONNECT_REQUESTS.set(id, updated);
  await saveConnectRequestToBlob(updated);
  return updated;
}

export interface ConnectFeedQuery {
  region?: string; // all | KR | US | EU_UK | ASIA
  purpose?: string; // all | admissions | abroad | med | career
  school?: string; // university slug
  pair?: string; // "slug1,slug2"
  q?: string;
  sort?: "random" | "active" | "latest";
  seed?: number;
  offset?: number;
  limit?: number;
}

function seededMentorHash(seed: number, id: string): number {
  let h = ((seed >>> 0) ^ 2166136261) >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export async function queryConnectMentors(params: ConnectFeedQuery) {
  const all = await getAllConnectMentors(false);
  const region = (params.region || "all").toUpperCase();
  const purpose = (params.purpose || "all").toLowerCase();
  const school = (params.school || "").toLowerCase().trim();
  const pairSlugs = (params.pair || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const q = (params.q || "").toLowerCase().trim();
  const sort = params.sort === "active" || params.sort === "latest" ? params.sort : "random";
  const seed =
    typeof params.seed === "number" && Number.isFinite(params.seed) && params.seed > 0
      ? Math.floor(params.seed)
      : Math.floor(Math.random() * 999_999) + 1;
  const offset = Math.max(0, Number(params.offset) || 0);
  const limit = Math.min(60, Math.max(1, Number(params.limit) || 24));

  const matchesRegion = (m: ConnectMentor) => {
    if (region === "ALL") return true;
    const regions = new Set([m.primarySchool.region, ...m.schools.map((s) => s.region)]);
    const ccs = new Set([m.primarySchool.countryCode, ...m.schools.map((s) => s.countryCode)]);
    if (region === "KR") return regions.has("KR") || ccs.has("KR");
    if (region === "US") return regions.has("US") || regions.has("CA") || ccs.has("US") || ccs.has("CA");
    if (region === "EU_UK") return regions.has("UK") || regions.has("EU") || ccs.has("GB");
    if (region === "INTL") return m.primarySchool.countryCode !== "KR" || m.schools.some((s) => s.countryCode !== "KR");
    return regions.has(region as never);
  };

  let base = all.filter((m) => {
    if (school) {
      return m.schools.some((s) => s.slug?.toLowerCase() === school);
    }
    if (pairSlugs.length === 2) {
      return m.schools.some(
        (s) => s.slug?.toLowerCase() === pairSlugs[0] || s.slug?.toLowerCase() === pairSlugs[1]
      );
    }
    return matchesRegion(m);
  });

  // Facets before purpose filter
  const purposeCounts: Record<string, number> = {
    all: base.length,
    admissions: 0,
    abroad: 0,
    med: 0,
    career: 0,
  };
  for (const m of base) {
    for (const p of m.purposes) {
      purposeCounts[p] = (purposeCounts[p] || 0) + 1;
    }
  }

  if (purpose !== "all") {
    base = base.filter((m) => m.purposes.includes(purpose as never));
  }

  if (q) {
    base = base.filter((m) => {
      const schoolHay = m.schools
        .map((s) => `${s.name.ko} ${s.name.en} ${s.shortName} ${s.major} ${s.majorEn || ""}`)
        .join(" ");
      const hay = `${m.nickname} ${schoolHay} ${m.greeting} ${m.intro} ${m.tagsKo.join(" ")} ${m.tagsEn.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }

  // Sort: default "random" keeps live 2026-2027 + active legacy (145) randomly shuffled first,
  // and open legacy (213) randomly shuffled right behind them (zero pagination duplicates via seed!)
  let ordered = base;
  if (sort === "random") {
    const liveGroup: ConnectMentor[] = [];
    const activeGroup: ConnectMentor[] = [];
    const openGroup: ConnectMentor[] = [];
    for (const m of base) {
      if (m.tier === "live_2026") liveGroup.push(m);
      else if (m.isActiveLegacy) activeGroup.push(m);
      else openGroup.push(m);
    }
    const cmp = (a: ConnectMentor, b: ConnectMentor) =>
      seededMentorHash(seed, a.id) - seededMentorHash(seed, b.id);
    liveGroup.sort(cmp);
    activeGroup.sort(cmp);
    openGroup.sort(cmp);
    ordered = [...liveGroup, ...activeGroup, ...openGroup];
  } else if (sort === "latest") {
    ordered = [...base].sort((a, b) => {
      const la = a.tier === "live_2026" ? 1 : 0;
      const lb = b.tier === "live_2026" ? 1 : 0;
      if (lb !== la) return lb - la;
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
  }

  // Region totals across full catalog
  const regionCounts = {
    all: all.length,
    KR: all.filter((m) => m.primarySchool.countryCode === "KR").length,
    US: all.filter((m) => m.schools.some((s) => s.countryCode === "US" || s.countryCode === "CA")).length,
    EU_UK: all.filter((m) => m.schools.some((s) => s.region === "UK" || s.region === "EU")).length,
    INTL: all.filter((m) => m.schools.some((s) => s.countryCode !== "KR")).length,
  };

  const pageItems = ordered.slice(offset, offset + limit).map(sanitizePublicMentor);

  return {
    total: ordered.length,
    catalogTotal: all.length,
    hasMore: offset + limit < ordered.length,
    sort,
    seed,
    purposeCounts,
    regionCounts,
    mentors: pageItems,
  };
}

export async function getMentorsForUniversity(slug: string, limit = 4, seed?: number) {
  const k = (slug || "").toLowerCase().trim();
  if (!k) return { total: 0, mentors: [] as Array<Omit<ConnectMentor, "privateContact">> };
  const seedMatches = loadSeedIndex().bySchoolSlug.get(k) || [];
  const live = await fetchConnectMentorsFromBlob<ConnectMentor>(false);
  const liveMatches = live.filter((m) => m.schools.some((s) => s.slug?.toLowerCase() === k));

  const seen = new Set<string>();
  const activePool: ConnectMentor[] = [];
  const openPool: ConnectMentor[] = [];
  for (const m of [...liveMatches, ...seedMatches]) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    if (m.tier === "live_2026" || m.isActiveLegacy) activePool.push(m);
    else openPool.push(m);
  }
  const s = seed && seed > 0 ? Math.floor(seed) : Math.floor(Math.random() * 999_999) + 1;
  const cmp = (a: ConnectMentor, b: ConnectMentor) =>
    seededMentorHash(s, a.id) - seededMentorHash(s, b.id);
  activePool.sort(cmp);
  openPool.sort(cmp);
  const combined = [...activePool, ...openPool];
  return {
    total: combined.length,
    mentors: combined.slice(0, limit).map(sanitizePublicMentor),
  };
}
