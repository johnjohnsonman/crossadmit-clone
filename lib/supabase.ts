import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "./types";
import {
  saveCrossAdmitToBlob,
  deleteCrossAdmitFromBlob,
  fetchCrossAdmitsFromBlob,
  saveAdmissionToBlob,
  deleteAdmissionFromBlob,
  fetchAdmissionsFromBlob,
} from "./blobStore";

let adminClient: SupabaseClient | null = null;
let publicClient: SupabaseClient | null = null;

function isValidEnvValue(val?: string): val is string {
  return Boolean(val && val.trim() && val !== "[SENSITIVE]" && !val.startsWith("your-"));
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    isValidEnvValue(url) &&
      url.startsWith("https://") &&
      (isValidEnvValue(serviceKey) || isValidEnvValue(anonKey))
  );
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (adminClient) return adminClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = isValidEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
    ? process.env.SUPABASE_SERVICE_ROLE_KEY!
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  adminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return adminClient;
}

export function getSupabasePublic(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!isValidEnvValue(url) || !url.startsWith("https://") || !isValidEnvValue(anon)) {
    return null;
  }
  if (publicClient) return publicClient;
  publicClient = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return publicClient;
}

// In-memory cache for live user submissions written to Supabase (10-min TTL + timeout & circuit breaker)
const CACHE_TTL_MS = 10 * 60_000;
const POSTS_CACHE_TTL_MS = 5 * 60_000;
const SUPABASE_FAST_TIMEOUT_MS = 650;
const SUPABASE_WRITE_TIMEOUT_MS = 2200;
const CIRCUIT_BACKOFF_MS = 5 * 60_000;
let supabaseCircuitUntil = 0;

export function isSupabaseCircuitOpen(): boolean {
  return Date.now() < supabaseCircuitUntil;
}

export function markSupabaseCircuitOpen(backoffMs = CIRCUIT_BACKOFF_MS): void {
  supabaseCircuitUntil = Date.now() + backoffMs;
}
let liveCaCache: { ts: number; rows: CrossAdmitSubmission[] } | null = null;
let liveAdmCache: { ts: number; rows: AdmissionRecord[] } | null = null;
const livePostsCache = new Map<
  string,
  { ts: number; rows: Array<{ board: "free" | "lifeQA" | "career" | "gallery"; payload: Record<string, unknown> }> }
>();
const memLiveCrossAdmits: CrossAdmitSubmission[] = [];
const memLiveAdmissions: AdmissionRecord[] = [];

