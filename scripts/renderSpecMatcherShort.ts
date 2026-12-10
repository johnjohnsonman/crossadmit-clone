import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync } from "child_process";
import sharp from "sharp";

const W = 1080;
const H = 1920;
const FPS = 24;

interface SpecMatcherVideoConfig {
  id: string;
  lang: "ko" | "en";
  voice: string;
  rate: string;
  fontStack: string;
  badgeTop: string;
  // Act 1: Spec Input & Scanning
  act1Tag: string;
  act1Title: string;
  specGpaLabel: string;
  specGpaVal: string;
  specTestLabel: string;
  specTestVal: string;
  specMajorLabel: string;
  specMajorVal: string;
  scanStatus: string;
  // Act 2: Shocking Rejected Wall TOP 4
  act2Tag: string;
  act2Title: string;
  rejectedBars: Array<{ name: string; count: number; pct: number; logoKey: string }>;
  act2Note: string;
  // Act 3: Top Admitted + 99% Similarity Case
  act3Tag: string;
  act3Title: string;
  admittedList: Array<{ name: string; count: number; logoKey: string }>;
  matchCardBadge: string;
  matchCardTitle: string;
  matchCardSpecs: string;
  matchCardResult: string;
  // Act 4: Viral CTA
  ctaHeadline1: string;
  ctaHeadline2: string;
  ctaSub: string;
  ctaUrl: string;
  narration: [string, string, string, string];
  subtitles: [string, string, string, string];
  youtube: {
    title: string;
    description: string;
    tags: string[];
    pinnedComment: string;
  };
  instagram: {
    caption: string;
  };
}

