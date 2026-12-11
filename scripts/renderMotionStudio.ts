import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync } from "child_process";
import sharp from "sharp";
import type { UniversityProfile, CrossAdmitSubmission } from "../lib/types";

/**
 * CrossAdmit Next-Gen Motion YouTube Studio (Zero AI Slop · True 24fps Animated Graphics)
 *
 * 3 Brand-New High-Retention Video Formats:
 *   1. --mode=bar-race   : 9:16 24fps animated counting bar-race & reveal Short (15s)
 *   2. --mode=bracket    : 9:16 24fps 8-school Cross-Admit Knockout Tournament Short (20s)
 *   3. --mode=mini-doc   : 16:9 1920x1080 24fps Vox/NYT-style Horizontal Mini-Documentary (72s)
 *
 * Usage:
 *   npx tsx scripts/renderMotionStudio.ts --mode=bar-race --pair=harvard-vs-stanford --lang=en
 *   npx tsx scripts/renderMotionStudio.ts --mode=bracket --region=US --lang=en
 *   npx tsx scripts/renderMotionStudio.ts --mode=bracket --region=KR --lang=ko
 *   npx tsx scripts/renderMotionStudio.ts --mode=mini-doc
 *   npx tsx scripts/renderMotionStudio.ts --all
 */

const FONT_SANS = "Malgun Gothic, Segoe UI, Arial, sans-serif";
const FONT_SERIF = "Georgia, Times New Roman, Malgun Gothic, serif";
const FPS = 24;

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapWords(text: string, maxChars: number): [string, string] {
  const words = text.trim().split(/\s+/);
  let line1 = "";
  let line2 = "";
  for (const w of words) {
    if (!line2 && (line1 ? `${line1} ${w}` : w).length <= maxChars) {
      line1 = line1 ? `${line1} ${w}` : w;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  return [line1, line2];
}

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = clamp(t);
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function loadDb() {
  const dataDir = path.join(process.cwd(), "data");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8"));
  const ca: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(path.join(dataDir, "crossadmit.json"), "utf-8"));
  return { unis, uniBySlug: new Map(unis.map((u) => [u.slug, u])), ca };
}

function getH2H(ca: CrossAdmitSubmission[], slugA: string, slugB: string) {
  let wA = 0;
  let wB = 0;
  for (const s of ca) {
    const slugs = s.admittedSlugs || [];
    if (!slugs.includes(slugA) || !slugs.includes(slugB)) continue;
    if (s.registeredSlug === slugA) wA++;
    else if (s.registeredSlug === slugB) wB++;
  }
  const total = wA + wB;
  const pctA = total > 0 ? Math.round((wA / total) * 100) : 50;
  return { wA, wB, total, pctA, pctB: 100 - pctA };
}

function labelFor(u: UniversityProfile, lang: "en" | "ko"): string {
  if (lang === "ko" && u.region === "KR") {
    return u.name.ko.replace(/대학교$/, "대").replace(/\s*\([^)]*\)/g, "").trim();
  }
  const map: Record<string, string> = {
    harvard: "Harvard",
    stanford: "Stanford",
    mit: "MIT",
    yale: "Yale",
    princeton: "Princeton",
    columbia: "Columbia",
    upenn: "UPenn",
    "uc-berkeley": "UC Berkeley",
    ucla: "UCLA",
    usc: "USC",
    waterloo: "Waterloo",
    utoronto: "U of Toronto",
    snu: "서울대",
    yonsei: "연세대",
    korea: "고려대",
    kaist: "KAIST",
    postech: "포스텍",
    skku: "성균관대",
    sogang: "서강대",
    hanyang: "한양대",
  };
  return map[u.slug] || u.shortName;
}

async function renderFramesParallel(
  frameDir: string,
  totalFrames: number,
  svgAt: (frameIdx: number, tSec: number) => string,
  concurrency = 14
) {
  fs.mkdirSync(frameDir, { recursive: true });
  for (let i = 0; i < totalFrames; i += concurrency) {
    const batch: Promise<void>[] = [];
    for (let j = i; j < Math.min(i + concurrency, totalFrames); j++) {
      const idx = j;
      const svg = svgAt(idx, idx / FPS);
      const outPath = path.join(frameDir, `frame_${String(idx).padStart(5, "0")}.png`);
      batch.push(
        sharp(Buffer.from(svg))
          .png({ compressionLevel: 2 })
          .toFile(outPath)
          .then(() => undefined)
      );
    }
    await Promise.all(batch);
  }
}

function encodeFramesWithAudio(
  frameDir: string,
  outMp4: string,
  durationSec: number,
  revealAtSec: number,
  is16x9 = false
) {
  // Warm lo-fi acoustic pad + gentle reveal chime right at revealAtSec (zero harsh synth / zero robotic TTS!)
  const padExpr =
    `0.055*(sin(2*PI*220*t)+0.65*sin(2*PI*277.18*t)+0.5*sin(2*PI*329.63*t)+0.35*sin(2*PI*415.30*t))` +
    `*(0.72+0.28*sin(2*PI*0.22*t))*min(1,t/0.8)*min(1,(${durationSec.toFixed(2)}-t)/1.0)`;
  const chimeExpr =
    `0.14*(sin(2*PI*587.33*(t-${revealAtSec}))+0.6*sin(2*PI*880*(t-${revealAtSec})))` +
    `*exp(-3.8*max(0,t-${revealAtSec}))*between(t,${revealAtSec},${(revealAtSec + 1.4).toFixed(2)})`;
  const audioExpr = `${padExpr}+${chimeExpr}`;

  const args = [
    "-y",
    "-framerate",
    String(FPS),
    "-i",
    path.join(frameDir, "frame_%05d.png"),
    "-f",
    "lavfi",
    "-i",
    `aevalsrc='${audioExpr}':s=44100:d=${durationSec.toFixed(2)}`,
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    is16x9 ? "19" : "20",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    outMp4,
  ];
  execFileSync("ffmpeg", args, { stdio: "pipe" });
}

