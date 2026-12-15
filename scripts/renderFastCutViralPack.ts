/**
 * CrossAdmit Fast-Cut Real-Photography Video Pack (v2 — High-Velocity Pacing)
 *
 * Designed specifically for tight, zero-drag Korean YouTube/Shorts retention:
 *  - ZERO fade-to-black dips between beats (crisp hard jump cuts every 2.8–5.0s!)
 *  - Tight breath padding (0.03s Shorts / 0.05s Long-Form — zero dead air!)
 *  - Fast energetic neural Korean voices (+22% Shorts / +17% Long-Form, dual-voice!)
 *  - 100% shake-free sub-pixel cubic `perspective` camera motion on REAL campus photos
 *  - Big bold broadcast subtitles (58px vertical / 54px horizontal) & large data/quote cards
 *  - Subtle 112 BPM rhythmic documentary pulse bed for forward momentum
 *
 * Outputs to out/viral-fastcut/ (leaves out/viral-realphoto/ untouched!):
 *  1. fast-01-short-skku-vs-hanyang-ko.mp4     (9:16, ~35s, 11 snappy cuts)
 *  2. fast-02-short-yonsei-vs-korea-ko.mp4     (9:16, ~36s, 11 snappy cuts)
 *  3. fast-03-longform-2026-survival-16x9.mp4  (16:9, ~5m20s+, 62 rapid-fire cuts)
 *
 * Usage:
 *   npx tsx scripts/renderFastCutViralPack.ts --only=short1
 *   npx tsx scripts/renderFastCutViralPack.ts --only=short2
 *   npx tsx scripts/renderFastCutViralPack.ts --only=longform
 */

import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync } from "child_process";
import sharp from "sharp";

const EDGE_TTS = "C:\\Users\\p\\AppData\\Local\\Programs\\Python\\Python312\\Scripts\\edge-tts.exe";
const FONT = "Malgun Gothic, Apple SD Gothic Neo, Noto Sans KR, sans-serif";
const PHOTO_DIR = path.join(process.cwd(), "out", "real-photo-cache");
const OUT_DIR = path.join(process.cwd(), "out", "viral-fastcut");

type MotionKind = "zoom-in" | "zoom-out" | "pan-right" | "pan-left";

interface DataOverlay {
  kicker: string;
  leftName: string;
  leftPct: number;
  leftColor: string;
  leftLogo?: string;
  rightName: string;
  rightPct: number;
  rightColor: string;
  rightLogo?: string;
  sampleNote: string;
}

interface QuoteCard {
  sourceLabel: string;
  sourceTone: "eta" | "dc";
  headline: string;
  body: string;
}

interface BulletBox {
  title: string;
  items: string[];
}

interface BeatSpec {
  id: string;
  chapter?: string;
  location: string;
  photoSlug: string;
  photoIdx?: number;
  splitRightSlug?: string;
  splitRightIdx?: number;
  splitLeftLabel?: string;
  splitRightLabel?: string;
  motion: MotionKind;
  voice?: "male" | "female";
  rate?: string;
  narration: string;
  subtitle: string;
  bigTitle?: string;
  bigSub?: string;
  dataCard?: DataOverlay;
  quoteCard?: QuoteCard;
  bulletBox?: BulletBox;
  ctaUrl?: string;
}

