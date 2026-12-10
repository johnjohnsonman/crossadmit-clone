import crypto from "crypto";
import { NextResponse } from "next/server";
import { getUniversities, saveUniversities } from "@/lib/dataStore";
import {
  getSupabaseAdmin,
  insertUniversityPostToSupabase,
} from "@/lib/supabase";
import type { LoungeComment, LoungePost, UniversityVideo } from "@/lib/types";

function hashGuestPassword(raw?: string): string | undefined {
  const clean = String(raw || "").trim();
  if (!clean) return undefined;
  return crypto.createHash("sha256").update(`ca-dc-pw:${clean}`).digest("hex").slice(0, 24);
}

function extractYouTubeId(rawUrl: string): string | null {
  const s = rawUrl.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/i,
  ];
  for (const rx of patterns) {
    const m = s.match(rx);
    if (m?.[1]) return m[1];
  }
  return null;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const {
      action,
      board,
      title,
      content,
      user,
      password,
      tag,
      answer,
      itemId,
      imageUrl,
      youtubeUrl,
      commentText,
    } = body;

    const list = getUniversities();
    const uni = list.find((u) => u.slug === slug);
    if (!uni) {
      return NextResponse.json({ success: false, error: "University not found" }, { status: 404 });
    }

    const sb = getSupabaseAdmin();
    const today = new Date().toISOString().slice(0, 10);

    // 1. LIKE / 개추 (persisted to Supabase when item exists there)
    if (action === "like" && itemId) {
      const id = String(itemId);
      if (board === "free") {
        const p = uni.freePosts.find((x) => x.id === id);
        if (p) p.likes += 1;
      } else if (board === "career") {
        const p = uni.careerPosts.find((x) => x.id === id);
        if (p) p.likes += 1;
      } else if (board === "life") {
        const q = uni.lifeQA.find((x) => x.id === id);
        if (q) q.likes += 1;
      } else if (board === "gallery") {
        const g = uni.gallery.find((x) => x.id === id);
        if (g) g.likes += 1;
      }

      if (sb) {
        try {
          const { data: row } = await sb
            .from("university_posts")
            .select("likes, payload")
            .eq("id", id)
            .maybeSingle();
          if (row) {
            const nextLikes = (Number(row.likes) || 0) + 1;
            const nextPayload = {
              ...(row.payload as Record<string, unknown>),
              likes: nextLikes,
            };
            await sb
              .from("university_posts")
              .update({ likes: nextLikes, payload: nextPayload })
              .eq("id", id);
          }
        } catch {
          // non-fatal
        }
      }

      saveUniversities(list);
      return NextResponse.json({ success: true, university: uni });
    }

    // 2. DC-STYLE ANONYMOUS COMMENT (Zero login!)
    if (action === "comment" && itemId) {
      const id = String(itemId);
      const cleanComment = String(commentText || "").trim().slice(0, 500);
      if (!cleanComment) {
        return NextResponse.json({ success: false, error: "댓글 내용을 입력해 주세요." }, { status: 400 });
      }
      const guestNick = String(user || "ㅇㅇ").trim().slice(0, 20) || "ㅇㅇ";
      const newComment: LoungeComment = {
        id: `cmt-${Date.now().toString(36)}`,
        user: guestNick,
        text: cleanComment,
        createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      };

      const targetList = board === "career" ? uni.careerPosts : uni.freePosts;
      const localPost = targetList.find((x) => x.id === id);
      if (localPost) {
        localPost.commentList = [...(localPost.commentList || []), newComment];
        localPost.comments = localPost.commentList.length;
        saveUniversities(list);
      }

      if (sb) {
        try {
          const { data: row } = await sb
            .from("university_posts")
            .select("payload")
            .eq("id", id)
            .maybeSingle();
          if (row) {
            const payload = (row.payload || {}) as unknown as LoungePost;
            const updatedComments = [...(payload.commentList || []), newComment];
            const updatedPayload = {
              ...payload,
              commentList: updatedComments,
              comments: updatedComments.length,
            };
            await sb
              .from("university_posts")
              .update({ payload: updatedPayload })
              .eq("id", id);
          } else if (localPost) {
            // Mirror seed post into Supabase once someone comments on it so the comment persists!
            await insertUniversityPostToSupabase({
              id: localPost.id,
              universitySlug: uni.slug,
              board: board === "career" ? "career" : "free",
              author: localPost.user,
              title: localPost.title,
              content: localPost.content,
              tag: localPost.tag,
              payload: localPost as unknown as Record<string, unknown>,
            });
          }
        } catch {
          // non-fatal
        }
      }

      return NextResponse.json({
        success: true,
        comment: newComment,
        university: uni,
      });
    }

    // 3. DC-STYLE PASSWORD DELETE (Zero login!)
    if (action === "delete" && itemId) {
      const id = String(itemId);
      const pwHash = hashGuestPassword(password);
      if (!pwHash) {
        return NextResponse.json(
          { success: false, error: "삭제 비밀번호를 입력해 주세요." },
          { status: 400 }
        );
      }

      if (sb) {
        const { data: row } = await sb
          .from("university_posts")
          .select("payload")
          .eq("id", id)
          .maybeSingle();
        if (row) {
          const storedHash = (row.payload as { passwordHash?: string } | null)?.passwordHash;
          if (!storedHash || storedHash !== pwHash) {
            return NextResponse.json(
              { success: false, error: "비밀번호가 일치하지 않습니다." },
              { status: 403 }
            );
          }
          await sb.from("university_posts").delete().eq("id", id);
        }
      }

      uni.freePosts = uni.freePosts.filter((x) => x.id !== id);
      uni.careerPosts = uni.careerPosts.filter((x) => x.id !== id);
      saveUniversities(list);
      return NextResponse.json({ success: true, deletedId: id, university: uni });
    }

    // 4. GUEST YOUTUBE VIDEO SHARE (Zero login!)
    if (board === "youtube") {
      const ytId = extractYouTubeId(String(youtubeUrl || ""));
      if (!ytId) {
        return NextResponse.json(
          { success: false, error: "올바른 YouTube 링크를 입력해 주세요." },
          { status: 400 }
        );
      }
      const cleanUser = String(user || "ㅇㅇ").trim().slice(0, 20) || "ㅇㅇ";
      const cleanTitle =
        String(title || "").trim().slice(0, 140) || `${uni.shortName} 추천 캠퍼스 영상`;
      const videoId = `${slug}-yt-${Date.now().toString(36)}`;
      const videoItem: UniversityVideo = {
        id: videoId,
        title: cleanTitle,
        channel: `${cleanUser} 추천`,
        duration: today,
        views: "유저 공유",
        tag: String(tag || "유저 추천"),
        youtubeId: ytId,
        searchQuery: `${uni.name.en} campus tour`,
        bg: uni.color,
      };
      uni.youtube.unshift(videoItem);
      saveUniversities(list);

      const sbRes = await insertUniversityPostToSupabase({
        id: videoId,
        universitySlug: uni.slug,
        board: "gallery",
        author: cleanUser,
        title: cleanTitle,
        tag: String(tag || "유저 추천"),
        payload: {
          ...videoItem,
          kind: "youtube",
          author: cleanUser,
          createdAt: today,
        },
      });

      return NextResponse.json({
        success: true,
        video: videoItem,
        university: uni,
        persistedToSupabase: sbRes.ok,
      });
    }

    // 5. DC-STYLE ZERO-LOGIN POST CREATION (Free / Career / Life Q&A / Gallery)
    const cleanTitle = String(title || "").trim().slice(0, 180);
    if (!cleanTitle) {
      return NextResponse.json({ success: false, error: "제목을 입력해 주세요." }, { status: 400 });
    }

    const isIntl = uni.countryCode !== "KR";
    const defaultGuest = isIntl ? "Anon" : "ㅇㅇ";
    const cleanUser = String(user || defaultGuest).trim().slice(0, 20) || defaultGuest;
    const cleanContent = content ? String(content).trim().slice(0, 2000) : undefined;
    const pwHash = hashGuestPassword(password);

    let sbBoard: "free" | "lifeQA" | "career" | "gallery" = "free";
    let sbPayload: Record<string, unknown> = {};
    let sbId = "";

    if (board === "free") {
      const item: LoungePost = {
        id: `${slug}-f-${Date.now().toString(36)}`,
        user: cleanUser,
        badge: isIntl ? "Guest" : pwHash ? "유동" : "익명",
        title: cleanTitle,
        content: cleanContent,
        tag: String(tag || (isIntl ? "General" : "일반")),
        likes: 0,
        comments: 0,
        commentList: [],
        hasPassword: Boolean(pwHash),
        passwordHash: pwHash,
        createdAt: today,
      };
      uni.freePosts.unshift(item);
      sbBoard = "free";
      sbPayload = item as unknown as Record<string, unknown>;
      sbId = item.id;
    } else if (board === "career") {
      const item: LoungePost = {
        id: `${slug}-c-${Date.now().toString(36)}`,
        user: cleanUser,
        badge: pwHash ? "유동" : "익명",
        title: cleanTitle,
        content: cleanContent,
        tag: String(tag || "커리어"),
        likes: 0,
        comments: 0,
        commentList: [],
        hasPassword: Boolean(pwHash),
        passwordHash: pwHash,
        createdAt: today,
      };
      uni.careerPosts.unshift(item);
      sbBoard = "career";
      sbPayload = item as unknown as Record<string, unknown>;
      sbId = item.id;
    } else if (board === "life") {
      const item = {
        id: `${slug}-qa-${Date.now().toString(36)}`,
        q: cleanTitle,
        a: String(
          answer || cleanContent || "로그인 없이 재학생·합격자 누구나 자유롭게 답변을 남겨주세요."
        )
          .trim()
          .slice(0, 800),
        tag: String(tag || "생활·장학"),
        user: cleanUser,
        likes: 0,
        createdAt: today,
      };
      uni.lifeQA.unshift(item);
      sbBoard = "lifeQA";
      sbPayload = item;
      sbId = item.id;
    } else if (board === "gallery") {
      const safeImageUrl =
        typeof imageUrl === "string" && /^https?:\/\//i.test(imageUrl.trim())
          ? imageUrl.trim().slice(0, 500)
          : undefined;
      const item = {
        id: `${slug}-g-${Date.now().toString(36)}`,
        title: cleanTitle,
        author: cleanUser,
        imageUrl: safeImageUrl,
        fallbackGradient: uni.coverGradient,
        icon: "📸",
        likes: 0,
        createdAt: today,
      };
      uni.gallery.unshift(item);
      sbBoard = "gallery";
      sbPayload = item;
      sbId = item.id;
    } else {
      return NextResponse.json({ success: false, error: "Invalid board" }, { status: 400 });
    }

    uni.members += 1;
    saveUniversities(list);

    const sbRes = await insertUniversityPostToSupabase({
      id: sbId,
      universitySlug: uni.slug,
      board: sbBoard,
      author: cleanUser,
      title: cleanTitle,
      content: cleanContent,
      tag: tag ? String(tag) : undefined,
      payload: sbPayload,
    });

    return NextResponse.json({
      success: true,
      id: sbId,
      university: uni,
      persistedToSupabase: sbRes.ok,
    });
  } catch (error) {
    console.error("[API /universities/[slug]/posts] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to save post" }, { status: 500 });
  }
}
