import fs from "fs";
import path from "path";

/**
 * CrossAdmit Multi-Format Experiment Leaderboard Analyzer
 *
 * Pulls live performance metrics from BOTH YouTube Data API v3 (@crossadmit)
 * and Instagram Graph API v21.0 (@crossadmit) across every published post
 * so we can immediately identify the winning visual formats and double down on them!
 *
 * Usage:
 *   npx tsx scripts/analyzeSocialExperiment.ts
 */

function loadEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  const p = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(p)) return out;
  for (const line of fs.readFileSync(p, "utf-8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^"|"$/g, "");
    if (v && v !== "[SENSITIVE]") out[k] = v;
  }
  return out;
}

async function main() {
  const env = loadEnv();

  // 1. YouTube Channel Videos (via uploads playlist -> videos.list statistics)
  const ytRows: Array<{ id: string; title: string; views: number; likes: number; comments: number; publishedAt: string }> = [];
  if (env.YOUTUBE_OAUTH_CLIENT_ID && env.YOUTUBE_OAUTH_CLIENT_SECRET && env.YOUTUBE_CROSSADMIT_REFRESH_TOKEN) {
    const tokRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.YOUTUBE_OAUTH_CLIENT_ID,
        client_secret: env.YOUTUBE_OAUTH_CLIENT_SECRET,
        refresh_token: env.YOUTUBE_CROSSADMIT_REFRESH_TOKEN,
        grant_type: "refresh_token",
      }),
    });
    const tok = (await tokRes.json()) as { access_token?: string };
    if (tok.access_token) {
      const chRes = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=contentDetails,statistics&id=${env.YOUTUBE_CROSSADMIT_CHANNEL_ID}`,
        { headers: { Authorization: `Bearer ${tok.access_token}` } }
      );
      const ch = (await chRes.json()) as {
        items?: Array<{
          contentDetails?: { relatedPlaylists?: { uploads?: string } };
          statistics?: Record<string, string>;
        }>;
      };
      const uploadsId = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      console.log("YOUTUBE_CHANNEL_STATS:", JSON.stringify(ch.items?.[0]?.statistics || {}));

      if (uploadsId) {
        const plRes = await fetch(
          `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${uploadsId}`,
          { headers: { Authorization: `Bearer ${tok.access_token}` } }
        );
        const pl = (await plRes.json()) as { items?: Array<{ contentDetails?: { videoId?: string } }> };
        const ids = (pl.items || []).map((x) => x.contentDetails?.videoId).filter(Boolean) as string[];
        if (ids.length > 0) {
          const vRes = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${ids.join(",")}`,
            { headers: { Authorization: `Bearer ${tok.access_token}` } }
          );
          const vJson = (await vRes.json()) as {
            items?: Array<{
              id: string;
              snippet?: { title?: string; publishedAt?: string };
              statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
            }>;
          };
          for (const it of vJson.items || []) {
            ytRows.push({
              id: it.id,
              title: it.snippet?.title || "",
              views: Number(it.statistics?.viewCount || 0),
              likes: Number(it.statistics?.likeCount || 0),
              comments: Number(it.statistics?.commentCount || 0),
              publishedAt: it.snippet?.publishedAt || "",
            });
          }
        }
      }
    }
  }
  ytRows.sort((a, b) => b.views - a.views);

  // 2. Instagram Media + Insights
  const igRows: Array<{
    id: string;
    type: string;
    views: number;
    reach: number;
    likes: number;
    saved: number;
    shares: number;
    title: string;
    permalink: string;
  }> = [];

  if (env.INSTAGRAM_CROSSADMIT_ACCESS_TOKEN && env.INSTAGRAM_CROSSADMIT_USER_ID) {
    const tok = env.INSTAGRAM_CROSSADMIT_ACCESS_TOKEN;
    const igId = env.INSTAGRAM_CROSSADMIT_USER_ID;
    const pRes = await fetch(
      `https://graph.facebook.com/v21.0/${igId}?fields=username,followers_count,media_count&access_token=${encodeURIComponent(tok)}`
    );
    console.log("INSTAGRAM_PROFILE:", JSON.stringify(await pRes.json()));

    const mRes = await fetch(
      `https://graph.facebook.com/v21.0/${igId}/media?fields=id,media_type,media_product_type,caption,like_count,comments_count,permalink&limit=30&access_token=${encodeURIComponent(
        tok
      )}`
    );
    const mJson = (await mRes.json()) as {
      data?: Array<{
        id: string;
        media_type: string;
        media_product_type: string;
        caption?: string;
        like_count?: number;
        permalink?: string;
      }>;
    };
    for (const m of mJson.data || []) {
      const ins: Record<string, number> = {};
      try {
        const iRes = await fetch(
          `https://graph.facebook.com/v21.0/${m.id}/insights?metric=views,reach,saved,shares&access_token=${encodeURIComponent(tok)}`
        );
        const iJson = (await iRes.json()) as { data?: Array<{ name: string; values?: Array<{ value: number }> }> };
        for (const r of iJson.data || []) ins[r.name] = r.values?.[0]?.value || 0;
      } catch {
        // ignore
      }
      igRows.push({
        id: m.id,
        type: `${m.media_product_type}/${m.media_type}`,
        views: ins.views || 0,
        reach: ins.reach || 0,
        likes: m.like_count || 0,
        saved: ins.saved || 0,
        shares: ins.shares || 0,
        title: (m.caption || "").split("\n")[0].slice(0, 62),
        permalink: m.permalink || "",
      });
    }
  }
  igRows.sort((a, b) => b.views - a.views);

  console.log("\n=== YOUTUBE LEADERBOARD ===");
  console.log(JSON.stringify(ytRows, null, 2));
  console.log("\n=== INSTAGRAM LEADERBOARD ===");
  console.log(JSON.stringify(igRows, null, 2));
}

main().catch((err) => {
  console.error("[analyzeSocialExperiment] Fatal:", err);
  process.exit(1);
});
