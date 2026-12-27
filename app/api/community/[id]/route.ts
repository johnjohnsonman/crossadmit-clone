import { NextResponse } from "next/server";
import { attachG2gCookie } from "@/lib/premiumServer";
import {
  getCommunityPostById,
  hashCommunityPin,
  persistCommunityPost,
  removeCommunityPost,
  queryCommunityFeed,
} from "@/lib/communityStore";
import {
  type AuthorRoleKey,
  type CommunityComment,
  sanitizeCommunityPost,
} from "@/lib/communityTypes";

export const dynamic = "force-dynamic";

const VALID_ROLES = new Set<AuthorRoleKey>(["anon", "student", "admit", "applicant", "parent", "alumni"]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const post = await getCommunityPostById(decodeURIComponent(id), true);
    if (!post) {
      return NextResponse.json({ success: false, error: "Post not found" }, { status: 404 });
    }

    const related = await queryCommunityFeed({
      locale: post.locale,
      school: post.universitySlug || undefined,
      board: post.universitySlug ? "all" : post.board,
      limit: 6,
    });

    return NextResponse.json(
      {
        success: true,
        post: sanitizeCommunityPost(post),
        related: related.posts.filter((p) => p.id !== post.id).slice(0, 5),
      },
      {
        headers: {
          "Cache-Control": "public, max-age=15, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/community/[id]]", err);
    return NextResponse.json({ success: false, error: "Failed to load post" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const postId = decodeURIComponent(id);
    const body = await request.json();
    const action = String(body.action || "");

    const existing = await getCommunityPostById(postId, true);
    if (!existing) {
      return NextResponse.json({ success: false, error: "게시글을 찾을 수 없습니다." }, { status: 404 });
    }

    // 1. Upvote post
    if (action === "like") {
      const updated = { ...existing, likes: (existing.likes || 0) + 1 };
      await persistCommunityPost(updated);
      return NextResponse.json({ success: true, post: sanitizeCommunityPost(updated) });
    }

    // 2. Vote in embedded poll
    if (action === "vote") {
      const optionId = String(body.optionId || "");
      if (!existing.poll || !existing.poll.options.some((o) => o.id === optionId)) {
        return NextResponse.json({ success: false, error: "유효하지 않은 투표 항목입니다." }, { status: 400 });
      }
      const updated = {
        ...existing,
        poll: {
          options: existing.poll.options.map((o) =>
            o.id === optionId ? { ...o, votes: o.votes + 1 } : o
          ),
        },
      };
      await persistCommunityPost(updated);
      return NextResponse.json({ success: true, post: sanitizeCommunityPost(updated) });
    }

    // 3. Add anonymous comment (with optional role & school badge + PIN)
    if (action === "comment") {
      const text = String(body.text || "").trim().slice(0, 1200);
      if (text.length < 1) {
        return NextResponse.json({ success: false, error: "댓글 내용을 입력해 주세요." }, { status: 400 });
      }
      const role: AuthorRoleKey = VALID_ROLES.has(body.role) ? body.role : "anon";
      const defaultAnon =
        existing.locale === "ko" ? "익명" : existing.locale === "ja" ? "匿名" : existing.locale === "zh" ? "匿名" : "Anonymous";
      const author = String(body.author || "").trim().slice(0, 24) || defaultAnon;
      const schoolLabel = String(body.schoolLabel || "").trim().slice(0, 30) || undefined;
      const schoolSlug = String(body.schoolSlug || "").trim().slice(0, 64) || undefined;
      const authorFlair = String(body.authorFlair || "").trim().slice(0, 52) || undefined;
      const authorFlairVerified = Boolean(body.authorFlairVerified && authorFlair);
      const pinHash = hashCommunityPin(body.password);

      const comment: CommunityComment = {
        id: `cc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        author,
        role,
        ...(schoolLabel ? { schoolLabel } : {}),
        ...(schoolSlug ? { schoolSlug } : {}),
        ...(authorFlair ? { authorFlair, ...(authorFlairVerified ? { authorFlairVerified: true } : {}) } : {}),
        text,
        likes: 0,
        createdAt: new Date().toISOString(),
        hasPassword: Boolean(pinHash),
        ...(pinHash ? { passwordHash: pinHash } : {}),
      };

      const updated = {
        ...existing,
        comments: [...(existing.comments || []), comment],
      };
      await persistCommunityPost(updated);
      const res = NextResponse.json({
        success: true,
        post: sanitizeCommunityPost(updated),
        comment: { ...comment, passwordHash: undefined },
        g2gUnlockedDays: 30,
      });
      attachG2gCookie(res, "community_comment", 30);
      return res;
    }

    // 4. Like comment
    if (action === "likeComment") {
      const commentId = String(body.commentId || "");
      const updated = {
        ...existing,
        comments: (existing.comments || []).map((c) =>
          c.id === commentId ? { ...c, likes: (c.likes || 0) + 1 } : c
        ),
      };
      await persistCommunityPost(updated);
      return NextResponse.json({ success: true, post: sanitizeCommunityPost(updated) });
    }

    // 5. Delete post with PIN
    if (action === "delete") {
      if (!existing.passwordHash) {
        return NextResponse.json({ success: false, error: "비밀번호가 설정되지 않은 글은 삭제할 수 없습니다." }, { status: 403 });
      }
      const attemptHash = hashCommunityPin(body.password);
      if (!attemptHash || attemptHash !== existing.passwordHash) {
        return NextResponse.json({ success: false, error: "비밀번호가 일치하지 않습니다." }, { status: 403 });
      }
      await removeCommunityPost(postId);
      return NextResponse.json({ success: true, deleted: true });
    }

    // 6. Delete comment with PIN
    if (action === "deleteComment") {
      const commentId = String(body.commentId || "");
      const target = (existing.comments || []).find((c) => c.id === commentId);
      if (!target || !target.passwordHash) {
        return NextResponse.json({ success: false, error: "삭제할 수 없는 댓글입니다." }, { status: 403 });
      }
      const attemptHash = hashCommunityPin(body.password);
      if (!attemptHash || attemptHash !== target.passwordHash) {
        return NextResponse.json({ success: false, error: "비밀번호가 일치하지 않습니다." }, { status: 403 });
      }
      const updated = {
        ...existing,
        comments: (existing.comments || []).filter((c) => c.id !== commentId),
      };
      await persistCommunityPost(updated);
      return NextResponse.json({ success: true, post: sanitizeCommunityPost(updated) });
    }

    return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/community/[id]]", err);
    return NextResponse.json({ success: false, error: "요청 처리에 실패했습니다." }, { status: 500 });
  }
}
