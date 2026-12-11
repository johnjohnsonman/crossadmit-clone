import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync } from "child_process";
import sharp from "sharp";

/**
 * CrossAdmit Experimental Organic Reel/Short Studio (3 Brand-New High-Retention Formats!)
 *
 *   - Format I (`guess-quiz`)     : Interactive 3-Round "90% Guess Wrong" Quiz with live 3-2-1 countdown ring!
 *   - Format J (`imessage-chat`)  : Authentic Apple iMessage / Student Group Chat with typing indicator & pop-in bubbles!
 *   - Format K (`stat-duel`)      : Fast ESPN/FIFA-style 5-Round Head-to-Head Stat Scorecard Duel!
 *
 * All rendered at 1080x1920 24fps H.264 + AAC warm lo-fi bed + crisp pop/chime SFX (zero robotic TTS, zero AI slop!).
 *
 * Usage:
 *   npx tsx scripts/renderExperimentalFormats.ts
 */

const FONT_SANS = "Malgun Gothic, Segoe UI, Arial, sans-serif";
const FONT_SERIF = "Georgia, Times New Roman, Malgun Gothic, serif";
const FPS = 24;
const W = 1080;
const H = 1920;

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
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
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

async function renderFramesParallel(
  frameDir: string,
  totalFrames: number,
  svgAt: (idx: number, tSec: number) => string,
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

function encodeWithAudio(frameDir: string, outMp4: string, durationSec: number, chimeTimes: number[]) {
  const pad =
    `0.05*(sin(2*PI*220*t)+0.65*sin(2*PI*277.18*t)+0.5*sin(2*PI*329.63*t)+0.35*sin(2*PI*415.30*t))` +
    `*(0.75+0.25*sin(2*PI*0.25*t))*min(1,t/0.6)*min(1,(${durationSec.toFixed(2)}-t)/0.8)`;
  const chimes = chimeTimes
    .map(
      (ct) =>
        `0.12*sin(2*PI*660*(t-${ct.toFixed(2)}))*exp(-6*max(0,t-${ct.toFixed(2)}))*between(t,${ct.toFixed(2)},${(
          ct + 0.6
        ).toFixed(2)})`
    )
    .join("+");
  const expr = chimes ? `${pad}+${chimes}` : pad;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-framerate",
      String(FPS),
      "-i",
      path.join(frameDir, "frame_%05d.png"),
      "-f",
      "lavfi",
      "-i",
      `aevalsrc='${expr}':s=44100:d=${durationSec.toFixed(2)}`,
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "20",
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
    ],
    { stdio: "pipe" }
  );
}

