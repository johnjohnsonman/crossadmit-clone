import crypto from "crypto";
import {
  fetchAdminConfigBlob,
  fetchDbEngageIndexFromBlob,
  fetchDbEngageRecordFromBlob,
  saveAdminConfigBlob,
  saveDbEngageIndexToBlob,
  saveDbEngageRecordToBlob,
} from "./blobStore";

export interface DbEngageComment {
  id: string;
  author: string;
  flair?: string;
  flairVerified?: boolean;
  content: string;
  createdAt: string;
  isAnonymous?: boolean;
  hasPassword?: boolean;
  passwordHash?: string;
  authorTokenHash?: string;
}

export interface DbEngageRecord {
  recordId: string;
  likes: number;
  comments: DbEngageComment[];
  updatedAt: string;
}

export interface PopularDbPick {
  recordId: string;
  rank: number;
  badge?: string;
  note?: string;
  pickedAt: string;
}

export interface RecentDbCommentItem {
  recordId: string;
  commentId: string;
  author: string;
  flair?: string;
  content: string;
  createdAt: string;
}

export interface DbEngageIndex {
  updatedAt: string;
  counts: Record<string, { likes: number; comments: number }>;
  recentComments?: RecentDbCommentItem[];
}

const LOCAL_ENGAGE_RECORDS = new Map<string, DbEngageRecord>();
let LOCAL_INDEX: DbEngageIndex | null = null;
let LOCAL_PICKS: PopularDbPick[] | null = null;
let LOCAL_HIDDEN_IDS: string[] | null = null;

export function hashEngageSecret(raw: string): string {
  return crypto.createHash("sha256").update(`ca-db-eng:${raw}`).digest("hex");
}

export function sanitizeDbComment(
  c: DbEngageComment
): Omit<DbEngageComment, "passwordHash" | "authorTokenHash"> {
  const { passwordHash: _pw, authorTokenHash: _tok, ...pub } = c;
  void _pw;
  void _tok;
  return pub;
}

export async function getDbEngageRecord(
  recordId: string,
  forceFresh = false
): Promise<DbEngageRecord> {
  if (!forceFresh && LOCAL_ENGAGE_RECORDS.has(recordId)) {
    return LOCAL_ENGAGE_RECORDS.get(recordId)!;
  }
  const fromBlob = await fetchDbEngageRecordFromBlob<DbEngageRecord>(recordId, forceFresh);
  if (fromBlob && typeof fromBlob.recordId === "string") {
    LOCAL_ENGAGE_RECORDS.set(recordId, fromBlob);
    return fromBlob;
  }
  const empty: DbEngageRecord = {
    recordId,
    likes: 0,
    comments: [],
    updatedAt: new Date().toISOString(),
  };
  return empty;
}

export async function getDbEngageIndex(forceFresh = false): Promise<DbEngageIndex> {
  if (!forceFresh && LOCAL_INDEX) {
    return LOCAL_INDEX;
  }
  const fromBlob = await fetchDbEngageIndexFromBlob<DbEngageIndex>(forceFresh);
  if (fromBlob && fromBlob.counts) {
    LOCAL_INDEX = fromBlob;
    return fromBlob;
  }
  const empty: DbEngageIndex = {
    updatedAt: new Date().toISOString(),
    counts: {},
    recentComments: [],
  };
  return empty;
}

async function syncIndexEntry(
  recordId: string,
  rec: DbEngageRecord,
  newRecentComment?: RecentDbCommentItem,
  removedCommentId?: string
): Promise<DbEngageIndex> {
  const idx = await getDbEngageIndex(true);
  const nextCounts = { ...(idx.counts || {}) };
  if (rec.likes > 0 || rec.comments.length > 0) {
    nextCounts[recordId] = {
      likes: rec.likes,
      comments: rec.comments.length,
    };
  } else {
    delete nextCounts[recordId];
  }

  let recent = Array.isArray(idx.recentComments) ? [...idx.recentComments] : [];
  if (removedCommentId) {
    recent = recent.filter((x) => x.commentId !== removedCommentId);
  }
  if (newRecentComment) {
    recent = [newRecentComment, ...recent.filter((x) => x.commentId !== newRecentComment.commentId)].slice(
      0,
      80
    );
  }

  const nextIdx: DbEngageIndex = {
    updatedAt: new Date().toISOString(),
    counts: nextCounts,
    recentComments: recent,
  };
  LOCAL_INDEX = nextIdx;
  await saveDbEngageIndexToBlob(nextIdx);
  return nextIdx;
}

export async function toggleLikeDbRecord(
  recordId: string,
  delta: 1 | -1
): Promise<{ likes: number; commentCount: number }> {
  const rec = await getDbEngageRecord(recordId, true);
  const nextLikes = Math.max(0, (rec.likes || 0) + delta);
  const updated: DbEngageRecord = {
    ...rec,
    recordId,
    likes: nextLikes,
    updatedAt: new Date().toISOString(),
  };
  LOCAL_ENGAGE_RECORDS.set(recordId, updated);
  await saveDbEngageRecordToBlob(recordId, updated);
  await syncIndexEntry(recordId, updated);
  return { likes: updated.likes, commentCount: updated.comments.length };
}