async function fetchPhotoBase64(url?: string, w = 1920, h = 1080): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "CrossAdmitMotionStudio/1.0 (https://www.crossadmit.com)" },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const jpg = await sharp(buf).resize(w, h, { fit: "cover", position: "attention" }).jpeg({ quality: 84 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString("base64")}`;
  } catch {
    return null;
  }
}

// ==================== FORMAT 1: TRUE 24FPS ANIMATED BAR-RACE SHORT (9:16) ====================
async function renderBarRaceShort(pair: string, lang: "en" | "ko") {
  const { uniBySlug, ca } = loadDb();
  const [leftSlug, rightSlug] = pair.split("-vs-");
  const left = uniBySlug.get(leftSlug);
  const right = uniBySlug.get(rightSlug);
  if (!left || !right) throw new Error(`Unknown pair: ${pair}`);

  const stats = getH2H(ca, left.slug, right.slug);
  const lName = labelFor(left, lang);
  const rName = labelFor(right, lang);
  const isKo = lang === "ko";
  const winnerIsLeft = stats.pctA >= stats.pctB;
  const winnerName = winnerIsLeft ? lName : rName;
  const winPct = Math.max(stats.pctA, stats.pctB);

  const insights: Record<string, { l: string; r: string }> = {
    "harvard__stanford": {
      l: "Global legacy brand, East Coast finance & law pipelines",
      r: "Silicon Valley AI & startups, warm climate, STEM+humanities blend",
    },
    "uc-berkeley__ucla": {
      l: "EECS & Haas prestige, direct Silicon Valley recruiting",
      r: "#1 campus dining, Westwood lifestyle, pre-med & happier culture",
    },
    "mit__stanford": {
      l: "Pure engineering rigor, hacker culture & deep tech research",
      r: "Silicon Valley VC access, sunny campus & interdisciplinary freedom",
    },
  };
  const key = [left.slug, right.slug].sort().join("__");
  const pairIns = insights[key];
  const leftIsFirst = left.slug === [left.slug, right.slug].sort()[0];
  const lNote = pairIns ? (leftIsFirst ? pairIns.l : pairIns.r) : `${left.city} location & career network`;
  const rNote = pairIns ? (leftIsFirst ? pairIns.r : pairIns.l) : `${right.city} campus life & academic focus`;
  const [lLine1, lLine2] = wrapWords(lNote, 46);
  const [rLine1, rLine2] = wrapWords(rNote, 46);

  const W = 1080;
  const H = 1920;
  const durationSec = 15;
  const totalFrames = durationSec * FPS;
  const outDir = path.join(process.cwd(), "out", "social", "motion");
  fs.mkdirSync(outDir, { recursive: true });
  const slugTag = `${pair}-bar-race-${lang}`;
  const outMp4 = path.join(outDir, `${slugTag}.mp4`);
  const previewPng = path.join(outDir, `${slugTag}-preview.png`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ca-barrace-"));

  try {
    await renderFramesParallel(tmpDir, totalFrames, (_idx, t) => {
      // Intro slide-in (0..1.4s)
      const introP = easeOutCubic(t / 1.1);
      // Tension race (2.0..6.2s): starts 0 -> neck-and-neck wave -> locks to real split
      const raceT = clamp((t - 2.0) / 4.0);
      const raceE = easeOutCubic(raceT);
      const wobble = raceT > 0 && raceT < 0.85 ? Math.sin(raceT * Math.PI * 3.5) * (1 - raceT) * 9 : 0;
      const curPctA = Math.round(clamp(stats.pctA * raceE + wobble, 0, 100));
      const curPctB = raceT === 0 ? 0 : Math.round(clamp(stats.pctB * raceE - wobble, 0, 100));
      const barMaxW = 860;
      const barAW = Math.max(12, Math.round((barMaxW * curPctA) / 100));
      const barBW = Math.max(12, Math.round((barMaxW * curPctB) / 100));

      // Winner stamp pop (t >= 6.2s)
      const winP = easeOutBack((t - 6.2) / 0.55);
      // Cards slide-up (t >= 7.2s & t >= 8.8s)
      const card1P = easeOutCubic((t - 7.2) / 0.65);
      const card2P = easeOutCubic((t - 8.6) / 0.65);
      // CTA fade-in (t >= 11.4s)
      const ctaP = easeOutCubic((t - 11.4) / 0.6);

      const lAcc = left.officialStats?.acceptanceRate ? `${left.officialStats.acceptanceRate}% Admit Rate` : left.city;
      const rAcc = right.officialStats?.acceptanceRate ? `${right.officialStats.acceptanceRate}% Admit Rate` : right.city;

      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#F8F5EE"/>
            <stop offset="100%" stop-color="#EFEAE0"/>
          </linearGradient>
        </defs>
        <rect width="${W}" height="${H}" fill="url(#bg)"/>
        <!-- Subtle editorial grid lines -->
        <line x1="88" y1="220" x2="992" y2="220" stroke="#D6CFC2" stroke-width="2"/>
        <line x1="88" y1="1760" x2="992" y2="1760" stroke="#D6CFC2" stroke-width="2"/>

        <!-- Top masthead -->
        <g opacity="${introP.toFixed(3)}">
          <rect x="88" y="136" width="248" height="52" rx="8" fill="#111111"/>
          <text x="212" y="170" font-family="${FONT_SANS}" font-size="22" font-weight="900" fill="#FDE047" text-anchor="middle" letter-spacing="1.5">CROSSADMIT DATA</text>
          <text x="992" y="170" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#64748B" text-anchor="end">LIVE SAMPLE · n=${stats.total}</text>

          <text x="88" y="305" font-family="${FONT_SERIF}" font-size="68" font-weight="700" fill="#0F172A">${escXml(
            isKo ? "둘 다 합격했을 때," : "Both Offers in Hand."
          )}</text>
          <text x="88" y="378" font-family="${FONT_SANS}" font-size="34" font-weight="600" fill="#475569">${escXml(
            isKo ? `${stats.total}명 실제 동시합격 등록 비율` : `Where ${stats.total} real dual-admits actually enrolled`
          )}</text>
        </g>

        <!-- Race Board Card -->
        <g transform="translate(0, ${Math.round((1 - introP) * 40)})" opacity="${introP.toFixed(3)}">
          <rect x="88" y="438" width="904" height="585" rx="28" fill="#FFFFFF" stroke="#111111" stroke-width="4"/>

          <!-- Left School Bar -->
          <text x="132" y="518" font-family="${FONT_SANS}" font-size="36" font-weight="900" fill="#0F172A">${escXml(lName)}</text>
          <text x="132" y="556" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#64748B">${escXml(lAcc)}</text>
          <text x="948" y="536" font-family="${FONT_SERIF}" font-size="76" font-weight="700" fill="${left.color}" text-anchor="end">${curPctA}%</text>
          <rect x="132" y="582" width="${barMaxW - 44}" height="74" rx="16" fill="#F1F5F9"/>
          <rect x="132" y="582" width="${Math.round(((barMaxW - 44) * barAW) / barMaxW)}" height="74" rx="16" fill="${left.color}"/>

          <!-- Right School Bar -->
          <text x="132" y="748" font-family="${FONT_SANS}" font-size="36" font-weight="900" fill="#0F172A">${escXml(rName)}</text>
          <text x="132" y="786" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#64748B">${escXml(rAcc)}</text>
          <text x="948" y="766" font-family="${FONT_SERIF}" font-size="76" font-weight="700" fill="${right.color}" text-anchor="end">${curPctB}%</text>
          <rect x="132" y="812" width="${barMaxW - 44}" height="74" rx="16" fill="#F1F5F9"/>
          <rect x="132" y="812" width="${Math.round(((barMaxW - 44) * barBW) / barMaxW)}" height="74" rx="16" fill="${right.color}"/>

          <!-- Winner Reveal Stamp -->
          ${
            t >= 6.2
              ? `<g transform="translate(540, 954) scale(${clamp(winP, 0.2, 1.15).toFixed(3)})">
                   <rect x="-330" y="-36" width="660" height="72" rx="36" fill="#111111"/>
                   <text x="0" y="10" font-family="${FONT_SANS}" font-size="27" font-weight="900" fill="#FDE047" text-anchor="middle">${escXml(
                     `WINNER · ${winnerName.toUpperCase()} (${winPct}% TO ${100 - winPct}%)`
                   )}</text>
                 </g>`
              : `<text x="540" y="962" font-family="${FONT_SANS}" font-size="24" font-weight="700" fill="#94A3B8" text-anchor="middle">${
                  t < 2.0 ? "Calculating real dual-admit decisions..." : "Revealing real enrollment split..."
                }</text>`
          }
        </g>

        <!-- Student Insight Card 1 -->
        ${
          t >= 7.2
            ? `<g transform="translate(0, ${Math.round((1 - card1P) * 55)})" opacity="${card1P.toFixed(3)}">
                 <rect x="88" y="1064" width="904" height="196" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
                 <rect x="88" y="1064" width="16" height="196" rx="8" fill="${left.color}"/>
                 <text x="132" y="1118" font-family="${FONT_SANS}" font-size="23" font-weight="900" fill="${left.color}">WHY ADMITS PICK ${escXml(lName.toUpperCase())}</text>
                 <text x="132" y="1170" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#1E293B">${escXml(lLine1)}</text>
                 ${lLine2 ? `<text x="132" y="1212" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#1E293B">${escXml(lLine2)}</text>` : ""}
               </g>`
            : ""
        }

        <!-- Student Insight Card 2 -->
        ${
          t >= 8.6
            ? `<g transform="translate(0, ${Math.round((1 - card2P) * 55)})" opacity="${card2P.toFixed(3)}">
                 <rect x="88" y="1286" width="904" height="196" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
                 <rect x="88" y="1286" width="16" height="196" rx="8" fill="${right.color}"/>
                 <text x="132" y="1340" font-family="${FONT_SANS}" font-size="23" font-weight="900" fill="${right.color}">WHY ADMITS PICK ${escXml(rName.toUpperCase())}</text>
                 <text x="132" y="1392" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#1E293B">${escXml(rLine1)}</text>
                 ${rLine2 ? `<text x="132" y="1434" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#1E293B">${escXml(rLine2)}</text>` : ""}
               </g>`
            : ""
        }

        <!-- Bottom Debate CTA -->
        ${
          t >= 11.4
            ? `<g opacity="${ctaP.toFixed(3)}">
                 <rect x="88" y="1522" width="904" height="184" rx="24" fill="#111111"/>
                 <text x="540" y="1592" font-family="${FONT_SERIF}" font-size="34" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escXml(
                   isKo ? "둘 다 붙으면 당신의 선택은? 댓글로 남겨주세요" : "Which offer are YOU taking? Comment below"
                 )}</text>
                 <text x="540" y="1654" font-family="${FONT_SANS}" font-size="27" font-weight="800" fill="#FDE047" text-anchor="middle">crossadmit.com/vs/${escXml(pair)}</text>
               </g>`
            : ""
        }

        <!-- Footer -->
        <text x="88" y="1816" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#64748B">crossadmit.com · 806 Universities · 120 Countries</text>
        <text x="992" y="1816" font-family="${FONT_SANS}" font-size="22" font-weight="800" fill="#0F172A" text-anchor="end">@crossadmit</text>
      </svg>`;
    });

    // Copy climax frame as preview PNG for visual QA
    fs.copyFileSync(path.join(tmpDir, `frame_${String(Math.floor(12.5 * FPS)).padStart(5, "0")}.png`), previewPng);
    encodeFramesWithAudio(tmpDir, outMp4, durationSec, 6.2, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const utm = `utm_source=youtube&utm_medium=shorts&utm_campaign=${slugTag}`;
  const meta = {
    mode: "bar-race",
    slugTag,
    mp4Path: outMp4,
    previewPng,
    stats,
    youtube: {
      title: `${lName} vs ${rName} — Live Cross-Admit Split (${stats.pctA}% vs ${stats.pctB}%, n=${stats.total}) #Shorts`,
      description:
        `When students are admitted to BOTH ${left.name.en} and ${right.name.en}, ${winPct}% choose ${winnerName} across ${stats.total} real dual-admits.\n\n` +
        `📊 Full ${lName} vs ${rName} Data, Specs & Student Reviews:\nhttps://www.crossadmit.com/vs/${pair}?${utm}\n\n` +
        `🏆 Global 806-University Cross-Admit Rankings:\nhttps://www.crossadmit.com/rankings?${utm}\n\n` +
        `#crossadmit #collegeadmissions #collegeresults #${lName.replace(/\s+/g, "")} #${rName.replace(/\s+/g, "")} #shorts`,
      pinnedComment: `${lName} (${stats.pctA}%) vs ${rName} (${stats.pctB}%) across ${stats.total} real dual-admits — which offer are YOU taking? 📊 Full breakdown 👉 crossadmit.com/vs/${pair}`,
      tags: ["crossadmit", lName, rName, "college admissions", "collegeresults", "revealed preference", "shorts"],
    },
  };
  fs.writeFileSync(path.join(outDir, `${slugTag}.json`), JSON.stringify(meta, null, 2), "utf-8");
  console.log(`[BarRace OK] ${slugTag} -> ${outMp4}`);
  return meta;
}

