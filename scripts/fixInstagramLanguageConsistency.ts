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

const IG_FIXES = [
  {
    id: "18123598274073939",
    permalink: "https://www.instagram.com/reel/DgyPXUhBH8s/",
    reason: "100% English video (WHY STUDENTS USE CROSSADMIT) had a Korean caption",
    newCaption: [
      "Choosing between college offers? Skip biased forum rumors and check real student decision data on CrossAdmit.",
      "",
      "3 things you can check 100% free on CrossAdmit:",
      "1. Real Dual-Admit Win Rates: 14,000+ real cross-admit decisions split by major",
      "2. 1,142+ Global Universities: Korea, US, Europe, LatAm, Middle East & Asia",
      "3. Official Notices & Campus YouTube: Official admissions portals and real student videos in one place",
      "",
      "Compare any two universities free 👉 crossadmit.com (link in bio)",
      "",
      "#CrossAdmit #CollegeAdmissions #CollegeDecision #UniversityComparison #HigherEd #Reels",
    ].join("\n"),
  },
  {
    id: "18427837318158142",
    permalink: "https://www.instagram.com/reel/DgvqktUIleY/",
    reason: "100% English video (KAUST vs KFUPM) had mixed Arabic + English + Korean caption",
    newCaption: [
      "KAUST vs KFUPM — when students get accepted to BOTH Saudi STEM giants, who wins? ⚔️",
      "",
      "Real CrossAdmit Dual-Admit Data (n=149):",
      "• Overall: KAUST 63% vs KFUPM 37%",
      "• AI, Research & Grad: KAUST 63% vs KFUPM 37%",
      "• Engineering & Energy: KAUST 57% vs KFUPM 43%",
      "",
      "Which one would YOU choose? Comment KAUST or KFUPM below 👇",
      "🔗 Full breakdown & live vote: crossadmit.com/vs/kaust-vs-kfupm (link in bio)",
      "",
      "#CrossAdmit #KAUST #KFUPM #SaudiArabia #STEM #MiddleEast #CollegeAdmissions #UniversityComparison #Reels",
    ].join("\n"),
  },
];

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const igUserId = env.INSTAGRAM_CROSSADMIT_USER_ID;
  const igToken = env.INSTAGRAM_CROSSADMIT_ACCESS_TOKEN;
  if (!igUserId || !igToken) throw new Error("Missing IG env vars");

  const meRes = await fetch(
    `${GRAPH_BASE}/${igUserId}?fields=username&access_token=${encodeURIComponent(igToken)}`
  );
  const me = (await meRes.json()) as { username?: string };
  if (me.username?.toLowerCase() !== "crossadmit") {
    throw new Error(`IG GUARD ABORT: got ${JSON.stringify(me)}`);
  }
  console.log(`Verified Instagram account: @${me.username}`);

  for (const fix of IG_FIXES) {
    // Check insights first
    let insights: unknown = null;
    try {
      const insRes = await fetch(
        `${GRAPH_BASE}/${fix.id}/insights?metric=views,reach,likes,comments&access_token=${encodeURIComponent(igToken)}`
      );
      insights = await insRes.json();
    } catch {}

    // Try Graph API caption update
    const upRes = await fetch(`${GRAPH_BASE}/${fix.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        caption: fix.newCaption,
        access_token: igToken,
      }),
    });
    const upJson = await upRes.json();
    console.log(
      JSON.stringify(
        {
          id: fix.id,
          permalink: fix.permalink,
          httpStatus: upRes.status,
          apiResponse: upJson,
          insights,
        },
        null,
        2
      )
    );
  }
}

main().catch((err) => {
  console.error("[fixInstagramLanguageConsistency] Fatal:", err);
  process.exit(1);
});
