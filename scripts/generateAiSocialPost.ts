import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import sharp from "sharp";
import { buildVsPairData } from "../lib/vsData";
import { loadEnvLocal, type SocialPostManifest } from "./uploadThreadsPost";
import { assertSocialLanguageConsistency } from "./lib/socialLanguageGuard";
import type { UniversityProfile } from "../lib/types";

/**
 * Real-Campus-Photography Multilingual Editorial Post Generator (Threads + X)
 *
 * ZERO AI-generated synthetic visuals — uses authentic verified university campus photographs
 * (from CrossAdmit's purified Wikimedia campus archive) in a crisp magazine split-screen layout
 * PLUS optional raw real-campus photo carousel slides!
 *
 * Usage:
 *   npx tsx scripts/generateAiSocialPost.ts --pair=snu-vs-ajou --lang=ko
 *   npx tsx scripts/generateAiSocialPost.ts --pair=harvard-vs-stanford --lang=en
 *   npx tsx scripts/generateAiSocialPost.ts --pair=utokyo-vs-kyoto --lang=ja
 */

export type TargetLang = "ko" | "en" | "ja" | "zh" | "es" | "pt";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "output", "social-posts");

function logoToDataUri(logoUrl?: string): string | null {
  if (!logoUrl) return null;
  const localPath = path.join(ROOT, "public", logoUrl.replace(/^\//, ""));
  if (!fs.existsSync(localPath)) return null;
  const ext = path.extname(localPath).toLowerCase();
  const mime =
    ext === ".svg"
      ? "image/svg+xml"
      : ext === ".jpg" || ext === ".jpeg"
      ? "image/jpeg"
      : ext === ".webp"
      ? "image/webp"
      : "image/png";
  return `data:${mime};base64,${fs.readFileSync(localPath).toString("base64")}`;
}

function getLocalizedUniName(
  name: { ko: string; en: string; zh: string; ja: string },
  lang: TargetLang
): string {
  if (lang === "ko") return name.ko.replace(/\([^)]*캠\)$/, "").trim();
  if (lang === "ja") return name.ja || name.en;
  if (lang === "zh") return name.zh || name.en;
  return name.en;
}

function getCandidatePhotoUrls(u: UniversityProfile): string[] {
  const raw: string[] = [];
  if (u.coverPhotoUrl) raw.push(u.coverPhotoUrl);
  for (const g of u.gallery || []) {
    if (g.imageUrl) raw.push(g.imageUrl);
  }
  // Prefer accurate iconic campus photos & skip known mismatched filenames (e.g. Kyotogeidai on kyoto)
  const filtered = raw.filter((url) => {
    let decoded = url;
    try {
      decoded = decodeURIComponent(url);
    } catch {
      // ignore malformed URI sequences
    }
    if (u.slug === "kyoto" && /kyotogeidai|kyōtogeidai|univ\._of_arts/i.test(decoded)) return false;
    return /^https?:\/\//i.test(url);
  });
  return Array.from(new Set(filtered.length > 0 ? filtered : raw.filter((u2) => /^https?:\/\//i.test(u2))));
}

async function fetchRealCampusPhotoBuffer(u: UniversityProfile): Promise<Buffer | null> {
  const candidates = getCandidatePhotoUrls(u);
  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "CrossAdmitEditorial/1.0 (https://www.crossadmit.com; contact@crossadmit.com)",
          Accept: "image/jpeg,image/png,image/webp,image/*,*/*",
        },
        redirect: "follow",
      });
      if (!res.ok) continue;
      const arr = Buffer.from(await res.arrayBuffer());
      if (arr.length < 10_000) continue;
      // Validate & normalize to crisp JPEG via sharp
      const normalized = await sharp(arr)
        .rotate()
        .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 90, mozjpeg: true })
        .toBuffer();
      return normalized;
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function saveCleanCampusCarouselSlide(
  photoBuf: Buffer,
  outPath: string,
  uniName: string,
  cityCountry: string,
  pctLabel: string
): Promise<string> {
  // Produce a crisp 1080x1350 real campus photo with minimal editorial photo caption strip at the bottom
  const resized = await sharp(photoBuf)
    .resize(1080, 1350, { fit: "cover", position: "center" })
    .jpeg({ quality: 90 })
    .toBuffer();

  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const overlaySvg = Buffer.from(
    `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="68%" stop-color="rgba(0,0,0,0)" />
          <stop offset="100%" stop-color="rgba(0,0,0,0.82)" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1080" height="1350" fill="url(#g)" />
      <rect x="48" y="1148" width="984" height="154" rx="22" fill="rgba(17,17,17,0.78)" stroke="rgba(255,255,255,0.25)" stroke-width="2" />
      <text x="84" y="1214" font-family="Malgun Gothic, Arial, sans-serif" font-size="44" font-weight="900" fill="#FFFFFF">${esc(uniName)}</text>
      <text x="84" y="1268" font-family="Malgun Gothic, Arial, sans-serif" font-size="25" font-weight="600" fill="#CBD5E1">${esc(cityCountry)}</text>
      <rect x="756" y="1178" width="242" height="92" rx="16" fill="#FDE047" />
      <text x="877" y="1240" text-anchor="middle" font-family="Malgun Gothic, Arial, sans-serif" font-size="46" font-weight="900" fill="#111111">${esc(pctLabel)}</text>
    </svg>`
  );

  await sharp(resized)
    .composite([{ input: overlaySvg, top: 0, left: 0 }])
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(outPath);

  return outPath;
}

