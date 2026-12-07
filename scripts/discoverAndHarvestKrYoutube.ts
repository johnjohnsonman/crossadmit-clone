import fs from "fs";
import path from "path";
import type { UniversityProfile, UniversityVideo } from "../lib/types";

/**
 * Zero-Quota Official University YouTube Channel Discoverer & RSS Feed Harvester
 *
 * 1. Seeds/merges `data/youtube-channels.json` from `out/wikidata-youtube-channels.json` + curated KR/Global official handles.
 * 2. Discovers official YouTube channel IDs from university official homepages (`youtube.com/channel/UC...` or `/@handle`)
 *    for universities currently missing videos (focusing on KR + top global schools).
 * 3. Fetches free public YouTube Atom XML feeds (`https://www.youtube.com/feeds/videos.xml?channel_id=...`) — 0 API quota!
 * 4. Scores, categorizes, deduplicates, and merges up to 8 videos per university into `data/universities.json`.
 */

const DATA_DIR = path.join(process.cwd(), "data");
const UNI_PATH = path.join(DATA_DIR, "universities.json");
const CHANNELS_PATH = path.join(DATA_DIR, "youtube-channels.json");
const WIKI_CHANNELS_PATH = path.join(process.cwd(), "out", "wikidata-youtube-channels.json");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// Known official Korean university YouTube handles / channel IDs (verified official channels)
const KNOWN_KR_HANDLES: Record<string, string> = {
  snu: "@SeoulNationalUniversity",
  yonsei: "@ysuniversity",
  korea: "@koreauniversity",
  kaist: "@KAIST_official",
  postech: "@POSTECH_official",
  skku: "@skku1398",
  sogang: "@soganguniversity1960",
  hanyang: "@hanyanguniversity",
  cau: "@ChungAngUniversity",
  khu: "@KyungHeeUniversity",
  hufs: "@HUFS_official",
  uos: "@UOS_official",
  ewha: "@ewhauniv",
  konkuk: "@KonkukUniversity",
  dongguk: "@dongguk_univ",
  hongik: "@hongikuniversity",
  knu: "@KNU_official",
  pnu: "@PusanNationalUniversity",
  jnu: "@ChonnamNationalUniversity",
  "cnu-daejeon": "@ChungnamNationalUniversity",
  jbnu: "@JBNU_official",
  cbnu: "@cbnu_official",
  kangwon: "@knu_kangwon",
  jejunu: "@jejunu_official",
  gnu: "@gnu_official",
  unist: "@UNIST_official",
  gist: "@GIST_official",
  dgist: "@DGIST_official",
  ajou: "@ajouuniversity",
  inha: "@inha_university",
  sookmyung: "@sookmyung",
  kookmin: "@kookminuniversity",
  soongsil: "@soongsil_univ",
  sejong: "@sejonguniversity",
  dankook: "@dankook_univ",
  gachon: "@gachonuniversity",
  seoultech: "@seoultech",
  sungshin: "@sungshin_univ",
  kwangwoon: "@kwangwoon_univ",
  myongji: "@mju_official",
  sangmyung: "@smu_official",
  pknu: "@PKNU_official",
  donga: "@donga_univ",
  yu: "@yu_official",
  kmu: "@keimyung_univ",
  chosun: "@chosun_univ",
  handong: "@HandongGlobalUniversity",
  koreatech: "@koreatech_official",
  karts: "@KARTS_official",
  seoularts: "@seoularts_official",
  chungkang: "@chungkang",
  inhatc: "@inhatc_official",
  hallym: "@hallym_univ",
  sch: "@sch_univ",
  inu: "@incheon_univ",
  kau: "@kau_official",
  kyonggi: "@kyonggi_univ",
  "hanyang-erica": "@hanyang_erica",
};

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

export function classifyVideoTag(title: string): string {
  if (/tour|campus|캠퍼스|투어|탐방|구경/i.test(title)) return "캠퍼스 투어";
  if (/admit|admission|apply|합격|입학|입시|모집|전형|수시|정시|장학|scholarship|gks/i.test(title)) return "합격·입시";
  if (/student|vlog|day in|life at|재학생|브이로그|생활|일상|하루|학식|기숙사/i.test(title)) return "재학생 브이로그";
  return "공식 채널";
}

