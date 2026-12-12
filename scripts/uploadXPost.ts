import fs from "fs";
import path from "path";
import crypto from "crypto";
import { loadEnvLocal, type SocialPostManifest } from "./uploadThreadsPost";
import { assertSocialLanguageConsistency } from "./lib/socialLanguageGuard";

/**
 * Official X (Twitter) API v2 Auto-Publisher with OAuth 1.0a signing (zero external deps!)
 *
 * Strategy:
 *  1. Upload 4:5 comparison PNG via v1.1 media/upload.json
 *  2. Publish main tweet (text + image, NO external URL -> 3-5x organic reach + lowest API cost!)
 *  3. Auto-publish self-reply 3s later with the crossadmit.com/vs/... link
 *
 * Required in `.env.local`:
 *   X_API_KEY=...
 *   X_API_SECRET=...
 *   X_ACCESS_TOKEN=...
 *   X_ACCESS_TOKEN_SECRET=...
 *
 * Usage:
 *   npx tsx scripts/uploadXPost.ts --file=output/social-posts/snu-vs-ajou-ko.json
 *   npx tsx scripts/uploadXPost.ts --file=output/social-posts/snu-vs-ajou-ko.json --dry-run
 */

function pctEncode(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function buildOAuth1Header(opts: {
  method: "POST" | "GET";
  url: string;
  consumerKey: string;
  consumerSecret: string;
  token: string;
  tokenSecret: string;
  extraParams?: Record<string, string>;
}): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: opts.consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: opts.token,
    oauth_version: "1.0",
  };

  const allParams: Record<string, string> = {
    ...(opts.extraParams || {}),
    ...oauthParams,
  };

  const paramString = Object.keys(allParams)
    .sort()
    .map((k) => `${pctEncode(k)}=${pctEncode(allParams[k])}`)
    .join("&");

  const baseUrl = opts.url.split("?")[0];
  const baseString = `${opts.method.toUpperCase()}&${pctEncode(baseUrl)}&${pctEncode(paramString)}`;
  const signingKey = `${pctEncode(opts.consumerSecret)}&${pctEncode(opts.tokenSecret)}`;
  const signature = crypto.createHmac("sha1", signingKey).update(baseString).digest("base64");

  const headerParams: Record<string, string> = { ...oauthParams, oauth_signature: signature };
  const joined = Object.keys(headerParams)
    .sort()
    .map((k) => `${pctEncode(k)}="${pctEncode(headerParams[k])}"`)
    .join(", ");

  return `OAuth ${joined}`;
}

async function uploadXMedia(
  creds: { apiKey: string; apiSecret: string; accessToken: string; accessSecret: string },
  imagePath: string
): Promise<string> {
  const url = "https://upload.twitter.com/1.1/media/upload.json";
  const b64 = fs.readFileSync(imagePath).toString("base64");
  const auth = buildOAuth1Header({
    method: "POST",
    url,
    consumerKey: creds.apiKey,
    consumerSecret: creds.apiSecret,
    token: creds.accessToken,
    tokenSecret: creds.accessSecret,
    extraParams: { media_data: b64 },
  });

  const body = new URLSearchParams({ media_data: b64 });
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: auth,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const json = (await res.json()) as { media_id_string?: string; errors?: unknown };
  if (!res.ok || !json.media_id_string) {
    throw new Error(`X media upload failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json.media_id_string;
}

async function createTweet(
  creds: { apiKey: string; apiSecret: string; accessToken: string; accessSecret: string },
  payload: Record<string, unknown>
): Promise<string> {
  const url = "https://api.x.com/2/tweets";
  const auth = buildOAuth1Header({
    method: "POST",
    url,
    consumerKey: creds.apiKey,
    consumerSecret: creds.apiSecret,
    token: creds.accessToken,
    tokenSecret: creds.accessSecret,
  });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: auth,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as { data?: { id?: string }; detail?: string; errors?: unknown };
  if (!res.ok || !json.data?.id) {
    throw new Error(`X tweet create failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json.data.id;
}

export async function publishToX(
  manifestPath: string,
  opts?: { dryRun?: boolean }
): Promise<{ tweetId: string; replyId?: string; dryRun?: boolean }> {
  const env = { ...loadEnvLocal(), ...process.env };
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as SocialPostManifest;

  assertSocialLanguageConsistency({
    platform: "x",
    filePath: manifestPath,
    explicitLang: manifest.lang,
    fields: {
      xText: manifest.x.text,
      xReply: manifest.x.replyText,
    },
  });

  if (opts?.dryRun) {
    console.log("[X DRY-RUN] Main tweet:\n", manifest.x.text);
    if (manifest.x.replyText) {
      console.log("[X DRY-RUN] Auto self-reply:\n", manifest.x.replyText);
    }
    return { tweetId: "dry-run", dryRun: true };
  }

  const creds = {
    apiKey: env.X_API_KEY || "",
    apiSecret: env.X_API_SECRET || "",
    accessToken: env.X_ACCESS_TOKEN || "",
    accessSecret: env.X_ACCESS_TOKEN_SECRET || "",
  };
  if (!creds.apiKey || !creds.apiSecret || !creds.accessToken || !creds.accessSecret) {
    throw new Error(
      "Missing X_API_KEY / X_API_SECRET / X_ACCESS_TOKEN / X_ACCESS_TOKEN_SECRET in .env.local"
    );
  }

  let mediaId: string | undefined;
  if (manifest.imagePath && fs.existsSync(manifest.imagePath)) {
    mediaId = await uploadXMedia(creds, manifest.imagePath);
  }

  const tweetPayload: Record<string, unknown> = { text: manifest.x.text };
  if (mediaId) {
    tweetPayload.media = { media_ids: [mediaId] };
  }
  const tweetId = await createTweet(creds, tweetPayload);

  let replyId: string | undefined;
  if (manifest.x.replyText) {
    await new Promise((r) => setTimeout(r, 2500));
    replyId = await createTweet(creds, {
      text: manifest.x.replyText,
      reply: { in_reply_to_tweet_id: tweetId },
    });
  }

  console.log(`[X] Published tweetId=${tweetId}${replyId ? ` replyId=${replyId}` : ""}`);
  return { tweetId, replyId };
}

async function main() {
  const args = process.argv.slice(2);
  const fileArg = args.find((a) => a.startsWith("--file="))?.slice(7);
  const dryRun = args.includes("--dry-run");
  if (!fileArg) {
    console.error("Usage: npx tsx scripts/uploadXPost.ts --file=<manifest.json> [--dry-run]");
    process.exit(1);
  }
  await publishToX(path.resolve(fileArg), { dryRun });
}

if (require.main === module) {
  main().catch((e) => {
    console.error("[uploadXPost] Error:", e);
    process.exit(1);
  });
}
