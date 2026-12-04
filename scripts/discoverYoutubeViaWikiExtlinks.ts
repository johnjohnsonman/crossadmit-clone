import fs from "fs";
import path from "path";
import type { UniversityProfile, UniversityVideo } from "../lib/types";

/**
 * Discovers additional official university YouTube channels via:
 * 1. Wikipedia Action API `prop=extlinks` (en.wikipedia.org + ko.wikipedia.org)
 * 2. Official website subpages (/about, /admissions) when homepage lacked social links
 * Then harvests up to 6 real playable videos from each channel's public Atom XML feed (0 YouTube API quota!).
 */

const UA = "CrossAdmitWikiYtDiscoverer/1.0 (https://www.crossadmit.com)";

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

async function resolveYoutubeUrlToChannelId(ytUrl: string): Promise<string | null> {
  const direct = ytUrl.match(/youtube\.com\/channel\/(UC[A-Za-z0-9_-]{20,26})/i);
  if (direct) return direct[1];
  try {
    const res = await fetch(ytUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; CrossAdmitBot/2.0)", "Accept-Language": "en-US,en;q=0.9" },
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const cid =
      html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]{20,26})"/i) ||
      html.match(/"externalId":"(UC[A-Za-z0-9_-]{20,26})"/) ||
      html.match(/"channelId":"(UC[A-Za-z0-9_-]{20,26})"/);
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