const CARD_UI_COPY: Record<
  TargetLang,
  {
    kicker: string;
    subtitle: string;
    winnerTag: string;
    chosePrefix: string;
    footerPrompt: string;
    footerCta: string;
  }
> = {
  ko: {
    kicker: "실측 동시합격 데이터",
    subtitle: "두 대학에 동시에 합격했을 때 실제 최종 선택 비율",
    winnerTag: "더 많이 선택됨",
    chosePrefix: "최종 선택",
    footerPrompt: "둘 다 붙는다면 당신의 선택은?",
    footerCta: "댓글로 투표 👇",
  },
  en: {
    kicker: "REAL CROSS-ADMIT DATA",
    subtitle: "Where students actually enroll when admitted to both",
    winnerTag: "MORE CHOSEN",
    chosePrefix: "Enrolled",
    footerPrompt: "Admitted to both — which do you pick?",
    footerCta: "Vote below 👇",
  },
  ja: {
    kicker: "実測 W合格データ",
    subtitle: "両校に同時合格した受験生の実際の最終進学率",
    winnerTag: "選好度リード",
    chosePrefix: "進学選択",
    footerPrompt: "両方合格したらどっちに進学する？",
    footerCta: "リプで投票 👇",
  },
  zh: {
    kicker: "真实双录取选择数据",
    subtitle: "同时拿到两所名校Offer的学生最终去向统计",
    winnerTag: "更多人选择",
    chosePrefix: "最终入读",
    footerPrompt: "两所同时录取，你会去哪所？",
    footerCta: "评论区投票 👇",
  },
  es: {
    kicker: "DATOS REALES DE DOBLE ADMISIÓN",
    subtitle: "Dónde se matriculan quienes ingresan a ambas",
    winnerTag: "MÁS ELEGIDA",
    chosePrefix: "Eligieron",
    footerPrompt: "Si ingresas a ambas, ¿cuál eliges?",
    footerCta: "Vota abajo 👇",
  },
  pt: {
    kicker: "DADOS REAIS DE DUPLA APROVAÇÃO",
    subtitle: "Onde os estudantes se matriculam ao passar nas duas",
    winnerTag: "MAIS ESCOLHIDA",
    chosePrefix: "Escolheram",
    footerPrompt: "Passou nas duas — qual você escolhe?",
    footerCta: "Vote abaixo 👇",
  },
};

