import { put, list, del } from "@vercel/blob";
import type { AdmissionRecord, CrossAdmitSubmission } from "./types";

const PREFIX_ROOT = "crossadmit-live";
const PREFIX_CA = `${PREFIX_ROOT}/crossadmit/`;
const PREFIX_ADM = `${PREFIX_ROOT}/admissions/`;
const PREFIX_VS_COMMENTS = `${PREFIX_ROOT}/vs-comments/`;
const PREFIX_POLLS = `${PREFIX_ROOT}/polls/`;
const PREFIX_POLL_COMMENTS = `${PREFIX_ROOT}/poll-comments/`;
const PREFIX_POLL_VOTES = `${PREFIX_ROOT}/poll-votes/`;
const PREFIX_COMMUNITY = `${PREFIX_ROOT}/community/`;
const PREFIX_CONNECT_MENTORS = `${PREFIX_ROOT}/connect-mentors/`;
const PREFIX_CONNECT_REQUESTS = `${PREFIX_ROOT}/connect-requests/`;
const PREFIX_DB_ENGAGE = `${PREFIX_ROOT}/db-engage/`;
const PREFIX_ADMIN_CONFIG = `${PREFIX_ROOT}/admin-config/`;

const DEFAULT_CACHE_TTL_MS = 60_000;
const BLOB_READ_TIMEOUT_MS = 1500;
const cacheMap = new Map<string, { ts: number; items: unknown[] }>();
const singlePostCache = new Map<string, { ts: number; item: unknown | null }>();

async function withBlobTimeout<T>(promise: Promise<T>, fallback: T, ms = BLOB_READ_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function isBlobConfigured(): boolean {
  const token = (process.env.BLOB_READ_WRITE_TOKEN || "").trim();
  const storeId = (process.env.BLOB_STORE_ID || "").trim();
  return Boolean(
    (token && token !== "[SENSITIVE]") || (storeId && storeId !== "[SENSITIVE]")
  );
}

function invalidatePrefix(pathname: string) {
  for (const key of cacheMap.keys()) {
    if (pathname.startsWith(key)) {
      cacheMap.delete(key);
    }
  }
  singlePostCache.delete(pathname);
}

function safeKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

async function putJsonBlob(pathname: string, data: unknown): Promise<{ ok: boolean; url?: string; error?: string }> {
  if (!isBlobConfigured()) return { ok: false, error: "Blob not configured" };
  try {
    const res = await put(pathname, JSON.stringify(data), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json; charset=utf-8",
      cacheControlMaxAge: 60,
    });
    invalidatePrefix(pathname);
    return { ok: true, url: res.url };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[BlobStore] put error:", pathname, msg);
    return { ok: false, error: msg };
  }
}

async function delJsonBlob(pathname: string): Promise<void> {
  if (!isBlobConfigured()) return;
  try {
    const res = await list({ prefix: pathname, limit: 5 });
    const exact = res.blobs.filter((b) => b.pathname === pathname);
    if (exact.length > 0) {
      await del(exact.map((b) => b.url));
    }
    invalidatePrefix(pathname);
  } catch (err) {
    console.error("[BlobStore] del error:", pathname, err instanceof Error ? err.message : err);
  }
}

async function listJsonBlobs<T>(
  prefix: string,
  forceFresh = false,
  ttlMs = DEFAULT_CACHE_TTL_MS,
  limit = 150
): Promise<T[]> {
  if (!isBlobConfigured()) return [];
  const cached = cacheMap.get(prefix);
  if (!forceFresh && cached && Date.now() - cached.ts < ttlMs) {
    return cached.items as T[];
  }
  try {
    const res = await withBlobTimeout(list({ prefix, limit }), null, BLOB_READ_TIMEOUT_MS);
    if (!res) return (cached?.items as T[]) || [];
    const jsonBlobs = res.blobs
      .filter((b) => b.pathname.endsWith(".json"))
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());

    const items: T[] = [];
    const batchSize = 15;
    for (let i = 0; i < jsonBlobs.length; i += batchSize) {
      const slice = jsonBlobs.slice(i, i + batchSize);
      const fetched = await Promise.all(
        slice.map(async (b) => {
          try {
            const r = await fetch(b.url, {
              ...(forceFresh ? { cache: "no-store" as const } : { next: { revalidate: 30 } }),
              signal: AbortSignal.timeout(BLOB_READ_TIMEOUT_MS),
            });
            if (!r.ok) return null;
            return (await r.json()) as T;
          } catch {
            return null;
          }
        })
      );
      for (const item of fetched) {
        if (item) items.push(item);
      }
    }

    cacheMap.set(prefix, { ts: Date.now(), items });
    return items;
  } catch (err) {
    console.error("[BlobStore] list error:", prefix, err instanceof Error ? err.message : err);
    return (cached?.items as T[]) || [];
  }
}

export async function saveCrossAdmitToBlob(sub: CrossAdmitSubmission) {
  return putJsonBlob(`${PREFIX_CA}${safeKey(sub.id)}.json`, sub);
}

export async function deleteCrossAdmitFromBlob(id: string) {
  return delJsonBlob(`${PREFIX_CA}${safeKey(id)}.json`);
}

