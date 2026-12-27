import { NextResponse } from "next/server";
import { getLeanUniversityBySlugOrName } from "@/lib/fastUnivStore";
import { attachG2gCookie } from "@/lib/premiumServer";
import {
  hashCommunityPin,
  persistCommunityPost,
  queryCommunityFeed,
  lookupVsRealityCheck,
} from "@/lib/communityStore";
import {
  type AuthorRoleKey,
  type CommunityBoardKey,
  type CommunityLocaleKey,
  type CommunityPollOption,
  type CommunityPost,
  sanitizeCommunityPost,
} from "@/lib/communityTypes";

export const dynamic = "force-dynamic";

const VALID_BOARDS = new Set<CommunityBoardKey>(["free", "vs", "exchange", "specs", "life", "career", "parent"]);
const VALID_ROLES = new Set<AuthorRoleKey>(["anon", "student", "admit", "applicant", "parent", "alumni"]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const locale = searchParams.get("locale") || "all";
    const board = searchParams.get("board") || "all";
    const school = searchParams.get("school") || "";
    const pair = searchParams.get("pair") || "";
    const q = searchParams.get("q") || "";
    const sortParam = searchParams.get("sort") || "recent";
    const sort = sortParam === "hot" || sortParam === "comments" ? sortParam : "recent";
    const offset = Number(searchParams.get("offset") || 0);
    const limit = Number(searchParams.get("limit") || 24);

    const data = await queryCommunityFeed({
      locale,
      board,
      school,
      pair,
      q,
      sort,
      offset,
      limit,
    });

    return NextResponse.json(
      { success: true, ...data },
      {
        headers: {
          "Cache-Control": "public, max-age=15, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err) {
    console.error("[GET /api/community]", err);
    return NextResponse.json({ success: false, error: "Failed to load community" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawTitle = String(body.title || "").trim().slice(0, 140);
    const rawContent = String(body.content || "").trim().slice(0, 4000);
    if (rawTitle.length < 2) {
      return NextResponse.json({ success: false, error: "제목을 2자 이상 입력해 주세요." }, { status: 400 });
    }

    const board: CommunityBoardKey = VALID_BOARDS.has(body.board) ? body.board : "free";
    const authorRole: AuthorRoleKey = VALID_ROLES.has(body.authorRole) ? body.authorRole : "anon";

    const rawLocale = String(body.locale || "").toLowerCase();
    let locale: CommunityLocaleKey = "en";
    if (/[가-힣]/.test(`${rawTitle} ${rawContent}`)) locale = "ko";
    else if (/[\u3040-\u30FF]/.test(`${rawTitle} ${rawContent}`)) locale = "ja";
    else if (rawLocale === "ko" || rawLocale === "ja" || rawLocale === "zh" || rawLocale === "en") {
      locale = rawLocale as CommunityLocaleKey;
    }

    const defaultAnon = locale === "ko" ? "익명" : locale === "ja" ? "匿名" : locale === "zh" ? "匿名" : "Anonymous";
    const author = String(body.author || "").trim().slice(0, 24) || defaultAnon;
    const authorSchool = String(body.authorSchool || "").trim().slice(0, 36) || undefined;
    const authorFlair = String(body.authorFlair || "").trim().slice(0, 52) || undefined;
    const authorFlairVerified = Boolean(body.authorFlairVerified && authorFlair);
    const specSummary = String(body.specSummary || "").trim().slice(0, 140) || undefined;
    const passwordHash = hashCommunityPin(body.password);

    const uni1 = body.universitySlug ? getLeanUniversityBySlugOrName(String(body.universitySlug)) : undefined;
    const uni2 = body.compareSlug ? getLeanUniversityBySlugOrName(String(body.compareSlug)) : undefined;

    // Optional poll (2-4 clean options)
    let poll: { options: CommunityPollOption[] } | undefined;
    if (Array.isArray(body.pollOptions)) {
      const opts: CommunityPollOption[] = body.pollOptions
        .map((o: unknown, idx: number) => {
          const label =
            typeof o === "string"
              ? o.trim().slice(0, 60)
              : typeof o === "object" && o && "label" in o
              ? String((o as { label?: string }).label || "").trim().slice(0, 60)
              : "";
          const slug =
            typeof o === "object" && o && "slug" in o && (o as { slug?: string }).slug
              ? String((o as { slug?: string }).slug)
              : idx === 0
              ? uni1?.slug
              : idx === 1
              ? uni2?.slug
              : undefined;
          return label ? { id: `opt-${idx + 1}`, label, ...(slug ? { slug } : {}), votes: 0 } : null;
        })
        .filter((x: CommunityPollOption | null): x is CommunityPollOption => Boolean(x))
        .slice(0, 4);
      if (opts.length >= 2) poll = { options: opts };
    } else if (uni1 && uni2 && board === "vs") {
      // Auto-attach clean 2-option VS poll when user picked two schools on VS board
      poll = {
        options: [
          { id: "opt-1", label: locale === "ko" ? uni1.name.ko : uni1.name.en, slug: uni1.slug, votes: 0 },
          { id: "opt-2", label: locale === "ko" ? uni2.name.ko : uni2.name.en, slug: uni2.slug, votes: 0 },
        ],
      };
    }

    const id = `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    const newPost: CommunityPost = {
      id,
      board: poll && board === "free" ? "vs" : board,
      locale,
      title: rawTitle,
      content: rawContent || rawTitle,
      author,
      authorRole,
      ...(authorSchool ? { authorSchool } : {}),
      ...(authorFlair ? { authorFlair, ...(authorFlairVerified ? { authorFlairVerified: true } : {}) } : {}),
      ...(uni1
        ? {
            universitySlug: uni1.slug,
            universityNameKo: uni1.name.ko,
            universityNameEn: uni1.name.en,
            universityNameJa: uni1.name.ja,
            universityShort: uni1.shortName,
            universityLogo: uni1.logoUrl,
            universityColor: uni1.color,
          }
        : {}),
      ...(uni2
        ? {
            compareSlug: uni2.slug,
            compareNameKo: uni2.name.ko,
            compareNameEn: uni2.name.en,
          }
        : {}),
      ...(specSummary ? { specSummary } : {}),
      ...(poll ? { poll } : {}),
      likes: 0,
      views: 1,
      comments: [],
      createdAt: nowIso,
      source: "user",
      hasPassword: Boolean(passwordHash),
      ...(passwordHash ? { passwordHash } : {}),
    };

    await persistCommunityPost(newPost);

    const vsReality = uni1 && uni2 ? lookupVsRealityCheck(uni1.slug, uni2.slug) : null;

    const res = NextResponse.json({
      success: true,
      post: sanitizeCommunityPost({ ...newPost, vsReality }),
      g2gUnlockedDays: 30,
    });
    attachG2gCookie(res, "community_post", 30);
    return res;
  } catch (err) {
    console.error("[POST /api/community]", err);
    return NextResponse.json({ success: false, error: "글 작성 중 오류가 발생했습니다." }, { status: 500 });
  }
}