function renderEditorialPhotoVsCard(opts: {
  outPngPath: string;
  lang: TargetLang;
  leftName: string;
  rightName: string;
  leftCity: string;
  rightCity: string;
  leftLogo: string | null;
  rightLogo: string | null;
  leftPhotoDataUri: string | null;
  rightPhotoDataUri: string | null;
  leftPct: number;
  rightPct: number;
  choseLeft: number;
  choseRight: number;
  totalAdmitted: number;
  insightLine?: string;
  pairUrl: string;
}) {
  const ui = CARD_UI_COPY[opts.lang];
  const leftWins = opts.leftPct >= opts.rightPct;
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const leftBgStyle = opts.leftPhotoDataUri
    ? `background-image: url('${opts.leftPhotoDataUri}'); background-size: cover; background-position: center;`
    : `background: linear-gradient(135deg, #1E293B, #334155);`;
  const rightBgStyle = opts.rightPhotoDataUri
    ? `background-image: url('${opts.rightPhotoDataUri}'); background-size: cover; background-position: center;`
    : `background: linear-gradient(135deg, #1E3A8A, #0369A1);`;

  const html = `<!DOCTYPE html>
<html lang="${opts.lang}">
<head>
<meta charset="utf-8" />
<style>
  @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100vh; overflow: hidden;
    font-family: 'Pretendard', 'Noto Sans JP', 'Noto Sans SC', 'Malgun Gothic', sans-serif;
    background: #FAF8F4; color: #111111;
    display: flex; flex-direction: column;
  }

  /* TOP 56%: FULL-BLEED REAL CAMPUS PHOTOGRAPHY SPLIT-SCREEN */
  .photo-stage {
    position: relative;
    height: 55%;
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-bottom: 5px solid #111111;
    overflow: hidden;
  }
  .photo-half {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  .photo-left { ${leftBgStyle} border-right: 3px solid #FFFFFF; }
  .photo-right { ${rightBgStyle} border-left: 3px solid #FFFFFF; }
  .scrim {
    position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.06) 42%, rgba(0,0,0,0.78) 100%);
  }
  .top-badges {
    position: absolute; top: 32px; left: 36px; right: 36px;
    display: flex; justify-content: space-between; align-items: center; z-index: 6;
  }
  .brand-tag {
    background: #111111; color: #FDE047; font-size: 20px; font-weight: 900;
    padding: 10px 20px; border-radius: 10px; border: 2px solid #FDE047;
    letter-spacing: 0.02em;
  }
  .sample-tag {
    background: rgba(17,17,17,0.82); color: #FFFFFF; font-size: 19px; font-weight: 800;
    padding: 9px 18px; border-radius: 999px; border: 2px solid rgba(255,255,255,0.35);
    backdrop-filter: blur(6px);
  }
  .vs-circle {
    position: absolute; left: 50%; top: 52%; transform: translate(-50%, -50%);
    width: 88px; height: 88px; border-radius: 50%;
    background: #111111; color: #FDE047; border: 4px solid #FFFFFF;
    font-size: 30px; font-weight: 900; display: flex; align-items: center; justify-content: center;
    box-shadow: 0 10px 30px rgba(0,0,0,0.55); z-index: 6;
  }
  .campus-caption {
    position: absolute; left: 28px; right: 28px; bottom: 26px; z-index: 5;
    display: flex; align-items: center; gap: 16px; color: #FFFFFF;
  }
  .emblem {
    width: 72px; height: 72px; border-radius: 18px; background: #FFFFFF;
    border: 3px solid #111111; padding: 8px; flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    font-size: 22px; font-weight: 900; color: #111111;
    box-shadow: 0 6px 18px rgba(0,0,0,0.4);
  }
  .emblem img { width: 100%; height: 100%; object-fit: contain; }
  .cname { font-size: 30px; font-weight: 900; line-height: 1.15; text-shadow: 0 2px 12px rgba(0,0,0,0.75); }
  .ccity { font-size: 17px; font-weight: 700; color: #E2E8F0; margin-top: 4px; text-shadow: 0 1px 8px rgba(0,0,0,0.75); }
  .win-pill {
    position: absolute; top: 96px; ${leftWins ? "left: 28px;" : "right: 28px;"} z-index: 6;
    background: #FDE047; color: #111111; border: 3px solid #111111;
    font-size: 18px; font-weight: 900; padding: 6px 16px; border-radius: 999px;
    box-shadow: 4px 4px 0 #111111;
  }

  /* BOTTOM 45%: CRISP EDITORIAL DATA PAPER */
  .editorial {
    flex: 1;
    padding: 36px 48px 34px;
    display: flex; flex-direction: column; justify-content: space-between;
    background: #FAF8F4;
  }
  .ed-head { text-align: center; }
  .ed-kicker {
    display: inline-block; background: #111111; color: #FFFFFF;
    font-size: 17px; font-weight: 900; padding: 5px 16px; border-radius: 999px;
    letter-spacing: 0.04em; margin-bottom: 10px;
  }
  .ed-sub { font-size: 23px; font-weight: 800; color: #44403C; }

  .score-row {
    display: grid; grid-template-columns: 1fr 1fr; gap: 22px; margin-top: 14px;
  }
  .score-box {
    background: #FFFFFF; border: 3px solid #111111; border-radius: 20px;
    padding: 20px 24px; display: flex; align-items: baseline; justify-content: space-between;
    box-shadow: 5px 5px 0 #111111;
  }
  .score-box.win {
    background: #FEF9C3; border-width: 4px;
  }
  .score-pct { font-size: 68px; font-weight: 900; letter-spacing: -0.04em; line-height: 1; }
  .score-box.win .score-pct { color: #111111; }
  .score-box:not(.win) .score-pct { color: #64748B; }
  .score-meta { text-align: right; }
  .score-uni { font-size: 21px; font-weight: 900; color: #111111; }
  .score-n { font-size: 17px; font-weight: 700; color: #57534E; margin-top: 3px; }

  .bar {
    height: 32px; width: 100%; border-radius: 12px; overflow: hidden;
    display: flex; border: 3px solid #111111; background: #E7E5E4; margin-top: 16px;
  }
  .bar-l {
    width: ${opts.leftPct}%;
    background: ${leftWins ? "#1D4ED8" : "#94A3B8"};
  }
  .bar-r {
    width: ${opts.rightPct}%;
    background: ${!leftWins ? "#1D4ED8" : "#94A3B8"};
  }

  .insight {
    margin-top: 14px; background: #18181B; color: #FDE047;
    border-radius: 14px; padding: 14px 22px; font-size: 20px; font-weight: 800;
    text-align: center; letter-spacing: -0.02em;
  }

  .footer-bar {
    margin-top: 14px; display: flex; justify-content: space-between; align-items: center; gap: 16px;
    border-top: 2px solid #D6D3D1; padding-top: 14px;
  }
  .f-prompt { font-size: 20px; font-weight: 900; color: #111111; white-space: nowrap; }
  .f-url { font-size: 16px; font-weight: 800; color: #57534E; white-space: nowrap; }
</style>
</head>
<body>
  <div class="photo-stage">
    <div class="top-badges">
      <div class="brand-tag">CROSSADMIT · ${opts.lang === "ko" ? "실측 데이터" : opts.lang === "ja" ? "実測データ" : opts.lang === "zh" ? "实测数据" : "REAL DATA"}</div>
      <div class="sample-tag">n = ${opts.totalAdmitted.toLocaleString()}</div>
    </div>
    <div class="win-pill">👑 ${esc(ui.winnerTag)}</div>
    <div class="vs-circle">VS</div>

    <div class="photo-half photo-left">
      <div class="scrim"></div>
      <div class="campus-caption">
        <div class="emblem">${opts.leftLogo ? `<img src="${opts.leftLogo}" />` : esc(opts.leftName.slice(0, 3))}</div>
        <div>
          <div class="cname">${esc(opts.leftName)}</div>
          <div class="ccity">${esc(opts.leftCity)}</div>
        </div>
      </div>
    </div>

    <div class="photo-half photo-right">
      <div class="scrim"></div>
      <div class="campus-caption">
        <div class="emblem">${opts.rightLogo ? `<img src="${opts.rightLogo}" />` : esc(opts.rightName.slice(0, 3))}</div>
        <div>
          <div class="cname">${esc(opts.rightName)}</div>
          <div class="ccity">${esc(opts.rightCity)}</div>
        </div>
      </div>
    </div>
  </div>

  <div class="editorial">
    <div class="ed-head">
      <div class="ed-kicker">${esc(ui.kicker)}</div>
      <div class="ed-sub">${esc(ui.subtitle)}</div>
    </div>

    <div class="score-row">
      <div class="score-box ${leftWins ? "win" : ""}">
        <div class="score-pct">${opts.leftPct.toFixed(1)}%</div>
        <div class="score-meta">
          <div class="score-uni">${esc(opts.leftName)}</div>
          <div class="score-n">${esc(ui.chosePrefix)} ${opts.choseLeft}</div>
        </div>
      </div>
      <div class="score-box ${!leftWins ? "win" : ""}">
        <div class="score-pct">${opts.rightPct.toFixed(1)}%</div>
        <div class="score-meta">
          <div class="score-uni">${esc(opts.rightName)}</div>
          <div class="score-n">${esc(ui.chosePrefix)} ${opts.choseRight}</div>
        </div>
      </div>
    </div>

    <div class="bar">
      <div class="bar-l"></div>
      <div class="bar-r"></div>
    </div>

    ${opts.insightLine ? `<div class="insight">${esc(opts.insightLine)}</div>` : ""}

    <div class="footer-bar">
      <div class="f-prompt">${esc(ui.footerPrompt)} ${esc(ui.footerCta)}</div>
      <div class="f-url">${esc(opts.pairUrl.replace(/^https?:\/\/(www\.)?/, ""))}</div>
    </div>
  </div>
</body>
</html>`;

  const htmlPath = opts.outPngPath.replace(/\.png$/, ".html");
  fs.writeFileSync(htmlPath, html, "utf-8");

  const edgePath = fs.existsSync("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe")
    ? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
    : "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const profDir = path.join(OUT_DIR, `.edge-tmp-${Date.now()}`);

  execFileSync(
    edgePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      `--user-data-dir=${profDir}`,
      "--window-size=1080,1350",
      "--virtual-time-budget=3500",
      `--screenshot=${opts.outPngPath}`,
      `file:///${htmlPath.replace(/\\/g, "/")}`,
    ],
    { stdio: "pipe" }
  );
  fs.unlinkSync(htmlPath);
  fs.rmSync(profDir, { recursive: true, force: true });
}

