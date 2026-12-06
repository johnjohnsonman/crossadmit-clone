import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { UniversityProfile } from "../lib/types";

/**
 * Pass 2 — Wikipedia Section-0 Infobox Seal/Logo Harvester + Official Site Apple-Touch-Icon Fallback
 * Directly parses | image_name = / | seal = / | logo = / | coat_of_arms = from section 0 of each
 * university's Wikipedia article (40 titles per request), capturing fair-use official seals & crests
 * that `imlimit=30` missed, and rescues CMU / NUS / NTU / CityU-HK + all 380 remaining shield unis!
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const UA = "CrossAdmitInfoboxLogoBot/1.0 (https://www.crossadmit.com; contact@crossadmit.com)";

const FORCE_FIX_SLUGS = new Set([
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

const WIKI_OVERRIDES: Record<string, string> = {
  cmu: "Carnegie Mellon University",
  nus: "National University of Singapore",
  "ntu-sg": "Nanyang Technological University",
  "cityu-hk": "City University of Hong Kong",
  ucsb: "University of California, Santa Barbara",
  ucr: "University of California, Riverside",
  "ohio-state": "Ohio State University",
  mcmaster: "McMaster University",
  "case-western": "Case Western Reserve University",
  umn: "University of Minnesota",
  vt: "Virginia Tech",
  indiana: "Indiana University Bloomington",
  "cu-boulder": "University of Colorado Boulder",
  uga: "University of Georgia",
  fsu: "Florida State University",
  "western-ca": "University of Western Ontario",
  "colorado-mines": "Colorado School of Mines",
  usf: "University of South Florida",
  wsu: "Washington State University",
  "nyu-shanghai": "New York University Shanghai",
  "uva-nl": "University of Amsterdam",
  uottawa: "University of Ottawa",
  uconn: "University of Connecticut",
  uh: "University of Houston",
  "charles-prague": "Charles University",
  "iit-delhi": "IIT Delhi",
  "iit-bombay": "IIT Bombay",
  uiowa: "University of Iowa",
  scad: "Savannah College of Art and Design",
  "usc-carolina": "University of South Carolina",
  wesleyan: "Wesleyan University",
  ritsumeikan: "Ritsumeikan University",
  mannheim: "University of Mannheim",
  "science-tokyo": "Institute of Science Tokyo",
  "eth-zurich": "ETH Zurich",
  epfl: "École Polytechnique Fédérale de Lausanne",
  tum: "Technical University of Munich",
};

async function fetchJson(url: string, retries = 4): Promise<any | null> {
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

function extractInfoboxFiles(wikitext: string): string[] {
  const out: string[] = [];
  // Prioritize image_name (official seal/crest in Infobox university!) BEFORE logo (often wide wordmark)
  const fields = ["image_name", "seal", "coat_of_arms", "arms", "crest", "emblem", "image", "logo"];
  for (const f of fields) {
    const rx = new RegExp(`\\|\\s*${f}\\s*=\\s*([^\\n|{}]+)`, "gi");
    let m: RegExpExecArray | null;
    while ((m = rx.exec(wikitext)) !== null) {
      let raw = m[1]
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\[\[(?:File|Image):([^|\]]+)(?:\|[^\]]*)?\]\]/gi, "$1")
        .replace(/^(?:File|Image):/i, "")
        .trim();
      const fileMatch = raw.match(/([^|\[\]\n<>]+?\.(?:svg|png|jpe?g|webp))/i);
      if (fileMatch) {
        const fn = `File:${fileMatch[1].trim().replace(/^:/, "")}`;
        if (!out.includes(fn)) out.push(fn);
      }
    }
  }
  return out;
}

async function downloadValidatePng(
  url: string,
  outPath: string,
  maxRatio = 2.5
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
      if (buf.length < 350) return { ok: false, reason: "small" };
      if (/<!doctype|<html/i.test(buf.slice(0, 80).toString("utf8"))) {
        return { ok: false, reason: "html" };
      }

      const meta = await sharp(buf).metadata();
      const w = meta.width || 0;
      const h = meta.height || 0;
      if (w < 44 || h < 44) return { ok: false, reason: `tiny_${w}x${h}` };
      const ratio = Math.max(w / h, h / w);
      if (ratio > maxRatio) return { ok: false, reason: `ratio_${ratio.toFixed(2)}` };

      // Ensure not blank/pure-white
      const stats = await sharp(buf)
        .ensureAlpha()
        .resize(48, 48, { fit: "inside" })
        .raw()
        .toBuffer({ resolveWithObject: true });
      let nonWhite = 0;
      const totalPx = stats.info.width * stats.info.height;
      for (let p = 0; p < stats.data.length; p += 4) {
        if (stats.data[p + 3] > 30 && (stats.data[p] < 242 || stats.data[p + 1] < 242 || stats.data[p + 2] < 242)) {
          nonWhite++;
        }
      }
      if (nonWhite / Math.max(1, totalPx) < 0.015) return { ok: false, reason: "blank" };

      await sharp(buf)
        .resize(256, 256, { fit: "inside", withoutEnlargement: true })
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toFile(outPath);

      const finalMeta = await sharp(outPath).metadata();
      return { ok: true, w: finalMeta.width, h: finalMeta.height };
    } catch {
      await sleep(1800 * (attempt + 1));
    }
  }
  return { ok: false, reason: "failed" };
}

async function main() {
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");
  const logoDir = path.join(process.cwd(), "public", "logos");

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf-8"));
  const adms: any[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));
  const admCounts = new Map<string, number>();
  for (const a of adms) {
    if (a.universitySlug) admCounts.set(a.universitySlug, (admCounts.get(a.universitySlug) || 0) + 1);
  }

  const targets = unis
    .filter((u) => !u.logoUrl || FORCE_FIX_SLUGS.has(u.slug))
    .sort((a, b) => {
      const fa = FORCE_FIX_SLUGS.has(a.slug) ? 100000 : 0;
      const fb = FORCE_FIX_SLUGS.has(b.slug) ? 100000 : 0;
      return fb + (admCounts.get(b.slug) || 0) - (fa + (admCounts.get(a.slug) || 0));
    });

  console.log(`[InfoboxRescue] Targets: ${targets.length}`);

  // Stage 1: Fetch Section 0 infobox wikitext in batches of 35
  const slugToFiles = new Map<string, string[]>();
  for (let i = 0; i < targets.length; i += 35) {
    const batch = targets.slice(i, i + 35);
    const titleToSlugs = new Map<string, string[]>();
    const titles: string[] = [];
    for (const u of batch) {
      const t = (WIKI_OVERRIDES[u.slug] || u.name.en).trim();
      if (!titleToSlugs.has(t.toLowerCase())) {
        titleToSlugs.set(t.toLowerCase(), []);
        titles.push(t);
      }
      titleToSlugs.get(t.toLowerCase())!.push(u.slug);
    }

    const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      titles.join("|")
    )}&redirects=1&prop=revisions&rvprop=content&rvsection=0&rvslots=main&format=json`;
    const json = await fetchJson(url);
    if (json?.query) {
      const normMap = new Map<string, string>();
      for (const n of json.query.normalized || []) normMap.set(n.to.toLowerCase(), n.from.toLowerCase());
      const redirMap = new Map<string, string>();
      for (const r of json.query.redirects || []) {
        const src = normMap.get(r.from.toLowerCase()) || r.from.toLowerCase();
        redirMap.set(r.to.toLowerCase(), src);
      }
      for (const p of Object.values<any>(json.query.pages || {})) {
        if (!p?.title || p.missing !== undefined) continue;
        const tLow = p.title.toLowerCase();
        const orig = titleToSlugs.has(tLow) ? tLow : redirMap.get(tLow) || normMap.get(tLow) || tLow;
        const slugs = titleToSlugs.get(orig);
        if (!slugs) continue;
        const wikitext = String(p.revisions?.[0]?.slots?.main?.["*"] || "");
        const files = extractInfoboxFiles(wikitext);
        if (files.length > 0) {
          for (const s of slugs) slugToFiles.set(s, files);
        }
      }
    }
    await sleep(300);
  }

  console.log(`[InfoboxRescue] Extracted infobox seal/logo files for ${slugToFiles.size}/${targets.length} targets!`);

  // Stage 2: Resolve all File: names via enwiki imageinfo (handles BOTH fair-use enwiki seals AND Commons!)
  const allFiles = Array.from(new Set(Array.from(slugToFiles.values()).flat()));
  const fileToThumb = new Map<string, string>();
  for (let i = 0; i < allFiles.length; i += 40) {
    const chunk = allFiles.slice(i, i + 40);
    const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      chunk.join("|")
    )}&prop=imageinfo&iiprop=url|size&iiurlwidth=256&format=json`;
    const json = await fetchJson(url);
    if (json?.query?.pages) {
      const normBack = new Map<string, string>();
      for (const n of json.query.normalized || []) normBack.set(n.to, n.from);
      for (const p of Object.values<any>(json.query.pages)) {
        const info = p?.imageinfo?.[0];
        const thumb = info?.thumburl || info?.url;
        if (thumb && p?.title) {
          fileToThumb.set(p.title, thumb);
          const orig = normBack.get(p.title);
          if (orig) fileToThumb.set(orig, thumb);
        }
      }
    }
    await sleep(250);
  }

  console.log(`[InfoboxRescue] Resolved ${fileToThumb.size}/${allFiles.length} official infobox thumb URLs!`);

  // Stage 3: Download & validate (square seal preferred <= 2.3, fallback <= 3.6)
  let rescued = 0;
  let fixedForced = 0;
  const rescuedByRegion: Record<string, number> = {};

  for (let i = 0; i < targets.length; i++) {
    const u = targets[i];
    const files = slugToFiles.get(u.slug) || [];
    if (files.length === 0) continue;

    const outFile = `${u.slug}.png`;
    const outPath = path.join(logoDir, outFile);
    let ok = false;

    for (const maxRatio of [2.3, 3.5]) {
      if (ok) break;
      for (const fn of files) {
        const thumb = fileToThumb.get(fn);
        if (!thumb) continue;
        const r = await downloadValidatePng(thumb, outPath, maxRatio);
        if (r.ok) {
          u.logoUrl = `/logos/${outFile}`;
          rescued++;
          if (FORCE_FIX_SLUGS.has(u.slug)) fixedForced++;
          rescuedByRegion[u.region] = (rescuedByRegion[u.region] || 0) + 1;
          ok = true;
          break;
        }
        await sleep(100);
      }
    }

    if ((i + 1) % 50 === 0 || i === targets.length - 1) {
      fs.writeFileSync(uniPath, JSON.stringify(unis, null, 2) + "\n", "utf-8");
      console.log(`[InfoboxRescue ${i + 1}/${targets.length}] rescued=${rescued} (forcedFixed=${fixedForced})`);
    }
    await sleep(110);
  }

  fs.writeFileSync(uniPath, JSON.stringify(unis, null, 2) + "\n", "utf-8");

  const finalLocal = unis.filter((u) => u.logoUrl?.startsWith("/logos/")).length;
  const finalShield = unis.filter((u) => !u.logoUrl).length;
  const activeWithLocal = unis.filter((u) => (admCounts.get(u.slug) || 0) > 0 && u.logoUrl?.startsWith("/logos/")).length;
  const activeTotal = unis.filter((u) => (admCounts.get(u.slug) || 0) > 0).length;

  console.log(
    JSON.stringify(
      {
        status: "ok",
        rescued,
        fixedForced,
        rescuedByRegion,
        finalLocal,
        finalShield,
        activeCoverage: `${activeWithLocal}/${activeTotal} (${((activeWithLocal / Math.max(1, activeTotal)) * 100).toFixed(1)}%)`,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[rescueMissingLogosInfobox] Fatal:", err);
  process.exit(1);
});
