import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

/**
 * Multi-Format Experimental Batch Publisher for @crossadmit
 *
 * Publishes 8 completely distinct experimental formats to:
 *   - Instagram @crossadmit (ALL 9:16 REELS for maximum non-follower organic reach!)
 *   - YouTube @crossadmit (gracefully stops YT if daily 10,000-unit upload quota caps, never blocking IG!)
 */

const BATCH = [
  { id: "guess-quiz-3rounds-en", format: "I: 3-2-1 Countdown Quiz", file: "out/social/motion/guess-quiz-3rounds-en.json" },
  { id: "group-chat-mit-stanford-en", format: "J1: iMessage Chat (EN)", file: "out/social/motion/group-chat-mit-stanford-en.json" },
  { id: "group-chat-snu-kaist-ko", format: "J2: 단톡방 고민 (KR)", file: "out/social/motion/group-chat-snu-kaist-ko.json" },
  { id: "us-top8-bracket-en", format: "G1: US Top 8 Bracket", file: "out/social/motion/us-top8-bracket-en.json" },
  { id: "kr-top8-bracket-ko", format: "G2: 한국 Top 8 토너먼트", file: "out/social/motion/kr-top8-bracket-ko.json" },
  { id: "harvard-vs-stanford-bar-race-en", format: "F: 24fps Bar-Race", file: "out/social/motion/harvard-vs-stanford-bar-race-en.json" },
  { id: "stat-duel-columbia-upenn-en", format: "K: 5-Round Stat Duel", file: "out/social/motion/stat-duel-columbia-upenn-en.json" },
  { id: "global-tiers-en", format: "E: S-C Data Tiers", file: "out/social/studio/global-tiers-en.json" },
];

function runTsx(script: string, args: string[]): string {
  const tsxCli = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
  return execFileSync(process.execPath, [tsxCli, script, ...args], {
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function main() {
  const logPath = path.join(process.cwd(), "out", "social", "motion", "experiment-batch-log.json");
  const results: Array<{
    id: string;
    format: string;
    youtubeUrl?: string;
    youtubeStatus: string;
    instagramMediaId?: string;
    instagramStatus: string;
  }> = [];

  let ytQuotaHit = false;

  for (const item of BATCH) {
    const rec: (typeof results)[number] = {
      id: item.id,
      format: item.format,
      youtubeStatus: "skipped",
      instagramStatus: "pending",
    };

    // 1. YouTube upload (stop gracefully on daily upload quota limit)
    if (!ytQuotaHit) {
      try {
        const out = runTsx("scripts/uploadYoutubeShort.ts", [`--file=${item.file}`, "--privacy=public"]);
        const m = out.match(/https:\/\/www\.youtube\.com\/shorts\/[A-Za-z0-9_-]+/);
        rec.youtubeUrl = m ? m[0] : undefined;
        rec.youtubeStatus = "published";
        console.log(`[YT OK] ${item.id} -> ${rec.youtubeUrl}`);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (/quota|uploadLimitExceeded|rateLimitExceeded|403/i.test(msg)) {
          ytQuotaHit = true;
          rec.youtubeStatus = "quota-deferred";
          console.log(`[YT QUOTA] Daily limit reached at ${item.id}. Deferring remaining YT uploads to tomorrow.`);
        } else {
          rec.youtubeStatus = `err: ${msg.slice(0, 120)}`;
          console.error(`[YT ERR] ${item.id}:`, msg.slice(0, 160));
        }
      }
    } else {
      rec.youtubeStatus = "quota-deferred";
    }

    // 2. Instagram 9:16 Reel upload
    try {
      const out = runTsx("scripts/uploadInstagramMedia.ts", [`--file=${item.file}`, "--mode=reel"]);
      const m = out.match(/"mediaId":\s*"([^"]+)"/);
      rec.instagramMediaId = m ? m[1] : undefined;
      rec.instagramStatus = "published-reel";
      console.log(`[IG REEL OK] ${item.id} -> ${rec.instagramMediaId}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      rec.instagramStatus = `err: ${msg.slice(0, 120)}`;
      console.error(`[IG ERR] ${item.id}:`, msg.slice(0, 160));
    }

    results.push(rec);
    fs.writeFileSync(logPath, JSON.stringify(results, null, 2), "utf-8");
    // Polite 5-second spacing between posts
    await new Promise((r) => setTimeout(r, 5000));
  }

  console.log(JSON.stringify({ status: "done", total: results.length, results }, null, 2));
}

main().catch((err) => {
  console.error("[publishExperimentBatch] Fatal:", err);
  process.exit(1);
});
