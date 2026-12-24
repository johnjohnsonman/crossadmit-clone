import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  saveVsCommentToBlob,
  deleteVsCommentFromBlob,
  fetchVsCommentsFromBlob,
} from "@/lib/blobStore";

/**
 * Anonymous VS Debate & Comment Board API (`/api/vs/comments`)
 *
 * Persists permanently in Supabase `university_posts` using canonical pair key
 * `university_slug = "vs:<slugA>--vs--<slugB>"` (alphabetically sorted so
 * `/vs/snu-vs-yonsei` and `/vs/yonsei-vs-snu` share ONE unified debate board!).
 *
 * Each comment MUST choose a stance: `leftSlug`, `rightSlug`, or `"neutral"`.
 */

export interface VsDebateReply {
  id: string;
  author: string;
  stanceSlug: string;
  verifiedUni?: string;
  text: string;
  likes: number;
  createdAt: string;
}

export interface VsDebateComment {
  id: string;
  pairKey: string;
  author: string;
  stanceSlug: string; // exact university slug OR "neutral"
  verifiedUni?: string;
  text: string;
  likes: number;
  reports: number;
  hidden?: boolean;
  hasPassword?: boolean;
  passwordHash?: string;
  authorTokenHash?: string;
  replies: VsDebateReply[];
  createdAt: string;
}

const TOXIC_SPAM_PATTERN =
  /(?:시발|씨발|ㅅㅂ|ㅂㅅ|병신|개새끼|느금마|애미|애비|존나|좆|창녀|한남|한녀|김치녀|페미니즘|문재인|윤석열|이재명|박근혜|좌파|우파|빨갱이|일베|메갈|워마드|토토|바카라|카지노|대출상담|텔레그램\s*@|https?:\/\/[^\s]*(?:casino|bet|porn|xxx))/i;

// Warm-instance fallback store & anti-flood IP limiter
const memComments = new Map<string, VsDebateComment[]>();
const postRateMap = new Map<string, { count: number; resetAt: number }>();

function getCanonicalPairKey(slugA: string, slugB: string): string {
  const a = slugA.trim().toLowerCase();
  const b = slugB.trim().toLowerCase();
  return [a, b].sort().join("--vs--");
}

function getStorageSlug(pairKey: string): string {
  return `vs:${pairKey}`;
}

function hashPassword(raw?: string): string | undefined {
  const clean = String(raw || "").trim();
  if (!clean) return undefined;
  return crypto.createHash("sha256").update(`ca-vs-pw:${clean}`).digest("hex").slice(0, 24);
}

function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

function checkPostRate(ip: string): boolean {
  const now = Date.now();
  const cur = postRateMap.get(ip);
  if (!cur || cur.resetAt <= now) {
    postRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  cur.count += 1;
  return cur.count <= 6;
}

function stripPrivateFields(c: VsDebateComment): Omit<VsDebateComment, "passwordHash" | "authorTokenHash"> {
  const { passwordHash: _pw, authorTokenHash: _at, ...pub } = c;
  void _pw;
  void _at;
  return pub;
}

async function withQuickTimeout<T>(p: PromiseLike<T>, ms: number, fallback: T): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(p),
      new Promise<T>((resolve) => {
        t = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (t) clearTimeout(t);
  }
}

async function fetchCommentsForPair(pairKey: string): Promise<VsDebateComment[]> {
  const storageSlug = getStorageSlug(pairKey);
  const blobComments = await fetchVsCommentsFromBlob<VsDebateComment>(pairKey);
  const byId = new Map<string, VsDebateComment>();
  for (const c of memComments.get(pairKey) || []) byId.set(c.id, c);
  for (const c of blobComments) {
    if (c && c.id && c.text) byId.set(c.id, c);
  }

  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const res = await withQuickTimeout(
        sb
          .from("university_posts")
          .select("id, likes, payload, created_at")
          .eq("university_slug", storageSlug)
          .eq("board", "free")
          .order("created_at", { ascending: false })
          .limit(200),
        1200,
        null
      );
      if (res && !res.error && Array.isArray(res.data)) {
        for (const row of res.data) {
          const p = row.payload as Partial<VsDebateComment> | null;
          if (!p || !p.text) continue;
          const id = String(row.id);
          if (!byId.has(id)) {
            byId.set(id, {
              id,
              pairKey,
              author: String(p.author || "익명"),
              stanceSlug: String(p.stanceSlug || "neutral"),
              verifiedUni: p.verifiedUni ? String(p.verifiedUni) : undefined,
              text: String(p.text),
              likes: typeof row.likes === "number" ? row.likes : Number(p.likes || 0),
              reports: Number(p.reports || 0),
              hidden: Boolean(p.hidden || Number(p.reports || 0) >= 3),
              hasPassword: Boolean(p.hasPassword),
              passwordHash: p.passwordHash ? String(p.passwordHash) : undefined,
              authorTokenHash: p.authorTokenHash ? String(p.authorTokenHash) : undefined,
              replies: Array.isArray(p.replies) ? p.replies : [],
              createdAt: String(p.createdAt || row.created_at || new Date().toISOString()),
            } as VsDebateComment);
          }
        }
      }
    } catch {
      // fall through to Blob + memory
    }
  }
  const merged = Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  memComments.set(pairKey, merged);
  return merged;
}

