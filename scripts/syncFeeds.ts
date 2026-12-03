import fs from "fs";
import path from "path";
import * as cheerio from "cheerio";
import type { UniversityProfile, UniversityNewsItem } from "../lib/types";

/**
 * Safe periodic feed sync script (npm run sync-feeds).
 * Pulls Google News RSS / official newsroom RSS for universities and merges
 * up to 3 fresh headlines per university without overwriting curated notices/posts.
 */
async function fetchGoogleNewsRss(query: string): Promise<Array<{ title: string; link: string; pubDate: string; source: string }>> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "CrossAdmitBot/1.0 (+https://crossadmit.com)" },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const xml = await res.text();
    const $ = cheerio.load(xml, { xmlMode: true });
    const items: Array<{ title: string; link: string; pubDate: string; source: string }> = [];
    $("item")
      .slice(0, 3)
      .each((_, el) => {
        const title = $(el).find("title").text().trim();
        const link = $(el).find("link").text().trim();
        const pubDate = $(el).find("pubDate").text().trim();
        const source = $(el).find("source").text().trim() || "Google News";
        if (title && link) {
          items.push({ title, link, pubDate, source });
        }
      });
    return items;
  } catch {
    return [];
  }
}

async function main() {
  const dataPath = path.join(process.cwd(), "data", "universities.json");
  if (!fs.existsSync(dataPath)) {
    console.error("data/universities.json not found. Run `npm run seed` first.");
    process.exit(1);
  }

  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(dataPath, "utf-8"));
  const targetSlugs = process.argv.slice(2);
  const targets =
    targetSlugs.length > 0
      ? universities.filter((u) => targetSlugs.includes(u.slug))
      : universities.slice(0, 12); // Default batch for fast scheduled runs

  let addedCount = 0;

  for (const uni of targets) {
    const query =
      uni.region === "KR"
        ? `"${uni.name.en}" admission OR scholarship OR ranking`
        : `"${uni.name.en}" admissions OR campus OR research`;
    const fetched = await fetchGoogleNewsRss(query);
    if (fetched.length === 0) continue;

    const existingTitles = new Set(uni.news.map((n) => n.title.en.toLowerCase()));
    const fresh: UniversityNewsItem[] = [];
    for (const item of fetched) {
      if (existingTitles.has(item.title.toLowerCase())) continue;
      fresh.push({
        id: `${uni.slug}-rss-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        source: item.source,
        sourceUrl: item.link,
        date: item.pubDate ? new Date(item.pubDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
        tag: "Auto RSS",
        title: {
          ko: item.title,
          en: item.title,
          zh: item.title,
          ja: item.title,
        },
      });
    }
    if (fresh.length > 0) {
      uni.news = [...fresh, ...uni.news].slice(0, 10);
      addedCount += fresh.length;
    }
  }

  fs.writeFileSync(dataPath, JSON.stringify(universities, null, 2), "utf-8");
  console.log(`Feed sync finished. Checked ${targets.length} universities, merged ${addedCount} new headlines.`);
}

main().catch((err) => {
  console.error("Feed sync error:", err);
  process.exit(1);
});
