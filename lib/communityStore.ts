import crypto from "crypto";
import {
  getUniversities,
  getUniversitiesLite,
  buildAllComparisons,
} from "./dataStore";
import { SEED_DECISION_POLLS } from "./decisionPolls";
import {
  fetchCommunityPostsFromBlob,
  fetchSingleCommunityPostFromBlob,
  saveCommunityPostToBlob,
  deleteCommunityPostFromBlob,
} from "./blobStore";
import {
  type AuthorRoleKey,
  type CommunityBoardKey,
  type CommunityComment,
  type CommunityLocaleKey,
  type CommunityPost,
  type CommunityVsRealityCheck,
  mapLegacyTagToBoard,
  sanitizeCommunityPost,
} from "./communityTypes";

// In-memory fallback map for local dev when Blob token isn't configured
const LOCAL_OVERLAY_POSTS = new Map<string, CommunityPost>();
const LOCAL_DELETED_IDS = new Set<string>();

let SEED_POSTS_CACHE: { builtAt: number; posts: CommunityPost[] } | null = null;
const SEED_TTL_MS = 10 * 60_000;

export function hashCommunityPin(raw?: string): string | undefined {
  const clean = String(raw || "").trim();
  if (!clean || clean.length < 2) return undefined;
  return crypto
    .createHash("sha256")
    .update(`ca-comm-pin-v1:${clean}`)
    .digest("hex")
    .slice(0, 28);
}

function detectLocale(text: string, countryCode?: string): CommunityLocaleKey {
  if (/[가-힣]/.test(text)) return "ko";
  if (/[\u3040-\u30FF]/.test(text)) return "ja";
  if (/[\u4E00-\u9FFF]/.test(text) && !/[A-Za-z]{12,}/.test(text)) return "zh";
  if (countryCode === "JP" && /[\u4E00-\u9FFF]/.test(text)) return "ja";
  return "en";
}

function cleanAuthor(raw?: string, locale: CommunityLocaleKey = "ko"): string {
  const cleaned = String(raw || "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned === "ㅇㅇ") {
    return locale === "ko" ? "익명" : locale === "ja" ? "匿名" : locale === "zh" ? "匿名" : "Anonymous";
  }
  return cleaned.slice(0, 24);
}

function inferRoleFromAuthor(raw?: string, board?: CommunityBoardKey): AuthorRoleKey {
  const s = String(raw || "").toLowerCase();
  if (/학부모|parent|엄마|아빠|아버지|어머니/.test(s)) return "parent";
  if (/졸업|alumni|grad|현직/.test(s)) return "alumni";
  if (/합격|admit|prefrosh|새내기|예비/.test(s)) return "admit";
  if (/재학|freshman|sophomore|junior|senior|학번|학생/.test(s)) return "student";
  if (/수험|고3|재수|반수|applicant|지원/.test(s)) return "applicant";
  if (board === "career") return "alumni";
  if (board === "life") return "student";
  return "anon";
}

