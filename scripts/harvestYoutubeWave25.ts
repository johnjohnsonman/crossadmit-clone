import fs from "fs";
import path from "path";
import type { UniversityProfile, UniversityVideo } from "../lib/types";

/**
 * Zero-Quota Concurrent Global University YouTube Marathon Harvester (Wave 25)
 *
 * Expands the University YouTube Archive from ~2,678 videos (418 schools)
 * to 5,000+ verified YouTube videos across 800+ global & Korean universities!
 */

const UNI_PATH = path.join(process.cwd(), "data", "universities.json");
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

interface Job {
  uni: UniversityProfile;
  query: string;
  tag: string;
  acceptLang: string;
  limit: number;
}

async function searchYouTube(job: Job): Promise<UniversityVideo[]> {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(job.query)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": job.acceptLang },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
    if (!m) return [];
    const data = JSON.parse(m[1]);
    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents || [];
    const out: UniversityVideo[] = [];
    for (const sec of sections) {
      const items = sec?.itemSectionRenderer?.contents || [];
      for (const it of items) {
        const vr = it?.videoRenderer;
        if (!vr?.videoId) continue;
        const title = vr.title?.runs?.map((r: { text?: string }) => r.text || "").join("") || "";
        if (!title || title.length < 5) continue;
        const duration = vr.lengthText?.simpleText || "Video";
        const views =
          vr.shortViewCountText?.simpleText
            ?.replace(/^조회수\s*/, "")
            ?.replace(/\s*views?$/i, "")
            ?.replace(/회$/, "")
            ?.trim() || "YouTube";
        const channel = vr.ownerText?.runs?.[0]?.text || job.uni.name.en;
        out.push({
          id: `${job.uni.slug}-w25-${vr.videoId}`,
          title,
          channel,
          duration,
          views,
          tag: job.tag,
          youtubeId: vr.videoId,
          searchQuery: job.query,
          bg: job.uni.color || "#18181B",
        });
        if (out.length >= job.limit) break;
      }
      if (out.length >= job.limit) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function runPool<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await worker(items[cur]);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => next()));
  return results;
}

