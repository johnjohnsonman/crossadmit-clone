import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { UniversityProfile } from "../lib/types";

/**
 * Global Official University Logo & Crest Harvester + Localizer
 *
 * Targets:
 *  1. Replace broken/tiny/ultra-thin local logos (cmu, nus, ntu-sg, cityu-hk, cha, eth-zurich, epfl, tum, keio, osaka, etc.)
 *  2. Upgrade ALL 893 universities currently using Google s2/favicons to official local Wikimedia Commons seals/crests/logos
 *     via batched Wikipedia + Wikidata (P94 coat of arms / P154 logo) API calls.
 *  3. For any remaining university without a Wikipedia crest, verify its s2/favicons image via sharp:
 *     - If crisp >= 64x64 (real high-res site emblem), localize it to public/logos/<slug>.png
 *     - If 16x16 generic grey globe or broken, unset logoUrl so UniversityEmblem renders a clean color shield.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const UA = "CrossAdmitLogoHarvester/1.0 (https://www.crossadmit.com; contact@crossadmit.com)";

// Known broken/tiny/wide local logos to upgrade with square crests
const FORCE_UPGRADE_SLUGS = new Set([
  "cmu",
  "nus",
  "ntu-sg",
  "cityu-hk",
  "cha",
  "keio",
  "osaka",
  "science-tokyo",
  "hitotsubashi",
  "eth-zurich",
  "epfl",
  "tum",
]);

// Explicit Wikipedia page title overrides for abbreviated / ambiguous names
const WIKI_TITLE_OVERRIDES: Record<string, string> = {
  cmu: "Carnegie Mellon University",
  nus: "National University of Singapore",
  "ntu-sg": "Nanyang Technological University",
  "cityu-hk": "City University of Hong Kong",
  uci: "University of California, Irvine",
  ucsb: "University of California, Santa Barbara",
  "uc-davis": "University of California, Davis",
  ucr: "University of California, Riverside",
  ucsc: "University of California, Santa Cruz",
  "uc-merced": "University of California, Merced",
  "uc-sf": "University of California, San Francisco",
  "umass-amherst": "University of Massachusetts Amherst",
  "penn-state": "Pennsylvania State University",
  "ohio-state": "Ohio State University",
  "uw-madison": "University of Wisconsin–Madison",
  "ut-austin": "University of Texas at Austin",
  "ut-dallas": "University of Texas at Dallas",
  "texas-am": "Texas A&M University",
  washu: "Washington University in St. Louis",
  umd: "University of Maryland, College Park",
  unc: "University of North Carolina at Chapel Hill",
  ncsu: "North Carolina State University",
  umn: "University of Minnesota",
  vt: "Virginia Tech",
  "virginia-tech": "Virginia Tech",
  pitt: "University of Pittsburgh",
  "cu-boulder": "University of Colorado Boulder",
  "stony-brook": "Stony Brook University",
  "case-western": "Case Western Reserve University",
  "notre-dame": "University of Notre Dame",
  indiana: "Indiana University Bloomington",
  rutgers: "Rutgers University",
  smu: "Southern Methodist University",
  "smu-sg": "Singapore Management University",
  "tu-delft": "Delft University of Technology",
  "eth-zurich": "ETH Zurich",
  epfl: "École Polytechnique Fédérale de Lausanne",
  tum: "Technical University of Munich",
  rwth: "RWTH Aachen University",
  lmu: "Ludwig Maximilian University of Munich",
  "hec-paris": "HEC Paris",
  insead: "INSEAD",
  lbs: "London Business School",
  "st-andrews": "University of St Andrews",
  "cal-poly-slo": "California Polytechnic State University, San Luis Obispo",
  "science-tokyo": "Institute of Science Tokyo",
  rit: "Rochester Institute of Technology",
  scad: "Savannah College of Art and Design",
  "iit-bombay": "IIT Bombay",
  "iit-delhi": "IIT Delhi",
  "iit-madras": "IIT Madras",
  "iit-kanpur": "IIT Kanpur",
  "iit-kharagpur": "IIT Kharagpur",
  "iit-roorkee": "IIT Roorkee",
  "bits-pilani": "BITS Pilani",
  "iim-ahmedabad": "Indian Institute of Management Ahmedabad",
  "iim-bangalore": "Indian Institute of Management Bangalore",
  "iim-calcutta": "Indian Institute of Management Calcutta",
  uq: "University of Queensland",
  unsw: "University of New South Wales",
  anu: "Australian National University",
  sfu: "Simon Fraser University",
  queens: "Queen's University at Kingston",
  western: "University of Western Ontario",
  ottawa: "University of Ottawa",
  alberta: "University of Alberta",
  mcmaster: "McMaster University",
  "yonsei-mirae": "Yonsei University",
};

const BAD_FILENAME_RX =
  /commons-logo|wikidata|wikipedia|wikiversity|flag_of|location_map|map_of|locator|blank_map|ambox|edit-clear|question_book|padlock|crystal_clear|nuvola|disambig|icon_info|symbol_question|folder_hexagonal|speaker_icon|red_pog|blue_pog|oojs_ui|wikimedia|increase2|decrease2|steady2|star_full|campus|building|hall|library|aerial|statue|gate|entrance|tower|facade|pano|panorama|stadium|quad|portrait|president|chancellor/i;

const GOOD_LOGO_RX =
  /(?:seal|coat[_\s-]?of[_\s-]?arms|crest|arms|emblem|shield|insignia|monogram|logo|wordmark|mark|badge)/i;

function scoreCandidateFilename(fn: string): number {
  if (BAD_FILENAME_RX.test(fn)) return -100;
  if (!/\.(svg|png|jpe?g|webp)$/i.test(fn)) return -100;
  const low = fn.toLowerCase();
  if (!GOOD_LOGO_RX.test(low)) return -50;
  let score = 10;
  if (/seal|coat[_\s-]?of[_\s-]?arms|crest|shield|emblem|arms|insignia/.test(low)) score += 40;
  if (/wordmark|horizontal|banner|full_logo/.test(low)) score -= 25;
  if (/\.svg$/i.test(low)) score += 15;
  if (/\.png$/i.test(low)) score += 8;
  if (/white|reverse|monochrome_white/.test(low)) score -= 35; // invisible on white badge!
  return score;
}

async function fetchJsonWithRetry(url: string, retries = 4): Promise<any | null> {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 429 || res.status >= 500) {
        await sleep(3000 * (i + 1));
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      await sleep(2500 * (i + 1));
    }
  }
  return null;
}

async function downloadAndValidateLogo(
  url: string,
  outPath: string,
  allowWide = false
): Promise<{ ok: boolean; w?: number; h?: number; reason?: string }> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(25000),
      });
      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("retry-after") || 5);
        await sleep(Math.min(20000, Math.max(3000, retryAfter * 1000)));
        continue;
      }
      if (res.status >= 500) {
        await sleep(2500 * (attempt + 1));
        continue;
      }
      if (!res.ok) return { ok: false, reason: `HTTP ${res.status}` };
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 350) return { ok: false, reason: "too_small" };
      if (/<!doctype|<html/i.test(buf.slice(0, 80).toString("utf8"))) {
        return { ok: false, reason: "html_body" };
      }

      const meta = await sharp(buf).metadata();
      const w = meta.width || 0;
      const h = meta.height || 0;
      if (w < 44 || h < 44) return { ok: false, reason: `tiny_${w}x${h}` };
      const ratio = Math.max(w / h, h / w);
      const maxRatio = allowWide ? 3.2 : 2.35;
      if (ratio > maxRatio) return { ok: false, reason: `aspect_${ratio.toFixed(2)}` };

      // Check image isn't pure solid white/transparent (invisible logo on white bg!)
      const stats = await sharp(buf)
        .ensureAlpha()
        .resize(48, 48, { fit: "inside" })
        .raw()
        .toBuffer({ resolveWithObject: true });
      const data = stats.data;
      let visibleNonWhitePixels = 0;
      const totalPx = stats.info.width * stats.info.height;
      for (let p = 0; p < data.length; p += 4) {
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const a = data[p + 3];
        if (a > 30 && (r < 242 || g < 242 || b < 242)) {
          visibleNonWhitePixels++;
        }
      }
      if (visibleNonWhitePixels / Math.max(1, totalPx) < 0.015) {
        return { ok: false, reason: "mostly_white_or_blank" };
      }

      // Normalize to crisp <= 256px PNG
      await sharp(buf)
        .resize(256, 256, { fit: "inside", withoutEnlargement: true })
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toFile(outPath);

      const finalMeta = await sharp(outPath).metadata();
      return { ok: true, w: finalMeta.width, h: finalMeta.height };
    } catch (e) {
      if (attempt === 3) {
        return { ok: false, reason: e instanceof Error ? e.message.slice(0, 40) : "err" };
      }
      await sleep(2000 * (attempt + 1));
    }
  }
  return { ok: false, reason: "exhausted" };
}

async function resolveWikiLogoCandidates(
  batch: UniversityProfile[]
): Promise<Map<string, string[]>> {
  // Returns slug -> ordered list of Wikimedia Commons File: names (best first)
  const titleToSlugs = new Map<string, string[]>();
  const titles: string[] = [];
  for (const u of batch) {
    const title = (WIKI_TITLE_OVERRIDES[u.slug] || u.name.en).trim();
    if (!titleToSlugs.has(title.toLowerCase())) {
      titleToSlugs.set(title.toLowerCase(), []);
      titles.push(title);
    }
    titleToSlugs.get(title.toLowerCase())!.push(u.slug);
  }

  const out = new Map<string, string[]>();
  const qidToSlugs = new Map<string, string[]>();

  const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    titles.join("|")
  )}&redirects=1&prop=pageprops|images&imlimit=30&format=json`;
  const json = await fetchJsonWithRetry(url);
  if (!json?.query) return out;

  // Map normalized & redirected titles back to original requested titles
  const normMap = new Map<string, string>();
  for (const n of json.query.normalized || []) {
    normMap.set(n.to.toLowerCase(), n.from.toLowerCase());
  }
  const redirMap = new Map<string, string>();
  for (const r of json.query.redirects || []) {
    const src = normMap.get(r.from.toLowerCase()) || r.from.toLowerCase();
    redirMap.set(r.to.toLowerCase(), src);
  }

  const pages = Object.values(json.query.pages || {}) as any[];
  for (const p of pages) {
    if (!p?.title || p.missing !== undefined) continue;
    const tLow = p.title.toLowerCase();
    const origKey =
      titleToSlugs.has(tLow)
        ? tLow
        : redirMap.get(tLow) || normMap.get(tLow) || tLow;
    const slugs = titleToSlugs.get(origKey);
    if (!slugs) continue;

    const qid = p.pageprops?.wikibase_item;
    if (qid) {
      if (!qidToSlugs.has(qid)) qidToSlugs.set(qid, []);
      qidToSlugs.get(qid)!.push(...slugs);
    }

    const imgs: string[] = (p.images || [])
      .map((im: any) => String(im.title || ""))
      .filter((fn: string) => scoreCandidateFilename(fn) > 0)
      .sort((a: string, b: string) => scoreCandidateFilename(b) - scoreCandidateFilename(a));

    for (const s of slugs) {
      out.set(s, [...(out.get(s) || []), ...imgs]);
    }
  }

  // Batch fetch Wikidata P94 (coat of arms) & P154 (logo image) — highest precision!
  const qids = Array.from(qidToSlugs.keys());
  if (qids.length > 0) {
    const wdUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      qids.join("|")
    )}&props=claims&format=json`;
    const wdJson = await fetchJsonWithRetry(wdUrl);
    if (wdJson?.entities) {
      for (const [qid, ent] of Object.entries<any>(wdJson.entities)) {
        const claims = ent?.claims || {};
        const preferred: string[] = [];
        // P94 = coat of arms (crest/seal), P154 = logo image, P41 = flag/banner (skip)
        for (const prop of ["P94", "P154"]) {
          for (const c of claims[prop] || []) {
            const val = c?.mainsnak?.datavalue?.value;
            if (typeof val === "string" && val.length > 3) {
              preferred.push(`File:${val}`);
            }
          }
        }
        if (preferred.length > 0) {
          for (const s of qidToSlugs.get(qid) || []) {
            const existing = out.get(s) || [];
            out.set(s, Array.from(new Set([...preferred, ...existing])));
          }
        }
      }
    }
  }

  return out;
}

async function resolveCommonsThumbUrls(files: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const unique = Array.from(new Set(files));
  for (let i = 0; i < unique.length; i += 40) {
    const chunk = unique.slice(i, i + 40);
    // Try English Wikipedia first (handles BOTH local enwiki fair-use seals AND Commons files!)
    const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      chunk.join("|")
    )}&prop=imageinfo&iiprop=url|size&iiurlwidth=256&format=json`;
    const json = await fetchJsonWithRetry(url);
    if (json?.query?.pages) {
      const normBack = new Map<string, string>();
      for (const n of json.query.normalized || []) normBack.set(n.to, n.from);
      for (const p of Object.values<any>(json.query.pages)) {
        const info = p?.imageinfo?.[0];
        const thumb = info?.thumburl || info?.url;
        if (thumb && p?.title) {
          result.set(p.title, thumb);
          const orig = normBack.get(p.title);
          if (orig) result.set(orig, thumb);
        }
      }
    }
    await sleep(250);
  }
  return result;
}

async function main() {
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");
  const logoDir = path.join(process.cwd(), "public", "logos");
  fs.mkdirSync(logoDir, { recursive: true });

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf-8"));
  const adms: any[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const admCounts = new Map<string, number>();
  for (const a of adms) {
    if (a.universitySlug) {
      admCounts.set(a.universitySlug, (admCounts.get(a.universitySlug) || 0) + 1);
    }
  }

  // Select all targets: forced upgrades + any uni not yet localized to /logos/
  const targets = unis
    .filter((u) => FORCE_UPGRADE_SLUGS.has(u.slug) || !u.logoUrl?.startsWith("/logos/"))
    .sort((a, b) => {
      const fa = FORCE_UPGRADE_SLUGS.has(a.slug) ? 100000 : 0;
      const fb = FORCE_UPGRADE_SLUGS.has(b.slug) ? 100000 : 0;
      const ca = admCounts.get(a.slug) || 0;
      const cb = admCounts.get(b.slug) || 0;
      if (fb + cb !== fa + ca) return fb + cb - (fa + ca);
      return (b.members || 0) - (a.members || 0);
    });

  console.log(`[LogoHarvest] Total targets to upgrade/localize: ${targets.length}`);

  // Stage 1: Batch query Wikipedia + Wikidata (50 unis per batch!)
  const slugCandidates = new Map<string, string[]>();
  for (let i = 0; i < targets.length; i += 45) {
    const batch = targets.slice(i, i + 45);
    const res = await resolveWikiLogoCandidates(batch);
    for (const [slug, files] of res.entries()) {
      slugCandidates.set(slug, files.slice(0, 4));
    }
    if ((i / 45) % 4 === 0) {
      console.log(`  [WikiScan] ${Math.min(i + 45, targets.length)}/${targets.length} scanned, found candidates=${slugCandidates.size}`);
    }
    await sleep(300);
  }

  // Stage 2: Resolve all candidate File: names -> 256px thumb URLs
  const allFiles: string[] = [];
  for (const files of slugCandidates.values()) {
    allFiles.push(...files.slice(0, 3));
  }
  console.log(`[LogoHarvest] Resolving thumb URLs for ${allFiles.length} candidate files across ${slugCandidates.size} unis...`);
  const fileToThumb = await resolveCommonsThumbUrls(allFiles);
  console.log(`[LogoHarvest] Resolved ${fileToThumb.size} official thumb URLs!`);

  // Stage 3: Download & verify official logos locally (polite concurrency=4)
  let upgradedFromWiki = 0;
  let upgradedFromHighResFavicon = 0;
  let clearedBrokenFavicon = 0;
  let keptExistingLocal = 0;
  const byRegionUpgraded: Record<string, number> = {};

  for (let i = 0; i < targets.length; i++) {
    const u = targets[i];
    const outFile = `${u.slug}.png`;
    const outPath = path.join(logoDir, outFile);
    const cands = slugCandidates.get(u.slug) || [];

    let success = false;
    // Try square-preferred first, then allow up to 3.2 aspect ratio
    for (const allowWide of [false, true]) {
      if (success) break;
      for (const fn of cands.slice(0, 3)) {
        const thumb = fileToThumb.get(fn);
        if (!thumb) continue;
        const r = await downloadAndValidateLogo(thumb, outPath, allowWide);
        if (r.ok) {
          u.logoUrl = `/logos/${outFile}`;
          upgradedFromWiki++;
          byRegionUpgraded[u.region] = (byRegionUpgraded[u.region] || 0) + 1;
          success = true;
          break;
        }
        await sleep(120);
      }
    }

    // Fallback for unis where Wikipedia had no crest: validate their Google s2 favicon!
    if (!success && !FORCE_UPGRADE_SLUGS.has(u.slug)) {
      const cur = (u.logoUrl || "").trim();
      if (cur.startsWith("https://www.google.com/s2/favicons")) {
        const r = await downloadAndValidateLogo(cur, outPath, false);
        if (r.ok && (r.w || 0) >= 64 && (r.h || 0) >= 64) {
          u.logoUrl = `/logos/${outFile}`;
          upgradedFromHighResFavicon++;
          byRegionUpgraded[u.region] = (byRegionUpgraded[u.region] || 0) + 1;
          success = true;
        } else {
          // 16x16 generic grey globe or broken -> clear so UniversityEmblem renders crisp color shield!
          u.logoUrl = undefined;
          clearedBrokenFavicon++;
        }
      }
    } else if (!success && FORCE_UPGRADE_SLUGS.has(u.slug)) {
      keptExistingLocal++;
    }

    if ((i + 1) % 60 === 0 || i === targets.length - 1) {
      fs.writeFileSync(uniPath, JSON.stringify(unis, null, 2) + "\n", "utf-8");
      console.log(
        `[LogoHarvest ${i + 1}/${targets.length}] wiki=${upgradedFromWiki}, highResFavicon=${upgradedFromHighResFavicon}, clearedGreyGlobe=${clearedBrokenFavicon}`
      );
    }
    await sleep(110);
  }

  fs.writeFileSync(uniPath, JSON.stringify(unis, null, 2) + "\n", "utf-8");

  const finalLocal = unis.filter((u) => u.logoUrl?.startsWith("/logos/")).length;
  const finalShield = unis.filter((u) => !u.logoUrl).length;
  const finalRemote = unis.filter((u) => u.logoUrl && !u.logoUrl.startsWith("/logos/")).length;

  console.log(
    JSON.stringify(
      {
        status: "ok",
        totalUniversities: unis.length,
        upgradedFromWiki,
        upgradedFromHighResFavicon,
        clearedBrokenFavicon,
        keptExistingLocal,
        finalLocal,
        finalShield,
        finalRemote,
        byRegionUpgraded,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestOfficialLogosGlobal] Fatal:", err);
  process.exit(1);
});
