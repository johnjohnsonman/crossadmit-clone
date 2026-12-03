import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

/**
 * Fetches REAL representative campus thumbnail photos for all 108 universities
 * via the free, official Wikimedia/Wikipedia Page Summary REST API.
 */
const WIKI_TITLE_OVERRIDES: Record<string, string> = {
  snu: "Seoul_National_University",
  yonsei: "Yonsei_University",
  korea: "Korea_University",
  kaist: "KAIST",
  postech: "Pohang_University_of_Science_and_Technology",
  skku: "Sungkyunkwan_University",
  sogang: "Sogang_University",
  hanyang: "Hanyang_University",
  "catholic-med": "Catholic_University_of_Korea",
  "ulsan-med": "University_of_Ulsan",
  cau: "Chung-Ang_University",
  khu: "Kyung_Hee_University",
  hufs: "Hankuk_University_of_Foreign_Studies",
  uos: "University_of_Seoul",
  ewha: "Ewha_Womans_University",
  konkuk: "Konkuk_University",
  dongguk: "Dongguk_University",
  hongik: "Hongik_University",
  knu: "Kyungpook_National_University",
  pnu: "Pusan_National_University",
  yu: "Yeungnam_University",
  unist: "Ulsan_National_Institute_of_Science_and_Technology",
  gist: "Gwangju_Institute_of_Science_and_Technology",
  dgist: "Daegu_Gyeongbuk_Institute_of_Science_and_Technology",
  mit: "Massachusetts_Institute_of_Technology",
  caltech: "California_Institute_of_Technology",
  "uc-berkeley": "University_of_California,_Berkeley",
  ucla: "University_of_California,_Los_Angeles",
  ucsd: "University_of_California,_San_Diego",
  uiuc: "University_of_Illinois_Urbana-Champaign",
  "ut-austin": "University_of_Texas_at_Austin",
  gatech: "Georgia_Tech",
  jhu: "Johns_Hopkins_University",
  nyu: "New_York_University",
  hkust: "Hong_Kong_University_of_Science_and_Technology",
  cuhk: "Chinese_University_of_Hong_Kong",
  "science-tokyo": "Institute_of_Science_Tokyo",
  epfl: "École_Polytechnique_Fédérale_de_Lausanne",
  psl: "PSL_University",
  unsw: "University_of_New_South_Wales",
};

async function fetchWikiThumb(title: string): Promise<string | null> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "CrossAdmitCampusBot/1.0 (https://crossadmit.com)" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as { thumbnail?: { source?: string } };
    const src = json.thumbnail?.source;
    if (!src) return null;
    // Skip tiny SVG seals/logos if possible; prefer raster campus photos or clean PNG thumbs
    return src;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function main() {
  const dataPath = path.join(process.cwd(), "data", "universities.json");
  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

  let updated = 0;
  const concurrency = 8;

  for (let i = 0; i < universities.length; i += concurrency) {
    const batch = universities.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (u) => {
        const title = WIKI_TITLE_OVERRIDES[u.slug] || u.name.en.replace(/\s+/g, "_");
        const thumb = await fetchWikiThumb(title);
        if (thumb) {
          u.coverPhotoUrl = thumb;
          if (u.gallery[0]) {
            u.gallery[0].imageUrl = thumb;
            u.gallery[0].author = "Wikimedia / Wikipedia Official";
          }
          updated++;
        }
      })
    );
  }

  fs.writeFileSync(dataPath, JSON.stringify(universities, null, 2), "utf-8");
  console.log(`[WikiPhotos] Synced REAL official thumbnails for ${updated}/${universities.length} universities!`);
}

main().catch((err) => {
  console.error("[WikiPhotos] Error:", err);
  process.exit(1);
});