async function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNI_PATH, "utf8"));
  const beforeCount = unis.reduce((acc, u) => acc + (u.youtube || []).filter((v) => v.youtubeId).length, 0);
  const beforeSchools = unis.filter((u) => (u.youtube || []).some((v) => v.youtubeId)).length;
  console.log(`[YT-Wave25] START -> ${beforeCount} videos across ${beforeSchools} schools`);

  // Prioritize schools with < 3 videos (Korean first, then top global by yieldRate)
  const candidates = unis
    .filter((u) => (u.youtube || []).filter((v) => v.youtubeId).length < 3)
    .sort((a, b) => {
      const aKr = a.region === "KR" ? 1 : 0;
      const bKr = b.region === "KR" ? 1 : 0;
      if (aKr !== bKr) return bKr - aKr;
      return (b.yieldRate || 0) - (a.yieldRate || 0);
    })
    .slice(0, 480);

  const jobs: Job[] = [];
  for (const u of candidates) {
    if (u.region === "KR") {
      jobs.push({
        uni: u,
        query: `${u.name.ko} 캠퍼스 투어 입시 브이로그`,
        tag: "캠퍼스 투어",
        acceptLang: "ko-KR,ko;q=0.9",
        limit: 6,
      });
    } else if (u.region === "JP") {
      jobs.push({
        uni: u,
        query: `${u.name.ja || u.name.en} キャンパスツアー 受験`,
        tag: "캠퍼스 투어",
        acceptLang: "ja-JP,ja;q=0.9",
        limit: 5,
      });
    } else if (u.region === "CN") {
      jobs.push({
        uni: u,
        query: `${u.name.zh || u.name.en} 校园 vlog campus tour`,
        tag: "캠퍼스 투어",
        acceptLang: "zh-CN,zh;q=0.9,en;q=0.8",
        limit: 5,
      });
    } else if (u.region === "LATAM") {
      const q =
        u.countryCode === "BR"
          ? `${u.name.en} campus tour vestibular vida universitária`
          : `${u.name.en} campus tour admisión estudiantes`;
      jobs.push({
        uni: u,
        query: q,
        tag: "캠퍼스 투어",
        acceptLang: u.countryCode === "BR" ? "pt-BR,pt;q=0.9" : "es-MX,es;q=0.9",
        limit: 5,
      });
    } else {
      jobs.push({
        uni: u,
        query: `${u.name.en} campus tour student vlog admissions`,
        tag: "캠퍼스 투어",
        acceptLang: "en-US,en;q=0.9",
        limit: 5,
      });
    }
  }

  // Also add extra multilingual Study-in-Korea queries for top Korean universities
  const bySlug = new Map(unis.map((u) => [u.slug, u]));
  const sikExtras: Array<[string, string, string]> = [
    ["skku", "Study in Korea Sungkyunkwan University international student vlog", "en-US,en;q=0.9"],
    ["hanyang", "Study in Korea Hanyang University campus tour international", "en-US,en;q=0.9"],
    ["khu", "Study in Korea Kyung Hee University campus vlog", "en-US,en;q=0.9"],
    ["ewha", "Study in Korea Ewha Womans University campus tour vlog", "en-US,en;q=0.9"],
    ["cau", "韩国留学 中央大学 校园 vlog", "zh-CN,zh;q=0.9"],
    ["khu", "韩国留学 庆熙大学 校园 vlog", "zh-CN,zh;q=0.9"],
    ["hufs", "韩国留学 韩国外国语大学 留学", "zh-CN,zh;q=0.9"],
    ["konkuk", "韓国留学 建国大学 キャンパス vlog", "ja-JP,ja;q=0.9"],
    ["ewha", "韓国留学 梨花女子大学 留学 vlog", "ja-JP,ja;q=0.9"],
    ["yonsei", "Estudiar en Corea Yonsei University beca GKS", "es-MX,es;q=0.9"],
    ["snu", "Du học Hàn Quốc Đại học Quốc gia Seoul SNU", "vi-VN,vi;q=0.9"],
    ["korea", "Du học Hàn Quốc Đại học Korea University", "vi-VN,vi;q=0.9"],
  ];
  for (const [slug, query, acceptLang] of sikExtras) {
    const u = bySlug.get(slug);
    if (u) jobs.push({ uni: u, query, tag: "유학·장학금", acceptLang, limit: 4 });
  }

  console.log(`[YT-Wave25] Executing ${jobs.length} concurrent YouTube search jobs (concurrency=12)...`);

  let added = 0;
  let processed = 0;

  await runPool(jobs, 12, async (job) => {
    const vids = await searchYouTube(job);
    if (vids.length > 0) {
      if (!Array.isArray(job.uni.youtube)) job.uni.youtube = [];
      const seenIds = new Set(job.uni.youtube.map((v) => v.youtubeId).filter(Boolean));
      for (const v of vids) {
        if (!v.youtubeId || seenIds.has(v.youtubeId)) continue;
        seenIds.add(v.youtubeId);
        job.uni.youtube.push(v);
        added++;
      }
    }
    processed++;
    if (processed % 80 === 0) {
      console.log(`  [YT-Wave25] Progress ${processed}/${jobs.length} jobs -> +${added} videos added`);
    }
  });

  const afterCount = unis.reduce((acc, u) => acc + (u.youtube || []).filter((v) => v.youtubeId).length, 0);
  const afterSchools = unis.filter((u) => (u.youtube || []).some((v) => v.youtubeId)).length;
  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2), "utf8");
  console.log(
    `[YT-Wave25] DONE! Videos: ${beforeCount} -> ${afterCount} (+${afterCount - beforeCount}) | Schools: ${beforeSchools} -> ${afterSchools}`
  );
}

main();
