import { NextResponse } from "next/server";
import { resolveAdmissionById } from "@/lib/admissionLookup";
import {
  addCommentToDbRecord,
  deleteCommentFromDbRecord,
  getDbEngageRecord,
  getPopularDbPicks,
  sanitizeDbComment,
  toggleLikeDbRecord,
} from "@/lib/dbEngageStore";
import { isAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const [resolved, engage, picks] = await Promise.all([
    resolveAdmissionById(decodedId),
    getDbEngageRecord(decodedId, false),
    getPopularDbPicks(false),
  ]);

  if (!resolved) {
    return NextResponse.json({ error: "Record not found" }, { status: 404 });
  }

  const pick = picks.find((p) => p.recordId === decodedId);
  const baseComments = (resolved.record.comments || []).map((c) => ({
    id: c.id,
    author: c.author,
    content: c.content,
    createdAt: typeof c.createdAt === "string" ? c.createdAt : new Date(c.createdAt).toISOString(),
    isAnonymous: c.isAnonymous,
  }));
  const liveComments = (engage.comments || []).map(sanitizeDbComment);
  const seen = new Set(baseComments.map((c) => c.id));
  const mergedComments = [...baseComments, ...liveComments.filter((c) => !seen.has(c.id))];

  return NextResponse.json({
    ...resolved.record,
    likes: (resolved.record.likes || 0) + (engage.likes || 0),
    comments: mergedComments,
    isPopularPick: Boolean(pick),
    popularBadge: pick?.badge,
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const decodedId = decodeURIComponent(id);
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      commentId?: string;
      password?: string;
      authorToken?: string;
      comment?: {
        author?: string;
        content?: string;
        isAnonymous?: boolean;
        password?: string;
        authorToken?: string;
        flair?: string;
        flairVerified?: boolean;
      };
    };

    const action = String(body.action || "");

    if (action === "like" || action === "unlike") {
      const delta = action === "unlike" ? -1 : 1;
      const res = await toggleLikeDbRecord(decodedId, delta);
      return NextResponse.json({
        success: true,
        likes: res.likes,
        commentCount: res.commentCount,
      });
    }

    if (action === "comment" && body.comment) {
      const content = String(body.comment.content || "").trim();
      if (content.length < 1) {
        return NextResponse.json({ success: false, error: "댓글 내용을 입력해 주세요." }, { status: 400 });
      }
      const res = await addCommentToDbRecord(decodedId, {
        author: body.comment.author,
        content,
        isAnonymous: body.comment.isAnonymous,
        password: body.comment.password,
        authorToken: body.comment.authorToken,
        flair: body.comment.flair,
        flairVerified: body.comment.flairVerified,
      });
      return NextResponse.json({
        success: true,
        comment: res.comment,
        comments: res.comments,
      });
    }

    if (action === "deleteComment" && body.commentId) {
      const admin = isAdminRequest(request);
      const res = await deleteCommentFromDbRecord(decodedId, String(body.commentId), {
        password: body.password,
        authorToken: body.authorToken,
        isAdmin: admin,
      });
      if (!res.ok) {
        return NextResponse.json({ success: false, error: res.error || "삭제 실패" }, { status: 403 });
      }
      return NextResponse.json({
        success: true,
        comments: res.comments || [],
      });
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("[POST /api/admissions/[id]] Error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
