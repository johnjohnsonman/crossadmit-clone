import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { buildVsPairData } from "../lib/vsData";
import { loadEnvLocal, type SocialPostManifest } from "./uploadThreadsPost";
import { assertSocialLanguageConsistency } from "./lib/socialLanguageGuard";

/**
 * Multilingual AI Post & 4:5 Viral Comparison Card Generator (Threads + X)
 *
 * Uses live CrossAdmit DB stats + Claude AI (`ANTHROPIC_API_KEY`) to write native-sounding
 * Korean, English, Japanese, Chinese, Spanish, or Portuguese posts + auto self-reply links,
 * and renders a crisp 1080x1350 viral comparison PNG card with real school logos.
 *
 * Usage:
 *   npx tsx scripts/generateAiSocialPost.ts --pair=snu-vs-ajou --lang=ko
 *   npx tsx scripts/generateAiSocialPost.ts --pair=utokyo-vs-kyoto --lang=ja
 *   npx tsx scripts/generateAiSocialPost.ts --pair=harvard-vs-stanford --lang=en
 *   npx tsx scripts/generateAiSocialPost.ts --pair=usp-vs-unicamp --lang=pt
 */

type TargetLang = "ko" | "en" | "ja" | "zh" | "es" | "pt";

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
    kicker: "🚨 실측 동시합격 데이터",
    subtitle: "두 대학에 동시합격한 수험생들의 실제 최종 선택률",
    winnerTag: "👑 더 많이 선택됨",
    chosePrefix: "최종 선택",
    footerPrompt: "당신이 둘 다 붙는다면 어디로?",
    footerCta: "댓글로 투표 👇",
  },
  en: {
    kicker: "🚨 REAL CROSS-ADMIT DATA",
    subtitle: "Where students actually enroll when admitted to both",
    winnerTag: "👑 WINNER",
    chosePrefix: "Enrolled",
    footerPrompt: "Admitted to both — which do YOU pick?",
    footerCta: "Vote in replies 👇",
  },
  ja: {
    kicker: "🚨 実測 W合格データ",
    subtitle: "2つの大学に同時合格した受験生の最終進学率",
    winnerTag: "👑 選好度トップ",
    chosePrefix: "進学選択",
    footerPrompt: "両方合格したら、どっちに進学する？",
    footerCta: "リプで投票 👇",
  },
  zh: {
    kicker: "🚨 真实双录取选择数据",
    subtitle: "同时拿到两所名校Offer的学生最终去向统计",
    winnerTag: "👑 更多人选择",
    chosePrefix: "最终入读",
    footerPrompt: "两所同时录取，你会怎么选？",
    footerCta: "评论区投票 👇",
  },
  es: {
    kicker: "🚨 DATOS REALES DE DOBLE ADMISIÓN",
    subtitle: "Dónde se matriculan realmente quienes ingresan a ambas",
    winnerTag: "👑 GANADOR",
    chosePrefix: "Eligieron",
    footerPrompt: "Si ingresas a ambas, ¿cuál eliges?",
    footerCta: "Vota en respuestas 👇",
  },
  pt: {
    kicker: "🚨 DADOS REAIS DE DUPLA APROVAÇÃO",
    subtitle: "Onde os estudantes realmente se matriculam ao passar nas duas",
    winnerTag: "👑 VENCEDORA",
    chosePrefix: "Escolheram",
    footerPrompt: "Passou nas duas — qual você escolhe?",
    footerCta: "Vote nos comentários 👇",
  },
};