async function withFastTimeout<T>(
  promise: PromiseLike<T>,
  fallback: T,
  timeoutMs = SUPABASE_FAST_TIMEOUT_MS
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function invalidateSupabaseCaches() {
  liveCaCache = null;
  liveAdmCache = null;
}

function cleanPgString(s?: string | null): string | null {
  if (s == null) return null;
  const noNull = String(s).replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

function cleanPgJson<T>(val: T): T {
  const raw = JSON.stringify(val);
  if (!raw) return val;
  const safe = raw
    .replace(/\\u0000/g, "")
    .replace(/\\u[dD][89a-fA-F][0-9a-fA-F]{2}/g, (match, offset, str) => {
      // Keep valid surrogate pairs, drop lone surrogates
      const code = parseInt(match.slice(2), 16);
      if (code >= 0xd800 && code <= 0xdbff) {
        const next = str.slice(offset + 6, offset + 12);
        if (/^\\u[dD][c-fC-F][0-9a-fA-F]{2}$/.test(next)) return match;
        return "";
      }
      if (code >= 0xdc00 && code <= 0xdfff) {
        const prev = str.slice(Math.max(0, offset - 6), offset);
        if (/^\\u[dD][89abAB][0-9a-fA-F]{2}$/.test(prev)) return match;
        return "";
      }
      return match;
    });
  return JSON.parse(safe) as T;
}

export function toUniversityRow(u: UniversityProfile) {
  const cleanU = cleanPgJson(u);
  return {
    slug: cleanU.slug,
    region: cleanU.region,
    country: cleanU.country,
    country_code: cleanU.countryCode,
    name_ko: cleanU.name.ko,
    name_en: cleanU.name.en,
    short_name: cleanU.shortName,
    yield_rate: cleanU.yieldRate,
    has_medical: Boolean(cleanU.hasMedical),
    official_stats: cleanU.officialStats ?? null,
    profile: cleanU,
    updated_at: new Date().toISOString(),
  };
}

export function toCrossAdmitRow(s: CrossAdmitSubmission) {
  const cleanS = cleanPgJson(s);
  const created = cleanS.createdAt ? new Date(cleanS.createdAt) : new Date();
  const safeIso = Number.isNaN(created.getTime())
    ? new Date().toISOString()
    : created.toISOString();
  return {
    id: cleanS.id,
    registered_slug: cleanS.registeredSlug ?? null,
    registered_university: cleanPgString(cleanS.registeredUniversity) || "",
    registered_major: cleanPgString(cleanS.registeredMajor),
    admitted_slugs: cleanS.admittedSlugs ?? [],
    admitted_universities: (cleanS.admittedUniversities ?? []).map((x) => cleanPgString(x) || ""),
    year: cleanS.year ?? null,
    admission_type: cleanPgString(cleanS.admissionType),
    verified: Boolean(cleanS.verified),
    source: cleanS.source ?? "direct",
    review: cleanPgString(cleanS.review ?? cleanS.quote),
    reason_tags: cleanS.reasonTags ?? [],
    specs: cleanS.specs ?? null,
    created_at: safeIso,
    payload: cleanS,
  };
}

export function toAdmissionRow(a: AdmissionRecord) {
  const cleanA = cleanPgJson(a);
  const created = cleanA.createdAt ? new Date(cleanA.createdAt) : new Date();
  const safeIso = Number.isNaN(created.getTime())
    ? new Date().toISOString()
    : created.toISOString();
  return {
    id: cleanA.id,
    university_slug: cleanA.universitySlug ?? null,
    university: cleanPgString(cleanA.university) || "",
    university_en: cleanPgString(cleanA.universityEn),
    major: cleanPgString(cleanA.major),
    year: cleanA.year ?? null,
    admission_type: cleanPgString(cleanA.admissionType),
    status: cleanA.status ?? "합격",
    source: cleanA.source ?? "web",
    also_admitted: (cleanA.alsoAdmitted ?? []).map((x) => cleanPgString(x) || ""),
    review: cleanPgString(cleanA.review),
    likes: cleanA.likes ?? 0,
    created_at: safeIso,
    payload: cleanA,
  };
}

export async function upsertCrossAdmitToSupabase(
  sub: CrossAdmitSubmission
): Promise<{ ok: boolean; error?: string }> {
  // Always retain in-memory on this instance immediately
  if (!memLiveCrossAdmits.some((r) => r.id === sub.id)) {
    memLiveCrossAdmits.unshift(sub);
    if (memLiveCrossAdmits.length > 200) memLiveCrossAdmits.length = 200;
  }

  // Persist permanently to Vercel Blob (zero-cost primary fallback when Supabase is quota-limited)
  const blobRes = await saveCrossAdmitToBlob(sub);

  const sb = getSupabaseAdmin();
  if (!sb) return blobRes.ok ? { ok: true } : { ok: false, error: "Storage not configured" };
  try {
    const result = await withFastTimeout<{ error: { message: string } | null }>(
      sb
        .from("crossadmit_submissions")
        .upsert(toCrossAdmitRow(sub), { onConflict: "id" }) as unknown as PromiseLike<{
        error: { message: string } | null;
      }>,
      { error: { message: "timeout" } },
      SUPABASE_WRITE_TIMEOUT_MS
    );
    if (result.error) {
      console.error("[Supabase] upsert crossadmit error:", result.error.message);
      return blobRes.ok ? { ok: true } : { ok: false, error: result.error.message };
    }
    invalidateSupabaseCaches();
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Supabase] upsert crossadmit exception:", msg);
    return blobRes.ok ? { ok: true } : { ok: false, error: msg };
  }
}

export async function upsertAdmissionToSupabase(
  rec: AdmissionRecord
): Promise<{ ok: boolean; error?: string }> {
  if (!memLiveAdmissions.some((r) => r.id === rec.id)) {
    memLiveAdmissions.unshift(rec);
    if (memLiveAdmissions.length > 200) memLiveAdmissions.length = 200;
  }

  const blobRes = await saveAdmissionToBlob(rec);

  const sb = getSupabaseAdmin();
  if (!sb) return blobRes.ok ? { ok: true } : { ok: false, error: "Storage not configured" };
  try {
    const result = await withFastTimeout<{ error: { message: string } | null }>(
      sb
        .from("admissions_records")
        .upsert(toAdmissionRow(rec), { onConflict: "id" }) as unknown as PromiseLike<{
        error: { message: string } | null;
      }>,
      { error: { message: "timeout" } },
      SUPABASE_WRITE_TIMEOUT_MS
    );
    if (result.error) {
      console.error("[Supabase] upsert admission error:", result.error.message);
      return blobRes.ok ? { ok: true } : { ok: false, error: result.error.message };
    }
    invalidateSupabaseCaches();
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Supabase] upsert admission exception:", msg);
    return blobRes.ok ? { ok: true } : { ok: false, error: msg };
  }
}

