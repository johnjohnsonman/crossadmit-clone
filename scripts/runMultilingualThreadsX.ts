import fs from "fs";
import path from "path";
import { generateSocialPostForPair } from "./generateAiSocialPost";
import { publishToThreads } from "./uploadThreadsPost";
import { publishToX } from "./uploadXPost";

/**
 * Daily Multilingual AI Auto-Drop Orchestrator for Threads & X (@crossadmit)
 *
 * Rotates automatically through high-engagement global & Korean rivalries across
 * KO, EN, JA, ZH, PT, ES (never repeating already-published pairs!) and posts:
 *   - Main post: AI-written native hook + 1080x1350 viral VS comparison PNG card (NO link for max reach)
 *   - Self-reply: 2-line data insight + crossadmit.com/vs/...?lang=xx
 *
 * Usage:
 *   npx tsx scripts/runMultilingualThreadsX.ts --dry-run --count=3
 *   npx tsx scripts/runMultilingualThreadsX.ts --platform=threads --count=2
 *   npx tsx scripts/runMultilingualThreadsX.ts --platform=both --count=2
 */

const ROTATION_QUEUE: Array<{ pair: string; lang: "ko" | "en" | "ja" | "zh" | "es" | "pt" }> = [
  { pair: "snu-vs-ajou", lang: "ko" },
  { pair: "harvard-vs-stanford", lang: "en" },
  { pair: "utokyo-vs-kyoto", lang: "ja" },
  { pair: "iit-bombay-vs-iit-delhi", lang: "en" },
  { pair: "usp-vs-unicamp", lang: "pt" },
  { pair: "yonsei-vs-korea", lang: "ko" },
  { pair: "mit-vs-stanford", lang: "en" },
  { pair: "waseda-vs-keio", lang: "ja" },
  { pair: "tsinghua-vs-peking", lang: "zh" },
  { pair: "unam-vs-tec-monterrey", lang: "es" },
  { pair: "skku-vs-hanyang", lang: "ko" },
  { pair: "oxford-vs-cambridge", lang: "en" },
  { pair: "ucla-vs-uc-berkeley", lang: "en" },
  { pair: "osaka-vs-tohoku", lang: "ja" },
  { pair: "kaist-vs-snu", lang: "ko" },
  { pair: "eth-zurich-vs-epfl", lang: "en" },
];

const HISTORY_PATH = path.join(process.cwd(), "output", "social-posts", "posted-history.json");

interface HistoryEntry {
  key: string;
  platform: string;
  postId: string;
  postedAt: string;
}

function loadHistory(): HistoryEntry[] {
  if (!fs.existsSync(HISTORY_PATH)) return [];
  try {
    return JSON.parse(fs.readFileSync(HISTORY_PATH, "utf-8")) as HistoryEntry[];
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryEntry[]) {
  fs.mkdirSync(path.dirname(HISTORY_PATH), { recursive: true });
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(items, null, 2), "utf-8");
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const platform = (args.find((a) => a.startsWith("--platform="))?.slice(11) || "both") as
    | "threads"
    | "x"
    | "both";
  const count = Number(args.find((a) => a.startsWith("--count="))?.slice(8) || "2");

  const history = loadHistory();
  const doneKeys = new Set(history.map((h) => `${h.platform}:${h.key}`));

  const picked: typeof ROTATION_QUEUE = [];
  for (const item of ROTATION_QUEUE) {
    if (picked.length >= count) break;
    const key = `${item.pair}:${item.lang}`;
    const needsThreads = (platform === "threads" || platform === "both") && !doneKeys.has(`threads:${key}`);
    const needsX = (platform === "x" || platform === "both") && !doneKeys.has(`x:${key}`);
    if (needsThreads || needsX || dryRun) {
      picked.push(item);
    }
  }

  console.log(
    `[Multilingual Drop] Running ${picked.length} item(s) | platform=${platform} | dryRun=${dryRun}`
  );

  for (const item of picked) {
    const key = `${item.pair}:${item.lang}`;
    console.log(`\n─── Generating ${key} ───`);
    const manifestPath = await generateSocialPostForPair(item.pair, item.lang);

    if (platform === "threads" || platform === "both") {
      if (dryRun || !doneKeys.has(`threads:${key}`)) {
        const res = await publishToThreads(manifestPath, { dryRun });
        if (!dryRun) {
          history.push({
            key,
            platform: "threads",
            postId: res.postId,
            postedAt: new Date().toISOString(),
          });
          saveHistory(history);
        }
      }
    }

    if (platform === "x" || platform === "both") {
      if (dryRun || !doneKeys.has(`x:${key}`)) {
        const res = await publishToX(manifestPath, { dryRun });
        if (!dryRun) {
          history.push({
            key,
            platform: "x",
            postId: res.tweetId,
            postedAt: new Date().toISOString(),
          });
          saveHistory(history);
        }
      }
    }
  }
}

main().catch((e) => {
  console.error("[runMultilingualThreadsX] Error:", e);
  process.exit(1);
});
