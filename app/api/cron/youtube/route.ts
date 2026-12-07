import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getUniversities } from "@/lib/dataStore";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { UniversityProfile, UniversityVideo } from "@/lib/types";

/**
 * Automated Daily University YouTube Harvester (Vercel Cron: 0 4 * * *)
 *
 * Uses zero-quota YouTube Atom RSS feeds (`https://www.youtube.com/feeds/videos.xml?channel_id=...`)
 * for tracked university channels in `data/youtube-channels.json`, rotating through batches daily
 * and upserting freshly discovered official campus/admissions videos into Supabase `ca_universities`.
 */

const UA = "CrossAdmitYoutubeCron/1.0 (https://www.crossadmit.com)";

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function formatViews(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "Official";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function classifyTag(title: string): string {
  if (/tour|campus|캠퍼스|투어|탐방|구경/i.test(title)) return "캠퍼스 투어";
  if (/admit|admission|apply|합격|입학|입시|모집|전형|수시|정시|장학|scholarship|gks/i.test(title))
    return "합격·입시";
  if (/student|vlog|day in|life at|재학생|브이로그|생활|일상|학식|기숙사/i.test(title))
    return "재학생 브이로그";
  return "공식 채널";
}

function scoreVideo(title: string, views: number): number {
  let score = Math.log10(Math.max(10, views)) * 10;
  if (/campus|tour|student life|admissions|vlog|day in|캠퍼스|투어|입학|입시|브이로그|재학생|합격|소개/i.test(title)) {
    score += 35;
  }
  if (/graduation|research|official|story|졸업|축제|학과/i.test(title)) score += 12;
  if (/webinar|board of trustees|meeting|colloquium|이사회|회의/i.test(title)) score -= 25;
  return score;
}

async function fetchRss(channelId: string, uni: UniversityProfile): Promise<UniversityVideo[]> {
  try {
    const res = await fetch(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
      { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const list: Array<{
      videoId: string;
      title: string;
      channel: string;
      year: string;
      views: number;
      score: number;
    }> = [];
    for (const block of xml.split("<entry>").slice(1)) {
      const vidMatch = block.match(/<yt:videoId>([A-Za-z0-9_-]{8,16})<\/yt:videoId>/);
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const authorMatch = block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/);
      const pubMatch = block.match(/<published>(\d{4})-/);
      const viewsMatch = block.match(/views="(\d+)"/);
      if (!vidMatch || !titleMatch) continue;
      const title = decodeXml(titleMatch[1]);
      if (title.length < 4) continue;
      const views = viewsMatch ? Number(viewsMatch[1]) : 0;
      list.push({
        videoId: vidMatch[1],
        title,
        channel: authorMatch ? decodeXml(authorMatch[1]) : uni.name.ko,
        year: pubMatch ? pubMatch[1] : "2026",
        views,
        score: scoreVideo(title, views),
      });
    }
    list.sort((a, b) => b.score - a.score);
    return list.slice(0, 8).map((e, idx) => ({
      id: `${uni.slug}-ytoff-${e.videoId}-${idx}`,
      title: e.title,
      channel: e.channel,
      duration: e.year,
      views: formatViews(e.views),
      tag: classifyTag(e.title),
      youtubeId: e.videoId,
      searchQuery: `${uni.name.en} campus tour`,
      bg: uni.color || "#18181B",
    }));
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  // Optional authorization check for manual/cron calls
  const cronSecret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  const adminHeader = request.headers.get("x-admin-secret");
  const adminKey = process.env.SYNC_ADMIN_KEY || process.env.ADMIN_SECRET;
  if (cronSecret && auth !== `Bearer ${cronSecret}` && (!adminKey || adminHeader !== adminKey)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const channelsPath = path.join(process.cwd(), "data", "youtube-channels.json");
  if (!fs.existsSync(channelsPath)) {
    return NextResponse.json({ success: false, error: "No youtube-channels.json found" }, { status: 404 });
  }

  const channels: Record<string, string> = JSON.parse(fs.readFileSync(channelsPath, "utf8"));
  const allSlugs = Object.keys(channels);
  const unis = getUniversities();
  const bySlug = new Map(unis.map((u) => [u.slug, u]));

  // Rotate through ~45 channels per daily run (full global refresh every ~8 days, 0 quota!)
  const dayOfYear = Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 86_400_000);
  const batchSize = 45;
  const start = (dayOfYear * batchSize) % Math.max(1, allSlugs.length);
  const batchSlugs: string[] = [];
  for (let i = 0; i < Math.min(batchSize, allSlugs.length); i++) {
    batchSlugs.push(allSlugs[(start + i) % allSlugs.length]);
  }

  const sb = getSupabaseAdmin();
  let refreshed = 0;
  let persistedToSupabase = 0;

  await Promise.all(
    batchSlugs.map(async (slug) => {
      const uni = bySlug.get(slug);
      if (!uni) return;
      const fresh = await fetchRss(channels[slug], uni);
      if (fresh.length === 0) return;
      refreshed++;

      if (sb) {
        try {
          const { data: row } = await sb
            .from("ca_universities")
            .select("profile")
            .eq("slug", slug)
            .maybeSingle();
          const currentProfile = (row?.profile as UniversityProfile | null) || uni;
          const existing = (currentProfile.youtube || []).filter((v) => v.youtubeId);
          const seen = new Set<string>();
          const merged: UniversityVideo[] = [];
          for (const v of [...fresh, ...existing]) {
            if (!v.youtubeId || seen.has(v.youtubeId)) continue;
            seen.add(v.youtubeId);
            merged.push(v);
            if (merged.length >= 10) break;
          }
          const updatedProfile = { ...currentProfile, youtube: merged };
          const { error } = await sb
            .from("ca_universities")
            .update({ profile: updatedProfile })
            .eq("slug", slug);
          if (!error) persistedToSupabase++;
        } catch {
          // ignore individual upsert failures
        }
      }
    })
  );

  return NextResponse.json({
    success: true,
    dayOfYear,
    batchStart: start,
    processed: batchSlugs.length,
    refreshed,
    persistedToSupabase,
    totalTrackedChannels: allSlugs.length,
  });
}
