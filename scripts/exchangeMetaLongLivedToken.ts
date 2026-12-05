import fs from "fs";
import path from "path";

/**
 * Exchanges a short-lived Meta User Access Token into a 60-day Long-Lived Token
 * (and verifies @crossadmit Instagram Business Account access), saving it cleanly into .env.local.
 *
 * Usage:
 *   1. Put META_APP_ID, META_APP_SECRET, and fresh INSTAGRAM_CROSSADMIT_ACCESS_TOKEN in .env.local
 *   2. Run: npx tsx scripts/exchangeMetaLongLivedToken.ts
 */

function readEnvMap(envPath: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!fs.existsSync(envPath)) return map;
  for (const line of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim().replace(/^"|"$/g, "");
    if (v && v !== "[SENSITIVE]") map.set(k, v);
  }
  return map;
}

function upsertEnvKey(envPath: string, key: string, value: string) {
  let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf-8") : "";
  const rx = new RegExp(`^${key}=.*$`, "m");
  if (rx.test(content)) {
    content = content.replace(rx, `${key}="${value}"`);
  } else {
    if (content && !content.endsWith("\n")) content += "\n";
    content += `${key}="${value}"\n`;
  }
  fs.writeFileSync(envPath, content, "utf-8");
}

async function main() {
  const envPath = path.join(process.cwd(), ".env.local");
  const env = readEnvMap(envPath);

  const appId = env.get("META_APP_ID") || env.get("FACEBOOK_APP_ID") || process.env.META_APP_ID || "";
  const appSecret = env.get("META_APP_SECRET") || env.get("FACEBOOK_APP_SECRET") || process.env.META_APP_SECRET || "";
  const shortToken = env.get("INSTAGRAM_CROSSADMIT_ACCESS_TOKEN") || process.env.INSTAGRAM_CROSSADMIT_ACCESS_TOKEN || "";
  const igUserId = env.get("INSTAGRAM_CROSSADMIT_USER_ID") || "17841464838351971";

  if (!shortToken) {
    console.error("Missing INSTAGRAM_CROSSADMIT_ACCESS_TOKEN in .env.local");
    process.exit(1);
  }

  let finalToken = shortToken;
  let expiresInDays: number | string = "unknown (permanent if System User token)";

  if (appId && appSecret) {
    const url =
      `https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token` +
      `&client_id=${encodeURIComponent(appId)}` +
      `&client_secret=${encodeURIComponent(appSecret)}` +
      `&fb_exchange_token=${encodeURIComponent(shortToken)}`;
    const res = await fetch(url);
    const json = (await res.json()) as { access_token?: string; expires_in?: number; error?: { message?: string } };
    if (!res.ok || !json.access_token) {
      throw new Error(`Long-lived exchange failed: ${json.error?.message || res.status}`);
    }
    finalToken = json.access_token;
    expiresInDays = json.expires_in ? Math.round(json.expires_in / 86400) : 60;
    upsertEnvKey(envPath, "INSTAGRAM_CROSSADMIT_ACCESS_TOKEN", finalToken);
  }

  // Verify @crossadmit identity strictly (never touch Chairpedia!)
  const checkRes = await fetch(
    `https://graph.facebook.com/v21.0/${igUserId}?fields=id,username,followers_count,media_count&access_token=${encodeURIComponent(
      finalToken
    )}`
  );
  const check = (await checkRes.json()) as {
    id?: string;
    username?: string;
    followers_count?: number;
    media_count?: number;
    error?: { message?: string };
  };

  if (!checkRes.ok || check.username !== "crossadmit") {
    throw new Error(
      `Account guard failed! Expected @crossadmit, got: ${check.username || check.error?.message || checkRes.status}`
    );
  }

  console.log(
    JSON.stringify(
      {
        status: "ok",
        exchangedToLongLived: Boolean(appId && appSecret),
        expiresInDays,
        verifiedAccount: {
          id: check.id,
          username: check.username,
          followers: check.followers_count,
          mediaCount: check.media_count,
        },
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[exchangeMetaLongLivedToken] Fatal:", err instanceof Error ? err.message : err);
  process.exit(1);
});