interface VideoProject {
  key: "short1" | "short2" | "longform";
  filename: string;
  aspect: "9:16" | "16:9";
  defaultRate: string;
  padSec: number;
  beats: BeatSpec[];
  thumbSlugLeft: string;
  thumbSlugRight: string;
  thumbTopBadge: string;
  thumbHeadline1: string;
  thumbHeadline2: string;
  thumbSub: string;
  youtube: {
    title: string;
    description: string;
    tags: string[];
    pinnedComment: string;
  };
  instagram?: {
    caption: string;
  };
}

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapKorean(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (test.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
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
  return Math.max(0.6, parseFloat(out) || 3.0);
}

function synthesizeEdgeTts(text: string, voice: "male" | "female", rate: string, outMp3: string): number {
  const voiceName = voice === "female" ? "ko-KR-SunHiNeural" : "ko-KR-InJoonNeural";
  execFileSync(
    EDGE_TTS,
    ["--voice", voiceName, `--rate=${rate}`, "--text", text, "--write-media", outMp3],
    { stdio: "pipe" }
  );
  return probeDurationSec(outMp3);
}

let cachedManifest: Record<string, Array<{ file: string; width: number; height: number; caption: string }>> | null =
  null;

function getPhotoPath(slug: string, idx1 = 1): string {
  if (!cachedManifest) {
    cachedManifest = JSON.parse(fs.readFileSync(path.join(PHOTO_DIR, "manifest.json"), "utf8"));
  }
  const list = cachedManifest?.[slug];
  if (list && list.length > 0) {
    const picked = list[(Math.max(1, idx1) - 1) % list.length];
    if (fs.existsSync(picked.file)) return picked.file;
  }
  const fallback = cachedManifest?.snu?.[0]?.file;
  if (fallback && fs.existsSync(fallback)) return fallback;
  throw new Error(`No cached real photo found for ${slug}`);
}

const logoCache = new Map<string, string | null>();
async function loadLogoUri(slug?: string): Promise<string | null> {
  if (!slug) return null;
  if (logoCache.has(slug)) return logoCache.get(slug)!;
  for (const ext of [".png", ".jpg", ".jpeg", ".webp"]) {
    const p = path.join(process.cwd(), "public", "logos", `${slug}${ext}`);
    if (fs.existsSync(p)) {
      try {
        const png = await sharp(p)
          .resize(140, 140, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
          .png()
          .toBuffer();
        const uri = `data:image/png;base64,${png.toString("base64")}`;
        logoCache.set(slug, uri);
        return uri;
      } catch {
        continue;
      }
    }
  }
  logoCache.set(slug, null);
  return null;
}

async function prepareBeatBaseImage(beat: BeatSpec, W: number, H: number, outPath: string): Promise<void> {
  const leftFile = getPhotoPath(beat.photoSlug, beat.photoIdx || 1);
  if (!beat.splitRightSlug) {
    await sharp(leftFile)
      .resize(W, H, { fit: "cover", position: "attention" })
      .modulate({ brightness: 0.92, saturation: 1.07 })
      .jpeg({ quality: 92 })
      .toFile(outPath);
    return;
  }

  const rightFile = getPhotoPath(beat.splitRightSlug, beat.splitRightIdx || 1);
  if (W > H) {
    const halfW = Math.floor(W / 2);
    const [leftBuf, rightBuf] = await Promise.all([
      sharp(leftFile).resize(halfW, H, { fit: "cover", position: "attention" }).toBuffer(),
      sharp(rightFile).resize(W - halfW, H, { fit: "cover", position: "attention" }).toBuffer(),
    ]);
    const dividerSvg = Buffer.from(
      `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect x="${halfW - 3}" y="0" width="6" height="${H}" fill="#FFFFFF"/></svg>`
    );
    await sharp({ create: { width: W, height: H, channels: 3, background: { r: 16, g: 16, b: 18 } } })
      .composite([
        { input: leftBuf, left: 0, top: 0 },
        { input: rightBuf, left: halfW, top: 0 },
        { input: dividerSvg, left: 0, top: 0 },
      ])
      .modulate({ brightness: 0.91, saturation: 1.06 })
      .jpeg({ quality: 92 })
      .toFile(outPath);
  } else {
    const halfH = Math.floor(H / 2);
    const [topBuf, botBuf] = await Promise.all([
      sharp(leftFile).resize(W, halfH, { fit: "cover", position: "attention" }).toBuffer(),
      sharp(rightFile).resize(W, H - halfH, { fit: "cover", position: "attention" }).toBuffer(),
    ]);
    const dividerSvg = Buffer.from(
      `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="${halfH - 3}" width="${W}" height="6" fill="#FFFFFF"/></svg>`
    );
    await sharp({ create: { width: W, height: H, channels: 3, background: { r: 16, g: 16, b: 18 } } })
      .composite([
        { input: topBuf, left: 0, top: 0 },
        { input: botBuf, left: 0, top: halfH },
        { input: dividerSvg, left: 0, top: 0 },
      ])
      .modulate({ brightness: 0.91, saturation: 1.06 })
      .jpeg({ quality: 92 })
      .toFile(outPath);
  }
}

async function renderBeatOverlayPng(beat: BeatSpec, W: number, H: number, outPng: string): Promise<void> {
  const isVertical = H > W;
  const leftLogo = beat.dataCard ? await loadLogoUri(beat.dataCard.leftLogo) : null;
  const rightLogo = beat.dataCard ? await loadLogoUri(beat.dataCard.rightLogo) : null;

  const parts: string[] = [];

  parts.push(`
    <defs>
      <linearGradient id="topScrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.68"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="botScrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
        <stop offset="48%" stop-color="#000000" stop-opacity="0.64"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.90"/>
      </linearGradient>
      <filter id="softShadow" x="-10%" y="-10%" width="120%" height="125%">
        <feDropShadow dx="0" dy="8" stdDeviation="14" flood-color="#000000" flood-opacity="0.44"/>
      </filter>
    </defs>
    <rect x="0" y="0" width="${W}" height="${isVertical ? 290 : 195}" fill="url(#topScrim)"/>
    <rect x="0" y="${H - (isVertical ? 640 : 370)}" width="${W}" height="${isVertical ? 640 : 370}" fill="url(#botScrim)"/>
  `);

  // Top-left location pill + top-right chapter pill
  const locFont = isVertical ? 31 : 28;
  const locW = Math.min(W - 80, Math.max(300, Math.round(beat.location.length * (locFont * 0.88) + 84)));
  const locX = isVertical ? 40 : 48;
  const locY = isVertical ? 70 : 34;
  const locH = isVertical ? 64 : 56;
  parts.push(`
    <g>
      <rect x="${locX}" y="${locY}" width="${locW}" height="${locH}" rx="12" fill="rgba(15,15,18,0.82)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
      <circle cx="${locX + 30}" cy="${locY + Math.round(locH / 2)}" r="${isVertical ? 8 : 7}" fill="#FDE047"/>
      <text x="${locX + 52}" y="${locY + Math.round(locH * 0.67)}" font-family="${FONT}" font-size="${locFont}" font-weight="900" fill="#FFFFFF">${escXml(beat.location)}</text>
    </g>
  `);

  if (beat.chapter) {
    const chFont = isVertical ? 29 : 28;
    const chW = Math.min(720, Math.max(300, Math.round(beat.chapter.length * (chFont * 0.85) + 56)));
    const chX = W - chW - (isVertical ? 40 : 48);
    parts.push(`
      <g>
        <rect x="${chX}" y="${locY}" width="${chW}" height="${locH}" rx="12" fill="#FDE047"/>
        <text x="${chX + Math.round(chW / 2)}" y="${locY + Math.round(locH * 0.68)}" text-anchor="middle" font-family="${FONT}" font-size="${chFont}" font-weight="900" fill="#111111">${escXml(beat.chapter)}</text>
      </g>
    `);
  } else {
    parts.push(`
      <text x="${W - (isVertical ? 40 : 48)}" y="${locY + Math.round(locH * 0.68)}" text-anchor="end" font-family="${FONT}" font-size="${isVertical ? 29 : 26}" font-weight="900" fill="rgba(255,255,255,0.9)">CROSSADMIT.COM</text>
    `);
  }

  // Split labels
  if (beat.splitRightSlug && beat.splitLeftLabel && beat.splitRightLabel) {
    if (isVertical) {
      parts.push(`
        <rect x="40" y="158" width="400" height="62" rx="10" fill="rgba(17,17,17,0.86)"/>
        <text x="240" y="201" text-anchor="middle" font-family="${FONT}" font-size="35" font-weight="900" fill="#FFFFFF">${escXml(beat.splitLeftLabel)}</text>
        <rect x="40" y="${Math.round(H / 2) + 28}" width="400" height="62" rx="10" fill="rgba(17,17,17,0.86)"/>
        <text x="240" y="${Math.round(H / 2) + 71}" text-anchor="middle" font-family="${FONT}" font-size="35" font-weight="900" fill="#FFFFFF">${escXml(beat.splitRightLabel)}</text>
      `);
    } else {
      parts.push(`
        <rect x="48" y="106" width="380" height="58" rx="10" fill="rgba(17,17,17,0.86)"/>
        <text x="238" y="146" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="900" fill="#FFFFFF">${escXml(beat.splitLeftLabel)}</text>
        <rect x="${W - 428}" y="106" width="380" height="58" rx="10" fill="rgba(17,17,17,0.86)"/>
        <text x="${W - 238}" y="146" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="900" fill="#FFFFFF">${escXml(beat.splitRightLabel)}</text>
      `);
    }
  }

  // Big editorial title card
  if (beat.bigTitle) {
    const titleLines = wrapKorean(beat.bigTitle, isVertical ? 12 : 20);
    const subLines = beat.bigSub ? wrapKorean(beat.bigSub, isVertical ? 18 : 32) : [];
    const tFont = isVertical ? 68 : 66;
    const tLineH = isVertical ? 88 : 84;
    const sFont = isVertical ? 38 : 36;
    const sLineH = isVertical ? 52 : 48;
    const boxW = isVertical ? W - 72 : 1420;
    const boxH = 92 + titleLines.length * tLineH + subLines.length * sLineH;
    const boxX = Math.round((W - boxW) / 2);
    const boxY = isVertical ? 500 : 230;
    parts.push(`
      <g filter="url(#softShadow)">
        <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="20" fill="rgba(15,15,18,0.86)" stroke="rgba(255,255,255,0.28)" stroke-width="2.5"/>
        <rect x="${boxX}" y="${boxY}" width="14" height="${boxH}" rx="5" fill="#FDE047"/>
        ${titleLines
          .map(
            (ln, i) =>
              `<text x="${boxX + 48}" y="${boxY + 86 + i * tLineH}" font-family="${FONT}" font-size="${tFont}" font-weight="900" fill="#FFFFFF">${escXml(ln)}</text>`
          )
          .join("")}
        ${subLines
          .map(
            (ln, i) =>
              `<text x="${boxX + 48}" y="${boxY + 102 + titleLines.length * tLineH + i * sLineH}" font-family="${FONT}" font-size="${sFont}" font-weight="800" fill="#FDE047">${escXml(ln)}</text>`
          )
          .join("")}
      </g>
    `);
  }

  // Broadcast Data Infographic Card
  if (beat.dataCard) {
    const d = beat.dataCard;
    const cardW = isVertical ? W - 64 : 1260;
    const cardH = isVertical ? 500 : 410;
    const cardX = Math.round((W - cardW) / 2);
    const cardY = isVertical ? 600 : 300;
    const barW = cardW - 88;
    const leftBarW = Math.max(120, Math.round((barW * d.leftPct) / 100));
    const rightBarW = barW - leftBarW;
    const logoSize = isVertical ? 88 : 92;
    parts.push(`
      <g filter="url(#softShadow)">
        <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="20" fill="rgba(255,255,255,0.97)" stroke="#18181B" stroke-width="4"/>
        <rect x="${cardX + 40}" y="${cardY + 30}" width="${Math.min(cardW - 80, Math.round(d.kicker.length * 24 + 54))}" height="48" rx="10" fill="#18181B"/>
        <text x="${cardX + 64}" y="${cardY + 63}" font-family="${FONT}" font-size="26" font-weight="900" fill="#FDE047">${escXml(d.kicker)}</text>
        ${leftLogo ? `<image href="${leftLogo}" x="${cardX + 40}" y="${cardY + 104}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>` : ""}
        <text x="${cardX + (leftLogo ? 40 + logoSize + 18 : 44)}" y="${cardY + 148}" font-family="${FONT}" font-size="42" font-weight="900" fill="#111111">${escXml(d.leftName)}</text>
        <text x="${cardX + (leftLogo ? 40 + logoSize + 18 : 44)}" y="${cardY + 214}" font-family="${FONT}" font-size="64" font-weight="900" fill="${d.leftColor}">${d.leftPct}%</text>
        ${rightLogo ? `<image href="${rightLogo}" x="${cardX + cardW - 40 - logoSize}" y="${cardY + 104}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>` : ""}
        <text x="${cardX + cardW - (rightLogo ? 40 + logoSize + 18 : 44)}" y="${cardY + 148}" text-anchor="end" font-family="${FONT}" font-size="42" font-weight="900" fill="#111111">${escXml(d.rightName)}</text>
        <text x="${cardX + cardW - (rightLogo ? 40 + logoSize + 18 : 44)}" y="${cardY + 214}" text-anchor="end" font-family="${FONT}" font-size="64" font-weight="900" fill="${d.rightColor}">${d.rightPct}%</text>
        <rect x="${cardX + 44}" y="${cardY + (isVertical ? 268 : 244)}" width="${barW}" height="${isVertical ? 76 : 68}" rx="14" fill="#E4E4E7"/>
        <rect x="${cardX + 44}" y="${cardY + (isVertical ? 268 : 244)}" width="${leftBarW}" height="${isVertical ? 76 : 68}" rx="12" fill="${d.leftColor}"/>
        <rect x="${cardX + 44 + leftBarW}" y="${cardY + (isVertical ? 268 : 244)}" width="${rightBarW}" height="${isVertical ? 76 : 68}" rx="12" fill="${d.rightColor}"/>
        <rect x="${cardX + 44 + leftBarW - 3}" y="${cardY + (isVertical ? 268 : 244)}" width="6" height="${isVertical ? 76 : 68}" fill="#FFFFFF"/>
        <text x="${cardX + 44}" y="${cardY + cardH - 36}" font-family="${FONT}" font-size="28" font-weight="800" fill="#3F3F46">${escXml(d.sampleNote)}</text>
      </g>
    `);
  }

  // Everytime / DC Quote Card
  if (beat.quoteCard) {
    const q = beat.quoteCard;
    const accent = q.sourceTone === "eta" ? "#C62917" : "#293A80";
    const bodyLines = wrapKorean(q.body, isVertical ? 18 : 28);
    const bFont = isVertical ? 36 : 34;
    const bLineH = isVertical ? 54 : 50;
    const cardW = isVertical ? W - 64 : 1240;
    const cardH = 186 + bodyLines.length * bLineH;
    const cardX = Math.round((W - cardW) / 2);
    const cardY = isVertical ? 580 : 290;
    parts.push(`
      <g filter="url(#softShadow)">
        <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="18" fill="rgba(255,255,255,0.97)" stroke="#D4D4D8" stroke-width="2.5"/>
        <rect x="${cardX}" y="${cardY}" width="${cardW}" height="64" rx="16" fill="${accent}"/>
        <text x="${cardX + 34}" y="${cardY + 43}" font-family="${FONT}" font-size="28" font-weight="900" fill="#FFFFFF">${escXml(q.sourceLabel)}</text>
        <text x="${cardX + 36}" y="${cardY + 124}" font-family="${FONT}" font-size="${isVertical ? 42 : 40}" font-weight="900" fill="#111111">${escXml(q.headline)}</text>
        ${bodyLines
          .map(
            (ln, i) =>
              `<text x="${cardX + 36}" y="${cardY + 180 + i * bLineH}" font-family="${FONT}" font-size="${bFont}" font-weight="700" fill="#27272A">${escXml(ln)}</text>`
          )
          .join("")}
      </g>
    `);
  }

  // Summary Bullet Card
  if (beat.bulletBox) {
    const b = beat.bulletBox;
    const cardW = isVertical ? W - 64 : 1420;
    const iFont = isVertical ? 36 : 38;
    const iLineH = isVertical ? 82 : 76;
    const cardH = 148 + b.items.length * iLineH;
    const cardX = Math.round((W - cardW) / 2);
    const cardY = isVertical ? 500 : 230;
    parts.push(`
      <g filter="url(#softShadow)">
        <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="20" fill="rgba(15,15,18,0.90)" stroke="#FDE047" stroke-width="3.5"/>
        <text x="${cardX + 48}" y="${cardY + 82}" font-family="${FONT}" font-size="${isVertical ? 46 : 48}" font-weight="900" fill="#FDE047">${escXml(b.title)}</text>
        ${b.items
          .map(
            (it, i) =>
              `<text x="${cardX + 48}" y="${cardY + 158 + i * iLineH}" font-family="${FONT}" font-size="${iFont}" font-weight="900" fill="#FFFFFF">${escXml(it)}</text>`
          )
          .join("")}
      </g>
    `);
  }

  // URL CTA Pill
  if (beat.ctaUrl) {
    const urlW = Math.min(W - 64, Math.round(beat.ctaUrl.length * 22 + 90));
    const urlY = isVertical ? H - 510 : H - 285;
    parts.push(`
      <g filter="url(#softShadow)">
        <rect x="${Math.round((W - urlW) / 2)}" y="${urlY}" width="${urlW}" height="70" rx="14" fill="#FDE047" stroke="#111111" stroke-width="3.5"/>
        <text x="${Math.round(W / 2)}" y="${urlY + 47}" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="900" fill="#111111">${escXml(beat.ctaUrl)}</text>
      </g>
    `);
  }

  // HUGE Bold Lower-Third Subtitles
  const subLines = wrapKorean(beat.subtitle, isVertical ? 14 : 25).slice(0, 3);
  const subFont = isVertical ? 58 : 54;
  const subLineH = isVertical ? 76 : 70;
  const pillPadV = 24;
  const pillH = subLines.length * subLineH + pillPadV * 2;
  const pillBottomY = isVertical ? H - 220 : H - 48;
  const pillY = pillBottomY - pillH;
  const subFirstBaseline = pillY + pillPadV + Math.round(subFont * 0.94);

  const maxLineLen = Math.max(...subLines.map((l) => l.length));
  const pillW = Math.min(W - 48, Math.max(520, Math.round(maxLineLen * (subFont * 0.96) + 76)));

  parts.push(`
    <g filter="url(#softShadow)">
      <rect x="${Math.round((W - pillW) / 2)}" y="${Math.round(pillY)}" width="${pillW}" height="${pillH}" rx="18" fill="rgba(10,10,14,0.85)" stroke="rgba(255,255,255,0.20)" stroke-width="2"/>
      ${subLines
        .map(
          (ln, i) =>
            `<text x="${Math.round(W / 2)}" y="${Math.round(subFirstBaseline + i * subLineH)}" text-anchor="middle" font-family="${FONT}" font-size="${subFont}" font-weight="900" fill="#FFFFFF" stroke="#000000" stroke-width="4" paint-order="stroke">${escXml(ln)}</text>`
        )
        .join("")}
    </g>
  `);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("\n")}</svg>`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 3 }).toFile(outPng);
}

/**
 * Renders one ultra-snappy fast-cut beat:
 * 1. Premiere-Pro style `silenceremove` strips sluggish TTS pauses so speech pops!
 * 2. Any beat > 3.8s automatically hard-cuts to a 2nd real campus photo angle at midpoint
 *    so the screen changes every ~2.5–3.5s (zero dragging, true viral Shorts/YouTube rhythm!).
 * 3. Silky-smooth sub-pixel cubic `perspective` motion (zero shake!).
 */
async function renderBeatClip(
  beat: BeatSpec,
  W: number,
  H: number,
  defaultRate: string,
  padSec: number,
  isFirst: boolean,
  isLast: boolean,
  tmpDir: string,
  idx: number
): Promise<{ mp4: string; duration: number; visualCuts: number }> {
  const fps = 24;
  const tag = String(idx).padStart(3, "0");
  const rawMp3 = path.join(tmpDir, `beat_${tag}_raw.mp3`);
  const tightWav = path.join(tmpDir, `beat_${tag}_tight.wav`);
  const baseJpg1 = path.join(tmpDir, `beat_${tag}_base1.jpg`);
  const baseJpg2 = path.join(tmpDir, `beat_${tag}_base2.jpg`);
  const overlayPng = path.join(tmpDir, `beat_${tag}_ov.png`);
  const clipMp4 = path.join(tmpDir, `beat_${tag}.mp4`);

  synthesizeEdgeTts(
    beat.narration,
    beat.voice || "male",
    beat.rate || defaultRate,
    rawMp3
  );

  // Strip dead TTS breath gaps + tight pitch-preserving boost (1.10x) -> crisp YouTube jump-cut cadence!
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      rawMp3,
      "-af",
      "silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB:stop_periods=-1:stop_duration=0.14:stop_threshold=-40dB,atempo=1.08,aresample=44100,aformat=channel_layouts=stereo",
      tightWav,
    ],
    { stdio: "pipe" }
  );

  const tightDur = probeDurationSec(tightWav);
  const clipDur = Number((tightDur + padSec).toFixed(3));
  const useDualShot = clipDur > 3.8;

  const altBeat: BeatSpec = {
    ...beat,
    photoIdx: (beat.photoIdx || 1) + 1,
    splitRightIdx: beat.splitRightIdx ? beat.splitRightIdx + 1 : undefined,
    motion:
      beat.motion === "zoom-in"
        ? "pan-right"
        : beat.motion === "zoom-out"
        ? "pan-left"
        : beat.motion === "pan-right"
        ? "zoom-in"
        : "zoom-out",
  };

  await Promise.all([
    prepareBeatBaseImage(beat, W, H, baseJpg1),
    useDualShot ? prepareBeatBaseImage(altBeat, W, H, baseJpg2) : Promise.resolve(),
    renderBeatOverlayPng(beat, W, H, overlayPng),
  ]);

  const buildPersp = (motion: MotionKind, shotFrames: number): string => {
    const p = `min(1,in/${Math.max(12, shotFrames)})`;
    if (motion === "zoom-in") {
      const m = `(0.036*${p})`;
      return `perspective=x0='${m}*W':y0='${m}*H':x1='W-${m}*W':y1='${m}*H':x2='${m}*W':y2='H-${m}*H':x3='W-${m}*W':y3='H-${m}*H':interpolation=cubic:sense=source:eval=frame`;
    }
    if (motion === "zoom-out") {
      const m = `(0.036*(1-${p}))`;
      return `perspective=x0='${m}*W':y0='${m}*H':x1='W-${m}*W':y1='${m}*H':x2='${m}*W':y2='H-${m}*H':x3='W-${m}*W':y3='H-${m}*H':interpolation=cubic:sense=source:eval=frame`;
    }
    if (motion === "pan-right") {
      const dx = `(0.048*${p})`;
      return `perspective=x0='${dx}*W':y0='0.022*H':x1='(0.952+${dx})*W':y1='0.022*H':x2='${dx}*W':y2='0.978*H':x3='(0.952+${dx})*W':y3='0.978*H':interpolation=cubic:sense=source:eval=frame`;
    }
    const dx = `(0.048*(1-${p}))`;
    return `perspective=x0='${dx}*W':y0='0.022*H':x1='(0.952+${dx})*W':y1='0.022*H':x2='${dx}*W':y2='0.978*H':x3='(0.952+${dx})*W':y3='0.978*H':interpolation=cubic:sense=source:eval=frame`;
  };

  const fadeFilters: string[] = [];
  // NEVER fade in from black on first beat — prevents 100% black Instagram Reel thumbnails at frame 0!
  if (isLast) fadeFilters.push(`fade=t=out:st=${Math.max(0.1, clipDur - 0.25).toFixed(2)}:d=0.25`);
  const fadeChain = fadeFilters.length > 0 ? `,${fadeFilters.join(",")}` : "";

  if (!useDualShot) {
    const frames = Math.max(16, Math.ceil(clipDur * fps));
    const vf = `[0:v]${buildPersp(beat.motion, frames)},format=rgba[bg];[bg][1:v]overlay=0:0:format=auto${fadeChain},format=yuv420p[vout]`;
    const af = `[2:a]apad=pad_dur=${padSec}[aout]`;

    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-loop",
        "1",
        "-r",
        String(fps),
        "-t",
        String(clipDur),
        "-i",
        baseJpg1,
        "-i",
        overlayPng,
        "-i",
        tightWav,
        "-filter_complex",
        `${vf};${af}`,
        "-map",
        "[vout]",
        "-map",
        "[aout]",
        "-t",
        String(clipDur),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        clipMp4,
      ],
      { stdio: "pipe" }
    );
    return { mp4: clipMp4, duration: clipDur, visualCuts: 1 };
  }

  // Dual-shot hard jump cut at midpoint -> visual shot changes every ~2.3–3.2s!
  const dur1 = Number((clipDur * 0.5).toFixed(3));
  const dur2 = Number((clipDur - dur1).toFixed(3));
  const f1 = Math.max(14, Math.ceil(dur1 * fps));
  const f2 = Math.max(14, Math.ceil(dur2 * fps));

  const vf =
    `[0:v]${buildPersp(beat.motion, f1)},setpts=PTS-STARTPTS[v1];` +
    `[1:v]${buildPersp(altBeat.motion, f2)},setpts=PTS-STARTPTS[v2];` +
    `[v1][v2]concat=n=2:v=1:a=0,format=rgba[bg];` +
    `[bg][2:v]overlay=0:0:format=auto${fadeChain},format=yuv420p[vout]`;
  const af = `[3:a]apad=pad_dur=${padSec}[aout]`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-loop",
      "1",
      "-r",
      String(fps),
      "-t",
      String(dur1),
      "-i",
      baseJpg1,
      "-loop",
      "1",
      "-r",
      String(fps),
      "-t",
      String(dur2),
      "-i",
      baseJpg2,
      "-i",
      overlayPng,
      "-i",
      tightWav,
      "-filter_complex",
      `${vf};${af}`,
      "-map",
      "[vout]",
      "-map",
      "[aout]",
      "-t",
      String(clipDur),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "20",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      clipMp4,
    ],
    { stdio: "pipe" }
  );
  return { mp4: clipMp4, duration: clipDur, visualCuts: 2 };
}

