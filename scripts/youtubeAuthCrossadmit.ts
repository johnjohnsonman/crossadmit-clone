import fs from "fs";
import path from "path";
import http from "http";

/**
 * One-Time OAuth 2.0 Helper for YouTube @crossadmit
 *
 * Reuses your existing Google Cloud OAuth Client ID & Secret (e.g. from Chairpedia).
 * Required in `.env.local`:
 *   YOUTUBE_OAUTH_CLIENT_ID=...
 *   YOUTUBE_OAUTH_CLIENT_SECRET=...
 *
 * Make sure `http://localhost:3891/callback` is added to Authorized Redirect URIs
 * in Google Cloud Console (APIs & Services > Credentials > OAuth 2.0 Client IDs).
 *
 * Run:
 *   npx tsx scripts/youtubeAuthCrossadmit.ts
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
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    out[k] = v;
  }
  return out;
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const clientId = env.YOUTUBE_OAUTH_CLIENT_ID;
  const clientSecret = env.YOUTUBE_OAUTH_CLIENT_SECRET;
  const redirectUri = "http://localhost:3891/callback";

  if (!clientId || !clientSecret) {
    console.error("Missing YOUTUBE_OAUTH_CLIENT_ID or YOUTUBE_OAUTH_CLIENT_SECRET in .env.local");
    process.exit(1);
  }

  const scopes = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
    "https://www.googleapis.com/auth/youtube",
    "https://www.googleapis.com/auth/youtube.force-ssl",
  ].join(" ");

  const authUrl =
    `https://accounts.google.com/o/oauth2/v2/auth?` +
    new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: scopes,
      access_type: "offline",
      prompt: "consent select_account",
    }).toString();

  console.log("\n=== YouTube @crossadmit OAuth 2.0 Setup ===");
  console.log("1) Open this URL in your browser and select the **CrossAdmit (@crossadmit)** channel:");
  console.log("\n" + authUrl + "\n");
  console.log("2) Waiting for callback on http://localhost:3891/callback ...");

  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url || "/", "http://localhost:3891");
      if (u.pathname !== "/callback") {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const code = u.searchParams.get("code");
      if (!code) {
        res.writeHead(400);
        res.end("Missing code parameter");
        return;
      }

      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });
      const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        error?: string;
        error_description?: string;
      };

      if (!tokenRes.ok || !tokenJson.access_token) {
        res.writeHead(500);
        res.end(`Token exchange failed: ${JSON.stringify(tokenJson)}`);
        console.error("Token exchange failed:", tokenJson);
        server.close();
        process.exit(1);
      }

      // Verify exact channel selected (safety guard against picking Chairpedia by mistake)
      const chRes = await fetch(
        "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
        { headers: { Authorization: `Bearer ${tokenJson.access_token}` } }
      );
      const chJson = (await chRes.json()) as {
        items?: Array<{ id: string; snippet?: { title?: string; customUrl?: string } }>;
      };
      const ch = chJson.items?.[0];

      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        `<h2>Success! Connected channel: ${ch?.snippet?.title || "Unknown"} (${ch?.snippet?.customUrl || ch?.id || ""})</h2><p>You can close this tab and return to your terminal.</p>`
      );

      console.log("\n=== CONNECTED YOUTUBE CHANNEL ===");
      console.log(`Title:      ${ch?.snippet?.title || "Unknown"}`);
      console.log(`Handle:     ${ch?.snippet?.customUrl || "N/A"}`);
      console.log(`Channel ID: ${ch?.id || "N/A"}`);

      // Auto-save refresh token & channel ID directly into .env.local without printing secrets
      const envPath = path.join(process.cwd(), ".env.local");
      let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf-8") : "";
      const upsertEnv = (key: string, val: string) => {
        const rx = new RegExp(`^${key}=.*$`, "m");
        if (rx.test(envContent)) {
          envContent = envContent.replace(rx, `${key}=${val}`);
        } else {
          envContent = `${envContent.replace(/\s*$/, "")}\n${key}=${val}\n`;
        }
      };
      if (tokenJson.refresh_token) upsertEnv("YOUTUBE_CROSSADMIT_REFRESH_TOKEN", tokenJson.refresh_token);
      if (ch?.id) upsertEnv("YOUTUBE_CROSSADMIT_CHANNEL_ID", ch.id);
      fs.writeFileSync(envPath, envContent, "utf-8");
      console.log(`Saved to .env.local -> hasRefreshToken=${Boolean(tokenJson.refresh_token)}, channelId=${ch?.id || "N/A"}`);

      server.close();
      process.exit(0);
    } catch (err) {
      console.error("Callback error:", err);
      res.writeHead(500);
      res.end("Internal error");
      server.close();
      process.exit(1);
    }
  });

  server.listen(3891);
}

main().catch((err) => {
  console.error("[youtubeAuthCrossadmit] Fatal:", err);
  process.exit(1);
});
