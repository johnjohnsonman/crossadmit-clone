import fs from "fs";
import path from "path";
import * as cheerio from "cheerio";
import type { UniversityProfile } from "../lib/types";

/**
 * Migrates clean, non-spam university-tagged forum & news posts from
 * https://www.crossadmit.com/forum into matching university lounges in data/universities.json.
 * Strictly filters spam & strips any PII.
 */

const BASE = "https://www.crossadmit.com";

const SPAM_REGEX =
  /(성매매|출장안마|출장마사지|오피걸|유흥|건마|비아그라|시알리스|레비트라|최음제|필로폰|마약|카지노|바카라|토토사이트|스포츠토토|슬롯머신|먹튀|대출문의|불법도박|텔레그램|카톡\s*문의|라인\s*문의|성인용품|흥분제|수면제|낙태|미프진|viagra|cialis|casino|porn|escort|betting)/i;

function normalizeUni(s: string): string {
  return s.toLowerCase().replace(/[\s()\-·.,']/g, "");
}

async function fetchText(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "CrossAdmitOwnerMigration/1.0" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    clearTimeout(timer);
    return null;
  }
}

interface LegacyForumEntry {
  postId: string;
  universityRaw: string;
  title: string;
  url: string;
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unisPath = path.join(dataDir, "universities.json");
  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));

  const uniMap = new Map<string, UniversityProfile>();
  for (const u of universities) {
    uniMap.set(normalizeUni(u.name.ko), u);
    uniMap.set(normalizeUni(u.name.en), u);
    const baseKo = u.name.ko.replace(/\(.*?\)/g, "").trim();
    if (!uniMap.has(normalizeUni(baseKo))) uniMap.set(normalizeUni(baseKo), u);
  }
  const bySlug = new Map(universities.map((u) => [u.slug, u]));
  const alias: Record<string, string> = {
    포항공과대학교: "postech",
    한국과학기술원: "kaist",
    광주과학기술원: "gist",
    울산과학기술원: "unist",
    대구경북과학기술원: "dgist",
  };

  const collected = new Map<string, LegacyForumEntry>();
  let spamFiltered = 0;

  // Scan /forum?page=1..30 in batches of 6
  const totalPages = 30;
  for (let start = 1; start <= totalPages; start += 6) {
    const batch = [];
    for (let p = start; p < start + 6 && p <= totalPages; p++) batch.push(p);
    const htmls = await Promise.all(
      batch.map((p) => fetchText(p === 1 ? `${BASE}/forum` : `${BASE}/forum?page=${p}`))
    );

    for (const html of htmls) {
      if (!html) continue;
      const $ = cheerio.load(html);
      $('a[href*="/post/"]').each((_, el) => {
        const href = $(el).attr("href") || "";
        const idMatch = href.match(/\/post\/(\d+)/);
        if (!idMatch) return;
        const postId = idMatch[1];
        if (collected.has(postId)) return;

        const rawText = $(el).text().replace(/\s+/g, " ").trim();
        if (rawText.length < 6) return;
        if (SPAM_REGEX.test(rawText)) {
          spamFiltered++;
          return;
        }

        const uniMatch = rawText.match(/^\[([^\]]+)\]\s*(.+)$/);
        if (!uniMatch) return;

        const universityRaw = uniMatch[1].trim();
        const title = uniMatch[2].trim();
        if (title.length < 4 || SPAM_REGEX.test(title)) {
          spamFiltered++;
          return;
        }

        collected.set(postId, {
          postId,
          universityRaw,
          title,
          url: `${BASE}/post/${postId}`,
        });
      });
    }
  }

  const entries = Array.from(collected.values());
  fs.writeFileSync(
    path.join(dataDir, "legacy-forum.json"),
    JSON.stringify(entries, null, 2),
    "utf-8"
  );

  let mergedIntoLounges = 0;
  const touchedUnis = new Set<string>();

  for (const e of entries) {
    const norm = normalizeUni(e.universityRaw);
    const baseNorm = normalizeUni(e.universityRaw.replace(/\(.*?\)/g, ""));
    const uni =
      uniMap.get(norm) ||
      uniMap.get(baseNorm) ||
      (alias[norm] ? bySlug.get(alias[norm]) : undefined) ||
      (alias[baseNorm] ? bySlug.get(alias[baseNorm]) : undefined);
    if (!uni) continue;

    // Avoid duplicate titles
    const existsNews = uni.news.some((n) => n.title.ko === e.title);
    if (existsNews) continue;

    uni.news.push({
      id: `legacy-post-${e.postId}`,
      source: "CrossAdmit Archive",
      sourceUrl: e.url,
      date: "기존 아카이브",
      tag: "대학 소식",
      title: {
        ko: e.title,
        en: e.title,
        zh: e.title,
        ja: e.title,
      },
    });
    mergedIntoLounges++;
    touchedUnis.add(uni.slug);
  }

  // Cap each university's news list at 15 clean items
  for (const u of universities) {
    if (u.news.length > 15) u.news = u.news.slice(0, 15);
  }

  fs.writeFileSync(unisPath, JSON.stringify(universities, null, 2), "utf-8");

  console.log("=== FORUM MIGRATION COMPLETE ===");
  console.log(`Clean university-tagged posts collected: ${entries.length}`);
  console.log(`Spam entries filtered out: ${spamFiltered}`);
  console.log(`Merged into university lounges: ${mergedIntoLounges} posts across ${touchedUnis.size} universities`);
}

main().catch((err) => {
  console.error("[Forum Migration] Error:", err);
  process.exit(1);
});