async function renderRealPhotoThumbnail(proj: VideoProject, outPng: string): Promise<void> {
  const isVertical = proj.aspect === "9:16";
  const W = isVertical ? 1080 : 1280;
  const H = isVertical ? 1920 : 720;

  const leftPhoto = getPhotoPath(proj.thumbSlugLeft, 1);
  const rightPhoto = getPhotoPath(proj.thumbSlugRight, 1);

  let bgBuf: Buffer;
  if (isVertical) {
    const halfH = Math.floor(H / 2);
    const [topB, botB] = await Promise.all([
      sharp(leftPhoto).resize(W, halfH, { fit: "cover", position: "attention" }).toBuffer(),
      sharp(rightPhoto).resize(W, H - halfH, { fit: "cover", position: "attention" }).toBuffer(),
    ]);
    bgBuf = await sharp({ create: { width: W, height: H, channels: 3, background: { r: 15, g: 15, b: 18 } } })
      .composite([
        { input: topB, left: 0, top: 0 },
        { input: botB, left: 0, top: halfH },
      ])
      .modulate({ brightness: 0.78, saturation: 1.08 })
      .png()
      .toBuffer();
  } else {
    const halfW = Math.floor(W / 2);
    const [lB, rB] = await Promise.all([
      sharp(leftPhoto).resize(halfW, H, { fit: "cover", position: "attention" }).toBuffer(),
      sharp(rightPhoto).resize(W - halfW, H, { fit: "cover", position: "attention" }).toBuffer(),
    ]);
    bgBuf = await sharp({ create: { width: W, height: H, channels: 3, background: { r: 15, g: 15, b: 18 } } })
      .composite([
        { input: lB, left: 0, top: 0 },
        { input: rB, left: halfW, top: 0 },
      ])
      .modulate({ brightness: 0.76, saturation: 1.08 })
      .png()
      .toBuffer();
  }

  const ovSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.30"/>
        <stop offset="50%" stop-color="#000000" stop-opacity="0.54"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.84"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#tg)"/>
    ${
      isVertical
        ? `<rect x="0" y="${Math.floor(H / 2) - 4}" width="${W}" height="8" fill="#FFFFFF"/>`
        : `<rect x="${Math.floor(W / 2) - 4}" y="0" width="8" height="${H}" fill="#FFFFFF"/>`
    }
    <rect x="${isVertical ? 60 : 60}" y="${isVertical ? 640 : 140}" width="${isVertical ? 560 : 500}" height="58" rx="10" fill="#FDE047"/>
    <text x="${isVertical ? 340 : 310}" y="${isVertical ? 679 : 178}" text-anchor="middle" font-family="${FONT}" font-size="30" font-weight="900" fill="#111111">${escXml(proj.thumbTopBadge)}</text>
    <text x="${isVertical ? 60 : 60}" y="${isVertical ? 810 : 308}" font-family="${FONT}" font-size="${isVertical ? 84 : 82}" font-weight="900" fill="#FFFFFF" stroke="#000000" stroke-width="10" paint-order="stroke">${escXml(proj.thumbHeadline1)}</text>
    <text x="${isVertical ? 60 : 60}" y="${isVertical ? 920 : 416}" font-family="${FONT}" font-size="${isVertical ? 84 : 82}" font-weight="900" fill="#FDE047" stroke="#000000" stroke-width="10" paint-order="stroke">${escXml(proj.thumbHeadline2)}</text>
    <rect x="60" y="${isVertical ? 980 : 478}" width="${isVertical ? W - 120 : 1160}" height="74" rx="12" fill="rgba(15,15,18,0.86)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
    <text x="${isVertical ? Math.round(W / 2) : 92}" y="${isVertical ? 1028 : 526}" text-anchor="${isVertical ? "middle" : "start"}" font-family="${FONT}" font-size="${isVertical ? 28 : 30}" font-weight="800" fill="#F4F4F5">${escXml(proj.thumbSub)}</text>
  </svg>`;

  await sharp(bgBuf)
    .composite([{ input: Buffer.from(ovSvg), left: 0, top: 0 }])
    .png()
    .toFile(outPng);
}

async function renderProject(proj: VideoProject) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const W = proj.aspect === "9:16" ? 1080 : 1920;
  const H = proj.aspect === "9:16" ? 1920 : 1080;
  const tmpDir = path.join(os.tmpdir(), `ca-fastcut-${proj.key}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  console.log(`\n⚡ Rendering FAST-CUT [${proj.key}] ${proj.filename} (${W}x${H}, ${proj.beats.length} hard-cut beats, rate=${proj.defaultRate})...`);

  const clips: Array<{ mp4: string; duration: number; visualCuts: number }> = [];
  for (let i = 0; i < proj.beats.length; i++) {
    const res = await renderBeatClip(
      proj.beats[i],
      W,
      H,
      proj.defaultRate,
      proj.padSec,
      i === 0,
      i === proj.beats.length - 1,
      tmpDir,
      i
    );
    clips.push(res);
    if ((i + 1) % 6 === 0 || i === proj.beats.length - 1) {
      const acc = clips.reduce((s, c) => s + c.duration, 0);
      const cuts = clips.reduce((s, c) => s + c.visualCuts, 0);
      console.log(`   Beat ${i + 1}/${proj.beats.length} done (running: ${acc.toFixed(1)}s, ${cuts} photo cuts, avg ${(acc / cuts).toFixed(1)}s/shot)`);
    }
  }

  const concatListPath = path.join(tmpDir, "concat.txt");
  fs.writeFileSync(
    concatListPath,
    clips.map((c) => `file '${c.mp4.replace(/\\/g, "/")}'`).join("\n"),
    "utf8"
  );
  const rawMerged = path.join(tmpDir, "merged.mp4");
  execFileSync(
    "ffmpeg",
    ["-y", "-f", "concat", "-safe", "0", "-i", concatListPath, "-c", "copy", rawMerged],
    { stdio: "pipe" }
  );

  const totalDur = probeDurationSec(rawMerged);

  // Subtle upbeat 112 BPM rhythmic documentary pulse bed (drives forward speed without clashing with voice)
  const finalMp4 = path.join(OUT_DIR, proj.filename);
  const bedExpr =
    `0.016*(sin(2*PI*110*t)*(0.55+0.45*pow(sin(2*PI*1.866*t),2))+0.45*sin(2*PI*220*t)*(0.5+0.5*sin(2*PI*0.933*t))+0.30*sin(2*PI*330*t)*(0.5+0.5*sin(2*PI*0.466*t)))*min(1,t/0.6)*min(1,(${totalDur.toFixed(2)}-t)/0.8)`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      rawMerged,
      "-f",
      "lavfi",
      "-i",
      `aevalsrc='${bedExpr}':s=44100:d=${totalDur.toFixed(2)}`,
      "-filter_complex",
      "[0:a]volume=1.30[vo];[1:a]lowpass=f=1100,volume=0.58[bg];[vo][bg]amix=inputs=2:duration=first:dropout_transition=1,loudnorm=I=-15:TP=-1.5[aout]",
      "-map",
      "0:v:0",
      "-map",
      "[aout]",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      finalMp4,
    ],
    { stdio: "pipe" }
  );

  const thumbPath = path.join(OUT_DIR, proj.filename.replace(/\.mp4$/, "-thumb.png"));
  await renderRealPhotoThumbnail(proj, thumbPath);

  const qaFrame = path.join(OUT_DIR, proj.filename.replace(/\.mp4$/, "-qa.png"));
  execFileSync("ffmpeg", ["-y", "-ss", String(Math.min(totalDur * 0.45, totalDur - 3)), "-i", finalMp4, "-frames:v", "1", qaFrame], { stdio: "pipe" });

  const totalCuts = clips.reduce((s, c) => s + c.visualCuts, 0);
  const metaPath = path.join(OUT_DIR, proj.filename.replace(/\.mp4$/, ".json"));
  fs.writeFileSync(
    metaPath,
    JSON.stringify(
      {
        key: proj.key,
        lang: "ko",
        filename: proj.filename,
        aspect: proj.aspect,
        resolution: `${W}x${H}`,
        durationSec: Number(totalDur.toFixed(2)),
        durationMinSec: `${Math.floor(totalDur / 60)}:${String(Math.floor(totalDur % 60)).padStart(2, "0")}`,
        beatCount: proj.beats.length,
        visualCutCount: totalCuts,
        avgSecPerShot: Number((totalDur / totalCuts).toFixed(2)),
        mp4Path: finalMp4,
        thumbnailPath: thumbPath,
        youtube: proj.youtube,
        instagram: proj.instagram,
      },
      null,
      2
    ),
    "utf8"
  );

  fs.rmSync(tmpDir, { recursive: true, force: true });
  const sizeMb = (fs.statSync(finalMp4).size / (1024 * 1024)).toFixed(2);
  console.log(
    `✅ DONE [${proj.key}] -> ${finalMp4} (${Math.floor(totalDur / 60)}m${Math.floor(totalDur % 60)}s, ${totalCuts} shots / avg ${(totalDur / totalCuts).toFixed(1)}s/shot, ${sizeMb} MB)`
  );
}