async function upsertComment(pairKey: string, comment: VsDebateComment): Promise<void> {
  const existing = memComments.get(pairKey) || [];
  const idx = existing.findIndex((x) => x.id === comment.id);
  if (idx >= 0) existing[idx] = comment;
  else existing.unshift(comment);
  memComments.set(pairKey, existing);

  // Permanent zero-cost persistence in Vercel Blob
  await saveVsCommentToBlob(pairKey, comment);

  const sb = getSupabaseAdmin();
  if (!sb) return;
  await withQuickTimeout(
    sb.from("university_posts").upsert(
      {
        id: comment.id,
        university_slug: getStorageSlug(pairKey),
        board: "free",
        author: comment.author,
        title: `vs:${comment.stanceSlug}`,
        content: comment.text,
        tag: comment.stanceSlug,
        likes: comment.likes,
        created_at: comment.createdAt,
        payload: comment,
      },
      { onConflict: "id" }
    ),
    2000,
    null
  );
}

async function deleteCommentById(pairKey: string, id: string): Promise<void> {
  const existing = memComments.get(pairKey) || [];
  memComments.set(
    pairKey,
    existing.filter((x) => x.id !== id)
  );
  await deleteVsCommentFromBlob(pairKey, id);
  const sb = getSupabaseAdmin();
  if (!sb) return;
  await withQuickTimeout(
    sb.from("university_posts").delete().eq("id", id).eq("university_slug", getStorageSlug(pairKey)),
    2000,
    null
  );
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const left = (searchParams.get("left") || "").trim();
    const right = (searchParams.get("right") || "").trim();
    if (!left || !right) {
      return NextResponse.json({ success: false, error: "left and right slugs are required" }, { status: 400 });
    }
    const pairKey = getCanonicalPairKey(left, right);
    const comments = await fetchCommentsForPair(pairKey);
    const visible = comments.filter((c) => !c.hidden);

    const stanceCounts: Record<string, number> = {
      [left.toLowerCase()]: 0,
      [right.toLowerCase()]: 0,
      neutral: 0,
    };
    for (const c of visible) {
      const k = c.stanceSlug.toLowerCase();
      stanceCounts[k] = (stanceCounts[k] || 0) + 1;
    }

    return NextResponse.json(
      {
        success: true,
        pairKey,
        comments: visible.map(stripPrivateFields),
        stanceCounts,
        total: visible.length,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[API /vs/comments GET] Error:", err);
    return NextResponse.json({ success: false, error: "Failed to load comments" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "create" | "like" | "reply" | "report" | "delete" | "seed_batch";
      left?: string;
      right?: string;
      stanceSlug?: string;
      author?: string;
      verifiedUni?: string;
      text?: string;
      password?: string;
      authorToken?: string;
      commentId?: string;
      replyId?: string;
      items?: VsDebateComment[];
    };

    const left = String(body.left || "").trim().toLowerCase();
    const right = String(body.right || "").trim().toLowerCase();
    if (!left || !right) {
      return NextResponse.json({ success: false, error: "left and right are required" }, { status: 400 });
    }
    const pairKey = getCanonicalPairKey(left, right);
    const action = body.action || "create";
    const allowedStances = new Set([left, right, "neutral"]);

    // 0. ADMIN SEED BATCH (idempotent: only inserts when pair has 0 existing comments)
    if (action === "seed_batch" && Array.isArray(body.items)) {
      const secret = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET || "";
      const provided = request.headers.get("x-admin-secret") || "";
      if (!secret || !provided || provided !== secret) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
      }
      const existing = await fetchCommentsForPair(pairKey);
      if (existing.length > 0) {
        return NextResponse.json({ success: true, skipped: true, existing: existing.length });
      }
      let inserted = 0;
      for (const item of body.items) {
        if (!item?.id || !item?.text || !allowedStances.has(String(item.stanceSlug || "").toLowerCase())) {
          continue;
        }
        await upsertComment(pairKey, {
          ...item,
          pairKey,
          stanceSlug: String(item.stanceSlug).toLowerCase(),
        });
        inserted++;
      }
      return NextResponse.json({ success: true, skipped: false, inserted });
    }

    // 1. LIKE
    if (action === "like" && body.commentId) {
      const list = await fetchCommentsForPair(pairKey);
      const target = list.find((c) => c.id === body.commentId);
      if (!target) {
        return NextResponse.json({ success: false, error: "Comment not found" }, { status: 404 });
      }
      if (body.replyId) {
        const rep = target.replies.find((r) => r.id === body.replyId);
        if (rep) rep.likes += 1;
      } else {
        target.likes += 1;
      }
      await upsertComment(pairKey, target);
      return NextResponse.json({ success: true, comment: stripPrivateFields(target) });
    }

    // 2. REPORT (auto-blind at 3 reports)
    if (action === "report" && body.commentId) {
      const list = await fetchCommentsForPair(pairKey);
      const target = list.find((c) => c.id === body.commentId);
      if (!target) {
        return NextResponse.json({ success: false, error: "Comment not found" }, { status: 404 });
      }
      target.reports = (target.reports || 0) + 1;
      if (target.reports >= 3) target.hidden = true;
      await upsertComment(pairKey, target);
      return NextResponse.json({ success: true, hidden: Boolean(target.hidden) });
    }

    // 3. DELETE with password OR browser authorToken
    if (action === "delete" && body.commentId) {
      const list = await fetchCommentsForPair(pairKey);
      const target = list.find((c) => c.id === body.commentId);
      if (!target) {
        return NextResponse.json({ success: false, error: "Comment not found" }, { status: 404 });
      }
      const pwHash = hashPassword(body.password);
      const tokenHash = hashPassword(body.authorToken);
      const okByPw = Boolean(target.passwordHash && pwHash && target.passwordHash === pwHash);
      const okByToken = Boolean(
        target.authorTokenHash && tokenHash && target.authorTokenHash === tokenHash
      );
      if (!okByPw && !okByToken) {
        return NextResponse.json(
          { success: false, error: "비밀번호가 일치하지 않습니다." },
          { status: 403 }
        );
      }
      await deleteCommentById(pairKey, target.id);
      return NextResponse.json({ success: true, deletedId: target.id });
    }

    // Rate limit for create / reply
    const ip = getClientIp(request);
    if (!checkPostRate(ip)) {
      return NextResponse.json(
        { success: false, error: "잠시 후 다시 작성해 주세요. (연속 작성 제한)" },
        { status: 429 }
      );
    }

    const cleanText = String(body.text || "").trim().slice(0, 500);
    if (cleanText.length < 2) {
      return NextResponse.json(
        { success: false, error: "내용을 2자 이상 입력해 주세요." },
        { status: 400 }
      );
    }
    if (TOXIC_SPAM_PATTERN.test(cleanText)) {
      return NextResponse.json(
        { success: false, error: "욕설·혐오 표현·외부 스팸 링크는 등록할 수 없습니다." },
        { status: 400 }
      );
    }

    const stanceSlug = String(body.stanceSlug || "").trim().toLowerCase();
    if (!allowedStances.has(stanceSlug)) {
      return NextResponse.json(
        { success: false, error: "투표 대상(대학 또는 중립)을 반드시 선택해 주세요." },
        { status: 400 }
      );
    }

    const cleanAuthor = String(body.author || "").trim().slice(0, 20) || "익명";
    const verifiedUni = body.verifiedUni ? String(body.verifiedUni).trim().slice(0, 32) : undefined;

    // 4. REPLY
    if (action === "reply" && body.commentId) {
      const list = await fetchCommentsForPair(pairKey);
      const target = list.find((c) => c.id === body.commentId);
      if (!target) {
        return NextResponse.json({ success: false, error: "Comment not found" }, { status: 404 });
      }
      const reply: VsDebateReply = {
        id: `vsr-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
        author: cleanAuthor,
        stanceSlug,
        verifiedUni,
        text: cleanText,
        likes: 0,
        createdAt: new Date().toISOString(),
      };
      target.replies = [...(target.replies || []), reply];
      await upsertComment(pairKey, target);
      return NextResponse.json({ success: true, comment: stripPrivateFields(target), reply });
    }

    // 5. CREATE NEW COMMENT
    const pwHash = hashPassword(body.password);
    const authorTokenHash = hashPassword(body.authorToken);
    const created: VsDebateComment = {
      id: `vsc-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
      pairKey,
      author: cleanAuthor,
      stanceSlug,
      verifiedUni,
      text: cleanText,
      likes: 0,
      reports: 0,
      hidden: false,
      hasPassword: Boolean(pwHash),
      passwordHash: pwHash,
      authorTokenHash,
      replies: [],
      createdAt: new Date().toISOString(),
    };
    await upsertComment(pairKey, created);

    return NextResponse.json({ success: true, comment: stripPrivateFields(created) });
  } catch (err) {
    console.error("[API /vs/comments POST] Error:", err);
    return NextResponse.json({ success: false, error: "Failed to save comment" }, { status: 500 });
  }
}
