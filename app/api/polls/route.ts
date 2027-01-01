import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  isSupabaseCircuitOpen,
  markSupabaseCircuitOpen,
} from "@/lib/supabase";
import {
  saveUserPollToBlob,
  deleteUserPollFromBlob,
  fetchUserPollsFromBlob,
  savePollCommentToBlob,
  deletePollCommentFromBlob,
  fetchPollCommentsFromBlob,
  savePollVotesToBlob,
  fetchPollVotesFromBlob,
  fetchAllPollVotesFromBlob,
} from "@/lib/blobStore";
import { attachG2gCookie } from "@/lib/premiumServer";
import {
  POLL_CATEGORIES,
  SEED_DECISION_POLLS,
  type DecisionPoll,
  type PollCategoryKey,
  type PollComment,
  type PollOption,
} from "@/lib/decisionPolls";

export const dynamic = "force-dynamic";

const POLLS_SLUG = "__decision_polls__";
const POLL_VOTES_SLUG = "__decision_poll_votes__";

const TOXIC_SPAM_PATTERN =
  /(?:시발|씨발|ㅅㅂ|ㅂㅅ|병신|개새끼|느금마|애미|애비|존나|좆|창녀|토토|바카라|카지노|대출상담|텔레그램\s*@|https?:\/\/[^\s]*(?:casino|bet|porn|xxx))/i;

// Warm-instance memory state (zero-hang fallback + fast reads)
const memUserPolls = new Map<string, DecisionPoll>();
const memVoteDeltas = new Map<string, Record<string, number>>();
const memPollComments = new Map<string, PollComment[]>();
const voteRateDedup = new Set<string>();
const postRateMap = new Map<string, { count: number; resetAt: number }>();

