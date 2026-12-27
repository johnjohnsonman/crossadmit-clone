import crypto from "crypto";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import {
  fetchCommunityPostsFromBlob,
  fetchSingleCommunityPostFromBlob,
  saveCommunityPostToBlob,
  deleteCommunityPostFromBlob,
} from "./blobStore";
import {
  type AuthorRoleKey,
  type CommunityBoardKey,
  type CommunityLocaleKey,
  type CommunityPost,
  type CommunityVsRealityCheck,
  sanitizeCommunityPost,
} from "./communityTypes";

interface PrebuiltCommunityBundle {
  version: number;
  builtAt: string;
  posts: CommunityPost[];
  vsRealityByPair: Record<string, CommunityVsRealityCheck>;
}

interface SeedIndex {
  posts: CommunityPost[];
  byId: Map<string, CommunityPost>;
  bySchool: Map<string, CommunityPost[]>;
  vsRealityByPair: Record<string, CommunityVsRealityCheck>;
}

// In-memory fallback map for local dev when Blob token isn't configured
const LOCAL_OVERLAY_POSTS = new Map<string, CommunityPost>();
const LOCAL_DELETED_IDS = new Set<string>();

let SEED_INDEX_CACHE: SeedIndex | null = null;

export function hashCommunityPin(raw?: string): string | undefined {
  const clean = String(raw || "").trim();
  if (!clean || clean.length < 2) return undefined;
  return crypto
    .createHash("sha256")
    .update(`ca-comm-pin-v1:${clean}`)
    .digest("hex")
    .slice(0, 28);
}

function loadSeedIndex(): SeedIndex {
  if (SEED_INDEX_CACHE) return SEED_INDEX_CACHE;

  let posts: CommunityPost[] = [];
  let vsRealityByPair: Record<string, CommunityVsRealityCheck> = {};

  const gzPath = path.join(process.cwd(), "data", "community-seeds.json.gz");
  if (fs.existsSync(gzPath)) {
    try {
      const parsed = JSON.parse(
        zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf8")
      ) as PrebuiltCommunityBundle;
      posts = Array.isArray(parsed.posts) ? parsed.posts : [];
      vsRealityByPair = parsed.vsRealityByPair || {};
    } catch (err) {
      console.error("[communityStore] Failed to load community-seeds.json.gz:", err);
    }
  }

  const byId = new Map<string, CommunityPost>();
  const bySchool = new Map<string, CommunityPost[]>();

  for (const p of posts) {
    byId.set(p.id, p);
    if (p.universitySlug) {
      const k = p.universitySlug.toLowerCase();
      const arr = bySchool.get(k);
      if (arr) arr.push(p);
      else bySchool.set(k, [p]);
    }
    if (p.compareSlug && p.compareSlug.toLowerCase() !== p.universitySlug?.toLowerCase()) {
      const k = p.compareSlug.toLowerCase();
      const arr = bySchool.get(k);
      if (arr) arr.push(p);
      else bySchool.set(k, [p]);
    }
  }

  SEED_INDEX_CACHE = { posts, byId, bySchool, vsRealityByPair };
  return SEED_INDEX_CACHE;
}

export function lookupVsRealityCheck(
  slugA?: string,
  slugB?: string
): CommunityVsRealityCheck | null {
  if (!slugA || !slugB || slugA === slugB) return null;
  const a = slugA.toLowerCase();
  const b = slugB.toLowerCase();
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  const hit = loadSeedIndex().vsRealityByPair[key];
  if (!hit || hit.totalSample < 3) return null;

  if (hit.leftSlug.toLowerCase() === a) return hit;
  return {
    pairSlug: `${hit.rightSlug}-vs-${hit.leftSlug}`,
    leftSlug: hit.rightSlug,
    rightSlug: hit.leftSlug,
    leftNameKo: hit.rightNameKo,
    leftNameEn: hit.rightNameEn,
    rightNameKo: hit.leftNameKo,
    rightNameEn: hit.leftNameEn,
    leftPct: hit.rightPct,
    rightPct: hit.leftPct,
    totalSample: hit.totalSample,
  };
}

export async function getAllCommunityPosts(forceFresh = false): Promise<CommunityPost[]> {
  const { posts: seeds } = loadSeedIndex();
  const blobPosts = await fetchCommunityPostsFromBlob<CommunityPost>(forceFresh);

  // Fast path: if zero blob overlays & zero local overlays/deletes, return cached array directly
  if (blobPosts.length === 0 && LOCAL_OVERLAY_POSTS.size === 0 && LOCAL_DELETED_IDS.size === 0) {
    return seeds;
  }

  // Merge: Blob posts (live user posts + live updated overlays of seed posts) take priority
  const byId = new Map<string, CommunityPost>();
  for (const s of seeds) {
    if (!LOCAL_DELETED_IDS.has(s.id)) byId.set(s.id, s);
  }
  for (const b of blobPosts) {
    if (b && typeof b.id === "string" && !LOCAL_DELETED_IDS.has(b.id)) {
      byId.set(b.id, b);
    }
  }
  for (const [id, lp] of LOCAL_OVERLAY_POSTS.entries()) {
    if (!LOCAL_DELETED_IDS.has(id)) byId.set(id, lp);
  }

  return Array.from(byId.values());
}

