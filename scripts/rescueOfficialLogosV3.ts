import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { UniversityProfile } from "../lib/types";

/**
 * Official University Logo & Banner Rescuer V3 (100% Anti-Photo Gate)
 *
 * 1. Purges all 86 photo-like / portrait / campus-photo logos & 13 wrong-duplicate logos
 *    detected in out/logo-audit.json, PLUS targets all 132 missing-logo universities.
 * 2. Rescues authentic official logos via strict 3-tier hierarchy:
 *      Tier 1: Wikidata P154 (Official Logo) & P94 (Coat of Arms / Seal) via en/ko/ja/zh Wikipedia QIDs
 *      Tier 2: Wikipedia Infobox explicit logo/seal/emblem/로고/교표 parameters ONLY (NEVER generic `image`)
 *      Tier 3: Official university website high-res apple-touch-icon / SVG/PNG logo
 * 3. Every candidate passes a strict Sharp anti-photo gatekeeper (rejects portraits/buildings/tiny favicons).
 * 4. Cleans all 30 bad gallery banners (SVG/GIF logos stretched as campus covers like Karts.gif).
 */

const UNI_PATH = path.join(process.cwd(), "data", "universities.json");
const AUDIT_PATH = path.join(process.cwd(), "out", "logo-audit.json");
const LOGO_DIR = path.join(process.cwd(), "public", "logos");
const UA = "CrossAdmitLogoBot/3.0 (https://www.crossadmit.com; contact@crossadmit.com)";

const BAD_DUP_SLUGS = new Set([
  "hanbat",
  "bnue",
  "dnue",
  "cue-jj",
  "kmou",
  "andong-u",
  "kunsan-u",
  "mmu-kr",
  "knou",
  "vienna",
  "macquarie",
  "yongin-u",
  "u1-kr",
]);

const BAD_FILENAME_RE =
  /(portrait|president|chancellor|rector|founder|campus|building|gate|hall|tower|statue|aerial|street|view|library|quad|courtyard|plaza|flag_of|map|location|locator|commons-logo|wiki|ambox|question_book|people|student|graduation)/i;

const LOGO_BANNER_RE =
  /(\.(svg|gif)(\?|$)|(logo|seal|emblem|coat_of_arms|wordmark|crest|blazon|mark|symbol|flag_of))/i;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url: string, timeoutMs = 8000): Promise<any | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 429) {
        await sleep(1200 + attempt * 1500);
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }
  return null;
}

async function fetchBuffer(url: string, timeoutMs = 9000): Promise<Buffer | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA },
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 429) {
        await sleep(1500 + attempt * 1500);
        continue;
      }
      if (!res.ok) return null;
      const ct = res.headers.get("content-type") || "";
      if (!/image|svg|octet-stream/i.test(ct)) return null;
      const arr = await res.arrayBuffer();
      if (arr.byteLength < 250 || arr.byteLength > 8_000_000) return null;
      return Buffer.from(arr);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Resolve a Wikimedia Commons filename to a 320px rendered PNG buffer URL
 */
async function resolveCommonsThumbUrl(filename: string, preferredHost?: string): Promise<string | null> {
  const clean = filename.replace(/^(File|Image|파일|그림|画像):/i, "").trim().replace(/ /g, "_");
  if (!clean || BAD_FILENAME_RE.test(clean)) return null;

  const hosts = Array.from(
    new Set(["commons.wikimedia.org", ...(preferredHost ? [preferredHost] : []), "en.wikipedia.org"])
  );
  for (const host of hosts) {
    const api = `https://${host}/w/api.php?action=query&titles=File:${encodeURIComponent(
      clean
    )}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=320&format=json`;
    const j = await fetchJson(api, 7000);
    const pages = j?.query?.pages;
    if (!pages) continue;
    for (const p of Object.values(pages) as any[]) {
      const ii = p?.imageinfo?.[0];
      if (!ii) continue;
      const thumb = ii.thumburl || ii.url;
      if (thumb) return thumb;
    }
  }
  return null;
}

/**
 * Search Wikipedia for exact university article title + Wikidata QID + Infobox wikitext
 */
