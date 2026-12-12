import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { assertSocialLanguageConsistency } from "./lib/socialLanguageGuard";

/**
 * Official Meta Threads API Auto-Publisher for @crossadmit (graph.threads.net/v1.0)
 *
 * 100% FREE official API (up to 250 posts/24h, 500 chars, image + auto self-reply link).
 *
 * Required in `.env.local`:
 *   THREADS_CROSSADMIT_USER_ID=...        (Threads User ID, e.g. 2681234...)
 *   THREADS_CROSSADMIT_ACCESS_TOKEN=...   (60-day long-lived Threads token with threads_content_publish)
 *
 * Usage:
 *   npx tsx scripts/uploadThreadsPost.ts --file=output/social-posts/snu-vs-ajou-ko.json
 *   npx tsx scripts/uploadThreadsPost.ts --file=output/social-posts/snu-vs-ajou-ko.json --dry-run
 *   npx tsx scripts/uploadThreadsPost.ts --refresh-token
 */

const THREADS_BASE = "https://graph.threads.net/v1.0";
const BUCKET_NAME = "crossadmit-social";

export function loadEnvLocal(): Record<string, string> {
  const out: Record<string, string> = {};
  const p = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(p)) return out;
  for (const line of fs.readFileSync(p, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, "")
      .replace(/\\r|\\n/g, "")
      .trim();
  }
  return out;
}

async function uploadPublicImage(
  env: Record<string, string | undefined>,
  localPath: string
): Promise<string> {
  const sbUrl = env.NEXT_PUBLIC_SUPABASE_URL || "";
  const sbKey = env.SUPABASE_SERVICE_ROLE_KEY || "";
  const buf = fs.readFileSync(localPath);
  const contentType = localPath.toLowerCase().endsWith(".jpg") ? "image/jpeg" : "image/png";

  if (/^https?:\/\//i.test(sbUrl) && sbKey && !sbKey.includes("[SENSITIVE]")) {
    const sb = createClient(sbUrl, sbKey, { auth: { persistSession: false } });
    const { data: buckets } = await sb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET_NAME)) {
      await sb.storage.createBucket(BUCKET_NAME, { public: true }).catch(() => {});
    }
    const key = `threads-${Date.now()}-${path.basename(localPath)}`;
    const { error } = await sb.storage.from(BUCKET_NAME).upload(key, buf, {
      contentType,
      upsert: true,
    });
    if (error) throw new Error(`Supabase Storage upload failed: ${error.message}`);
    const { data } = sb.storage.from(BUCKET_NAME).getPublicUrl(key);
    return data.publicUrl;
  }

  const adminSecret = env.SYNC_ADMIN_KEY || env.ADMIN_SECRET || "";
  if (!adminSecret) throw new Error("Missing Supabase credentials or SYNC_ADMIN_KEY in .env.local");
  const r = await fetch("https://www.crossadmit.com/api/admin/stage-social-media", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-secret": adminSecret },
    body: JSON.stringify({
      filename: `threads-${path.basename(localPath)}`,
      contentType,
      signedUpload: true,
    }),
  });
  const j = (await r.json()) as { success?: boolean; signedUrl?: string; publicUrl?: string };
  if (!r.ok || !j.success || !j.signedUrl || !j.publicUrl) {
    throw new Error(`Admin media staging failed (${r.status}): ${JSON.stringify(j)}`);
  }
  const put = await fetch(j.signedUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: buf,
  });
  if (!put.ok) throw new Error(`Signed upload PUT failed (${put.status})`);
  return j.publicUrl;
}