function withTimeout<T>(promise: PromiseLike<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function hashSecret(raw?: string): string | undefined {
  const clean = String(raw || "").trim();
  if (!clean) return undefined;
  return crypto.createHash("sha256").update(`ca-poll-sec:${clean}`).digest("hex").slice(0, 24);
}

function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

function checkRate(ip: string, maxPerMin = 8): boolean {
  const now = Date.now();
  const cur = postRateMap.get(ip);
  if (!cur || cur.resetAt <= now) {
    postRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  cur.count += 1;
  return cur.count <= maxPerMin;
}

function stripPollSecrets(p: DecisionPoll): Omit<DecisionPoll, "passwordHash" | "authorTokenHash"> {
  const { passwordHash: _p, authorTokenHash: _a, ...pub } = p;
  void _p;
  void _a;
  return pub;
}

function stripCommentSecrets(c: PollComment): Omit<PollComment, "passwordHash" | "authorTokenHash"> {
  const { passwordHash: _p, authorTokenHash: _a, ...pub } = c;
  void _p;
  void _a;
  return pub;
}

let pollsCacheTs = 0;
let pollsCircuitUntil = 0;
const POLLS_CACHE_TTL_MS = 3 * 60_000;
const POLLS_CIRCUIT_MS = 5 * 60_000;

async function loadAllPollsFromStore(forceFresh = false): Promise<DecisionPoll[]> {
  const sb = getSupabaseAdmin();
  const userPolls = new Map<string, DecisionPoll>(memUserPolls);
  const voteDeltas = new Map<string, Record<string, number>>(memVoteDeltas);

  // Always merge permanent Vercel Blob user polls & vote deltas
  const [blobPolls, blobVotes] = await Promise.all([
    fetchUserPollsFromBlob<DecisionPoll>(forceFresh),
    fetchAllPollVotesFromBlob(forceFresh),
  ]);
  for (const p of blobPolls) {
    if (p && p.id && Array.isArray(p.options) && p.options.length >= 2) {
      userPolls.set(p.id, p);
      memUserPolls.set(p.id, p);
    }
  }
  for (const v of blobVotes) {
    const existing = voteDeltas.get(v.pollId) || {};
    const mergedDelta: Record<string, number> = { ...existing };
    for (const [optId, cnt] of Object.entries(v.deltas)) {
      mergedDelta[optId] = Math.max(mergedDelta[optId] || 0, Number(cnt) || 0);
    }
    voteDeltas.set(v.pollId, mergedDelta);
    memVoteDeltas.set(v.pollId, mergedDelta);
  }

  const shouldQueryDb =
    Boolean(sb) &&
    !isSupabaseCircuitOpen() &&
    (forceFresh || (Date.now() - pollsCacheTs > POLLS_CACHE_TTL_MS && Date.now() >= pollsCircuitUntil));

  if (sb && shouldQueryDb) {
    try {
      const [pollsRes, votesRes] = await Promise.all([
        withTimeout(
          sb
            .from("university_posts")
            .select("id, payload, created_at")
            .eq("university_slug", POLLS_SLUG)
            .order("created_at", { ascending: false })
            .limit(80),
          650,
          null
        ),
        withTimeout(
          sb
            .from("university_posts")
            .select("id, payload")
            .eq("university_slug", POLL_VOTES_SLUG)
            .limit(120),
          650,
          null
        ),
      ]);

      if ((!pollsRes || pollsRes.error) && (!votesRes || votesRes.error)) {
        pollsCircuitUntil = Date.now() + POLLS_CIRCUIT_MS;
        markSupabaseCircuitOpen();
      } else {
        pollsCacheTs = Date.now();
      }

      if (pollsRes?.data && Array.isArray(pollsRes.data)) {
        for (const row of pollsRes.data) {
          const p = row.payload as DecisionPoll | null;
          if (p && p.id && Array.isArray(p.options) && p.options.length >= 2) {
            userPolls.set(p.id, p);
            memUserPolls.set(p.id, p);
          }
        }
      }

      if (votesRes?.data && Array.isArray(votesRes.data)) {
        for (const row of votesRes.data) {
          const p = row.payload as { pollId?: string; deltas?: Record<string, number> } | null;
          if (p?.pollId && p.deltas) {
            voteDeltas.set(p.pollId, p.deltas);
            memVoteDeltas.set(p.pollId, p.deltas);
          }
        }
      }
    } catch {
      // fallback to memory + seeds
    }
  }

  // Merge live vote deltas onto both user-created polls and curated seed polls
  const merged: DecisionPoll[] = [];
  const seen = new Set<string>();

  for (const p of userPolls.values()) {
    seen.add(p.id);
    const deltas = voteDeltas.get(p.id) || {};
    merged.push({
      ...p,
      options: p.options.map((opt) => ({
        ...opt,
        votes: opt.votes + (deltas[opt.id] || 0),
      })),
    });
  }

  for (const s of SEED_DECISION_POLLS) {
    if (seen.has(s.id)) continue;
    const deltas = voteDeltas.get(s.id) || {};
    const extraComments = (memPollComments.get(s.id) || []).length;
    merged.push({
      ...s,
      commentCount: s.commentCount + extraComments,
      options: s.options.map((opt) => ({
        ...opt,
        votes: opt.votes + (deltas[opt.id] || 0),
      })),
    });
  }

  return merged;
}

async function loadCommentsForPoll(pollId: string): Promise<PollComment[]> {
  const slug = `poll:${pollId}`;
  const sb = getSupabaseAdmin();
  const byId = new Map<string, PollComment>();

  for (const c of memPollComments.get(pollId) || []) {
    if (c && c.id && c.text && !c.hidden) byId.set(c.id, c);
  }

  // Always read durable Vercel Blob comments (forceFresh so cross-instance refreshes stay 100% consistent)
  const blobComments = await fetchPollCommentsFromBlob<PollComment>(pollId, true);
  for (const c of blobComments) {
    if (c && c.id && c.text && !c.hidden) byId.set(c.id, c);
  }

  if (sb && !isSupabaseCircuitOpen()) {
    try {
      const res = await withTimeout(
        sb
          .from("university_posts")
          .select("id, likes, payload, created_at")
          .eq("university_slug", slug)
          .order("created_at", { ascending: false })
          .limit(120),
        2000,
        null
      );
      if (!res || res.error) {
        markSupabaseCircuitOpen();
      } else if (res.data && Array.isArray(res.data)) {
        for (const row of res.data) {
          const c = row.payload as PollComment | null;
          if (c && c.id && c.text && !c.hidden) byId.set(c.id, c);
        }
      }
    } catch {
      markSupabaseCircuitOpen();
    }
  }

  const live = Array.from(byId.values()).sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  memPollComments.set(pollId, live);

  // Append seed comments for curated seed polls (include textEn so non-Korean UI never leaks Korean!)
  const seedPoll = SEED_DECISION_POLLS.find((p) => p.id === pollId);
  const seedList: PollComment[] = (seedPoll?.seedComments || []).map((sc, idx) => ({
    id: `seed-pc-${pollId}-${idx}`,
    pollId,
    author: sc.author,
    stanceId: sc.stanceId,
    text: sc.textKo,
    textEn: sc.textEn,
    likes: sc.likes,
    reports: 0,
    createdAt: seedPoll?.createdAt || new Date().toISOString(),
  }));

  const seen = new Set(live.map((c) => c.id));
  return [...live, ...seedList.filter((s) => !seen.has(s.id))];
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const pollId = searchParams.get("id")?.trim();
    const allPolls = await loadAllPollsFromStore(Boolean(pollId));

    if (pollId) {
      const found = allPolls.find((p) => p.id === pollId);
      if (!found) {
        return NextResponse.json({ success: false, error: "Poll not found" }, { status: 404 });
      }
      const [comments, freshDeltas] = await Promise.all([
        loadCommentsForPoll(pollId),
        fetchPollVotesFromBlob(pollId, true),
      ]);
      const hydratedPoll: DecisionPoll = freshDeltas
        ? {
            ...found,
            options: found.options.map((opt) => ({
              ...opt,
              votes: Math.max(opt.votes, Number(freshDeltas[opt.id] || 0)),
            })),
          }
        : found;
      return NextResponse.json(
        {
          success: true,
          poll: stripPollSecrets(hydratedPoll),
          comments: comments.map(stripCommentSecrets),
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const categoryCounts: Record<string, number> = { all: allPolls.length };
    for (const c of POLL_CATEGORIES) {
      if (c.key !== "all") categoryCounts[c.key] = 0;
    }
    for (const p of allPolls) {
      categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
    }

    return NextResponse.json(
      {
        success: true,
        polls: allPolls.map(stripPollSecrets),
        categoryCounts,
      },
      { headers: { "Cache-Control": "public, max-age=15, s-maxage=30, stale-while-revalidate=120" } }
    );
  } catch (err) {
    console.error("[API /polls GET] Error:", err);
    return NextResponse.json({ success: false, error: "Failed to load polls" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "vote" | "create" | "edit" | "close" | "delete" | "comment" | "delete_comment";
      pollId?: string;
      optionId?: string;
      title?: string;
      bodyText?: string;
      category?: string;
      options?: string[];
      daysLeft?: number;
      author?: string;
      password?: string;
      authorToken?: string;
      stanceId?: string;
      text?: string;
      commentId?: string;
    };

    const action = body.action || "vote";
    const ip = getClientIp(request);
    const sb = getSupabaseAdmin();

    // 1. ONE-CLICK ZERO-LOGIN VOTE
    if (action === "vote" && body.pollId && body.optionId) {
      const pollId = String(body.pollId).trim();
      const optionId = String(body.optionId).trim();
      const dedupKey = `${pollId}:${ip}`;
      const alreadyVoted = voteRateDedup.has(dedupKey);
      if (!alreadyVoted) {
        if (voteRateDedup.size > 20_000) voteRateDedup.clear();
        voteRateDedup.add(dedupKey);

        const existingBlob = (await fetchPollVotesFromBlob(pollId, true)) || {};
        const cur: Record<string, number> = { ...existingBlob, ...(memVoteDeltas.get(pollId) || {}) };
        for (const [k, v] of Object.entries(existingBlob)) {
          cur[k] = Math.max(cur[k] || 0, Number(v) || 0);
        }
        cur[optionId] = (cur[optionId] || 0) + 1;
        memVoteDeltas.set(pollId, cur);
        await savePollVotesToBlob(pollId, cur);

        if (sb) {
          await withTimeout(
            sb.from("university_posts").upsert(
              {
                id: `pvote-${pollId}`.slice(0, 120),
                university_slug: POLL_VOTES_SLUG,
                board: "free",
                author: "system",
                title: `votes:${pollId}`,
                content: null,
                tag: "poll_votes",
                likes: Object.values(cur).reduce((a, b) => a + b, 0),
                created_at: new Date().toISOString(),
                payload: { pollId, deltas: cur },
              },
              { onConflict: "id" }
            ),
            2000,
            null
          );
        }
      }

      const all = await loadAllPollsFromStore();
      const updated = all.find((p) => p.id === pollId);
      return NextResponse.json({
        success: true,
        alreadyVoted,
        poll: updated ? stripPollSecrets(updated) : null,
      });
    }

    // 2. CREATE NEW DILEMMA POLL (+ AUTO 24H GIVE-TO-GET PRO UNLOCK!)
    if (action === "create") {
      if (!checkRate(ip, 5)) {
        return NextResponse.json(
          { success: false, error: "잠시 후 다시 등록해 주세요." },
          { status: 429 }
        );
      }

      const title = String(body.title || "").trim().slice(0, 110);
      const bodyText = String(body.bodyText || "").trim().slice(0, 600);
      if (title.length < 4) {
        return NextResponse.json(
          { success: false, error: "고민 제목을 4자 이상 입력해 주세요." },
          { status: 400 }
        );
      }
      if (TOXIC_SPAM_PATTERN.test(title) || TOXIC_SPAM_PATTERN.test(bodyText)) {
        return NextResponse.json(
          { success: false, error: "부적절한 표현이나 스팸 링크는 등록할 수 없습니다." },
          { status: 400 }
        );
      }

      const rawOpts = Array.isArray(body.options)
        ? body.options.map((o) => String(o || "").trim().slice(0, 40)).filter(Boolean)
        : [];
      if (rawOpts.length < 2 || rawOpts.length > 3) {
        return NextResponse.json(
          { success: false, error: "비교할 대학(선택지)을 2~3개 입력해 주세요." },
          { status: 400 }
        );
      }

      const palette = ["#1D4ED8", "#B45309", "#059669"];
      const options: PollOption[] = rawOpts.map((label, i) => ({
        id: `opt-${i}`,
        labelKo: label,
        labelEn: label,
        color: palette[i % palette.length],
        votes: 0,
      }));

      const validCats = new Set<string>(POLL_CATEGORIES.map((c) => c.key).filter((k) => k !== "all"));
      const category = (
        validCats.has(String(body.category || "")) ? String(body.category) : "kr_sky"
      ) as Exclude<PollCategoryKey, "all">;
      const daysLeft = Math.min(30, Math.max(1, Number(body.daysLeft) || 7));
      const cleanAuthor = String(body.author || "").trim().slice(0, 20) || "익명";
      const pwHash = hashSecret(body.password);
      const authorTokenHash = hashSecret(body.authorToken);
      const nowIso = new Date().toISOString();

      const created: DecisionPoll = {
        id: `poll-u-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`,
        category,
        titleKo: title,
        titleEn: title,
        bodyKo: bodyText,
        bodyEn: bodyText,
        author: cleanAuthor,
        options,
        commentCount: 0,
        daysLeft,
        closed: false,
        isUserCreated: true,
        hasPassword: Boolean(pwHash),
        passwordHash: pwHash,
        authorTokenHash,
        createdAt: nowIso,
      };

      memUserPolls.set(created.id, created);
      await saveUserPollToBlob(created);
      if (sb) {
        await withTimeout(
          sb.from("university_posts").upsert(
            {
              id: created.id,
              university_slug: POLLS_SLUG,
              board: "free",
              author: cleanAuthor,
              title: created.titleKo,
              content: created.bodyKo || null,
              tag: created.category,
              likes: 0,
              created_at: nowIso,
              payload: created,
            },
            { onConflict: "id" }
          ),
          2500,
          null
        );
      }

      return NextResponse.json({
        success: true,
        poll: stripPollSecrets(created),
      });
    }

    // 3. EDIT / CLOSE / DELETE USER POLL (verified via authorToken OR password)
    if ((action === "edit" || action === "close" || action === "delete") && body.pollId) {
      const pollId = String(body.pollId).trim();
      const all = await loadAllPollsFromStore();
      const target = memUserPolls.get(pollId) || all.find((p) => p.id === pollId && p.isUserCreated);
      if (!target || !target.isUserCreated) {
        return NextResponse.json({ success: false, error: "수정/삭제할 수 없는 글입니다." }, { status: 404 });
      }

      const pwHash = hashSecret(body.password);
      const tokHash = hashSecret(body.authorToken);
      const okByPw = Boolean(target.passwordHash && pwHash && target.passwordHash === pwHash);
      const okByTok = Boolean(target.authorTokenHash && tokHash && target.authorTokenHash === tokHash);
      if (!okByPw && !okByTok) {
        return NextResponse.json({ success: false, error: "작성자 권한이 없습니다." }, { status: 403 });
      }

      if (action === "delete") {
        memUserPolls.delete(pollId);
        await deleteUserPollFromBlob(pollId);
        if (sb) {
          await withTimeout(sb.from("university_posts").delete().eq("id", pollId), 2000, null);
        }
        return NextResponse.json({ success: true, deletedId: pollId });
      }

      const updated: DecisionPoll = {
        ...target,
        ...(action === "close" ? { closed: true, daysLeft: 0 } : {}),
        ...(action === "edit" && typeof body.bodyText === "string"
          ? {
              bodyKo: body.bodyText.trim().slice(0, 600),
              bodyEn: body.bodyText.trim().slice(0, 600),
            }
          : {}),
      };
      memUserPolls.set(pollId, updated);
      await saveUserPollToBlob(updated);
      if (sb) {
        await withTimeout(
          sb.from("university_posts").upsert(
            {
              id: updated.id,
              university_slug: POLLS_SLUG,
              board: "free",
              author: updated.author,
              title: updated.titleKo,
              content: updated.bodyKo || null,
              tag: updated.category,
              likes: 0,
              created_at: updated.createdAt,
              payload: updated,
            },
            { onConflict: "id" }
          ),
          2000,
          null
        );
      }
      return NextResponse.json({ success: true, poll: stripPollSecrets(updated) });
    }

    // 4. ADD STANCE-TAGGED COMMENT TO POLL
    if (action === "comment" && body.pollId) {
      if (!checkRate(ip, 10)) {
        return NextResponse.json({ success: false, error: "잠시 후 다시 작성해 주세요." }, { status: 429 });
      }
      const pollId = String(body.pollId).trim();
      const cleanText = String(body.text || "").trim().slice(0, 400);
      if (cleanText.length < 2) {
        return NextResponse.json({ success: false, error: "댓글을 2자 이상 입력해 주세요." }, { status: 400 });
      }
      if (TOXIC_SPAM_PATTERN.test(cleanText)) {
        return NextResponse.json({ success: false, error: "부적절한 표현은 등록할 수 없습니다." }, { status: 400 });
      }

      const stanceId = String(body.stanceId || "neutral").trim();
      const cleanAuthor = String(body.author || "").trim().slice(0, 20) || "익명";
      const pwHash = hashSecret(body.password);
      const authorTokenHash = hashSecret(body.authorToken);
      const nowIso = new Date().toISOString();

      const comment: PollComment = {
        id: `pc-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`,
        pollId,
        author: cleanAuthor,
        stanceId,
        text: cleanText,
        likes: 0,
        reports: 0,
        hasPassword: Boolean(pwHash),
        passwordHash: pwHash,
        authorTokenHash,
        createdAt: nowIso,
      };

      const existing = memPollComments.get(pollId) || [];
      memPollComments.set(pollId, [comment, ...existing]);
      await savePollCommentToBlob(pollId, comment);

      if (sb) {
        await withTimeout(
          sb.from("university_posts").upsert(
            {
              id: comment.id,
              university_slug: `poll:${pollId}`,
              board: "free",
              author: cleanAuthor,
              title: `stance:${stanceId}`,
              content: cleanText,
              tag: stanceId,
              likes: 0,
              created_at: nowIso,
              payload: comment,
            },
            { onConflict: "id" }
          ),
          2000,
          null
        );
      }

      return NextResponse.json({ success: true, comment: stripCommentSecrets(comment) });
    }

    // 5. DELETE POLL COMMENT (via authorToken OR password — NO comment editing!)
    if (action === "delete_comment" && body.pollId && body.commentId) {
      const pollId = String(body.pollId).trim();
      const commentId = String(body.commentId).trim();
      const comments = await loadCommentsForPoll(pollId);
      const target = comments.find((c) => c.id === commentId);
      if (!target) {
        return NextResponse.json({ success: false, error: "댓글을 찾을 수 없습니다." }, { status: 404 });
      }
      const pwHash = hashSecret(body.password);
      const tokHash = hashSecret(body.authorToken);
      const okByPw = Boolean(target.passwordHash && pwHash && target.passwordHash === pwHash);
      const okByTok = Boolean(target.authorTokenHash && tokHash && target.authorTokenHash === tokHash);
      if (!okByPw && !okByTok) {
        return NextResponse.json({ success: false, error: "삭제 권한이 없습니다." }, { status: 403 });
      }
      memPollComments.set(
        pollId,
        (memPollComments.get(pollId) || []).filter((c) => c.id !== commentId)
      );
      await deletePollCommentFromBlob(pollId, commentId);
      if (sb) {
        await withTimeout(sb.from("university_posts").delete().eq("id", commentId), 2000, null);
      }
      return NextResponse.json({ success: true, deletedId: commentId });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("[API /polls POST] Error:", err);
    return NextResponse.json({ success: false, error: "Server error" }, { status: 500 });
  }
}