export async function deleteUserSubmissionFromStore(rawId: string): Promise<{ ok: boolean }> {
  const suffix = rawId.replace(/^user-(?:ca|adm)-/, "");
  const caId = rawId.startsWith("user-ca-") ? rawId : `user-ca-${suffix}`;
  const admId = rawId.startsWith("user-adm-") ? rawId : `user-adm-${suffix}`;

  for (let i = memLiveCrossAdmits.length - 1; i >= 0; i--) {
    if (memLiveCrossAdmits[i].id === caId || memLiveCrossAdmits[i].id === rawId) {
      memLiveCrossAdmits.splice(i, 1);
    }
  }
  for (let i = memLiveAdmissions.length - 1; i >= 0; i--) {
    if (memLiveAdmissions[i].id === admId || memLiveAdmissions[i].id === rawId) {
      memLiveAdmissions.splice(i, 1);
    }
  }

  await Promise.all([
    deleteCrossAdmitFromBlob(caId),
    deleteAdmissionFromBlob(admId),
    rawId !== caId && rawId !== admId ? deleteCrossAdmitFromBlob(rawId) : Promise.resolve(),
  ]);

  const sb = getSupabaseAdmin();
  if (sb) {
    await Promise.all([
      withFastTimeout(
        sb.from("crossadmit_submissions").delete().eq("id", caId) as unknown as PromiseLike<unknown>,
        null,
        SUPABASE_WRITE_TIMEOUT_MS
      ).catch(() => null),
      withFastTimeout(
        sb.from("admissions_records").delete().eq("id", admId) as unknown as PromiseLike<unknown>,
        null,
        SUPABASE_WRITE_TIMEOUT_MS
      ).catch(() => null),
    ]);
  }

  invalidateSupabaseCaches();
  return { ok: true };
}

