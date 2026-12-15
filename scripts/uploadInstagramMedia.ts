import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { assertSocialLanguageConsistency } from "./lib/socialLanguageGuard";

/**
 * Automated Instagram Reels & 4:5 Carousel Uploader for @crossadmit (Instagram Graph API v21.0)
 *
 * Uses your existing Supabase Storage (public bucket `crossadmit-social`, auto-created) to host
 * temporary HTTPS media URLs required by Meta's Instagram Graph API.
 *
 * Required in `.env.local`:
 *   INSTAGRAM_CROSSADMIT_USER_ID=...        (IG Business Account ID, e.g. 178414...)
 *   INSTAGRAM_CROSSADMIT_ACCESS_TOKEN=...   (Long-lived User/Page token with instagram_content_publish)
 *   NEXT_PUBLIC_SUPABASE_URL=...            (already set)
 *   SUPABASE_SERVICE_ROLE_KEY=...           (already set)
 *
 * Usage:
 *   npx tsx scripts/uploadInstagramMedia.ts --file=out/social/harvard-vs-stanford-en.json --mode=reel
 *   npx tsx scripts/uploadInstagramMedia.ts --file=out/social/harvard-vs-stanford-en.json --mode=carousel
 */

const GRAPH_BASE = "https://graph.facebook.com/v21.0";
const BUCKET_NAME = "crossadmit-social";

function loadEnvLocal(): Record<string, string> {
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

async function uploadPublicMedia(
  env: Record<string, string | undefined>,
  localPath: string,
  contentType: string
): Promise<string> {
  const sbUrl = env.NEXT_PUBLIC_SUPABASE_URL || "";
  const sbKey = env.SUPABASE_SERVICE_ROLE_KEY || "";
  const buf = fs.readFileSync(localPath);

  // Path 1: Direct Supabase Storage if local env has valid URL & service role key
  if (/^https?:\/\//i.test(sbUrl) && sbKey && !sbKey.includes("[SENSITIVE]")) {
    const sb = createClient(sbUrl, sbKey, { auth: { persistSession: false } });
    const { data: buckets } = await sb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET_NAME)) {
      const { error } = await sb.storage.createBucket(BUCKET_NAME, { public: true });
      if (error && !/already exists/i.test(error.message)) {
        throw new Error(`Failed to create Supabase bucket ${BUCKET_NAME}: ${error.message}`);
      }
    }
    const key = `${Date.now()}-${path.basename(localPath)}`;
    const { error: upErr } = await sb.storage.from(BUCKET_NAME).upload(key, buf, {
      contentType,
      upsert: true,
    });
    if (upErr) throw new Error(`Supabase Storage upload failed: ${upErr.message}`);
    const { data } = sb.storage.from(BUCKET_NAME).getPublicUrl(key);
    return data.publicUrl;
  }

  // Path 2: Secure Production Admin Signed Upload URL (supports 50MB+ Reels directly to Supabase Storage!)
  const adminSecret = env.SYNC_ADMIN_KEY || env.ADMIN_SECRET || "";
  if (!adminSecret || adminSecret.includes("[SENSITIVE]")) {
    throw new Error("Missing valid Supabase credentials or SYNC_ADMIN_KEY in .env.local");
  }
  const r = await fetch("https://www.crossadmit.com/api/admin/stage-social-media", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-secret": adminSecret,
    },
    body: JSON.stringify({
      filename: path.basename(localPath),
      contentType,
      signedUpload: true,
    }),
  });
  const j = (await r.json()) as {
    success?: boolean;
    signedUrl?: string;
    publicUrl?: string;
    error?: string;
  };
  if (!r.ok || !j.success || !j.signedUrl || !j.publicUrl) {
    throw new Error(`Admin signed upload init failed (${r.status}): ${JSON.stringify(j)}`);
  }

  const putRes = await fetch(j.signedUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: buf,
  });
  if (!putRes.ok) {
    throw new Error(`Direct Supabase signed PUT failed (${putRes.status}): ${await putRes.text()}`);
  }
  return j.publicUrl;
}

