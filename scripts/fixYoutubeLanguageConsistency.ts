import fs from "fs";
import path from "path";

/**
 * In-place YouTube language consistency fixer for @crossadmit.
 * Updates title, description, tags, defaultLanguage, defaultAudioLanguage, and own top comment
 * while preserving 100% of existing video URLs & view counts.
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
    out[trimmed.slice(0, eq).trim()] = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, "")
      .replace(/\\r|\\n/g, "")
      .trim();
  }
  return out;
}

async function getYoutubeAccessToken(env: Record<string, string | undefined>): Promise<string> {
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
  const json = (await res.json()) as { access_token?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(`YouTube OAuth failed: ${JSON.stringify(json)}`);
  }
  return json.access_token;
}

type FixSpec = {
  id: string;
  reason: string;
  title?: string;
  description?: string;
  tags?: string[];
  defaultLanguage: string;
  defaultAudioLanguage: string;
  addCommentIfMissing?: string;
};

const FIXES: FixSpec[] = [
  {
    id: "5ccoTqKEsQg",
    reason: "English video had Korean title, description & tags",
    title: "3 Reasons Students Use CrossAdmit Before Choosing a College #Shorts",
    description: [
      "Choosing between college offers? Skip biased forum rumors and check real student decision data on CrossAdmit.",
      "",
      "3 things you can check 100% free on CrossAdmit:",
      "1. Real Dual-Admit Win Rates: 14,000+ real cross-admit decisions split by major",
      "2. 1,142+ Global Universities: Korea, US, Europe, LatAm, Middle East & Asia",
      "3. Official Notices & Campus YouTube: Official admissions portals and real student videos in one place",
      "",
      "Compare any two universities free 👉 https://www.crossadmit.com",
      "",
      "#CrossAdmit #CollegeAdmissions #CollegeDecision #UniversityComparison #HigherEd #Shorts",
    ].join("\n"),
    tags: [
      "CrossAdmit",
      "college admissions",
      "college decision",
      "university comparison",
      "cross admit data",
      "dual admits",
      "college rankings",
      "Shorts",
    ],
    defaultLanguage: "en",
    defaultAudioLanguage: "en",
    addCommentIfMissing:
      "Which two universities are YOU deciding between? Drop them below and compare real dual-admit stats free 👉 https://www.crossadmit.com",
  },
  {
    id: "-OscJFwOZKU",
    reason: "English video had mixed Arabic + English + Korean title/description/tags",
    title: "KAUST vs KFUPM — 63% of Dual-Admits Pick THIS Saudi Giant! #Shorts",
    description: [
      "Admitted to both KAUST and KFUPM in Saudi Arabia? See where 149 real dual-admitted students actually enrolled on CrossAdmit!",
      "",
      "📊 CrossAdmit Real Dual-Admit Data (n=149):",
      "• Overall Winner: KAUST 63% vs KFUPM 37%",
      "• AI, Research & Grad: KAUST 63% vs KFUPM 37%",
      "• Engineering & Energy: KAUST 57% vs KFUPM 43%",
      "",
      "👉 Full KAUST vs KFUPM breakdown & live vote:",
      "https://www.crossadmit.com/vs/kaust-vs-kfupm",
      "",
      "🌐 Compare 1,142+ global universities free on CrossAdmit:",
      "https://www.crossadmit.com",
      "",
      "#CrossAdmit #KAUST #KFUPM #SaudiArabia #STEM #MiddleEast #CollegeAdmissions #UniversityComparison #Shorts",
    ].join("\n"),
    tags: [
      "CrossAdmit",
      "KAUST",
      "KFUPM",
      "KAUST vs KFUPM",
      "Saudi Arabia universities",
      "Middle East STEM",
      "college admissions",
      "dual admit",
      "university comparison",
      "Shorts",
    ],
    defaultLanguage: "en",
    defaultAudioLanguage: "en",
    addCommentIfMissing:
      "KAUST (63%) vs KFUPM (37%) across 149 real dual-admits! Which Saudi STEM powerhouse would YOU pick? 👉 https://www.crossadmit.com/vs/kaust-vs-kfupm",
  },
  {
    id: "6c9YP_2DSgc",
    reason: "Korean video had English CTA lines & hashtags in description/tags",
    description: [
      "서울대·연세대·고려대·KAIST·포스텍·성균관대·서강대·한양대 8강 동시합격 토너먼트! 최종 우승: 서울대",
      "",
      "🏆 16강 대학 이상형 월드컵 & 나만의 선호도 표 만들기:",
      "https://www.crossadmit.com/tier?utm_source=youtube&utm_medium=shorts&utm_campaign=kr-top8-bracket-ko",
      "",
      "📊 전 세계 대학 실측 선호도 랭킹:",
      "https://www.crossadmit.com/rankings?utm_source=youtube&utm_medium=shorts&utm_campaign=kr-top8-bracket-ko",
      "",
      "#크로스어드밋 #CrossAdmit #서울대 #연세대 #고려대 #카이스트 #포스텍 #동시합격 #대학입시 #Shorts",
    ].join("\n"),
    tags: [
      "크로스어드밋",
      "CrossAdmit",
      "서울대",
      "연세대",
      "고려대",
      "카이스트",
      "동시합격",
      "대학토너먼트",
      "대학입시",
      "Shorts",
    ],
    defaultLanguage: "ko",
    defaultAudioLanguage: "ko",
  },
  {
    id: "kDda274nTUE",
    reason: "Korean video had English hashtags & tags",
    description: [
      "서울대 공대 vs KAIST 동시합격 30명 실측 결과: 서울대 57% vs KAIST 43%!",
      "",
      "📊 전체 비교 & 합격자 선택 사유 보기:",
      "https://www.crossadmit.com/vs/snu-vs-kaist?utm_source=social&utm_medium=reel&utm_campaign=group-chat-snu-kaist-ko",
      "",
      "#크로스어드밋 #CrossAdmit #서울대 #카이스트 #동시합격 #공대 #대학입시 #Shorts",
    ].join("\n"),
    tags: [
      "크로스어드밋",
      "CrossAdmit",
      "서울대",
      "서울대 공대",
      "카이스트",
      "KAIST",
      "동시합격",
      "대학입시",
      "Shorts",
    ],
    defaultLanguage: "ko",
    defaultAudioLanguage: "ko",
  },
  {
    id: "WPVojbZw3EY",
    reason: "Brazilian Portuguese video had defaultLanguage=pt-PT instead of pt-BR",
    defaultLanguage: "pt-BR",
    defaultAudioLanguage: "pt-BR",
  },
];

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const token = await getYoutubeAccessToken(env);

  // Strict Channel Guard
  const chRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const chJson = (await chRes.json()) as {
    items?: Array<{ id: string; snippet?: { title?: string; customUrl?: string } }>;
  };
  const ch = chJson.items?.[0];
  if (!ch || (env.YOUTUBE_CROSSADMIT_CHANNEL_ID && ch.id !== env.YOUTUBE_CROSSADMIT_CHANNEL_ID)) {
    throw new Error(`CHANNEL GUARD ABORT: got ${JSON.stringify(ch)}`);
  }
  console.log(`Verified YouTube channel: ${ch.snippet?.title} (${ch.snippet?.customUrl || ch.id})`);

  const results: Array<Record<string, unknown>> = [];

  for (const fix of FIXES) {
    // 1. Fetch existing snippet so we never lose categoryId or untouched fields
    const getRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${fix.id}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const getJson = (await getRes.json()) as {
      items?: Array<{ id: string; snippet: Record<string, unknown> }>;
    };
    const existing = getJson.items?.[0];
    if (!existing) {
      throw new Error(`Video not found: ${fix.id}`);
    }

    const updatedSnippet: Record<string, unknown> = {
      title: (fix.title ?? (existing.snippet.title as string)).slice(0, 100),
      description: fix.description ?? (existing.snippet.description as string),
      tags: fix.tags ?? (existing.snippet.tags as string[]),
      categoryId: (existing.snippet.categoryId as string) || "27",
      defaultLanguage: fix.defaultLanguage,
      defaultAudioLanguage: fix.defaultAudioLanguage,
    };

    const putRes = await fetch("https://www.googleapis.com/youtube/v3/videos?part=snippet", {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        id: fix.id,
        snippet: updatedSnippet,
      }),
    });
    const putJson = (await putRes.json()) as { id?: string; error?: unknown };
    if (!putRes.ok || !putJson.id) {
      throw new Error(`Failed to update YT video ${fix.id}: ${JSON.stringify(putJson)}`);
    }

    let commentAdded = false;
    if (fix.addCommentIfMissing) {
      // Check if channel already has a comment
      const cListRes = await fetch(
        `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${fix.id}&maxResults=20`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const cListJson = (await cListRes.json()) as {
        items?: Array<{ snippet?: { topLevelComment?: { snippet?: { authorChannelId?: { value?: string } } } } }>;
      };
      const hasOwn = (cListJson.items || []).some(
        (it) => it.snippet?.topLevelComment?.snippet?.authorChannelId?.value === ch.id
      );
      if (!hasOwn) {
        const cPost = await fetch("https://www.googleapis.com/youtube/v3/commentThreads?part=snippet", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json; charset=UTF-8",
          },
          body: JSON.stringify({
            snippet: {
              videoId: fix.id,
              topLevelComment: {
                snippet: { textOriginal: fix.addCommentIfMissing },
              },
            },
          }),
        });
        commentAdded = cPost.ok;
      }
    }

    results.push({
      id: fix.id,
      url: `https://www.youtube.com/shorts/${fix.id}`,
      reason: fix.reason,
      newTitle: updatedSnippet.title,
      defaultLanguage: fix.defaultLanguage,
      defaultAudioLanguage: fix.defaultAudioLanguage,
      commentAdded,
    });
    console.log(`✅ Fixed YT ${fix.id}: ${updatedSnippet.title}`);
  }

  console.log("\n=== YOUTUBE FIX SUMMARY ===");
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error("[fixYoutubeLanguageConsistency] Fatal:", err);
  process.exit(1);
});
