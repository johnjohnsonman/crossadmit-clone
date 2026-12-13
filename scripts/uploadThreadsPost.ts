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

function parseEnvFile(filePath: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fs.existsSync(filePath)) return out;
  for (const line of fs.readFileSync(filePath, "utf-8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, "")
      .replace(/\\r|\\n/g, "")
      .trim();
    if (!val || /^여기에_.*_복붙$/.test(val)) continue;
    out[key] = val;
  }
  return out;
}

export function loadEnvLocal(): Record<string, string> {
  // Load shared Marketing OS Threads/X tokens first, then override with local project .env.local
  const sharedPath = path.resolve(process.cwd(), "..", "marketing-os", ".env.local");
  const shared = parseEnvFile(sharedPath);
  const sharedSocial: Record<string, string> = {};
  for (const [k, v] of Object.entries(shared)) {
    if (k.startsWith("THREADS_") || k.startsWith("X_")) {
      sharedSocial[k] = v;
    }
  }
  const local = parseEnvFile(path.join(process.cwd(), ".env.local"));
  return { ...sharedSocial, ...local };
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
  carouselImages?: string[];
  threads: {
    text: string;
    replyText?: string;
  };
  x: {
    text: string;
    replyText?: string;
  };
}

async function createContainerOnly(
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
    throw new Error(`Threads item container create failed (${cRes.status}): ${JSON.stringify(cJson)}`);
  }
  return cJson.id;
}

export async function publishToThreads(
  manifestPath: string,
  opts?: { dryRun?: boolean }
): Promise<{ postId: string; permalink?: string; replyId?: string; dryRun?: boolean }> {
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
    console.log("[Threads DRY-RUN] Slides:", manifest.carouselImages?.length || (manifest.imagePath ? 1 : 0));
    if (manifest.threads.replyText) {
      console.log("[Threads DRY-RUN] Auto self-reply:\n", manifest.threads.replyText);
    }
    return { postId: "dry-run", dryRun: true };
  }

  const token = env.THREADS_CROSSADMIT_ACCESS_TOKEN || "";
  if (!token) {
    throw new Error("Missing THREADS_CROSSADMIT_ACCESS_TOKEN in .env.local");
  }
  let userId = env.THREADS_CROSSADMIT_USER_ID || "";
  if (!userId) {
    const meRes = await fetch(
      `${THREADS_BASE}/me?fields=id,username&access_token=${encodeURIComponent(token)}`
    );
    const meJson = (await meRes.json()) as { id?: string; username?: string; error?: unknown };
    if (!meRes.ok || !meJson.id) {
      throw new Error(`Failed to resolve Threads user ID via /me: ${JSON.stringify(meJson)}`);
    }
    userId = meJson.id;
    console.log(`[Threads] Auto-resolved @${meJson.username || "unknown"} (id=${userId})`);
  }

  const validCarouselPaths = (manifest.carouselImages || []).filter((p) => fs.existsSync(p));
  let postId: string;

  if (validCarouselPaths.length >= 2) {
    // Publish authentic multi-photo real-campus Carousel (editorial cover + real campus photos!)
    const childIds: string[] = [];
    for (const imgPath of validCarouselPaths.slice(0, 10)) {
      const publicUrl = await uploadPublicImage(env, imgPath);
      const childId = await createContainerOnly(userId, token, {
        media_type: "IMAGE",
        image_url: publicUrl,
        is_carousel_item: "true",
      });
      childIds.push(childId);
    }
    await new Promise((r) => setTimeout(r, 4000));
    postId = await createAndPublishContainer(userId, token, {
      media_type: "CAROUSEL",
      children: childIds.join(","),
      text: manifest.threads.text,
    });
  } else if (manifest.imagePath && fs.existsSync(manifest.imagePath)) {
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

  const permalink = await fetchThreadPermalink(postId, token);

  let replyId: string | undefined;
  if (manifest.threads.replyText) {
    await new Promise((r) => setTimeout(r, 2500));
    replyId = await createAndPublishContainer(userId, token, {
      media_type: "TEXT",
      text: manifest.threads.replyText.slice(0, 500),
      reply_to_id: postId,
    });
  }

  console.log(
    `[Threads] Published postId=${postId}${permalink ? ` url=${permalink}` : ""}${replyId ? ` replyId=${replyId}` : ""}`
  );
  return { postId, permalink, replyId };
}