const CONFIGS: SpecMatcherVideoConfig[] = [
  {
    id: "spec-matcher-feature-ko",
    lang: "ko",
    voice: "ko-KR-InJoonNeural",
    rate: "+10%",
    fontStack: "Malgun Gothic, Apple SD Gothic Neo, Segoe UI, sans-serif",
    badgeTop: "🎯 무료 스펙 매칭기 · CROSSADMIT",
    act1Tag: "REAL SPEC MATCHER · 31,200+ DB",
    act1Title: "이 스펙으로 진짜 어디 붙을까?",
    specGpaLabel: "학점 / 내신",
    specGpaVal: "GPA 3.92",
    specTestLabel: "표준화 시험",
    specTestVal: "SAT 1540",
    specMajorLabel: "희망 전공",
    specMajorVal: "Computer Science",
    scanStatus: "실제 합격·대기·불합격 31,200+건 스캔 중...",
    act2Tag: "⚠️ 현실 리얼리티 체크",
    act2Title: "유사 스펙 최다 불합격(벽) TOP 4",
    rejectedBars: [
      { name: "Stanford University", count: 49, pct: 100, logoKey: "stanford" },
      { name: "Harvard University", count: 33, pct: 68, logoKey: "harvard" },
      { name: "MIT", count: 29, pct: 60, logoKey: "mit" },
      { name: "Princeton University", count: 24, pct: 50, logoKey: "princeton" },
    ],
    act2Note: "GPA 3.92 · SAT 1540이라도 CS 최상위권은 치열한 현실!",
    act3Tag: "✅ 실제 최다 합격 & 99% 유사 사례",
    act3Title: "같은 스펙으로 실제 붙은 대학들",
    admittedList: [
      { name: "UC Berkeley / UCLA", count: 31, logoKey: "ucla" },
      { name: "UC San Diego", count: 22, logoKey: "ucsd" },
      { name: "Duke University", count: 21, logoKey: "duke" },
      { name: "Yale / Harvard", count: 20, logoKey: "yale" },
    ],
    matchCardBadge: "유사도 99% 실측 사례",
    matchCardTitle: "UC Irvine · Computer Science 합격 (2026)",
    matchCardSpecs: "GPA 3.93 · SAT 1540 · 동시합격 2교 · 대기 2교",
    matchCardResult: "원문 후기 + 합격·불합격 학교 리스트 전체 공개!",
    ctaHeadline1: "내 스펙으로 3초 무료 매칭!",
    ctaHeadline2: "내신·수능·GPA·SAT 전부 OK",
    ctaSub: "너의 스펙은 어디 붙을까? 지금 확인👇",
    ctaUrl: "crossadmit.com/match",
    narration: [
      "지피에이 3.92, 에스에이티 1540, 컴퓨터공학! 이 스펙으로 진짜 어디에 붙고 어디서 떨어질까요?",
      "크로스어드밋 스펙 매칭기로 실제 지원자 데이터를 돌려봤습니다. 현실 체크! 같은 스펙에서 가장 많이 떨어진 벽 1위는 스탠포드 49건, 이어서 하버드 33건, 엠아이티 29건, 프린스턴 24건이었습니다.",
      "반면 실제 최다 합격 대학은 유시계열과 듀크, 예일이었고, 나와 유사도 99퍼센트인 실제 지원자의 합격, 대기, 불합격 리스트와 후기까지 한눈에 비교할 수 있습니다.",
      "추측 말고 실제 데이터로! 한국 내신과 수능부터 미국 지피에이, 에스에이티까지 크로스어드밋 닷컴에서 3초 만에 무료로 매칭해 보세요!",
    ],
    subtitles: [
      "GPA 3.92 · SAT 1540 컴퓨터공학 — 진짜 어디 붙을까? 🎯",
      "현실 체크: 최다 불합격 벽 1위 Stanford(49건) · Harvard(33건) · MIT!",
      "실제 최다 합격 대학 & 유사도 99% 실제 지원자 합격·불합격 전체 공개!",
      "내신·수능·GPA·SAT 3초 무료 매칭 👉 crossadmit.com/match",
    ],
    youtube: {
      title: "GPA 3.92 · SAT 1540이면 진짜 어디 붙을까? 3초 무료 스펙 매칭기! 🎯 #shorts #입시 #미국대학 #크로스어드밋",
      description:
        "추측 말고 실제 31,200+건 합격·대기·불합격 원본 데이터로 내 스펙과 99% 비슷한 지원자들이 어디에 붙고 어디서 떨어졌는지 바로 비교해 보세요!\n\n🎯 3초 무료 스펙 매칭기 👉 https://www.crossadmit.com/match\n🇰🇷 한국 내신·수능(SKY·의대) / 🇺🇸 미국 GPA·SAT·ACT·LSAT 전부 지원!\n\n#크로스어드밋 #CrossAdmit #스펙매칭 #미국대학 #유학 #아이비리그 #수능 #내신 #합격예측 #대학입시 #shorts",
      tags: [
        "크로스어드밋",
        "CrossAdmit",
        "스펙매칭",
        "합격예측",
        "미국대학",
        "아이비리그",
        "GPA",
        "SAT",
        "수능",
        "내신",
        "대학입시",
        "유학",
        "shorts",
      ],
      pinnedComment:
        "🎯 내 스펙(내신·수능·GPA·SAT)으로 3초 무료 매칭하기 👉 https://www.crossadmit.com/match\n여러분 스펙에서는 어떤 대학이 나왔나요? 댓글로 공유해 보세요! 👇",
    },
    instagram: {
      caption:
        "GPA 3.92 · SAT 1540 컴퓨터공학 — 진짜 어디 붙고 어디 떨어질까? 🎯\n\n추측이나 감이 아니라, 실제 31,200+건 합격·대기·불합격 데이터에서 나와 99% 비슷한 지원자들의 결과를 바로 비교해 주는 「크로스어드밋 스펙 매칭기」!\n\n✅ 최다 합격 대학 TOP 8 + 최다 불합격(벽) TOP 8 리얼리티 체크\n✅ 한국 내신·수능(SKY·의대) & 미국 GPA·SAT·ACT 전부 무료 지원\n\n프로필 링크 👉 crossadmit.com/match\n\n#크로스어드밋 #CrossAdmit #스펙매칭 #미국대학 #아이비리그 #유학 #수능 #내신 #대학입시 #합격예측 #입시정보 #릴스",
    },
  },
  {
    id: "spec-matcher-feature-en",
    lang: "en",
    voice: "en-US-AndrewNeural",
    rate: "+10%",
    fontStack: "Segoe UI, Arial, sans-serif",
    badgeTop: "🎯 FREE SPEC MATCHER · CROSSADMIT",
    act1Tag: "REAL SPEC SIMILARITY ENGINE · 31,200+ DB",
    act1Title: "3.92 GPA + 1540 SAT: Where Do You Get In?",
    specGpaLabel: "Unweighted GPA",
    specGpaVal: "3.92 / 4.0",
    specTestLabel: "Test Score",
    specTestVal: "SAT 1540",
    specMajorLabel: "Intended Major",
    specMajorVal: "Computer Science",
    scanStatus: "Scanning 31,200+ real accepted & rejected profiles...",
    act2Tag: "⚠️ REALITY CHECK — TOP REJECTION WALLS",
    act2Title: "Most Rejected Schools for This Exact Spec",
    rejectedBars: [
      { name: "Stanford University", count: 49, pct: 100, logoKey: "stanford" },
      { name: "Harvard University", count: 33, pct: 68, logoKey: "harvard" },
      { name: "MIT", count: 29, pct: 60, logoKey: "mit" },
      { name: "Princeton University", count: 24, pct: 50, logoKey: "princeton" },
    ],
    act2Note: "Even with 3.92 GPA & 1540 SAT, CS at HYPSM is brutal!",
    act3Tag: "✅ TOP ACCEPTANCES & 99% TWIN PROFILES",
    act3Title: "Top Admitted Universities",
    admittedList: [
      { name: "UC Berkeley / UCLA", count: 31, logoKey: "ucla" },
      { name: "UC San Diego", count: 22, logoKey: "ucsd" },
      { name: "Duke University", count: 21, logoKey: "duke" },
      { name: "Yale / Harvard", count: 20, logoKey: "yale" },
    ],
    matchCardBadge: "99% SIMILARITY MATCH",
    matchCardTitle: "UC Irvine · CS Admit (2026)",
    matchCardSpecs: "3.93 GPA · 1540 SAT · Full Accept / Reject List",
    matchCardResult: "Read real applicant essays & full decision breakdowns!",
    ctaHeadline1: "Match YOUR Stats in 3 Sec!",
    ctaHeadline2: "100% Free · No Login Needed",
    ctaSub: "Drop your GPA & SAT in comments 👇",
    ctaUrl: "crossadmit.com/match",
    narration: [
      "A 3.92 GPA and 1540 SAT applying for Computer Science. Where do you actually get accepted, and where do you get rejected?",
      "We ran these exact stats through CrossAdmit's free Spec Matcher. Reality check! The biggest rejection walls for this exact profile were Stanford with 49 rejections, Harvard 33, MIT 29, and Princeton 24.",
      "On the flip side, the top acceptances were top UCs, Duke, and Yale — and you can inspect 99 percent twin applicants with their full accepted, waitlisted, and rejected college lists.",
      "Stop guessing with random chance calculators. Match your real GPA, SAT, or ACT in three seconds for free at crossadmit dot com slash match!",
    ],
    subtitles: [
      "3.92 GPA + 1540 SAT for CS — Where do you ACTUALLY get in? 🎯",
      "Reality Check: Top rejection walls — Stanford (49), Harvard (33), MIT!",
      "See top acceptances + 99% twin applicants' accept/reject lists!",
      "Match YOUR stats free in 3 sec 👉 crossadmit.com/match",
    ],
    youtube: {
      title: "3.92 GPA + 1540 SAT for CS — Where Do You ACTUALLY Get In? 🎯 #shorts #collegeadmissions #sat #gpa",
      description:
        "Stop using fake chance-me calculators! Compare your real GPA, SAT/ACT, and major against 31,200+ real accepted, waitlisted, and rejected applicants on CrossAdmit.\n\n🎯 Try the Free Spec Matcher 👉 https://www.crossadmit.com/match\n\n#crossadmit #collegeadmissions #applyingtocollege #computerscience #sat #gpa #ivyleague #stanford #mit #shorts",
      tags: [
        "CrossAdmit",
        "college admissions",
        "chance me",
        "SAT 1540",
        "GPA",
        "Computer Science",
        "Stanford",
        "Harvard",
        "MIT",
        "Ivy League",
        "shorts",
      ],
      pinnedComment:
        "🎯 Match your real GPA & SAT in 3 seconds (100% free) 👉 https://www.crossadmit.com/match\nWhat schools came up for your stats? Drop them below! 👇",
    },
    instagram: {
      caption:
        "3.92 GPA + 1540 SAT for Computer Science — where do you ACTUALLY get accepted vs rejected? 🎯\n\nInstead of guessing, CrossAdmit's free Spec Matcher scans 31,200+ real admissions records to show:\n⚠️ Top 8 rejection walls for your exact stats\n✅ Top 8 accepted universities + 99% twin applicant profiles\n\nTry it free (no login) 👉 crossadmit.com/match (link in bio)\n\n#crossadmit #collegeadmissions #applyingtocollege #computerscience #sat #gpa #ivyleague #stanford #mit #collegeprep #reels",
    },
  },
];

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clamp(v: number, lo = 0, hi = 1): number {
  return Math.max(lo, Math.min(hi, v));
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

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function probeDurationSec(filePath: string): number {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      filePath,
    ],
    { encoding: "utf-8" }
  ).trim();
  return Math.max(0.5, parseFloat(out) || 3.5);
}

