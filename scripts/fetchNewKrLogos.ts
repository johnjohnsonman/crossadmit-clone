import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { UniversityProfile } from "../lib/types";

const UNI_PATH = path.join(process.cwd(), "data", "universities.json");
const LOGO_DIR = path.join(process.cwd(), "public", "logos");
const UA = "CrossAdmitKrLogoFetcher/1.0 (https://www.crossadmit.com)";

const PARENT_LOGO_MAP: Record<string, string> = {
  "khu-global-campus": "khu",
  "dankook-cheonan": "dankook",
  "hongik-sejong": "hongik",
  "sangmyung-cheonan": "sangmyung",
  "myongji-yongin": "myongji",
  "cau-davinci": "cau",
  "kangwon-samcheok": "kangwon",
  "hycu": "hanyang",
  "khcu": "khu",
  "cuk-cyber": "korea",
};

async function fetchBuffer(url: string, timeoutMs = 6000): Promise<Buffer | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return Buffer.from(arr);
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function fetchWikiLogoUrl(title: string, lang: "ko" | "en"): Promise<string | null> {
  try {
    const api = `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      title
    )}&prop=pageprops|images&imlimit=20&format=json&redirects=1`;
    const buf = await fetchBuffer(api, 5000);
    if (!buf) return null;
    const json = JSON.parse(buf.toString("utf8"));
    const pages = json?.query?.pages || {};
    const page = Object.values(pages)[0] as any;
    if (!page || page.missing) return null;

    // 1. Try Wikidata P154 (logo) / P94 (coat of arms)
    const qid = page.pageprops?.wikibase_item;
    if (qid) {
      const wdBuf = await fetchBuffer(
        `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`,
        5000
      );
      if (wdBuf) {
        const wd = JSON.parse(wdBuf.toString("utf8"));
        const claims = wd?.entities?.[qid]?.claims || {};
        const fileName =
          claims.P154?.[0]?.mainsnak?.datavalue?.value ||
          claims.P94?.[0]?.mainsnak?.datavalue?.value;
        if (fileName) {
          const fiBuf = await fetchBuffer(
            `https://commons.wikimedia.org/w/api.php?action=query&titles=File:${encodeURIComponent(
              fileName
            )}&prop=imageinfo&iiprop=url&iiurlwidth=256&format=json`,
            5000
          );
          if (fiBuf) {
            const fi = JSON.parse(fiBuf.toString("utf8"));
            const p = Object.values(fi?.query?.pages || {})[0] as any;
            const thumb = p?.imageinfo?.[0]?.thumburl || p?.imageinfo?.[0]?.url;
            if (thumb) return thumb;
          }
        }
      }
    }

    // 2. Try page images matching logo/emblem/symbol/mark/ui
    const imgs: string[] = (page.images || []).map((i: any) => i.title as string);
    const logoImg = imgs.find(
      (t) =>
        /(?:logo|emblem|symbol|seal|mark|crest|로고|심볼|엠블럼|휘장|ui)/i.test(t) &&
        !/commons-logo|wiki|flag|icon|edit|map/i.test(t) &&
        /\.(?:svg|png|jpe?g)$/i.test(t)
    );
    if (logoImg) {
      const fiBuf = await fetchBuffer(
        `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
          logoImg
        )}&prop=imageinfo&iiprop=url&iiurlwidth=256&format=json`,
        5000
      );
      if (fiBuf) {
        const fi = JSON.parse(fiBuf.toString("utf8"));
        const p = Object.values(fi?.query?.pages || {})[0] as any;
        const thumb = p?.imageinfo?.[0]?.thumburl || p?.imageinfo?.[0]?.url;
        if (thumb) return thumb;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function saveNormalizedPng(buf: Buffer, outPath: string, minSize = 32): Promise<boolean> {
  try {
    const meta = await sharp(buf).metadata();
    if (!meta.width || !meta.height) return false;
    if (meta.width < minSize || meta.height < minSize) return false;
    // Avoid super-wide horizontal wordmarks with tiny height
    const ratio = meta.width / meta.height;
    if (ratio > 3.6 || ratio < 0.28) return false;
    await sharp(buf)
      .resize(160, 160, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toFile(outPath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNI_PATH, "utf8"));
  const bySlug = new Map(unis.map((u) => [u.slug, u]));
  const targets = unis.filter((u) => u.region === "KR" && !u.logoUrl);

  console.log("Missing KR logo targets:", targets.length);
  let parentReused = 0;
  let wikiSaved = 0;
  let faviconSaved = 0;
  let skipped = 0;

  // 1. Reuse parent campus logos where applicable
  const remaining: UniversityProfile[] = [];
  for (const u of targets) {
    const parentSlug = PARENT_LOGO_MAP[u.slug];
    if (parentSlug && bySlug.get(parentSlug)?.logoUrl) {
      u.logoUrl = bySlug.get(parentSlug)!.logoUrl;
      parentReused++;
    } else {
      remaining.push(u);
    }
  }

  // 2. Process remaining in parallel batches of 8
  const BATCH = 8;
  for (let i = 0; i < remaining.length; i += BATCH) {
    const slice = remaining.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async (u) => {
        const outPath = path.join(LOGO_DIR, `${u.slug}.png`);
        // Try Korean Wikipedia first, then English Wikipedia
        let imgUrl = await fetchWikiLogoUrl(u.name.ko, "ko");
        if (!imgUrl) imgUrl = await fetchWikiLogoUrl(u.name.en, "en");

        if (imgUrl) {
          const buf = await fetchBuffer(imgUrl, 6000);
          if (buf && (await saveNormalizedPng(buf, outPath, 40))) {
            u.logoUrl = `/logos/${u.slug}.png`;
            wikiSaved++;
            return;
          }
        }

        // Fallback: Google S2 high-res favicon from official .ac.kr domain (strictly >= 48px)
        try {
          const host = new URL(u.website).hostname;
          const favUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
          const buf = await fetchBuffer(favUrl, 5000);
          if (buf && (await saveNormalizedPng(buf, outPath, 48))) {
            u.logoUrl = `/logos/${u.slug}.png`;
            faviconSaved++;
            return;
          }
        } catch {}

        skipped++;
      })
    );
  }

  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2), "utf8");
  const krWithLogos = unis.filter((u) => u.region === "KR" && u.logoUrl).length;
  const krTotal = unis.filter((u) => u.region === "KR").length;
  console.log({
    parentReused,
    wikiSaved,
    faviconSaved,
    skipped,
    krWithLogos,
    krTotal,
    coveragePct: ((krWithLogos / krTotal) * 100).toFixed(1) + "%",
  });
}

main();