export async function insertUniversityPostToSupabase(params: {
  id: string;
  universitySlug: string;
  board: "free" | "lifeQA" | "career" | "gallery";
  author: string;
  title: string;
  content?: string;
  tag?: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) return { ok: false, error: "Supabase not configured" };
  try {
    const { error } = await sb.from("university_posts").upsert(
      {
        id: params.id,
        university_slug: params.universitySlug,
        board: params.board,
        author: params.author,
        title: params.title,
        content: params.content ?? null,
        tag: params.tag ?? null,
        likes: 0,
        created_at: new Date().toISOString(),
        payload: params.payload,
      },
      { onConflict: "id" }
    );
    if (error) {
      console.error("[Supabase] insert university_post error:", error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: msg };
  }
}

export async function fetchLiveCrossAdmitsFromSupabase(
  forceFresh = false
): Promise<CrossAdmitSubmission[]> {
  const blobRows = await fetchCrossAdmitsFromBlob(forceFresh);
  const mergeAll = (sbRows: CrossAdmitSubmission[]) => {
    const seen = new Set<string>();
    const out: CrossAdmitSubmission[] = [];
    for (const src of [memLiveCrossAdmits, blobRows, sbRows]) {
      for (const r of src) {
        if (!r || !r.id || seen.has(r.id)) continue;
        seen.add(r.id);
        out.push(r);
      }
    }
    return out;
  };
  if (!forceFresh && liveCaCache && Date.now() - liveCaCache.ts < CACHE_TTL_MS) {
    return mergeAll(liveCaCache.rows);
  }
  if (!forceFresh && Date.now() < supabaseCircuitUntil) {
    return mergeAll(liveCaCache?.rows || []);
  }
  const sb = getSupabaseAdmin();
  if (!sb) return mergeAll([]);
  try {
    // ONLY pull live user-submitted rows (id LIKE 'user-%') — NEVER re-download static/bundled rows!
    const result = await withFastTimeout<{ data: unknown; error: unknown }>(
      sb
        .from("crossadmit_submissions")
        .select("payload")
        .like("id", "user-%")
        .order("created_at", { ascending: false })
        .limit(80) as unknown as PromiseLike<{ data: unknown; error: unknown }>,
      { data: null, error: { message: "timeout" } },
      forceFresh ? 3000 : SUPABASE_FAST_TIMEOUT_MS
    );
    if (result.error || !result.data) {
      supabaseCircuitUntil = Date.now() + CIRCUIT_BACKOFF_MS;
      return mergeAll(liveCaCache?.rows || []);
    }
    const rows = (result.data as Array<{ payload: CrossAdmitSubmission }>)
      .map((r) => r.payload)
      .filter((p) => p && typeof p.id === "string");
    liveCaCache = { ts: Date.now(), rows };
    return mergeAll(rows);
  } catch {
    supabaseCircuitUntil = Date.now() + CIRCUIT_BACKOFF_MS;
    return mergeAll(liveCaCache?.rows || []);
  }
}

export async function fetchLiveAdmissionsFromSupabase(
  forceFresh = false
): Promise<AdmissionRecord[]> {
  const blobRows = await fetchAdmissionsFromBlob(forceFresh);
  const mergeAll = (sbRows: AdmissionRecord[]) => {
    const seen = new Set<string>();
    const out: AdmissionRecord[] = [];
    for (const src of [memLiveAdmissions, blobRows, sbRows]) {
      for (const r of src) {
        if (!r || !r.id || seen.has(r.id)) continue;
        seen.add(r.id);
        out.push(r);
      }
    }
    return out;
  };
  if (!forceFresh && liveAdmCache && Date.now() - liveAdmCache.ts < CACHE_TTL_MS) {
    return mergeAll(liveAdmCache.rows);
  }
  if (!forceFresh && Date.now() < supabaseCircuitUntil) {
    return mergeAll(liveAdmCache?.rows || []);
  }
  const sb = getSupabaseAdmin();
  if (!sb) return mergeAll([]);
  try {
    // ONLY pull live user-submitted rows (id LIKE 'user-%') — prevents redundant 100GB+ JSONB egress!
    const result = await withFastTimeout<{ data: unknown; error: unknown }>(
      sb
        .from("admissions_records")
        .select("payload")
        .like("id", "user-%")
        .order("created_at", { ascending: false })
        .limit(80) as unknown as PromiseLike<{ data: unknown; error: unknown }>,
      { data: null, error: { message: "timeout" } },
      forceFresh ? 3000 : SUPABASE_FAST_TIMEOUT_MS
    );
    if (result.error || !result.data) {
      supabaseCircuitUntil = Date.now() + CIRCUIT_BACKOFF_MS;
      return mergeAll(liveAdmCache?.rows || []);
    }
    const rows = (result.data as Array<{ payload: AdmissionRecord }>)
      .map((r) => r.payload)
      .filter((p) => p && typeof p.id === "string");
    liveAdmCache = { ts: Date.now(), rows };
    return mergeAll(rows);
  } catch {
    supabaseCircuitUntil = Date.now() + CIRCUIT_BACKOFF_MS;
    return mergeAll(liveAdmCache?.rows || []);
  }
}

export async function fetchLiveUniversityPostsFromSupabase(slug: string) {
  const cached = livePostsCache.get(slug);
  if (cached && Date.now() - cached.ts < POSTS_CACHE_TTL_MS) {
    return cached.rows;
  }
  if (Date.now() < supabaseCircuitUntil) return cached?.rows || [];
  const sb = getSupabaseAdmin();
  if (!sb) return [];
  try {
    const result = await withFastTimeout<{ data: unknown; error: unknown }>(
      sb
        .from("university_posts")
        .select("board, payload")
        .eq("university_slug", slug)
        .order("created_at", { ascending: false })
        .limit(50) as unknown as PromiseLike<{ data: unknown; error: unknown }>,
      { data: null, error: { message: "timeout" } },
      SUPABASE_FAST_TIMEOUT_MS
    );
    if (result.error || !result.data) {
      supabaseCircuitUntil = Date.now() + CIRCUIT_BACKOFF_MS;
      return cached?.rows || [];
    }
    const rows = result.data as Array<{
      board: "free" | "lifeQA" | "career" | "gallery";
      payload: Record<string, unknown>;
    }>;
    livePostsCache.set(slug, { ts: Date.now(), rows });
    return rows;
  } catch {
    supabaseCircuitUntil = Date.now() + CIRCUIT_BACKOFF_MS;
    return cached?.rows || [];
  }
}

export async function checkSupabaseHealth() {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return { configured: false, ready: false, tables: null, error: "Supabase env vars not set" };
  }
  const sb = getSupabaseAdmin()!;
  const tableNames = [
    "ca_universities",
    "crossadmit_submissions",
    "admissions_records",
    "university_posts",
  ] as const;

  const counts: Record<string, number | string> = {};
  const schemaCheck: Record<string, string> = {};
  let ready = true;

  for (const tbl of tableNames) {
    const { count, error } = await sb
      .from(tbl)
      .select("*", { count: "exact", head: true });
    if (error) {
      counts[tbl] = `ERR: ${error.message}`;
      ready = false;
    } else {
      counts[tbl] = count ?? 0;
    }
  }

  const probes: Array<[typeof tableNames[number], string]> = [
    ["ca_universities", "slug,region,country,country_code,name_ko,name_en,short_name,yield_rate,has_medical,official_stats,profile"],
    ["crossadmit_submissions", "id,registered_slug,registered_university,admitted_slugs,admitted_universities,year,admission_type,verified,source,review,reason_tags,specs,payload"],
    ["admissions_records", "id,university_slug,university,university_en,major,year,admission_type,status,source,also_admitted,review,likes,payload"],
    ["university_posts", "id,university_slug,board,author,title,content,tag,likes,payload"],
  ];

  for (const [tbl, cols] of probes) {
    const { error } = await sb.from(tbl).select(cols).limit(1);
    schemaCheck[tbl] = error ? `MISMATCH: ${error.message}` : "OK";
    if (error) ready = false;
  }

  return {
    configured: true,
    ready,
    tables: counts,
    schemaCheck,
  };
}
