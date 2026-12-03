import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "./types";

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

// Short TTL in-memory cache for live user submissions written to Supabase
const CACHE_TTL_MS = 25_000;
let liveCaCache: { ts: number; rows: CrossAdmitSubmission[] } | null = null;
let liveAdmCache: { ts: number; rows: AdmissionRecord[] } | null = null;

export function invalidateSupabaseCaches() {
  liveCaCache = null;
  liveAdmCache = null;
}

export function toUniversityRow(u: UniversityProfile) {
  return {
    slug: u.slug,
    region: u.region,
    country: u.country,
    country_code: u.countryCode,
    name_ko: u.name.ko,
    name_en: u.name.en,
    short_name: u.shortName,
    yield_rate: u.yieldRate,
    has_medical: Boolean(u.hasMedical),
    official_stats: u.officialStats ?? null,
    profile: u,
    updated_at: new Date().toISOString(),
  };
}

export function toCrossAdmitRow(s: CrossAdmitSubmission) {
  const created = s.createdAt ? new Date(s.createdAt) : new Date();
  const safeIso = Number.isNaN(created.getTime())
    ? new Date().toISOString()
    : created.toISOString();
  return {
    id: s.id,
    registered_slug: s.registeredSlug ?? null,
    registered_university: s.registeredUniversity,
    registered_major: s.registeredMajor ?? null,
    admitted_slugs: s.admittedSlugs ?? [],
    admitted_universities: s.admittedUniversities ?? [],
    year: s.year ?? null,
    admission_type: s.admissionType ?? null,
    verified: Boolean(s.verified),
    source: s.source ?? "direct",
    review: s.review ?? s.quote ?? null,
    reason_tags: s.reasonTags ?? [],
    specs: s.specs ?? null,
    created_at: safeIso,
    payload: s,
  };
}

export function toAdmissionRow(a: AdmissionRecord) {
  const created = a.createdAt ? new Date(a.createdAt) : new Date();
  const safeIso = Number.isNaN(created.getTime())
    ? new Date().toISOString()
    : created.toISOString();
  return {
    id: a.id,
    university_slug: a.universitySlug ?? null,
    university: a.university,
    university_en: a.universityEn ?? null,
    major: a.major ?? null,
    year: a.year ?? null,
    admission_type: a.admissionType ?? null,
    status: a.status ?? "합격",
    source: a.source ?? "web",
    also_admitted: a.alsoAdmitted ?? [],
    review: a.review ?? null,
    likes: a.likes ?? 0,
    created_at: safeIso,
    payload: a,
  };
}

export async function upsertCrossAdmitToSupabase(
  sub: CrossAdmitSubmission
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) return { ok: false, error: "Supabase not configured" };
  try {
    const { error } = await sb
      .from("crossadmit_submissions")
      .upsert(toCrossAdmitRow(sub), { onConflict: "id" });
    if (error) {
      console.error("[Supabase] upsert crossadmit error:", error.message);
      return { ok: false, error: error.message };
    }
    invalidateSupabaseCaches();
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Supabase] upsert crossadmit exception:", msg);
    return { ok: false, error: msg };
  }
}

export async function upsertAdmissionToSupabase(
  rec: AdmissionRecord
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) return { ok: false, error: "Supabase not configured" };
  try {
    const { error } = await sb
      .from("admissions_records")
      .upsert(toAdmissionRow(rec), { onConflict: "id" });
    if (error) {
      console.error("[Supabase] upsert admission error:", error.message);
      return { ok: false, error: error.message };
    }
    invalidateSupabaseCaches();
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Supabase] upsert admission exception:", msg);
    return { ok: false, error: msg };
  }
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

export async function fetchLiveCrossAdmitsFromSupabase(): Promise<CrossAdmitSubmission[]> {
  if (liveCaCache && Date.now() - liveCaCache.ts < CACHE_TTL_MS) {
    return liveCaCache.rows;
  }
  const sb = getSupabaseAdmin();
  if (!sb) return [];
  try {
    // Pull user-submitted & recent records from Supabase to merge seamlessly with bundled JSON
    const { data, error } = await sb
      .from("crossadmit_submissions")
      .select("payload")
      .in("source", ["direct", "user"])
      .order("created_at", { ascending: false })
      .limit(500);
    if (error || !data) return [];
    const rows = data
      .map((r) => r.payload as CrossAdmitSubmission)
      .filter((p) => p && typeof p.id === "string");
    liveCaCache = { ts: Date.now(), rows };
    return rows;
  } catch {
    return [];
  }
}

export async function fetchLiveAdmissionsFromSupabase(): Promise<AdmissionRecord[]> {
  if (liveAdmCache && Date.now() - liveAdmCache.ts < CACHE_TTL_MS) {
    return liveAdmCache.rows;
  }
  const sb = getSupabaseAdmin();
  if (!sb) return [];
  try {
    const { data, error } = await sb
      .from("admissions_records")
      .select("payload")
      .in("source", ["verified", "user"])
      .order("created_at", { ascending: false })
      .limit(500);
    if (error || !data) return [];
    const rows = data
      .map((r) => r.payload as AdmissionRecord)
      .filter((p) => p && typeof p.id === "string");
    liveAdmCache = { ts: Date.now(), rows };
    return rows;
  } catch {
    return [];
  }
}

export async function fetchLiveUniversityPostsFromSupabase(slug: string) {
  const sb = getSupabaseAdmin();
  if (!sb) return [];
  try {
    const { data, error } = await sb
      .from("university_posts")
      .select("board, payload")
      .eq("university_slug", slug)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error || !data) return [];
    return data as Array<{
      board: "free" | "lifeQA" | "career" | "gallery";
      payload: Record<string, unknown>;
    }>;
  } catch {
    return [];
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