export async function getCommunityPostById(
  id: string,
  includeRealityCheck = true
): Promise<CommunityPost | null> {
  if (!id || LOCAL_DELETED_IDS.has(id)) return null;

  let post: CommunityPost | null = LOCAL_OVERLAY_POSTS.get(id) || null;
  if (!post) {
    const fromBlob = await fetchSingleCommunityPostFromBlob<CommunityPost>(id);
    if (fromBlob) post = fromBlob;
  }
  if (!post) {
    post = loadSeedIndex().byId.get(id) || null;
  }
  if (!post) return null;

  if (includeRealityCheck && post.universitySlug && post.compareSlug) {
    const reality = lookupVsRealityCheck(post.universitySlug, post.compareSlug);
    return { ...post, vsReality: reality };
  }
  return post;
}

export async function persistCommunityPost(post: CommunityPost): Promise<{ ok: boolean }> {
  LOCAL_OVERLAY_POSTS.set(post.id, post);
  LOCAL_DELETED_IDS.delete(post.id);
  const res = await saveCommunityPostToBlob(post);
  return { ok: res.ok || true };
}

export async function removeCommunityPost(id: string): Promise<void> {
  LOCAL_OVERLAY_POSTS.delete(id);
  LOCAL_DELETED_IDS.add(id);
  await deleteCommunityPostFromBlob(id);
}

export interface CommunityFeedQuery {
  locale?: string; // ko | en | ja | zh | all
  board?: string; // all | hot | free | vs | specs | life | career | parent
  school?: string; // universitySlug
  pair?: string; // "slug1,slug2"
  q?: string;
  sort?: "recent" | "hot" | "comments";
  offset?: number;
  limit?: number;
}