async function generateCopyWithClaude(opts: {
  apiKey?: string;
  lang: TargetLang;
  leftName: string;
  rightName: string;
  leftPct: number;
  rightPct: number;
  totalAdmitted: number;
  topMajorsSummary: string;
  pairUrl: string;
}): Promise<{
  threadsText: string;
  threadsReply: string;
  xText: string;
  xReply: string;
  insightLine: string;
}> {
  const langNames: Record<TargetLang, string> = {
    ko: "Korean (natural authentic human community tone, 100% Korean only)",
    en: "English (crisp US college admissions editorial tone, 100% English only)",
    ja: "Japanese (natural Japanese university exam SNS tone, 100% Japanese only)",
    zh: "Simplified Chinese (Xiaohongshu/Threads style, 100% Chinese only)",
    es: "Spanish (natural Latin American student tone, 100% Spanish only)",
    pt: "Brazilian Portuguese (natural ENEM/Vestibular tone, 100% Portuguese only)",
  };

  if (opts.apiKey && !opts.apiKey.includes("[SENSITIVE]")) {
    const prompt = `You write authentic, human-sounding university cross-admit posts for @crossadmit using real campus photography.
Target language: ${langNames[opts.lang]}
CRITICAL RULES:
- Write 100% in the target language ONLY. Never mix Korean into non-Korean posts, never mix English hashtags into Korean/Japanese/Chinese posts.
- Sound like a real data journalist / admissions insider, NOT a spammy AI bot.

Verified real data:
- Matchup: ${opts.leftName} vs ${opts.rightName}
- Real cross-admit enrollment split: ${opts.leftName} ${opts.leftPct.toFixed(1)}% vs ${opts.rightName} ${opts.rightPct.toFixed(1)}% (sample n=${opts.totalAdmitted})
- Top majors breakdown: ${opts.topMajorsSummary}
- Link (ONLY put in the reply, NEVER in the main post!): ${opts.pairUrl}

Return STRICT JSON only (no markdown fences):
{
  "insightLine": "One crisp 1-line data takeaway (max 58 chars in target language) explaining WHY this split happened based on the majors/reputation.",
  "threadsText": "Scroll-stopping hook + exact stat + brief real-data nuance + debate question for Threads. Max 380 chars. NO URL in main post.",
  "threadsReply": "Short 1-2 line context/insight + exact URL ${opts.pairUrl}. Max 240 chars.",
  "xText": "Punchy hook + exact stat + 2-3 native-language hashtags for X. Max 220 chars. NO URL in main tweet.",
  "xReply": "Short context + exact URL ${opts.pairUrl}. Max 180 chars."
}`;

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": opts.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-5-20250929",
          max_tokens: 750,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const j = (await res.json()) as { content?: Array<{ text?: string }> };
        const raw = (j.content?.[0]?.text || "").trim();
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as {
            insightLine?: string;
            threadsText?: string;
            threadsReply?: string;
            xText?: string;
            xReply?: string;
          };
          if (parsed.threadsText && parsed.xText) {
            return {
              insightLine: (parsed.insightLine || "").trim().slice(0, 72),
              threadsText: parsed.threadsText.trim().slice(0, 480),
              threadsReply: (parsed.threadsReply || opts.pairUrl).trim().slice(0, 450),
              xText: parsed.xText.trim().slice(0, 260),
              xReply: (parsed.xReply || opts.pairUrl).trim().slice(0, 260),
            };
          }
        }
      }
    } catch {
      // fall through to native fallback
    }
  }

  const l = opts.leftName;
  const r = opts.rightName;
  const lp = opts.leftPct.toFixed(1);
  const rp = opts.rightPct.toFixed(1);

  if (opts.lang === "ko") {
    const isSnuAjou = l.includes("서울") && r.includes("아주");
    return {
      insightLine: isSnuAjou
        ? "반전 이유: 아주대 선택 11명 전원 ‘의대·약대’ 합격자!"
        : `실측 표본 ${opts.totalAdmitted}명 기준 실제 최종 등록 선택률`,
      threadsText: isSnuAjou
        ? `서울대 vs 아주대, 둘 다 붙으면 어디 갈까?\n\n실제 동시합격자 선택 결과는 충격적인 아주대 78.6% 압승 (서울대 21.4%)… 😮\n\n말도 안 되는 이 결과, 알고 보니 아주대를 선택한 11명 중 11명 전원이 ‘아주대 의대·약대’ 합격자였습니다.\n\n당신이 서울대 공대·경영 vs 아주대 의대·약대 둘 다 붙는다면 어디를 선택하시겠어요? 👇`
        : `${l} vs ${r}, 둘 다 붙으면 실제로 어디 갈까?\n\n실측 동시합격 선택률:\n• ${l}: ${lp}%\n• ${r}: ${rp}% (표본 ${opts.totalAdmitted}명)\n\n예상한 결과인가요? 여러분의 선택을 댓글로 남겨주세요 👇`,
      threadsReply: `실제 합격자 개별 학과·스펙·선택 사유 원문 보기 👉 ${opts.pairUrl}`,
      xText: isSnuAjou
        ? `서울대 vs 아주대 동시합격 실측 결과:\n서울대 21.4% vs 아주대 78.6% 😮\n\n반전 이유: 아주대 선택 11명 전원 의대·약대!\n당신이라면 어디? 👇 #서울대 #아주대 #의대 #입시`
        : `${l} vs ${r} 동시합격 실측 선택률\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\n둘 다 붙는다면? 👇 #입시 #대학비교`,
      xReply: `실제 합격자 학과·스펙·후기 전체 보기 👉 ${opts.pairUrl}`,
    };
  }
  if (opts.lang === "ja") {
    return {
      insightLine: `実測標本 n=${opts.totalAdmitted} · 同時合格者の実際の最終進学データ`,
      threadsText: `${l} vs ${r}、両方合格したら実際どっちに進学する？\n\nW合格者の実測データ：\n・${l}：${lp}%\n・${r}：${rp}%（標本 n=${opts.totalAdmitted}）\n\nキャンパスの雰囲気も研究環境も全く違う2校。あなたが両方受かったらどちらを選びますか？ 👇`,
      threadsReply: `学部別の進学理由・実測データ詳細はこちら 👉 ${opts.pairUrl}`,
      xText: `${l} vs ${r} W合格の最終進学率\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\n両方受かったらどっち？👇 #大学受験 #大学比較`,
      xReply: `合格者の詳細データ・体験記はこちら 👉 ${opts.pairUrl}`,
    };
  }
  if (opts.lang === "pt") {
    return {
      insightLine: `Amostra real n=${opts.totalAdmitted} · Escolhas de dupla aprovação`,
      threadsText: `${l} vs ${r}: se você passar nas duas, qual escolheria?\n\nDados reais de dupla aprovação:\n• ${l}: ${lp}%\n• ${r}: ${rp}% (n=${opts.totalAdmitted})\n\nQual seria a sua escolha? Comente abaixo 👇`,
      threadsReply: `Dados completos e relatos reais 👉 ${opts.pairUrl}`,
      xText: `${l} vs ${r} — Dupla Aprovação\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\nQual você escolhe? 👇 #ENEM #Vestibular`,
      xReply: `Confira os dados completos 👉 ${opts.pairUrl}`,
    };
  }
  if (opts.lang === "es") {
    return {
      insightLine: `Muestra real n=${opts.totalAdmitted} · Doble admisión`,
      threadsText: `${l} vs ${r}: si te aceptan en ambas, ¿cuál eliges?\n\nDatos reales de doble admisión:\n• ${l}: ${lp}%\n• ${r}: ${rp}% (n=${opts.totalAdmitted})\n\n¿Cuál elegirías tú? Cuéntanos abajo 👇`,
      threadsReply: `Explora los datos y reseñas reales 👉 ${opts.pairUrl}`,
      xText: `${l} vs ${r} — Doble Admisión\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\n¿Cuál eliges? 👇 #Universidad #Admisión`,
      xReply: `Ver estadísticas completas 👉 ${opts.pairUrl}`,
    };
  }
  if (opts.lang === "zh") {
    return {
      insightLine: `真实样本 n=${opts.totalAdmitted} · 双录取最终去向`,
      threadsText: `${l} vs ${r}，同时拿到两所名校Offer你会去哪所？\n\n真实双录取去向统计：\n• ${l}：${lp}%\n• ${r}：${rp}%（样本 n=${opts.totalAdmitted}）\n\n两所同时录取，你的选择是？评论区聊聊 👇`,
      threadsReply: `查看完整录取背景与选择理由 👉 ${opts.pairUrl}`,
      xText: `${l} vs ${r} 双录取真实选择\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\n你会选哪所？👇 #留学 #名校对比`,
      xReply: `完整实测数据 👉 ${opts.pairUrl}`,
    };
  }
  return {
    insightLine: `Verified cross-admit sample n=${opts.totalAdmitted} · Real campus data`,
    threadsText: `${l} vs ${r}: When students get into BOTH, where do they actually go?\n\nReal cross-admit enrollment split:\n• ${l}: ${lp}%\n• ${r}: ${rp}% (n=${opts.totalAdmitted})\n\nEast Coast tradition vs Silicon Valley momentum — which campus are you picking? 👇`,
    threadsReply: `Full stats, applicant specs & real decision reasons 👉 ${opts.pairUrl}`,
    xText: `${l} vs ${r} — Real Cross-Admit Split\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\nAdmitted to both — which do YOU pick? 👇 #CollegeAdmissions #HigherEd`,
    xReply: `Full dataset & decision breakdown 👉 ${opts.pairUrl}`,
  };
}