// ==================== FORMAT I: 3-ROUND "90% GUESS WRONG" QUIZ REEL ====================
async function renderGuessQuizReel() {
  const outDir = path.join(process.cwd(), "out", "social", "motion");
  fs.mkdirSync(outDir, { recursive: true });
  const slugTag = "guess-quiz-3rounds-en";
  const outMp4 = path.join(outDir, `${slugTag}.mp4`);
  const previewPng = path.join(outDir, `${slugTag}-preview.png`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ca-quiz-"));

  const rounds = [
    {
      num: "ROUND 1 / 3",
      a: "UCLA",
      b: "UC Berkeley",
      aSub: "#1 Public Dining · LA",
      bSub: "EECS & Haas · Silicon Valley",
      winner: "A",
      pctA: 53,
      pctB: 47,
      n: 98,
      aColor: "#2774AE",
      bColor: "#003262",
    },
    {
      num: "ROUND 2 / 3",
      a: "Harvard",
      b: "Princeton",
      aSub: "3.5% Admit Rate",
      bSub: "4.5% Admit Rate",
      winner: "B",
      pctA: 45,
      pctB: 55,
      n: 22,
      aColor: "#A51C30",
      bColor: "#E77500",
    },
    {
      num: "ROUND 3 / 3",
      a: "U of Toronto",
      b: "Waterloo",
      aSub: "Global Top 25 Research",
      bSub: "6-Term Tech Co-op",
      winner: "B",
      pctA: 23,
      pctB: 77,
      n: 13,
      aColor: "#002A5C",
      bColor: "#D97706",
    },
  ];

  // 0..2.2s Intro | 2.2..7.2s R1 (reveal at 5.0s) | 7.2..12.2s R2 (reveal at 10.0s) | 12.2..17.2s R3 (reveal at 15.0s) | 17.2..19.5s CTA
  const durationSec = 19.5;
  const totalFrames = Math.round(durationSec * FPS);

  try {
    await renderFramesParallel(tmpDir, totalFrames, (_idx, t) => {
      if (t < 2.2) {
        const p = easeOutCubic(t / 0.7);
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
          <rect width="${W}" height="${H}" fill="#111111"/>
          <rect x="0" y="0" width="${W}" height="14" fill="#FDE047"/>
          <g opacity="${p.toFixed(3)}">
            <rect x="330" y="540" width="420" height="58" rx="10" fill="#FDE047"/>
            <text x="540" y="579" font-family="${FONT_SANS}" font-size="25" font-weight="900" fill="#111111" text-anchor="middle" letter-spacing="2">CROSS-ADMIT QUIZ</text>
            <text x="540" y="740" font-family="${FONT_SERIF}" font-size="88" font-weight="700" fill="#FFFFFF" text-anchor="middle">90% Guess</text>
            <text x="540" y="845" font-family="${FONT_SERIF}" font-size="88" font-weight="700" fill="#FDE047" text-anchor="middle">At Least 1 Wrong.</text>
            <text x="540" y="960" font-family="${FONT_SANS}" font-size="34" font-weight="600" fill="#94A3B8" text-anchor="middle">When students get into BOTH colleges,</text>
            <text x="540" y="1012" font-family="${FONT_SANS}" font-size="34" font-weight="600" fill="#94A3B8" text-anchor="middle">guess who wins before the timer hits 0.</text>
            <rect x="315" y="1140" width="450" height="82" rx="41" fill="#1E293B" stroke="#FDE047" stroke-width="3"/>
            <text x="540" y="1192" font-family="${FONT_SANS}" font-size="30" font-weight="900" fill="#FFFFFF" text-anchor="middle">3 ROUNDS · REAL DATA</text>
          </g>
        </svg>`;
      }

      if (t >= 17.2) {
        const p = easeOutCubic((t - 17.2) / 0.5);
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
          <rect width="${W}" height="${H}" fill="#111111"/>
          <rect x="0" y="0" width="${W}" height="14" fill="#A3E635"/>
          <g opacity="${p.toFixed(3)}">
            <text x="540" y="760" font-family="${FONT_SERIF}" font-size="86" font-weight="700" fill="#FFFFFF" text-anchor="middle">How many did</text>
            <text x="540" y="866" font-family="${FONT_SERIF}" font-size="86" font-weight="700" fill="#A3E635" text-anchor="middle">you get right?</text>
            <text x="540" y="984" font-family="${FONT_SANS}" font-size="38" font-weight="800" fill="#CBD5E1" text-anchor="middle">Drop your score (0/3 to 3/3) below</text>
            <rect x="210" y="1100" width="660" height="96" rx="22" fill="#FDE047"/>
            <text x="540" y="1161" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="#111111" text-anchor="middle">crossadmit.com/rankings</text>
          </g>
        </svg>`;
      }

      const rIdx = Math.min(2, Math.floor((t - 2.2) / 5.0));
      const r = rounds[rIdx];
      const lt = (t - 2.2) - rIdx * 5.0; // 0..5.0s
      const revealed = lt >= 2.8;
      const countdown = Math.max(1, Math.ceil(2.8 - lt));
      const ringProg = clamp(lt / 2.8);
      const revPop = easeOutBack((lt - 2.8) / 0.45);
      const aWin = r.winner === "A";

      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <rect width="${W}" height="${H}" fill="#0F172A"/>
        <rect x="0" y="0" width="${W}" height="12" fill="#FDE047"/>

        <rect x="80" y="110" width="240" height="50" rx="8" fill="#FDE047"/>
        <text x="200" y="144" font-family="${FONT_SANS}" font-size="23" font-weight="900" fill="#111111" text-anchor="middle">${r.num}</text>
        <text x="1000" y="144" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#94A3B8" text-anchor="end">REAL SAMPLE · n=${r.n}</text>

        <text x="540" y="268" font-family="${FONT_SERIF}" font-size="60" font-weight="700" fill="#FFFFFF" text-anchor="middle">Admitted to BOTH.</text>
        <text x="540" y="336" font-family="${FONT_SANS}" font-size="34" font-weight="700" fill="#94A3B8" text-anchor="middle">Who actually wins enrollment?</text>

        <!-- Timer bar -->
        <rect x="80" y="388" width="920" height="16" rx="8" fill="#1E293B"/>
        <rect x="80" y="388" width="${Math.round(920 * (1 - ringProg))}" height="16" rx="8" fill="${revealed ? "#A3E635" : "#FDE047"}"/>

        <!-- Option A Card -->
        <rect x="80" y="458" width="920" height="420" rx="28" fill="${
          revealed ? (aWin ? r.aColor : "#1E293B") : r.aColor
        }" stroke="${revealed && aWin ? "#FDE047" : "rgba(255,255,255,0.18)"}" stroke-width="${revealed && aWin ? 7 : 3}" opacity="${
        revealed && !aWin ? "0.45" : "1"
      }"/>
        <text x="136" y="532" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="rgba(255,255,255,0.8)">OPTION A</text>
        <text x="136" y="646" font-family="${FONT_SERIF}" font-size="82" font-weight="700" fill="#FFFFFF">${escXml(r.a)}</text>
        <text x="136" y="708" font-family="${FONT_SANS}" font-size="30" font-weight="600" fill="rgba(255,255,255,0.85)">${escXml(r.aSub)}</text>
        ${
          revealed
            ? `<text x="944" y="672" font-family="${FONT_SERIF}" font-size="112" font-weight="700" fill="${
                aWin ? "#FDE047" : "#CBD5E1"
              }" text-anchor="end">${r.pctA}%</text>`
            : ""
        }

        <!-- Center Countdown or Winner Pill -->
        ${
          !revealed
            ? `<circle cx="540" cy="952" r="64" fill="#111111" stroke="#FDE047" stroke-width="6"/>
               <text x="540" y="976" font-family="${FONT_SANS}" font-size="68" font-weight="900" fill="#FDE047" text-anchor="middle">${countdown}</text>`
            : `<g transform="translate(540, 952) scale(${clamp(revPop, 0.3, 1.15).toFixed(3)})">
                 <rect x="-230" y="-42" width="460" height="84" rx="42" fill="#FDE047"/>
                 <text x="0" y="12" font-family="${FONT_SANS}" font-size="32" font-weight="900" fill="#111111" text-anchor="middle">${escXml(
                   `${aWin ? r.a : r.b} WINS (${Math.max(r.pctA, r.pctB)}%)`
                 )}</text>
               </g>`
        }

        <!-- Option B Card -->
        <rect x="80" y="1026" width="920" height="420" rx="28" fill="${
          revealed ? (!aWin ? r.bColor : "#1E293B") : r.bColor
        }" stroke="${revealed && !aWin ? "#FDE047" : "rgba(255,255,255,0.18)"}" stroke-width="${revealed && !aWin ? 7 : 3}" opacity="${
        revealed && aWin ? "0.45" : "1"
      }"/>
        <text x="136" y="1100" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="rgba(255,255,255,0.8)">OPTION B</text>
        <text x="136" y="1214" font-family="${FONT_SERIF}" font-size="82" font-weight="700" fill="#FFFFFF">${escXml(r.b)}</text>
        <text x="136" y="1276" font-family="${FONT_SANS}" font-size="30" font-weight="600" fill="rgba(255,255,255,0.85)">${escXml(r.bSub)}</text>
        ${
          revealed
            ? `<text x="944" y="1240" font-family="${FONT_SERIF}" font-size="112" font-weight="700" fill="${
                !aWin ? "#FDE047" : "#CBD5E1"
              }" text-anchor="end">${r.pctB}%</text>`
            : ""
        }

        <text x="540" y="1604" font-family="${FONT_SANS}" font-size="28" font-weight="700" fill="#94A3B8" text-anchor="middle">${
          revealed ? "Did you get this one right?" : "Lock in your guess before 0!"
        }</text>
        <text x="540" y="1800" font-family="${FONT_SANS}" font-size="23" font-weight="700" fill="#64748B" text-anchor="middle">crossadmit.com · @crossadmit</text>
      </svg>`;
    });

    fs.copyFileSync(path.join(tmpDir, `frame_${String(Math.floor(10.8 * FPS)).padStart(5, "0")}.png`), previewPng);
    encodeWithAudio(tmpDir, outMp4, durationSec, [5.0, 10.0, 15.0]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const utm = `utm_source=social&utm_medium=reel&utm_campaign=${slugTag}`;
  const meta = {
    mode: "guess-quiz",
    slugTag,
    mp4Path: outMp4,
    previewPng,
    youtube: {
      title: "90% Guess Wrong: 3-Round College Cross-Admit Quiz (Real Data) #Shorts",
      description:
        `Can you go 3/3? When students are admitted to BOTH colleges, guess who actually wins enrollment across UCLA vs UC Berkeley, Harvard vs Princeton, and U of Toronto vs Waterloo!\n\n` +
        `🏆 Explore all 806 Global Universities:\nhttps://www.crossadmit.com/rankings?${utm}\n\n` +
        `#crossadmit #collegequiz #collegeadmissions #collegeresults #shorts`,
      pinnedComment: "Be honest — what was your score out of 3? Drop 0/3, 1/3, 2/3, or 3/3 below! 👉 crossadmit.com/rankings",
      tags: ["crossadmit", "college quiz", "ucla vs uc berkeley", "harvard vs princeton", "shorts"],
    },
    instagram: {
      caption:
        `90% of people miss at least 1 of these 3 real Cross-Admit matchups 👀\n\n` +
        `UCLA vs UC Berkeley · Harvard vs Princeton · UofT vs Waterloo\n` +
        `What was your score out of 3? Drop it below 👇\n🔗 Full 806-university data: crossadmit.com/rankings (link in bio)\n\n` +
        `#crossadmit #collegeadmissions #collegeresults #collegequiz #ucla #princeton #waterloo`,
    },
  };
  fs.writeFileSync(path.join(outDir, `${slugTag}.json`), JSON.stringify(meta, null, 2), "utf-8");
  console.log(`[Quiz OK] ${slugTag}`);
  return meta;
}

