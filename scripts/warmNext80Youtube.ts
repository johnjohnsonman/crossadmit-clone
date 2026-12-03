import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

/**
 * Safe YouTube Pre-Warmer for the next 80 uncached global universities.
 * Respects YouTube Data API v3 daily quota (10,000 units/day = ~80-95 calls/day)
 * and stops gracefully immediately upon quota fallback.
 *
 * Run after 00:00 PT (17:00 KST) daily reset:
 *   npx tsx scripts/warmNext80Youtube.ts
 */

async function main() {
  const unis: UniversityProfile[] = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "data", "universities.json"), "utf-8")
  );

  // Prioritize global marquee universities across all 12 regions sorted by yieldRate
  const ordered = [...unis].sort((a, b) => b.yieldRate - a.yieldRate);

  let checked = 0;
  let alreadyCached = 0;
  let newlyFetched = 0;
  let consecutiveFallbacks = 0;
  const newlyCachedSlugs: string[] = [];

  for (const u of ordered) {
    if (newlyFetched >= 80) break;
    checked++;
    try {
      const res = await fetch(
        `https://www.crossadmit.com/api/universities/${encodeURIComponent(u.slug)}/youtube`,
        { signal: AbortSignal.timeout(15000) }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        source?: string;
        videos?: unknown[];
      };

      if (json.source === "supabase-cache") {
        alreadyCached++;
        consecutiveFallbacks = 0;
      } else if (json.source === "youtube-api" && (json.videos?.length || 0) > 0) {
        newlyFetched++;
        newlyCachedSlugs.push(u.slug);
        consecutiveFallbacks = 0;
        console.log(`[NEW ${newlyFetched}/80] ${u.slug} (${u.region}) -> ${json.videos?.length} videos cached`);
        await new Promise((r) => setTimeout(r, 350));
      } else {
        consecutiveFallbacks++;
        if (consecutiveFallbacks >= 4) {
          console.log("YouTube daily API quota reached (4 consecutive fallbacks). Stopping cleanly.");
          break;
        }
      }
    } catch {
      // ignore transient network blip
    }
  }

  console.log(
    JSON.stringify(
      {
        checked,
        alreadyCached,
        newlyFetched,
        totalCachedEstimate: alreadyCached + newlyFetched,
        sampleNew: newlyCachedSlugs.slice(0, 15),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[warmNext80Youtube] Fatal:", err);
  process.exit(1);
});