// ==================== FORMAT 2: 8-SCHOOL KNOCKOUT BRACKET SHORT (9:16) ====================
async function renderBracketShort(region: "US" | "KR", lang: "en" | "ko") {
  const { uniBySlug, ca } = loadDb();
  const isKo = lang === "ko";
  const seeds =
    region === "US"
      ? ["stanford", "mit", "harvard", "yale", "princeton", "columbia", "upenn", "uc-berkeley"]
      : ["snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang"];

  const play = (a: string, b: string) => {
    const h = getH2H(ca, a, b);
    const ua = uniBySlug.get(a)!;
    const ub = uniBySlug.get(b)!;
    // If real H2H total >= 4 use exact observed win%; else blend with yieldRate prior
    let pctA = h.pctA;
    if (h.total < 4) {
      pctA = Math.round((ua.yieldRate / (ua.yieldRate + ub.yieldRate)) * 100);
    }
    const winner = pctA >= 50 ? a : b;
    return { a, b, pctA, pctB: 100 - pctA, total: h.total, winner, ua, ub };
  };

  const qf = [play(seeds[0], seeds[1]), play(seeds[2], seeds[3]), play(seeds[4], seeds[5]), play(seeds[6], seeds[7])];
  const sf = [play(qf[0].winner, qf[1].winner), play(qf[2].winner, qf[3].winner)];
  const fin = play(sf[0].winner, sf[1].winner);
  const champ = uniBySlug.get(fin.winner)!;

  const W = 1080;
  const H = 1920;
  const durationSec = 19;
  const totalFrames = durationSec * FPS;
  const outDir = path.join(process.cwd(), "out", "social", "motion");
  fs.mkdirSync(outDir, { recursive: true });
  const slugTag = `${region.toLowerCase()}-top8-bracket-${lang}`;
  const outMp4 = path.join(outDir, `${slugTag}.mp4`);
  const previewPng = path.join(outDir, `${slugTag}-preview.png`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ca-bracket-"));

  const finStart = 12.2;
  const finLock = 14.5;

  try {
    await renderFramesParallel(tmpDir, totalFrames, (_idx, t) => {
      const qfReveal = [2.2, 3.6, 5.0, 6.4];
      const sfReveal = [8.6, 10.4];

      const renderMatchBox = (
        x: number,
        y: number,
        w: number,
        m: ReturnType<typeof play>,
        revealAt: number,
        tag: string
      ) => {
        const revealed = t >= revealAt;
        const p = easeOutCubic((t - revealAt) / 0.45);
        const aWin = m.winner === m.a;
        const aColor = revealed ? (aWin ? "#FDE047" : "#64748B") : "#F8FAFC";
        const bColor = revealed ? (!aWin ? "#FDE047" : "#64748B") : "#F8FAFC";
        return `
          <g>
            <rect x="${x}" y="${y}" width="${w}" height="150" rx="18" fill="#161B26" stroke="${
              revealed ? "#334155" : "#1E293B"
            }" stroke-width="2.5"/>
            <text x="${x + 20}" y="${y + 28}" font-family="${FONT_SANS}" font-size="16" font-weight="800" fill="#94A3B8">${tag}</text>
            <rect x="${x + 16}" y="${y + 42}" width="${w - 32}" height="44" rx="10" fill="${
              revealed && aWin ? "rgba(253,224,71,0.16)" : "rgba(255,255,255,0.03)"
            }"/>
            <text x="${x + 30}" y="${y + 72}" font-family="${FONT_SANS}" font-size="25" font-weight="900" fill="${aColor}">${escXml(
              labelFor(m.ua, lang)
            )}</text>
            ${
              revealed
                ? `<text x="${x + w - 28}" y="${y + 72}" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="${aColor}" text-anchor="end" opacity="${p.toFixed(
                    2
                  )}">${m.pctA}%</text>`
                : ""
            }
            <rect x="${x + 16}" y="${y + 94}" width="${w - 32}" height="44" rx="10" fill="${
              revealed && !aWin ? "rgba(253,224,71,0.16)" : "rgba(255,255,255,0.03)"
            }"/>
            <text x="${x + 30}" y="${y + 124}" font-family="${FONT_SANS}" font-size="25" font-weight="900" fill="${bColor}">${escXml(
              labelFor(m.ub, lang)
            )}</text>
            ${
              revealed
                ? `<text x="${x + w - 28}" y="${y + 124}" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="${bColor}" text-anchor="end" opacity="${p.toFixed(
                    2
                  )}">${m.pctB}%</text>`
                : ""
            }
          </g>
        `;
      };

      const finProg = easeOutCubic((t - finStart) / 2.2);
      const curFinA = Math.round(fin.pctA * finProg);
      const curFinB = t < finStart ? 0 : Math.round(fin.pctB * finProg);
      const champPop = easeOutBack((t - finLock) / 0.55);

      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <rect width="${W}" height="${H}" fill="#0B0F17"/>
        <!-- Subtle top accent bar -->
        <rect x="0" y="0" width="${W}" height="10" fill="#FDE047"/>

        <!-- Header -->
        <rect x="72" y="86" width="256" height="46" rx="8" fill="#FDE047"/>
        <text x="200" y="117" font-family="${FONT_SANS}" font-size="21" font-weight="900" fill="#0B0F17" text-anchor="middle">CROSSADMIT BRACKET</text>
        <text x="1008" y="117" font-family="${FONT_SANS}" font-size="21" font-weight="700" fill="#94A3B8" text-anchor="end">REAL DUAL-ADMIT DATA</text>

        <text x="72" y="205" font-family="${FONT_SERIF}" font-size="${isKo ? 54 : 47}" font-weight="700" fill="#FFFFFF">${escXml(
          isKo ? "한국 TOP 8 동시합격 토너먼트" : "US TOP 8 CROSS-ADMIT BRACKET"
        )}</text>
        <text x="72" y="254" font-family="${FONT_SANS}" font-size="27" font-weight="600" fill="#94A3B8">${escXml(
          isKo ? "누가 살아남을까? 100% 실제 동시합격 데이터 승부" : "No opinions. Real dual-admit decisions eliminate 7 schools."
        )}</text>

        <!-- QUARTERFINALS (2x2 grid) -->
        <text x="72" y="318" font-family="${FONT_SANS}" font-size="22" font-weight="900" fill="#38BDF8" letter-spacing="2">${
          isKo ? "ROUND 1 · 8강전 (QUARTERFINALS)" : "ROUND 1 · QUARTERFINALS"
        }</text>
        ${renderMatchBox(72, 338, 452, qf[0], qfReveal[0], "QF 1")}
        ${renderMatchBox(556, 338, 452, qf[1], qfReveal[1], "QF 2")}
        ${renderMatchBox(72, 512, 452, qf[2], qfReveal[2], "QF 3")}
        ${renderMatchBox(556, 512, 452, qf[3], qfReveal[3], "QF 4")}

        <!-- SEMIFINALS -->
        <text x="72" y="732" font-family="${FONT_SANS}" font-size="22" font-weight="900" fill="#A3E635" letter-spacing="2">${
          isKo ? "ROUND 2 · 4강전 (SEMIFINALS)" : "ROUND 2 · SEMIFINALS"
        }</text>
        ${
          t >= 7.4
            ? renderMatchBox(72, 754, 452, sf[0], sfReveal[0], "SEMI 1") +
              renderMatchBox(556, 754, 452, sf[1], sfReveal[1], "SEMI 2")
            : `<rect x="72" y="754" width="936" height="150" rx="18" fill="#111827" stroke="#1E293B" stroke-width="2"/>
               <text x="540" y="838" font-family="${FONT_SANS}" font-size="26" font-weight="700" fill="#475569" text-anchor="middle">Awaiting Quarterfinal Winners...</text>`
        }

        <!-- FINAL CHAMPIONSHIP CARD -->
        <text x="72" y="984" font-family="${FONT_SANS}" font-size="22" font-weight="900" fill="#FDE047" letter-spacing="2">${
          isKo ? "FINAL · 결승전 (CHAMPIONSHIP)" : "CHAMPIONSHIP FINAL"
        }</text>
        <rect x="72" y="1006" width="936" height="516" rx="28" fill="#131926" stroke="${
          t >= finLock ? "#FDE047" : "#334155"
        }" stroke-width="${t >= finLock ? 4 : 2.5}"/>

        ${
          t >= 11.4
            ? `
              <text x="120" y="1084" font-family="${FONT_SANS}" font-size="40" font-weight="900" fill="#FFFFFF">${escXml(
                labelFor(fin.ua, lang)
              )}</text>
              <text x="960" y="1084" font-family="${FONT_SANS}" font-size="40" font-weight="900" fill="#FFFFFF" text-anchor="end">${escXml(
                labelFor(fin.ub, lang)
              )}</text>
              <text x="120" y="1166" font-family="${FONT_SERIF}" font-size="74" font-weight="700" fill="#FDE047">${curFinA}%</text>
              <text x="960" y="1166" font-family="${FONT_SERIF}" font-size="74" font-weight="700" fill="#38BDF8" text-anchor="end">${curFinB}%</text>

              <rect x="120" y="1198" width="840" height="56" rx="14" fill="#1E293B"/>
              <rect x="120" y="1198" width="${Math.max(10, Math.round((840 * curFinA) / 100))}" height="56" rx="14" fill="#FDE047"/>
              <rect x="${120 + Math.round((840 * (100 - curFinB)) / 100)}" y="1198" width="${Math.max(
                10,
                Math.round((840 * curFinB) / 100)
              )}" height="56" rx="14" fill="#38BDF8"/>

              ${
                t >= finLock
                  ? `<g transform="translate(540, 1384) scale(${clamp(champPop, 0.3, 1.12).toFixed(3)})">
                       <rect x="-360" y="-76" width="720" height="152" rx="22" fill="#FDE047"/>
                       <text x="0" y="-22" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#111111" text-anchor="middle" letter-spacing="2">CROSS-ADMIT CHAMPION</text>
                       <text x="0" y="42" font-family="${FONT_SERIF}" font-size="60" font-weight="700" fill="#111111" text-anchor="middle">${escXml(
                         labelFor(champ, lang)
                       )}</text>
                     </g>`
                  : `<text x="540" y="1384" font-family="${FONT_SANS}" font-size="28" font-weight="700" fill="#94A3B8" text-anchor="middle">Counting championship dual-admits...</text>`
              }
            `
            : `<text x="540" y="1270" font-family="${FONT_SANS}" font-size="30" font-weight="700" fill="#475569" text-anchor="middle">Who reaches the Final?</text>`
        }

        <!-- Bottom CTA -->
        <rect x="72" y="1566" width="936" height="176" rx="22" fill="#161B26" stroke="#334155" stroke-width="2"/>
        <text x="540" y="1634" font-family="${FONT_SANS}" font-size="31" font-weight="900" fill="#FFFFFF" text-anchor="middle">${escXml(
          isKo ? "이 결과 동의하시나요? 나만의 16강 월드컵 해보기" : "Agree or upset? Play the 16-school bracket"
        )}</text>
        <text x="540" y="1696" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#A3E635" text-anchor="middle">crossadmit.com/tier</text>

        <text x="72" y="1824" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#64748B">crossadmit.com · 806 Universities · 120 Countries</text>
        <text x="1008" y="1824" font-family="${FONT_SANS}" font-size="22" font-weight="800" fill="#FDE047" text-anchor="end">@crossadmit</text>
      </svg>`;
    });

    fs.copyFileSync(path.join(tmpDir, `frame_${String(Math.floor(16.0 * FPS)).padStart(5, "0")}.png`), previewPng);
    encodeFramesWithAudio(tmpDir, outMp4, durationSec, finLock, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const utm = `utm_source=youtube&utm_medium=shorts&utm_campaign=${slugTag}`;
  const champLabel = labelFor(champ, lang);
  const meta = {
    mode: "bracket",
    lang,
    slugTag,
    mp4Path: outMp4,
    previewPng,
    champion: champ.slug,
    youtube: {
      title: isKo
        ? `한국 TOP 8 대학 동시합격 토너먼트 — 최종 우승은 ${champLabel}! #Shorts`
        : `US Top 8 College Cross-Admit Bracket — ${champLabel} Takes the Crown! #Shorts`,
      description: isKo
        ? `서울대·연세대·고려대·KAIST·포스텍·성균관대·서강대·한양대 8강 동시합격 토너먼트! 최종 우승: ${champLabel}\n\n` +
          `🏆 16강 대학 이상형 월드컵 & 나만의 선호도 표 만들기:\nhttps://www.crossadmit.com/tier?${utm}\n\n` +
          `📊 전 세계 대학 실측 선호도 랭킹:\nhttps://www.crossadmit.com/rankings?${utm}\n\n` +
          `#크로스어드밋 #CrossAdmit #서울대 #연세대 #고려대 #카이스트 #포스텍 #동시합격 #대학입시 #Shorts`
        : `Harvard, Stanford, MIT, Yale, Princeton, Columbia, UPenn, UC Berkeley — decided purely by real Cross-Admit data! Champion: ${champLabel}\n\n` +
          `🏆 Play the 16-School World Cup & Build Your Tier List:\nhttps://www.crossadmit.com/tier?${utm}\n\n` +
          `📊 Full Global Cross-Admit Rankings:\nhttps://www.crossadmit.com/rankings?${utm}\n\n` +
          `#crossadmit #collegerankings #collegeadmissions #tournament #shorts`,
      pinnedComment: isKo
        ? `한국 TOP 8 동시합격 토너먼트 우승: ${champLabel}! 여러분의 1픽 대학은 어디인가요? 👉 crossadmit.com/tier`
        : `US Top 8 Cross-Admit Champion: ${champLabel}! Which matchup surprised you most? Play the 16-school bracket 👉 crossadmit.com/tier`,
      tags: isKo
        ? ["크로스어드밋", "CrossAdmit", "동시합격", "대학토너먼트", "대학입시", champLabel, "Shorts"]
        : ["crossadmit", "college bracket", "university rankings", champLabel, "shorts"],
    },
  };
  fs.writeFileSync(path.join(outDir, `${slugTag}.json`), JSON.stringify(meta, null, 2), "utf-8");
  console.log(`[Bracket OK] ${slugTag} (champ=${champ.slug}) -> ${outMp4}`);
  return meta;
}

