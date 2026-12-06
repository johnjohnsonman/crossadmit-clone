import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

/**
 * CrossAdmit Multi-Format Creative Queue & Daily Rotation Publisher
 *
 * Rotates across all 5 human-crafted visual formats (campus-editorial, student-receipts,
 * swiss-debate, upsets-countdown, data-tiers) + EN/KR matchups + IG Carousel vs Reel mix
 * so @crossadmit NEVER looks repetitive or automated!
 *
 * Usage:
 *   npx tsx scripts/publishCreativeQueue.ts --render-all
 *   npx tsx scripts/publishCreativeQueue.ts --publish-next=1 --privacy=public
 */

interface QueueItem {
  id: string;
  format: "campus-editorial" | "student-receipts" | "swiss-debate" | "upsets-countdown" | "data-tiers";
  pair?: string;
  lang: "en" | "ko";
  igMode: "carousel" | "reel";
}

export const CREATIVE_QUEUE: QueueItem[] = [
  // Launch Experimental Batch (4 totally distinct visual formats!)
  { id: "ucla-vs-uc-berkeley-campus-editorial-en", format: "campus-editorial", pair: "ucla-vs-uc-berkeley", lang: "en", igMode: "reel" },
  { id: "mit-vs-stanford-student-receipts-en", format: "student-receipts", pair: "mit-vs-stanford", lang: "en", igMode: "carousel" },
  { id: "yonsei-vs-korea-swiss-debate-ko", format: "swiss-debate", pair: "yonsei-vs-korea", lang: "ko", igMode: "carousel" },
  { id: "upsets-top5-en", format: "upsets-countdown", lang: "en", igMode: "carousel" },

  // Queued Daily Rotation Library (Switched to REEL-first after 24h A/B test proved Reels = 148 views vs Carousels = 0 reach on 0-follower account!)
  { id: "global-tiers-en", format: "data-tiers", lang: "en", igMode: "reel" },
  { id: "harvard-vs-yale-campus-editorial-en", format: "campus-editorial", pair: "harvard-vs-yale", lang: "en", igMode: "reel" },
  { id: "snu-vs-kaist-student-receipts-ko", format: "student-receipts", pair: "snu-vs-kaist", lang: "ko", igMode: "reel" },
  { id: "waterloo-vs-utoronto-swiss-debate-en", format: "swiss-debate", pair: "waterloo-vs-utoronto", lang: "en", igMode: "reel" },
  { id: "ucla-vs-usc-campus-editorial-en", format: "campus-editorial", pair: "ucla-vs-usc", lang: "en", igMode: "reel" },
  { id: "nus-vs-ntu-sg-swiss-debate-en", format: "swiss-debate", pair: "nus-vs-ntu-sg", lang: "en", igMode: "reel" },
  { id: "nyu-vs-upenn-student-receipts-en", format: "student-receipts", pair: "nyu-vs-upenn", lang: "en", igMode: "reel" },
  { id: "skku-vs-hanyang-campus-editorial-ko", format: "campus-editorial", pair: "skku-vs-hanyang", lang: "ko", igMode: "reel" },
  // Wave 2 Expanded High-Sample Global Rotation (+12 viral real-data matchups, EVERY item has real n>=11!)
  { id: "harvard-vs-princeton-swiss-debate-en", format: "swiss-debate", pair: "harvard-vs-princeton", lang: "en", igMode: "reel" },
  { id: "snu-vs-yonsei-campus-editorial-ko", format: "campus-editorial", pair: "snu-vs-yonsei", lang: "ko", igMode: "reel" },
  { id: "columbia-vs-upenn-student-receipts-en", format: "student-receipts", pair: "columbia-vs-upenn", lang: "en", igMode: "reel" },
  { id: "stanford-vs-yale-campus-editorial-en", format: "campus-editorial", pair: "stanford-vs-yale", lang: "en", igMode: "reel" },
  { id: "oxford-vs-cambridge-campus-editorial-en", format: "campus-editorial", pair: "oxford-vs-cambridge", lang: "en", igMode: "reel" },
  { id: "uc-berkeley-vs-usc-swiss-debate-en", format: "swiss-debate", pair: "uc-berkeley-vs-usc", lang: "en", igMode: "reel" },
  { id: "duke-vs-northwestern-campus-editorial-en", format: "campus-editorial", pair: "duke-vs-northwestern", lang: "en", igMode: "reel" },
  { id: "gatech-vs-uiuc-swiss-debate-en", format: "swiss-debate", pair: "gatech-vs-uiuc", lang: "en", igMode: "reel" },
  { id: "harvard-vs-upenn-student-receipts-en", format: "student-receipts", pair: "harvard-vs-upenn", lang: "en", igMode: "reel" },
  { id: "princeton-vs-stanford-campus-editorial-en", format: "campus-editorial", pair: "princeton-vs-stanford", lang: "en", igMode: "reel" },
  { id: "sogang-vs-skku-student-receipts-ko", format: "student-receipts", pair: "sogang-vs-skku", lang: "ko", igMode: "reel" },
  { id: "duke-vs-stanford-student-receipts-en", format: "student-receipts", pair: "duke-vs-stanford", lang: "en", igMode: "reel" },
  // Wave 3 Global + East Asia + Ivy Debate Expansion (+12 high-controversy matchups)
  { id: "harvard-vs-stanford-swiss-debate-en", format: "swiss-debate", pair: "harvard-vs-stanford", lang: "en", igMode: "reel" },
  { id: "mit-vs-harvard-campus-editorial-en", format: "campus-editorial", pair: "mit-vs-harvard", lang: "en", igMode: "reel" },
  { id: "yale-vs-princeton-swiss-debate-en", format: "swiss-debate", pair: "yale-vs-princeton", lang: "en", igMode: "reel" },
  { id: "snu-vs-korea-swiss-debate-ko", format: "swiss-debate", pair: "snu-vs-korea", lang: "ko", igMode: "reel" },
  { id: "kaist-vs-postech-campus-editorial-ko", format: "campus-editorial", pair: "kaist-vs-postech", lang: "ko", igMode: "reel" },
  { id: "utokyo-vs-kyoto-campus-editorial-en", format: "campus-editorial", pair: "utokyo-vs-kyoto", lang: "en", igMode: "reel" },
  { id: "waseda-vs-keio-swiss-debate-en", format: "swiss-debate", pair: "waseda-vs-keio", lang: "en", igMode: "reel" },
  { id: "tsinghua-vs-peking-campus-editorial-en", format: "campus-editorial", pair: "tsinghua-vs-peking", lang: "en", igMode: "reel" },
  { id: "cmu-vs-mit-student-receipts-en", format: "student-receipts", pair: "cmu-vs-mit", lang: "en", igMode: "reel" },
  { id: "imperial-vs-ucl-swiss-debate-en", format: "swiss-debate", pair: "imperial-vs-ucl", lang: "en", igMode: "reel" },
  { id: "cornell-vs-brown-student-receipts-en", format: "student-receipts", pair: "cornell-vs-brown", lang: "en", igMode: "reel" },
  { id: "ucla-vs-ucsd-swiss-debate-en", format: "swiss-debate", pair: "ucla-vs-ucsd", lang: "en", igMode: "reel" },
];

