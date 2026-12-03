import { NextResponse } from "next/server";
import { getUniversities, saveUniversities } from "@/lib/dataStore";
import { insertUniversityPostToSupabase } from "@/lib/supabase";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await request.json();
    const { action, board, title, content, user, tag, answer, itemId, imageUrl } = body;

    const list = getUniversities();
    const uni = list.find((u) => u.slug === slug);
    if (!uni) {
      return NextResponse.json({ success: false, error: "University not found" }, { status: 404 });
    }

    if (action === "like" && itemId) {
      if (board === "free") {
        const p = uni.freePosts.find((x) => x.id === itemId);
        if (p) p.likes += 1;
      } else if (board === "career") {
        const p = uni.careerPosts.find((x) => x.id === itemId);
        if (p) p.likes += 1;
      } else if (board === "life") {
        const q = uni.lifeQA.find((x) => x.id === itemId);
        if (q) q.likes += 1;
      } else if (board === "gallery") {
        const g = uni.gallery.find((x) => x.id === itemId);
        if (g) g.likes += 1;
      }
      saveUniversities(list);
      return NextResponse.json({ success: true, university: uni });
    }

    const cleanTitle = String(title || "").trim().slice(0, 180);
    if (!cleanTitle) {
      return NextResponse.json({ success: false, error: "Title is required" }, { status: 400 });
    }

    const cleanUser = String(user || "member_27").trim().slice(0, 30);
    const today = new Date().toISOString().slice(0, 10);

    let sbBoard: "free" | "lifeQA" | "career" | "gallery" = "free";
    let sbPayload: Record<string, unknown> = {};
    let sbId = "";

    if (board === "free") {
      const item = {
        id: `${slug}-f-${Date.now()}`,
        user: cleanUser,
        badge: uni.region === "KR" ? ".ac.kr 멤버" : ".edu 멤버",
        title: cleanTitle,
        content: content ? String(content).trim().slice(0, 1000) : undefined,
        tag: String(tag || "자유"),
        likes: 1,
        comments: 0,
        createdAt: today,
      };
      uni.freePosts.unshift(item);
      sbBoard = "free";
      sbPayload = item;
      sbId = item.id;
    } else if (board === "career") {
      const item = {
        id: `${slug}-c-${Date.now()}`,
        user: cleanUser,
        badge: "동문·재학생",
        title: cleanTitle,
        content: content ? String(content).trim().slice(0, 1000) : undefined,
        tag: String(tag || "커리어"),
        likes: 1,
        comments: 0,
        createdAt: today,
      };
      uni.careerPosts.unshift(item);
      sbBoard = "career";
      sbPayload = item;
      sbId = item.id;
    } else if (board === "life") {
      const item = {
        id: `${slug}-qa-${Date.now()}`,
        q: cleanTitle,
        a: String(answer || "커뮤니티 재학생 및 동문의 답변을 기다리고 있습니다.").trim().slice(0, 600),
        tag: String(tag || "생활·장학"),
        user: cleanUser,
        likes: 1,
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
        id: `${slug}-g-${Date.now()}`,
        title: cleanTitle,
        author: `@${cleanUser}`,
        imageUrl: safeImageUrl,
        fallbackGradient: uni.coverGradient,
        icon: "📸",
        likes: 1,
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

    // Persist permanently to Supabase Postgres (when configured)
    const sbRes = await insertUniversityPostToSupabase({
      id: sbId,
      universitySlug: uni.slug,
      board: sbBoard,
      author: cleanUser,
      title: cleanTitle,
      content: content ? String(content).trim().slice(0, 1000) : undefined,
      tag: tag ? String(tag) : undefined,
      payload: sbPayload,
    });

    return NextResponse.json({
      success: true,
      university: uni,
      persistedToSupabase: sbRes.ok,
    });
  } catch (error) {
    console.error("[API /universities/[slug]/posts] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to save post" }, { status: 500 });
  }
}