function synthesizeEdgeTts(text: string, voice: string, rate: string, outMp3: string): number {
  const edgeTts = "C:\\Users\\p\\AppData\\Local\\Programs\\Python\\Python312\\Scripts\\edge-tts.exe";
  execFileSync(
    edgeTts,
    ["--voice", voice, `--rate=${rate}`, "--text", text, "--write-media", outMp3],
    { stdio: "pipe" }
  );
  return probeDurationSec(outMp3);
}

const UNI_LOGO_MAP: Record<string, { file?: string; color: string; short: string }> = (() => {
  const out: Record<string, { file?: string; color: string; short: string }> = {};
  try {
    const unis = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "data", "universities.json"), "utf8")
    ) as Array<{ slug: string; logoUrl?: string; color?: string; shortName?: string }>;
    for (const u of unis) {
      out[u.slug] = {
        file: u.logoUrl ? path.join(process.cwd(), "public", u.logoUrl.replace(/^\//, "")) : undefined,
        color: u.color || "#18181B",
        short: (u.shortName || u.slug.toUpperCase()).slice(0, 4),
      };
    }
  } catch {}
  return out;
})();

async function loadLogo(slug: string): Promise<string | null> {
  const candidates = [
    UNI_LOGO_MAP[slug]?.file,
    path.join(process.cwd(), "public", "logos", `${slug}.png`),
    path.join(process.cwd(), "public", "logos", `${slug}.svg`),
    path.join(process.cwd(), "public", "logos", `${slug}.jpg`),
    path.join(process.cwd(), "public", "logos", `${slug}.webp`),
  ].filter((x): x is string => Boolean(x));

  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    try {
      const buf = await sharp(p, { failOn: "none" })
        .resize(120, 120, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
        .png()
        .toBuffer();
      return `data:image/png;base64,${buf.toString("base64")}`;
    } catch {}
  }
  return null;
}