export async function generateSocialPostForPair(
  pairSlug: string,
  lang: TargetLang
): Promise<string> {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const [leftParam, rightParam] = pairSlug.split("-vs-");
  if (!leftParam || !rightParam) {
    throw new Error(`Invalid pair format "${pairSlug}" — expected left-vs-right`);
  }

  const data = await buildVsPairData({
    leftParam,
    rightParam,
    verifiedOnly: false,
    includeLiveSupabase: false,
    maxSubmissions: 80,
  });
  if (!data) throw new Error(`Could not resolve matchup: ${pairSlug}`);

  const leftName = getLocalizedUniName(data.left.name, lang);
  const rightName = getLocalizedUniName(data.right.name, lang);

  // Fetch REAL university campus photography in parallel
  const [leftPhotoBuf, rightPhotoBuf] = await Promise.all([
    fetchRealCampusPhotoBuffer(data.left),
    fetchRealCampusPhotoBuffer(data.right),
  ]);
  const leftPhotoUri = leftPhotoBuf
    ? `data:image/jpeg;base64,${leftPhotoBuf.toString("base64")}`
    : null;
  const rightPhotoUri = rightPhotoBuf
    ? `data:image/jpeg;base64,${rightPhotoBuf.toString("base64")}`
    : null;

  const majorCounts = new Map<string, number>();
  for (const s of data.pairSubmissions) {
    const key = `${s.registeredUniversity} ${s.registeredMajor || ""}`.trim();
    majorCounts.set(key, (majorCounts.get(key) || 0) + 1);
  }
  const topMajorsSummary =
    Array.from(majorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, v]) => `${k} (${v})`)
      .join(", ") || "Mixed undergraduate & graduate majors";

  const langQuery = lang === "ko" ? "" : `?lang=${lang}`;
  const pairUrl = `https://www.crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}${langQuery}`;

  const env = { ...loadEnvLocal(), ...process.env };
  const copy = await generateCopyWithClaude({
    apiKey: env.ANTHROPIC_API_KEY,
    lang,
    leftName,
    rightName,
    leftPct: data.stats.leftPct,
    rightPct: data.stats.rightPct,
    totalAdmitted: data.stats.totalAdmitted,
    topMajorsSummary,
    pairUrl,
  });

  const baseName = `${data.left.slug}-vs-${data.right.slug}-${lang}`;
  const pngPath = path.join(OUT_DIR, `${baseName}.png`);
  const jsonPath = path.join(OUT_DIR, `${baseName}.json`);

  renderEditorialPhotoVsCard({
    outPngPath: pngPath,
    lang,
    leftName,
    rightName,
    leftCity: `${data.left.city}, ${data.left.country}`,
    rightCity: `${data.right.city}, ${data.right.country}`,
    leftLogo: logoToDataUri(data.left.logoUrl),
    rightLogo: logoToDataUri(data.right.logoUrl),
    leftPhotoDataUri: leftPhotoUri,
    rightPhotoDataUri: rightPhotoUri,
    leftPct: data.stats.leftPct,
    rightPct: data.stats.rightPct,
    choseLeft: data.stats.choseLeft,
    choseRight: data.stats.choseRight,
    totalAdmitted: data.stats.totalAdmitted,
    insightLine: copy.insightLine,
    pairUrl,
  });

  // Also save 2 real full-bleed campus photography slides for authentic Threads carousels!
  const carouselImages: string[] = [pngPath];
  if (leftPhotoBuf) {
    const leftSlide = path.join(OUT_DIR, `${baseName}-campus-1.jpg`);
    await saveCleanCampusCarouselSlide(
      leftPhotoBuf,
      leftSlide,
      leftName,
      `${data.left.city}, ${data.left.country}`,
      `${data.stats.leftPct.toFixed(1)}%`
    );
    carouselImages.push(leftSlide);
  }
  if (rightPhotoBuf) {
    const rightSlide = path.join(OUT_DIR, `${baseName}-campus-2.jpg`);
    await saveCleanCampusCarouselSlide(
      rightPhotoBuf,
      rightSlide,
      rightName,
      `${data.right.city}, ${data.right.country}`,
      `${data.stats.rightPct.toFixed(1)}%`
    );
    carouselImages.push(rightSlide);
  }

  const manifest: SocialPostManifest = {
    pair: `${data.left.slug}-vs-${data.right.slug}`,
    lang,
    url: pairUrl,
    imagePath: pngPath,
    carouselImages,
    threads: {
      text: copy.threadsText,
      replyText: copy.threadsReply,
    },
    x: {
      text: copy.xText,
      replyText: copy.xReply,
    },
  };

  assertSocialLanguageConsistency({
    platform: "threads",
    filePath: jsonPath,
    explicitLang: lang,
    fields: {
      threadsText: manifest.threads.text,
      threadsReply: manifest.threads.replyText,
      xText: manifest.x.text,
      xReply: manifest.x.replyText,
    },
  });

  fs.writeFileSync(jsonPath, JSON.stringify(manifest, null, 2), "utf-8");
  console.log(
    `[Generated Real-Photo Editorial] ${jsonPath} + ${carouselImages.length} real-campus slides`
  );
  return jsonPath;
}

async function main() {
  const args = process.argv.slice(2);
  const pair = args.find((a) => a.startsWith("--pair="))?.slice(7) || "snu-vs-ajou";
  const lang = (args.find((a) => a.startsWith("--lang="))?.slice(7) || "ko") as TargetLang;
  const manifestPath = await generateSocialPostForPair(pair, lang);
  console.log(fs.readFileSync(manifestPath, "utf-8"));
}

if (require.main === module) {
  main().catch((e) => {
    console.error("[generateAiSocialPost] Error:", e);
    process.exit(1);
  });
}
