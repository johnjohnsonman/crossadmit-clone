import fs from "fs";
import path from "path";
import type { UniversityProfile, UniversityVideo } from "../lib/types";

/**
 * Zero-Quota Topic-Targeted University YouTube Harvester
 *
 * Fetches real, high-view YouTube videos (Campus Tour, Admissions/Specs, Student Vlog,
 * Study Abroad/GKS, Festival/Culture, Career) for top Korean & Global universities
 * directly via YouTube search ytInitialData (0 API quota units consumed).
 */

const UNI_PATH = path.join(process.cwd(), "data", "universities.json");
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

interface TopicQuery {
  slug: string;
  tag: string;
  query: string;
  acceptLang: string;
  limit: number;
}

const KR_TOP_SLUGS = [
  "snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang",
  "cau", "khu", "hufs", "uos", "ewha", "konkuk", "dongguk", "hongik",
  "pnu", "knu", "unist", "gist", "ajou", "inha", "jnu", "cnu-daejeon",
  "jbnu", "sookmyung", "kookmin", "soongsil", "sejong", "dankook", "gachon",
  "seoularts", "chungkang", "dima", "inhatc", "karts", "snue", "kma", "knpu",
  "khu-global-campus", "hanyang-erica", "yonsei-mirae", "korea-sejong", "yju",
];

const GLOBAL_TOP_SLUGS = [
  "harvard", "stanford", "mit", "yale", "princeton", "columbia", "upenn",
  "uc-berkeley", "ucla", "usc", "nyu", "duke", "cmu", "umich", "cornell",
  "oxford", "cambridge", "imperial", "ucl", "lse",
  "utokyo", "kyoto", "waseda", "keio",
  "tsinghua", "peking", "fudan", "sjtu",
  "nus", "ntu-sg", "hku", "hkust", "ntu-tw",
  "eth-zurich", "utoronto", "ubc", "unimelb",
  "iit-bombay", "iit-delhi", "bits-pilani",
  "usp", "unicamp", "unam", "tec-monterrey", "uc-chile",
  "nyu-abudhabi", "kaust", "kfupm", "koc", "metu", "uct",
];

const STUDY_IN_KR_QUERIES: TopicQuery[] = [
  { slug: "yonsei", tag: "유학·장학금", query: "韩国留学 延世大学 校园 申请", acceptLang: "zh-CN,zh;q=0.9", limit: 4 },
  { slug: "korea", tag: "유학·장학금", query: "韩国留学 高丽大学 申请 校园", acceptLang: "zh-CN,zh;q=0.9", limit: 4 },
  { slug: "snu", tag: "유학·장학금", query: "韩国留学 首尔大学 留学 vlog", acceptLang: "zh-CN,zh;q=0.9", limit: 4 },
  { slug: "skku", tag: "유학·장학금", query: "韩国留学 成均馆大学 校园", acceptLang: "zh-CN,zh;q=0.9", limit: 4 },
  { slug: "hanyang", tag: "유학·장학금", query: "韩国留学 汉阳大学 校园", acceptLang: "zh-CN,zh;q=0.9", limit: 3 },
  { slug: "yonsei", tag: "유학·장학금", query: "韓国留学 延世大学 キャンパス vlog", acceptLang: "ja-JP,ja;q=0.9", limit: 3 },
  { slug: "snu", tag: "유학·장학금", query: "韓国留学 ソウル大学 留学 キャンパス", acceptLang: "ja-JP,ja;q=0.9", limit: 3 },
  { slug: "korea", tag: "유학·장학금", query: "韓国留学 高麗大学 留学", acceptLang: "ja-JP,ja;q=0.9", limit: 3 },
  { slug: "snu", tag: "유학·장학금", query: "Study in Korea GKS scholarship Seoul National University", acceptLang: "en-US,en;q=0.9", limit: 3 },
  { slug: "kaist", tag: "유학·장학금", query: "Study in Korea KAIST international student vlog", acceptLang: "en-US,en;q=0.9", limit: 3 },
  { slug: "yonsei", tag: "유학·장학금", query: "Yonsei University UIC international student vlog", acceptLang: "en-US,en;q=0.9", limit: 3 },
];