// ===========================================================================
// 3 BRAND-NEW HIGH-VELOCITY FAST-CUT REAL-PHOTO VIDEOS
// ===========================================================================
const PROJECTS: VideoProject[] = [
  // -------------------------------------------------------------------------
  // FAST SHORT 1: 성균관대 vs 한양대 — 325명 실측 단 2%p 차이! (~36초, 11 컷!)
  // -------------------------------------------------------------------------
  {
    key: "short1",
    filename: "fast-01-short-skku-vs-hanyang-ko.mp4",
    aspect: "9:16",
    defaultRate: "+22%",
    padSec: 0.03,
    thumbSlugLeft: "skku",
    thumbSlugRight: "hanyang",
    thumbTopBadge: "서성한 325명 실측 대전",
    thumbHeadline1: "성균관대 vs 한양대",
    thumbHeadline2: "단 2%p 초접전!",
    thumbSub: "수원 자과캠 vs 서울 원캠, 2026 승자는?",
    beats: [
      {
        id: "fs1-1",
        location: "성균관대 vs 한양대",
        photoSlug: "skku",
        photoIdx: 1,
        splitRightSlug: "hanyang",
        splitRightIdx: 1,
        splitLeftLabel: "성균관대",
        splitRightLabel: "한양대",
        motion: "zoom-in",
        narration: "성균관대랑 한양대, 둘 다 붙으면 요즘 애들 진짜 어디 갈까요?",
        subtitle: "성균관대 vs 한양대, 둘 다 붙으면 어디 감?",
        bigTitle: "성균관대 vs 한양대",
        bigSub: "325명 동시합격 실데이터 공개",
      },
      {
        id: "fs1-2",
        location: "서울 종로구 · 성균관대학교",
        photoSlug: "skku",
        photoIdx: 2,
        motion: "pan-right",
        narration: "배치표 말고 크로스어드밋 325명 실제 등록 결과 바로 까봅니다.",
        subtitle: "배치표 말고 실제 325명 등록 결과 바로 공개",
      },
      {
        id: "fs1-3",
        location: "성균관대 51% vs 한양대 49%",
        photoSlug: "skku",
        photoIdx: 1,
        splitRightSlug: "hanyang",
        splitRightIdx: 2,
        splitLeftLabel: "성균관대 51%",
        splitRightLabel: "한양대 49%",
        motion: "zoom-out",
        narration: "성균관대 51퍼센트, 한양대 49퍼센트! 진짜 딱 2퍼센트포인트 차이입니다.",
        subtitle: "성균관대 51% vs 한양대 49% — 단 2%p 초박빙!",
        dataCard: {
          kicker: "CrossAdmit 실측 (n=325)",
          leftName: "성균관대",
          leftPct: 51,
          leftColor: "#15803D",
          leftLogo: "skku",
          rightName: "한양대",
          rightPct: 49,
          rightColor: "#1D4ED8",
          rightLogo: "hanyang",
          sampleNote: "단 2%p 차이 · crossadmit.com/vs/skku-vs-hanyang",
        },
      },
      {
        id: "fs1-4",
        location: "서울 성동구 · 한양대학교",
        photoSlug: "hanyang",
        photoIdx: 1,
        motion: "zoom-in",
        narration: "왜 이렇게 반반으로 갈릴까요? 공대는 입지가 다 갈라놓습니다.",
        subtitle: "공대는 ‘서울 원캠’ 입지가 판을 가릅니다",
      },
      {
        id: "fs1-5",
        location: "서울 성동구 · 한양대 공대",
        photoSlug: "hanyang",
        photoIdx: 3,
        motion: "pan-left",
        voice: "female",
        narration: "서울 사는 이과생 입장에선 수원 자과캠 통학이 너무 빡세서 왕십리 원캠 한양대를 고릅니다.",
        subtitle: "서울 거주 공대생 → 왕십리 원캠 한양대 압승!",
        quoteCard: {
          sourceLabel: "에브리타임 · 공대생 익명",
          sourceTone: "eta",
          headline: "서울 살면 수원 자과캠 통학 진짜 빡셈",
          body: "“왕십리 서울 단일 캠퍼스에 다이아몬드 학과 버프까지. 공대는 한양대 손 들어줌.”",
        },
      },
      {
        id: "fs1-6",
        location: "서울 종로구 · 성균관대학교",
        photoSlug: "skku",
        photoIdx: 3,
        motion: "zoom-in",
        narration: "근데 문과랑 반도체로 넘어가면 분위기가 확 뒤집힙니다.",
        subtitle: "하지만 문과·로스쿨·반도체는 성대가 뒤집습니다",
      },
      {
        id: "fs1-7",
        location: "성균관대학교 · 삼성 재단",
        photoSlug: "skku",
        photoIdx: 2,
        motion: "pan-right",
        voice: "female",
        narration: "삼성 재단 반도체 계약학과 지원, 자교 로스쿨 티오, 그리고 글로벌 랭킹에선 성대가 압도적입니다.",
        subtitle: "삼성 반도체 + 자교 로스쿨 티오 = 성균관대!",
        quoteCard: {
          sourceLabel: "디씨 4년제갤 · ㅇㅇ",
          sourceTone: "dc",
          headline: "문과·로스쿨·반도체는 성대가 정석",
          body: "“삼성 버프랑 로스쿨 티오 차이 무시 못함. 경기 남부면 자과캠도 가까워서 개꿀.”",
        },
      },
      {
        id: "fs1-8",
        location: "서울 성동구 · 한양대 캠퍼스",
        photoSlug: "hanyang",
        photoIdx: 4,
        motion: "zoom-out",
        narration: "결론 딱 한 줄입니다. 문과는 성대, 공대는 서울이면 한양대, 경기 남부면 성대!",
        subtitle: "결론: 문과=성대, 서울 공대=한양대, 경기남부=성대!",
      },
      {
        id: "fs1-9",
        location: "성균관대 vs 한양대",
        photoSlug: "skku",
        photoIdx: 1,
        splitRightSlug: "hanyang",
        splitRightIdx: 1,
        splitLeftLabel: "성균관대",
        splitRightLabel: "한양대",
        motion: "zoom-in",
        narration: "여러분이라면 성균관대, 한양대 어디 고르시겠어요? 댓글로 바로 투표하세요!",
        subtitle: "성균관대 vs 한양대, 당신의 선택은? 댓글 투표!",
        ctaUrl: "crossadmit.com/vs/skku-vs-hanyang",
      },
    ],
    youtube: {
      title: "성균관대 vs 한양대 — 325명 실측 결과 딱 2%p 차이! 30초 컷 정리 #Shorts",
      description:
        "성균관대 51% vs 한양대 49% (n=325)! 서성한 최대 접전 매치업을 30초 만에 핵심만 압축했습니다.\n👉 실제 데이터 & 익명 토론판: https://www.crossadmit.com/vs/skku-vs-hanyang\n\n#성균관대 #한양대 #서성한 #대학비교 #입시 #수능 #CrossAdmit #Shorts",
      tags: ["성균관대", "한양대", "서성한", "대학비교", "입시", "수능", "CrossAdmit", "Shorts"],
      pinnedComment:
        "성균관대 vs 한양대, 본인이라면 어디 고르실 건가요? 댓글로 1표 남겨주세요! 👉 https://www.crossadmit.com/vs/skku-vs-hanyang",
    },
    instagram: {
      caption:
        "성균관대 51% vs 한양대 49% (n=325) 🔥\n단 2%p 초접전! 30초 핵심 정리\n\n✅ 서울 원캠 공대·왕십리 입지 = 한양대\n✅ 문과·로스쿨·삼성 반도체 = 성균관대\n\n여러분이라면 어디? 댓글로 투표 👇\n🔗 crossadmit.com/vs/skku-vs-hanyang\n\n#성균관대 #한양대 #서성한 #입시 #수능 #대학비교 #CrossAdmit #릴스",
    },
  },

  // -------------------------------------------------------------------------
  // FAST SHORT 2: 연세대 vs 고려대 — 398명 실측 56% vs 44%! (~36초, 9 컷!)
  // -------------------------------------------------------------------------
  {
    key: "short2",
    filename: "fast-02-short-yonsei-vs-korea-ko.mp4",
    aspect: "9:16",
    defaultRate: "+22%",
    padSec: 0.03,
    thumbSlugLeft: "yonsei",
    thumbSlugRight: "korea",
    thumbTopBadge: "연고전 398명 실측 결과",
    thumbHeadline1: "연세대 vs 고려대",
    thumbHeadline2: "56% 대 44%!",
    thumbSub: "신촌·송도 1년 vs 안암 4년 본캠, 30초 팩트체크",
    beats: [
      {
        id: "fs2-1",
        location: "연세대 vs 고려대",
        photoSlug: "yonsei",
        photoIdx: 1,
        splitRightSlug: "korea",
        splitRightIdx: 1,
        splitLeftLabel: "연세대학교",
        splitRightLabel: "고려대학교",
        motion: "zoom-in",
        narration: "연세대랑 고려대, 둘 다 붙으면 진짜 어디를 더 많이 갈까요?",
        subtitle: "연세대 vs 고려대, 둘 다 붙으면 진짜 어디 감?",
        bigTitle: "연세대 vs 고려대",
        bigSub: "398명 실제 동시합격 데이터 공개",
      },
      {
        id: "fs2-2",
        location: "서울 서대문구 · 연세대 언더우드관",
        photoSlug: "yonsei",
        photoIdx: 2,
        motion: "pan-right",
        narration: "크로스어드밋 398명 실제 등록 결과 바로 보여드립니다.",
        subtitle: "398명 실제 등록 결과, 바로 공개합니다",
      },
      {
        id: "fs2-3",
        location: "연세대 56% vs 고려대 44%",
        photoSlug: "yonsei",
        photoIdx: 1,
        splitRightSlug: "korea",
        splitRightIdx: 2,
        splitLeftLabel: "연세대 56%",
        splitRightLabel: "고려대 44%",
        motion: "zoom-out",
        narration: "연세대 56퍼센트, 고려대 44퍼센트! 12퍼센트포인트 차이로 연세대가 앞섰습니다.",
        subtitle: "연세대 56% vs 고려대 44% — 연세대 12%p 우세!",
        dataCard: {
          kicker: "CrossAdmit 실측 (n=398)",
          leftName: "연세대",
          leftPct: 56,
          leftColor: "#1E3A8A",
          leftLogo: "yonsei",
          rightName: "고려대",
          rightPct: 44,
          rightColor: "#991B1B",
          rightLogo: "korea",
          sampleNote: "실제 동시합격 398명 · crossadmit.com/vs/yonsei-vs-korea",
        },
      },
      {
        id: "fs2-4",
        location: "서울 서대문구 · 연세대 백양로",
        photoSlug: "yonsei",
        photoIdx: 3,
        motion: "zoom-in",
        voice: "female",
        narration: "연세대파는 신촌 상권, 세련된 캠퍼스 분위기, 그리고 의치약·경영 선호도를 1순위로 꼽습니다.",
        subtitle: "연세대파: 신촌 입지 + 세련된 분위기 + 의치약·경영",
        quoteCard: {
          sourceLabel: "에브리타임 · 연고대 동시합격자",
          sourceTone: "eta",
          headline: "신촌 캠퍼스 라이프는 못 참지",
          body: "“신촌 입지랑 자유로운 학풍 때문에 연대 고름. 송도 1년도 동기들 사귀기엔 오히려 좋았음.”",
        },
      },
      {
        id: "fs2-5",
        location: "서울 성북구 · 고려대학교 본관",
        photoSlug: "korea",
        photoIdx: 1,
        motion: "pan-left",
        narration: "반면 고려대 44퍼센트는 딱 두 가지로 맞섭니다. 송도 1년 패스, 그리고 안암 4년 서울 본캠!",
        subtitle: "고려대 반격: 송도 1년 패스 + 4년 내내 서울 안암!",
      },
      {
        id: "fs2-6",
        location: "서울 성북구 · 고려대 캠퍼스",
        photoSlug: "korea",
        photoIdx: 3,
        motion: "zoom-in",
        voice: "female",
        narration: "게다가 CPA, 로스쿨, 고시, 대기업 선배 라인업 결속력은 여전히 고려대가 최강입니다.",
        subtitle: "CPA·로스쿨·고시·동문 결속력 = 여전히 고려대!",
        quoteCard: {
          sourceLabel: "디씨 4년제갤 · 고대 재학생",
          sourceTone: "dc",
          headline: "안암 자취 물가 + 선배 라인업 체감 큼",
          body: "“1학년부터 서울 본캠에 안암 자취방도 싸고, 취업·회계사 준비할 때 동문 파워 진짜 강함.”",
        },
      },
      {
        id: "fs2-7",
        location: "서울 서대문구 vs 성북구",
        photoSlug: "korea",
        photoIdx: 4,
        motion: "pan-right",
        narration: "솔직히 취업 아웃풋 차이는 0입니다. 신촌·송도 감성이냐, 안암 4년 본캠이냐 취향 차이!",
        subtitle: "취업 아웃풋 차이 0! 순수 캠퍼스·통학 취향 싸움",
      },
      {
        id: "fs2-8",
        location: "연세대 vs 고려대",
        photoSlug: "yonsei",
        photoIdx: 1,
        splitRightSlug: "korea",
        splitRightIdx: 1,
        splitLeftLabel: "연세대",
        splitRightLabel: "고려대",
        motion: "zoom-out",
        narration: "여러분이라면 연세대, 고려대 어디 가실 건가요? 댓글로 연고전 투표 시작하세요!",
        subtitle: "연세대 vs 고려대, 당신의 선택은? 댓글로 투표!",
        ctaUrl: "crossadmit.com/vs/yonsei-vs-korea",
      },
    ],
    youtube: {
      title: "연세대 vs 고려대 — 398명 실측 56% 대 44%! 30초 만에 끝내는 연고전 #Shorts",
      description:
        "연세대 56% vs 고려대 44% (n=398)! 신촌·송도 1년 vs 안암 4년 서울 본캠, 핵심 이유만 30초로 압축했습니다.\n👉 실제 데이터 & 익명 토론판: https://www.crossadmit.com/vs/yonsei-vs-korea\n\n#연세대 #고려대 #연고전 #고연전 #SKY #대학비교 #입시 #CrossAdmit #Shorts",
      tags: ["연세대", "고려대", "연고전", "고연전", "SKY", "입시", "대학비교", "CrossAdmit", "Shorts"],
      pinnedComment:
        "신촌·송도의 연세대 vs 안암 4년 본캠 고려대! 여러분의 1표는 어디인가요? 👉 https://www.crossadmit.com/vs/yonsei-vs-korea",
    },
    instagram: {
      caption:
        "연세대 56% vs 고려대 44% (n=398) 🔥\n30초 컷 연고전 팩트체크!\n\n🔵 연세대: 신촌 입지 · 세련된 학풍 · 의치약/경영\n🔴 고려대: 송도 패스 4년 서울 안암 · CPA/로스쿨 동문 파워\n\n여러분이라면 연대? 고대? 댓글로 투표 👇\n🔗 crossadmit.com/vs/yonsei-vs-korea\n\n#연세대 #고려대 #연고전 #입시 #수능 #대학비교 #CrossAdmit #릴스",
    },
  },

  // -------------------------------------------------------------------------
  // FAST LONG-FORM (16:9, ~5분 30초 / 54 RAPID-FIRE HARD-CUT REAL-PHOTO BEATS!)
  // [에타·4년제갤 팩트폭격] 2026 대학 생존 가이드 — 문과 vs 이과 · 인서울 라인 · 반수·편입·통학 총정리
  // -------------------------------------------------------------------------
  {
    key: "longform",
    filename: "fast-03-longform-2026-survival-16x9.mp4",
    aspect: "16:9",
    defaultRate: "+17%",
    padSec: 0.05,
    thumbSlugLeft: "kaist",
    thumbSlugRight: "cau",
    thumbTopBadge: "입시 팩트폭격 · 5분 초고속 압축",
    thumbHeadline1: "2026 대학 선택",
    thumbHeadline2: "모르면 손해보는 5가지",
    thumbSub: "문과 vs 이과 · 중경외시·건동홍·인아 · 과기원 · 반수·편입·통학까지",
    beats: [
      // ==================== INTRO (4 rapid cuts ~18s) ====================
      {
        id: "fl-01",
        chapter: "INTRO · 5분 초압축 가이드",
        location: "서울 관악구 · 서울대학교",
        photoSlug: "snu",
        photoIdx: 1,
        motion: "zoom-in",
        narration: "대학 원서 쓸 때 배치표 숫자만 보고 찍으면, 2학년 때 백 퍼센트 후회합니다.",
        subtitle: "배치표 숫자만 보고 대학 찍으면 2학년 때 100% 후회합니다",
        bigTitle: "2026 대학 선택 생존 가이드",
        bigSub: "문과 vs 이과 · 인서울 라인 · 반수·편입·통학 5분 초압축!",
      },
      {
        id: "fl-02",
        chapter: "INTRO · 5분 초압축 가이드",
        location: "서울 동작구 · 중앙대 vs 경희대",
        photoSlug: "cau",
        photoIdx: 1,
        splitRightSlug: "khu",
        splitRightIdx: 1,
        splitLeftLabel: "중앙대학교",
        splitRightLabel: "경희대학교",
        motion: "zoom-out",
        narration: "문과 SKY냐 서성한 공대냐, 중경외시·건동홍·인아 중 어디가 실속이냐, 반수냐 편입이냐.",
        subtitle: "문과 vs 이과, 인서울 라인별 실속, 반수·편입·통학까지!",
      },
      {
        id: "fl-03",
        chapter: "INTRO · 5분 초압축 가이드",
        location: "대전 유성구 · KAIST 캠퍼스",
        photoSlug: "kaist",
        photoIdx: 1,
        motion: "pan-right",
        narration: "에브리타임과 디씨 4년제갤에서 수만 건씩 터지는 핵심 고민 다섯 가지만 군더더기 빼고 딱 5분 만에 정리해 드립니다.",
        subtitle: "에타·4년제갤 핵심 고민 5가지, 군더더기 없이 빠르게 정리합니다",
      },

      // ==================== CH 01: 문과 SKY vs 서성한 공대 & 복전 생존법 (10 cuts) ====================
      {
        id: "fl-04",
        chapter: "CH 01 · 문과 vs 이과 취업 현실",
        location: "서울 서대문구 · 연세대학교",
        photoSlug: "yonsei",
        photoIdx: 1,
        splitRightSlug: "hanyang",
        splitRightIdx: 1,
        splitLeftLabel: "문과 상위권",
        splitRightLabel: "이과 공대·반도체",
        motion: "zoom-in",
        narration: "첫 번째, 문과 간판이냐 이과 공대냐입니다. 요즘 에타 취업 게시판에서 제일 처절한 주제죠.",
        subtitle: "CH 01. 문과 간판 vs 이과 공대 — 요즘 제일 처절한 질문",
        bigTitle: "CH 01. 문과 간판 vs 이과 공대",
        bigSub: "문과로 대학 가서 살아남는 현실 루트는 따로 있다",
      },
      {
        id: "fl-05",
        chapter: "CH 01 · 문과 vs 이과 취업 현실",
        location: "서울 성북구 · 고려대학교",
        photoSlug: "korea",
        photoIdx: 2,
        motion: "pan-left",
        narration: "솔직히 팩트부터 말씀드리면, 대기업 신입 공채의 70퍼센트 이상이 이공계 직무입니다.",
        subtitle: "팩트 체크: 대기업 신입 공채의 70% 이상이 이공계 직무",
      },
      {
        id: "fl-06",
        chapter: "CH 01 · 문과 vs 이과 취업 현실",
        location: "서울 성동구 · 한양대학교 공대",
        photoSlug: "hanyang",
        photoIdx: 2,
        motion: "zoom-in",
        narration: "그래서 요즘은 한 급간 높은 대학 어문·인문계열보다, 반도체·전기전자·컴퓨터공학 같은 실전 이과를 고르는 수험생이 폭발적으로 늘었습니다.",
        subtitle: "한 급간 높은 어문보다 반도체·전자·컴공 선택이 대세!",
      },
      {
        id: "fl-07",
        chapter: "CH 01 · 문과 vs 이과 취업 현실",
        location: "서울 마포구 · 서강대학교",
        photoSlug: "sogang",
        photoIdx: 1,
        splitRightSlug: "skku",
        splitRightIdx: 1,
        splitLeftLabel: "서강대 55%",
        splitRightLabel: "성균관대 45%",
        motion: "zoom-out",
        narration: "그런데 문과로 가도 역전하는 루트가 있습니다. 바로 복수전공입니다. 서강대 대 성균관대 매치업에서 서강대가 55 대 45로 앞서는 이유도 이거죠.",
        subtitle: "문과 역전 루트 = 복수전공! 서강대 55% vs 성균관대 45%",
        dataCard: {
          kicker: "서강대 vs 성균관대 실측 (n=119)",
          leftName: "서강대학교",
          leftPct: 55,
          leftColor: "#991B1B",
          leftLogo: "sogang",
          rightName: "성균관대학교",
          rightPct: 45,
          rightColor: "#15803D",
          rightLogo: "skku",
          sampleNote: "학점 제한 없는 무제한 다전공이 문과생 최고 무기로 작용",
        },
      },
      {
        id: "fl-08",
        chapter: "CH 01 · 문과 vs 이과 취업 현실",
        location: "서울 마포구 · 서강대학교 캠퍼스",
        photoSlug: "sogang",
        photoIdx: 2,
        motion: "pan-right",
        voice: "female",
        narration: "실제 에타 선배들도 입을 모읍니다. 문과로 원서 넣기 전에, 그 학교 경영이나 컴공 복수전공 학점 컷이 몇 점인지부터 무조건 확인하라는 겁니다.",
        subtitle: "에타 선배 조언: 원서 전 ‘경영·컴공 복전 컷’ 무조건 확인!",
        quoteCard: {
          sourceLabel: "에브리타임 · 문과 취업 성공 후기",
          sourceTone: "eta",
          headline: "문과 단일전공은 진짜 빡셈, 복전이 생명줄",
          body: "“어문·인문으로 들어와서 컴공이나 경영 복전 뚫으면 취업 문이 아예 달라짐. 복전 쉬운 학교인지 꼭 보고 가셈.”",
        },
      },
      {
        id: "fl-09",
        chapter: "CH 01 · 문과 vs 이과 취업 현실",
        location: "서울 동대문구 · 한국외국어대학교",
        photoSlug: "hufs",
        photoIdx: 1,
        motion: "zoom-in",
        narration: "또 외대나 시립대처럼 이중전공 제도가 잘 돼 있거나, 세무·회계·공기업 트랙이 탄탄한 학교는 문과에서도 확실한 무기가 됩니다.",
        subtitle: "이중전공·세무·회계·전문자격 트랙이 확실한 학교를 노려라",
      },

      // ==================== CH 02: 인서울·수도권 중위권 실측 비교 (11 cuts) ====================
      {
        id: "fl-10",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "서울 동작구 · 중앙대학교",
        photoSlug: "cau",
        photoIdx: 2,
        splitRightSlug: "khu",
        splitRightIdx: 1,
        splitLeftLabel: "중앙대",
        splitRightLabel: "경희대",
        motion: "zoom-in",
        narration: "두 번째, 수험생이 제일 많이 몰리는 격전지! 중경외시, 건동홍, 그리고 인아·국숭세단 실측 데이터입니다.",
        subtitle: "CH 02. 최대 격전지 — 중경외시 · 건동홍 · 인아 실데이터!",
        bigTitle: "CH 02. 중경외시 · 건동홍 · 인아",
        bigSub: "수험생 최대 격전지, 실제 동시합격 결과 총정리",
      },
      {
        id: "fl-11",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "중앙대 54% vs 경희대 46%",
        photoSlug: "cau",
        photoIdx: 1,
        splitRightSlug: "khu",
        splitRightIdx: 2,
        splitLeftLabel: "중앙대 54%",
        splitRightLabel: "경희대 46%",
        motion: "zoom-out",
        narration: "먼저 중경외시 선두 싸움! 중앙대 대 경희대는 393명 실측 결과, 중앙대 54퍼센트, 경희대 46퍼센트입니다.",
        subtitle: "중앙대 54% vs 경희대 46% (n=393) — 중앙대 근소 우세",
        dataCard: {
          kicker: "중경외시 맞대결 실측 (n=393)",
          leftName: "중앙대학교",
          leftPct: 54,
          leftColor: "#1D4ED8",
          leftLogo: "cau",
          rightName: "경희대학교",
          rightPct: 46,
          rightColor: "#991B1B",
          rightLogo: "khu",
          sampleNote: "경영·CPA·미디어 중앙대 vs 의치한약·국제캠 경희대",
        },
      },
      {
        id: "fl-12",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "서울 동작구 · 중앙대 캠퍼스",
        photoSlug: "cau",
        photoIdx: 3,
        motion: "pan-right",
        narration: "중앙대는 흑석 서울캠의 깔끔한 인프라와 경영·CPA·약대·미디어 파워가, 경희대는 의치한약 풀라인업과 회기·국제캠 종합대 브랜드가 강점입니다.",
        subtitle: "중앙대(경영·CPA·미디어) vs 경희대(의치한약·종합 브랜드)",
      },
      {
        id: "fl-13",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "서울 동대문구 · 서울시립대학교",
        photoSlug: "uos",
        photoIdx: 1,
        motion: "zoom-in",
        narration: "여기에 반값 등록금 끝판왕 서울시립대는 학비 부담을 줄이려는 실속파 수험생들에게 매해 고정 원픽으로 꼽힙니다.",
        subtitle: "반값 등록금 끝판왕 서울시립대 — 실속파 고정 원픽!",
      },
      {
        id: "fl-14",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "건국대 58% vs 동국대 42%",
        photoSlug: "konkuk",
        photoIdx: 1,
        splitRightSlug: "dongguk",
        splitRightIdx: 1,
        splitLeftLabel: "건국대 58%",
        splitRightLabel: "동국대 42%",
        motion: "zoom-out",
        narration: "다음은 건동홍! 건국대 대 동국대는 307명 기준 58 대 42로 건국대가 뚜렷하게 앞섰습니다.",
        subtitle: "건국대 58% vs 동국대 42% (n=307) — 건국대 우세!",
        dataCard: {
          kicker: "건동홍 핵심 실측 (n=307)",
          leftName: "건국대학교",
          leftPct: 58,
          leftColor: "#15803D",
          leftLogo: "konkuk",
          rightName: "동국대학교",
          rightPct: 42,
          rightColor: "#EA580C",
          rightLogo: "dongguk",
          sampleNote: "평지 캠퍼스·건대입구·이공/수의대 강세로 건국대 선호도 상승",
        },
      },
      {
        id: "fl-15",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "서울 광진구 · 건국대학교",
        photoSlug: "konkuk",
        photoIdx: 2,
        motion: "pan-left",
        narration: "건국대는 평지 캠퍼스와 건대입구 초역세권, 이공계·수의대 성장세가 컸고, 동국대는 경찰행정·영화영상·충무로 입지가 확고합니다.",
        subtitle: "건국대(평지·이공·수의) vs 동국대(경행·영상·충무로 입지)",
      },
      {
        id: "fl-16",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "서울 마포구 · 홍익대학교",
        photoSlug: "hongik",
        photoIdx: 1,
        motion: "zoom-in",
        narration: "홍익대는 미대·건축 국내 원탑은 물론, 공대와 경영도 서울 홍대입구 입지 덕분에 선호도가 꾸준히 탄탄합니다.",
        subtitle: "홍익대: 미대·건축 원탑 + 홍대입구 초강력 캠퍼스 입지",
      },
      {
        id: "fl-17",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "인하대 49% vs 아주대 51%",
        photoSlug: "inha",
        photoIdx: 1,
        splitRightSlug: "ajou",
        splitRightIdx: 1,
        splitLeftLabel: "인하대 49%",
        splitRightLabel: "아주대 51%",
        motion: "zoom-out",
        narration: "수도권 공대 쌍두마차 인하대 대 아주대는 349명 기준 49 대 51! 소수점 싸움입니다.",
        subtitle: "인하대 49% vs 아주대 51% (n=349) — 완벽한 50:50!",
        dataCard: {
          kicker: "수도권 공대 라이벌 실측 (n=349)",
          leftName: "인하대학교",
          leftPct: 49,
          leftColor: "#0369A1",
          leftLogo: "inha",
          rightName: "아주대학교",
          rightPct: 51,
          rightColor: "#0F766E",
          rightLogo: "ajou",
          sampleNote: "인천·부천은 인하대, 수원·용인·분당은 아주대가 국룰!",
        },
      },
      {
        id: "fl-18",
        chapter: "CH 02 · 중경외시 · 건동홍 · 인아",
        location: "서울 성북구 · 국민대 / 동작구 · 숭실대",
        photoSlug: "kookmin",
        photoIdx: 1,
        splitRightSlug: "soongsil",
        splitRightIdx: 1,
        splitLeftLabel: "국민대학교",
        splitRightLabel: "숭실대학교",
        motion: "pan-right",
        narration: "국숭세단도 뚜렷합니다. 국민대 자동차·디자인, 숭실대 SW·컴공, 세종대 호텔·AI, 단국대 죽전캠까지—이제는 학교 이름보다 간판 학과로 뽑는 시대입니다.",
        subtitle: "국숭세단: 국민(자동차·디자)·숭실(SW)·세종(AI) 간판학과 싸움!",
      },

      // ==================== CH 03: 과기원(KAIST·POSTECH) vs 서울대 (8 cuts) ====================
      {
        id: "fl-19",
        chapter: "CH 03 · 과기원 vs 서울대",
        location: "대전 유성구 · KAIST vs 서울대",
        photoSlug: "kaist",
        photoIdx: 2,
        splitRightSlug: "snu",
        splitRightIdx: 2,
        splitLeftLabel: "KAIST",
        splitRightLabel: "서울대학교",
        motion: "zoom-in",
        narration: "세 번째, 이공계 수재들의 영원한 고민! 서울대 공대냐, 카이스트·포스텍이냐입니다.",
        subtitle: "CH 03. 이공계 정점 대결: 서울대 공대 vs KAIST·POSTECH",
        bigTitle: "CH 03. 과기원 vs 서울대",
        bigSub: "전액 장학금·무학과 vs 서울 종합대 인프라",
      },
      {
        id: "fl-20",
        chapter: "CH 03 · 과기원 vs 서울대",
        location: "서울대 60% vs KAIST 40%",
        photoSlug: "snu",
        photoIdx: 1,
        splitRightSlug: "kaist",
        splitRightIdx: 1,
        splitLeftLabel: "서울대 60%",
        splitRightLabel: "KAIST 40%",
        motion: "zoom-out",
        narration: "실제 300명의 동시합격 데이터를 보면 서울대 60퍼센트, 카이스트 40퍼센트! 카이스트가 무려 40퍼센트나 가져옵니다.",
        subtitle: "서울대 60% vs KAIST 40% (n=300) — 카이스트의 놀라운 선전!",
        dataCard: {
          kicker: "이공계 최상위 실측 (n=300)",
          leftName: "서울대학교",
          leftPct: 60,
          leftColor: "#1D4ED8",
          leftLogo: "snu",
          rightName: "KAIST",
          rightPct: 40,
          rightColor: "#0284C7",
          rightLogo: "kaist",
          sampleNote: "전액 장학금 + 기숙사 보장 + 무학과 선택권의 강력한 실속",
        },
      },
      {
        id: "fl-21",
        chapter: "CH 03 · 과기원 vs 서울대",
        location: "대전 유성구 · KAIST 캠퍼스",
        photoSlug: "kaist",
        photoIdx: 3,
        motion: "pan-right",
        voice: "female",
        narration: "카이스트를 고른 학생들의 이유는 명확합니다. 전액 장학금, 기숙사 보장, 1학년 무학과 입학 후 전산·AI 자유 선택, 그리고 압도적인 학부 연구실 기회입니다.",
        subtitle: "KAIST 40% 이유: 전액장학 + 기숙사 + 무학과 전산·AI 직행",
        quoteCard: {
          sourceLabel: "카이스트 재학생 후기",
          sourceTone: "dc",
          headline: "돈 걱정 없이 AI·창업 올인하기엔 최고 환경",
          body: "“서울대 붙고 왔는데 전액 장학금에 기숙사 보장, 전산학부 인원 제한 없는 게 진짜 사기급 메리트임.”",
        },
      },
      {
        id: "fl-22",
        chapter: "CH 03 · 과기원 vs 서울대",
        location: "경북 포항시 · POSTECH 캠퍼스",
        photoSlug: "postech",
        photoIdx: 1,
        motion: "zoom-in",
        narration: "포스텍 역시 소수정예 교수 밀착 지도와 신소재·화공·물리 연구 아웃풋에서는 국내 최정상급입니다.",
        subtitle: "포스텍: 소수정예 밀착 지도 + 신소재·화공·물리 최정상",
      },
      {
        id: "fl-23",
        chapter: "CH 03 · 과기원 vs 서울대",
        location: "서울 관악구 · 서울대학교",
        photoSlug: "snu",
        photoIdx: 3,
        motion: "pan-left",
        narration: "반면 서울대 60퍼센트는 서울 생활 인프라와 문·이과·법·경영까지 어우러지는 종합대 네트워크를 선택했습니다. 순수 연구·창업이면 과기원, 확장성이면 서울대입니다.",
        subtitle: "순수 연구·창업 올인 = 과기원 | 서울 인프라·종합 네트워크 = 서울대",
      },

      // ==================== CH 04: 반수 · 재수 vs 편입 vs 복전 (9 cuts) ====================
      {
        id: "fl-24",
        chapter: "CH 04 · 반수 · 편입 · 복전 현실",
        location: "서울 서대문구 · 연세대학교",
        photoSlug: "yonsei",
        photoIdx: 3,
        motion: "zoom-in",
        narration: "네 번째, 대학 붙고 나서 3월 되자마자 에타를 도배하는 글! 반수할까, 편입할까, 그냥 다닐까입니다.",
        subtitle: "CH 04. 3월 에타 도배글 1위 — 반수 vs 편입 vs 그냥 다니기",
        bigTitle: "CH 04. 반수 vs 편입 현실",
        bigSub: "선배들이 제발 하지 말라고 뜯어말리는 최악의 실수",
      },
      {
        id: "fl-25",
        chapter: "CH 04 · 반수 · 편입 · 복전 현실",
        location: "서울 성북구 · 고려대학교",
        photoSlug: "korea",
        photoIdx: 3,
        motion: "pan-right",
        narration: "선배들이 제일 뜯어말리는 실수 1위가 바로 1학기 학고 반수입니다. 돌아왔을 때 학점 1점대 찍혀 있으면 진짜 복구하는 데 2년 걸립니다.",
        subtitle: "최악의 실수 1위: ‘1학기 학고 반수’ — 돌아오면 복구 불가!",
      },
      {
        id: "fl-26",
        chapter: "CH 04 · 반수 · 편입 · 복전 현실",
        location: "서울 동작구 · 숭실대학교",
        photoSlug: "soongsil",
        photoIdx: 2,
        motion: "zoom-out",
        voice: "female",
        narration: "반수를 하더라도 최소 학점 12에서 15학점만 듣고, 교양 꿀강으로 3점대 중반은 깔아둔 뒤 2학기 휴학하는 게 불문율입니다.",
        subtitle: "반수 정석: 최소학점 3.5 방어 후 2학기 휴학이 국룰!",
        quoteCard: {
          sourceLabel: "에브리타임 · 반수 경험자 23학번",
          sourceTone: "eta",
          headline: "무조건 3점대 깔아두고 반수해라",
          body: "“수능 당일 컨디션 변수 너무 큼. 학고 맞고 돌아온 동기들 보니까 멘탈 박살나서 결국 휴학 연장하더라.”",
        },
      },
      {
        id: "fl-27",
        chapter: "CH 04 · 반수 · 편입 · 복전 현실",
        location: "서울 동대문구 · 경희대학교",
        photoSlug: "khu",
        photoIdx: 2,
        motion: "pan-left",
        narration: "그럼 편입은 어떨까요? 수능 5과목보다 편입 영어와 수학 1~2과목에 집중할 수 있어, 국어·탐구가 약한 학생에겐 강력한 역전 카드입니다.",
        subtitle: "편입: 국어·탐구 약하고 영어·수학 강한 학생의 역전 카드",
      },
      {
        id: "fl-28",
        chapter: "CH 04 · 반수 · 편입 · 복전 현실",
        location: "경기 용인시 · 단국대학교",
        photoSlug: "dankook",
        photoIdx: 1,
        motion: "zoom-in",
        narration: "다만 인서울 주요대 편입 경쟁률은 30 대 1이 기본이고, 3학년 진입 후 전공 학점을 몰아 들어야 해서 1년 더 다닐 각오도 필요합니다.",
        subtitle: "단점: 인서울 편입 경쟁률 30:1 기본 + 3학년 전공 몰아듣기",
      },
      {
        id: "fl-29",
        chapter: "CH 04 · 반수 · 편입 · 복전 현실",
        location: "부산 금정구 · 부산대학교",
        photoSlug: "pnu",
        photoIdx: 2,
        motion: "pan-right",
        narration: "그래서 딱 1단계만 올리려고 1년 태우는 것보다, 차라리 현 대학에서 학점 4점대와 인턴·자격증을 쌓는 게 취업 시장에선 훨씬 빨리 이깁니다.",
        subtitle: "애매한 한 급간 반수보다 ‘현 대학 학점 + 인턴’이 빠릅니다",
      },

      // ==================== CH 05: 통학 vs 자취 · 기숙사 & 최종 요약 (11 cuts) ====================
      {
        id: "fl-30",
        chapter: "CH 05 · 통학 · 자취 · 최종 공식",
        location: "경기 수원시 · 아주대학교",
        photoSlug: "ajou",
        photoIdx: 1,
        motion: "zoom-in",
        narration: "마지막 다섯 번째! 신입생들이 입학 전 제일 우습게 봤다가 피 눈물 흘리는 것, 바로 통학 거리와 자취입니다.",
        subtitle: "CH 05. 신입생이 제일 우습게 봤다가 피눈물 흘리는 ‘통학’",
        bigTitle: "CH 05. 통학 vs 자취 현실",
        bigSub: "왕복 3시간 통학이 학점을 어떻게 박살내는가",
      },
      {
        id: "fl-31",
        chapter: "CH 05 · 통학 · 자취 · 최종 공식",
        location: "인천 미추홀구 · 인하대학교",
        photoSlug: "inha",
        photoIdx: 2,
        motion: "pan-left",
        narration: "편도 1시간 20분 이상, 특히 환승 2번이 넘어가는 순간부터 아침 1교시는 지옥이 됩니다. 하루 3시간씩 길바닥에 버리는 셈이죠.",
        subtitle: "편도 1시간 20분 + 환승 2회 = 하루 3시간 체력 증발!",
      },
      {
        id: "fl-32",
        chapter: "CH 05 · 통학 · 자취 · 최종 공식",
        location: "서울 중구 · 동국대학교",
        photoSlug: "dongguk",
        photoIdx: 2,
        motion: "zoom-out",
        voice: "female",
        narration: "그렇다고 무작정 자취하면 요즘 서울 대학가 원룸은 관리비 포함 월 60에서 70만 원, 식비까지 하면 1년에 천만 원이 훌쩍 넘습니다.",
        subtitle: "서울 원룸 월세·관리비 60~70만 원 — 1년 자취비 천만 원 시대",
        quoteCard: {
          sourceLabel: "에브리타임 · 통학러 & 자취러 결론",
          sourceTone: "eta",
          headline: "1학기 기숙사 → 2학기 시간표 몰아넣기가 베스트",
          body: "“1학년은 기숙사 노리고, 통학할 거면 주3~4일 공강 시간표로 몰아야 살만함. 반지하·1층 원룸은 절대 비추!”",
        },
      },
      {
        id: "fl-33",
        chapter: "CH 05 · 통학 · 자취 · 최종 공식",
        location: "대구 북구 · 경북대학교",
        photoSlug: "knu",
        photoIdx: 2,
        motion: "pan-right",
        narration: "그래서 오늘 5가지 팩트폭격 핵심 공식 딱 4줄로 압축해 드립니다. 스크린샷 찍어 두세요!",
        subtitle: "2026 대학 생존 공식 4줄 압축 — 지금 바로 저장하세요!",
        bulletBox: {
          title: "2026 대학 선택 · 생존 공식 4줄 요약",
          items: [
            "1. 문과 → 원서 전 ‘경영·컴공 복수전공 컷’ 무조건 체크",
            "2. 이과 → 애매한 한 급간보다 전공(반도체·전화기·메디컬)",
            "3. 반수 → 학고 반수 절대 금지! 3.5 방어 후 결정",
            "4. 동급 라인 → 무조건 통학 30분↓ · 기숙사 · 등록금 우선",
          ],
        },
      },
      {
        id: "fl-34",
        chapter: "OUTRO · 직접 비교해보기",
        location: "서울 관악구 · 서울대 vs 연세대",
        photoSlug: "snu",
        photoIdx: 4,
        splitRightSlug: "yonsei",
        splitRightIdx: 2,
        splitLeftLabel: "실제 동시합격 DB",
        splitRightLabel: "대학별 익명 토론판",
        motion: "zoom-in",
        narration: "지금 고민 중인 두 대학이 있다면 크로스어드밋에서 실제 동시합격 비율과 학과별 로우데이터, 익명 토론판까지 10초 만에 무료로 비교해 보세요.",
        subtitle: "고민 중인 두 대학, CrossAdmit에서 10초 만에 무료 비교!",
        ctaUrl: "crossadmit.com/vs — 31,427건 실측 DB · 익명 토론",
      },
      {
        id: "fl-35",
        chapter: "OUTRO · 댓글 투표",
        location: "서울 성동구 · 한양대학교",
        photoSlug: "hanyang",
        photoIdx: 4,
        motion: "zoom-out",
        narration: "여러분은 문과 간판, 이과 학과, 통학 거리 중 딱 하나만 고른다면 무엇이 1순위인가요? 댓글로 알려주시면 다음 영상에서 바로 분석해 드리겠습니다. 감사합니다!",
        subtitle: "간판 vs 학과 vs 통학, 당신의 1순위는? 댓글로 남겨주세요!",
        ctaUrl: "crossadmit.com",
      },
    ],
    youtube: {
      title: "[5분 초압축] 2026 대학 선택 모르면 손해보는 5가지 — 문과 vs 이과 · 인서울 · 반수·편입·통학",
      description:
        "군더더기 0%! 에브리타임·디씨 4년제갤에서 제일 많이 싸우고 후회하는 5가지 주제를 CrossAdmit 실데이터와 함께 빠르게 압축 정리했습니다.\n\n⏱️ 챕터\n00:00 인트로 — 배치표만 보고 찍으면 후회하는 이유\n00:18 CH 01. 문과 간판 vs 이과 공대 & 복수전공 생존법 (서강대 vs 성균관대)\n01:15 CH 02. 중경외시 · 건동홍 · 인아 · 국숭세단 실측 비교\n02:35 CH 03. 과기원(KAIST·POSTECH) vs 서울대 (n=300)\n03:25 CH 04. 반수·학고 반수 vs 편입 현실\n04:20 CH 05. 통학 vs 자취 & 2026 생존 공식 4줄 요약\n\n📊 내가 고민 중인 두 대학 무료 비교 & 익명 토론:\n👉 https://www.crossadmit.com/vs\n\n#대학선택 #입시 #수능 #문과 #이과 #중경외시 #건동홍 #인아 #카이스트 #반수 #편입 #에브리타임 #CrossAdmit",
      tags: [
        "대학선택",
        "대학비교",
        "입시",
        "수능",
        "문과",
        "이과",
        "중경외시",
        "건동홍",
        "국숭세단",
        "인하대",
        "아주대",
        "카이스트",
        "서강대",
        "성균관대",
        "반수",
        "편입",
        "통학",
        "에브리타임",
        "CrossAdmit",
      ],
      pinnedComment:
        "대학 간판 vs 학과(전공) vs 통학거리 — 딱 하나만 고른다면 여러분의 1순위는 무엇인가요? 댓글로 알려주세요! 👉 https://www.crossadmit.com/vs",
    },
  },
];

async function main() {
  const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];
  const targets = only ? PROJECTS.filter((p) => p.key === only) : PROJECTS;
  if (targets.length === 0) {
    console.error("No matching project for --only=" + only);
    process.exit(1);
  }
  for (const proj of targets) {
    await renderProject(proj);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