export async function queryCommunityFeed(params: CommunityFeedQuery) {
  const idx = loadSeedIndex();
  const locale = (params.locale || "all").toLowerCase();
  const board = (params.board || "all").toLowerCase();
  const school = (params.school || "").toLowerCase().trim();
  const pairSlugs = (params.pair || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const q = (params.q || "").toLowerCase().trim();
  const sort = params.sort || "recent";
  const offset = Math.max(0, Number(params.offset) || 0);
  const limit = Math.min(60, Math.max(1, Number(params.limit) || 24));

  const matchesLocale = (p: CommunityPost) => {
    if (locale === "all") return true;
    if (locale === "ko") return p.locale === "ko";
    if (locale === "ja") return p.locale === "ja";
    if (locale === "zh") return p.locale === "zh";
    return p.locale === "en";
  };

  let allForHot: CommunityPost[] | null = null;
  let base: CommunityPost[];

  // O(1) fast path for single-school queries (used on /univ/[slug] SSR & school boards!)
  if (school && pairSlugs.length === 0) {
    const seedSchoolPosts = idx.bySchool.get(school) || [];
    const blobPosts = await fetchCommunityPostsFromBlob<CommunityPost>(false);
    const byId = new Map<string, CommunityPost>();
    for (const s of seedSchoolPosts) {
      if (!LOCAL_DELETED_IDS.has(s.id)) byId.set(s.id, s);
    }
    for (const b of blobPosts) {
      if (
        b &&
        typeof b.id === "string" &&
        !LOCAL_DELETED_IDS.has(b.id) &&
        (b.universitySlug?.toLowerCase() === school || b.compareSlug?.toLowerCase() === school)
      ) {
        byId.set(b.id, b);
      }
    }
    for (const [id, lp] of LOCAL_OVERLAY_POSTS.entries()) {
      if (
        !LOCAL_DELETED_IDS.has(id) &&
        (lp.universitySlug?.toLowerCase() === school || lp.compareSlug?.toLowerCase() === school)
      ) {
        byId.set(id, lp);
      }
    }
    base = Array.from(byId.values());
  } else {
    const all = await getAllCommunityPosts(false);
    allForHot = all;
    base = all.filter((p) => {
      if (pairSlugs.length === 2) {
        const u1 = p.universitySlug?.toLowerCase() || "";
        const u2 = p.compareSlug?.toLowerCase() || "";
        const hay = `${p.title} ${p.content}`.toLowerCase();
        const matchesBoth =
          (u1 === pairSlugs[0] && u2 === pairSlugs[1]) ||
          (u1 === pairSlugs[1] && u2 === pairSlugs[0]);
        const matchesOne =
          u1 === pairSlugs[0] || u1 === pairSlugs[1] || u2 === pairSlugs[0] || u2 === pairSlugs[1];
        if (!matchesLocale(p)) return false;
        return matchesBoth || (matchesOne && (p.board === "vs" || hay.includes("vs")));
      }
      // Cross-border Exchange & Abroad board ALWAYS unites all languages (e.g. US student asking Yonsei students!)
      if (board === "exchange" || p.board === "exchange") {
        return true;
      }
      return matchesLocale(p);
    });
  }

  if (school && locale !== "all") {
    // Always keep cross-border exchange threads visible on school boards regardless of language!
    const localizedSchoolPosts = base.filter((p) => matchesLocale(p) || p.board === "exchange");
    if (localizedSchoolPosts.length > 0) {
      base = localizedSchoolPosts;
    }
  }

  // Compute board counts before applying board filter
  const boardCounts: Record<string, number> = {
    all: base.length,
    hot: 0,
    vs: 0,
    exchange: 0,
    free: 0,
    specs: 0,
    life: 0,
    career: 0,
    parent: 0,
  };
  for (const p of base) {
    boardCounts[p.board] = (boardCounts[p.board] || 0) + 1;
    const hotScore = p.likes + p.comments.length * 3 + (p.poll ? 5 : 0);
    if (hotScore >= 12) boardCounts.hot++;
  }

  if (board === "hot") {
    base = base.filter((p) => p.likes + p.comments.length * 3 + (p.poll ? 5 : 0) >= 8);
  } else if (board !== "all") {
    base = base.filter((p) => p.board === board);
  }

  if (q) {
    base = base.filter((p) => {
      const hay = `${p.title} ${p.content} ${p.universityNameKo || ""} ${p.universityNameEn || ""} ${p.universityShort || ""} ${p.specSummary || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }

  const scoreHot = (p: CommunityPost) => {
    const pollVotes = p.poll ? p.poll.options.reduce((s, o) => s + o.votes, 0) : 0;
    const isHumanSeed = p.id.startsWith("hm-");
    return (
      p.likes * 3 +
      p.comments.length * 7 +
      Math.min(35, Math.round(pollVotes / 30)) +
      (p.source === "user" ? 40 : isHumanSeed ? 22 : 0)
    );
  };

  const sortCore = (a: CommunityPost, b: CommunityPost) => {
    if (sort === "hot" || board === "hot") {
      return scoreHot(b) - scoreHot(a);
    }
    if (sort === "comments") {
      if (b.comments.length !== a.comments.length) return b.comments.length - a.comments.length;
      return b.likes - a.likes;
    }
    const aUser = a.source === "user" ? 1 : 0;
    const bUser = b.source === "user" ? 1 : 0;
    if (aUser !== bUser) return bUser - aUser;
    const aHm = a.id.startsWith("hm-") ? 1 : 0;
    const bHm = b.id.startsWith("hm-") ? 1 : 0;
    if (aHm !== bHm) return bHm - aHm;
    const tDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (Math.abs(tDiff) > 86_400_000) return tDiff;
    return scoreHot(b) - scoreHot(a);
  };

  if ((board === "all" || board === "hot") && !school && pairSlugs.length === 0) {
    const userPosts = base.filter((p) => p.source === "user").sort(sortCore);
    const normalPosts = base.filter((p) => p.source !== "user" && !p.poll).sort(sortCore);
    const pollPosts = base.filter((p) => p.source !== "user" && Boolean(p.poll)).sort(sortCore);

    const interleaved: CommunityPost[] = [...userPosts];
    let ni = 0;
    let pi = 0;
    while (ni < normalPosts.length || pi < pollPosts.length) {
      for (let k = 0; k < 5 && ni < normalPosts.length; k++) {
        interleaved.push(normalPosts[ni++]);
      }
      if (pi < pollPosts.length) {
        interleaved.push(pollPosts[pi++]);
      } else if (ni < normalPosts.length) {
        interleaved.push(normalPosts[ni++]);
      }
    }
    base = interleaved;
  } else {
    base.sort(sortCore);
  }

  // Only compute global hot sidebar when needed (skip on single-school / pair strips!)
  const hotPosts = allForHot
    ? allForHot
        .filter((p) => locale === "all" || p.locale === (["ko", "ja", "zh"].includes(locale) ? locale : "en"))
        .filter((p) => p.source === "user" || p.id.startsWith("hm-") || (p.source === "poll" && p.likes >= 20))
        .sort((a, b) => scoreHot(b) - scoreHot(a))
        .slice(0, 5)
        .map(sanitizeCommunityPost)
    : [];

  const pageItems = base.slice(offset, offset + limit).map(sanitizeCommunityPost);

  return {
    total: base.length,
    hasMore: offset + limit < base.length,
    boardCounts,
    hotPosts,
    posts: pageItems,
  };
}