function buildFrameSvg(
  cfg: SpecMatcherVideoConfig,
  tSec: number,
  actBounds: [number, number, number, number, number],
  logos: Record<string, string | null>
): string {
  const [t0, t1, t2, t3, totalDur] = actBounds;
  const f = cfg.fontStack;
  const actIdx = tSec < t1 ? 0 : tSec < t2 ? 1 : tSec < t3 ? 2 : 3;
  const progressPct = clamp(tSec / totalDur) * 100;
  const isKo = cfg.lang === "ko";

  const topChrome = `
    <rect x="0" y="0" width="${W}" height="12" fill="#27272A"/>
    <rect x="0" y="0" width="${(W * progressPct) / 100}" height="12" fill="#FDE047"/>
    <rect x="64" y="72" width="240" height="58" rx="14" fill="#FDE047" stroke="#09090B" stroke-width="4"/>
    <text x="184" y="112" text-anchor="middle" font-family="${f}" font-size="30" font-weight="900" fill="#09090B">CROSSADMIT</text>
    <rect x="324" y="72" width="692" height="58" rx="14" fill="#18181B" stroke="#3F3F46" stroke-width="3"/>
    <text x="670" y="111" text-anchor="middle" font-family="${f}" font-size="25" font-weight="900" fill="#FDE047">${escXml(cfg.badgeTop)}</text>
  `;

  // Subtitle pill at bottom (auto-sizes cleanly for 1, 2, or 3 lines!)
  const subLines = wrapText(cfg.subtitles[actIdx], isKo ? 21 : 34);
  const subBoxH = subLines.length === 1 ? 104 : subLines.length === 2 ? 152 : 204;
  const subBoxY = subLines.length === 3 ? 1568 : 1600;
  const subSvg = `
    <rect x="64" y="${subBoxY}" width="952" height="${subBoxH}" rx="26" fill="#09090B" fill-opacity="0.92" stroke="#FDE047" stroke-width="4"/>
    ${subLines
      .map(
        (ln, i) =>
          `<text x="540" y="${subBoxY + (subLines.length === 1 ? 65 : 60 + i * 52)}" text-anchor="middle" font-family="${f}" font-size="33" font-weight="900" fill="#FFFFFF">${escXml(ln)}</text>`
      )
      .join("")}
  `;

  let bodySvg = "";

  if (actIdx === 0) {
    // ACT 1: INTERACTIVE SPEC MATCHER UI CARD + SCAN ANIMATION
    const p = easeOutBack(clamp((tSec - t0) / 0.65));
    const scanPct = Math.round(clamp((tSec - t0) / Math.max(1.5, t1 - t0)) * 100);
    const titleLines = wrapText(cfg.act1Title, isKo ? 14 : 20);
    bodySvg = `
      <g transform="translate(0, ${((1 - p) * 30).toFixed(1)})">
        <rect x="64" y="196" width="952" height="1280" rx="38" fill="#FFFFFF" stroke="#09090B" stroke-width="6"/>
        <rect x="108" y="246" width="520" height="52" rx="14" fill="#09090B"/>
        <text x="368" y="281" text-anchor="middle" font-family="${f}" font-size="23" font-weight="900" fill="#FDE047">${escXml(cfg.act1Tag)}</text>

        ${titleLines
          .map(
            (ln, i) =>
              `<text x="108" y="${390 + i * 76}" font-family="${f}" font-size="58" font-weight="900" fill="#09090B">${escXml(ln)}</text>`
          )
          .join("")}

        <!-- Animated Spec Input Boxes -->
        <rect x="108" y="575" width="415" height="190" rx="26" fill="#FAFAF9" stroke="#18181B" stroke-width="5"/>
        <text x="144" y="632" font-family="${f}" font-size="26" font-weight="800" fill="#71717A">${escXml(cfg.specGpaLabel)}</text>
        <text x="144" y="722" font-family="${f}" font-size="60" font-weight="900" fill="#09090B">${escXml(cfg.specGpaVal)}</text>

        <rect x="557" y="575" width="415" height="190" rx="26" fill="#FAFAF9" stroke="#18181B" stroke-width="5"/>
        <text x="593" y="632" font-family="${f}" font-size="26" font-weight="800" fill="#71717A">${escXml(cfg.specTestLabel)}</text>
        <text x="593" y="722" font-family="${f}" font-size="60" font-weight="900" fill="#2563EB">${escXml(cfg.specTestVal)}</text>

        <rect x="108" y="800" width="864" height="170" rx="26" fill="#FEF9C3" stroke="#18181B" stroke-width="5"/>
        <text x="144" y="856" font-family="${f}" font-size="26" font-weight="800" fill="#52525B">${escXml(cfg.specMajorLabel)}</text>
        <text x="144" y="934" font-family="${f}" font-size="52" font-weight="900" fill="#09090B">💻 ${escXml(cfg.specMajorVal)}</text>

        <!-- Animated Live Scan Progress Button -->
        <rect x="108" y="1030" width="864" height="116" rx="26" fill="#18181B"/>
        <rect x="108" y="1030" width="${Math.max(120, Math.round((864 * scanPct) / 100))}" height="116" rx="26" fill="#A3E635"/>
        <text x="540" y="1102" text-anchor="middle" font-family="${f}" font-size="36" font-weight="900" fill="${scanPct > 55 ? "#09090B" : "#FDE047"}">🎯 MATCHING... ${scanPct}%</text>

        <text x="540" y="1225" text-anchor="middle" font-family="${f}" font-size="30" font-weight="800" fill="#52525B">${escXml(cfg.scanStatus)}</text>
        <text x="540" y="1315" text-anchor="middle" font-family="${f}" font-size="38" font-weight="900" fill="#DC2626">Stanford? Harvard? MIT? UC?</text>
      </g>
    `;
  } else if (actIdx === 1) {
    // ACT 2: SHOCKING REJECTED WALL TOP 4 BAR RACE!
    const revealEase = easeOutCubic(clamp((tSec - t1) / 1.35));
    const titleLines = wrapText(cfg.act2Title, isKo ? 16 : 24);
    bodySvg = `
      <rect x="64" y="196" width="952" height="1280" rx="38" fill="#FFFFFF" stroke="#DC2626" stroke-width="8"/>
      <rect x="108" y="246" width="540" height="54" rx="14" fill="#DC2626"/>
      <text x="378" y="282" text-anchor="middle" font-family="${f}" font-size="25" font-weight="900" fill="#FFFFFF">${escXml(cfg.act2Tag)}</text>

      ${titleLines
        .map(
          (ln, i) =>
            `<text x="108" y="${378 + i * 64}" font-family="${f}" font-size="48" font-weight="900" fill="#09090B">${escXml(ln)}</text>`
        )
        .join("")}

      ${cfg.rejectedBars
        .map((bar, idx) => {
          const y = 510 + idx * 195;
          const barW = Math.max(120, Math.round(740 * (bar.pct / 100) * revealEase));
          const curCount = Math.round(bar.count * revealEase);
          const logoUri = logos[bar.logoKey];
          return `
            <g transform="translate(108, ${y})">
              <circle cx="48" cy="48" r="46" fill="#FFFFFF" stroke="#E4E4E7" stroke-width="3"/>
              ${logoUri ? `<image href="${logoUri}" x="12" y="12" width="72" height="72" preserveAspectRatio="xMidYMid meet"/>` : `<text x="48" y="60" text-anchor="middle" font-family="${f}" font-size="30" font-weight="900" fill="#DC2626">#${idx + 1}</text>`}
              <text x="116" y="46" font-family="${f}" font-size="38" font-weight="900" fill="#09090B">${idx + 1}. ${escXml(bar.name)}</text>
              <rect x="116" y="72" width="748" height="68" rx="16" fill="#FEE2E2" stroke="#FCA5A5" stroke-width="3"/>
              <rect x="116" y="72" width="${barW}" height="68" rx="16" fill="${idx === 0 ? "#DC2626" : "#EF4444"}"/>
              <text x="${116 + Math.max(100, barW - 20)}" y="118" text-anchor="end" font-family="${f}" font-size="34" font-weight="900" fill="#FFFFFF">${curCount}${isKo ? "건 불합격" : " Rejected"}</text>
            </g>
          `;
        })
        .join("")}

      <rect x="108" y="1320" width="864" height="100" rx="22" fill="#FEF2F2" stroke="#DC2626" stroke-width="3"/>
      <text x="540" y="1381" text-anchor="middle" font-family="${f}" font-size="30" font-weight="900" fill="#991B1B">${escXml(cfg.act2Note)}</text>
    `;
  } else if (actIdx === 2) {
    // ACT 3: TOP ADMITTED SCHOOLS + 99% TWIN MATCH CARD!
    const p1 = easeOutCubic(clamp((tSec - t2) / 0.55));
    const p2 = easeOutBack(clamp((tSec - t2 - 1.1) / 0.55));
    bodySvg = `
      <rect x="64" y="196" width="952" height="1280" rx="38" fill="#FFFFFF" stroke="#059669" stroke-width="8"/>
      <rect x="108" y="244" width="600" height="54" rx="14" fill="#059669"/>
      <text x="408" y="280" text-anchor="middle" font-family="${f}" font-size="25" font-weight="900" fill="#FFFFFF">${escXml(cfg.act3Tag)}</text>
      <text x="108" y="376" font-family="${f}" font-size="48" font-weight="900" fill="#09090B">${escXml(cfg.act3Title)}</text>

      <!-- 2x2 Green Admitted Grid -->
      <g opacity="${p1.toFixed(2)}">
        ${cfg.admittedList
          .map((item, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 108 + col * 444;
            const y = 426 + row * 180;
            const logoUri = logos[item.logoKey];
            const meta = UNI_LOGO_MAP[item.logoKey] || { color: "#059669", short: item.name.slice(0, 3) };
            return `
              <rect x="${x}" y="${y}" width="420" height="156" rx="24" fill="#ECFDF5" stroke="#10B981" stroke-width="4"/>
              <circle cx="${x + 56}" cy="${y + 78}" r="38" fill="${logoUri ? "#FFFFFF" : meta.color}" stroke="#D1FAE5" stroke-width="3"/>
              ${logoUri ? `<image href="${logoUri}" x="${x + 26}" y="${y + 48}" width="60" height="60" preserveAspectRatio="xMidYMid meet"/>` : `<text x="${x + 56}" y="${y + 87}" text-anchor="middle" font-family="${f}" font-size="22" font-weight="900" fill="#FFFFFF">${escXml(meta.short)}</text>`}
              <text x="${x + 110}" y="${y + 68}" font-family="${f}" font-size="28" font-weight="900" fill="#064E3B">${escXml(item.name)}</text>
              <rect x="${x + 110}" y="${y + 88}" width="170" height="44" rx="12" fill="#059669"/>
              <text x="${x + 195}" y="${y + 118}" text-anchor="middle" font-family="${f}" font-size="24" font-weight="900" fill="#FFFFFF">${item.count}${isKo ? "건 합격" : " Admits"}</text>
            `;
          })
          .join("")}
      </g>

      <!-- 99% Similarity Highlight Card -->
      <g opacity="${clamp(p2).toFixed(2)}" transform="translate(0, ${((1 - clamp(p2)) * 45).toFixed(1)})">
        <rect x="108" y="830" width="864" height="580" rx="34" fill="#18181B" stroke="#FDE047" stroke-width="6"/>
        <rect x="150" y="876" width="380" height="58" rx="14" fill="#FDE047"/>
        <text x="340" y="915" text-anchor="middle" font-family="${f}" font-size="28" font-weight="900" fill="#09090B">⚡ ${escXml(cfg.matchCardBadge)}</text>

        <text x="150" y="1025" font-family="${f}" font-size="40" font-weight="900" fill="#FFFFFF">${escXml(cfg.matchCardTitle)}</text>
        <text x="150" y="1095" font-family="${f}" font-size="31" font-weight="800" fill="#A3E635">${escXml(cfg.matchCardSpecs)}</text>

        <rect x="150" y="1145" width="240" height="64" rx="14" fill="#059669"/>
        <text x="270" y="1187" text-anchor="middle" font-family="${f}" font-size="28" font-weight="900" fill="#FFFFFF">✓ ${isKo ? "합격 2교" : "2 Accepted"}</text>

        <rect x="410" y="1145" width="240" height="64" rx="14" fill="#D97706"/>
        <text x="530" y="1187" text-anchor="middle" font-family="${f}" font-size="28" font-weight="900" fill="#FFFFFF">⏳ ${isKo ? "대기 2교" : "2 Waitlist"}</text>

        <rect x="670" y="1145" width="260" height="64" rx="14" fill="#DC2626"/>
        <text x="800" y="1187" text-anchor="middle" font-family="${f}" font-size="28" font-weight="900" fill="#FFFFFF">✕ ${isKo ? "불합격 5교" : "5 Rejected"}</text>

        <text x="150" y="1310" font-family="${f}" font-size="30" font-weight="800" fill="#E4E4E7">${escXml(cfg.matchCardResult)}</text>
      </g>
    `;
  } else {
    // ACT 4: HIGH-CONVERSION YELLOW CTA CARD
    const pop = easeOutBack(clamp((tSec - t3) / 0.55));
    bodySvg = `
      <rect x="64" y="220" width="952" height="1220" rx="40" fill="#FDE047" stroke="#09090B" stroke-width="8"/>
      <g transform="translate(540, 440) scale(${(0.84 + 0.16 * pop).toFixed(3)})">
        <circle cx="0" cy="0" r="126" fill="#09090B"/>
        <text x="0" y="26" text-anchor="middle" font-family="${f}" font-size="92" font-weight="900" fill="#A3E635">99%</text>
      </g>

      <text x="540" y="690" text-anchor="middle" font-family="${f}" font-size="62" font-weight="900" fill="#09090B">${escXml(cfg.ctaHeadline1)}</text>
      <text x="540" y="782" text-anchor="middle" font-family="${f}" font-size="52" font-weight="900" fill="#18181B">${escXml(cfg.ctaHeadline2)}</text>

      <rect x="150" y="855" width="780" height="92" rx="22" fill="#FFFFFF" stroke="#09090B" stroke-width="5"/>
      <text x="540" y="914" text-anchor="middle" font-family="${f}" font-size="36" font-weight="900" fill="#DC2626">${escXml(cfg.ctaSub)}</text>

      <rect x="130" y="1020" width="820" height="180" rx="28" fill="#09090B"/>
      <text x="540" y="1090" text-anchor="middle" font-family="${f}" font-size="28" font-weight="800" fill="#A1A1AA">120 COUNTRIES · 1,142 UNIVERSITIES · 31,200+ RECORDS</text>
      <text x="540" y="1158" text-anchor="middle" font-family="${f}" font-size="44" font-weight="900" fill="#A3E635">${escXml(cfg.ctaUrl)}</text>

      <text x="540" y="1310" text-anchor="middle" font-family="${f}" font-size="30" font-weight="900" fill="#09090B">🇰🇷 내신·수능  |  🇺🇸 GPA·SAT·ACT  |  🇯🇵🇨🇳🇬🇧 GLOBAL</text>
    `;
  }

  const footer = `
    <text x="540" y="1862" text-anchor="middle" font-family="${f}" font-size="26" font-weight="800" fill="#71717A">CROSSADMIT.COM/MATCH · REAL ADMISSIONS SIMILARITY ENGINE</text>
  `;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <rect x="0" y="0" width="${W}" height="${H}" fill="#09090B"/>
    ${topChrome}
    ${bodySvg}
    ${subSvg}
    ${footer}
  </svg>`;
}

async function renderOne(cfg: SpecMatcherVideoConfig) {
  const outDir = path.join(process.cwd(), "out", "social", "dub");
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = path.join(os.tmpdir(), `ca-match-vid-${cfg.id}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  console.log(`\n=== Rendering Spec Matcher Short [${cfg.id}] (${cfg.voice}) ===`);

  const segPaths: string[] = [];
  const segDurs: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p = path.join(tmpDir, `seg_${i}.mp3`);
    const dur = synthesizeEdgeTts(cfg.narration[i], cfg.voice, cfg.rate, p);
    segPaths.push(p);
    segDurs.push(dur + 0.25);
  }

  const voiceWav = path.join(tmpDir, "voice.wav");
  const filterParts: string[] = [];
  const concatInputs: string[] = [];
  for (let i = 0; i < 4; i++) {
    filterParts.push(`[${i}:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=0.25[a${i}]`);
    concatInputs.push(`[a${i}]`);
  }
  execFileSync(
    "ffmpeg",
    [
      "-y",
      ...segPaths.flatMap((p) => ["-i", p]),
      "-filter_complex",
      `${filterParts.join(";")};${concatInputs.join("")}concat=n=4:v=0:a=1[vout]`,
      "-map",
      "[vout]",
      voiceWav,
    ],
    { stdio: "pipe" }
  );

  const totalDur = probeDurationSec(voiceWav) + 0.35;
  const t1 = segDurs[0];
  const t2 = t1 + segDurs[1];
  const t3 = t2 + segDurs[2];
  const actBounds: [number, number, number, number, number] = [0, t1, t2, t3, totalDur];
  const totalFrames = Math.ceil(totalDur * FPS);

  console.log(`  Voiceover ready: ${totalDur.toFixed(1)}s (${totalFrames} frames)`);

  const logoKeys = ["stanford", "harvard", "mit", "princeton", "ucla", "ucsd", "duke", "yale"];
  const logos: Record<string, string | null> = {};
  await Promise.all(
    logoKeys.map(async (k) => {
      logos[k] = await loadLogo(k);
    })
  );

  const frameDir = path.join(tmpDir, "frames");
  fs.mkdirSync(frameDir, { recursive: true });
  const CONCURRENCY = 14;
  for (let i = 0; i < totalFrames; i += CONCURRENCY) {
    const batch: Promise<void>[] = [];
    for (let j = i; j < Math.min(i + CONCURRENCY, totalFrames); j++) {
      const idx = j;
      const svg = buildFrameSvg(cfg, idx / FPS, actBounds, logos);
      const outPng = path.join(frameDir, `frame_${String(idx).padStart(5, "0")}.png`);
      batch.push(
        sharp(Buffer.from(svg))
          .png({ compressionLevel: 2 })
          .toFile(outPng)
          .then(() => undefined)
      );
    }
    await Promise.all(batch);
  }

  const mp4Path = path.join(outDir, `${cfg.id}.mp4`);
  const chimeT = (t1 + 0.15).toFixed(2);
  const bgExpr =
    `0.028*(sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*2.2*t))+0.5*sin(2*PI*220*t)+0.35*sin(2*PI*330*t))*min(1,t/0.5)*min(1,(${totalDur.toFixed(2)}-t)/0.6)` +
    `+0.09*sin(2*PI*740*(t-${chimeT}))*exp(-7*max(0,t-${chimeT}))*between(t,${chimeT},${(Number(chimeT) + 0.5).toFixed(2)})`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-framerate",
      String(FPS),
      "-i",
      path.join(frameDir, "frame_%05d.png"),
      "-i",
      voiceWav,
      "-f",
      "lavfi",
      "-i",
      `aevalsrc='${bgExpr}':s=44100:d=${totalDur.toFixed(2)}`,
      "-filter_complex",
      "[1:a]volume=1.35[vo];[2:a]volume=0.85[bg];[vo][bg]amix=inputs=2:duration=first:dropout_transition=1,loudnorm=I=-15:TP=-1.5[aout]",
      "-map",
      "0:v:0",
      "-map",
      "[aout]",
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
      "-movflags",
      "+faststart",
      "-shortest",
      mp4Path,
    ],
    { stdio: "pipe" }
  );

  const metaPath = path.join(outDir, `${cfg.id}.json`);
  fs.writeFileSync(
    metaPath,
    JSON.stringify(
      {
        id: cfg.id,
        lang: cfg.lang,
        voice: cfg.voice,
        durationSec: Number(totalDur.toFixed(2)),
        mp4Path,
        youtube: cfg.youtube,
        instagram: cfg.instagram,
      },
      null,
      2
    ),
    "utf-8"
  );

  const previewFrame = path.join(frameDir, `frame_${String(Math.min(totalFrames - 1, Math.floor((t2 + 1.5) * FPS))).padStart(5, "0")}.png`);
  if (fs.existsSync(previewFrame)) {
    fs.copyFileSync(previewFrame, path.join(outDir, `${cfg.id}-preview.png`));
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`  DONE -> ${mp4Path} (${(fs.statSync(mp4Path).size / 1024 / 1024).toFixed(2)} MB)`);
}

async function main() {
  for (const cfg of CONFIGS) {
    await renderOne(cfg);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
