import fs from "fs";
import path from "path";
import zlib from "zlib";
import {
  fetchConnectMentorsFromBlob,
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
    if (b && typeof b.id === "string") liveById.set(b.id, b);
  }
  for (const [id, lm] of LOCAL_LIVE_MENTORS.entries()) {
    liveById.set(id, lm);
  }

  const liveSorted = Array.from(liveById.values()).sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  const seedFiltered = seed.mentors.filter((m) => !liveById.has(m.id));
  return [...liveSorted, ...seedFiltered];
}

export async function getConnectMentorById(id: string): Promise<ConnectMentor | null> {
  if (!id) return null;
  if (LOCAL_LIVE_MENTORS.has(id)) return LOCAL_LIVE_MENTORS.get(id)!;

  const seedHit = loadSeedIndex().byId.get(id);
  if (seedHit) return seedHit;

  const live = await fetchConnectMentorsFromBlob<ConnectMentor>(false);
  return live.find((m) => m.id === id) || null;
}

export async function persistNewConnectMentor(mentor: ConnectMentor): Promise<{ ok: boolean }> {
  LOCAL_LIVE_MENTORS.set(mentor.id, mentor);
  const res = await saveConnectMentorToBlob(mentor);
  return { ok: res.ok || true };
}

export async function persistConnectRequest(rec: ConnectRequestRecord): Promise<{ ok: boolean }> {
  const res = await saveConnectRequestToBlob(rec);
  return { ok: res.ok || true };
}

export interface ConnectFeedQuery {
  region?: string; // all | KR | US | EU_UK | ASIA
  purpose?: string; // all | admissions | abroad | med | career
  school?: string; // university slug
  pair?: string; // "slug1,slug2"
  q?: string;
  offset?: number;
  limit?: number;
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

  // Region totals across full catalog
  const regionCounts = {
    all: all.length,
    KR: all.filter((m) => m.primarySchool.countryCode === "KR").length,
    US: all.filter((m) => m.schools.some((s) => s.countryCode === "US" || s.countryCode === "CA")).length,
    EU_UK: all.filter((m) => m.schools.some((s) => s.region === "UK" || s.region === "EU")).length,
    INTL: all.filter((m) => m.schools.some((s) => s.countryCode !== "KR")).length,
  };

  const pageItems = base.slice(offset, offset + limit).map(sanitizePublicMentor);

  return {
    total: base.length,
    catalogTotal: all.length,
    hasMore: offset + limit < base.length,
    purposeCounts,
    regionCounts,
    mentors: pageItems,
  };
}

export async function getMentorsForUniversity(slug: string, limit = 4) {
  const k = (slug || "").toLowerCase().trim();
  if (!k) return { total: 0, mentors: [] as Array<Omit<ConnectMentor, "privateContact">> };
  const seedMatches = loadSeedIndex().bySchoolSlug.get(k) || [];
  const live = await fetchConnectMentorsFromBlob<ConnectMentor>(false);
  const liveMatches = live.filter((m) => m.schools.some((s) => s.slug?.toLowerCase() === k));

  const seen = new Set<string>();
  const combined: ConnectMentor[] = [];
  for (const m of [...liveMatches, ...seedMatches]) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    combined.push(m);
  }
  return {
    total: combined.length,
    mentors: combined.slice(0, limit).map(sanitizePublicMentor),
  };
}
