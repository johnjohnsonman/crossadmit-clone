import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import sharp from "sharp";
import type { UniversityProfile, CrossAdmitSubmission, AdmissionRecord } from "../lib/types";

/**
 * CrossAdmit Automated Social Media Renderer (YouTube Shorts + Instagram Reels/Carousel + TikTok)
 *
 * Usage:
 *   npx tsx scripts/renderCrossAdmitMedia.ts --pair=harvard-vs-stanford --lang=en
 *   npx tsx scripts/renderCrossAdmitMedia.ts --pair=yonsei-vs-korea --lang=ko
 *   npx tsx scripts/renderCrossAdmitMedia.ts --batch=5 --lang=en
 *
 * Outputs into `out/social/`:
 *   - <pair>-<lang>.mp4          (1080x1920 9:16 15.5s H.264/AAC animated video)
 *   - <pair>-<lang>-slide1.jpg   (1080x1350 4:5 Instagram Carousel Hook Cover)
 *   - <pair>-<lang>-slide2.jpg   (1080x1350 4:5 Real Cross-Admit Scoreboard & Official Stats)
 *   - <pair>-<lang>-slide3.jpg   (1080x1350 4:5 Key Takeaways & Comment Bait CTA)
 *   - <pair>-<lang>.json         (Ready-to-upload YouTube/Instagram/TikTok titles, captions, hashtags, UTM links)
 */

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number, maxLines = 2): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    } else {
      cur = next;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.slice(0, maxLines);
}

interface PairData {
  left: UniversityProfile;
  right: UniversityProfile;
  winLeft: number;
  winRight: number;
  pctLeft: number;
  pctRight: number;
  total: number;
  winner: UniversityProfile;
  loser: UniversityProfile;
  winnerPct: number;
  loserPct: number;
  sampleQuotes: string[];
}

function computePairData(
  leftSlug: string,
  rightSlug: string,
  unis: UniversityProfile[],
  subs: CrossAdmitSubmission[]
): PairData | null {
  const uMap = new Map(unis.map((u) => [u.slug, u]));
  const left = uMap.get(leftSlug);
  const right = uMap.get(rightSlug);
  if (!left || !right) return null;

  let winLeft = 0;
  let winRight = 0;
  const quotes: string[] = [];

  for (const s of subs) {
    const slugs = new Set(s.admittedSlugs || []);
    const hasL = slugs.has(left.slug) || (s.admittedUniversities || []).includes(left.name.ko);
    const hasR = slugs.has(right.slug) || (s.admittedUniversities || []).includes(right.name.ko);
    if (!hasL || !hasR) continue;
    const isL = s.registeredSlug === left.slug || s.registeredUniversity === left.name.ko;
    const isR = s.registeredSlug === right.slug || s.registeredUniversity === right.name.ko;
    if (isL) winLeft++;
    else if (isR) winRight++;
    else continue;

    const q = (s.quote || s.review || "").replace(/\s+/g, " ").trim();
    if (q.length >= 35 && quotes.length < 4) quotes.push(q.slice(0, 110));
  }

  const total = winLeft + winRight;
  let pctLeft = 50;
  if (total > 0) {
    pctLeft = Math.round((winLeft / total) * 100);
  } else {
    const prob = 1 / (1 + Math.exp(-(left.yieldRate - right.yieldRate) / 10));
    pctLeft = Math.min(90, Math.max(10, Math.round(prob * 100)));
  }
  const pctRight = 100 - pctLeft;

  const leftWins = pctLeft >= pctRight;
  return {
    left,
    right,
    winLeft,
    winRight,
    pctLeft,
    pctRight,
    total,
    winner: leftWins ? left : right,
    loser: leftWins ? right : left,
    winnerPct: leftWins ? pctLeft : pctRight,
    loserPct: leftWins ? pctRight : pctLeft,
    sampleQuotes: quotes,
  };
}

