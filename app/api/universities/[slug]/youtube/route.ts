import { NextResponse } from "next/server";
import { getLeanUniversityBySlugOrName } from "@/lib/fastUnivStore";
import {
  getSupabaseAdmin,
  isSupabaseCircuitOpen,
  markSupabaseCircuitOpen,
} from "@/lib/supabase";
import type { UniversityVideo } from "@/lib/types";

const YT_CDN_HEADERS = {
  "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
};

function withFastYtTimeout<T>(p: PromiseLike<T>, fallback: T, ms = 650): Promise<T> {
  return Promise.race([
    Promise.resolve(p),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

const YT_MEM_CACHE = new Map<string, { ts: number; videos: UniversityVideo[] }>();
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function isValidKey(v?: string): v is string {
  return Boolean(v && v.trim() && v !== "[SENSITIVE]" && v.length > 10);
}

async function fetchFromYouTubeApi(
  query: string,
  color: string,
  slug: string,
  apiKey: string
): Promise<UniversityVideo[]> {
  const url =
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6` +
    `&videoEmbeddable=true&safeSearch=moderate&relevanceLanguage=en` +
    `&q=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    items?: Array<{
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        publishedAt?: string;
      };
    }>;
  };

  return (json.items || [])
    .filter((it) => it.id?.videoId && it.snippet?.title)
    .slice(0, 6)
    .map((it, idx) => {
      const vid = it.id!.videoId!;
      const title = decodeHtml(it.snippet!.title || "");
      const pubYear = it.snippet?.publishedAt?.slice(0, 4) || "YouTube";
      const tag = /tour|캠퍼스|투어/i.test(title)
        ? "캠퍼스 투어"
        : /admit|accept|합격|입시|stats|decision/i.test(title)
        ? "합격·입시"
        : /vlog|day in|브이로그|생활/i.test(title)
        ? "재학생 브이로그"
        : "캠퍼스 영상";
      return {
        id: `${slug}-ytapi-${vid}-${idx}`,
        title,
        channel: decodeHtml(it.snippet?.channelTitle || "YouTube"),
        duration: pubYear,
        views: "YouTube",
        tag,
        youtubeId: vid,
        searchQuery: query,
        bg: color,
      };
    });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const uni = getLeanUniversityBySlugOrName(slug);
    if (!uni) {
      return NextResponse.json({ success: false, error: "University not found" }, { status: 404 });
    }

    // 1. Check in-memory cache first
    const cached = YT_MEM_CACHE.get(uni.slug);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return NextResponse.json(
        {
          success: true,
          source: "cache",
          videos: cached.videos,
        },
        { headers: YT_CDN_HEADERS }
      );
    }

    // 2. Check local real videos first; only query Supabase if circuit isn't open (with strict 650ms cap!)
    const sb = isSupabaseCircuitOpen() ? null : getSupabaseAdmin();
    const guestShared: UniversityVideo[] = [];
    let sbCachedVideos: UniversityVideo[] = [];

    if (sb) {
      try {
        const [uRes, postRes] = await Promise.all([
          withFastYtTimeout(
            sb
              .from("ca_universities")
              .select("profile")
              .eq("slug", uni.slug)
              .maybeSingle(),
            null,
            650
          ),
          withFastYtTimeout(
            sb
              .from("university_posts")
              .select("payload")
              .eq("university_slug", uni.slug)
              .eq("board", "gallery")
              .order("created_at", { ascending: false })
              .limit(40),
            null,
            650
          ),
        ]);

        if (!uRes && !postRes) {
          markSupabaseCircuitOpen();
        }

        const profYt = (uRes?.data?.profile as { youtube?: UniversityVideo[] } | null)?.youtube || [];
        sbCachedVideos = profYt.filter((v) => Boolean(v.youtubeId));

        for (const r of postRes?.data || []) {
          const p = r.payload as Record<string, unknown> | null;
          if (p && p.kind === "youtube" && typeof p.youtubeId === "string") {
            guestShared.push({
              id: String(p.id || `yt-${p.youtubeId}`),
              title: String(p.title || `${uni.shortName} 추천 영상`),
              channel: String(p.author || "ㅇㅇ 추천"),
              duration: String(p.createdAt || "추천"),
              views: "유저 추천",
              tag: String(p.tag || "유저 추천"),
              youtubeId: p.youtubeId,
              searchQuery: `${uni.name.en} campus tour`,
              bg: uni.color,
            });
          }
        }
      } catch {
        // non-fatal
      }
    }

    // If university already has >= 3 real youtubeId videos cached in Supabase or local JSON, return immediately
    const localReal = (uni.youtube || []).filter((v) => Boolean(v.youtubeId));
    const existingReal = sbCachedVideos.length >= 3 ? sbCachedVideos : localReal;

    if (existingReal.length >= 3) {
      const merged = dedupeVideos([...guestShared, ...existingReal]);
      YT_MEM_CACHE.set(uni.slug, { ts: Date.now(), videos: merged });
      return NextResponse.json(
        {
          success: true,
          source: sbCachedVideos.length >= 3 ? "supabase-cache" : "local",
          videos: merged,
        },
        { headers: YT_CDN_HEADERS }
      );
    }

    // 3. Fetch real playable videos via official Google YouTube Data API v3 (uses Vercel YOUTUBE_API_KEY)
    const apiKey = process.env.YOUTUBE_API_KEY;
    let fetched: UniversityVideo[] = [];
    if (isValidKey(apiKey)) {
      const query =
        uni.region === "KR"
          ? `${uni.name.ko} 캠퍼스 투어 브이로그 합격`
          : `${uni.name.en} campus tour student vlog admissions`;
      fetched = await fetchFromYouTubeApi(query, uni.color, uni.slug, apiKey);

      // Persist fetched real videos back to Supabase ca_universities.profile so future visits cost 0 API quota!
      if (sb && fetched.length > 0) {
        try {
          const updatedProfile = { ...uni, youtube: fetched };
          await sb
            .from("ca_universities")
            .update({ profile: updatedProfile, updated_at: new Date().toISOString() })
            .eq("slug", uni.slug);
        } catch {
          // non-fatal
        }
      }
    }

    const finalVideos = dedupeVideos([
      ...guestShared,
      ...fetched,
      ...existingReal,
      ...(fetched.length === 0 && existingReal.length === 0 ? uni.youtube || [] : []),
    ]);

    YT_MEM_CACHE.set(uni.slug, { ts: Date.now(), videos: finalVideos });
    return NextResponse.json(
      {
        success: true,
        source: fetched.length > 0 ? "youtube-api" : "fallback",
        videos: finalVideos,
      },
      { headers: YT_CDN_HEADERS }
    );
  } catch (err) {
    console.error("[GET /api/universities/[slug]/youtube] Error:", err);
    return NextResponse.json({ success: false, error: "Failed to load videos" }, { status: 500 });
  }
}

function dedupeVideos(list: UniversityVideo[]): UniversityVideo[] {
  const seen = new Set<string>();
  const out: UniversityVideo[] = [];
  for (const v of list) {
    const key = v.youtubeId || v.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out.slice(0, 12);
}