export async function fetchCrossAdmitsFromBlob(forceFresh = false): Promise<CrossAdmitSubmission[]> {
  const rows = await listJsonBlobs<CrossAdmitSubmission>(PREFIX_CA, forceFresh);
  return rows.filter((r) => r && typeof r.id === "string");
}

export async function saveAdmissionToBlob(rec: AdmissionRecord) {
  return putJsonBlob(`${PREFIX_ADM}${safeKey(rec.id)}.json`, rec);
}

export async function deleteAdmissionFromBlob(id: string) {
  return delJsonBlob(`${PREFIX_ADM}${safeKey(id)}.json`);
}

export async function fetchAdmissionsFromBlob(forceFresh = false): Promise<AdmissionRecord[]> {
  const rows = await listJsonBlobs<AdmissionRecord>(PREFIX_ADM, forceFresh);
  return rows.filter((r) => r && typeof r.id === "string");
}

export async function saveVsCommentToBlob<T extends { id: string }>(pairKey: string, comment: T) {
  const dir = `${PREFIX_VS_COMMENTS}${safeKey(pairKey)}/`;
  return putJsonBlob(`${dir}${safeKey(comment.id)}.json`, comment);
}

export async function deleteVsCommentFromBlob(pairKey: string, id: string) {
  const pathname = `${PREFIX_VS_COMMENTS}${safeKey(pairKey)}/${safeKey(id)}.json`;
  return delJsonBlob(pathname);
}

export async function fetchVsCommentsFromBlob<T>(pairKey: string, forceFresh = false): Promise<T[]> {
  const dir = `${PREFIX_VS_COMMENTS}${safeKey(pairKey)}/`;
  return listJsonBlobs<T>(dir, forceFresh, 30_000, 120);
}

export async function saveUserPollToBlob<T extends { id: string }>(poll: T) {
  return putJsonBlob(`${PREFIX_POLLS}${safeKey(poll.id)}.json`, poll);
}

export async function deleteUserPollFromBlob(id: string) {
  return delJsonBlob(`${PREFIX_POLLS}${safeKey(id)}.json`);
}

export async function fetchUserPollsFromBlob<T>(forceFresh = false): Promise<T[]> {
  return listJsonBlobs<T>(PREFIX_POLLS, forceFresh, 60_000, 100);
}

export async function savePollCommentToBlob<T extends { id: string }>(pollId: string, comment: T) {
  const dir = `${PREFIX_POLL_COMMENTS}${safeKey(pollId)}/`;
  return putJsonBlob(`${dir}${safeKey(comment.id)}.json`, comment);
}

export async function deletePollCommentFromBlob(pollId: string, commentId: string) {
  const pathname = `${PREFIX_POLL_COMMENTS}${safeKey(pollId)}/${safeKey(commentId)}.json`;
  return delJsonBlob(pathname);
}

export async function fetchPollCommentsFromBlob<T>(pollId: string, forceFresh = false): Promise<T[]> {
  const dir = `${PREFIX_POLL_COMMENTS}${safeKey(pollId)}/`;
  return listJsonBlobs<T>(dir, forceFresh, 15_000, 120);
}

export async function savePollVotesToBlob(pollId: string, deltas: Record<string, number>) {
  return putJsonBlob(`${PREFIX_POLL_VOTES}${safeKey(pollId)}.json`, { pollId, deltas });
}

export async function fetchPollVotesFromBlob(
  pollId: string,
  forceFresh = false
): Promise<Record<string, number> | null> {
  const rec = await fetchSingleJsonBlob<{ pollId?: string; deltas?: Record<string, number> }>(
    `${PREFIX_POLL_VOTES}${safeKey(pollId)}.json`,
    forceFresh,
    15_000
  );
  return rec?.deltas ?? null;
}

export async function fetchAllPollVotesFromBlob(
  forceFresh = false
): Promise<Array<{ pollId: string; deltas: Record<string, number> }>> {
  const rows = await listJsonBlobs<{ pollId?: string; deltas?: Record<string, number> }>(
    PREFIX_POLL_VOTES,
    forceFresh,
    30_000,
    200
  );
  return rows.filter(
    (r): r is { pollId: string; deltas: Record<string, number> } =>
      Boolean(r && typeof r.pollId === "string" && r.deltas)
  );
}

export async function saveCommunityPostToBlob<T extends { id: string }>(post: T) {
  return putJsonBlob(`${PREFIX_COMMUNITY}${safeKey(post.id)}.json`, post);
}

export async function deleteCommunityPostFromBlob(id: string) {
  return delJsonBlob(`${PREFIX_COMMUNITY}${safeKey(id)}.json`);
}

export async function fetchCommunityPostsFromBlob<T>(forceFresh = false): Promise<T[]> {
  return listJsonBlobs<T>(PREFIX_COMMUNITY, forceFresh, 60_000, 250);
}