function scoreVideo(title: string, views: number): number {
  let score = Math.log10(Math.max(10, views)) * 10;
  if (/campus|tour|student life|admissions|welcome|vlog|day in|캠퍼스|투어|입학|입시|홍보|브이로그|재학생|합격|소개/i.test(title)) {
    score += 35;
  }
  if (/commencement|graduation|research|official|story|stories|졸업|축제|학과|전공/i.test(title)) {
    score += 12;
  }
  if (/webinar|board of trustees|meeting|colloquium|이사회|회의/i.test(title)) {
    score -= 25;
  }
  return score;
}

async function fetchText(url: string, timeoutMs = 7000): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "ko-KR,ko;q=0.9,en;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function resolveHandleToChannelId(handleOrUrl: string): Promise<string | null> {
  if (/^UC[A-Za-z0-9_-]{20,26}$/.test(handleOrUrl)) return handleOrUrl;
  const url = handleOrUrl.startsWith("http")
    ? handleOrUrl
    : `https://www.youtube.com/${handleOrUrl.startsWith("@") ? handleOrUrl : "@" + handleOrUrl}`;
  const html = await fetchText(url, 7000);
  if (!html) return null;
  const m =
    html.match(/"externalId":"(UC[A-Za-z0-9_-]{20,26})"/) ||
    html.match(/channel_id=(UC[A-Za-z0-9_-]{20,26})/) ||
    html.match(/https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{20,26})/);
  return m ? m[1] : null;
}

async function discoverChannelFromWebsite(website: string): Promise<string | null> {
  const html = await fetchText(website, 6000);
  if (!html) return null;
  const direct = html.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{20,26})/i);
  if (direct) return direct[1];
  const handle = html.match(/youtube\.com\/(@[A-Za-z0-9_.-]{2,40})/i);
  if (handle) return await resolveHandleToChannelId(handle[1]);
  const cUrl = html.match(/youtube\.com\/(?:c|user)\/([A-Za-z0-9_.-]{2,40})/i);
  if (cUrl) return await resolveHandleToChannelId(`https://www.youtube.com/c/${cUrl[1]}`);
  return null;
}

async function fetchChannelRssVideos(
  channelId: string,
  uni: UniversityProfile,
  maxItems = 8
): Promise<UniversityVideo[]> {
  const xml = await fetchText(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    8000
  );
  if (!xml) return [];
  const entries: Array<{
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
    const videoId = vidMatch[1];
    const title = decodeXml(titleMatch[1]);
    if (!title || title.length < 4) continue;
    const channel = authorMatch ? decodeXml(authorMatch[1]) : uni.name.ko;
    const year = pubMatch ? pubMatch[1] : "2026";
    const views = viewsMatch ? Number(viewsMatch[1]) : 0;
    entries.push({ videoId, title, channel, year, views, score: scoreVideo(title, views) });
  }

  entries.sort((a, b) => b.score - a.score);
  return entries.slice(0, maxItems).map((e, idx) => ({
    id: `${uni.slug}-ytoff-${e.videoId}-${idx}`,
    title: e.title,
    channel: e.channel,
    duration: e.year,
    views: formatViews(e.views),
    tag: classifyVideoTag(e.title),
    youtubeId: e.videoId,
    searchQuery: `${uni.name.en} campus tour`,
    bg: uni.color || "#18181B",
  }));
}