function normalizeIsoDate(raw?: string): string {
  if (!raw) return "2026-11-15T12:00:00.000Z";
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) return raw;
  const m = raw.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}T12:00:00.000Z`;
  }
  return "2026-11-15T12:00:00.000Z";
}

export function lookupVsRealityCheck(
  slugA?: string,
  slugB?: string
): CommunityVsRealityCheck | null {
  if (!slugA || !slugB || slugA === slugB) return null;
  const a = slugA.toLowerCase();
  const b = slugB.toLowerCase();
  const comps = buildAllComparisons(false);
  const hit = comps.find(
    (c) =>
      (c.slug1?.toLowerCase() === a && c.slug2?.toLowerCase() === b) ||
      (c.slug1?.toLowerCase() === b && c.slug2?.toLowerCase() === a)
  );
  if (!hit || hit.totalAdmitted < 3) return null;

  const unis = getUniversitiesLite();
  const uniMap = new Map(unis.map((u) => [u.slug.toLowerCase(), u]));
  const isDirect = hit.slug1?.toLowerCase() === a;
  const leftSlug = isDirect ? hit.slug1! : hit.slug2!;
  const rightSlug = isDirect ? hit.slug2! : hit.slug1!;
  const uL = uniMap.get(leftSlug.toLowerCase());
  const uR = uniMap.get(rightSlug.toLowerCase());
  const leftPct = Math.round((isDirect ? hit.percentage1 : hit.percentage2) * 10) / 10;
  const rightPct = Math.round((isDirect ? hit.percentage2 : hit.percentage1) * 10) / 10;

  return {
    pairSlug: `${leftSlug}-vs-${rightSlug}`,
    leftSlug,
    rightSlug,
    leftNameKo: uL?.name.ko || (isDirect ? hit.university1 : hit.university2),
    leftNameEn: uL?.name.en || (isDirect ? hit.university1 : hit.university2),
    rightNameKo: uR?.name.ko || (isDirect ? hit.university2 : hit.university1),
    rightNameEn: uR?.name.en || (isDirect ? hit.university2 : hit.university1),
    leftPct,
    rightPct,
    totalSample: hit.totalAdmitted,
  };
}

function buildSeedCommunityPosts(): CommunityPost[] {
  if (SEED_POSTS_CACHE && Date.now() - SEED_POSTS_CACHE.builtAt < SEED_TTL_MS) {
    return SEED_POSTS_CACHE.posts;
  }

  const unis = getUniversities();
  const uniBySlug = new Map(unis.map((u) => [u.slug.toLowerCase(), u]));
  const posts: CommunityPost[] = [];

  // 1. Bridge high-engagement decision polls into natural "고민·VS" anonymous threads (KO + EN cleanly separated!)
  for (const p of SEED_DECISION_POLLS) {
    let leftSlug: string | undefined;
    let rightSlug: string | undefined;
    if (p.relatedVsSlug && p.relatedVsSlug.includes("-vs-")) {
      const parts = p.relatedVsSlug.split("-vs-");
      if (parts.length === 2) {
        if (uniBySlug.has(parts[0].toLowerCase())) leftSlug = parts[0].toLowerCase();
        if (uniBySlug.has(parts[1].toLowerCase())) rightSlug = parts[1].toLowerCase();
      }
    }
    const leftUni = leftSlug ? uniBySlug.get(leftSlug) : undefined;
    const rightUni = rightSlug ? uniBySlug.get(rightSlug) : undefined;

    const totalVotes = p.options.reduce((s, o) => s + o.votes, 0);
    const createdIso = normalizeIsoDate(p.createdAt);

    // Korean thread
    posts.push({
      id: `dp-ko-${p.id}`,
      board: "vs",
      locale: "ko",
      title: p.titleKo,
      content: p.bodyKo,
      author: cleanAuthor(p.author, "ko"),
      authorRole: "admit",
      universitySlug: leftUni?.slug,
      universityNameKo: leftUni?.name.ko,
      universityNameEn: leftUni?.name.en,
      universityNameJa: leftUni?.name.ja,
      universityShort: leftUni?.shortName,
      universityLogo: leftUni?.logoUrl,
      universityColor: leftUni?.color,
      compareSlug: rightUni?.slug,
      compareNameKo: rightUni?.name.ko,
      compareNameEn: rightUni?.name.en,
      poll: {
        options: p.options.map((o, idx) => ({
          id: o.id,
          label: o.labelKo,
          slug: idx === 0 ? leftUni?.slug : idx === 1 ? rightUni?.slug : undefined,
          votes: o.votes,
        })),
      },
      likes: Math.max(8, Math.round(totalVotes / 18)),
      views: Math.max(120, Math.round(totalVotes * 2.4)),
      comments: (p.seedComments || []).map((c, idx) => ({
        id: `dpc-ko-${p.id}-${idx}`,
        author: cleanAuthor(c.author, "ko"),
        role: inferRoleFromAuthor(c.author, "vs"),
        text: c.textKo,
        likes: c.likes,
        createdAt: createdIso,
      })),
      createdAt: createdIso,
      source: "poll",
    });

    // English thread (for non-KR-only or global-relevant polls)
    const isKrOnly = p.category === "kr_sky" || p.category === "med" && /의대|한의대|치대|약대/.test(p.titleKo);
    if (!isKrOnly) {
      posts.push({
        id: `dp-en-${p.id}`,
        board: "vs",
        locale: "en",
        title: p.titleEn,
        content: p.bodyEn,
        author: cleanAuthor(p.author, "en"),
        authorRole: "admit",
        universitySlug: leftUni?.slug,
        universityNameKo: leftUni?.name.ko,
        universityNameEn: leftUni?.name.en,
        universityNameJa: leftUni?.name.ja,
        universityShort: leftUni?.shortName,
        universityLogo: leftUni?.logoUrl,
        universityColor: leftUni?.color,
        compareSlug: rightUni?.slug,
        compareNameKo: rightUni?.name.ko,
        compareNameEn: rightUni?.name.en,
        poll: {
          options: p.options.map((o, idx) => ({
            id: o.id,
            label: o.labelEn,
            slug: idx === 0 ? leftUni?.slug : idx === 1 ? rightUni?.slug : undefined,
            votes: o.votes,
          })),
        },
        likes: Math.max(6, Math.round(totalVotes / 22)),
        views: Math.max(110, Math.round(totalVotes * 2.1)),
        comments: (p.seedComments || []).map((c, idx) => ({
          id: `dpc-en-${p.id}-${idx}`,
          author: cleanAuthor(c.author, "en"),
          role: inferRoleFromAuthor(c.author, "vs"),
          text: c.textEn,
          likes: c.likes,
          createdAt: createdIso,
        })),
        createdAt: createdIso,
        source: "poll",
      });
    }
  }

  // 2. Mirror existing university board posts (freePosts + careerPosts + lifeQA) into unified feed
  for (const u of unis) {
    const hasBoardContent =
      (u.freePosts?.length || 0) > 0 ||
      (u.careerPosts?.length || 0) > 0 ||
      (u.lifeQA?.length || 0) > 0;
    if (!hasBoardContent) continue;

    for (const fp of u.freePosts || []) {
      const locale = detectLocale(`${fp.title} ${fp.content}`, u.countryCode);
      const board = mapLegacyTagToBoard(fp.tag, "free");
      const createdIso = normalizeIsoDate(fp.createdAt);
      posts.push({
        id: `up-${u.slug}-${fp.id}`,
        board,
        locale,
        title: fp.title,
        content: fp.content || fp.title,
        author: cleanAuthor(fp.user, locale),
        authorRole: inferRoleFromAuthor(fp.user, board),
        universitySlug: u.slug,
        universityNameKo: u.name.ko,
        universityNameEn: u.name.en,
        universityNameJa: u.name.ja,
        universityShort: u.shortName,
        universityLogo: u.logoUrl,
        universityColor: u.color,
        likes: fp.likes || 0,
        views: Math.max(40, (fp.likes || 1) * 11 + (fp.comments || 0) * 19),
        comments: (fp.commentList || []).map((c, idx) => ({
          id: c.id || `upc-${u.slug}-${fp.id}-${idx}`,
          author: cleanAuthor(c.user, locale),
          role: inferRoleFromAuthor(c.user, board),
          text: c.text,
          likes: 0,
          createdAt: normalizeIsoDate(c.createdAt),
        })),
        createdAt: createdIso,
        source: "univ",
      });
    }

    for (const cp of u.careerPosts || []) {
      const locale = detectLocale(`${cp.title} ${cp.content}`, u.countryCode);
      const createdIso = normalizeIsoDate(cp.createdAt);
      posts.push({
        id: `up-${u.slug}-car-${cp.id}`,
        board: "career",
        locale,
        title: cp.title,
        content: cp.content || cp.title,
        author: cleanAuthor(cp.user, locale),
        authorRole: inferRoleFromAuthor(cp.user, "career"),
        universitySlug: u.slug,
        universityNameKo: u.name.ko,
        universityNameEn: u.name.en,
        universityNameJa: u.name.ja,
        universityShort: u.shortName,
        universityLogo: u.logoUrl,
        universityColor: u.color,
        likes: cp.likes || 0,
        views: Math.max(35, (cp.likes || 1) * 10 + (cp.comments || 0) * 15),
        comments: (cp.commentList || []).map((c, idx) => ({
          id: c.id || `upcc-${u.slug}-${cp.id}-${idx}`,
          author: cleanAuthor(c.user, locale),
          role: inferRoleFromAuthor(c.user, "career"),
          text: c.text,
          likes: 0,
          createdAt: normalizeIsoDate(c.createdAt),
        })),
        createdAt: createdIso,
        source: "univ",
      });
    }

    for (const qa of u.lifeQA || []) {
      const locale = detectLocale(`${qa.q} ${qa.a || ""}`, u.countryCode);
      const createdIso = normalizeIsoDate(qa.createdAt);
      posts.push({
        id: `up-${u.slug}-qa-${qa.id}`,
        board: "life",
        locale,
        title: qa.q,
        content: qa.q,
        author: cleanAuthor(qa.user, locale),
        authorRole: "applicant",
        universitySlug: u.slug,
        universityNameKo: u.name.ko,
        universityNameEn: u.name.en,
        universityNameJa: u.name.ja,
        universityShort: u.shortName,
        universityLogo: u.logoUrl,
        universityColor: u.color,
        likes: qa.likes || 0,
        views: Math.max(30, (qa.likes || 1) * 9 + (qa.a ? 18 : 0)),
        comments: qa.a
          ? [
              {
                id: `upqa-${u.slug}-${qa.id}-0`,
                author: locale === "ko" ? "재학생" : locale === "ja" ? "在学生" : "Student",
                role: "student",
                text: qa.a,
                likes: Math.max(1, Math.round((qa.likes || 2) * 0.6)),
                createdAt: createdIso,
              },
            ]
          : [],
        createdAt: createdIso,
        source: "univ",
      });
    }
  }

  SEED_POSTS_CACHE = { builtAt: Date.now(), posts };
  return posts;
}

export async function getAllCommunityPosts(forceFresh = false): Promise<CommunityPost[]> {
  const seeds = buildSeedCommunityPosts();
  const blobPosts = await fetchCommunityPostsFromBlob<CommunityPost>(forceFresh);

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
    const seeds = buildSeedCommunityPosts();
    post = seeds.find((s) => s.id === id) || null;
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
  const all = await getAllCommunityPosts(false);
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

  // Filter by school/pair + locale (for school boards, prefer viewer's locale first, fallback to all if 0)
  const matchesLocale = (p: CommunityPost) => {
    if (locale === "all") return true;
    if (locale === "ko") return p.locale === "ko";
    if (locale === "ja") return p.locale === "ja";
    if (locale === "zh") return p.locale === "zh";
    return p.locale === "en";
  };

  let base = all.filter((p) => {
    if (school) {
      return (
        p.universitySlug?.toLowerCase() === school ||
        p.compareSlug?.toLowerCase() === school
      );
    }
    if (pairSlugs.length === 2) {
      const u1 = p.universitySlug?.toLowerCase() || "";
      const u2 = p.compareSlug?.toLowerCase() || "";
      const hay = `${p.title} ${p.content}`.toLowerCase();
      const matchesBoth =
        (u1 === pairSlugs[0] && u2 === pairSlugs[1]) ||
        (u1 === pairSlugs[1] && u2 === pairSlugs[0]);
      const matchesOne = u1 === pairSlugs[0] || u1 === pairSlugs[1] || u2 === pairSlugs[0] || u2 === pairSlugs[1];
      if (!matchesLocale(p)) return false;
      return matchesBoth || (matchesOne && (p.board === "vs" || hay.includes("vs")));
    }
    return matchesLocale(p);
  });

  if (school && locale !== "all") {
    const localizedSchoolPosts = base.filter(matchesLocale);
    if (localizedSchoolPosts.length > 0) {
      base = localizedSchoolPosts;
    }
  }

  // Compute board counts before applying board filter
  const boardCounts: Record<string, number> = {
    all: base.length,
    hot: 0,
    vs: 0,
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

  // Natural sorting: live user posts always float cleanly at the top on "recent", mixed with recent discussions
  const scoreHot = (p: CommunityPost) => {
    const pollVotes = p.poll ? p.poll.options.reduce((s, o) => s + o.votes, 0) : 0;
    return p.likes * 3 + p.comments.length * 6 + Math.min(40, Math.round(pollVotes / 25)) + (p.source === "user" ? 25 : 0);
  };

  base.sort((a, b) => {
    if (sort === "hot" || board === "hot") {
      return scoreHot(b) - scoreHot(a);
    }
    if (sort === "comments") {
      if (b.comments.length !== a.comments.length) return b.comments.length - a.comments.length;
      return b.likes - a.likes;
    }
    // Recent: user-submitted posts first by timestamp, then newest createdAt with deterministic mix across schools
    const aUser = a.source === "user" ? 1 : 0;
    const bUser = b.source === "user" ? 1 : 0;
    if (aUser !== bUser) return bUser - aUser;
    const tDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (Math.abs(tDiff) > 86_400_000) return tDiff;
    return scoreHot(b) - scoreHot(a);
  });

  // Top 5 hot posts for right sidebar (within current locale)
  const hotPool = all
    .filter((p) => locale === "all" || p.locale === (["ko", "ja", "zh"].includes(locale) ? locale : "en"))
    .sort((a, b) => scoreHot(b) - scoreHot(a))
    .slice(0, 5)
    .map(sanitizeCommunityPost);

  const pageItems = base.slice(offset, offset + limit).map(sanitizeCommunityPost);

  return {
    total: base.length,
    hasMore: offset + limit < base.length,
    boardCounts,
    hotPosts: hotPool,
    posts: pageItems,
  };
}