interface PublishedRecord {
  id: string;
  format: string;
  igMode: string;
  youtubeUrl?: string;
  instagramMediaId?: string;
  publishedAt: string;
}

function runTsx(script: string, args: string[]): string {
  const tsxCli = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
  return execFileSync(process.execPath, [tsxCli, script, ...args], {
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function main() {
  const renderAll = process.argv.includes("--render-all");
  const publishCount = Number(process.argv.find((a) => a.startsWith("--publish-next="))?.split("=")[1] || "0");
  const privacy = process.argv.find((a) => a.startsWith("--privacy="))?.split("=")[1] || "public";
  const studioDir = path.join(process.cwd(), "out", "social", "studio");
  fs.mkdirSync(studioDir, { recursive: true });
  const logPath = path.join(studioDir, "published-queue.json");
  const published: PublishedRecord[] = fs.existsSync(logPath)
    ? JSON.parse(fs.readFileSync(logPath, "utf-8"))
    : [];
  const publishedIds = new Set(published.map((p) => p.id));

  if (renderAll) {
    let rendered = 0;
    for (const item of CREATIVE_QUEUE) {
      const jsonFile = path.join(studioDir, `${item.id}.json`);
      if (fs.existsSync(jsonFile)) continue;
      const args = [`--format=${item.format}`, `--lang=${item.lang}`];
      if (item.pair) args.push(`--pair=${item.pair}`);
      console.log(`[Render] ${item.id} (${item.format})...`);
      runTsx("scripts/renderCreativeStudio.ts", args);
      rendered++;
    }
    console.log(JSON.stringify({ action: "render-all", newlyRendered: rendered, totalQueue: CREATIVE_QUEUE.length }, null, 2));
    return;
  }

  if (publishCount > 0) {
    const pending = CREATIVE_QUEUE.filter((item) => !publishedIds.has(item.id)).slice(0, publishCount);
    const results: PublishedRecord[] = [];

    for (const item of pending) {
      const jsonFile = path.join(studioDir, `${item.id}.json`);
      if (!fs.existsSync(jsonFile)) {
        const args = [`--format=${item.format}`, `--lang=${item.lang}`];
        if (item.pair) args.push(`--pair=${item.pair}`);
        runTsx("scripts/renderCreativeStudio.ts", args);
      }

      const rec: PublishedRecord = {
        id: item.id,
        format: item.format,
        igMode: item.igMode,
        publishedAt: new Date().toISOString(),
      };

      try {
        const ytOut = runTsx("scripts/uploadYoutubeShort.ts", [`--file=${jsonFile}`, `--privacy=${privacy}`]);
        const m = ytOut.match(/https:\/\/www\.youtube\.com\/shorts\/[A-Za-z0-9_-]+/);
        if (m) rec.youtubeUrl = m[0];
        console.log(`[YT OK] ${item.id} -> ${rec.youtubeUrl}`);
      } catch (e) {
        console.error(`[YT ERR] ${item.id}:`, e instanceof Error ? e.message : e);
      }

      try {
        const igOut = runTsx("scripts/uploadInstagramMedia.ts", [`--file=${jsonFile}`, `--mode=${item.igMode}`]);
        const m = igOut.match(/"mediaId":\s*"([^"]+)"/);
        if (m) rec.instagramMediaId = m[1];
        console.log(`[IG OK] ${item.id} (${item.igMode}) -> ${rec.instagramMediaId}`);
      } catch (e) {
        console.error(`[IG ERR] ${item.id}:`, e instanceof Error ? e.message : e);
      }

      if (rec.youtubeUrl || rec.instagramMediaId) {
        published.push(rec);
        results.push(rec);
        fs.writeFileSync(logPath, JSON.stringify(published, null, 2), "utf-8");
      }
    }

    console.log(JSON.stringify({ publishedNow: results, totalPublished: published.length }, null, 2));
    return;
  }

  console.log(
    JSON.stringify(
      {
        queueLength: CREATIVE_QUEUE.length,
        publishedCount: published.length,
        remaining: CREATIVE_QUEUE.filter((i) => !publishedIds.has(i.id)).map((i) => i.id),
      },
      null,
      2
    )
  );
}

main();