// ==================== FORMAT 3: 16:9 HORIZONTAL YOUTUBE MINI-DOCUMENTARY (1920x1080, 68s) ====================
async function renderMiniDoc16x9() {
  const { uniBySlug, ca } = loadDb();
  const harvard = uniBySlug.get("harvard")!;
  const stanford = uniBySlug.get("stanford")!;
  const hs = getH2H(ca, "harvard", "stanford");
  const uclaCal = getH2H(ca, "ucla", "uc-berkeley");
  const mitStan = getH2H(ca, "mit", "stanford");
  const harvPrin = getH2H(ca, "harvard", "princeton");
  const watUoft = getH2H(ca, "waterloo", "utoronto");
  const yonKor = getH2H(ca, "yonsei", "korea");

  // Fetch real Wikimedia campus photos for Chapter 1 & Chapter 4
  const [harvardImg, stanfordImg] = await Promise.all([
    fetchPhotoBase64(harvard.coverPhotoUrl, 960, 1080),
    fetchPhotoBase64(stanford.coverPhotoUrl, 960, 1080),
  ]);

  const W = 1920;
  const H = 1080;
  const durationSec = 68;
  const totalFrames = durationSec * FPS;
  const outDir = path.join(process.cwd(), "out", "social", "motion");
  fs.mkdirSync(outDir, { recursive: true });
  const slugTag = "crossadmit-doc-ep1-stanford-vs-harvard-16x9";
  const outMp4 = path.join(outDir, `${slugTag}.mp4`);
  const previewPng = path.join(outDir, `${slugTag}-preview.png`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ca-minidoc-"));

  const upsets = [
    { label: "Stanford vs MIT", winner: "Stanford", pct: mitStan.pctB, n: mitStan.total, color: "#8C1515" },
    { label: "Waterloo vs U of Toronto", winner: "Waterloo", pct: watUoft.pctA, n: watUoft.total, color: "#EAB308" },
    { label: "Stanford vs Harvard", winner: "Stanford", pct: hs.pctB, n: hs.total, color: "#8C1515" },
    { label: "Yonsei vs Korea Univ.", winner: "Yonsei", pct: yonKor.pctA, n: yonKor.total, color: "#003876" },
    { label: "Princeton vs Harvard", winner: "Princeton", pct: harvPrin.pctB, n: harvPrin.total, color: "#E77500" },
    { label: "UCLA vs UC Berkeley", winner: "UCLA", pct: uclaCal.pctA, n: uclaCal.total, color: "#2774AE" },
  ];

  try {
    await renderFramesParallel(tmpDir, totalFrames, (_idx, t) => {
      // Chapter 1 (0..10s): Real Split Campus Photography Editorial Hook
      if (t < 10) {
        const p = easeOutCubic(t / 1.2);
        const zoom = 1 + (t / 10) * 0.06;
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
          <rect width="${W}" height="${H}" fill="#0B0F17"/>
          <g transform="translate(960,540) scale(${zoom.toFixed(4)}) translate(-960,-540)">
            ${harvardImg ? `<image href="${harvardImg}" x="0" y="0" width="960" height="1080" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="0" y="0" width="960" height="1080" fill="#A51C30"/>`}
            ${stanfordImg ? `<image href="${stanfordImg}" x="960" y="0" width="960" height="1080" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="960" y="0" width="960" height="1080" fill="#8C1515"/>`}
          </g>
          <rect width="${W}" height="${H}" fill="rgba(9,13,22,0.58)"/>
          <line x1="960" y1="0" x2="960" y2="1080" stroke="rgba(255,255,255,0.45)" stroke-width="3"/>

          <g opacity="${p.toFixed(3)}">
            <rect x="740" y="110" width="440" height="54" rx="8" fill="#FDE047"/>
            <text x="960" y="146" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#111111" text-anchor="middle" letter-spacing="2">CROSSADMIT DATA ESSAY · EP 01</text>

            <rect x="190" y="340" width="1540" height="360" rx="28" fill="rgba(11,15,23,0.82)" stroke="rgba(255,255,255,0.2)" stroke-width="2"/>
            <text x="960" y="455" font-family="${FONT_SERIF}" font-size="76" font-weight="700" fill="#FFFFFF" text-anchor="middle">Rankings Measure Research Papers.</text>
            <text x="960" y="555" font-family="${FONT_SERIF}" font-size="76" font-weight="700" fill="#FDE047" text-anchor="middle">Students Vote With Enrollment.</text>
            <text x="960" y="642" font-family="${FONT_SANS}" font-size="32" font-weight="600" fill="#CBD5E1" text-anchor="middle">Inside 11,473 real admissions decisions across 806 global universities</text>
          </g>
          <text x="960" y="1015" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#E2E8F0" text-anchor="middle">crossadmit.com · @crossadmit</text>
        </svg>`;
      }

      // Chapter 2 (10..22s): The Dataset & Methodology (Animated Stat Counters)
      if (t < 22) {
        const lt = t - 10;
        const p = easeOutCubic(lt / 2.2);
        const c1 = Math.round(806 * p);
        const c2 = Math.round(120 * p);
        const c3 = Math.round(2369 * p);
        const c4 = Math.round(11473 * p);
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
          <rect width="${W}" height="${H}" fill="#F8F5EE"/>
          <rect x="110" y="96" width="320" height="46" rx="8" fill="#111111"/>
          <text x="270" y="128" font-family="${FONT_SANS}" font-size="21" font-weight="900" fill="#FDE047" text-anchor="middle">CHAPTER 01 · THE DATASET</text>

          <text x="110" y="242" font-family="${FONT_SERIF}" font-size="68" font-weight="700" fill="#0F172A">What is Cross-Admit Revealed Preference?</text>
          <text x="110" y="308" font-family="${FONT_SANS}" font-size="31" font-weight="600" fill="#475569">Instead of asking experts to rank colleges, we track where students admitted to BOTH schools actually enroll.</text>

          <g transform="translate(110, 390)">
            <rect x="0" y="0" width="400" height="320" rx="24" fill="#FFFFFF" stroke="#111111" stroke-width="3.5"/>
            <text x="200" y="155" font-family="${FONT_SERIF}" font-size="96" font-weight="700" fill="#0F172A" text-anchor="middle">${c1}</text>
            <text x="200" y="232" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#475569" text-anchor="middle">GLOBAL UNIVERSITIES</text>

            <rect x="433" y="0" width="400" height="320" rx="24" fill="#FFFFFF" stroke="#111111" stroke-width="3.5"/>
            <text x="633" y="155" font-family="${FONT_SERIF}" font-size="96" font-weight="700" fill="#0284C7" text-anchor="middle">${c2}</text>
            <text x="633" y="232" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#475569" text-anchor="middle">COUNTRIES COVERED</text>

            <rect x="866" y="0" width="400" height="320" rx="24" fill="#FFFFFF" stroke="#111111" stroke-width="3.5"/>
            <text x="1066" y="155" font-family="${FONT_SERIF}" font-size="92" font-weight="700" fill="#059669" text-anchor="middle">${c3.toLocaleString()}</text>
            <text x="1066" y="232" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#475569" text-anchor="middle">CROSS-ADMIT DECISIONS</text>

            <rect x="1299" y="0" width="400" height="320" rx="24" fill="#111111"/>
            <text x="1499" y="155" font-family="${FONT_SERIF}" font-size="86" font-weight="700" fill="#FDE047" text-anchor="middle">${c4.toLocaleString()}</text>
            <text x="1499" y="232" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#E2E8F0" text-anchor="middle">ADMISSIONS RECORDS</text>
          </g>

          <rect x="110" y="782" width="1700" height="148" rx="22" fill="#FFFBEB" stroke="#F59E0B" stroke-width="2.5"/>
          <text x="960" y="846" font-family="${FONT_SERIF}" font-size="36" font-weight="700" fill="#1E293B" text-anchor="middle">“When a student holds both acceptance letters, prestige alone stops talking — real value decides.”</text>
          <text x="960" y="896" font-family="${FONT_SANS}" font-size="23" font-weight="700" fill="#92400E" text-anchor="middle">Source: CrossAdmit Global Dataset + U.S. Dept. of Education IPEDS (169/171 US Universities)</text>
        </svg>`;
      }

      // Chapter 3 (22..38s): The Flagship Showdown — Harvard vs Stanford Animated Race
      if (t < 38) {
        const lt = t - 22;
        const raceP = easeOutCubic(lt / 3.4);
        const pH = Math.round(hs.pctA * raceP);
        const pS = Math.round(hs.pctB * raceP);
        const showInsight = lt >= 4.5;
        const insP = easeOutCubic((lt - 4.5) / 0.8);
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
          <rect width="${W}" height="${H}" fill="#0E121B"/>
          <rect x="110" y="86" width="460" height="46" rx="8" fill="#FDE047"/>
          <text x="340" y="118" font-family="${FONT_SANS}" font-size="21" font-weight="900" fill="#111111" text-anchor="middle">CHAPTER 02 · HARVARD vs STANFORD</text>
          <text x="1810" y="118" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#94A3B8" text-anchor="end">REAL DUAL-ADMITS · n=${hs.total}</text>

          <text x="110" y="220" font-family="${FONT_SERIF}" font-size="58" font-weight="700" fill="#FFFFFF">Harvard vs. Stanford: Where ${hs.total} Dual-Admits Enrolled</text>

          <!-- Bar Race Box -->
          <rect x="110" y="276" width="1700" height="390" rx="26" fill="#161C2A" stroke="#334155" stroke-width="2.5"/>

          <text x="164" y="366" font-family="${FONT_SANS}" font-size="38" font-weight="900" fill="#FFFFFF">Harvard University</text>
          <text x="580" y="366" font-family="${FONT_SANS}" font-size="24" font-weight="600" fill="#94A3B8">3.5% Acceptance · 84% Official Yield · Cambridge, MA</text>
          <text x="1750" y="378" font-family="${FONT_SERIF}" font-size="78" font-weight="700" fill="#F87171" text-anchor="end">${pH}%</text>
          <rect x="164" y="394" width="1586" height="58" rx="14" fill="#1E293B"/>
          <rect x="164" y="394" width="${Math.max(14, Math.round((1586 * pH) / 100))}" height="58" rx="14" fill="#A51C30"/>

          <text x="164" y="534" font-family="${FONT_SANS}" font-size="38" font-weight="900" fill="#FDE047">Stanford University · WINNER</text>
          <text x="760" y="534" font-family="${FONT_SANS}" font-size="24" font-weight="600" fill="#94A3B8">3.9% Acceptance · 82% Official Yield · Palo Alto, CA</text>
          <text x="1750" y="546" font-family="${FONT_SERIF}" font-size="78" font-weight="700" fill="#FDE047" text-anchor="end">${pS}%</text>
          <rect x="164" y="562" width="1586" height="58" rx="14" fill="#1E293B"/>
          <rect x="164" y="562" width="${Math.max(14, Math.round((1586 * pS) / 100))}" height="58" rx="14" fill="#FDE047"/>

          ${
            showInsight
              ? `<g opacity="${insP.toFixed(3)}">
                   <rect x="110" y="712" width="830" height="260" rx="22" fill="#161C2A" stroke="#A51C30" stroke-width="3"/>
                   <text x="152" y="768" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#F87171">WHY THE ${hs.pctA}% CHOSE HARVARD</text>
                   <text x="152" y="828" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#E2E8F0">• Global institutional prestige across law &amp; policy</text>
                   <text x="152" y="878" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#E2E8F0">• East Coast finance &amp; consulting recruiting hub</text>
                   <text x="152" y="928" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#E2E8F0">• Centuries-deep alumni network in Boston/NYC</text>

                   <rect x="980" y="712" width="830" height="260" rx="22" fill="#161C2A" stroke="#FDE047" stroke-width="3"/>
                   <text x="1022" y="768" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#FDE047">WHY THE ${hs.pctB}% CHOSE STANFORD</text>
                   <text x="1022" y="828" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#E2E8F0">• Ground zero of AI, Silicon Valley &amp; VC founders</text>
                   <text x="1022" y="878" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#E2E8F0">• Rare blend of #1 CS + top humanities &amp; design</text>
                   <text x="1022" y="928" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#E2E8F0">• Year-round California sunshine &amp; campus happiness</text>
                 </g>`
              : ""
          }
        </svg>`;
      }

      // Chapter 4 (38..56s): Top 6 Global Cross-Admit Upsets Leaderboard (Animated Horizontal Bars)
      if (t < 56) {
        const lt = t - 38;
        const rowsSvg = upsets
          .map((u, idx) => {
            const rp = easeOutCubic((lt - idx * 1.1) / 1.4);
            const curPct = Math.round(u.pct * rp);
            const y = 276 + idx * 114;
            const barW = Math.max(12, Math.round((860 * curPct) / 100));
            return `
              <g opacity="${clamp((lt - idx * 1.1) / 0.4).toFixed(3)}">
                <rect x="110" y="${y}" width="1700" height="94" rx="16" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
                <text x="150" y="${y + 57}" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#0F172A">#${idx + 1}  ${escXml(u.label)}</text>
                <text x="640" y="${y + 56}" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#64748B">n=${u.n}</text>
                <rect x="750" y="${y + 22}" width="860" height="50" rx="12" fill="#F1F5F9"/>
                <rect x="750" y="${y + 22}" width="${barW}" height="50" rx="12" fill="${u.color}"/>
                <text x="1770" y="${y + 58}" font-family="${FONT_SERIF}" font-size="34" font-weight="700" fill="#0F172A" text-anchor="end">${escXml(u.winner)} ${curPct}%</text>
              </g>
            `;
          })
          .join("");

        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
          <rect width="${W}" height="${H}" fill="#F8F5EE"/>
          <rect x="110" y="80" width="440" height="46" rx="8" fill="#111111"/>
          <text x="330" y="112" font-family="${FONT_SANS}" font-size="21" font-weight="900" fill="#FDE047" text-anchor="middle">CHAPTER 03 · 6 GLOBAL UPSETS</text>
          <text x="110" y="208" font-family="${FONT_SERIF}" font-size="60" font-weight="700" fill="#0F172A">Where Students Flip Traditional College Rankings</text>
          ${rowsSvg}
          <text x="110" y="1024" font-family="${FONT_SANS}" font-size="23" font-weight="700" fill="#64748B">Live data from crossadmit.com/rankings · Explore all 3,330 head-to-head matchups</text>
        </svg>`;
      }

      // Chapter 5 (56..68s): Clean Editorial Outro CTA
      const lt = t - 56;
      const p = easeOutCubic(lt / 0.9);
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <rect width="${W}" height="${H}" fill="#0B0F17"/>
        <rect x="0" y="0" width="${W}" height="12" fill="#FDE047"/>
        <g opacity="${p.toFixed(3)}">
          <rect x="780" y="180" width="360" height="58" rx="10" fill="#FDE047"/>
          <text x="960" y="219" font-family="${FONT_SANS}" font-size="26" font-weight="900" fill="#111111" text-anchor="middle" letter-spacing="2">CROSSADMIT.COM</text>

          <text x="960" y="380" font-family="${FONT_SERIF}" font-size="78" font-weight="700" fill="#FFFFFF" text-anchor="middle">Compare Any Two Universities</text>
          <text x="960" y="468" font-family="${FONT_SANS}" font-size="36" font-weight="600" fill="#94A3B8" text-anchor="middle">806 Universities · 120 Countries · 11,473 Real Admissions Records</text>

          <rect x="280" y="560" width="420" height="170" rx="22" fill="#161C2A" stroke="#334155" stroke-width="2.5"/>
          <text x="490" y="632" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#FDE047" text-anchor="middle">VS MATCHUPS</text>
          <text x="490" y="684" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#CBD5E1" text-anchor="middle">crossadmit.com/vs/...</text>

          <rect x="750" y="560" width="420" height="170" rx="22" fill="#161C2A" stroke="#334155" stroke-width="2.5"/>
          <text x="960" y="632" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#38BDF8" text-anchor="middle">GLOBAL RANKINGS</text>
          <text x="960" y="684" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#CBD5E1" text-anchor="middle">crossadmit.com/rankings</text>

          <rect x="1220" y="560" width="420" height="170" rx="22" fill="#161C2A" stroke="#334155" stroke-width="2.5"/>
          <text x="1430" y="632" font-family="${FONT_SANS}" font-size="28" font-weight="900" fill="#A3E635" text-anchor="middle">16-SCHOOL BRACKET</text>
          <text x="1430" y="684" font-family="${FONT_SANS}" font-size="22" font-weight="600" fill="#CBD5E1" text-anchor="middle">crossadmit.com/tier</text>

          <text x="960" y="886" font-family="${FONT_SANS}" font-size="31" font-weight="800" fill="#FFFFFF" text-anchor="middle">Drop ANY 2 universities in the comments — we’ll feature the top matchup in Episode 2</text>
        </g>
      </svg>`;
    });

    // Save preview frame from Chapter 3 climax
    fs.copyFileSync(path.join(tmpDir, `frame_${String(Math.floor(29.0 * FPS)).padStart(5, "0")}.png`), previewPng);
    encodeFramesWithAudio(tmpDir, outMp4, durationSec, 25.5, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const utm = `utm_source=youtube&utm_medium=video&utm_campaign=${slugTag}`;
  const meta = {
    mode: "mini-doc",
    slugTag,
    mp4Path: outMp4,
    previewPng,
    youtube: {
      title: `Why ${hs.pctB}% of Dual-Admits Pick Stanford Over Harvard (11,473 Real Records Analyzed)`,
      description:
        `Traditional rankings measure research papers and faculty citations. Cross-Admit measures Revealed Preference: where students admitted to BOTH universities actually enroll.\n\n` +
        `In Episode 1, we break down 11,473 real admissions records and 2,369 cross-admit decisions across 806 global universities in 120 countries — including Harvard vs. Stanford (${hs.pctA}% vs ${hs.pctB}%), MIT vs. Stanford, Princeton vs. Harvard, UCLA vs. UC Berkeley, Waterloo vs. U of Toronto, and Yonsei vs. Korea University.\n\n` +
        `⏱️ Chapters:\n0:00 Rankings vs Real Student Choices\n0:10 Inside the 806-University Global Dataset\n0:22 Harvard vs Stanford (Real Split & Why)\n0:38 6 Global Cross-Admit Upsets\n0:56 Compare Any Two Universities\n\n` +
        `⚔️ Harvard vs Stanford Full Breakdown:\nhttps://www.crossadmit.com/vs/harvard-vs-stanford?${utm}\n\n` +
        `🏆 Global 806-University Cross-Admit Leaderboard:\nhttps://www.crossadmit.com/rankings?${utm}\n\n` +
        `📊 Browse 11,473 Real Admissions Records:\nhttps://www.crossadmit.com/raw?${utm}\n\n` +
        `🎬 Play the 16-School World Cup Bracket:\nhttps://www.crossadmit.com/tier?${utm}\n\n` +
        `#crossadmit #harvardvsstanford #collegerankings #collegeadmissions #collegeresults #ivyleague`,
      pinnedComment:
        `Which of the 6 Cross-Admit upsets surprised you the most? Drop ANY 2 universities below for Episode 2! 📊 Explore all 806 universities 👉 crossadmit.com/rankings`,
      tags: [
        "crossadmit",
        "harvard vs stanford",
        "revealed preference university rankings",
        "college admissions data",
        "collegeresults",
        "ivy league comparison",
        "ucla vs uc berkeley",
      ],
    },
  };
  fs.writeFileSync(path.join(outDir, `${slugTag}.json`), JSON.stringify(meta, null, 2), "utf-8");
  console.log(`[MiniDoc 16:9 OK] ${slugTag} -> ${outMp4}`);
  return meta;
}

async function main() {
  const all = process.argv.includes("--all");
  const mode = process.argv.find((a) => a.startsWith("--mode="))?.split("=")[1] || "";
  const pair = process.argv.find((a) => a.startsWith("--pair="))?.split("=")[1] || "harvard-vs-stanford";
  const region = (process.argv.find((a) => a.startsWith("--region="))?.split("=")[1] || "US").toUpperCase() as "US" | "KR";
  const lang = (process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1] || "en") as "en" | "ko";

  if (all) {
    const r1 = await renderBarRaceShort("harvard-vs-stanford", "en");
    const r2 = await renderBarRaceShort("ucla-vs-uc-berkeley", "en");
    const r3 = await renderBracketShort("US", "en");
    const r4 = await renderBracketShort("KR", "ko");
    const r5 = await renderMiniDoc16x9();
    console.log(
      JSON.stringify(
        {
          status: "ok",
          rendered: [r1.slugTag, r2.slugTag, r3.slugTag, r4.slugTag, r5.slugTag],
        },
        null,
        2
      )
    );
    return;
  }

  if (mode === "bar-race") await renderBarRaceShort(pair, lang);
  else if (mode === "bracket") await renderBracketShort(region, lang);
  else if (mode === "mini-doc") await renderMiniDoc16x9();
  else console.error("Pass --all or --mode=bar-race|bracket|mini-doc");
}

main().catch((err) => {
  console.error("[renderMotionStudio] Fatal:", err);
  process.exit(1);
});
