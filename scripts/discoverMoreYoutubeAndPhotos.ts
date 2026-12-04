import fs from "fs";
import path from "path";
import type { UniversityProfile, UniversityVideo } from "../lib/types";

/**
 * Second-Pass Zero-Quota Enricher:
 * 1. Fills remaining missing campus photos via Wikimedia Commons file search (gsrnamespace=6).
 * 2. Discovers official university YouTube channels from each university's official website footer/header
 *    links (youtube.com/channel/UC..., youtube.com/@..., youtube.com/user/...), resolves to UC... channelId,
 *    and harvests up to 6 real playable official videos via public YouTube Atom XML feeds (0 API quota!).
 */

const UA = "Mozilla/5.0 (compatible; CrossAdmitBot/2.0; +https://www.crossadmit.com)";
const WIKI_UA = "CrossAdmitPhotoEnricher/2.0 (https://www.crossadmit.com)";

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

async function searchCommonsPhoto(uniName: string): Promise<string | null> {
  try {
    const q = `${uniName.replace(/\([^)]*\)/g, "").trim()} campus`;
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search` +
      `&gsrnamespace=6&gsrlimit=6&gsrsearch=${encodeURIComponent(q)}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960`;
    const res = await fetch(url, { headers: { "User-Agent": WIKI_UA }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              mime?: string;
              width?: number;
              height?: number;
            }>;
          }
        >;
      };
    };
    const pages = Object.values(json.query?.pages || {});
    for (const p of pages) {
      const title = p.title || "";
      if (/logo|seal|coat_of_arms|emblem|flag|map|portrait|signature|badge|crest|icon/i.test(title)) continue;
      const ii = p.imageinfo?.[0];
      if (!ii || !ii.mime || !/^image\/(jpeg|png|webp)$/i.test(ii.mime)) continue;
      if ((ii.width || 0) < 500 || (ii.height || 0) < 300) continue;
      const ratio = (ii.width || 1) / Math.max(1, ii.height || 1);
      if (ratio < 0.9 || ratio > 2.8) continue;
      return ii.thumburl || ii.url || null;
    }
    // Retry without "campus" keyword if nothing found
    const url2 =
      `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search` +
      `&gsrnamespace=6&gsrlimit=6&gsrsearch=${encodeURIComponent(uniName.replace(/\([^)]*\)/g, "").trim())}` +
      `&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960`;
    const res2 = await fetch(url2, { headers: { "User-Agent": WIKI_UA }, signal: AbortSignal.timeout(10000) });
    if (!res2.ok) return null;
    const json2 = (await res2.json()) as typeof json;
    for (const p of Object.values(json2.query?.pages || {})) {
      const title = p.title || "";
      if (/logo|seal|coat_of_arms|emblem|flag|map|portrait|signature|badge|crest|icon/i.test(title)) continue;
      const ii = p.imageinfo?.[0];
      if (!ii || !ii.mime || !/^image\/(jpeg|png|webp)$/i.test(ii.mime)) continue;
      if ((ii.width || 0) < 500 || (ii.height || 0) < 300) continue;
      return ii.thumburl || ii.url || null;
    }
  } catch {
    // ignore
  }
  return null;
}

async function resolveYoutubeChannelIdFromWebsite(website: string): Promise<string | null> {
  if (!website || !website.startsWith("http")) return null;
  try {
    const res = await fetch(website, {
      headers: { "User-Agent": UA, Accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 350_000);

    // 1. Direct /channel/UC...
    const direct = html.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{20,26})/i);
    if (direct) return direct[1];

    // 2. Handle /@..., /user/..., /c/...
    const handleMatch =
      html.match(/https?:\/\/(?:www\.)?youtube\.com\/(@[A-Za-z0-9_.-]{3,40})/i) ||
      html.match(/https?:\/\/(?:www\.)?youtube\.com\/(user\/[A-Za-z0-9_.-]{3,40})/i) ||
      html.match(/https?:\/\/(?:www\.)?youtube\.com\/(c\/[A-Za-z0-9_.-]{3,40})/i);

    if (!handleMatch) return null;
    const ytUrl = `https://www.youtube.com/${handleMatch[1]}`;
    const ytRes = await fetch(ytUrl, {
      headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" },
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
    });
    if (!ytRes.ok) return null;
    const ytHtml = await ytRes.text();
    const cid =
      ytHtml.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{20,26})"/i) ||
      ytHtml.match(/"externalId":"(UC[A-Za-z0-9_-]{20,26})"/) ||
      ytHtml.match(/"channelId":"(UC[A-Za-z0-9_-]{20,26})"/);
    return cid ? cid[1] : null;
  } catch {
    return null;
  }
}

