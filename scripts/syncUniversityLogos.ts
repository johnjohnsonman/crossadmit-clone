import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

/**
 * Downloads & caches REAL official university logos locally into public/logos/{slug}.{ext}
 * Priority:
 *  1. Owner's legacy crossadmit.com CloudFront logo URLs (from data/legacy-records.json, skipping none.png)
 *  2. Wikipedia/Wikidata official university seal/logo (Wikimedia Commons P154 / P94 / pageimages)
 *  3. High-resolution Google Favicon (128px) from the university's official .ac.kr / .edu domain
 */

interface LegacyRecordRaw {
  schools: Array<{ name: string; logoUrl?: string }>;
}

function normalizeName(s: string): string {
  return s
    .replace(/\(서울캠\)|\(국제캠\)|\(죽전캠\)|\(천안캠\)|\(인문캠\)|\(자연캠\)|\(수원캠\)|\(춘천캠\)|\(경주캠\)|\(글로벌캠\)/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

function detectExt(contentType: string, url: string, buf: Buffer): string {
  // Check magic bytes first
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "png";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }
  if (buf.length >= 12 && buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP") {
    return "webp";
  }
  if (buf.slice(0, 200).toString("utf-8").includes("<svg")) {
    return "svg";
  }
  const ct = contentType.toLowerCase();
  if (ct.includes("png")) return "png";
  if (ct.includes("jpeg") || ct.includes("jpg")) return "jpg";
  if (ct.includes("webp")) return "webp";
  if (ct.includes("svg")) return "svg";
  if (url.toLowerCase().endsWith(".png")) return "png";
  if (url.toLowerCase().endsWith(".jpg") || url.toLowerCase().endsWith(".jpeg")) return "jpg";
  return "png";
}

function isValidImageBuffer(buf: Buffer, contentType: string): boolean {
  if (buf.length < 350) return false;
  const ct = contentType.toLowerCase();
  if (ct.includes("text/html") || ct.includes("application/json")) return false;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // WEBP
  if (buf.length >= 12 && buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP") return true;
  // GIF
  if (buf.slice(0, 3).toString("ascii") === "GIF") return true;
  // SVG
  if (buf.slice(0, 250).toString("utf-8").includes("<svg")) return true;
  return false;
}

async function downloadImage(url: string): Promise<{ buf: Buffer; ext: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "CrossAdmitLogoSync/1.0 (+https://crossadmit.com)" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    const buf = Buffer.from(await res.arrayBuffer());
    if (!isValidImageBuffer(buf, ct)) return null;
    return { buf, ext: detectExt(ct, url, buf) };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function fetchWikidataLogoUrl(englishName: string): Promise<string | null> {
  try {
    // 1. Resolve Wikipedia title -> Wikidata QID
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      englishName
    )}&prop=pageprops&ppprop=wikibase_item&redirects=1&format=json`;
    const res = await fetch(searchUrl, {
      headers: { "User-Agent": "CrossAdmitLogoSync/1.0 (+https://crossadmit.com)" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      query?: { pages?: Record<string, { pageprops?: { wikibase_item?: string } }> };
    };
    const pages = json.query?.pages || {};
    const qid = Object.values(pages)[0]?.pageprops?.wikibase_item;
    if (!qid) return null;

    // 2. Fetch Wikidata claims for P154 (logo image) or P94 (coat of arms) or P158 (seal image)
    const wdUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=claims&format=json`;
    const wdRes = await fetch(wdUrl, {
      headers: { "User-Agent": "CrossAdmitLogoSync/1.0 (+https://crossadmit.com)" },
    });
    if (!wdRes.ok) return null;
    const wdJson = (await wdRes.json()) as {
      entities?: Record<
        string,
        {
          claims?: Record<
            string,
            Array<{ mainsnak?: { datavalue?: { value?: string } } }>
          >;
        }
      >;
    };
    const claims = wdJson.entities?.[qid]?.claims || {};
    const filename =
      claims.P158?.[0]?.mainsnak?.datavalue?.value || // seal image (square/round crest!)
      claims.P94?.[0]?.mainsnak?.datavalue?.value || // coat of arms
      claims.P154?.[0]?.mainsnak?.datavalue?.value; // logo image

    if (!filename) return null;

    // 3. Get 240px PNG thumbnail from Wikimedia Commons
    const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      `File:${filename}`
    )}&prop=imageinfo&iiprop=url&iiurlwidth=240&format=json`;
    const cRes = await fetch(commonsUrl, {
      headers: { "User-Agent": "CrossAdmitLogoSync/1.0 (+https://crossadmit.com)" },
    });
    if (!cRes.ok) return null;
    const cJson = (await cRes.json()) as {
      query?: {
        pages?: Record<string, { imageinfo?: Array<{ thumburl?: string; url?: string }> }>;
      };
    };
    const info = Object.values(cJson.query?.pages || {})[0]?.imageinfo?.[0];
    return info?.thumburl || info?.url || null;
  } catch {
    return null;
  }
}

function getWebsiteHost(website: string): string | null {
  try {
    return new URL(website).hostname.replace(/^www\./i, "");
  } catch {
    return null;
  }
}

async function runPool<T>(tasks: Array<() => Promise<T>>, concurrency: number): Promise<T[]> {
  const results: T[] = [];
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      results[i] = await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker()));
  return results;
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const logosDir = path.join(process.cwd(), "public", "logos");
  fs.mkdirSync(logosDir, { recursive: true });

  const unisPath = path.join(dataDir, "universities.json");
  const legacyPath = path.join(dataDir, "legacy-records.json");

  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));

  // Build legacy CloudFront logo map
  const legacyLogoByName = new Map<string, string>();
  if (fs.existsSync(legacyPath)) {
    const legRecs: LegacyRecordRaw[] = JSON.parse(fs.readFileSync(legacyPath, "utf-8"));
    for (const r of legRecs) {
      for (const s of r.schools || []) {
        if (!s.name || !s.logoUrl || s.logoUrl.includes("none.png")) continue;
        legacyLogoByName.set(normalizeName(s.name), s.logoUrl);
        legacyLogoByName.set(s.name.trim().toLowerCase(), s.logoUrl);
      }
    }
  }

  // Extra legacy name aliases for US/KR matching
  const slugToLegacyAliases: Record<string, string[]> = {
    "uc-berkeley": ["uc berkeley", "university of california, berkeley"],
    "ut-austin": ["ut austin", "university of texas at austin"],
    umich: ["u of michigan-ann arbor", "university of michigan"],
    upenn: ["university of pennsylvania", "upenn"],
    uiuc: ["university of illinois at urbana-champaign", "uiuc"],
    jhu: ["johns hopkins university"],
    cmu: ["carnegie mellon university"],
    nyu: ["new york university"],
    ucla: ["ucla"],
    usc: ["usc"],
    ucsd: ["uc san diego", "ucsd"],
    uw: ["university of washington"],
    bu: ["boston university"],
    uva: ["university of virginia"],
    gatech: ["georgia institute of technology", "georgia tech"],
    kaist: ["한국과학기술원(kaist)", "kaist"],
    postech: ["포항공과대학교", "postech"],
    unist: ["울산과학기술원(unist)", "unist"],
    gist: ["광주과학기술원(gist)", "gist"],
    dgist: ["대구경북과학기술원(dgist)", "dgist"],
    "catholic-med": ["가톨릭대학교"],
    "ulsan-med": ["울산대학교"],
    "cnu-daejeon": ["충남대학교"],
    jbnu: ["전북대학교"],
    jnu: ["전남대학교"],
    knu: ["경북대학교"],
    pnu: ["부산대학교"],
    yu: ["영남대학교"],
    utokyo: ["university of tokyo", "the university of tokyo"],
    kyoto: ["kyoto university"],
    "eth-zurich": ["eth zurich"],
    "ntu-sg": ["nanyang technological university"],
    "ntu-tw": ["national taiwan university"],
  };

  let fromLegacy = 0;
  let fromWikidata = 0;
  let fromFavicon = 0;
  let failed = 0;

  const tasks = universities.map((uni) => async () => {
    // 1. Try owner's legacy CloudFront logo first!
    const candidates: string[] = [];
    const lookupKeys = [
      normalizeName(uni.name.ko),
      uni.name.en.trim().toLowerCase(),
      normalizeName(uni.shortName),
      ...(slugToLegacyAliases[uni.slug] || []).map((x) => normalizeName(x)),
      ...(slugToLegacyAliases[uni.slug] || []).map((x) => x.toLowerCase()),
    ];
    for (const k of lookupKeys) {
      const hit = legacyLogoByName.get(k);
      if (hit && !candidates.includes(hit)) candidates.push(hit);
    }

    for (const url of candidates) {
      const img = await downloadImage(url);
      if (img) {
        const filename = `${uni.slug}.${img.ext}`;
        fs.writeFileSync(path.join(logosDir, filename), img.buf);
        uni.logoUrl = `/logos/${filename}`;
        fromLegacy++;
        return;
      }
    }

    // 2. Try Wikidata / Wikimedia Commons official university seal/logo!
    const wdUrl = await fetchWikidataLogoUrl(uni.name.en);
    if (wdUrl) {
      const img = await downloadImage(wdUrl);
      if (img) {
        const filename = `${uni.slug}.${img.ext}`;
        fs.writeFileSync(path.join(logosDir, filename), img.buf);
        uni.logoUrl = `/logos/${filename}`;
        fromWikidata++;
        return;
      }
    }

    // 3. Fallback: High-res 128px official domain icon via Google Favicon service
    const host = getWebsiteHost(uni.website);
    if (host) {
      const favUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
      const img = await downloadImage(favUrl);
      if (img) {
        const filename = `${uni.slug}.${img.ext}`;
        fs.writeFileSync(path.join(logosDir, filename), img.buf);
        uni.logoUrl = `/logos/${filename}`;
        fromFavicon++;
        return;
      }
    }

    failed++;
    console.log(`[MISS] ${uni.slug} (${uni.name.ko} / ${uni.name.en})`);
  });

  console.log(`Syncing official logos for ${universities.length} universities (concurrency=6)...`);
  await runPool(tasks, 6);

  fs.writeFileSync(unisPath, JSON.stringify(universities, null, 2), "utf-8");

  console.log(`\n=== LOGO SYNC COMPLETE ===`);
  console.log(`From owner legacy CDN: ${fromLegacy}`);
  console.log(`From Wikidata/Wikimedia official seals: ${fromWikidata}`);
  console.log(`From official domain high-res favicons: ${fromFavicon}`);
  console.log(`Total cached locally in public/logos/: ${fromLegacy + fromWikidata + fromFavicon} / ${universities.length}`);
  console.log(`Fallback monogram only: ${failed}`);
}

main().catch((err) => {
  console.error("[LogoSync] Fatal:", err);
  process.exit(1);
});
