import fs from "fs";
import path from "path";
import { assertSocialLanguageConsistency, toYoutubeLanguageCode } from "./lib/socialLanguageGuard";

/**
 * Automated YouTube Shorts Uploader for @crossadmit (YouTube Data API v3)
 *
 * Includes a strict Channel ID guard so it NEVER accidentally uploads to another channel (e.g. Chairpedia).
 *
 * Required in `.env.local`:
 *   YOUTUBE_OAUTH_CLIENT_ID=...
 *   YOUTUBE_OAUTH_CLIENT_SECRET=...
 *   YOUTUBE_CROSSADMIT_REFRESH_TOKEN=...
 *   YOUTUBE_CROSSADMIT_CHANNEL_ID=...
 *
 * Usage:
 *   npx tsx scripts/uploadYoutubeShort.ts --file=out/social/harvard-vs-stanford-en.json --privacy=unlisted
 *   npx tsx scripts/uploadYoutubeShort.ts --file=out/social/harvard-vs-stanford-en.json --privacy=public
 */

function loadEnvLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  const p = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(p)) return out;
  for (const line of fs.readFileSync(p, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

async function getAccessToken(clientId: string, clientSecret: string, refreshToken: string): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const json = (await res.json()) as { access_token?: string; error?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(`Failed to refresh YouTube access token: ${JSON.stringify(json)}`);
  }
  return json.access_token;
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const fileArg = process.argv.find((a) => a.startsWith("--file="))?.split("=")[1];
  const privacy = (process.argv.find((a) => a.startsWith("--privacy="))?.split("=")[1] || "unlisted") as
    | "public"
    | "unlisted"
    | "private";

  if (!fileArg) {
    console.error("Usage: npx tsx scripts/uploadYoutubeShort.ts --file=out/social/<name>.json [--privacy=public|unlisted|private]");
    process.exit(1);
  }

  const clientId = env.YOUTUBE_OAUTH_CLIENT_ID;
  const clientSecret = env.YOUTUBE_OAUTH_CLIENT_SECRET;
  const refreshToken = env.YOUTUBE_CROSSADMIT_REFRESH_TOKEN;
  const expectedChannelId = env.YOUTUBE_CROSSADMIT_CHANNEL_ID;

  if (!clientId || !clientSecret || !refreshToken) {
    console.error(
      "Missing YouTube OAuth env vars in .env.local (YOUTUBE_OAUTH_CLIENT_ID, YOUTUBE_OAUTH_CLIENT_SECRET, YOUTUBE_CROSSADMIT_REFRESH_TOKEN). Run scripts/youtubeAuthCrossadmit.ts first."
    );
    process.exit(1);
  }

  const allowMixed = process.argv.includes("--allow-mixed-lang");
  const meta = JSON.parse(fs.readFileSync(path.resolve(fileArg), "utf-8")) as {
    lang?: string;
    aspect?: string;
    mp4Path: string;
    thumbnailPath?: string;
    youtube: { title: string; description: string; tags: string[]; pinnedComment?: string };
  };

  const detectedLang = assertSocialLanguageConsistency({
    platform: "youtube",
    filePath: fileArg,
    explicitLang: meta.lang,
    fields: {
      title: meta.youtube?.title,
      description: meta.youtube?.description,
      tags: meta.youtube?.tags,
      pinnedComment: meta.youtube?.pinnedComment,
    },
    allowMixed,
  });
  const ytLangCode = toYoutubeLanguageCode(detectedLang);
  const mp4Buf = fs.readFileSync(meta.mp4Path);

  const accessToken = await getAccessToken(clientId, clientSecret, refreshToken);

  // Strict Channel Guard
  const chRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const chJson = (await chRes.json()) as {
    items?: Array<{ id: string; snippet?: { title?: string; customUrl?: string } }>;
  };
  const actualChannel = chJson.items?.[0];
  if (!actualChannel) {
    throw new Error("Could not verify authenticated YouTube channel.");
  }
  if (expectedChannelId && actualChannel.id !== expectedChannelId) {
    throw new Error(
      `CHANNEL GUARD ABORT: Authenticated channel is "${actualChannel.snippet?.title}" (${actualChannel.id}), expected "${expectedChannelId}".`
    );
  }
  console.log(`Verified YouTube channel: ${actualChannel.snippet?.title} (${actualChannel.snippet?.customUrl || actualChannel.id})`);

  // Step 1: Initiate resumable upload session
  const snippetBody = {
    snippet: {
      title: meta.youtube.title.slice(0, 100),
      description: meta.youtube.description,
      tags: meta.youtube.tags,
      categoryId: "27", // Education
      ...(ytLangCode
        ? { defaultLanguage: ytLangCode, defaultAudioLanguage: ytLangCode }
        : {}),
    },
    status: {
      privacyStatus: privacy,
      selfDeclaredMadeForKids: false,
    },
  };

  const initRes = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(mp4Buf.length),
        "X-Upload-Content-Type": "video/mp4",
      },
      body: JSON.stringify(snippetBody),
    }
  );

  if (!initRes.ok) {
    throw new Error(`YouTube upload init failed (${initRes.status}): ${await initRes.text()}`);
  }
  const uploadUrl = initRes.headers.get("location");
  if (!uploadUrl) {
    throw new Error("YouTube upload init missing Location header.");
  }

  // Step 2: Upload MP4 bytes
  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(mp4Buf.length),
    },
    body: mp4Buf,
  });

  const putJson = (await putRes.json()) as { id?: string; error?: unknown };
  if (!putRes.ok || !putJson.id) {
    throw new Error(`YouTube binary upload failed (${putRes.status}): ${JSON.stringify(putJson)}`);
  }

  // Step 2.5 (Optional): Upload custom thumbnail for 16:9 long-form videos (or if thumbnailPath is present & < 2MB)
  let thumbnailSet = false;
  if (meta.aspect === "16:9" && meta.thumbnailPath && fs.existsSync(meta.thumbnailPath)) {
    try {
      let thumbBuf: Buffer = fs.readFileSync(meta.thumbnailPath);
      let thumbMime = meta.thumbnailPath.toLowerCase().endsWith(".jpg") ? "image/jpeg" : "image/png";
      if (thumbBuf.length > 1_900_000) {
        const sharpMod = (await import("sharp")).default;
        thumbBuf = await sharpMod(thumbBuf).jpeg({ quality: 88 }).toBuffer();
        thumbMime = "image/jpeg";
      }
      const tRes = await fetch(
        `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(putJson.id)}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": thumbMime,
            "Content-Length": String(thumbBuf.length),
          },
          body: new Uint8Array(thumbBuf),
        }
      );
      thumbnailSet = tRes.ok;
    } catch {
      thumbnailSet = false;
    }
  }

  // Step 3 (Optional): Auto-post top engagement comment with exact VS link if youtube.force-ssl scope is granted
  let commentPosted = false;
  if (meta.youtube.pinnedComment) {
    try {
      const cRes = await fetch("https://www.googleapis.com/youtube/v3/commentThreads?part=snippet", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          snippet: {
            videoId: putJson.id,
            topLevelComment: {
              snippet: {
                textOriginal: meta.youtube.pinnedComment,
              },
            },
          },
        }),
      });
      commentPosted = cRes.ok;
    } catch {
      commentPosted = false;
    }
  }

  const isLongForm = meta.aspect === "16:9";
  console.log(
    JSON.stringify(
      {
        success: true,
        platform: "youtube",
        channel: actualChannel.snippet?.customUrl || actualChannel.snippet?.title,
        videoId: putJson.id,
        url: isLongForm
          ? `https://www.youtube.com/watch?v=${putJson.id}`
          : `https://www.youtube.com/shorts/${putJson.id}`,
        privacy,
        thumbnailSet,
        commentPosted,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[uploadYoutubeShort] Fatal:", err);
  process.exit(1);
});
