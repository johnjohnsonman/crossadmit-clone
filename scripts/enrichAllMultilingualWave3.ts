import fs from "fs";
import path from "path";
import type { UniversityProfile, UniversityVideo } from "../lib/types";

const DATA_PATH = path.join(process.cwd(), "data", "universities.json");
const UA = "CrossAdmitBot/3.0 (https://www.crossadmit.com; multilingual-enrichment)";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url: string, retries = 2): Promise<any | null> {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429 || res.status >= 500) {
        await sleep(800 * (i + 1));
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      await sleep(500 * (i + 1));
    }
  }
  return null;
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function isAsciiOnly(s: string | undefined): boolean {
  if (!s) return true;
  return /^[\x00-\x7F\s'’\-.,()&/]+$/.test(s.trim());
}

function needsLocalizedName(current: string | undefined, enName: string, lang: "ko" | "zh" | "ja"): boolean {
  if (!current || !current.trim()) return true;
  const trimmed = current.trim();
  if (trimmed.toLowerCase() === enName.trim().toLowerCase()) return true;
  if (lang === "ko" && isAsciiOnly(trimmed)) return true;
  if ((lang === "zh" || lang === "ja") && isAsciiOnly(trimmed)) return true;
  return false;
}

interface WikiLookup {
  qid?: string;
  imageUrl?: string;
}

async function batchWikipediaLookup(
  titles: string[],
  wikiLang: "en" | "ko" | "ja" | "zh"
): Promise<Map<string, WikiLookup>> {
  const result = new Map<string, WikiLookup>();
  const batchSize = 40;
  for (let i = 0; i < titles.length; i += batchSize) {
    const slice = titles.slice(i, i + batchSize);
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      redirects: "1",
      prop: "pageprops|pageimages",
      ppprop: "wikibase_item",
      piprop: "thumbnail",
      pithumbsize: "1200",
      titles: slice.join("|"),
    });
    const url = `https://${wikiLang}.wikipedia.org/w/api.php?${params.toString()}`;
    const data = await fetchJson(url);
    if (!data?.query) {
      await sleep(200);
      continue;
    }

    const normMap = new Map<string, string>();
    for (const n of data.query.normalized || []) {
      normMap.set(n.from, n.to);
    }
    const redirMap = new Map<string, string>();
    for (const r of data.query.redirects || []) {
      redirMap.set(r.from, r.to);
    }

    const pageByTitle = new Map<string, any>();
    for (const p of Object.values<any>(data.query.pages || {})) {
      if (p && !p.missing && p.title) {
        pageByTitle.set(p.title, p);
      }
    }

    for (const orig of slice) {
      let cur = normMap.get(orig) || orig;
      cur = redirMap.get(cur) || cur;
      const page = pageByTitle.get(cur);
      if (page) {
        const qid = page.pageprops?.wikibase_item;
        const imageUrl = page.thumbnail?.source;
        if (qid || imageUrl) {
          result.set(orig, { qid, imageUrl });
        }
      }
    }
    await sleep(120);
  }
  return result;
}

async function searchWikidataQid(query: string, lang: "en" | "ko" | "ja" | "zh" = "en"): Promise<string | undefined> {
  const params = new URLSearchParams({
    action: "wbsearchentities",
    format: "json",
    language: lang,
    uselang: "en",
    type: "item",
    limit: "5",
    search: query,
  });
  const data = await fetchJson(`https://www.wikidata.org/w/api.php?${params.toString()}`);
  if (!data?.search?.length) return undefined;
  const uniKeywords = /university|college|institute|school|academy|polytechnic|conservatory|대학|大学|大學|学院|學院|大学院/i;
  for (const hit of data.search) {
    const desc = `${hit.description || ""} ${hit.label || ""}`;
    if (uniKeywords.test(desc)) return hit.id;
  }
  return data.search[0]?.id;
}

async function searchCommonsPhoto(query: string): Promise<string | undefined> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrnamespace: "6",
    gsrlimit: "5",
    gsrsearch: `${query} campus OR building OR university`,
    prop: "imageinfo",
    iiprop: "url|mime|size",
    iiurlwidth: "1200",
  });
  const data = await fetchJson(`https://commons.wikimedia.org/w/api.php?${params.toString()}`);
  const pages = Object.values<any>(data?.query?.pages || {});
  for (const p of pages) {
    const info = p?.imageinfo?.[0];
    if (!info) continue;
    const mime: string = info.mime || "";
    const title: string = (p.title || "").toLowerCase();
    if (!mime.startsWith("image/jpeg") && !mime.startsWith("image/png")) continue;
    if (/logo|seal|coat_of_arms|emblem|flag|map|locator|signature|icon|wordmark/.test(title)) continue;
    if ((info.width || 0) < 500) continue;
    return info.thumburl || info.url;
  }
  return undefined;
}