async function waitContainerReady(containerId: string, token: string): Promise<void> {
  for (let i = 0; i < 30; i++) {
    const r = await fetch(
      `${GRAPH_BASE}/${containerId}?fields=status_code,status&access_token=${encodeURIComponent(token)}`
    );
    const j = (await r.json()) as { status_code?: string; status?: string };
    if (j.status_code === "FINISHED" || j.status_code === "PUBLISHED") return;
    if (j.status_code === "ERROR" || j.status_code === "EXPIRED") {
      throw new Error(`Instagram container failed: ${JSON.stringify(j)}`);
    }
    await new Promise((res) => setTimeout(res, 3000));
  }
  throw new Error(`Timed out waiting for Instagram container ${containerId}`);
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const fileArg = process.argv.find((a) => a.startsWith("--file="))?.split("=")[1];
  const mode = (process.argv.find((a) => a.startsWith("--mode="))?.split("=")[1] || "reel") as
    | "reel"
    | "carousel";

  if (!fileArg) {
    console.error("Usage: npx tsx scripts/uploadInstagramMedia.ts --file=out/social/<name>.json [--mode=reel|carousel]");
    process.exit(1);
  }

  const igUserId = env.INSTAGRAM_CROSSADMIT_USER_ID;
  const igToken = env.INSTAGRAM_CROSSADMIT_ACCESS_TOKEN;

  if (!igUserId || !igToken) {
    console.error(
      "Missing INSTAGRAM_CROSSADMIT_USER_ID or INSTAGRAM_CROSSADMIT_ACCESS_TOKEN in .env.local."
    );
    process.exit(1);
  }

  // Verify exact IG username safety guard
  const meRes = await fetch(
    `${GRAPH_BASE}/${igUserId}?fields=username,name&access_token=${encodeURIComponent(igToken)}`
  );
  const meJson = (await meRes.json()) as { username?: string; error?: unknown };
  if (!meRes.ok || !meJson.username) {
    throw new Error(`Instagram token verification failed: ${JSON.stringify(meJson)}`);
  }
  if (meJson.username.toLowerCase() !== "crossadmit") {
    throw new Error(
      `IG ACCOUNT GUARD ABORT: Token points to @${meJson.username}, expected @crossadmit!`
    );
  }
  console.log(`Verified Instagram Business account: @${meJson.username}`);

  const allowMixed = process.argv.includes("--allow-mixed-lang");
  const meta = JSON.parse(fs.readFileSync(path.resolve(fileArg), "utf-8")) as {
    lang?: string;
    mp4Path: string;
    slidePaths: string[];
    instagram: { caption: string };
  };

  assertSocialLanguageConsistency({
    platform: "instagram",
    filePath: fileArg,
    explicitLang: meta.lang,
    fields: { caption: meta.instagram?.caption },
    allowMixed,
  });

  let creationId = "";

  if (mode === "reel") {
    console.log("Staging MP4 for Meta fetch...");
    const videoUrl = await uploadPublicMedia(env, meta.mp4Path, "video/mp4");
    const reelParams: Record<string, string> = {
      media_type: "REELS",
      video_url: videoUrl,
      caption: meta.instagram.caption,
      share_to_feed: "true",
      access_token: igToken,
    };
    const coverCandidate =
      (meta as { thumbPath?: string; coverPath?: string }).coverPath ||
      (meta as { thumbPath?: string }).thumbPath ||
      (Array.isArray(meta.slidePaths) ? meta.slidePaths[0] : "");
    if (coverCandidate && fs.existsSync(coverCandidate)) {
      console.log("Staging bright Reel cover image:", coverCandidate);
      reelParams.cover_url = await uploadPublicMedia(env, coverCandidate, "image/jpeg");
    } else {
      // Safe fallback past any intro transition so IG never picks a black frame 0
      reelParams.thumb_offset = "1000";
    }
    const cRes = await fetch(`${GRAPH_BASE}/${igUserId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(reelParams),
    });
    const cJson = (await cRes.json()) as { id?: string; error?: unknown };
    if (!cRes.ok || !cJson.id) {
      throw new Error(`Instagram Reel container failed: ${JSON.stringify(cJson)}`);
    }
    creationId = cJson.id;
    console.log(`Waiting for Instagram Reel container ${creationId} to process...`);
    await waitContainerReady(creationId, igToken);
  } else {
    console.log("Staging 3 carousel slides for Meta fetch...");
    const childIds: string[] = [];
    for (const slidePath of meta.slidePaths) {
      const imgUrl = await uploadPublicMedia(env, slidePath, "image/jpeg");
      const cr = await fetch(`${GRAPH_BASE}/${igUserId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          image_url: imgUrl,
          is_carousel_item: "true",
          access_token: igToken,
        }),
      });
      const cj = (await cr.json()) as { id?: string; error?: unknown };
      if (!cr.ok || !cj.id) {
        throw new Error(`Carousel child failed: ${JSON.stringify(cj)}`);
      }
      childIds.push(cj.id);
    }

    const parentRes = await fetch(`${GRAPH_BASE}/${igUserId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        media_type: "CAROUSEL",
        children: childIds.join(","),
        caption: meta.instagram.caption,
        access_token: igToken,
      }),
    });
    const parentJson = (await parentRes.json()) as { id?: string; error?: unknown };
    if (!parentRes.ok || !parentJson.id) {
      throw new Error(`Carousel parent failed: ${JSON.stringify(parentJson)}`);
    }
    creationId = parentJson.id;
    await waitContainerReady(creationId, igToken);
  }

  // Publish container
  const pubRes = await fetch(`${GRAPH_BASE}/${igUserId}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      creation_id: creationId,
      access_token: igToken,
    }),
  });
  const pubJson = (await pubRes.json()) as { id?: string; error?: unknown };
  if (!pubRes.ok || !pubJson.id) {
    throw new Error(`Instagram publish failed: ${JSON.stringify(pubJson)}`);
  }

  console.log(
    JSON.stringify(
      {
        success: true,
        platform: "instagram",
        account: `@${meJson.username}`,
        mode,
        mediaId: pubJson.id,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[uploadInstagramMedia] Fatal:", err);
  process.exit(1);
});