async function lookupWikiLogoCandidates(u: UniversityProfile): Promise<string[]> {
  const candidates: string[] = [];
  const seenFile = new Set<string>();

  const pushFile = (f?: string | null) => {
    if (!f) return;
    const clean = f
      .replace(/\[\[(?:File|Image|파일|그림):([^|\]]+).*/i, "$1")
      .replace(/^(File|Image|파일|그림):/i, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (!clean || clean.length < 4 || clean.length > 160) return;
    if (BAD_FILENAME_RE.test(clean)) return;
    if (!/\.(svg|png|jpe?g|webp|gif)$/i.test(clean)) return;
    const key = clean.toLowerCase();
    if (!seenFile.has(key)) {
      seenFile.add(key);
      candidates.push(clean);
    }
  };

  const wikiQueries: Array<{ lang: string; q: string }> = [];
  if (u.region === "KR") {
    wikiQueries.push({ lang: "ko", q: u.name.ko.replace(/\([^)]*\)/g, "").trim() });
    wikiQueries.push({ lang: "en", q: u.name.en });
  } else if (u.region === "JP") {
    if (u.name.ja) wikiQueries.push({ lang: "ja", q: u.name.ja });
    wikiQueries.push({ lang: "en", q: u.name.en });
  } else if (u.region === "CN") {
    if (u.name.zh) wikiQueries.push({ lang: "zh", q: u.name.zh });
    wikiQueries.push({ lang: "en", q: u.name.en });
  } else {
    wikiQueries.push({ lang: "en", q: u.name.en });
  }

  let qid: string | null = null;

  for (const wq of wikiQueries) {
    // 1. Find page via opensearch / search
    const srUrl = `https://${wq.lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      wq.q
    )}&srlimit=1&format=json`;
    const sr = await fetchJson(srUrl, 6000);
    const title: string | undefined = sr?.query?.search?.[0]?.title;
    if (!title) continue;

    // 2. Fetch pageprops (wikibase_item) + infobox wikitext section 0
    const infoUrl = `https://${wq.lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      title
    )}&prop=pageprops|revisions&ppprop=wikibase_item&rvprop=content&rvsection=0&rvslots=main&format=json`;
    const info = await fetchJson(infoUrl, 7000);
    const pages = info?.query?.pages;
    if (!pages) continue;
    const page = Object.values(pages)[0] as any;
    if (!qid && page?.pageprops?.wikibase_item) {
      qid = page.pageprops.wikibase_item;
    }

    const wikitext: string = page?.revisions?.[0]?.slots?.main?.["*"] || "";
    if (wikitext) {
      // Strictly parse ONLY logo / seal / emblem / 로고 / 교표 / 엠블럼 / 校章 parameters!
      const paramPatterns = [
        /\|\s*(?:image_seal|seal|logo|logo_image|emblem|coat_of_arms|crest|로고|교표|상징|엠블럼|휘장|校章|ロゴ)\s*=\s*([^\n\r}]+)/gi,
      ];
      for (const re of paramPatterns) {
        let m: RegExpExecArray | null;
        while ((m = re.exec(wikitext)) !== null) {
          pushFile(m[1]);
        }
      }
    }
  }

  // Tier 1 (Highest Priority): Wikidata P154 (logo image) & P94 (coat of arms)
  if (qid) {
    const wd = await fetchJson(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`, 7000);
    const claims = wd?.entities?.[qid]?.claims;
    const wdFiles: string[] = [];
    for (const prop of ["P154", "P94"]) {
      for (const claim of claims?.[prop] || []) {
        const val = claim?.mainsnak?.datavalue?.value;
        if (typeof val === "string" && !BAD_FILENAME_RE.test(val)) {
          wdFiles.push(val);
        }
      }
    }
    // Prepend Wikidata P154/P94 candidates ahead of infobox ones
    for (const wf of wdFiles.reverse()) {
      const key = wf.toLowerCase();
      if (!seenFile.has(key)) {
        seenFile.add(key);
        candidates.unshift(wf);
      }
    }
  }

  return candidates.slice(0, 5);
}

/**
 * Tier 3: Fetch high-res apple-touch-icon or SVG/PNG logo directly from official website
 */
async function lookupOfficialWebsiteIcon(website?: string): Promise<string[]> {
  if (!website || !/^https?:\/\//i.test(website)) return [];
  try {
    const res = await fetch(website, {
      headers: { "User-Agent": UA },
      redirect: "follow",
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const base = res.url || website;
    const urls: string[] = [];
    const seen = new Set<string>();
    const add = (href: string) => {
      try {
        const abs = new URL(href, base).toString();
        if (!seen.has(abs) && !/favicon\.ico$/i.test(abs)) {
          seen.add(abs);
          urls.push(abs);
        }
      } catch {}
    };

    // apple-touch-icon (almost always 180x180 clean crisp emblem!)
    const linkRe = /<link\b[^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = linkRe.exec(html)) !== null) {
      const tag = m[0];
      if (/rel=["'][^"']*apple-touch-icon/i.test(tag)) {
        const hm = tag.match(/href=["']([^"']+)["']/i);
        if (hm?.[1]) add(hm[1]);
      }
    }
    // <link rel="icon" ... .png / .svg>
    linkRe.lastIndex = 0;
    while ((m = linkRe.exec(html)) !== null) {
      const tag = m[0];
      if (/rel=["'][^"']*(?:shortcut )?icon["']/i.test(tag)) {
        const hm = tag.match(/href=["']([^"']+\.(?:png|svg|webp)[^"']*)["']/i);
        if (hm?.[1]) add(hm[1]);
      }
    }
    // Also check header <img ... src="...logo|emblem|symbol|mark|ci|ui...(png|svg)">
    const imgRe = /<img\b[^>]*>/gi;
    while ((m = imgRe.exec(html)) !== null) {
      const tag = m[0];
      const sm = tag.match(/src=["']([^"']+\.(?:png|svg|webp)[^"']*)["']/i);
      if (sm?.[1] && /(logo|emblem|symbol|mark|crest|seal|ci_|_ci|ui_|h1_logo|top_logo)/i.test(tag) && !/(white|footer|sns|insta|youtube|facebook|kakao|naver|blog)/i.test(tag)) {
        add(sm[1]);
      }
    }
    return urls.slice(0, 6);
  } catch {
    return [];
  }
}

/**
 * Strict Sharp Anti-Photo Gatekeeper & Clean 320px PNG Normalizer
 */
async function validateAndNormalizeLogo(buf: Buffer): Promise<Buffer | null> {
  try {
    const img = sharp(buf, { density: 240 });
    const meta = await img.metadata();
    const w = meta.width || 0;
    const h = meta.height || 0;
    if (w < 36 || h < 24) return null;
    const aspect = w / h;
    if (aspect > 7.5 || aspect < 0.25) return null;

    const stats = await sharp(buf, { density: 240 }).stats();
    const entropy = stats.entropy || 0;

    const { data, info } = await sharp(buf, { density: 240 })
      .resize(48, 48, { fit: "fill" })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    let transparentPx = 0;
    let whiteBorder = 0;
    let borderTotal = 0;
    let flatColorBorder = 0;
    const c0r = data[0],
      c0g = data[1],
      c0b = data[2],
      c0a = data[3];

    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * 4;
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2],
          a = data[i + 3];
        if (a < 200) transparentPx++;
        if (x === 0 || y === 0 || x === info.width - 1 || y === info.height - 1) {
          borderTotal++;
          if (a < 200 || (r > 238 && g > 238 && b > 238)) whiteBorder++;
          if (
            Math.abs(r - c0r) < 18 &&
            Math.abs(g - c0g) < 18 &&
            Math.abs(b - c0b) < 18 &&
            Math.abs(a - c0a) < 30
          ) {
            flatColorBorder++;
          }
        }
      }
    }

    const alphaPct = transparentPx / (info.width * info.height);
    const whiteBorderPct = whiteBorder / borderTotal;
    const flatBorderPct = flatColorBorder / borderTotal;

    // STRICT ANTI-PHOTO GATE: reject photographic portraits, campus buildings, textured scenes!
    if (alphaPct < 0.02 && whiteBorderPct < 0.45 && flatBorderPct < 0.55 && entropy > 5.8) {
      return null;
    }
    if (alphaPct < 0.01 && whiteBorderPct < 0.22 && flatBorderPct < 0.38 && entropy > 5.3) {
      return null;
    }

    // Normalize cleanly to max 320x320 PNG
    const outPng = await sharp(buf, { density: 240 })
      .resize(320, 320, { fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 9 })
      .toBuffer();
    return outPng;
  } catch {
    return null;
  }
}

async function runPool<T>(items: T[], concurrency: number, worker: (item: T) => Promise<void>) {
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const cur = idx++;
      await worker(items[cur]);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => next()));
}

async function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNI_PATH, "utf8"));
  const audit = JSON.parse(fs.readFileSync(AUDIT_PATH, "utf8")) as {
    suspects: Array<{ slug: string; reason: string }>;
    badBanners: Array<{ slug: string; url: string }>;
  };

  // 1. Clean all 30 bad logo/SVG/GIF banners in u.gallery so NO stretched logos appear as campus covers!
  let cleanedBanners = 0;
  for (const u of unis) {
    if (!Array.isArray(u.gallery)) continue;
    const before = u.gallery.length;
    u.gallery = u.gallery.filter((g) => !g.imageUrl || !LOGO_BANNER_RE.test(g.imageUrl));
    cleanedBanners += before - u.gallery.length;
  }
  console.log(`[LogoRescueV3] Cleaned ${cleanedBanners} logo/SVG/GIF stretched gallery banners!`);

  // 2. Build strict list of schools needing logo purge + official rescue
  const badPhotoSlugs = new Set(
    audit.suspects.filter((s) => s.reason.includes("photo") || s.reason.includes("corrupt") || s.reason.includes("tiny")).map((s) => s.slug)
  );
  const targets: UniversityProfile[] = [];
  let purgedCount = 0;

  const missingOnly = process.argv.includes("--missing-only");
  for (const u of unis) {
    const needsPurge = !missingOnly && (badPhotoSlugs.has(u.slug) || BAD_DUP_SLUGS.has(u.slug));
    const isMissing = !u.logoUrl;
    if (needsPurge) {
      // Remove bad local file so it can NEVER be served again
      if (u.logoUrl && u.logoUrl.startsWith("/logos/")) {
        const fp = path.join(process.cwd(), "public", u.logoUrl);
        if (fs.existsSync(fp)) {
          try {
            fs.unlinkSync(fp);
          } catch {}
        }
      }
      u.logoUrl = undefined;
      purgedCount++;
      targets.push(u);
    } else if (isMissing) {
      targets.push(u);
    }
  }

  // Sort targets: Korean & high-yield global flagships first
  targets.sort((a, b) => {
    const aPrio = a.region === "KR" ? 1 : 0;
    const bPrio = b.region === "KR" ? 1 : 0;
    if (aPrio !== bPrio) return bPrio - aPrio;
    return (b.yieldRate || 0) - (a.yieldRate || 0);
  });

  console.log(
    `[LogoRescueV3] Purged ${purgedCount} bad/photo/duplicate logos. Rescuing official logos for ${targets.length} schools...`
  );

  let rescuedWiki = 0;
  let rescuedWeb = 0;
  let cleanFallback = 0;
  let processed = 0;
  const rescuedSlugs: string[] = [];

  await runPool(targets, 3, async (u) => {
    await sleep(120);
    let savedBuf: Buffer | null = null;
    let source = "";
    const prefHost =
      u.region === "KR" ? "ko.wikipedia.org" : u.region === "JP" ? "ja.wikipedia.org" : u.region === "CN" ? "zh.wikipedia.org" : undefined;

    // Tier 1 & 2: Wikidata P154/P94 + Wikipedia Infobox explicit logo/seal params
    const wikiFiles = await lookupWikiLogoCandidates(u);
    for (const wf of wikiFiles) {
      const thumbUrl = await resolveCommonsThumbUrl(wf, prefHost);
      if (!thumbUrl) continue;
      const raw = await fetchBuffer(thumbUrl);
      if (!raw) continue;
      const valid = await validateAndNormalizeLogo(raw);
      if (valid) {
        savedBuf = valid;
        source = "wiki";
        break;
      }
    }

    // Tier 3: Official website apple-touch-icon / PNG / SVG
    if (!savedBuf && u.website) {
      const webIcons = await lookupOfficialWebsiteIcon(u.website);
      for (const wi of webIcons) {
        const raw = await fetchBuffer(wi);
        if (!raw) continue;
        const valid = await validateAndNormalizeLogo(raw);
        if (valid) {
          savedBuf = valid;
          source = "web";
          break;
        }
      }
    }

    if (savedBuf) {
      const outFile = path.join(LOGO_DIR, `${u.slug}.png`);
      fs.writeFileSync(outFile, savedBuf);
      u.logoUrl = `/logos/${u.slug}.png`;
      rescuedSlugs.push(u.slug);
      if (source === "wiki") rescuedWiki++;
      else rescuedWeb++;
    } else {
      // Leave logoUrl undefined so clean official-color monogram crest renders (ZERO bad photos!)
      u.logoUrl = undefined;
      cleanFallback++;
    }

    processed++;
    if (processed % 30 === 0 || processed === targets.length) {
      console.log(
        `  [LogoRescueV3] ${processed}/${targets.length} -> rescuedWiki=${rescuedWiki}, rescuedWeb=${rescuedWeb}, monogramFallback=${cleanFallback}`
      );
    }
  });

  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2), "utf8");
  fs.writeFileSync("out/rescued-logos.json", JSON.stringify({ rescuedSlugs, rescuedWiki, rescuedWeb, cleanFallback, purgedCount, cleanedBanners }, null, 2));
  console.log(
    `[LogoRescueV3] COMPLETE! Purged=${purgedCount}, Rescued=${rescuedWiki + rescuedWeb} (wiki=${rescuedWiki}, web=${rescuedWeb}), CleanMonogramFallback=${cleanFallback}, CleanedBanners=${cleanedBanners}`
  );
}

main();