function renderVsCardPng(opts: {
  outPngPath: string;
  lang: TargetLang;
  leftName: string;
  rightName: string;
  leftEn: string;
  rightEn: string;
  leftLogo: string | null;
  rightLogo: string | null;
  leftPct: number;
  rightPct: number;
  choseLeft: number;
  choseRight: number;
  totalAdmitted: number;
  pairUrl: string;
}) {
  const ui = CARD_UI_COPY[opts.lang];
  const leftWins = opts.leftPct >= opts.rightPct;
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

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
    background: #0F1117; color: #FFFFFF;
    display: flex; flex-direction: column; justify-content: space-between;
    padding: 56px 56px 48px; position: relative;
  }
  .glow {
    position: absolute; top: 180px; ${leftWins ? "left" : "right"}: -100px;
    width: 680px; height: 680px; border-radius: 50%;
    background: radial-gradient(circle, rgba(37,99,235,0.34) 0%, rgba(15,17,23,0) 70%);
    pointer-events: none;
  }
  .topbar { display: flex; justify-content: space-between; align-items: center; z-index: 2; }
  .brand {
    background: #FDE047; color: #111111; font-size: 23px; font-weight: 900;
    padding: 11px 22px; border-radius: 14px; border: 3px solid #111111; box-shadow: 5px 5px 0 #FFF;
  }
  .sample {
    background: rgba(255,255,255,0.08); border: 2px solid rgba(255,255,255,0.18);
    color: #E2E8F0; font-size: 21px; font-weight: 800; padding: 10px 20px; border-radius: 999px;
  }
  .header { text-align: center; z-index: 2; margin-top: 24px; }
  .kicker {
    display: inline-block; background: #EF4444; color: #FFF; font-size: 22px; font-weight: 900;
    padding: 8px 22px; border-radius: 999px; margin-bottom: 20px;
  }
  .headline { font-size: 64px; font-weight: 900; line-height: 1.15; letter-spacing: -0.03em; }
  .headline .accent { color: #FDE047; }
  .sub { margin-top: 16px; font-size: 26px; font-weight: 700; color: #CBD5E1; }
  .arena {
    z-index: 2; margin-top: 32px; display: grid; grid-template-columns: 1fr 1fr;
    gap: 28px; position: relative;
  }
  .card {
    border-radius: 30px; padding: 44px 28px 38px;
    display: flex; flex-direction: column; align-items: center; text-align: center; position: relative;
  }
  .card-win {
    background: linear-gradient(160deg, #1E3A8A 0%, #1D4ED8 55%, #0284C7 100%);
    border: 4px solid #FDE047;
    box-shadow: 0 18px 50px rgba(37,99,235,0.42), 0 0 0 6px rgba(253,224,71,0.16);
  }
  .card-lose { background: #1A1E29; border: 3px solid #334155; }
  .badge {
    position: absolute; top: -22px; background: #FDE047; color: #111;
    font-size: 21px; font-weight: 900; padding: 8px 20px; border-radius: 999px;
    border: 3px solid #111; box-shadow: 4px 4px 0 #111; white-space: nowrap;
  }
  .logo {
    width: 144px; height: 144px; border-radius: 30px; background: #FFF;
    border: 4px solid #111; display: flex; align-items: center; justify-content: center;
    padding: 16px; margin-bottom: 22px; font-size: 42px; font-weight: 900; color: #111;
  }
  .logo img { width: 100%; height: 100%; object-fit: contain; }
  .uname { font-size: 36px; font-weight: 900; line-height: 1.18; margin-bottom: 6px; }
  .uen { font-size: 17px; font-weight: 700; opacity: 0.72; margin-bottom: 22px; }
  .pct-win { font-size: 96px; font-weight: 900; line-height: 1; color: #FDE047; }
  .pct-lose { font-size: 88px; font-weight: 900; line-height: 1; color: #94A3B8; }
  .cnt {
    margin-top: 16px; font-size: 20px; font-weight: 800; padding: 6px 16px;
    border-radius: 999px; background: rgba(0,0,0,0.28); color: #E2E8F0;
  }
  .vs {
    position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%);
    width: 84px; height: 84px; border-radius: 50%; background: #111;
    border: 4px solid #FDE047; color: #FDE047; font-size: 30px; font-weight: 900;
    display: flex; align-items: center; justify-content: center; z-index: 5;
  }
  .bar-track {
    z-index: 2; width: 100%; height: 52px; border-radius: 16px; overflow: hidden;
    display: flex; border: 3px solid #FFF; margin-top: 32px;
  }
  .bar-l {
    width: ${opts.leftPct}%; background: ${leftWins ? "linear-gradient(90deg,#2563EB,#38BDF8)" : "#475569"};
    display: flex; align-items: center; padding-left: 22px; font-size: 23px; font-weight: 900;
  }
  .bar-r {
    width: ${opts.rightPct}%; background: ${!leftWins ? "linear-gradient(90deg,#2563EB,#38BDF8)" : "#475569"};
    display: flex; align-items: center; justify-content: flex-end; padding-right: 22px; font-size: 23px; font-weight: 900;
  }
  .cta {
    z-index: 2; background: #FFF; color: #111; border: 4px solid #111; border-radius: 22px;
    padding: 24px 30px; display: flex; justify-content: space-between; align-items: center;
    box-shadow: 8px 8px 0 #FDE047; margin-top: 26px;
  }
  .cta-l { font-size: 27px; font-weight: 900; }
  .cta-r {
    background: #111; color: #FDE047; font-size: 21px; font-weight: 900;
    padding: 11px 20px; border-radius: 12px; white-space: nowrap;
  }
  .foot {
    z-index: 2; margin-top: 16px; display: flex; justify-content: space-between;
    font-size: 19px; font-weight: 700; color: #94A3B8;
  }
</style>
</head>
<body>
  <div class="glow"></div>
  <div class="topbar">
    <div class="brand">CROSSADMIT · REVEALED PREFERENCE</div>
    <div class="sample">n = ${opts.totalAdmitted.toLocaleString()}</div>
  </div>
  <div class="header">
    <div class="kicker">${esc(ui.kicker)}</div>
    <div class="headline">${esc(opts.leftName)} <span class="accent">vs</span> ${esc(opts.rightName)}</div>
    <div class="sub">${esc(ui.subtitle)}</div>
  </div>
  <div class="arena">
    <div class="vs">VS</div>
    <div class="card ${leftWins ? "card-win" : "card-lose"}">
      ${leftWins ? `<div class="badge">${esc(ui.winnerTag)}</div>` : ""}
      <div class="logo">${opts.leftLogo ? `<img src="${opts.leftLogo}" />` : esc(opts.leftName.slice(0, 4))}</div>
      <div class="uname">${esc(opts.leftName)}</div>
      <div class="uen">${esc(opts.leftEn)}</div>
      <div class="${leftWins ? "pct-win" : "pct-lose"}">${opts.leftPct.toFixed(1)}%</div>
      <div class="cnt">${esc(ui.chosePrefix)} ${opts.choseLeft}</div>
    </div>
    <div class="card ${!leftWins ? "card-win" : "card-lose"}">
      ${!leftWins ? `<div class="badge">${esc(ui.winnerTag)}</div>` : ""}
      <div class="logo">${opts.rightLogo ? `<img src="${opts.rightLogo}" />` : esc(opts.rightName.slice(0, 4))}</div>
      <div class="uname">${esc(opts.rightName)}</div>
      <div class="uen">${esc(opts.rightEn)}</div>
      <div class="${!leftWins ? "pct-win" : "pct-lose"}">${opts.rightPct.toFixed(1)}%</div>
      <div class="cnt">${esc(ui.chosePrefix)} ${opts.choseRight}</div>
    </div>
  </div>
  <div class="bar-track">
    <div class="bar-l">${opts.leftPct.toFixed(1)}%</div>
    <div class="bar-r">${opts.rightPct.toFixed(1)}%</div>
  </div>
  <div>
    <div class="cta">
      <div class="cta-l">${esc(ui.footerPrompt)}</div>
      <div class="cta-r">${esc(ui.footerCta)}</div>
    </div>
    <div class="foot">
      <span>${esc(opts.pairUrl.replace(/^https?:\/\/(www\.)?/, ""))}</span>
      <span>@crossadmit</span>
    </div>
  </div>
</body>
</html>`;

  const htmlPath = opts.outPngPath.replace(/\.png$/, ".html");
  fs.writeFileSync(htmlPath, html, "utf-8");

  const edgePath = fs.existsSync("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe")
    ? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
    : "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const profDir = path.join(OUT_DIR, ".edge-tmp");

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
}> {
  const langNames: Record<TargetLang, string> = {
    ko: "Korean (natural casual community tone, 100% Korean only)",
    en: "English (crisp US college-admissions Twitter/Threads tone, 100% English only)",
    ja: "Japanese (natural Japanese university exam SNS tone, 100% Japanese only)",
    zh: "Simplified Chinese (Xiaohongshu/Threads style, 100% Chinese only)",
    es: "Spanish (natural Latin American university student tone, 100% Spanish only)",
    pt: "Brazilian Portuguese (natural ENEM/Vestibular tone, 100% Portuguese only)",
  };

  if (opts.apiKey && !opts.apiKey.includes("[SENSITIVE]")) {
    const prompt = `You write high-engagement university cross-admit posts for @crossadmit.
Target language: ${langNames[opts.lang]}
CRITICAL RULE: Write 100% in the target language ONLY. Never mix Korean into non-Korean posts, never mix English hashtags into Korean/Japanese/Chinese posts.

Data fact:
- Matchup: ${opts.leftName} vs ${opts.rightName}
- Real cross-admit enrollment split: ${opts.leftName} ${opts.leftPct.toFixed(1)}% vs ${opts.rightName} ${opts.rightPct.toFixed(1)}% (sample n=${opts.totalAdmitted})
- Top majors / context: ${opts.topMajorsSummary}
- Link (ONLY put in the reply, NEVER in the main post!): ${opts.pairUrl}

Return STRICT JSON only (no markdown fences):
{
  "threadsText": "Scroll-stopping hook + exact stat + debate question for Threads. Max 380 chars. NO URL in main post.",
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
          max_tokens: 700,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const j = (await res.json()) as { content?: Array<{ text?: string }> };
        const raw = (j.content?.[0]?.text || "").trim();
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]) as {
            threadsText?: string;
            threadsReply?: string;
            xText?: string;
            xReply?: string;
          };
          if (parsed.threadsText && parsed.xText) {
            return {
              threadsText: parsed.threadsText.trim().slice(0, 480),
              threadsReply: (parsed.threadsReply || opts.pairUrl).trim().slice(0, 450),
              xText: parsed.xText.trim().slice(0, 260),
              xReply: (parsed.xReply || opts.pairUrl).trim().slice(0, 260),
            };
          }
        }
      } else {
        console.warn(`[Claude API] HTTP ${res.status} — using native template fallback`);
      }
    } catch (err) {
      console.warn("[Claude API] Exception — using native template fallback:", err);
    }
  }

  // Crisp native fallback per language
  const l = opts.leftName;
  const r = opts.rightName;
  const lp = opts.leftPct.toFixed(1);
  const rp = opts.rightPct.toFixed(1);
  if (opts.lang === "ko") {
    return {
      threadsText: `🚨 ${l} vs ${r}, 둘 다 붙으면 실제로 어디 갈까?\n\n동시합격자 실측 데이터 결과:\n• ${l}: ${lp}%\n• ${r}: ${rp}% (표본 ${opts.totalAdmitted}명)\n\n솔직히 예상한 결과인가요? 여러분이 둘 다 붙는다면 어디 선택할지 댓글로 알려주세요 👇`,
      threadsReply: `전체 합격자 스펙·학과별 선택 사유 원문 보기 👉 ${opts.pairUrl}`,
      xText: `🚨 ${l} vs ${r} 동시합격 실측 결과\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\n둘 다 붙는다면 여러분의 선택은? 👇\n#입시 #대학비교 #동시합격`,
      xReply: `실제 합격자 학과·스펙·후기 전체 보기 👉 ${opts.pairUrl}`,
    };
  }
  if (opts.lang === "ja") {
    return {
      threadsText: `🚨 ${l} vs ${r}、両方合格したら実際どっちに進学する？\n\nW合格者の実測データ結果：\n・${l}：${lp}%\n・${r}：${rp}%（標本 n=${opts.totalAdmitted}）\n\nあなたが両方受かったらどちらを選びますか？コメントで教えてください 👇`,
      threadsReply: `詳しい進学理由・実測データはこちら 👉 ${opts.pairUrl}`,
      xText: `🚨 ${l} vs ${r} W合格の最終進学率\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\n両方受かったらどっち？👇\n#大学受験 #大学比較`,
      xReply: `合格者の詳細データ・体験記はこちら 👉 ${opts.pairUrl}`,
    };
  }
  if (opts.lang === "pt") {
    return {
      threadsText: `🚨 ${l} vs ${r}: se você passar nas duas, qual escolheria?\n\nDados reais de dupla aprovação:\n• ${l}: ${lp}%\n• ${r}: ${rp}% (n=${opts.totalAdmitted})\n\nQual seria a sua escolha? Comente abaixo 👇`,
      threadsReply: `Veja os dados completos e relatos reais 👉 ${opts.pairUrl}`,
      xText: `🚨 ${l} vs ${r} — Dupla Aprovação\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\nPassou nas duas, qual você escolhe? 👇 #ENEM #Vestibular`,
      xReply: `Confira os dados completos 👉 ${opts.pairUrl}`,
    };
  }
  if (opts.lang === "es") {
    return {
      threadsText: `🚨 ${l} vs ${r}: si te aceptan en ambas, ¿cuál eliges?\n\nDatos reales de doble admisión:\n• ${l}: ${lp}%\n• ${r}: ${rp}% (n=${opts.totalAdmitted})\n\n¿Cuál elegirías tú? Cuéntanos en respuestas 👇`,
      threadsReply: `Explora los datos y reseñas reales 👉 ${opts.pairUrl}`,
      xText: `🚨 ${l} vs ${r} — Doble Admisión\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\n¿Cuál eliges tú? 👇 #Universidad #Admisión`,
      xReply: `Ver estadísticas completas 👉 ${opts.pairUrl}`,
    };
  }
  if (opts.lang === "zh") {
    return {
      threadsText: `🚨 ${l} vs ${r}，同时拿到两所录取你会去哪所？\n\n真实双录取最终去向数据：\n• ${l}：${lp}%\n• ${r}：${rp}%（样本 n=${opts.totalAdmitted}）\n\n两所同时录取，你的选择是？评论区聊聊 👇`,
      threadsReply: `查看完整录取背景与选择理由 👉 ${opts.pairUrl}`,
      xText: `🚨 ${l} vs ${r} 双录取真实选择\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\n你会选哪所？👇 #留学 #名校对比`,
      xReply: `完整实测数据 👉 ${opts.pairUrl}`,
    };
  }
  return {
    threadsText: `🚨 ${l} vs ${r}: When students get into BOTH, where do they actually enroll?\n\nReal cross-admit split:\n• ${l}: ${lp}%\n• ${r}: ${rp}% (n=${opts.totalAdmitted})\n\nSurprised or expected? Drop your pick below 👇`,
    threadsReply: `Full stats, applicant specs & real decision reasons 👉 ${opts.pairUrl}`,
    xText: `🚨 ${l} vs ${r} — Real Cross-Admit Split\n${l} ${lp}% vs ${r} ${rp}% (n=${opts.totalAdmitted})\n\nAdmitted to both — which do YOU pick? 👇 #CollegeAdmissions #HigherEd`,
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

  // Summarize top majors for AI context
  const majorCounts = new Map<string, number>();
  for (const s of data.pairSubmissions) {
    const key = `${s.registeredUniversity} ${s.registeredMajor || ""}`.trim();
    majorCounts.set(key, (majorCounts.get(key) || 0) + 1);
  }
  const topMajorsSummary =
    Array.from(majorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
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

  renderVsCardPng({
    outPngPath: pngPath,
    lang,
    leftName,
    rightName,
    leftEn: data.left.name.en,
    rightEn: data.right.name.en,
    leftLogo: logoToDataUri(data.left.logoUrl),
    rightLogo: logoToDataUri(data.right.logoUrl),
    leftPct: data.stats.leftPct,
    rightPct: data.stats.rightPct,
    choseLeft: data.stats.choseLeft,
    choseRight: data.stats.choseRight,
    totalAdmitted: data.stats.totalAdmitted,
    pairUrl,
  });

  const manifest: SocialPostManifest = {
    pair: `${data.left.slug}-vs-${data.right.slug}`,
    lang,
    url: pairUrl,
    imagePath: pngPath,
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
  console.log(`[Generated] ${jsonPath} + ${pngPath}`);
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