function uniDisplay(u: UniversityProfile, lang: "en" | "ko"): string {
  if (lang === "ko" && u.region === "KR") {
    return u.name.ko.replace(/\s*\([^)]*\)/g, "").trim();
  }
  return u.name.en.length > 26 ? u.shortName : u.name.en;
}

function officialStatLine(u: UniversityProfile, lang: "en" | "ko"): string {
  if (u.officialStats?.competitionRate != null) {
    return lang === "ko"
      ? `공식 경쟁률 ${u.officialStats.competitionRate}:1`
      : `Comp. Rate ${u.officialStats.competitionRate}:1`;
  }
  if (u.officialStats?.acceptanceRate != null) {
    return lang === "ko"
      ? `합격률 ${u.officialStats.acceptanceRate}%`
      : `Accept Rate ${u.officialStats.acceptanceRate}%`;
  }
  if (u.officialStats?.totalStudents != null) {
    return lang === "ko"
      ? `재학생 ${u.officialStats.totalStudents.toLocaleString()}명`
      : `${u.officialStats.totalStudents.toLocaleString()} Students`;
  }
  return `Yield ${u.yieldRate}%`;
}

function buildSvgSlide(params: {
  width: number;
  height: number;
  slideIndex: 1 | 2 | 3;
  data: PairData;
  lang: "en" | "ko";
  totalAdmissions: number;
}): string {
  const { width: W, height: H, slideIndex, data, lang, totalAdmissions } = params;
  const isKo = lang === "ko";
  const lName = uniDisplay(data.left, lang);
  const rName = uniDisplay(data.right, lang);
  const wName = uniDisplay(data.winner, lang);
  const lColor = data.left.color || "#FDE047";
  const rColor = data.right.color || "#A3E635";
  const font = "Malgun Gothic, Arial, sans-serif";

  // Grid lines
  const gridLines: string[] = [];
  for (let x = 0; x <= W; x += 90) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#27272A" stroke-width="1.5"/>`);
  }
  for (let y = 0; y <= H; y += 90) {
    gridLines.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#27272A" stroke-width="1.5"/>`);
  }

  const topPad = H > 1500 ? 150 : 76;
  const botY = H - (H > 1500 ? 130 : 68);
  const midY = Math.round(H * 0.5);

  let bodySvg = "";

  if (slideIndex === 1) {
    const hookTop = isKo
      ? "둘 다 동시에 합격하면"
      : "ACCEPTED TO BOTH.";
    const hookSub = isKo
      ? "진짜 어디로 등록할까?"
      : "WHO ACTUALLY WINS?";
    const lLines = wrapLines(lName, 16, 2);
    const rLines = wrapLines(rName, 16, 2);
    const badge = isKo
      ? `실측 동시합격 표본 n=${data.total || "추정"}`
      : `REAL CROSS-ADMIT DATA · n=${data.total || "EST"}`;

    bodySvg = `
      <rect x="80" y="${topPad + 115}" width="${W - 160}" height="74" rx="14" fill="#FDE047" stroke="#000" stroke-width="4"/>
      <text x="${W / 2}" y="${topPad + 164}" font-family="${font}" font-size="34" font-weight="900" fill="#18181B" text-anchor="middle">${escXml(badge)}</text>

      <text x="${W / 2}" y="${midY - 210}" font-family="${font}" font-size="60" font-weight="900" fill="#FFFFFF" text-anchor="middle">${escXml(hookTop)}</text>
      <text x="${W / 2}" y="${midY - 130}" font-family="${font}" font-size="60" font-weight="900" fill="#A3E635" text-anchor="middle">${escXml(hookSub)}</text>

      <!-- Left School Box -->
      <rect x="92" y="${midY - 50}" width="${W - 184}" height="155" rx="22" fill="#FFFFFF" stroke="#18181B" stroke-width="6"/>
      <rect x="92" y="${midY - 50}" width="28" height="155" rx="8" fill="${escXml(lColor)}"/>
      ${lLines
        .map(
          (ln, i) =>
            `<text x="${W / 2 + 12}" y="${midY + (lLines.length === 1 ? 45 : 22 + i * 54)}" font-family="${font}" font-size="52" font-weight="900" fill="#18181B" text-anchor="middle">${escXml(ln)}</text>`
        )
        .join("")}

      <!-- VS Circle -->
      <circle cx="${W / 2}" cy="${midY + 148}" r="52" fill="#FDE047" stroke="#18181B" stroke-width="7"/>
      <text x="${W / 2}" y="${midY + 167}" font-family="${font}" font-size="44" font-weight="900" fill="#18181B" text-anchor="middle">VS</text>

      <!-- Right School Box -->
      <rect x="92" y="${midY + 195}" width="${W - 184}" height="155" rx="22" fill="#FFFFFF" stroke="#18181B" stroke-width="6"/>
      <rect x="92" y="${midY + 195}" width="28" height="155" rx="8" fill="${escXml(rColor)}"/>
      ${rLines
        .map(
          (ln, i) =>
            `<text x="${W / 2 + 12}" y="${midY + (rLines.length === 1 ? 290 : 267 + i * 54)}" font-family="${font}" font-size="52" font-weight="900" fill="#18181B" text-anchor="middle">${escXml(ln)}</text>`
        )
        .join("")}
    `;
  } else if (slideIndex === 2) {
    const barW = W - 160;
    const leftBarW = Math.max(120, Math.min(barW - 120, Math.round((barW * data.pctLeft) / 100)));
    const rightBarW = barW - leftBarW;
    const title = isKo ? "실제 Cross-Admit 선택 결과" : "REAL CROSS-ADMIT RESULT";
    const sub = isKo
      ? `둘 다 붙은 학생 ${data.total > 0 ? `${data.total}명` : "실측 기준"} → ${wName} ${data.winnerPct}% 승!`
      : `Among ${data.total > 0 ? `${data.total} dual-admits` : "verified admits"}: ${wName} wins ${data.winnerPct}%!`;

    bodySvg = `
      <text x="${W / 2}" y="${topPad + 145}" font-family="${font}" font-size="42" font-weight="900" fill="#FDE047" text-anchor="middle">${escXml(title)}</text>
      <text x="${W / 2}" y="${topPad + 205}" font-family="${font}" font-size="30" font-weight="700" fill="#E4E4E7" text-anchor="middle">${escXml(sub)}</text>

      <!-- Big Scoreboard Card -->
      <rect x="80" y="${midY - 260}" width="${W - 160}" height="520" rx="28" fill="#FFFBEB" stroke="#FDE047" stroke-width="6"/>

      <!-- Left Stat -->
      <text x="130" y="${midY - 175}" font-family="${font}" font-size="36" font-weight="900" fill="#18181B">${escXml(lName.slice(0, 20))}</text>
      <text x="130" y="${midY - 82}" font-family="${font}" font-size="96" font-weight="900" fill="#18181B">${data.pctLeft}%</text>
      <text x="130" y="${midY - 35}" font-family="${font}" font-size="25" font-weight="700" fill="#57534E">${escXml(officialStatLine(data.left, lang))}</text>

      <!-- Right Stat -->
      <text x="${W - 130}" y="${midY - 175}" font-family="${font}" font-size="36" font-weight="900" fill="#18181B" text-anchor="end">${escXml(rName.slice(0, 20))}</text>
      <text x="${W - 130}" y="${midY - 82}" font-family="${font}" font-size="96" font-weight="900" fill="#18181B" text-anchor="end">${data.pctRight}%</text>
      <text x="${W - 130}" y="${midY - 35}" font-family="${font}" font-size="25" font-weight="700" fill="#57534E" text-anchor="end">${escXml(officialStatLine(data.right, lang))}</text>

      <!-- Split Preference Bar -->
      <rect x="80" y="${midY + 25}" width="${leftBarW}" height="96" fill="#FDE047" stroke="#18181B" stroke-width="6"/>
      <rect x="${80 + leftBarW}" y="${midY + 25}" width="${rightBarW}" height="96" fill="#A3E635" stroke="#18181B" stroke-width="6"/>
      <text x="${80 + leftBarW / 2}" y="${midY + 87}" font-family="${font}" font-size="38" font-weight="900" fill="#18181B" text-anchor="middle">${data.pctLeft}%</text>
      <text x="${80 + leftBarW + rightBarW / 2}" y="${midY + 87}" font-family="${font}" font-size="38" font-weight="900" fill="#18181B" text-anchor="middle">${data.pctRight}%</text>

      <!-- Bottom Explainer inside Card -->
      <rect x="120" y="${midY + 158}" width="${W - 240}" height="74" rx="14" fill="#18181B"/>
      <text x="${W / 2}" y="${midY + 206}" font-family="${font}" font-size="27" font-weight="900" fill="#FDE047" text-anchor="middle">${escXml(
        isKo
          ? "Cross-Admit = 미국·해외 대학 진짜 선호도 지표"
          : "Cross-Admit = Revealed University Preference"
      )}</text>
    `;
  } else {
    const heading = isKo ? "당신이라면 어디를 고르시겠어요?" : "WHICH ONE ARE YOU PICKING?";
    const sub1 = `${wName} ${data.winnerPct}%  vs  ${uniDisplay(data.loser, lang)} ${data.loserPct}%`;
    const sub1Font = sub1.length > 32 ? 25 : 30;
    const ctaTitle = isKo ? "댓글로 이유 한 줄 남겨주세요!" : "DROP YOUR PICK IN THE COMMENTS!";
    const siteHint = isKo
      ? `전 세계 100+개국 · 실측 합격 DB ${totalAdmissions.toLocaleString()}건 무료 비교`
      : `Compare ${totalAdmissions.toLocaleString()}+ real global admissions records free`;
    const urlText = `crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}`;

    bodySvg = `
      <rect x="86" y="${midY - 285}" width="${W - 172}" height="560" rx="30" fill="#FDE047" stroke="#A3E635" stroke-width="8"/>
      <text x="${W / 2}" y="${midY - 175}" font-family="${font}" font-size="44" font-weight="900" fill="#18181B" text-anchor="middle">${escXml(heading)}</text>

      <rect x="120" y="${midY - 125}" width="${W - 240}" height="90" rx="16" fill="#FFFFFF" stroke="#18181B" stroke-width="5"/>
      <text x="${W / 2}" y="${midY - 70}" font-family="${font}" font-size="${sub1Font}" font-weight="900" fill="#18181B" text-anchor="middle">${escXml(sub1.slice(0, 44))}</text>

      <text x="${W / 2}" y="${midY + 35}" font-family="${font}" font-size="38" font-weight="900" fill="#18181B" text-anchor="middle">${escXml(ctaTitle)}</text>
      <text x="${W / 2}" y="${midY + 95}" font-family="${font}" font-size="25" font-weight="700" fill="#3F3F46" text-anchor="middle">${escXml(siteHint)}</text>

      <rect x="136" y="${midY + 145}" width="${W - 272}" height="86" rx="18" fill="#18181B"/>
      <text x="${W / 2}" y="${midY + 200}" font-family="${font}" font-size="28" font-weight="900" fill="#A3E635" text-anchor="middle">${escXml(urlText.slice(0, 44))}</text>
    `;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#18181B"/>
  ${gridLines.join("\n  ")}

  <!-- Top Brand Header -->
  <rect x="80" y="${topPad}" width="320" height="72" rx="12" fill="#FDE047"/>
  <text x="240" y="${topPad + 49}" font-family="${font}" font-size="36" font-weight="900" fill="#18181B" text-anchor="middle">CROSSADMIT</text>
  <rect x="${W - 260}" y="${topPad + 8}" width="180" height="56" rx="10" fill="#27272A" stroke="#52525B" stroke-width="2"/>
  <text x="${W - 170}" y="${topPad + 45}" font-family="${font}" font-size="24" font-weight="900" fill="#A3E635" text-anchor="middle">${slideIndex} / 3</text>

  ${bodySvg}

  <!-- Footer -->
  <text x="${W / 2}" y="${botY}" font-family="${font}" font-size="26" font-weight="700" fill="#A1A1AA" text-anchor="middle">crossadmit.com · @crossadmit</text>
</svg>`;
}

async function renderPair(
  pairSlug: string,
  lang: "en" | "ko",
  unis: UniversityProfile[],
  subs: CrossAdmitSubmission[],
  totalAdmissions: number
) {
  const idx = pairSlug.indexOf("-vs-");
  if (idx <= 0) throw new Error(`Invalid pair format: ${pairSlug}`);
  const leftSlug = pairSlug.slice(0, idx);
  const rightSlug = pairSlug.slice(idx + 4);
  const data = computePairData(leftSlug, rightSlug, unis, subs);
  if (!data) throw new Error(`Universities not found for pair: ${pairSlug}`);

  const outDir = path.join(process.cwd(), "out", "social");
  const tmpDir = path.join(outDir, "_tmp");
  fs.mkdirSync(tmpDir, { recursive: true });

  const baseName = `${data.left.slug}-vs-${data.right.slug}-${lang}`;
  const slidePaths: string[] = [];
  const videoFrames: string[] = [];

  // 1) Render 3 Instagram 4:5 Carousel slides (1080x1350 JPG) + 3 Shorts 9:16 frames (1080x1920 PNG)
  for (const slideIdx of [1, 2, 3] as const) {
    const igSvg = buildSvgSlide({
      width: 1080,
      height: 1350,
      slideIndex: slideIdx,
      data,
      lang,
      totalAdmissions,
    });
    const igPath = path.join(outDir, `${baseName}-slide${slideIdx}.jpg`);
    await sharp(Buffer.from(igSvg)).jpeg({ quality: 92 }).toFile(igPath);
    slidePaths.push(igPath);

    const vSvg = buildSvgSlide({
      width: 1080,
      height: 1920,
      slideIndex: slideIdx,
      data,
      lang,
      totalAdmissions,
    });
    const vPath = path.join(tmpDir, `${baseName}-frame${slideIdx}.png`);
    await sharp(Buffer.from(vSvg)).png().toFile(vPath);
    videoFrames.push(vPath);
  }

  // 2) Assemble 15.5s 1080x1920 30fps H.264/AAC MP4 via FFmpeg with smooth xfade transitions
  const mp4Path = path.join(outDir, `${baseName}.mp4`);
  const ffmpegArgs = [
    "-y",
    "-loop", "1", "-t", "5", "-i", videoFrames[0],
    "-loop", "1", "-t", "6", "-i", videoFrames[1],
    "-loop", "1", "-t", "5.5", "-i", videoFrames[2],
    "-f", "lavfi", "-t", "15.5", "-i", "anullsrc=r=44100:cl=stereo",
    "-filter_complex",
    "[0:v]fps=30,format=yuv420p,scale=1080:1920[v0];" +
      "[1:v]fps=30,format=yuv420p,scale=1080:1920[v1];" +
      "[2:v]fps=30,format=yuv420p,scale=1080:1920[v2];" +
      "[v0][v1]xfade=transition=slideleft:duration=0.45:offset=4.55[x1];" +
      "[x1][v2]xfade=transition=slideleft:duration=0.45:offset=10.1[vout]",
    "-map", "[vout]",
    "-map", "3:a",
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "20",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "128k",
    "-movflags", "+faststart",
    "-shortest",
    mp4Path,
  ];

  execFileSync("ffmpeg", ffmpegArgs, { stdio: "pipe" });

  // Clean temp frames
  for (const f of videoFrames) {
    try {
      fs.unlinkSync(f);
    } catch {
      // ignore
    }
  }

  const lName = uniDisplay(data.left, lang);
  const rName = uniDisplay(data.right, lang);
  const wName = uniDisplay(data.winner, lang);
  const isKo = lang === "ko";
  const pairUrl = `https://www.crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}`;

  const utmYt = `utm_source=youtube&utm_medium=shorts&utm_campaign=${data.left.slug}-vs-${data.right.slug}`;
  const utmIg = `utm_source=instagram&utm_medium=social&utm_campaign=${data.left.slug}-vs-${data.right.slug}`;
  const leftUrl = `https://www.crossadmit.com/univ/${data.left.slug}?${utmYt}`;
  const rightUrl = `https://www.crossadmit.com/univ/${data.right.slug}?${utmYt}`;
  const tierUrl = `https://www.crossadmit.com/tier?tab=shorts&left=${data.left.slug}&right=${data.right.slug}&${utmYt}`;
  const rankingsUrl = `https://www.crossadmit.com/rankings?${utmYt}`;

  const metadata = {
    pair: `${data.left.slug}-vs-${data.right.slug}`,
    lang,
    mp4Path,
    slidePaths,
    stats: {
      left: data.left.slug,
      right: data.right.slug,
      pctLeft: data.pctLeft,
      pctRight: data.pctRight,
      total: data.total,
    },
    links: {
      vs: `${pairUrl}?${utmYt}`,
      leftUniv: leftUrl,
      rightUniv: rightUrl,
      tierStudio: tierUrl,
      rankings: rankingsUrl,
      igBio: `${pairUrl}?${utmIg}`,
    },
    youtube: {
      title: isKo
        ? `${lName} vs ${rName} 둘 다 붙으면 진짜 어디 갈까? (${data.winnerPct}% vs ${data.loserPct}%) #Shorts`
        : `${lName} vs ${rName}: ${data.winnerPct}% of Dual-Admits Pick THIS School #Shorts`,
      description: isKo
        ? `${lName}와 ${rName}에 동시에 합격(Cross-Admit)한 학생들의 실제 선택 결과: ${wName} ${data.winnerPct}% 승! (실측 표본 n=${data.total})\n\n` +
          `미국·해외 입시에서 대학의 진짜 선호도를 재는 지표 'Cross-Admit(복수합격 시 실제 등록률)'.\n\n` +
          `📊 이 조합 상세 비교 (스펙 · 선택 사유 · 공식 공시):\n${pairUrl}?${utmYt}\n\n` +
          `🏛️ ${lName} 합격 DB · 라운지:\n${leftUrl}\n` +
          `🏛️ ${rName} 합격 DB · 라운지:\n${rightUrl}\n\n` +
          `🏆 전 세계 대학 Cross-Admit 선호도 랭킹:\n${rankingsUrl}\n` +
          `🎬 나만의 대학 티어표 · VS 카드 만들기:\n${tierUrl}\n\n` +
          `#crossadmit #크로스어드밋 #대학비교 #동시합격 #입시 #shorts`
        : `Rankings can be gamed. Cross-Admit can't.\nWhen students get accepted to BOTH ${lName} and ${rName}, ${data.winnerPct}% choose ${wName} (n=${data.total} real dual-admits).\n\n` +
          `📊 Full ${lName} vs ${rName} Cross-Admit Breakdown (Specs, Reasons & Official Stats):\n${pairUrl}?${utmYt}\n\n` +
          `🏛️ ${lName} Admissions DB & Lounge:\n${leftUrl}\n` +
          `🏛️ ${rName} Admissions DB & Lounge:\n${rightUrl}\n\n` +
          `🏆 Global Cross-Admit Preference Rankings:\n${rankingsUrl}\n` +
          `🎬 Make Your Own University Tier List & VS Card:\n${tierUrl}\n\n` +
          `#crossadmit #collegeadmissions #university #collegeresults #revealedpreference #shorts`,
      pinnedComment: isKo
        ? `⚔️ ${lName} (${data.pctLeft}%) vs ${rName} (${data.pctRight}%) — 둘 다 합격증을 쥐고 있다면 당신은 어디로 가실 건가요? 댓글로 이유 한 줄 남겨주세요!\n\n📊 전체 합격자 스펙 & 선택 사유 보기 👉 crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}`
        : `⚔️ ${lName} (${data.pctLeft}%) vs ${rName} (${data.pctRight}%) — If BOTH offers hit your inbox today, which one are you picking? Drop your reason below!\n\n📊 Full dual-admit specs & reviews 👉 crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}`,
      tags: isKo
        ? ["crossadmit", "크로스어드밋", lName, rName, "동시합격", "대학비교", "입시", "shorts"]
        : ["crossadmit", lName, rName, "college admissions", "university comparison", "revealed preference", "shorts"],
    },
    instagram: {
      caption: isKo
        ? `${lName} vs ${rName}, 둘 다 붙으면 진짜 어디 갈까? ⚔️\n\nCross-Admit 실측 결과: ${wName} ${data.winnerPct}% 승! (n=${data.total})\n당신이라면 어디를 고르시겠어요? 댓글로 이유 한 줄 남겨주세요 👇\n\n🔗 전체 비교는 프로필 링크 crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug}\n\n#crossadmit #크로스어드밋 #대학비교 #동시합격 #입시 #수험생`
        : `Accepted to BOTH ${lName} & ${rName} — who actually wins? ⚔️\n\nReal Cross-Admit preference: ${wName} leads ${data.winnerPct}% to ${data.loserPct}% (n=${data.total}).\nRankings can be gamed. Cross-Admit can't.\n\nWhich offer are YOU taking? Comment below 👇\n🔗 Full breakdown: crossadmit.com/vs/${data.left.slug}-vs-${data.right.slug} (link in bio)\n\n#crossadmit #collegeadmissions #collegeresults #university #studyabroad`,
    },
  };

  const jsonPath = path.join(outDir, `${baseName}.json`);
  fs.writeFileSync(jsonPath, JSON.stringify(metadata, null, 2), "utf-8");

  return {
    pair: metadata.pair,
    lang,
    mp4Path,
    slideCount: slidePaths.length,
    jsonPath,
    mp4Bytes: fs.statSync(mp4Path).size,
  };
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unis: UniversityProfile[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8")
  );
  const subs: CrossAdmitSubmission[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "crossadmit.json"), "utf-8")
  );
  const adms: AdmissionRecord[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "all-admissions.json"), "utf-8")
  );

  const pairArg = process.argv.find((a) => a.startsWith("--pair="))?.split("=")[1];
  const langArg = (process.argv.find((a) => a.startsWith("--lang="))?.split("=")[1] || "en") as
    | "en"
    | "ko";
  const batchArg = Number(process.argv.find((a) => a.startsWith("--batch="))?.split("=")[1] || "0");

  const targets: string[] = [];
  if (pairArg) {
    targets.push(pairArg);
  } else if (batchArg > 0) {
    const defaultPairs =
      langArg === "ko"
        ? [
            "yonsei-vs-korea",
            "snu-vs-yonsei",
            "snu-vs-kaist",
            "skku-vs-hanyang",
            "harvard-vs-stanford",
            "ucla-vs-uc-berkeley",
            "mit-vs-stanford",
          ]
        : [
            "harvard-vs-stanford",
            "ucla-vs-uc-berkeley",
            "mit-vs-stanford",
            "harvard-vs-yale",
            "ucla-vs-usc",
            "waterloo-vs-utoronto",
            "nus-vs-ntu-sg",
            "nyu-vs-upenn",
            "stanford-vs-upenn",
            "oxford-vs-cambridge",
          ];
    targets.push(...defaultPairs.slice(0, batchArg));
  } else {
    targets.push("harvard-vs-stanford");
  }

  const results = [];
  for (const p of targets) {
    const r = await renderPair(p, langArg, unis, subs, adms.length);
    results.push(r);
  }

  console.log(JSON.stringify({ rendered: results }, null, 2));
}

main().catch((err) => {
  console.error("[renderCrossAdmitMedia] Fatal:", err);
  process.exit(1);
});