async function createAndPublishContainer(
  userId: string,
  token: string,
  params: Record<string, string>
): Promise<string> {
  const createBody = new URLSearchParams({ ...params, access_token: token });
  const cRes = await fetch(`${THREADS_BASE}/${userId}/threads`, {
    method: "POST",
    body: createBody,
  });
  const cJson = (await cRes.json()) as { id?: string; error?: unknown };
  if (!cRes.ok || !cJson.id) {
    throw new Error(`Threads container create failed (${cRes.status}): ${JSON.stringify(cJson)}`);
  }

  // Brief wait for Meta media processing
  if (params.media_type === "IMAGE") {
    await new Promise((r) => setTimeout(r, 3500));
  } else {
    await new Promise((r) => setTimeout(r, 1200));
  }

  const pubBody = new URLSearchParams({
    creation_id: cJson.id,
    access_token: token,
  });
  const pRes = await fetch(`${THREADS_BASE}/${userId}/threads_publish`, {
    method: "POST",
    body: pubBody,
  });
  const pJson = (await pRes.json()) as { id?: string; error?: unknown };
  if (!pRes.ok || !pJson.id) {
    throw new Error(`Threads publish failed (${pRes.status}): ${JSON.stringify(pJson)}`);
  }
  return pJson.id;
}

export interface SocialPostManifest {
  pair: string;
  lang: string;
  url: string;
  imagePath?: string;
  threads: {
    text: string;
    replyText?: string;
  };
  x: {
    text: string;
    replyText?: string;
  };
}

export async function publishToThreads(
  manifestPath: string,
  opts?: { dryRun?: boolean }
): Promise<{ postId: string; replyId?: string; dryRun?: boolean }> {
  const env = { ...loadEnvLocal(), ...process.env };
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as SocialPostManifest;

  assertSocialLanguageConsistency({
    platform: "threads",
    filePath: manifestPath,
    explicitLang: manifest.lang,
    fields: {
      threadsText: manifest.threads.text,
      threadsReply: manifest.threads.replyText,
    },
  });

  if (manifest.threads.text.length > 500) {
    throw new Error(`Threads text exceeds 500 chars (${manifest.threads.text.length})`);
  }

  if (opts?.dryRun) {
    console.log("[Threads DRY-RUN] Main post:\n", manifest.threads.text);
    if (manifest.threads.replyText) {
      console.log("[Threads DRY-RUN] Auto self-reply:\n", manifest.threads.replyText);
    }
    return { postId: "dry-run", dryRun: true };
  }

  const userId = env.THREADS_CROSSADMIT_USER_ID || "";
  const token = env.THREADS_CROSSADMIT_ACCESS_TOKEN || "";
  if (!userId || !token) {
    throw new Error(
      "Missing THREADS_CROSSADMIT_USER_ID or THREADS_CROSSADMIT_ACCESS_TOKEN in .env.local"
    );
  }

  let postId: string;
  if (manifest.imagePath && fs.existsSync(manifest.imagePath)) {
    const publicImageUrl = await uploadPublicImage(env, manifest.imagePath);
    postId = await createAndPublishContainer(userId, token, {
      media_type: "IMAGE",
      image_url: publicImageUrl,
      text: manifest.threads.text,
    });
  } else {
    postId = await createAndPublishContainer(userId, token, {
      media_type: "TEXT",
      text: manifest.threads.text,
    });
  }

  let replyId: string | undefined;
  if (manifest.threads.replyText) {
    await new Promise((r) => setTimeout(r, 2500));
    replyId = await createAndPublishContainer(userId, token, {
      media_type: "TEXT",
      text: manifest.threads.replyText.slice(0, 500),
      reply_to_id: postId,
    });
  }

  console.log(`[Threads] Published postId=${postId}${replyId ? ` replyId=${replyId}` : ""}`);
  return { postId, replyId };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--refresh-token")) {
    const env = { ...loadEnvLocal(), ...process.env };
    const token = env.THREADS_CROSSADMIT_ACCESS_TOKEN || "";
    if (!token) throw new Error("Missing THREADS_CROSSADMIT_ACCESS_TOKEN in .env.local");
    const r = await fetch(
      `https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=${encodeURIComponent(token)}`
    );
    const j = await r.json();
    console.log("Refreshed Threads token response:", j);
    return;
  }

  const fileArg = args.find((a) => a.startsWith("--file="))?.slice(7);
  const dryRun = args.includes("--dry-run");
  if (!fileArg) {
    console.error("Usage: npx tsx scripts/uploadThreadsPost.ts --file=<manifest.json> [--dry-run]");
    process.exit(1);
  }
  await publishToThreads(path.resolve(fileArg), { dryRun });
}

if (require.main === module) {
  main().catch((e) => {
    console.error("[uploadThreadsPost] Error:", e);
    process.exit(1);
  });
}