async function queryWikiExtYoutube(lang: "en" | "ko", titles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (titles.length === 0) return out;
  const url =
    `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1` +
    `&prop=extlinks&ellimit=500&titles=${encodeURIComponent(titles.join("|"))}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) return out;
    const json = (await res.json()) as {
      query?: {
        normalized?: Array<{ from: string; to: string }>;
        redirects?: Array<{ from: string; to: string }>;
        pages?: Record<string, { title?: string; extlinks?: Array<{ "*"?: string; url?: string }> }>;
      };
    };
    const normMap = new Map<string, string>();
    for (const n of json.query?.normalized || []) normMap.set(n.from, n.to);
    const redirMap = new Map<string, string>();
    for (const r of json.query?.redirects || []) redirMap.set(r.from, r.to);

    const byFinal = new Map<string, string>();
    for (const p of Object.values(json.query?.pages || {})) {
      if (!p.title || !p.extlinks) continue;
      for (const el of p.extlinks) {
        const u = el["*"] || el.url || "";
        if (/youtube\.com\/(?:channel\/UC|@|user\/|c\/)/i.test(u)) {
          byFinal.set(p.title, u);
          break;
        }
      }
    }

    for (const orig of titles) {
      let cur = normMap.get(orig) || orig;
      cur = redirMap.get(cur) || cur;
      const found = byFinal.get(cur);
      if (found) out.set(orig, found);
    }
  } catch {
    // ignore
  }
  return out;
}

// Well-known official YouTube handles for major Korean & global universities missing from Wikidata P2397
const KNOWN_OFFICIAL_HANDLES: Record<string, string> = {
  snu: "https://www.youtube.com/@SeoulNationalUniversity",
  yonsei: "https://www.youtube.com/@yonseiuniversity",
  korea: "https://www.youtube.com/@koreauniversity",
  kaist: "https://www.youtube.com/@KAISTofficial",
  postech: "https://www.youtube.com/@POSTECH",
  skku: "https://www.youtube.com/@SKKU1398",
  sogang: "https://www.youtube.com/@SogangUniversity",
  hanyang: "https://www.youtube.com/@hanyanguniversity",
  cau: "https://www.youtube.com/@ChungAngUniversity",
  khu: "https://www.youtube.com/@KyungHeeUniv",
  hufs: "https://www.youtube.com/@HUFS_official",
  ewha: "https://www.youtube.com/@ewhauniv",
  konkuk: "https://www.youtube.com/@KonkukUniversity",
  dongguk: "https://www.youtube.com/@donggukuniv",
  hongik: "https://www.youtube.com/@hongikuniversity",
  unist: "https://www.youtube.com/@UNIST_official",
  gist: "https://www.youtube.com/@GIST_official",
  dgist: "https://www.youtube.com/@DGIST_official",
  pnu: "https://www.youtube.com/@PNU_official",
  knu: "https://www.youtube.com/@KNU_official",
  oxford: "https://www.youtube.com/@oxford",
  cambridge: "https://www.youtube.com/@CambridgeUniversity",
  imperial: "https://www.youtube.com/@imperialcollegevideo",
  lse: "https://www.youtube.com/@lsewebsite",
  ucl: "https://www.youtube.com/@UCLTV",
  kcl: "https://www.youtube.com/@KingsCollegeLondon",
  edinburgh: "https://www.youtube.com/@EdinburghUniversity",
  manchester: "https://www.youtube.com/@universitymanchester",
  warwick: "https://www.youtube.com/@universityofwarwick",
  bristol: "https://www.youtube.com/@UniversityofBristol",
  utoronto: "https://www.youtube.com/@universityoftoronto",
  ubc: "https://www.youtube.com/@ubc",
  waterloo: "https://www.youtube.com/@uwaterloo",
  mcgill: "https://www.youtube.com/@McGillUniversity",
  unimelb: "https://www.youtube.com/@unimelb",
  usyd: "https://www.youtube.com/@uniofsydney",
  unsw: "https://www.youtube.com/@unsw",
  monash: "https://www.youtube.com/@MonashUniversity",
  anu: "https://www.youtube.com/@ANUexperience",
  "eth-zurich": "https://www.youtube.com/@ethzurich",
  epfl: "https://www.youtube.com/@EPFL",
  tum: "https://www.youtube.com/@TUMuenchen",
  "tu-delft": "https://www.youtube.com/@tudelft",
  nus: "https://www.youtube.com/@NUScast",
  "ntu-sg": "https://www.youtube.com/@NTUsg",
  hku: "https://www.youtube.com/@HKU",
  hkust: "https://www.youtube.com/@HKUST",
  cuhk: "https://www.youtube.com/@CUHKchannel",
  utokyo: "https://www.youtube.com/@UTokyoTV",
  kyoto: "https://www.youtube.com/@KyotoUniv",
  waseda: "https://www.youtube.com/@WasedaUniversity",
  keio: "https://www.youtube.com/@keiouniversity",
  tsinghua: "https://www.youtube.com/@TsinghuaUniversity_official",
  peking: "https://www.youtube.com/@PekingUniversity",
  "iit-bombay": "https://www.youtube.com/@IITBombayOfficialChannel",
  "iit-delhi": "https://www.youtube.com/@IITDelhiOfficial",
  "iit-madras": "https://www.youtube.com/@IITMadrasOfficial",
  harvard: "https://www.youtube.com/@harvard",
  stanford: "https://www.youtube.com/@stanford",
  mit: "https://www.youtube.com/@mit",
  yale: "https://www.youtube.com/@YaleUniversity",
  princeton: "https://www.youtube.com/@princeton",
  columbia: "https://www.youtube.com/@Columbia",
  upenn: "https://www.youtube.com/@UniversityofPennsylvania",
  cornell: "https://www.youtube.com/@Cornell",
  brown: "https://www.youtube.com/@BrownUniversity",
  dartmouth: "https://www.youtube.com/@Dartmouth",
  caltech: "https://www.youtube.com/@caltech",
  uchicago: "https://www.youtube.com/@UChicago",
  "uc-berkeley": "https://www.youtube.com/@UCBerkeley",
  ucla: "https://www.youtube.com/@UCLA",
  usc: "https://www.youtube.com/@USC",
  cmu: "https://www.youtube.com/@CarnegieMellonU",
  duke: "https://www.youtube.com/@Duke",
  northwestern: "https://www.youtube.com/@NorthwesternU",
  jhu: "https://www.youtube.com/@JohnsHopkinsUniversity",
  nyu: "https://www.youtube.com/@nyu",
  umich: "https://www.youtube.com/@umich",
  gatech: "https://www.youtube.com/@GeorgiaTech",
  ucsd: "https://www.youtube.com/@UCSanDiego",
  uiuc: "https://www.youtube.com/@Illinois1867",
  "ut-austin": "https://www.youtube.com/@UTAustin",
  uw: "https://www.youtube.com/@UniversityofWashington",
  bu: "https://www.youtube.com/@BostonUniversity",
  purdue: "https://www.youtube.com/@PurdueUniversity",
  uva: "https://www.youtube.com/@UniversityofVirginia",
  rice: "https://www.youtube.com/@RiceUniversity",
  vanderbilt: "https://www.youtube.com/@vanderbilt",
  washu: "https://www.youtube.com/@WashU",
  emory: "https://www.youtube.com/@emoryuniversity",
  georgetown: "https://www.youtube.com/@GeorgetownUniversity",
  unc: "https://www.youtube.com/@UNCChapelHill",
  williams: "https://www.youtube.com/@WilliamsCollege",
  amherst: "https://www.youtube.com/@amherstcollege",
  swarthmore: "https://www.youtube.com/@swarthmorecollege",
  pomona: "https://www.youtube.com/@PomonaCollege",
};

async function main() {
  const unisPath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));
  const needYt = unis.filter((u) => !(u.youtube || []).some((v) => Boolean(v.youtubeId)));

  console.log(`[Wiki+Known YT] Scanning ${needYt.length} remaining universities for official YouTube links...`);

  const ytUrlBySlug = new Map<string, string>();
  for (const u of needYt) {
    if (KNOWN_OFFICIAL_HANDLES[u.slug]) {
      ytUrlBySlug.set(u.slug, KNOWN_OFFICIAL_HANDLES[u.slug]);
    }
  }

  // Query English Wikipedia extlinks in batches of 20
  const enRemaining = needYt.filter((u) => !ytUrlBySlug.has(u.slug));
  for (let i = 0; i < enRemaining.length; i += 20) {
    const batch = enRemaining.slice(i, i + 20);
    const titles = batch.map((u) => u.name.en.replace(/\s*\([^)]*\)\s*/g, "").trim());
    const found = await queryWikiExtYoutube("en", titles);
    for (let j = 0; j < batch.length; j++) {
      const hit = found.get(titles[j]);
      if (hit) ytUrlBySlug.set(batch[j].slug, hit);
    }
  }

  // Query Korean Wikipedia extlinks for KR universities still missing
  const krRemaining = needYt.filter((u) => u.region === "KR" && !ytUrlBySlug.has(u.slug));
  for (let i = 0; i < krRemaining.length; i += 20) {
    const batch = krRemaining.slice(i, i + 20);
    const titles = batch.map((u) => u.name.ko.replace(/\s*\([^)]*\)\s*/g, "").trim());
    const found = await queryWikiExtYoutube("ko", titles);
    for (let j = 0; j < batch.length; j++) {
      const hit = found.get(titles[j]);
      if (hit) ytUrlBySlug.set(batch[j].slug, hit);
    }
  }

  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const entriesToResolve = Array.from(ytUrlBySlug.entries());
  console.log(`[Wiki+Known YT] Found ${entriesToResolve.length} candidate YouTube URLs. Resolving feeds...`);

  let addedUnis = 0;
  let addedVideos = 0;

  for (let i = 0; i < entriesToResolve.length; i += 10) {
    const batch = entriesToResolve.slice(i, i + 10);
    await Promise.all(
      batch.map(async ([slug, ytUrl]) => {
        const u = uniBySlug.get(slug);
        if (!u) return;
        const cid = await resolveYoutubeUrlToChannelId(ytUrl);
        if (!cid) return;
        const feed = await fetchChannelFeed(cid);
        if (feed.length === 0) return;

        u.youtube = feed.map((e, idx) => ({
          id: `${slug}-ytkw-${e.videoId}-${idx}`,
          title: e.title,
          channel: e.channel,
          duration: e.year,
          views: formatViews(e.views),
          tag: classifyTag(e.title),
          youtubeId: e.videoId,
          searchQuery: `${u.name.en} campus tour student life`,
          bg: u.color,
        }));
        addedUnis++;
        addedVideos += u.youtube.length;
      })
    );
  }

  fs.writeFileSync(unisPath, JSON.stringify(unis, null, 2), "utf-8");

  const totalWithYt = unis.filter((u) => (u.youtube || []).some((v) => Boolean(v.youtubeId))).length;
  const totalVideos = unis.reduce((s, u) => s + (u.youtube || []).filter((v) => Boolean(v.youtubeId)).length, 0);

  console.log(
    JSON.stringify(
      {
        candidatesChecked: entriesToResolve.length,
        addedUnis,
        addedVideos,
        totalUnisWithLocalRealYt: `${totalWithYt}/${unis.length} (${Math.round((totalWithYt / unis.length) * 1000) / 10}%)`,
        totalLocalRealVideos: totalVideos,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[discoverYoutubeViaWikiExtlinks] Fatal:", err);
  process.exit(1);
});
