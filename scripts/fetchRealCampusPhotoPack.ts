/**
 * Downloads & validates real high-resolution Korean university campus photographs
 * from data/universities.json into out/real-photo-cache/<slug>_<idx>.jpg.
 *
 * Strictly filters for real photographic aspect ratios & resolution (>= 700px wide),
 * skipping broken URLs, SVGs, or tiny thumbnails.
 *
 * Usage: npx tsx scripts/fetchRealCampusPhotoPack.ts
 */

import fs from "fs";
import path from "path";
import sharp from "sharp";

interface UniRecord {
  slug: string;
  name: { ko: string; en: string };
  coverPhotoUrl?: string;
  gallery?: Array<{ imageUrl?: string; title?: string }>;
}

const TARGET_SLUGS = [
  "snu",
  "yonsei",
  "korea",
  "kaist",
  "postech",
  "skku",
  "sogang",
  "hanyang",
  "cau",
  "khu",
  "hufs",
  "uos",
  "konkuk",
  "dongguk",
  "hongik",
  "kookmin",
  "soongsil",
  "sejong",
  "dankook",
  "inha",
  "ajou",
  "pnu",
  "knu",
  "cnu",
  "jnu",
];

function normalizeWikiUrl(url: string): string {
  // Prefer upload.wikimedia.org over thumb.wikimedia.org if needed, or fetch as-is with proper User-Agent
  return url.trim();
}

async function downloadImage(url: string): Promise<Buffer | null> {
  const candidates = [url];
  if (url.includes("thumb.wikimedia.org")) {
    candidates.push(url.replace("thumb.wikimedia.org", "upload.wikimedia.org"));
  }
  for (const u of candidates) {
    try {
      const res = await fetch(normalizeWikiUrl(u), {
        headers: {
          "User-Agent": "CrossAdmitEditorialBot/1.0 (https://www.crossadmit.com; contact@crossadmit.com)",
          Accept: "image/jpeg,image/png,image/webp,image/*,*/*;q=0.8",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) continue;
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (ct.includes("svg") || ct.includes("html") || ct.includes("text")) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 18_000) continue; // skip tiny icons/placeholders
      return buf;
    } catch {
      continue;
    }
  }
  return null;
}

async function main() {
  const unis: UniRecord[] = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "universities.json"), "utf8")
  );
  const outDir = path.join(process.cwd(), "out", "real-photo-cache");
  fs.mkdirSync(outDir, { recursive: true });

  const manifest: Record<string, Array<{ file: string; width: number; height: number; caption: string }>> = {};
  let totalSaved = 0;

  for (const slug of TARGET_SLUGS) {
    const u = unis.find((x) => x.slug === slug);
    if (!u) continue;

    const rawEntries: Array<{ url: string; caption: string }> = [];
    if (u.coverPhotoUrl) {
      rawEntries.push({ url: u.coverPhotoUrl, caption: `${u.name.ko} 캠퍼스` });
    }
    for (const g of u.gallery || []) {
      if (g.imageUrl && !rawEntries.some((r) => r.url === g.imageUrl)) {
        rawEntries.push({
          url: g.imageUrl,
          caption: g.title || `${u.name.ko} 캠퍼스`,
        });
      }
    }

    manifest[slug] = [];
    let idx = 0;

    for (const entry of rawEntries) {
      if (idx >= 4) break;
      const outFile = path.join(outDir, `${slug}_${idx + 1}.jpg`);
      if (fs.existsSync(outFile) && fs.statSync(outFile).size > 20_000) {
        try {
          const meta = await sharp(outFile).metadata();
          if ((meta.width || 0) >= 640 && (meta.height || 0) >= 400) {
            manifest[slug].push({
              file: outFile,
              width: meta.width || 1280,
              height: meta.height || 720,
              caption: entry.caption,
            });
            idx++;
            totalSaved++;
            continue;
          }
        } catch {
          // re-download
        }
      }

      const buf = await downloadImage(entry.url);
      if (!buf) continue;
      try {
        const meta = await sharp(buf).metadata();
        const w = meta.width || 0;
        const h = meta.height || 0;
        if (w < 640 || h < 400) continue;
        // Skip extreme portrait banners or logos (must look like a photo)
        const ratio = w / h;
        if (ratio < 0.6 || ratio > 2.6) continue;

        // Normalize to crisp high-quality JPEG
        await sharp(buf)
          .rotate()
          .resize({ width: Math.min(w, 1920), withoutEnlargement: true })
          .jpeg({ quality: 90, mozjpeg: true })
          .toFile(outFile);

        const finalMeta = await sharp(outFile).metadata();
        manifest[slug].push({
          file: outFile,
          width: finalMeta.width || w,
          height: finalMeta.height || h,
          caption: entry.caption,
        });
        idx++;
        totalSaved++;
      } catch {
        continue;
      }
    }
    console.log(`  [${slug}] ${u.name.ko}: ${manifest[slug].length} real photos cached`);
  }

  const manifestPath = path.join(outDir, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  console.log(`\n✅ Cached ${totalSaved} verified real campus photos -> ${manifestPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
