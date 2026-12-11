import fs from "fs";
import path from "path";

const GRAPH_BASE = "https://graph.facebook.com/v21.0";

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

function detectScripts(text: string) {
  const clean = (text || "").replace(/https?:\/\/\S+/g, "").replace(/#\S+/g, "");
  const ko = (clean.match(/[가-힣]/g) || []).length;
  const kana = (clean.match(/[ぁ-ゟァ-ヿ]/g) || []).length;
  const han = (clean.match(/[\u4E00-\u9FFF]/g) || []).length;
  const vi = (clean.match(/[ăâđêôơưĂÂĐÊÔƠƯảãạấầẩẫậắằẳẵặẻẽẹếềểễệỉĩịỏõọốồổỗộớờởỡợủũụứừửữựỳỷỹỵ]/g) || []).length;
  const esPt = (clean.match(/[áéíóúñüãõçÁÉÍÓÚÑÜÃÕÇ¿¡]/g) || []).length;
  const en = (clean.match(/[A-Za-z]/g) || []).length;

  let primary = "en";
  if (kana >= 4) primary = "ja";
  else if (ko >= 6) primary = "ko";
  else if (han >= 6 && kana < 3) primary = "zh";
  else if (vi >= 4) primary = "vi";
  else if (esPt >= 3) primary = "es/pt";

  const tags = (text || "").match(/#\S+/g) || [];
  const koTags = tags.filter((t) => /[가-힣]/.test(t)).length;
  const hasHangulAnywhere = /[가-힣]/.test(text || "");

  return { primary, ko, kana, han, vi, en, koTags, hasHangulAnywhere };
}

async function getYoutubeToken(env: Record<string, string | undefined>): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.YOUTUBE_OAUTH_CLIENT_ID || "",
      client_secret: env.YOUTUBE_OAUTH_CLIENT_SECRET || "",
      refresh_token: env.YOUTUBE_CROSSADMIT_REFRESH_TOKEN || "",
      grant_type: "refresh_token",
    }),
  });
  const j = (await res.json()) as { access_token?: string };
  if (!j.access_token) throw new Error(`YT token error: ${JSON.stringify(j)}`);
  return j.access_token;
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };

  // 1. Audit ALL Instagram media
  const igUserId = env.INSTAGRAM_CROSSADMIT_USER_ID;
  const igToken = env.INSTAGRAM_CROSSADMIT_ACCESS_TOKEN;
  const igItems: any[] = [];
  if (igUserId && igToken) {
    let nextUrl: string | null =
      `${GRAPH_BASE}/${igUserId}/media?fields=id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count&limit=50&access_token=${encodeURIComponent(igToken)}`;
    while (nextUrl) {
      const r = await fetch(nextUrl);
      const j = (await r.json()) as { data?: any[]; paging?: { next?: string } };
      if (j.data) igItems.push(...j.data);
      nextUrl = j.paging?.next || null;
      if (igItems.length >= 200) break;
    }
  }

  console.log(`\n========== INSTAGRAM @crossadmit (${igItems.length} posts) ==========`);
  const igReport = igItems.map((m, idx) => {
    const cap = m.caption || "";
    const sc = detectScripts(cap);
    const firstLine = cap.split(/\r?\n/)[0]?.slice(0, 85) || "(no caption)";
    const flags: string[] = [];
    if (sc.primary !== "ko" && sc.hasHangulAnywhere) flags.push(`MIXED_KO_IN_${sc.primary.toUpperCase()}`);
    if (sc.primary === "ko" && /harvard|stanford|mit|yale|princeton|oxford|cambridge|ucla|berkeley|usp|unicamp|unam|tec/i.test(firstLine)) {
      flags.push("POSSIBLE_EN_VISUAL_WITH_KO_CAPTION");
    }
    return {
      idx: idx + 1,
      id: m.id,
      type: m.media_product_type || m.media_type,
      date: (m.timestamp || "").slice(0, 10),
      likes: m.like_count ?? 0,
      comments: m.comments_count ?? 0,
      primary: sc.primary,
      koChars: sc.ko,
      enChars: sc.en,
      hanChars: sc.han,
      kanaChars: sc.kana,
      viChars: sc.vi,
      koTags: sc.koTags,
      flags,
      permalink: m.permalink,
      firstLine,
    };
  });
  console.log(JSON.stringify(igReport, null, 2));

  // 2. Audit ALL YouTube videos & channel comments
  const ytToken = await getYoutubeToken(env);
  const chRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails&mine=true", {
    headers: { Authorization: `Bearer ${ytToken}` },
  });
  const chJson = (await chRes.json()) as any;
  const chItem = chJson.items?.[0];
  const uploadsPl = chItem?.contentDetails?.relatedPlaylists?.uploads;
  const channelId = chItem?.id;

  const videoIds: string[] = [];
  let pageToken = "";
  while (uploadsPl) {
    const u = `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&playlistId=${uploadsPl}&maxResults=50${pageToken ? `&pageToken=${pageToken}` : ""}`;
    const r = await fetch(u, { headers: { Authorization: `Bearer ${ytToken}` } });
    const j = (await r.json()) as any;
    for (const it of j.items || []) {
      if (it.contentDetails?.videoId) videoIds.push(it.contentDetails.videoId);
    }
    pageToken = j.nextPageToken || "";
    if (!pageToken) break;
  }

  const ytVideos: any[] = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const batch = videoIds.slice(i, i + 50).join(",");
    const r = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,status&id=${batch}`,
      { headers: { Authorization: `Bearer ${ytToken}` } }
    );
    const j = (await r.json()) as any;
    if (j.items) ytVideos.push(...j.items);
  }

  console.log(`\n========== YOUTUBE @crossadmit (${ytVideos.length} videos) ==========`);
  const ytReport: any[] = [];
  for (let i = 0; i < ytVideos.length; i++) {
    const v = ytVideos[i];
    const sn = v.snippet || {};
    const titleSc = detectScripts(sn.title || "");
    const descSc = detectScripts(sn.description || "");
    const tags: string[] = sn.tags || [];
    const koTags = tags.filter((t) => /[가-힣]/.test(t)).length;

    // Fetch our own comment on this video
    let ownComment = "";
    let ownCommentId = "";
    try {
      const cr = await fetch(
        `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${v.id}&maxResults=5`,
        { headers: { Authorization: `Bearer ${ytToken}` } }
      );
      const cj = (await cr.json()) as any;
      const mine = (cj.items || []).find(
        (th: any) => th.snippet?.topLevelComment?.snippet?.authorChannelId?.value === channelId
      );
      if (mine) {
        ownCommentId = mine.snippet.topLevelComment.id;
        ownComment = mine.snippet.topLevelComment.snippet.textOriginal || "";
      }
    } catch {}

    const commentSc = detectScripts(ownComment);
    const flags: string[] = [];
    if (titleSc.primary !== descSc.primary && (sn.description || "").trim().length > 10) {
      flags.push(`TITLE_${titleSc.primary.toUpperCase()}_VS_DESC_${descSc.primary.toUpperCase()}`);
    }
    if (ownComment && titleSc.primary !== commentSc.primary) {
      flags.push(`TITLE_${titleSc.primary.toUpperCase()}_VS_COMMENT_${commentSc.primary.toUpperCase()}`);
    }
    if (titleSc.primary !== "ko" && (descSc.hasHangulAnywhere || commentSc.hasHangulAnywhere || koTags > 0)) {
      flags.push(`HANGUL_IN_${titleSc.primary.toUpperCase()}_VIDEO`);
    }
    if (titleSc.primary === "ko" && /harvard|stanford|mit|yale|princeton|oxford|cambridge|ucla|berkeley|usp|unicamp/i.test(sn.title || "")) {
      flags.push("CHECK_VISUAL_LANG");
    }

    ytReport.push({
      idx: i + 1,
      id: v.id,
      url: `https://www.youtube.com/shorts/${v.id}`,
      date: (sn.publishedAt || "").slice(0, 10),
      views: Number(v.statistics?.viewCount || 0),
      privacy: v.status?.privacyStatus,
      titleLang: titleSc.primary,
      descLang: descSc.primary,
      commentLang: ownComment ? commentSc.primary : "none",
      koTags,
      flags,
      title: sn.title,
      descPreview: (sn.description || "").split(/\r?\n/)[0]?.slice(0, 85),
      commentPreview: ownComment.split(/\r?\n/)[0]?.slice(0, 85),
      ownCommentId,
    });
  }
  console.log(JSON.stringify(ytReport, null, 2));

  // Save full report to scratch for inspection
  const outPath = path.join(process.cwd(), "out", "social", "language-audit.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify({ igItems, igReport, ytVideos, ytReport }, null, 2), "utf-8");
  console.log(`\nSaved full audit JSON -> ${outPath}`);
}

main().catch((err) => {
  console.error("[auditSocialLanguageConsistency] Fatal:", err);
  process.exit(1);
});
