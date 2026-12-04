import fs from "fs";
import path from "path";

/**
 * Automated YouTube Channel Branding Setup for @crossadmit (YouTube Data API v3)
 *
 * Automatically sets:
 *  1) Channel Banner (`public/brand/crossadmit-banner.jpg`) via channelBanners.insert
 *  2) Channel Description & SEO Keywords via channels.update
 *
 * Note: Google's YouTube Data API intentionally does NOT expose endpoints for the circular
 * Profile Avatar or Channel Links — those 2 items are uploaded once in YouTube Studio > 맞춤설정.
 *
 * Requires OAuth token with `youtube` + `youtube.force-ssl` scopes (run `scripts/youtubeAuthCrossadmit.ts`).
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
    throw new Error(`Token refresh failed: ${JSON.stringify(json)}`);
  }
  return json.access_token;
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const clientId = env.YOUTUBE_OAUTH_CLIENT_ID;
  const clientSecret = env.YOUTUBE_OAUTH_CLIENT_SECRET;
  const refreshToken = env.YOUTUBE_CROSSADMIT_REFRESH_TOKEN;
  const expectedChannelId = env.YOUTUBE_CROSSADMIT_CHANNEL_ID;

  if (!clientId || !clientSecret || !refreshToken || !expectedChannelId) {
    console.error("Missing YouTube OAuth env vars in .env.local.");
    process.exit(1);
  }

  const accessToken = await getAccessToken(clientId, clientSecret, refreshToken);

  // Verify channel guard
  const chRes = await fetch(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,brandingSettings&mine=true",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const chJson = (await chRes.json()) as {
    items?: Array<{ id: string; snippet?: { title?: string; customUrl?: string } }>;
  };
  const ch = chJson.items?.[0];
  if (!ch || ch.id !== expectedChannelId) {
    throw new Error(`CHANNEL GUARD ABORT: got ${ch?.id}, expected ${expectedChannelId}`);
  }

  // 1) Upload Channel Banner
  let bannerExternalUrl: string | undefined;
  const bannerPath = path.join(process.cwd(), "public", "brand", "crossadmit-banner.jpg");
  if (fs.existsSync(bannerPath)) {
    const bannerBuf = fs.readFileSync(bannerPath);
    const bRes = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/channelBanners/insert?uploadType=media",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "image/jpeg",
          "Content-Length": String(bannerBuf.length),
        },
        body: bannerBuf,
      }
    );
    const bJson = (await bRes.json()) as { url?: string; error?: unknown };
    if (bRes.ok && bJson.url) {
      bannerExternalUrl = bJson.url;
      console.log("Uploaded banner image:", bannerExternalUrl);
    } else {
      console.warn("Banner upload skipped/failed:", JSON.stringify(bJson));
    }
  }

  // 2) Update Channel Description & Keywords
  const description =
    "Rankings can be gamed. Cross-Admit can't. 📊\n\n" +
    "CrossAdmit tracks Revealed University Preference — where students admitted to MULTIPLE universities actually choose to enroll — across 100+ countries and 1,000+ global universities.\n\n" +
    "미국·해외 입시에서 대학의 진짜 선호도를 측정하는 지표 'Cross-Admit(복수합격 시 실제 선택률)' 기반 글로벌 대학 비교 & 합격 DB 채널입니다.\n\n" +
    "🌐 Compare any 2 universities free: https://www.crossadmit.com?utm_source=youtube&utm_medium=channel\n" +
    "🏆 Global Cross-Admit Rankings: https://www.crossadmit.com/rankings?utm_source=youtube&utm_medium=channel\n" +
    "🎬 Build Your Own Tier List: https://www.crossadmit.com/tier?utm_source=youtube&utm_medium=channel\n" +
    "◎ Instagram: https://www.instagram.com/crossadmit";

  const keywords =
    '"CrossAdmit" "Cross-Admit" "College Admissions" "University Rankings" "Revealed Preference" "Harvard vs Stanford" "UCLA vs UC Berkeley" "연세대 vs 고려대" "서울대" "동시합격" "대학비교" "유학"';

  const updateBody: Record<string, unknown> = {
    id: ch.id,
    brandingSettings: {
      channel: {
        description,
        keywords,
        unsubscribedTrailer: "xEsb8LS7rOo",
      },
      ...(bannerExternalUrl ? { image: { bannerExternalUrl } } : {}),
    },
  };

  const uRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=brandingSettings", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
    },
    body: JSON.stringify(updateBody),
  });
  const uJson = await uRes.json();
  if (!uRes.ok) {
    throw new Error(`Channel branding update failed (${uRes.status}): ${JSON.stringify(uJson)}`);
  }

  console.log(
    JSON.stringify(
      {
        success: true,
        channelId: ch.id,
        handle: ch.snippet?.customUrl,
        bannerApplied: Boolean(bannerExternalUrl),
        descriptionApplied: true,
        keywordsApplied: true,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[setupYoutubeChannel] Fatal:", err);
  process.exit(1);
});
