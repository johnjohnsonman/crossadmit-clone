import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

const BAD_COVER_RX = /(logo|seal|emblem|crest|coat|arms|symbol|mark|wordmark|badge|shield|flag|map|chart|diagram|icon|signature|\.svg|\.png)/i;

async function fetchRealCampusPhoto(englishName: string): Promise<string | undefined> {
  try {
    const query = `"${englishName}" campus OR hall OR gate OR library OR building filetype:bitmap`;
    const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&srnamespace=6&srlimit=6&format=json`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(searchUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "CrossAdmitPhotoBot/1.0 (+https://crossadmit.com)" },
    });
    clearTimeout(timer);
    if (!res.ok) return undefined;
    const json = (await res.json()) as {
      query?: { search?: Array<{ title: string }> };
    };
    const candidates = (json.query?.search || [])
      .map((s) => s.title)
      .filter((t) => /\.jpe?g$/i.test(t) && !BAD_COVER_RX.test(t));

    if (candidates.length === 0) return undefined;

    const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      candidates.slice(0, 3).join("|")
    )}&prop=imageinfo&iiprop=url|size&iiurlwidth=800&format=json`;
    const iRes = await fetch(infoUrl, {
      headers: { "User-Agent": "CrossAdmitPhotoBot/1.0 (+https://crossadmit.com)" },
    });
    if (!iRes.ok) return undefined;
    const iJson = (await iRes.json()) as {
      query?: {
        pages?: Record<
          string,
          { imageinfo?: Array<{ thumburl?: string; width?: number; height?: number }> }
        >;
      };
    };

    for (const p of Object.values(iJson.query?.pages || {})) {
      const info = p.imageinfo?.[0];
      if (!info?.thumburl) continue;
      // Prefer landscape building photos (width > height) so they fit banners cleanly
      if (info.width && info.height && info.width >= info.height) {
        return info.thumburl;
      }
    }
    return Object.values(iJson.query?.pages || {})[0]?.imageinfo?.[0]?.thumburl;
  } catch {
    return undefined;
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
  const unisPath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));

  let cleared = 0;
  let replaced = 0;
  const toFetch: UniversityProfile[] = [];

  for (const u of unis) {
    if (u.coverPhotoUrl && BAD_COVER_RX.test(u.coverPhotoUrl)) {
      delete u.coverPhotoUrl;
      cleared++;
      toFetch.push(u);
    } else if (!u.coverPhotoUrl) {
      toFetch.push(u);
    }
    if (u.gallery) {
      for (const g of u.gallery) {
        if (g.imageUrl && BAD_COVER_RX.test(g.imageUrl)) {
          delete g.imageUrl;
        }
      }
    }
  }

  console.log(`Cleared ${cleared} logo/SVG coverPhotoUrl entries. Fetching real landscape campus JPGs for ${toFetch.length} schools...`);

  await runPool(
    toFetch.map((u) => async () => {
      const photo = await fetchRealCampusPhoto(u.name.en);
      if (photo) {
        u.coverPhotoUrl = photo;
        if (u.gallery?.[0] && !u.gallery[0].imageUrl) {
          u.gallery[0].imageUrl = photo;
        }
        replaced++;
      }
    }),
    6
  );

  fs.writeFileSync(unisPath, JSON.stringify(unis, null, 2), "utf-8");
  console.log(`Done! Replaced with real campus JPGs: ${replaced} / ${toFetch.length}. Total real campus photos: ${unis.filter((u) => u.coverPhotoUrl).length} / ${unis.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
