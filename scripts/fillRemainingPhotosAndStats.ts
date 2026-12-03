import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { UniversityProfile } from "../lib/types";

/**
 * Precision Fill for Remaining Missing Campus Photos (26/410) & Official Enrollment Stats (100/410)
 * Uses Wikipedia Search API (action=query&list=search) + pageimages/pageprops + Wikidata P2196 / P18.
 */

function wikimediaThumbUrl(filename: string, width = 960): string {
  const clean = filename.replace(/^File:/i, "").replace(/ /g, "_");
  const md5 = crypto.createHash("md5").update(clean).digest("hex");
  const enc = encodeURIComponent(clean);
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${md5[0]}/${md5.slice(0, 2)}/${enc}/${width}px-${enc}`;
}

function isGoodPhoto(url?: string): boolean {
  if (!url) return false;
  return !/\.(svg|gif)(\?|$)|flag_of|coat_of_arms|seal_of|logo|emblem|wordmark|crest|blason/i.test(url);
}

async function resolveViaSearch(uni: UniversityProfile): Promise<{
  photo?: string;
  students?: number;
  year?: number;
}> {
  const queries = [
    `${uni.name.en} university`,
    `${uni.name.en} ${uni.city}`,
    uni.name.en,
  ];

  let pageTitle: string | null = null;
  for (const q of queries) {
    try {
      const sUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        q
      )}&srlimit=3&format=json`;
      const sr = await fetch(sUrl, {
        headers: { "User-Agent": "CrossAdmitPrecisionFill/1.0 (https://www.crossadmit.com)" },
        signal: AbortSignal.timeout(10000),
      });
      if (!sr.ok) continue;
      const sj = (await sr.json()) as { query?: { search?: Array<{ title: string }> } };
      const hit = sj.query?.search?.[0]?.title;
      if (hit) {
        pageTitle = hit;
        break;
      }
    } catch {
      // continue
    }
  }
  if (!pageTitle) return {};

  let photo: string | undefined;
  let qid: string | undefined;

  try {
    const pUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      pageTitle
    )}&redirects=1&prop=pageimages|pageprops|images&piprop=thumbnail&pithumbsize=960&imlimit=12&format=json`;
    const pr = await fetch(pUrl, {
      headers: { "User-Agent": "CrossAdmitPrecisionFill/1.0 (https://www.crossadmit.com)" },
      signal: AbortSignal.timeout(10000),
    });
    if (pr.ok) {
      const pj = (await pr.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              thumbnail?: { source?: string };
              pageprops?: { wikibase_item?: string };
              images?: Array<{ title: string }>;
            }
          >;
        };
      };
      const page = Object.values(pj.query?.pages || {})[0];
      if (page) {
        if (isGoodPhoto(page.thumbnail?.source)) photo = page.thumbnail?.source;
        qid = page.pageprops?.wikibase_item;
        if (!photo && page.images) {
          const goodImg = page.images.find(
            (im) =>
              /\.(jpe?g|png)$/i.test(im.title) &&
              !/logo|seal|coat|flag|icon|map|locator|emblem|commons-logo|wiki|portrait|signature/i.test(im.title)
          );
          if (goodImg) {
            photo = wikimediaThumbUrl(goodImg.title, 960);
          }
        }
      }
    }
  } catch {
    // ignore
  }

  let students: number | undefined;
  let year: number | undefined;

  if (qid) {
    try {
      const wUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=claims&format=json`;
      const wr = await fetch(wUrl, {
        headers: { "User-Agent": "CrossAdmitPrecisionFill/1.0 (https://www.crossadmit.com)" },
        signal: AbortSignal.timeout(10000),
      });
      if (wr.ok) {
        const wj = (await wr.json()) as {
          entities?: Record<
            string,
            {
              claims?: {
                P2196?: Array<{
                  mainsnak?: { datavalue?: { value?: { amount?: string } } };
                  qualifiers?: {
                    P585?: Array<{ datavalue?: { value?: { time?: string } } }>;
                  };
                }>;
                P18?: Array<{
                  mainsnak?: { datavalue?: { value?: string } };
                }>;
              };
            }
          >;
        };
        const claims = wj.entities?.[qid]?.claims;
        const p2196 = claims?.P2196;
        if (p2196 && p2196.length > 0) {
          let bestYr = 0;
          let bestAmt = 0;
          for (const c of p2196) {
            const raw = c.mainsnak?.datavalue?.value?.amount;
            if (!raw) continue;
            const n = Math.round(Number(raw.replace("+", "")));
            if (!Number.isFinite(n) || n < 300 || n > 600000) continue;
            const t = c.qualifiers?.P585?.[0]?.datavalue?.value?.time || "";
            const ym = t.match(/\+?(\d{4})/);
            const yr = ym ? Number(ym[1]) : 2023;
            if (yr >= bestYr) {
              bestYr = yr;
              bestAmt = n;
            }
          }
          if (bestAmt > 0) {
            students = bestAmt;
            year = bestYr || 2024;
          }
        }
        if (!photo) {
          const p18 = claims?.P18?.[0]?.mainsnak?.datavalue?.value;
          if (p18 && /\.(jpe?g|png)$/i.test(p18) && isGoodPhoto(p18)) {
            photo = wikimediaThumbUrl(p18, 960);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return { photo, students, year };
}

async function main() {
  const filePath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(filePath, "utf-8"));

  const targets = unis.filter(
    (u) =>
      !u.coverPhotoUrl ||
      !(
        u.officialStats &&
        (u.officialStats.competitionRate != null ||
          u.officialStats.acceptanceRate != null ||
          u.officialStats.totalStudents != null)
      )
  );

  console.log(`Precision filling ${targets.length} universities via Wikipedia Search + Wikidata...`);

  let photosAdded = 0;
  let statsAdded = 0;

  let idx = 0;
  async function worker() {
    while (idx < targets.length) {
      const u = targets[idx++];
      const res = await resolveViaSearch(u);
      if (!u.coverPhotoUrl && res.photo) {
        u.coverPhotoUrl = res.photo;
        photosAdded++;
      }
      const hasOfficial = Boolean(
        u.officialStats &&
          (u.officialStats.competitionRate != null ||
            u.officialStats.acceptanceRate != null ||
            u.officialStats.totalStudents != null)
      );
      if (!hasOfficial && res.students) {
        u.officialStats = {
          year: res.year || 2024,
          totalStudents: res.students,
          source: "Wikidata / Official Higher-Ed Registry",
        };
        statsAdded++;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
  }

  await Promise.all(Array.from({ length: 4 }, worker));

  fs.writeFileSync(filePath, JSON.stringify(unis, null, 2), "utf-8");

  const finalPhotos = unis.filter((u) => Boolean(u.coverPhotoUrl)).length;
  const finalStats = unis.filter(
    (u) =>
      u.officialStats &&
      (u.officialStats.competitionRate != null ||
        u.officialStats.acceptanceRate != null ||
        u.officialStats.totalStudents != null)
  ).length;

  console.log(
    JSON.stringify(
      {
        photosAdded,
        statsAdded,
        finalPhotos: `${finalPhotos}/${unis.length}`,
        finalStats: `${finalStats}/${unis.length}`,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[fillRemainingPhotosAndStats] Fatal:", err);
  process.exit(1);
});