async function fetchThreadPermalink(postId: string, token: string): Promise<string | undefined> {
  try {
    const r = await fetch(
      `${THREADS_BASE}/${postId}?fields=id,permalink&access_token=${encodeURIComponent(token)}`
    );
    const j = (await r.json()) as { permalink?: string };
    return j.permalink;
  } catch {
    return undefined;
  }
}

export async function publishDirectThreadsText(opts: {
  brand: "crossadmit" | "chairpark" | "chairpedia" | "mukbo" | "bailey";
  text: string;
  replyText?: string;
}): Promise<{ username: string; postId: string; permalink?: string; replyId?: string }> {
  const env = { ...loadEnvLocal(), ...process.env };
  const keyMap = {
    crossadmit: "THREADS_CROSSADMIT_ACCESS_TOKEN",
    chairpark: "THREADS_CHAIRPARK_ACCESS_TOKEN",
    chairpedia: "THREADS_CHAIRPEDIA_ACCESS_TOKEN",
    mukbo: "THREADS_MUKBO_ACCESS_TOKEN",
    bailey: "THREADS_BAILEY_ACCESS_TOKEN",
  } as const;
  const token = env[keyMap[opts.brand]] || "";
  if (!token) throw new Error(`Missing ${keyMap[opts.brand]}`);

  const meRes = await fetch(
    `${THREADS_BASE}/me?fields=id,username&access_token=${encodeURIComponent(token)}`
  );
  const meJson = (await meRes.json()) as { id?: string; username?: string };
  if (!meRes.ok || !meJson.id) {
    throw new Error(`Threads /me failed: ${JSON.stringify(meJson)}`);
  }

  const postId = await createAndPublishContainer(meJson.id, token, {
    media_type: "TEXT",
    text: opts.text.slice(0, 500),
  });
  const permalink = await fetchThreadPermalink(postId, token);

  let replyId: string | undefined;
  if (opts.replyText) {
    await new Promise((r) => setTimeout(r, 2500));
    replyId = await createAndPublishContainer(meJson.id, token, {
      media_type: "TEXT",
      text: opts.replyText.slice(0, 500),
      reply_to_id: postId,
    });
  }
  return { username: meJson.username || opts.brand, postId, permalink, replyId };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--check")) {
    const env = { ...loadEnvLocal(), ...process.env };
    const brands = [
      "THREADS_CROSSADMIT_ACCESS_TOKEN",
      "THREADS_CHAIRPARK_ACCESS_TOKEN",
      "THREADS_CHAIRPEDIA_ACCESS_TOKEN",
      "THREADS_MUKBO_ACCESS_TOKEN",
      "THREADS_BAILEY_ACCESS_TOKEN",
    ];
    for (const key of brands) {
      const tok = env[key];
      if (!tok) {
        console.log(`- ${key}: (미설정)`);
        continue;
      }
      const r = await fetch(
        `${THREADS_BASE}/me?fields=id,username&access_token=${encodeURIComponent(tok)}`
      );
      const j = (await r.json()) as { id?: string; username?: string; error?: { message?: string } };
      if (r.ok && j.id) {
        console.log(`✓ ${key}: @${j.username} (id=${j.id})`);
      } else {
        console.log(`✗ ${key}: 오류 - ${j.error?.message || r.status}`);
      }
    }
    return;
  }
  const directText = args.find((a) => a.startsWith("--text="))?.slice(7);
  const directBrand = (args.find((a) => a.startsWith("--brand="))?.slice(8) || "crossadmit") as
    | "crossadmit"
    | "chairpark"
    | "chairpedia"
    | "mukbo"
    | "bailey";
  const directReply = args.find((a) => a.startsWith("--reply="))?.slice(8);
  if (directText) {
    const res = await publishDirectThreadsText({
      brand: directBrand,
      text: directText.replace(/\\n/g, "\n"),
      replyText: directReply ? directReply.replace(/\\n/g, "\n") : undefined,
    });
    console.log(`[Threads Direct] Published @${res.username}:`, res);
    return;
  }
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