async function fetchYoutubeChannelFeed(channelId: string, uniName: string, slug: string): Promise<UniversityVideo[]> {
  const xml = await fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`);
  if (!xml) return [];
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const authorMatch = xml.match(/<author>\s*<name>([^<]+)<\/name>/);
  const channelTitle = authorMatch ? authorMatch[1].trim() : `${uniName} Official`;
  const videos: UniversityVideo[] = [];
  const colors = ["#1e3a8a", "#0f766e", "#7c2d12", "#4c1d95", "#065f46", "#831843"];

  for (let idx = 0; idx < Math.min(entries.length, 6); idx++) {
    const entry = entries[idx];
    const vidMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
    const viewsMatch = entry.match(/views="(\d+)"/);
    if (!vidMatch || !titleMatch) continue;
    const ytId = vidMatch[1].trim();
    const rawTitle = titleMatch[1]
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .trim();
    const viewsNum = viewsMatch ? parseInt(viewsMatch[1], 10) : 0;
    const viewsStr =
      viewsNum >= 1000000
        ? `${(viewsNum / 1000000).toFixed(1)}M`
        : viewsNum >= 1000
        ? `${(viewsNum / 1000).toFixed(1)}K`
        : viewsNum > 0
        ? String(viewsNum)
        : "Official";
    videos.push({
      id: `yt-feed-${slug}-${ytId}`,
      title: rawTitle,
      channel: channelTitle,
      duration: "HD",
      views: viewsStr,
      tag: "Official Channel",
      youtubeId: ytId,
      searchQuery: `${uniName} campus`,
      bg: colors[idx % colors.length],
    });
  }
  return videos;
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T, idx: number) => Promise<void>) {
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const i = cursor++;
      await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
}

async function main() {
  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
  console.log(`Loaded ${universities.length} universities.`);

  // 1. Batch lookup English Wikipedia for all universities
  const enTitles = universities.map((u) => u.name.en);
  console.log("Step 1: Batch querying en.wikipedia.org for QIDs & campus images...");
  const enMap = await batchWikipediaLookup(enTitles, "en");
  console.log(`  Resolved ${enMap.size}/${universities.length} via en.wikipedia.org.`);

  const qidBySlug = new Map<string, string>();
  let photosAdded = 0;

  for (const u of universities) {
    const hit = enMap.get(u.name.en);
    if (hit?.qid) qidBySlug.set(u.slug, hit.qid);
    if (!u.coverPhotoUrl && hit?.imageUrl) {
      u.coverPhotoUrl = hit.imageUrl;
      photosAdded++;
    }
  }

  // 2. Fallback to ko/ja/zh Wikipedia for unresolved East Asian universities
  const unresolvedKo = universities.filter((u) => !qidBySlug.has(u.slug) && u.region === "KR" && !isAsciiOnly(u.name.ko));
  const unresolvedJa = universities.filter((u) => !qidBySlug.has(u.slug) && u.region === "JP" && !isAsciiOnly(u.name.ja));
  const unresolvedZh = universities.filter(
    (u) => !qidBySlug.has(u.slug) && (u.region === "CN" || ["HK", "MO", "TW"].includes(u.countryCode)) && !isAsciiOnly(u.name.zh)
  );

  if (unresolvedKo.length) {
    const koMap = await batchWikipediaLookup(unresolvedKo.map((u) => u.name.ko), "ko");
    for (const u of unresolvedKo) {
      const hit = koMap.get(u.name.ko);
      if (hit?.qid) qidBySlug.set(u.slug, hit.qid);
      if (!u.coverPhotoUrl && hit?.imageUrl) {
        u.coverPhotoUrl = hit.imageUrl;
        photosAdded++;
      }
    }
    console.log(`  ko.wikipedia fallback resolved ${koMap.size}/${unresolvedKo.length}`);
  }
  if (unresolvedJa.length) {
    const jaMap = await batchWikipediaLookup(unresolvedJa.map((u) => u.name.ja), "ja");
    for (const u of unresolvedJa) {
      const hit = jaMap.get(u.name.ja);
      if (hit?.qid) qidBySlug.set(u.slug, hit.qid);
      if (!u.coverPhotoUrl && hit?.imageUrl) {
        u.coverPhotoUrl = hit.imageUrl;
        photosAdded++;
      }
    }
    console.log(`  ja.wikipedia fallback resolved ${jaMap.size}/${unresolvedJa.length}`);
  }
  if (unresolvedZh.length) {
    const zhMap = await batchWikipediaLookup(unresolvedZh.map((u) => u.name.zh), "zh");
    for (const u of unresolvedZh) {
      const hit = zhMap.get(u.name.zh);
      if (hit?.qid) qidBySlug.set(u.slug, hit.qid);
      if (!u.coverPhotoUrl && hit?.imageUrl) {
        u.coverPhotoUrl = hit.imageUrl;
        photosAdded++;
      }
    }
    console.log(`  zh.wikipedia fallback resolved ${zhMap.size}/${unresolvedZh.length}`);
  }

  // 3. Wikidata search fallback for remaining unresolved universities
  const stillUnresolved = universities.filter((u) => !qidBySlug.has(u.slug));
  console.log(`Step 2: Wikidata search fallback for ${stillUnresolved.length} remaining universities...`);
  await runPool(stillUnresolved, 6, async (u) => {
    let qid = await searchWikidataQid(u.name.en, "en");
    if (!qid && u.region === "KR" && !isAsciiOnly(u.name.ko)) qid = await searchWikidataQid(u.name.ko, "ko");
    if (!qid && u.region === "JP" && !isAsciiOnly(u.name.ja)) qid = await searchWikidataQid(u.name.ja, "ja");
    if (!qid && (u.region === "CN" || u.region === "ASIA") && !isAsciiOnly(u.name.zh)) qid = await searchWikidataQid(u.name.zh, "zh");
    if (qid) qidBySlug.set(u.slug, qid);
    await sleep(60);
  });
  console.log(`  Total QIDs resolved: ${qidBySlug.size}/${universities.length}`);

  // 4. Batch fetch Wikidata labels (ko/en/zh/zh-hans/zh-cn/zh-tw/ja) + claims (P18 image, P2196 students, P2397 youtube)
  console.log("Step 3: Batch fetching Wikidata multilingual labels & claims...");
  const allQids = Array.from(new Set(qidBySlug.values()));
  const entityMap = new Map<string, any>();

  for (let i = 0; i < allQids.length; i += 50) {
    const batch = allQids.slice(i, i + 50);
    const params = new URLSearchParams({
      action: "wbgetentities",
      format: "json",
      ids: batch.join("|"),
      props: "labels|claims",
      languages: "ko|en|zh|zh-hans|zh-cn|zh-tw|ja",
    });
    const data = await fetchJson(`https://www.wikidata.org/w/api.php?${params.toString()}`);
    if (data?.entities) {
      for (const [qid, entity] of Object.entries<any>(data.entities)) {
        entityMap.set(qid, entity);
      }
    }
    await sleep(100);
  }

  let zhUpdated = 0;
  let jaUpdated = 0;
  let koUpdated = 0;
  let studentsUpdated = 0;
  const ytQueue: { uni: UniversityProfile; channelId: string }[] = [];

  for (const u of universities) {
    const qid = qidBySlug.get(u.slug);
    if (!qid) continue;
    const entity = entityMap.get(qid);
    if (!entity) continue;

    const labels = entity.labels || {};
    const wdKo: string | undefined = labels.ko?.value;
    const wdZh: string | undefined =
      labels["zh-hans"]?.value || labels["zh-cn"]?.value || labels.zh?.value || labels["zh-tw"]?.value;
    const wdJa: string | undefined = labels.ja?.value;

    const prevZh = u.name.zh;
    const prevJa = u.name.ja;

    if (wdZh && !isAsciiOnly(wdZh) && needsLocalizedName(u.name.zh, u.name.en, "zh")) {
      u.name.zh = wdZh;
      zhUpdated++;
    }
    if (wdJa && !isAsciiOnly(wdJa) && needsLocalizedName(u.name.ja, u.name.en, "ja")) {
      u.name.ja = wdJa;
      jaUpdated++;
    }
    if (wdKo && !isAsciiOnly(wdKo) && needsLocalizedName(u.name.ko, u.name.en, "ko")) {
      u.name.ko = wdKo;
      koUpdated++;
    }

    // Update descriptions if zh/ja name was upgraded from English
    if (u.name.zh !== prevZh && u.description?.zh && u.description.zh.includes(u.name.en)) {
      u.description.zh = u.description.zh.replace(u.name.en, u.name.zh);
    }
    if (u.name.ja !== prevJa && u.description?.ja && u.description.ja.includes(u.name.en)) {
      u.description.ja = u.description.ja.replace(u.name.en, u.name.ja);
    }

    const claims = entity.claims || {};

    // P2196: students count
    if (!u.officialStats?.totalStudents && claims.P2196?.length) {
      const rawAmt = claims.P2196[claims.P2196.length - 1]?.mainsnak?.datavalue?.value?.amount;
      const num = rawAmt ? Math.round(Number(rawAmt)) : 0;
      if (num > 100 && num < 2000000) {
        u.officialStats = {
          ...(u.officialStats || {}),
          totalStudents: num,
          source: u.officialStats?.source || "Wikidata",
        };
        studentsUpdated++;
      }
    }

    // P18: image from Wikimedia Commons if still missing coverPhotoUrl
    if (!u.coverPhotoUrl && claims.P18?.length) {
      const fileName: string | undefined = claims.P18[0]?.mainsnak?.datavalue?.value;
      if (fileName && !/logo|seal|coat|emblem|svg$/i.test(fileName)) {
        const encoded = encodeURIComponent(fileName.replace(/ /g, "_"));
        u.coverPhotoUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}?width=1200`;
        photosAdded++;
      }
    }

    // P2397: YouTube channel ID (only fetch for universities missing real youtubeId videos)
    const hasRealYt = (u.youtube || []).some((v) => Boolean(v.youtubeId));
    if (!hasRealYt && claims.P2397?.length) {
      const chId: string | undefined = claims.P2397[0]?.mainsnak?.datavalue?.value;
      if (chId && chId.startsWith("UC")) {
        ytQueue.push({ uni: u, channelId: chId });
      }
    }
  }

  // 5. Commons fallback photo search for any remaining universities without coverPhotoUrl
  const missingPhotos = universities.filter((u) => !u.coverPhotoUrl);
  console.log(`Step 4: Wikimedia Commons search for ${missingPhotos.length} remaining campus photos...`);
  await runPool(missingPhotos, 6, async (u) => {
    let url = await searchCommonsPhoto(u.name.en);
    if (!url && !isAsciiOnly(u.name.ko) && u.region === "KR") url = await searchCommonsPhoto(u.name.ko);
    if (!url && !isAsciiOnly(u.name.ja) && u.region === "JP") url = await searchCommonsPhoto(u.name.ja);
    if (!url && !isAsciiOnly(u.name.zh) && u.region === "CN") url = await searchCommonsPhoto(u.name.zh);
    if (url) {
      u.coverPhotoUrl = url;
      photosAdded++;
    }
    await sleep(80);
  });

  // Update gallery[0].imageUrl when coverPhotoUrl was added
  for (const u of universities) {
    if (u.coverPhotoUrl && u.gallery?.length && !u.gallery[0].imageUrl) {
      u.gallery[0].imageUrl = u.coverPhotoUrl;
    }
  }

  // 6. Harvest official YouTube Atom XML feeds for newly discovered channels (zero API quota!)
  console.log(`Step 5: Fetching official YouTube Atom feeds for ${ytQueue.length} universities...`);
  let ytUniUpdated = 0;
  let ytVideosAdded = 0;
  await runPool(ytQueue, 8, async ({ uni, channelId }) => {
    const vids = await fetchYoutubeChannelFeed(channelId, uni.name.en, uni.slug);
    if (vids.length > 0) {
      uni.youtube = vids;
      ytUniUpdated++;
      ytVideosAdded += vids.length;
    }
    await sleep(60);
  });

  // Final stats
  const totalWithPhoto = universities.filter((u) => Boolean(u.coverPhotoUrl)).length;
  const totalWithZh = universities.filter((u) => !isAsciiOnly(u.name.zh)).length;
  const totalWithJa = universities.filter((u) => !isAsciiOnly(u.name.ja)).length;
  const totalWithKo = universities.filter((u) => !isAsciiOnly(u.name.ko)).length;
  const totalWithYt = universities.filter((u) => (u.youtube || []).some((v) => Boolean(v.youtubeId))).length;

  fs.writeFileSync(DATA_PATH, JSON.stringify(universities, null, 2) + "\n", "utf-8");

  console.log(
    JSON.stringify(
      {
        totalUniversities: universities.length,
        qidsResolved: qidBySlug.size,
        labelsUpdated: { ko: koUpdated, zh: zhUpdated, ja: jaUpdated },
        nativeNameCoverage: {
          ko: `${totalWithKo}/${universities.length}`,
          zh: `${totalWithZh}/${universities.length}`,
          ja: `${totalWithJa}/${universities.length}`,
        },
        photosAdded,
        totalWithPhoto: `${totalWithPhoto}/${universities.length}`,
        studentsUpdated,
        ytUniUpdated,
        ytVideosAdded,
        totalWithLocalYtFeed: `${totalWithYt}/${universities.length}`,
      },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
