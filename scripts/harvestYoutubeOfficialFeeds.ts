import fs from "fs";
import path from "path";
import type { UniversityProfile, UniversityVideo } from "../lib/types";

/**
 * Zero-Quota Official University YouTube Harvester
 *
 * Reads Wikidata P2397 official YouTube channel IDs discovered in out/wikidata-youtube-channels.json
 * and fetches each university's public YouTube Atom XML feed:
 *   https://www.youtube.com/feeds/videos.xml?channel_id={channelId}
 *
 * - 0 YouTube Data API v3 quota units consumed!
 * - 100% real, official, verified university YouTube videos!
 * - Scores and prioritizes campus tours, student life, admissions, and high-view showcase videos.
 */

const UA = "CrossAdmitYoutubeFeedHarvester/1.0 (https://www.crossadmit.com)";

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

function scoreVideo(title: string, views: number): number {
  let score = Math.log10(Math.max(10, views)) * 10;
  if (/campus|tour|student life|admissions|welcome|discover|why |life at|vlog|day in|캠퍼스|투어|입학|소개|홍보|브이로그/i.test(title)) {
    score += 35;
  }
  if (/commencement|graduation|research|innovation|overview|official|experience|story|stories/i.test(title)) {
    score += 12;
  }
  if (/webinar|board of trustees|meeting|lecture \d+|seminar|colloquium|part \d+/i.test(title)) {
    score -= 25;
  }
  return score;
}

function classifyTag(title: string): string {
  if (/tour|campus|캠퍼스|투어/i.test(title)) return "캠퍼스 투어";
  if (/admit|admission|apply|합격|입학|입시|scholarship/i.test(title)) return "합격·입시";
  if (/student|vlog|day in|life at|재학생|브이로그|생활/i.test(title)) return "재학생 브이로그";
  return "공식 채널";
}

interface ParsedEntry {
  videoId: string;
  title: string;
  channel: string;
  year: string;
  views: number;
  score: number;
}

async function fetchChannelFeed(channelId: string): Promise<ParsedEntry[]> {
  try {
    const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const entries: ParsedEntry[] = [];
    const entryBlocks = xml.split("<entry>").slice(1);
    for (const block of entryBlocks) {
      const vidMatch = block.match(/<yt:videoId>([A-Za-z0-9_-]{8,16})<\/yt:videoId>/);
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const authorMatch = block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/);
      const pubMatch = block.match(/<published>(\d{4})-/);
      const viewsMatch = block.match(/views="(\d+)"/);

      if (!vidMatch || !titleMatch) continue;
      const videoId = vidMatch[1];
      const title = decodeXml(titleMatch[1]);
      if (!title || title.length < 4) continue;
      const channel = authorMatch ? decodeXml(authorMatch[1]) : "Official Channel";
      const year = pubMatch ? pubMatch[1] : "Official";
      const views = viewsMatch ? Number(viewsMatch[1]) : 0;

      entries.push({
        videoId,
        title,
        channel,
        year,
        views,
        score: scoreVideo(title, views),
      });
    }
    return entries.sort((a, b) => b.score - a.score).slice(0, 6);
  } catch {
    return [];
  }
}

async function main() {
  const unisPath = path.join(process.cwd(), "data", "universities.json");
  const channelsPath = path.join(process.cwd(), "out", "wikidata-youtube-channels.json");

  if (!fs.existsSync(channelsPath)) {
    console.error("Missing out/wikidata-youtube-channels.json — run enrichAllGlobalWave2.ts first.");
    process.exit(1);
  }

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));
  const channels: Record<string, { channelId: string; en: string; region: string }> = JSON.parse(
    fs.readFileSync(channelsPath, "utf-8")
  );

  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const targets = Object.entries(channels).filter(([slug]) => uniBySlug.has(slug));

  console.log(`[YT Official Feeds] Fetching public Atom feeds for ${targets.length} official university channels...`);

  let channelsSuccess = 0;
  let totalVideosAdded = 0;
  let failed = 0;

  for (let i = 0; i < targets.length; i += 10) {
    const batch = targets.slice(i, i + 10);
    await Promise.all(
      batch.map(async ([slug, info]) => {
        const u = uniBySlug.get(slug)!;
        const entries = await fetchChannelFeed(info.channelId);
        if (entries.length === 0) {
          failed++;
          return;
        }

        const existingReal = (u.youtube || []).filter((v) => Boolean(v.youtubeId));
        const seenIds = new Set(existingReal.map((v) => v.youtubeId!));

        const newVideos: UniversityVideo[] = [];
        for (let idx = 0; idx < entries.length; idx++) {
          const e = entries[idx];
          if (seenIds.has(e.videoId)) continue;
          seenIds.add(e.videoId);
          newVideos.push({
            id: `${slug}-ytoff-${e.videoId}-${idx}`,
            title: e.title,
            channel: e.channel,
            duration: e.year,
            views: formatViews(e.views),
            tag: classifyTag(e.title),
            youtubeId: e.videoId,
            searchQuery: `${u.name.en} campus tour student life`,
            bg: u.color,
          });
        }

        if (newVideos.length > 0) {
          u.youtube = [...existingReal, ...newVideos].slice(0, 8);
          channelsSuccess++;
          totalVideosAdded += newVideos.length;
        }
      })
    );
    if ((i + 10) % 100 === 0) {
      console.log(`  Progress: ${Math.min(i + 10, targets.length)}/${targets.length} (success=${channelsSuccess}, videos=${totalVideosAdded})`);
    }
  }

  fs.writeFileSync(unisPath, JSON.stringify(unis, null, 2), "utf-8");

  const unisWithRealYt = unis.filter((u) => (u.youtube || []).some((v) => Boolean(v.youtubeId))).length;
  const totalRealVideos = unis.reduce(
    (sum, u) => sum + (u.youtube || []).filter((v) => Boolean(v.youtubeId)).length,
    0
  );

  console.log(
    JSON.stringify(
      {
        channelsQueried: targets.length,
        channelsSuccess,
        failed,
        totalVideosAdded,
        unisWithRealYtLocal: `${unisWithRealYt}/${unis.length}`,
        totalRealVideosLocal: totalRealVideos,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestYoutubeOfficialFeeds] Fatal:", err);
  process.exit(1);
});