async function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNI_PATH, "utf8"));
  const bySlug = new Map(unis.map((u) => [u.slug, u]));

  // Load or bootstrap channels map: slug -> UC... channelId
  const channels: Record<string, string> = fs.existsSync(CHANNELS_PATH)
    ? JSON.parse(fs.readFileSync(CHANNELS_PATH, "utf8"))
    : {};

  if (fs.existsSync(WIKI_CHANNELS_PATH)) {
    const wikiRaw = JSON.parse(fs.readFileSync(WIKI_CHANNELS_PATH, "utf8"));
    if (Array.isArray(wikiRaw)) {
      for (const item of wikiRaw) {
        if (item?.slug && item?.channelId && !channels[item.slug]) {
          channels[item.slug] = item.channelId;
        }
      }
    } else if (wikiRaw && typeof wikiRaw === "object") {
      for (const [slug, val] of Object.entries(wikiRaw)) {
        const cid = typeof val === "string" ? val : (val as any)?.channelId;
        if (cid && !channels[slug]) channels[slug] = cid;
      }
    }
  }

  // Discover channel IDs for KR universities missing videos (first known handles, then website crawl)
  const krMissing = unis.filter(
    (u) => u.region === "KR" && !(u.youtube || []).some((v) => v.youtubeId)
  );
  console.log("Initial channels known:", Object.keys(channels).length, "| KR missing YT:", krMissing.length);

  let discovered = 0;
  const BATCH = 10;
  // Limit website discovery per run to top 110 KR schools by yieldRate so it finishes in ~25s
  const discoverTargets = [...krMissing]
    .sort((a, b) => (KNOWN_KR_HANDLES[b.slug] ? 1 : 0) - (KNOWN_KR_HANDLES[a.slug] ? 1 : 0) || b.yieldRate - a.yieldRate)
    .slice(0, 110);

  for (let i = 0; i < discoverTargets.length; i += BATCH) {
    const slice = discoverTargets.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async (u) => {
        if (channels[u.slug]) return;
        let cid: string | null = null;
        if (KNOWN_KR_HANDLES[u.slug]) {
          cid = await resolveHandleToChannelId(KNOWN_KR_HANDLES[u.slug]);
        }
        if (!cid && u.website) {
          cid = await discoverChannelFromWebsite(u.website);
        }
        if (cid) {
          channels[u.slug] = cid;
          discovered++;
        }
      })
    );
  }

  // Now harvest RSS feeds for all KR universities with channel IDs (plus any channel whose uni has 0 videos)
  const harvestSlugs = Object.keys(channels).filter((slug) => {
    const u = bySlug.get(slug);
    if (!u) return false;
    return u.region === "KR" || !(u.youtube || []).some((v) => v.youtubeId);
  });

  let updatedUnis = 0;
  let newVideosAdded = 0;
  for (let i = 0; i < harvestSlugs.length; i += BATCH) {
    const slice = harvestSlugs.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async (slug) => {
        const u = bySlug.get(slug);
        if (!u) return;
        const fresh = await fetchChannelRssVideos(channels[slug], u, 8);
        if (fresh.length === 0) return;
        const existing = (u.youtube || []).filter((v) => v.youtubeId);
        const seen = new Set<string>();
        const merged: UniversityVideo[] = [];
        for (const v of [...fresh, ...existing]) {
          if (!v.youtubeId || seen.has(v.youtubeId)) continue;
          seen.add(v.youtubeId);
          merged.push(v);
          if (merged.length >= 8) break;
        }
        const added = merged.length - existing.length;
        if (added > 0 || fresh.length > 0) {
          u.youtube = merged;
          updatedUnis++;
          newVideosAdded += Math.max(0, added);
        }
      })
    );
  }

  fs.writeFileSync(CHANNELS_PATH, JSON.stringify(channels, null, 2), "utf8");
  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2), "utf8");

  const withYt = unis.filter((u) => (u.youtube || []).some((v) => v.youtubeId));
  const krWithYt = withYt.filter((u) => u.region === "KR").length;
  const totalRealVideos = unis.reduce(
    (s, u) => s + (u.youtube || []).filter((v) => v.youtubeId).length,
    0
  );
  console.log({
    discoveredNewChannels: discovered,
    totalChannelsTracked: Object.keys(channels).length,
    updatedUnis,
    newVideosAdded,
    unisWithRealYoutubeId: withYt.length,
    krWithYt,
    totalRealVideos,
  });
}

main();