export async function fetchSingleCommunityPostFromBlob<T>(id: string): Promise<T | null> {
  if (!isBlobConfigured()) return null;
  const pathname = `${PREFIX_COMMUNITY}${safeKey(id)}.json`;

  // 1. Check warm full-list cache first (0ms, zero network round-trip!)
  const listCached = cacheMap.get(PREFIX_COMMUNITY);
  if (listCached && Date.now() - listCached.ts < 60_000) {
    const found = (listCached.items as Array<{ id?: string }>).find((p) => p?.id === id);
    return (found as T | undefined) ?? null;
  }

  // 2. Check single-post memory cache (30s TTL, invalidated immediately on writes)
  const singleCached = singlePostCache.get(pathname);
  if (singleCached && Date.now() - singleCached.ts < 30_000) {
    return singleCached.item as T | null;
  }

  try {
    const res = await withBlobTimeout(list({ prefix: pathname, limit: 2 }), null, 1200);
    if (!res) return null;
    const exact = res.blobs.find((b) => b.pathname === pathname);
    if (!exact) {
      singlePostCache.set(pathname, { ts: Date.now(), item: null });
      return null;
    }
    const r = await fetch(exact.url, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(1200),
    });
    if (!r.ok) return null;
    const data = (await r.json()) as T;
    singlePostCache.set(pathname, { ts: Date.now(), item: data });
    return data;
  } catch {
    return null;
  }
}

export async function saveConnectMentorToBlob<T extends { id: string }>(mentor: T) {
  return putJsonBlob(`${PREFIX_CONNECT_MENTORS}${safeKey(mentor.id)}.json`, mentor);
}

export async function deleteConnectMentorFromBlob(id: string) {
  return delJsonBlob(`${PREFIX_CONNECT_MENTORS}${safeKey(id)}.json`);
}

export async function fetchConnectMentorsFromBlob<T>(forceFresh = false): Promise<T[]> {
  return listJsonBlobs<T>(PREFIX_CONNECT_MENTORS, forceFresh, 60_000, 200);
}

export async function fetchSingleConnectMentorFromBlob<T>(
  id: string,
  forceFresh = false
): Promise<T | null> {
  return fetchSingleJsonBlob<T>(
    `${PREFIX_CONNECT_MENTORS}${safeKey(id)}.json`,
    forceFresh,
    15_000
  );
}

export async function saveConnectRequestToBlob<T extends { id: string }>(reqRecord: T) {
  return putJsonBlob(`${PREFIX_CONNECT_REQUESTS}${safeKey(reqRecord.id)}.json`, reqRecord);
}

export async function fetchConnectRequestsFromBlob<T>(forceFresh = false): Promise<T[]> {
  return listJsonBlobs<T>(PREFIX_CONNECT_REQUESTS, forceFresh, 30_000, 200);
}

export async function fetchSingleJsonBlob<T>(pathname: string, forceFresh = false, ttlMs = 30_000): Promise<T | null> {
  if (!isBlobConfigured()) return null;
  const cached = singlePostCache.get(pathname);
  if (!forceFresh && cached && Date.now() - cached.ts < ttlMs) {
    return cached.item as T | null;
  }
  try {
    const res = await withBlobTimeout(list({ prefix: pathname, limit: 3 }), null, 1500);
    if (!res) return (cached?.item as T | null) ?? null;
    const exact = res.blobs.find((b) => b.pathname === pathname);
    if (!exact) {
      singlePostCache.set(pathname, { ts: Date.now(), item: null });
      return null;
    }
    const r = await fetch(exact.url, {
      ...(forceFresh ? { cache: "no-store" as const } : { next: { revalidate: 30 } }),
      signal: AbortSignal.timeout(1500),
    });
    if (!r.ok) return null;
    const data = (await r.json()) as T;
    singlePostCache.set(pathname, { ts: Date.now(), item: data });
    return data;
  } catch {
    return (cached?.item as T | null) ?? null;
  }
}

export async function saveDbEngageRecordToBlob<T>(recordId: string, data: T) {
  return putJsonBlob(`${PREFIX_DB_ENGAGE}rec-${safeKey(recordId)}.json`, data);
}

export async function fetchDbEngageRecordFromBlob<T>(recordId: string, forceFresh = false): Promise<T | null> {
  return fetchSingleJsonBlob<T>(`${PREFIX_DB_ENGAGE}rec-${safeKey(recordId)}.json`, forceFresh, 20_000);
}

export async function saveDbEngageIndexToBlob<T>(indexData: T) {
  return putJsonBlob(`${PREFIX_DB_ENGAGE}_index.json`, indexData);
}

export async function fetchDbEngageIndexFromBlob<T>(forceFresh = false): Promise<T | null> {
  return fetchSingleJsonBlob<T>(`${PREFIX_DB_ENGAGE}_index.json`, forceFresh, 30_000);
}

export async function saveAdminConfigBlob<T>(key: string, data: T) {
  return putJsonBlob(`${PREFIX_ADMIN_CONFIG}${safeKey(key)}.json`, data);
}

export async function fetchAdminConfigBlob<T>(key: string, forceFresh = false): Promise<T | null> {
  return fetchSingleJsonBlob<T>(`${PREFIX_ADMIN_CONFIG}${safeKey(key)}.json`, forceFresh, 30_000);
}