async function fetchChannelFeed(channelId: string) {
  try {
    const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(9000) });
    if (!res.ok) return [];
    const xml = await res.text();
    const entries: Array<{ videoId: string; title: string; channel: string; year: string; views: number; score: number }> = [];
    for (const block of xml.split("<entry>").slice(1)) {
      const vidMatch = block.match(/<yt:videoId>([A-Za-z0-9_-]{8,16})<\/yt:videoId>/);
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const authorMatch = block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/);
      const pubMatch = block.match(/<published>(\d{4})-/);
      const viewsMatch = block.match(/views="(\d+)"/);
      if (!vidMatch || !titleMatch) continue;
      const title = decodeXml(titleMatch[1]);
      if (!title || title.length < 4) continue;
      const views = viewsMatch ? Number(viewsMatch[1]) : 0;
      entries.push({
        videoId: vidMatch[1],
        title,
        channel: authorMatch ? decodeXml(authorMatch[1]) : "Official Channel",
        year: pubMatch ? pubMatch[1] : "Official",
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
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));

  // Part 1: Fill missing campus photos via Wikimedia Commons
  const missingPhotos = unis.filter((u) => !u.coverPhotoUrl);
  console.log(`[Part 1] Searching Wikimedia Commons for ${missingPhotos.length} missing campus photos...`);
  let photosFilled = 0;
  for (let i = 0; i < missingPhotos.length; i += 6) {
    const batch = missingPhotos.slice(i, i + 6);
    await Promise.all(
      batch.map(async (u) => {
        const photo = await searchCommonsPhoto(u.name.en);
        if (photo) {
          u.coverPhotoUrl = photo;
          if (u.gallery && u.gallery[0] && !u.gallery[0].imageUrl) {
            u.gallery[0].imageUrl = photo;
          }
          photosFilled++;
        }
      })
    );
  }
  console.log(`[Part 1 Done] Filled ${photosFilled}/${missingPhotos.length} missing campus photos.`);

  // Part 2: Discover official YouTube channels from official websites for universities without local real videos
  const needYt = unis.filter((u) => !(u.youtube || []).some((v) => Boolean(v.youtubeId)));
  console.log(`[Part 2] Discovering official YouTube channels from ${needYt.length} university homepages...`);
  let ytDiscovered = 0;
  let videosAdded = 0;

  for (let i = 0; i < needYt.length; i += 14) {
    const batch = needYt.slice(i, i + 14);
    await Promise.all(
      batch.map(async (u) => {
        const cid = await resolveYoutubeChannelIdFromWebsite(u.website);
        if (!cid) return;
        const entries = await fetchChannelFeed(cid);
        if (entries.length === 0) return;

        const newVideos: UniversityVideo[] = entries.map((e, idx) => ({
          id: `${u.slug}-ytweb-${e.videoId}-${idx}`,
          title: e.title,
          channel: e.channel,
          duration: e.year,
          views: formatViews(e.views),
          tag: classifyTag(e.title),
          youtubeId: e.videoId,
          searchQuery: `${u.name.en} campus tour student life`,
          bg: u.color,
        }));
        u.youtube = newVideos;
        ytDiscovered++;
        videosAdded += newVideos.length;
      })
    );
    if ((i + 14) % 140 === 0 || i + 14 >= needYt.length) {
      console.log(`  Homepage YT scan: ${Math.min(i + 14, needYt.length)}/${needYt.length} (discovered=${ytDiscovered}, videos=${videosAdded})`);
    }
  }

  fs.writeFileSync(unisPath, JSON.stringify(unis, null, 2), "utf-8");

  const withPhotos = unis.filter((u) => Boolean(u.coverPhotoUrl)).length;
  const withYt = unis.filter((u) => (u.youtube || []).some((v) => Boolean(v.youtubeId))).length;
  const totalRealVideos = unis.reduce(
    (sum, u) => sum + (u.youtube || []).filter((v) => Boolean(v.youtubeId)).length,
    0
  );

  console.log(
    JSON.stringify(
      {
        photosFilled,
        totalWithCampusPhoto: `${withPhotos}/${unis.length} (${Math.round((withPhotos / unis.length) * 1000) / 10}%)`,
        ytChannelsDiscoveredFromWebsites: ytDiscovered,
        videosAddedFromWebsites: videosAdded,
        totalUnisWithLocalRealYt: `${withYt}/${unis.length} (${Math.round((withYt / unis.length) * 1000) / 10}%)`,
        totalLocalRealVideos: totalRealVideos,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[discoverMoreYoutubeAndPhotos] Fatal:", err);
  process.exit(1);
});