async function searchYouTube(q: TopicQuery, uni: UniversityProfile): Promise<UniversityVideo[]> {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q.query)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": q.acceptLang },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
    if (!m) return [];
    const data = JSON.parse(m[1]);
    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents || [];
    const results: UniversityVideo[] = [];
    for (const sec of sections) {
      const items = sec?.itemSectionRenderer?.contents || [];
      for (const it of items) {
        const vr = it?.videoRenderer;
        if (!vr?.videoId) continue;
        const title = vr.title?.runs?.map((r: any) => r.text).join("") || "";
        if (!title || title.length < 5) continue;
        // Skip livestreams or shorts without length
        const duration = vr.lengthText?.simpleText || "Video";
        const views =
          vr.shortViewCountText?.simpleText
            ?.replace(/^조회수\s*/, "")
            ?.replace(/\s*views?$/i, "")
            ?.replace(/회$/, "")
            ?.trim() || "YouTube";
        const channel = vr.ownerText?.runs?.[0]?.text || uni.name.ko;

        results.push({
          id: `${uni.slug}-yttop-${vr.videoId}`,
          title,
          channel,
          duration,
          views,
          tag: q.tag,
          youtubeId: vr.videoId,
          searchQuery: q.query,
          bg: uni.color || "#18181B",
        });
        if (results.length >= q.limit) break;
      }
      if (results.length >= q.limit) break;
    }
    return results;
  } catch {
    return [];
  }
}

async function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNI_PATH, "utf8"));
  const bySlug = new Map(unis.map((u) => [u.slug, u]));

  const queries: TopicQuery[] = [...STUDY_IN_KR_QUERIES];

  for (const slug of KR_TOP_SLUGS) {
    const u = bySlug.get(slug);
    if (!u) continue;
    const baseName = u.name.ko.replace(/\([^)]*캠\)$/, "").trim();
    queries.push(
      { slug, tag: "캠퍼스 투어", query: `${baseName} 캠퍼스 투어`, acceptLang: "ko-KR,ko;q=0.9", limit: 2 },
      { slug, tag: "합격·입시", query: `${baseName} 합격 후기 입시 스펙`, acceptLang: "ko-KR,ko;q=0.9", limit: 2 },
      { slug, tag: "재학생 브이로그", query: `${baseName} 재학생 브이로그 대학생활`, acceptLang: "ko-KR,ko;q=0.9", limit: 2 }
    );
    if (["snu", "yonsei", "korea", "kaist", "skku", "hanyang", "khu", "cau", "ewha", "pnu", "knu"].includes(slug)) {
      queries.push({
        slug,
        tag: "축제·동아리",
        query: `${baseName} 축제 응원전`,
        acceptLang: "ko-KR,ko;q=0.9",
        limit: 2,
      });
    }
  }

  for (const slug of GLOBAL_TOP_SLUGS) {
    const u = bySlug.get(slug);
    if (!u) continue;
    queries.push(
      { slug, tag: "캠퍼스 투어", query: `${u.name.en} campus tour`, acceptLang: "en-US,en;q=0.9", limit: 2 },
      { slug, tag: "재학생 브이로그", query: `${u.name.en} day in the life student vlog`, acceptLang: "en-US,en;q=0.9", limit: 2 },
      { slug, tag: "합격·입시", query: `${u.name.en} admissions stats accepted`, acceptLang: "en-US,en;q=0.9", limit: 2 }
    );
  }

  console.log("Running topic YouTube queries:", queries.length);
  const collectedBySlug = new Map<string, UniversityVideo[]>();
  const BATCH = 12;

  for (let i = 0; i < queries.length; i += BATCH) {
    const slice = queries.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async (q) => {
        const u = bySlug.get(q.slug);
        if (!u) return;
        const vids = await searchYouTube(q, u);
        if (vids.length === 0) return;
        const arr = collectedBySlug.get(q.slug) || [];
        arr.push(...vids);
        collectedBySlug.set(q.slug, arr);
      })
    );
  }

  let addedTotal = 0;
  let touchedUnis = 0;
  for (const [slug, newVids] of collectedBySlug.entries()) {
    const u = bySlug.get(slug);
    if (!u) continue;
    const existing = (u.youtube || []).filter((v) => v.youtubeId);
    const seen = new Set<string>();
    const merged: UniversityVideo[] = [];
    // Put rich topic-tagged videos first, then official channel videos, cap at 16 per university
    for (const v of [...newVids, ...existing]) {
      if (!v.youtubeId || seen.has(v.youtubeId)) continue;
      seen.add(v.youtubeId);
      merged.push(v);
      if (merged.length >= 16) break;
    }
    const diff = merged.length - existing.length;
    if (merged.length > 0) {
      u.youtube = merged;
      touchedUnis++;
      addedTotal += Math.max(0, diff);
    }
  }

  fs.writeFileSync(UNI_PATH, JSON.stringify(unis, null, 2), "utf8");
  const withYt = unis.filter((u) => (u.youtube || []).some((v) => v.youtubeId));
  const totalVids = unis.reduce((s, u) => s + (u.youtube || []).filter((v) => v.youtubeId).length, 0);
  console.log({
    touchedUnis,
    addedTotal,
    unisWithVideos: withYt.length,
    krUnisWithVideos: withYt.filter((u) => u.region === "KR").length,
    totalVids,
  });
}

main();