// ==================== FORMAT J: AUTHENTIC STUDENT GROUP CHAT REEL (EN & KO) ====================
async function renderGroupChatReel(lang: "en" | "ko") {
  const isKo = lang === "ko";
  const outDir = path.join(process.cwd(), "out", "social", "motion");
  fs.mkdirSync(outDir, { recursive: true });
  const slugTag = isKo ? "group-chat-snu-kaist-ko" : "group-chat-mit-stanford-en";
  const outMp4 = path.join(outDir, `${slugTag}.mp4`);
  const previewPng = path.join(outDir, `${slugTag}-preview.png`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ca-chat-"));

  interface Bubble {
    t: number;
    side: "left" | "right" | "card";
    sender?: string;
    lines: string[];
  }

  const bubbles: Bubble[] = isKo
    ? [
        { t: 0.6, side: "left", sender: "이과 26학번", lines: ["야 나 서울대 공대랑 카이스트", "둘 다 붙었는데 진짜 못 고르겠음;;"] },
        { t: 2.8, side: "right", lines: ["미쳤네 ㅋㅋ 근데 카이스트는", "등록금 무료 + 무학과 아니야?"] },
        { t: 5.0, side: "left", sender: "이과 26학번", lines: ["맞아 연구 환경은 카이스트가 개꿀인데", "서울 입지랑 서울대 간판도 포기 못하겠어"] },
        { t: 7.6, side: "right", lines: ["그럼 둘 다 붙은 선배들은 실제로", "어디 갔는지 데이터부터 보고 결정해"] },
        { t: 9.8, side: "card", lines: ["서울대 57%  vs  KAIST 43%", "실측 동시합격 30명 기준 · crossadmit.com/vs/snu-vs-kaist"] },
        { t: 12.6, side: "left", sender: "이과 26학번", lines: ["헐 생각보다 진짜 박빙이네...", "님들이라면 어디 감??"] },
      ]
    : [
        { t: 0.6, side: "left", sender: "Alex (CS '30)", lines: ["bro i somehow got into BOTH", "MIT and Stanford and i'm panicking"] },
        { t: 2.8, side: "right", lines: ["insane flex lol. isn't MIT", "like #1 for pure engineering?"] },
        { t: 5.0, side: "left", sender: "Alex (CS '30)", lines: ["yeah but Stanford is literally", "in Silicon Valley + 72° sunny all year"] },
        { t: 7.6, side: "right", lines: ["just check where dual-admits actually", "enrolled on crossadmit before deciding"] },
        { t: 9.8, side: "card", lines: ["Stanford 78%  vs  MIT 22%", "54 real dual-admits · crossadmit.com/vs/mit-vs-stanford"] },
        { t: 12.6, side: "left", sender: "Alex (CS '30)", lines: ["WAIT 78% PICK STANFORD?!", "ok what would YOU guys pick??"] },
      ];

  const durationSec = 16.0;
  const totalFrames = Math.round(durationSec * FPS);

  try {
    await renderFramesParallel(tmpDir, totalFrames, (_idx, t) => {
      let yCursor = 326;
      const bubbleSvgs: string[] = [];

      for (const b of bubbles) {
        if (t < b.t) {
          // Show typing indicator 0.7s before next left/right bubble
          if (b.side !== "card" && t >= b.t - 0.75) {
            const dotPhase = Math.floor(t * 6) % 3;
            const bx = b.side === "left" ? 76 : 864;
            bubbleSvgs.push(`
              <rect x="${bx}" y="${yCursor}" width="140" height="66" rx="33" fill="${b.side === "left" ? "#E5E7EB" : "#93C5FD"}"/>
              <circle cx="${bx + 44}" cy="${yCursor + 33}" r="8" fill="${dotPhase === 0 ? "#475569" : "#94A3B8"}"/>
              <circle cx="${bx + 70}" cy="${yCursor + 33}" r="8" fill="${dotPhase === 1 ? "#475569" : "#94A3B8"}"/>
              <circle cx="${bx + 96}" cy="${yCursor + 33}" r="8" fill="${dotPhase === 2 ? "#475569" : "#94A3B8"}"/>
            `);
          }
          break;
        }

        const pop = easeOutBack((t - b.t) / 0.35);
        const op = clamp((t - b.t) / 0.22);

        if (b.side === "card") {
          const h = 216;
          bubbleSvgs.push(`
            <g transform="translate(0, ${Math.round((1 - Math.min(1, pop)) * 30)})" opacity="${op.toFixed(3)}">
              <rect x="76" y="${yCursor}" width="928" height="${h}" rx="26" fill="#111111" stroke="#FDE047" stroke-width="3.5"/>
              <text x="120" y="${yCursor + 52}" font-family="${FONT_SANS}" font-size="22" font-weight="900" fill="#FDE047" letter-spacing="1.5">CROSSADMIT LIVE LINK</text>
              <text x="120" y="${yCursor + 122}" font-family="${FONT_SERIF}" font-size="48" font-weight="700" fill="#FFFFFF">${escXml(b.lines[0])}</text>
              <text x="120" y="${yCursor + 178}" font-family="${FONT_SANS}" font-size="25" font-weight="700" fill="#94A3B8">${escXml(b.lines[1])}</text>
            </g>
          `);
          yCursor += h + 30;
        } else if (b.side === "left") {
          const h = 44 + b.lines.length * 46;
          const labelY = b.sender ? 28 : 0;
          bubbleSvgs.push(`
            <g transform="translate(0, ${Math.round((1 - Math.min(1, pop)) * 22)})" opacity="${op.toFixed(3)}">
              ${
                b.sender
                  ? `<text x="92" y="${yCursor + 18}" font-family="${FONT_SANS}" font-size="22" font-weight="700" fill="#64748B">${escXml(b.sender)}</text>`
                  : ""
              }
              <rect x="76" y="${yCursor + labelY}" width="730" height="${h}" rx="30" fill="#E9E9EB"/>
              ${b.lines
                .map(
                  (ln, idx) =>
                    `<text x="114" y="${yCursor + labelY + 54 + idx * 46}" font-family="${FONT_SANS}" font-size="31" font-weight="600" fill="#111111">${escXml(
                      ln
                    )}</text>`
                )
                .join("")}
            </g>
          `);
          yCursor += labelY + h + 28;
        } else {
          const h = 44 + b.lines.length * 46;
          const bw = 690;
          const bx = W - 76 - bw;
          bubbleSvgs.push(`
            <g transform="translate(0, ${Math.round((1 - Math.min(1, pop)) * 22)})" opacity="${op.toFixed(3)}">
              <rect x="${bx}" y="${yCursor}" width="${bw}" height="${h}" rx="30" fill="#0A84FF"/>
              ${b.lines
                .map(
                  (ln, idx) =>
                    `<text x="${bx + 38}" y="${yCursor + 54 + idx * 46}" font-family="${FONT_SANS}" font-size="31" font-weight="600" fill="#FFFFFF">${escXml(
                      ln
                    )}</text>`
                )
                .join("")}
            </g>
          `);
          yCursor += h + 28;
        }
      }

      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <rect width="${W}" height="${H}" fill="#FFFFFF"/>
        <!-- iOS Header Bar -->
        <rect x="0" y="0" width="${W}" height="256" fill="#F8FAFC"/>
        <line x1="0" y1="256" x2="${W}" y2="256" stroke="#E2E8F0" stroke-width="2"/>
        <circle cx="540" cy="134" r="46" fill="#111111"/>
        <text x="540" y="148" font-family="${FONT_SANS}" font-size="32" font-weight="900" fill="#FDE047" text-anchor="middle">CA</text>
        <text x="540" y="222" font-family="${FONT_SANS}" font-size="28" font-weight="800" fill="#0F172A" text-anchor="middle">${escXml(
          isKo ? "수시·정시 동시합격 고민방 (26학번)" : "College Decision Group Chat ('30)"
        )}</text>

        ${bubbleSvgs.join("")}

        <!-- Bottom iMessage Input Bar -->
        <rect x="0" y="1730" width="${W}" height="190" fill="#F8FAFC"/>
        <line x1="0" y1="1730" x2="${W}" y2="1730" stroke="#E2E8F0" stroke-width="2"/>
        <rect x="76" y="1772" width="928" height="84" rx="42" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.5"/>
        <text x="122" y="1825" font-family="${FONT_SANS}" font-size="28" font-weight="600" fill="#94A3B8">${escXml(
          isKo ? "댓글로 당신의 선택을 알려주세요 · crossadmit.com" : "Comment your pick below · crossadmit.com"
        )}</text>
      </svg>`;
    });

    fs.copyFileSync(path.join(tmpDir, `frame_${String(Math.floor(14.5 * FPS)).padStart(5, "0")}.png`), previewPng);
    encodeWithAudio(tmpDir, outMp4, durationSec, [0.6, 2.8, 5.0, 7.6, 9.8, 12.6]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const utm = `utm_source=social&utm_medium=reel&utm_campaign=${slugTag}`;
  const pair = isKo ? "snu-vs-kaist" : "mit-vs-stanford";
  const meta = {
    mode: "imessage-chat",
    lang,
    slugTag,
    mp4Path: outMp4,
    previewPng,
    youtube: {
      title: isKo
        ? "서울대 공대 vs KAIST 둘 다 붙은 친구의 진짜 고민 (실제 30명 선택) #Shorts"
        : "POV: Your Friend Got Into BOTH MIT & Stanford (78% Pick THIS) #Shorts",
      description: isKo
        ? `서울대 vs KAIST 동시합격 30명 실측 결과: 서울대 57% vs KAIST 43%!\n\n📊 전체 비교 & 합격자 선택 사유 보기:\nhttps://www.crossadmit.com/vs/${pair}?${utm}\n\n#크로스어드밋 #CrossAdmit #서울대 #카이스트 #동시합격 #공대 #대학입시 #Shorts`
        : `When students get into BOTH MIT and Stanford, 78% actually pick Stanford across 54 real dual-admits.\n\n📊 Full breakdown:\nhttps://www.crossadmit.com/vs/${pair}?${utm}\n\n#crossadmit #collegeadmissions #collegeresults #shorts`,
      pinnedComment: isKo
        ? "서울대 공대 (57%) vs KAIST (43%) — 여러분이 저 친구라면 어디 추천하실 건가요? 👉 crossadmit.com/vs/snu-vs-kaist"
        : "78% of dual-admits pick Stanford over MIT — would you agree or pick MIT? 👉 crossadmit.com/vs/mit-vs-stanford",
      tags: isKo
        ? ["크로스어드밋", "CrossAdmit", "서울대", "카이스트", "동시합격", "대학입시", "Shorts"]
        : ["crossadmit", "MIT", "Stanford", "college admissions", "shorts"],
    },
    instagram: {
      caption: isKo
        ? `서울대 공대 vs KAIST 둘 다 붙었다면 솔직히 어디 가실 건가요? 🤔\n\n실제 동시합격 30명 데이터: 서울대 57% vs KAIST 43%.\n당신의 선택을 댓글로 남겨주세요 👇\n🔗 전체 데이터: crossadmit.com/vs/snu-vs-kaist (프로필 링크)\n\n#crossadmit #서울대 #카이스트 #입시 #동시합격`
        : `POV: Your friend gets into BOTH MIT and Stanford and asks the group chat what to do 😭\n\nReal data across 54 dual-admits: Stanford 78% vs MIT 22%.\nWhich one are you picking? Drop your major below 👇\n🔗 crossadmit.com/vs/mit-vs-stanford (link in bio)\n\n#crossadmit #mit #stanford #collegeadmissions #collegeresults`,
    },
  };
  fs.writeFileSync(path.join(outDir, `${slugTag}.json`), JSON.stringify(meta, null, 2), "utf-8");
  console.log(`[Chat OK] ${slugTag}`);
  return meta;
}

// ==================== FORMAT K: 5-ROUND STAT SCORECARD DUEL REEL ====================
async function renderStatDuelReel() {
  const outDir = path.join(process.cwd(), "out", "social", "motion");
  fs.mkdirSync(outDir, { recursive: true });
  const slugTag = "stat-duel-columbia-upenn-en";
  const outMp4 = path.join(outDir, `${slugTag}.mp4`);
  const previewPng = path.join(outDir, `${slugTag}-preview.png`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ca-duel-"));

  const rows = [
    { t: 2.0, cat: "ACCEPTANCE RATE", left: "3.9%", right: "5.8%", win: "L" },
    { t: 4.0, cat: "OFFICIAL YIELD", left: "63%", right: "71%", win: "R" },
    { t: 6.0, cat: "UNDERGRAD BUSINESS", left: "Econ / NYC", right: "Wharton #1", win: "R" },
    { t: 8.0, cat: "CITY & LOCATION", left: "Manhattan, NYC", right: "Philadelphia", win: "L" },
    { t: 10.2, cat: "REAL CROSS-ADMIT (n=24)", left: "54%", right: "46%", win: "L" },
  ];

  const durationSec = 15.0;
  const totalFrames = Math.round(durationSec * FPS);

  try {
    await renderFramesParallel(tmpDir, totalFrames, (_idx, t) => {
      let scoreL = 0;
      let scoreR = 0;
      for (const r of rows) {
        if (t >= r.t + 0.35) {
          if (r.win === "L") scoreL++;
          else scoreR++;
        }
      }

      const rowSvgs = rows
        .map((r, idx) => {
          const y = 620 + idx * 182;
          if (t < r.t) {
            return `<rect x="76" y="${y}" width="928" height="152" rx="20" fill="#141924" stroke="#1E293B" stroke-width="2"/>
                    <text x="540" y="${y + 86}" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#475569" text-anchor="middle">${escXml(r.cat)}</text>`;
          }
          const p = easeOutCubic((t - r.t) / 0.4);
          const lWin = r.win === "L";
          return `<g opacity="${p.toFixed(3)}">
            <rect x="76" y="${y}" width="928" height="152" rx="20" fill="#161D2B" stroke="${
              idx === 4 ? "#FDE047" : "#334155"
            }" stroke-width="${idx === 4 ? 3.5 : 2}"/>
            <text x="540" y="${y + 42}" font-family="${FONT_SANS}" font-size="20" font-weight="900" fill="${
              idx === 4 ? "#FDE047" : "#94A3B8"
            }" text-anchor="middle" letter-spacing="1.5">${escXml(r.cat)}</text>
            <rect x="102" y="${y + 62}" width="390" height="68" rx="14" fill="${
              lWin ? "rgba(56,189,248,0.22)" : "rgba(255,255,255,0.04)"
            }"/>
            <text x="297" y="${y + 108}" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="${
              lWin ? "#38BDF8" : "#64748B"
            }" text-anchor="middle">${escXml(r.left)}</text>
            <rect x="588" y="${y + 62}" width="390" height="68" rx="14" fill="${
              !lWin ? "rgba(253,224,71,0.22)" : "rgba(255,255,255,0.04)"
            }"/>
            <text x="783" y="${y + 108}" font-family="${FONT_SANS}" font-size="34" font-weight="900" fill="${
              !lWin ? "#FDE047" : "#64748B"
            }" text-anchor="middle">${escXml(r.right)}</text>
          </g>`;
        })
        .join("");

      const finalPop = easeOutBack((t - 11.4) / 0.5);

      return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <rect width="${W}" height="${H}" fill="#0A0E17"/>
        <rect x="0" y="0" width="540" height="12" fill="#38BDF8"/>
        <rect x="540" y="0" width="540" height="12" fill="#FDE047"/>

        <text x="540" y="128" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#94A3B8" text-anchor="middle" letter-spacing="3">5-ROUND STAT DUEL · CROSSADMIT</text>

        <!-- Scoreboard Header -->
        <rect x="76" y="170" width="928" height="390" rx="28" fill="#131926" stroke="#334155" stroke-width="3"/>
        <text x="260" y="254" font-family="${FONT_SERIF}" font-size="56" font-weight="700" fill="#38BDF8" text-anchor="middle">Columbia</text>
        <text x="820" y="254" font-family="${FONT_SERIF}" font-size="56" font-weight="700" fill="#FDE047" text-anchor="middle">UPenn</text>

        <text x="260" y="424" font-family="${FONT_SERIF}" font-size="160" font-weight="700" fill="#FFFFFF" text-anchor="middle">${scoreL}</text>
        <text x="540" y="400" font-family="${FONT_SANS}" font-size="64" font-weight="900" fill="#475569" text-anchor="middle">—</text>
        <text x="820" y="424" font-family="${FONT_SERIF}" font-size="160" font-weight="700" fill="#FFFFFF" text-anchor="middle">${scoreR}</text>

        <text x="260" y="514" font-family="${FONT_SANS}" font-size="23" font-weight="700" fill="#94A3B8" text-anchor="middle">New York City</text>
        <text x="820" y="514" font-family="${FONT_SANS}" font-size="23" font-weight="700" fill="#94A3B8" text-anchor="middle">Philadelphia</text>

        ${rowSvgs}

        ${
          t >= 11.4
            ? `<g transform="translate(540, 1630) scale(${clamp(finalPop, 0.3, 1.1).toFixed(3)})">
                 <rect x="-430" y="-66" width="860" height="132" rx="24" fill="#38BDF8"/>
                 <text x="0" y="-12" font-family="${FONT_SANS}" font-size="24" font-weight="900" fill="#0A0E17" text-anchor="middle" letter-spacing="2">FINAL SCORE · 3 TO 2</text>
                 <text x="0" y="40" font-family="${FONT_SERIF}" font-size="38" font-weight="700" fill="#0A0E17" text-anchor="middle">Columbia Edges UPenn (54% vs 46%)</text>
               </g>`
            : ""
        }

        <text x="540" y="1816" font-family="${FONT_SANS}" font-size="24" font-weight="800" fill="#64748B" text-anchor="middle">Full specs &amp; reviews: crossadmit.com/vs/columbia-vs-upenn</text>
      </svg>`;
    });

    fs.copyFileSync(path.join(tmpDir, `frame_${String(Math.floor(13.0 * FPS)).padStart(5, "0")}.png`), previewPng);
    encodeWithAudio(tmpDir, outMp4, durationSec, [2.35, 4.35, 6.35, 8.35, 10.55]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const utm = `utm_source=social&utm_medium=reel&utm_campaign=${slugTag}`;
  const meta = {
    mode: "stat-duel",
    slugTag,
    mp4Path: outMp4,
    previewPng,
    youtube: {
      title: "Columbia vs UPenn — 5-Round Head-to-Head Stat Duel (3–2!) #Shorts",
      description:
        `Acceptance rate, official IPEDS yield, business school, city, and real Cross-Admit dual-admit enrollment (54% vs 46% across n=24)!\n\n` +
        `📊 Full Columbia vs UPenn Data:\nhttps://www.crossadmit.com/vs/columbia-vs-upenn?${utm}\n\n` +
        `#crossadmit #columbia #upenn #wharton #ivyleague #shorts`,
      pinnedComment: "Columbia 3–2 UPenn! Would Wharton change your vote? Comment below 👉 crossadmit.com/vs/columbia-vs-upenn",
      tags: ["crossadmit", "columbia", "upenn", "wharton", "ivy league", "shorts"],
    },
    instagram: {
      caption:
        `Columbia vs UPenn — 5-Round Stat Scorecard Duel ⚔️\n\n` +
        `Acceptance · Yield · Business · Location · Real Dual-Admits (54% vs 46%, n=24).\n` +
        `Does Wharton flip your pick? Drop it below 👇\n🔗 crossadmit.com/vs/columbia-vs-upenn (link in bio)\n\n` +
        `#crossadmit #columbia #upenn #wharton #ivyleague #collegeadmissions`,
    },
  };
  fs.writeFileSync(path.join(outDir, `${slugTag}.json`), JSON.stringify(meta, null, 2), "utf-8");
  console.log(`[StatDuel OK] ${slugTag}`);
  return meta;
}

async function main() {
  const onlyDuel = process.argv.includes("--only-duel");
  if (onlyDuel) {
    const r4 = await renderStatDuelReel();
    console.log(JSON.stringify({ status: "ok", rendered: [r4.slugTag] }, null, 2));
    return;
  }
  const r1 = await renderGuessQuizReel();
  const r2 = await renderGroupChatReel("en");
  const r3 = await renderGroupChatReel("ko");
  const r4 = await renderStatDuelReel();
  console.log(
    JSON.stringify(
      {
        status: "ok",
        rendered: [r1.slugTag, r2.slugTag, r3.slugTag, r4.slugTag],
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[renderExperimentalFormats] Fatal:", err);
  process.exit(1);
});