export async function addCommentToDbRecord(
  recordId: string,
  input: {
    author?: string;
    flair?: string;
    flairVerified?: boolean;
    content: string;
    isAnonymous?: boolean;
    password?: string;
    authorToken?: string;
  }
): Promise<{ comment: Omit<DbEngageComment, "passwordHash" | "authorTokenHash">; comments: Array<Omit<DbEngageComment, "passwordHash" | "authorTokenHash">> }> {
  const rec = await getDbEngageRecord(recordId, true);
  const content = input.content.trim().slice(0, 1200);
  const author = (input.author || "").trim().slice(0, 24) || "익명";
  const rawPw = (input.password || "").trim();
  const rawTok = (input.authorToken || "").trim();
  const passwordHash = rawPw.length >= 4 ? hashEngageSecret(rawPw) : undefined;
  const authorTokenHash = rawTok.length >= 6 ? hashEngageSecret(rawTok) : undefined;

  const newComment: DbEngageComment = {
    id: `dbc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    author,
    ...(input.flair ? { flair: input.flair.slice(0, 48), ...(input.flairVerified ? { flairVerified: true } : {}) } : {}),
    content,
    createdAt: new Date().toISOString(),
    isAnonymous: Boolean(input.isAnonymous),
    hasPassword: Boolean(passwordHash),
    ...(passwordHash ? { passwordHash } : {}),
    ...(authorTokenHash ? { authorTokenHash } : {}),
  };

  const updated: DbEngageRecord = {
    ...rec,
    recordId,
    comments: [...(rec.comments || []), newComment],
    updatedAt: new Date().toISOString(),
  };

  LOCAL_ENGAGE_RECORDS.set(recordId, updated);
  await saveDbEngageRecordToBlob(recordId, updated);
  await syncIndexEntry(recordId, updated, {
    recordId,
    commentId: newComment.id,
    author: newComment.author,
    ...(newComment.flair ? { flair: newComment.flair } : {}),
    content: newComment.content.slice(0, 160),
    createdAt: newComment.createdAt,
  });

  return {
    comment: sanitizeDbComment(newComment),
    comments: updated.comments.map(sanitizeDbComment),
  };
}

export async function deleteCommentFromDbRecord(
  recordId: string,
  commentId: string,
  auth: { password?: string; authorToken?: string; isAdmin?: boolean }
): Promise<{
  ok: boolean;
  error?: string;
  comments?: Array<Omit<DbEngageComment, "passwordHash" | "authorTokenHash">>;
}> {
  const rec = await getDbEngageRecord(recordId, true);
  const target = (rec.comments || []).find((c) => c.id === commentId);
  if (!target) {
    return { ok: false, error: "댓글을 찾을 수 없습니다." };
  }

  const pwOk = Boolean(
    target.passwordHash && auth.password && hashEngageSecret(auth.password.trim()) === target.passwordHash
  );
  const tokOk = Boolean(
    target.authorTokenHash &&
      auth.authorToken &&
      hashEngageSecret(auth.authorToken.trim()) === target.authorTokenHash
  );

  if (!auth.isAdmin && !pwOk && !tokOk) {
    return { ok: false, error: "삭제 비밀번호가 일치하지 않습니다." };
  }

  const updated: DbEngageRecord = {
    ...rec,
    recordId,
    comments: (rec.comments || []).filter((c) => c.id !== commentId),
    updatedAt: new Date().toISOString(),
  };
  LOCAL_ENGAGE_RECORDS.set(recordId, updated);
  await saveDbEngageRecordToBlob(recordId, updated);
  await syncIndexEntry(recordId, updated, undefined, commentId);

  return { ok: true, comments: updated.comments.map(sanitizeDbComment) };
}

export async function getPopularDbPicks(forceFresh = false): Promise<PopularDbPick[]> {
  if (!forceFresh && LOCAL_PICKS) return LOCAL_PICKS;
  const fromBlob = await fetchAdminConfigBlob<{ picks: PopularDbPick[] }>("popular-picks", forceFresh);
  const list = Array.isArray(fromBlob?.picks) ? fromBlob!.picks : [];
  const sorted = [...list].sort((a, b) => (a.rank || 999) - (b.rank || 999));
  LOCAL_PICKS = sorted;
  return sorted;
}

export async function savePopularDbPicks(picks: PopularDbPick[]): Promise<PopularDbPick[]> {
  const dedup = new Map<string, PopularDbPick>();
  for (const p of picks) {
    if (!p?.recordId) continue;
    dedup.set(p.recordId, {
      recordId: p.recordId.trim(),
      rank: Number.isFinite(p.rank) ? p.rank : 10,
      ...(p.badge ? { badge: p.badge.trim().slice(0, 32) } : {}),
      ...(p.note ? { note: p.note.trim().slice(0, 120) } : {}),
      pickedAt: p.pickedAt || new Date().toISOString(),
    });
  }
  const sorted = Array.from(dedup.values()).sort((a, b) => a.rank - b.rank);
  LOCAL_PICKS = sorted;
  await saveAdminConfigBlob("popular-picks", {
    updatedAt: new Date().toISOString(),
    picks: sorted,
  });
  return sorted;
}

export async function getHiddenRecordIds(forceFresh = false): Promise<Set<string>> {
  if (!forceFresh && LOCAL_HIDDEN_IDS) return new Set(LOCAL_HIDDEN_IDS);
  const fromBlob = await fetchAdminConfigBlob<{ hiddenIds: string[] }>("hidden-records", forceFresh);
  const list = Array.isArray(fromBlob?.hiddenIds) ? fromBlob!.hiddenIds.filter(Boolean) : [];
  LOCAL_HIDDEN_IDS = list;
  return new Set(list);
}

export async function saveHiddenRecordIds(ids: string[]): Promise<string[]> {
  const unique = Array.from(new Set(ids.map((s) => s.trim()).filter(Boolean)));
  LOCAL_HIDDEN_IDS = unique;
  await saveAdminConfigBlob("hidden-records", {
    updatedAt: new Date().toISOString(),
    hiddenIds: unique,
  });
  return unique;
}
