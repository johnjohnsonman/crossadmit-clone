/**
 * CrossAdmit Real-Photography Documentary & Viral Video Pack Renderer
 *
 * Zero AI-cartoon graphics — uses 100% verified REAL campus photographs
 * from out/real-photo-cache/ with smooth FFmpeg Ken Burns camera motion,
 * split-screen real-photo comparisons, dual-voice Korean neural narration
 * (InJoonNeural + SunHiNeural for contrasting Everytime/DC student quotes),
 * and restrained broadcast-news / Korean YouTube essay typography.
 *
 * Outputs in out/viral-realphoto/:
 *  1. 01-short-snu-vs-ajou-shock-ko.mp4          (9:16, ~48s)
 *  2. 02-short-jigeoguk-vs-inseoul-ko.mp4        (9:16, ~55s)
 *  3. 03-longform-dc4gal-eta-2026-debate-16x9.mp4 (16:9, 5m30s+ / 330s+)
 *  + Ready-to-upload thumbnails & YouTube/Instagram metadata JSONs.
 *
 * Usage:
 *   npx tsx scripts/renderRealPhotoViralPack.ts --only=short1
 *   npx tsx scripts/renderRealPhotoViralPack.ts --only=short2
 *   npx tsx scripts/renderRealPhotoViralPack.ts --only=longform
 *   npx tsx scripts/renderRealPhotoViralPack.ts
 */

import fs from "fs";
import path from "path";
import os from "os";
import { execFileSync } from "child_process";
import sharp from "sharp";

const EDGE_TTS = "C:\\Users\\p\\AppData\\Local\\Programs\\Python\\Python312\\Scripts\\edge-tts.exe";
const FONT = "Malgun Gothic, Apple SD Gothic Neo, Noto Sans KR, sans-serif";
const PHOTO_DIR = path.join(process.cwd(), "out", "real-photo-cache");
const OUT_DIR = path.join(process.cwd(), "out", "viral-realphoto");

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
  sourceLabel: string; // e.g. "에브리타임 · 재학생 익명" or "디씨 4년제갤 · ㅇㅇ"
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
  photoIdx?: number; // 1-based index into cached photos
  splitRightSlug?: string; // If set, renders a real-photo split screen!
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

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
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
  return Math.max(0.8, parseFloat(out) || 4.0);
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
  // Fallback to snu_1.jpg if ever missing
  const fallback = cachedManifest?.snu?.[0]?.file;
  if (fallback && fs.existsSync(fallback)) return fallback;
  throw new Error(`No cached real photo found for ${slug}`);
}

const logoCache = new Map<string, string | null>();
async function loadLogoUri(slug?: string): Promise<string | null> {
  if (!slug) return null;
  if (logoCache.has(slug)) return logoCache.get(slug)!;
  const exts = [".png", ".jpg", ".jpeg", ".webp"];
  for (const ext of exts) {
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

/**
 * Prepares a crisp, full-bleed real photo canvas at exact target resolution.
 * Supports single full-bleed real photo OR real split-screen photo duel.
 * (Paired with FFmpeg cubic `perspective` filter for 100% sub-pixel shake-free motion!)
 */
async function prepareBeatBaseImage(
  beat: BeatSpec,
  targetW: number,
  targetH: number,
  outPath: string
): Promise<void> {
  const workW = targetW;
  const workH = targetH;

  const leftFile = getPhotoPath(beat.photoSlug, beat.photoIdx || 1);

  if (!beat.splitRightSlug) {
    await sharp(leftFile)
      .resize(workW, workH, { fit: "cover", position: "attention" })
      .modulate({ brightness: 0.92, saturation: 1.06 })
      .jpeg({ quality: 92 })
      .toFile(outPath);
    return;
  }

  const rightFile = getPhotoPath(beat.splitRightSlug, beat.splitRightIdx || 1);

  if (targetW > targetH) {
    // 16:9 side-by-side real photo split
    const halfW = Math.floor(workW / 2);
    const [leftBuf, rightBuf] = await Promise.all([
      sharp(leftFile).resize(halfW, workH, { fit: "cover", position: "attention" }).toBuffer(),
      sharp(rightFile).resize(workW - halfW, workH, { fit: "cover", position: "attention" }).toBuffer(),
    ]);
    const dividerSvg = Buffer.from(
      `<svg width="${workW}" height="${workH}" xmlns="http://www.w3.org/2000/svg"><rect x="${halfW - 3}" y="0" width="6" height="${workH}" fill="#FFFFFF"/></svg>`
    );
    await sharp({
      create: { width: workW, height: workH, channels: 3, background: { r: 16, g: 16, b: 18 } },
    })
      .composite([
        { input: leftBuf, left: 0, top: 0 },
        { input: rightBuf, left: halfW, top: 0 },
        { input: dividerSvg, left: 0, top: 0 },
      ])
      .modulate({ brightness: 0.91, saturation: 1.05 })
      .jpeg({ quality: 92 })
      .toFile(outPath);
  } else {
    // 9:16 top/bottom real photo split
    const halfH = Math.floor(workH / 2);
    const [topBuf, botBuf] = await Promise.all([
      sharp(leftFile).resize(workW, halfH, { fit: "cover", position: "attention" }).toBuffer(),
      sharp(rightFile).resize(workW, workH - halfH, { fit: "cover", position: "attention" }).toBuffer(),
    ]);
    const dividerSvg = Buffer.from(
      `<svg width="${workW}" height="${workH}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="${halfH - 3}" width="${workW}" height="6" fill="#FFFFFF"/></svg>`
    );
    await sharp({
      create: { width: workW, height: workH, channels: 3, background: { r: 16, g: 16, b: 18 } },
    })
      .composite([
        { input: topBuf, left: 0, top: 0 },
        { input: botBuf, left: 0, top: halfH },
        { input: dividerSvg, left: 0, top: 0 },
      ])
      .modulate({ brightness: 0.91, saturation: 1.05 })
      .jpeg({ quality: 92 })
      .toFile(outPath);
  }
}

/**
 * Renders bold, super-readable broadcast-documentary transparent PNG overlays
 * (large subtitles, crisp location/chapter pills, bold data & Everytime/DC cards).
 */
async function renderBeatOverlayPng(
  beat: BeatSpec,
  W: number,
  H: number,
  outPng: string
): Promise<void> {
  const isVertical = H > W;
  const leftLogo = beat.dataCard ? await loadLogoUri(beat.dataCard.leftLogo) : null;
  const rightLogo = beat.dataCard ? await loadLogoUri(beat.dataCard.rightLogo) : null;

  const parts: string[] = [];

  // 1. Subtle cinematic top & bottom gradient scrims
  parts.push(`
    <defs>
      <linearGradient id="topScrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.68"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="botScrim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
        <stop offset="48%" stop-color="#000000" stop-opacity="0.62"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.88"/>
      </linearGradient>
      <filter id="softShadow" x="-10%" y="-10%" width="120%" height="125%">
        <feDropShadow dx="0" dy="8" stdDeviation="14" flood-color="#000000" flood-opacity="0.42"/>
      </filter>
    </defs>
    <rect x="0" y="0" width="${W}" height="${isVertical ? 290 : 195}" fill="url(#topScrim)"/>
    <rect x="0" y="${H - (isVertical ? 640 : 370)}" width="${W}" height="${isVertical ? 640 : 370}" fill="url(#botScrim)"/>
  `);

  // 2. Top-left documentary location pill (BIG & CRISP) + top-right chapter / brand tag
  const locText = beat.location;
  const locFont = isVertical ? 31 : 28;
  const locW = Math.min(W - 80, Math.max(300, Math.round(locText.length * (locFont * 0.88) + 84)));
  const locX = isVertical ? 40 : 48;
  const locY = isVertical ? 70 : 34;
  const locH = isVertical ? 64 : 56;
  parts.push(`
    <g>
      <rect x="${locX}" y="${locY}" width="${locW}" height="${locH}" rx="12" fill="rgba(15,15,18,0.80)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
      <circle cx="${locX + 30}" cy="${locY + Math.round(locH / 2)}" r="${isVertical ? 8 : 7}" fill="#FDE047"/>
      <text x="${locX + 52}" y="${locY + Math.round(locH * 0.67)}" font-family="${FONT}" font-size="${locFont}" font-weight="900" fill="#FFFFFF">${escXml(locText)}</text>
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

  // Split-screen photo labels (BIG & BOLD)
  if (beat.splitRightSlug && beat.splitLeftLabel && beat.splitRightLabel) {
    if (isVertical) {
      parts.push(`
        <rect x="40" y="158" width="380" height="62" rx="10" fill="rgba(17,17,17,0.84)"/>
        <text x="230" y="201" text-anchor="middle" font-family="${FONT}" font-size="35" font-weight="900" fill="#FFFFFF">${escXml(beat.splitLeftLabel)}</text>
        <rect x="40" y="${Math.round(H / 2) + 28}" width="380" height="62" rx="10" fill="rgba(17,17,17,0.84)"/>
        <text x="230" y="${Math.round(H / 2) + 71}" text-anchor="middle" font-family="${FONT}" font-size="35" font-weight="900" fill="#FFFFFF">${escXml(beat.splitRightLabel)}</text>
      `);
    } else {
      parts.push(`
        <rect x="48" y="106" width="360" height="58" rx="10" fill="rgba(17,17,17,0.84)"/>
        <text x="228" y="146" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="900" fill="#FFFFFF">${escXml(beat.splitLeftLabel)}</text>
        <rect x="${W - 408}" y="106" width="360" height="58" rx="10" fill="rgba(17,17,17,0.84)"/>
        <text x="${W - 228}" y="146" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="900" fill="#FFFFFF">${escXml(beat.splitRightLabel)}</text>
      `);
    }
  }

  // 3. Optional Center Editorial Title Card (BIG & BOLD)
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
        <rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="20" fill="rgba(15,15,18,0.84)" stroke="rgba(255,255,255,0.28)" stroke-width="2.5"/>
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

  // 4. Optional Clean Broadcast Data Infographic Card (LARGE & PUNCHY)
  if (beat.dataCard) {
    const d = beat.dataCard;
    const cardW = isVertical ? W - 64 : 1260;
    const cardH = isVertical ? 500 : 410;
    const cardX = Math.round((W - cardW) / 2);
    const cardY = isVertical ? 600 : 310;
    const barW = cardW - 88;
    const leftBarW = Math.max(120, Math.round((barW * d.leftPct) / 100));
    const rightBarW = barW - leftBarW;
    const logoSize = isVertical ? 88 : 92;

    parts.push(`
      <g filter="url(#softShadow)">
        <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="20" fill="rgba(255,255,255,0.97)" stroke="#18181B" stroke-width="4"/>
        <rect x="${cardX + 40}" y="${cardY + 30}" width="${Math.min(cardW - 80, Math.round(d.kicker.length * 24 + 54))}" height="48" rx="10" fill="#18181B"/>
        <text x="${cardX + 64}" y="${cardY + 63}" font-family="${FONT}" font-size="26" font-weight="900" fill="#FDE047">${escXml(d.kicker)}</text>

        <!-- Left School -->
        ${
          leftLogo
            ? `<image href="${leftLogo}" x="${cardX + 40}" y="${cardY + 104}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>`
            : ""
        }
        <text x="${cardX + (leftLogo ? 40 + logoSize + 18 : 44)}" y="${cardY + 148}" font-family="${FONT}" font-size="${isVertical ? 42 : 42}" font-weight="900" fill="#111111">${escXml(d.leftName)}</text>
        <text x="${cardX + (leftLogo ? 40 + logoSize + 18 : 44)}" y="${cardY + 214}" font-family="${FONT}" font-size="${isVertical ? 62 : 64}" font-weight="900" fill="${d.leftColor}">${d.leftPct}%</text>

        <!-- Right School -->
        ${
          rightLogo
            ? `<image href="${rightLogo}" x="${cardX + cardW - 40 - logoSize}" y="${cardY + 104}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>`
            : ""
        }
        <text x="${cardX + cardW - (rightLogo ? 40 + logoSize + 18 : 44)}" y="${cardY + 148}" text-anchor="end" font-family="${FONT}" font-size="${isVertical ? 42 : 42}" font-weight="900" fill="#111111">${escXml(d.rightName)}</text>
        <text x="${cardX + cardW - (rightLogo ? 40 + logoSize + 18 : 44)}" y="${cardY + 214}" text-anchor="end" font-family="${FONT}" font-size="${isVertical ? 62 : 64}" font-weight="900" fill="${d.rightColor}">${d.rightPct}%</text>

        <!-- Split Bar -->
        <rect x="${cardX + 44}" y="${cardY + (isVertical ? 268 : 244)}" width="${barW}" height="${isVertical ? 76 : 68}" rx="14" fill="#E4E4E7"/>
        <rect x="${cardX + 44}" y="${cardY + (isVertical ? 268 : 244)}" width="${leftBarW}" height="${isVertical ? 76 : 68}" rx="12" fill="${d.leftColor}"/>
        <rect x="${cardX + 44 + leftBarW}" y="${cardY + (isVertical ? 268 : 244)}" width="${rightBarW}" height="${isVertical ? 76 : 68}" rx="12" fill="${d.rightColor}"/>
        <rect x="${cardX + 44 + leftBarW - 3}" y="${cardY + (isVertical ? 268 : 244)}" width="6" height="${isVertical ? 76 : 68}" fill="#FFFFFF"/>

        <text x="${cardX + 44}" y="${cardY + cardH - 36}" font-family="${FONT}" font-size="${isVertical ? 28 : 28}" font-weight="800" fill="#3F3F46">${escXml(d.sampleNote)}</text>
      </g>
    `);
  }

  // 5. Optional Authentic Everytime / DC 4-Year-College Community Comment Card (BIGGER TEXT!)
  if (beat.quoteCard) {
    const q = beat.quoteCard;
    const accent = q.sourceTone === "eta" ? "#C62917" : "#293A80";
    const bodyLines = wrapKorean(q.body, isVertical ? 18 : 28);
    const bFont = isVertical ? 36 : 34;
    const bLineH = isVertical ? 54 : 50;
    const cardW = isVertical ? W - 64 : 1240;
    const cardH = 186 + bodyLines.length * bLineH;
    const cardX = Math.round((W - cardW) / 2);
    const cardY = isVertical ? 580 : 300;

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

  // 6. Optional Summary Bullet Card (BIG & CLEAR)
  if (beat.bulletBox) {
    const b = beat.bulletBox;
    const cardW = isVertical ? W - 64 : 1420;
    const iFont = isVertical ? 36 : 38;
    const iLineH = isVertical ? 82 : 76;
    const cardH = 148 + b.items.length * iLineH;
    const cardX = Math.round((W - cardW) / 2);
    const cardY = isVertical ? 500 : 240;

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

  // 7. Optional Clean URL Pill above subtitles on final beat (BIGGER)
  if (beat.ctaUrl) {
    const urlFont = isVertical ? 34 : 34;
    const urlW = Math.min(W - 64, Math.round(beat.ctaUrl.length * 22 + 90));
    const urlY = isVertical ? H - 510 : H - 285;
    parts.push(`
      <g filter="url(#softShadow)">
        <rect x="${Math.round((W - urlW) / 2)}" y="${urlY}" width="${urlW}" height="70" rx="14" fill="#FDE047" stroke="#111111" stroke-width="3.5"/>
        <text x="${Math.round(W / 2)}" y="${urlY + 47}" text-anchor="middle" font-family="${FONT}" font-size="${urlFont}" font-weight="900" fill="#111111">${escXml(beat.ctaUrl)}</text>
      </g>
    `);
  }

  // 8. HUGE, ULTRA-READABLE KOREAN BROADCAST LOWER-THIRD SUBTITLE!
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
      <rect x="${Math.round((W - pillW) / 2)}" y="${Math.round(pillY)}" width="${pillW}" height="${pillH}" rx="18" fill="rgba(10,10,14,0.84)" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>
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
 * Renders one beat into a 100% SHAKE-FREE MP4 segment using FFmpeg `perspective`
 * with cubic sub-pixel floating-point interpolation (zero integer-pixel zoompan jitter!).
 */
async function renderBeatClip(
  beat: BeatSpec,
  W: number,
  H: number,
  defaultRate: string,
  tmpDir: string,
  idx: number
): Promise<{ mp4: string; duration: number }> {
  const fps = 24;
  const tag = String(idx).padStart(3, "0");
  const mp3Path = path.join(tmpDir, `beat_${tag}.mp3`);
  const baseJpg = path.join(tmpDir, `beat_${tag}_base.jpg`);
  const overlayPng = path.join(tmpDir, `beat_${tag}_ov.png`);
  const clipMp4 = path.join(tmpDir, `beat_${tag}.mp4`);

  const rawAudioDur = synthesizeEdgeTts(
    beat.narration,
    beat.voice || "male",
    beat.rate || defaultRate,
    mp3Path
  );
  const padSec = 0.24;
  const clipDur = Number((rawAudioDur + padSec).toFixed(3));
  const frames = Math.max(24, Math.ceil(clipDur * fps));

  await Promise.all([
    prepareBeatBaseImage(beat, W, H, baseJpg),
    renderBeatOverlayPng(beat, W, H, overlayPng),
  ]);

  // 100% sub-pixel floating-point cubic camera motion (ZERO shaking / jitter!)
  let perspExpr = "";
  const p = `min(1,in/${frames})`;
  if (beat.motion === "zoom-in") {
    const m = `(0.025*${p})`;
    perspExpr = `perspective=x0='${m}*W':y0='${m}*H':x1='W-${m}*W':y1='${m}*H':x2='${m}*W':y2='H-${m}*H':x3='W-${m}*W':y3='H-${m}*H':interpolation=cubic:sense=source:eval=frame`;
  } else if (beat.motion === "zoom-out") {
    const m = `(0.025*(1-${p}))`;
    perspExpr = `perspective=x0='${m}*W':y0='${m}*H':x1='W-${m}*W':y1='${m}*H':x2='${m}*W':y2='H-${m}*H':x3='W-${m}*W':y3='H-${m}*H':interpolation=cubic:sense=source:eval=frame`;
  } else if (beat.motion === "pan-right") {
    const dx = `(0.04*${p})`;
    perspExpr = `perspective=x0='${dx}*W':y0='0.02*H':x1='(0.96+${dx})*W':y1='0.02*H':x2='${dx}*W':y2='0.98*H':x3='(0.96+${dx})*W':y3='0.98*H':interpolation=cubic:sense=source:eval=frame`;
  } else {
    const dx = `(0.04*(1-${p}))`;
    perspExpr = `perspective=x0='${dx}*W':y0='0.02*H':x1='(0.96+${dx})*W':y1='0.02*H':x2='${dx}*W':y2='0.98*H':x3='(0.96+${dx})*W':y3='0.98*H':interpolation=cubic:sense=source:eval=frame`;
  }

  const fadeOutStart = Math.max(0.1, clipDur - 0.18).toFixed(2);
  // NEVER fade in from black at t=0.0s — Instagram Reels uses frame 0 as default cover thumbnail!
  const vf = `[0:v]${perspExpr},format=rgba[bg];[bg][1:v]overlay=0:0:format=auto,fade=t=out:st=${fadeOutStart}:d=0.18,format=yuv420p[vout]`;
  const af = `[2:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=${padSec}[aout]`;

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
      baseJpg,
      "-i",
      overlayPng,
      "-i",
      mp3Path,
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

  return { mp4: clipMp4, duration: clipDur };
}

/**
 * Generates a high-CTR real-photography thumbnail PNG (1280x720 for 16:9, 1080x1920 for 9:16).
 */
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
        <stop offset="50%" stop-color="#000000" stop-opacity="0.52"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.82"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#tg)"/>
    ${
      isVertical
        ? `<rect x="0" y="${Math.floor(H / 2) - 4}" width="${W}" height="8" fill="#FFFFFF"/>`
        : `<rect x="${Math.floor(W / 2) - 4}" y="0" width="8" height="${H}" fill="#FFFFFF"/>`
    }
    <rect x="${isVertical ? 80 : 60}" y="${isVertical ? 640 : 140}" width="${isVertical ? 540 : 480}" height="58" rx="10" fill="#FDE047"/>
    <text x="${isVertical ? 350 : 300}" y="${isVertical ? 679 : 178}" text-anchor="middle" font-family="${FONT}" font-size="30" font-weight="900" fill="#111111">${escXml(proj.thumbTopBadge)}</text>
    <text x="${isVertical ? 80 : 60}" y="${isVertical ? 810 : 308}" font-family="${FONT}" font-size="${isVertical ? 86 : 82}" font-weight="900" fill="#FFFFFF" stroke="#000000" stroke-width="10" paint-order="stroke">${escXml(proj.thumbHeadline1)}</text>
    <text x="${isVertical ? 80 : 60}" y="${isVertical ? 920 : 416}" font-family="${FONT}" font-size="${isVertical ? 86 : 82}" font-weight="900" fill="#FDE047" stroke="#000000" stroke-width="10" paint-order="stroke">${escXml(proj.thumbHeadline2)}</text>
    <rect x="${isVertical ? 60 : 60}" y="${isVertical ? 980 : 478}" width="${isVertical ? W - 120 : 1160}" height="74" rx="12" fill="rgba(15,15,18,0.86)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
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
  const tmpDir = path.join(os.tmpdir(), `ca-realphoto-${proj.key}-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  console.log(`\n🎬 Rendering [${proj.key}] ${proj.filename} (${W}x${H}, ${proj.beats.length} real-photo beats)...`);

  const clips: Array<{ mp4: string; duration: number }> = [];
  for (let i = 0; i < proj.beats.length; i++) {
    const res = await renderBeatClip(proj.beats[i], W, H, proj.defaultRate, tmpDir, i);
    clips.push(res);
    if ((i + 1) % 5 === 0 || i === proj.beats.length - 1) {
      const acc = clips.reduce((s, c) => s + c.duration, 0);
      console.log(`   Beat ${i + 1}/${proj.beats.length} done (running total: ${acc.toFixed(1)}s)`);
    }
  }

  // Concat all beat clips into raw master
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

  // Add subtle, warm documentary ambient chord bed underneath crisp voiceover
  const finalMp4 = path.join(OUT_DIR, proj.filename);
  const bedExpr =
    `0.014*(sin(2*PI*130.81*t)+0.65*sin(2*PI*196.00*t)+0.45*sin(2*PI*246.94*t)+0.35*sin(2*PI*329.63*t)*(0.5+0.5*sin(2*PI*0.18*t)))*min(1,t/1.2)*min(1,(${totalDur.toFixed(2)}-t)/1.5)`;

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
      "[0:a]volume=1.25[vo];[1:a]lowpass=f=900,volume=0.55[bg];[vo][bg]amix=inputs=2:duration=first:dropout_transition=1,loudnorm=I=-15:TP=-1.5[aout]",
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

  // Generate thumbnail & sample QA screenshots from actual rendered MP4
  const thumbPath = path.join(OUT_DIR, proj.filename.replace(/\.mp4$/, "-thumb.png"));
  await renderRealPhotoThumbnail(proj, thumbPath);

  const qaFrame1 = path.join(OUT_DIR, proj.filename.replace(/\.mp4$/, "-qa1.png"));
  const qaFrame2 = path.join(OUT_DIR, proj.filename.replace(/\.mp4$/, "-qa2.png"));
  execFileSync("ffmpeg", ["-y", "-ss", String(Math.min(12, totalDur * 0.25)), "-i", finalMp4, "-frames:v", "1", qaFrame1], { stdio: "pipe" });
  execFileSync("ffmpeg", ["-y", "-ss", String(Math.min(totalDur - 5, totalDur * 0.62)), "-i", finalMp4, "-frames:v", "1", qaFrame2], { stdio: "pipe" });

  // Save metadata JSON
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
    `✅ DONE [${proj.key}] -> ${finalMp4} (${Math.floor(totalDur / 60)}m${Math.floor(totalDur % 60)}s, ${sizeMb} MB)`
  );
}

// ===========================================================================
// THE 3 VIRAL REAL-PHOTO VIDEO PROJECTS
// ===========================================================================
const PROJECTS: VideoProject[] = [
  // -------------------------------------------------------------------------
  // VIDEO 1 (SHORT 1): 서울대 붙고 아주대 간다? 79% 대반전 (9:16, ~48초)
  // -------------------------------------------------------------------------
  {
    key: "short1",
    filename: "01-short-snu-vs-ajou-shock-ko.mp4",
    aspect: "9:16",
    defaultRate: "+10%",
    thumbSlugLeft: "snu",
    thumbSlugRight: "ajou",
    thumbTopBadge: "2026 입시 실측 데이터 반전",
    thumbHeadline1: "서울대 붙고",
    thumbHeadline2: "아주대 간다?!",
    thumbSub: "실제 동시합격자 79%가 아주대를 고른 충격 이유",
    beats: [
      {
        id: "s1-1",
        location: "서울 관악구 · 서울대학교",
        photoSlug: "snu",
        photoIdx: 1,
        splitRightSlug: "ajou",
        splitRightIdx: 1,
        splitLeftLabel: "서울대학교",
        splitRightLabel: "아주대학교",
        motion: "zoom-in",
        narration: "서울대랑 아주대, 둘 다 합격하면 도대체 누가 아주대를 갈까요?",
        subtitle: "서울대 vs 아주대, 둘 다 붙으면 누가 아주대 감?",
        bigTitle: "서울대 붙고 아주대 간다?",
        bigSub: "말도 안 되는 소리 같지만 실제 데이터는 정반대였습니다",
      },
      {
        id: "s1-2",
        location: "경기 수원시 · 아주대학교 캠퍼스",
        photoSlug: "ajou",
        photoIdx: 1,
        motion: "zoom-out",
        narration: "그런데 크로스어드밋 실제 동시합격 데이터를 열어보니 충격적인 결과가 나왔습니다.",
        subtitle: "실제 동시합격 데이터 결과는 충격 그 자체였습니다",
      },
      {
        id: "s1-3",
        location: "서울 관악구 · 서울대학교 vs 아주대학교",
        photoSlug: "snu",
        photoIdx: 2,
        splitRightSlug: "ajou",
        splitRightIdx: 2,
        splitLeftLabel: "서울대 21%",
        splitRightLabel: "아주대 79%",
        motion: "zoom-in",
        narration: "서울대학교 21퍼센트, 아주대학교 79퍼센트. 열 명 중 여덟 명 가까이가 서울대를 버리고 아주대를 선택했습니다.",
        subtitle: "서울대 21% vs 아주대 79% — 압도적인 아주대 승리",
        dataCard: {
          kicker: "CrossAdmit 실제 동시합격 결과",
          leftName: "서울대학교",
          leftPct: 21,
          leftColor: "#1D4ED8",
          leftLogo: "snu",
          rightName: "아주대학교",
          rightPct: 79,
          rightColor: "#0F766E",
          rightLogo: "ajou",
          sampleNote: "실제 복수합격 등록 데이터 기준 · crossadmit.com/vs/snu-vs-ajou",
        },
      },
      {
        id: "s1-4",
        location: "경기 수원시 · 아주대학교",
        photoSlug: "ajou",
        photoIdx: 2,
        motion: "pan-right",
        narration: "도대체 왜 이런 일이 벌어질까요? 개별 합격 학과를 열어보면 딱 1초 만에 이해됩니다.",
        subtitle: "개별 합격 학과를 열어보면 1초 만에 납득됩니다",
      },
      {
        id: "s1-5",
        location: "서울 관악구 · 서울대학교 캠퍼스",
        photoSlug: "snu",
        photoIdx: 3,
        motion: "zoom-in",
        voice: "female",
        narration: "동시합격 기록 대부분이 서울대 자연대나 공대, 그리고 아주대 의예과 조합이기 때문입니다.",
        subtitle: "핵심 반전: 서울대 공대·자연대 vs 아주대 의예과!",
        quoteCard: {
          sourceLabel: "실제 CrossAdmit 동시합격 기록",
          sourceTone: "eta",
          headline: "서울대 공대·생명 vs 아주대 의예과",
          body: "“서울대 간판도 아쉽지만 전문직 면허와 수도권 아주대병원 수련 인프라를 보고 의예과로 최종 등록했습니다.”",
        },
      },
      {
        id: "s1-6",
        location: "서울 관악구 · 서울대학교",
        photoSlug: "snu",
        photoIdx: 4,
        motion: "pan-left",
        narration: "물론 반대로 연구나 해외 박사, 빅테크 진출을 노리고 서울대 컴퓨터공학과를 고르는 21퍼센트도 분명 존재합니다.",
        subtitle: "반면 연구·해외박사·빅테크 목표는 서울대 공대 선택 (21%)",
      },
      {
        id: "s1-7",
        location: "서울대학교 vs 아주대학교",
        photoSlug: "snu",
        photoIdx: 1,
        splitRightSlug: "ajou",
        splitRightIdx: 1,
        splitLeftLabel: "서울대 공대",
        splitRightLabel: "수도권 의대",
        motion: "zoom-out",
        narration: "결국 학교 간판 싸움이 아니라 서울대 공대냐 의대냐의 싸움. 여러분이라면 어디를 고르시겠습니까? 댓글로 투표해 주세요!",
        subtitle: "여러분이라면 서울대 공대 vs 수도권 의대? 댓글로 투표!",
        ctaUrl: "crossadmit.com/vs/snu-vs-ajou",
      },
    ],
    youtube: {
      title: "서울대 붙고 아주대 간다? 79%가 아주대를 고른 충격 이유 #Shorts",
      description:
        "서울대학교 vs 아주대학교 동시합격 데이터에서 아주대가 79%로 압승한 진짜 이유는 무엇일까요?\n학과별 실제 복수합격 로우데이터와 익명 토론판에서 확인하세요!\n\n👉 서울대 vs 아주대 실제 데이터 & 토론: https://www.crossadmit.com/vs/snu-vs-ajou\n\n#서울대 #아주대 #의대 #입시 #수능 #대학비교 #에브리타임 #CrossAdmit #Shorts",
      tags: ["서울대", "아주대", "의대", "서울대공대", "입시", "대학비교", "복수합격", "CrossAdmit", "Shorts"],
      pinnedComment:
        "서울대 공대 vs 수도권 의대, 진짜 본인이라면 어디 가실 건가요? 댓글로 솔직한 선택 남겨주세요! 👉 실제 데이터 보기: https://www.crossadmit.com/vs/snu-vs-ajou",
    },
    instagram: {
      caption:
        "서울대 붙고 아주대 간다?! 😳\n실제 동시합격 데이터: 서울대 21% vs 아주대 79%\n\n개별 합격 학과를 열어보니 대부분 '서울대 공대·자연 vs 아주대 의예과' 조합!\n여러분이라면 서울대 공대 vs 수도권 의대, 어디 선택하시겠나요? 댓글로 알려주세요 👇\n\n🔗 전체 데이터 & 익명 토론: crossadmit.com/vs/snu-vs-ajou\n\n#서울대 #아주대 #의대 #수능 #입시 #대학비교 #CrossAdmit #릴스",
    },
  },

  // -------------------------------------------------------------------------
  // VIDEO 2 (SHORT 2): 지거국 탑(부산대·경북대) vs 인서울(건동홍·국숭세단) (9:16, ~54초)
  // -------------------------------------------------------------------------
  {
    key: "short2",
    filename: "02-short-jigeoguk-vs-inseoul-ko.mp4",
    aspect: "9:16",
    defaultRate: "+10%",
    thumbSlugLeft: "pnu",
    thumbSlugRight: "konkuk",
    thumbTopBadge: "디씨 4년제갤 10년 떡밥",
    thumbHeadline1: "부산대·경북대",
    thumbHeadline2: "vs 인서울 대학",
    thumbSub: "공기업 지역인재·반값 등록금 vs 서울 인프라, 2026 현실은?",
    beats: [
      {
        id: "s2-1",
        location: "부산 금정구 · 부산대학교",
        photoSlug: "pnu",
        photoIdx: 1,
        splitRightSlug: "konkuk",
        splitRightIdx: 1,
        splitLeftLabel: "부산대 · 경북대",
        splitRightLabel: "인서울 (건동홍·국숭)",
        motion: "zoom-in",
        narration: "디씨 4년제갤과 에브리타임에서 10년째 하루도 안 쉬고 싸우는 주제. 부산대 경북대냐, 인서울 대학이냐.",
        subtitle: "디씨 4년제갤 10년 떡밥: 부산대·경북대 vs 인서울",
        bigTitle: "지거국 탑 vs 인서울",
        bigSub: "2026년 수험생과 취업 시장의 현실은?",
      },
      {
        id: "s2-2",
        location: "대구 북구 · 경북대학교 캠퍼스",
        photoSlug: "knu",
        photoIdx: 1,
        motion: "pan-right",
        narration: "지거국 상위권인 부산대와 경북대의 무기는 딱 두 가지입니다. 국립대 반값 등록금, 그리고 공기업 지역인재 할당제입니다.",
        subtitle: "지거국 필살기: 반값 등록금 + 공기업 지역인재 30% 할당",
      },
      {
        id: "s2-3",
        location: "부산 금정구 · 부산대학교 캠퍼스",
        photoSlug: "pnu",
        photoIdx: 2,
        motion: "zoom-out",
        voice: "female",
        narration: "공대 전화기나 공기업 준비생 입장에서는 수도권보다 필기 커트라인 부담이 줄고 생활비까지 아낄 수 있어 실속이 엄청납니다.",
        subtitle: "실제 4갤 반응: “공대·공기업이면 지거국이 압도적 실속”",
        quoteCard: {
          sourceLabel: "디씨 4년제갤 · 공대 취준생",
          sourceTone: "dc",
          headline: "국립대 등록금 + 지역인재는 못 이김",
          body: "“서울 자취 월세랑 사립대 등록금 합치면 4년에 몇천만 원 차이남. 공대나 공기업 목표면 부대·경대가 가성비 종결임.”",
        },
      },
      {
        id: "s2-4",
        location: "서울 광진구 · 건국대학교 캠퍼스",
        photoSlug: "konkuk",
        photoIdx: 1,
        splitRightSlug: "dongguk",
        splitRightIdx: 1,
        splitLeftLabel: "건국대학교",
        splitRightLabel: "동국대학교",
        motion: "zoom-in",
        narration: "반면 인서울파의 논리도 만만치 않습니다. IT 스타트업, 대기업 인턴, 대외활동 기회의 80퍼센트가 수도권에 몰려 있기 때문입니다.",
        subtitle: "인서울파 반격: 인턴·스타트업·네트워크 80%가 서울 집중",
      },
      {
        id: "s2-5",
        location: "서울 중구 · 동국대학교 캠퍼스",
        photoSlug: "dongguk",
        photoIdx: 2,
        motion: "pan-left",
        voice: "female",
        narration: "특히 문과 상경계열이나 미디어 마케팅 직무라면 인턴 접근성과 서울 인프라 차이 때문에 인서울을 고르는 비율이 훨씬 높습니다.",
        subtitle: "문과·마케팅·IT 직무는 인서울 인프라 체감이 절대적",
        quoteCard: {
          sourceLabel: "에브리타임 · 졸업반 익명",
          sourceTone: "eta",
          headline: "방학·학기 중 인턴 접근성이 다름",
          body: "“면접 한 번 보러 KTX 타고 올라가는 거 진짜 힘들어. 문과나 IT 기획·마케팅이면 무조건 서울권이 기회 훨씬 많음.”",
        },
      },
      {
        id: "s2-6",
        location: "부산대학교 vs 경북대학교",
        photoSlug: "pnu",
        photoIdx: 3,
        splitRightSlug: "knu",
        splitRightIdx: 2,
        splitLeftLabel: "부산대 56%",
        splitRightLabel: "경북대 44%",
        motion: "zoom-in",
        narration: "참고로 지거국 내부 대결인 부산대 대 경북대는 56 대 44로 부산대가 우세했고, 인서울 건국대 대 동국대는 58 대 42로 건국대가 앞섰습니다.",
        subtitle: "실측: 부산대 56% vs 경북대 44% | 건국대 58% vs 동국대 42%",
        dataCard: {
          kicker: "지거국 원탑 실측 매치업 (n=279)",
          leftName: "부산대학교",
          leftPct: 56,
          leftColor: "#1D4ED8",
          leftLogo: "pnu",
          rightName: "경북대학교",
          rightPct: 44,
          rightColor: "#B91C1C",
          rightLogo: "knu",
          sampleNote: "CrossAdmit 동시합격 실측 데이터 · crossadmit.com/vs/pnu-vs-knu",
        },
      },
      {
        id: "s2-7",
        location: "부산대학교 vs 건국대학교",
        photoSlug: "pnu",
        photoIdx: 1,
        splitRightSlug: "konkuk",
        splitRightIdx: 2,
        splitLeftLabel: "지거국 (부대·경대)",
        splitRightLabel: "인서울 (건동홍·국숭)",
        motion: "zoom-out",
        narration: "공대·공기업 실속의 지거국이냐, 인프라와 기회의 인서울이냐. 여러분이라면 어디로 가시겠습니까? 댓글로 의견 남겨주세요!",
        subtitle: "실속의 지거국 vs 기회의 인서울 — 당신의 선택은?",
        ctaUrl: "crossadmit.com/vs/pnu-vs-knu",
      },
    ],
    youtube: {
      title: "부산대·경북대 vs 인서울(건동홍·국숭세단) — 2026 현실 비교 종결 #Shorts",
      description:
        "디씨 4년제갤과 에브리타임에서 10년째 불타는 '지거국 상위권 vs 인서울' 논쟁!\n공기업 지역인재·국립대 등록금 vs 서울 인턴·인프라, 그리고 실제 CrossAdmit 동시합격 수치를 정리했습니다.\n\n👉 부산대 vs 경북대 실제 데이터 & 토론: https://www.crossadmit.com/vs/pnu-vs-knu\n👉 건국대 vs 동국대 실제 데이터 & 토론: https://www.crossadmit.com/vs/konkuk-vs-dongguk\n\n#부산대 #경북대 #지거국 #인서울 #건동홍 #국숭세단 #입시 #대학비교 #CrossAdmit #Shorts",
      tags: ["부산대", "경북대", "지거국", "인서울", "건국대", "동국대", "입시", "대학서열", "CrossAdmit", "Shorts"],
      pinnedComment:
        "지거국 공대·공기업 실속 vs 인서울 인프라, 진짜 내 동생이 물어보면 어디 추천하실 건가요? 댓글로 알려주세요! 👉 https://www.crossadmit.com/vs/pnu-vs-knu",
    },
    instagram: {
      caption:
        "지거국(부산대·경북대) vs 인서울(건동홍·국숭세단) 🔥\n에타·4년제갤 10년 떡밥, 2026년 기준으로 정리했습니다.\n\n✅ 지거국: 국립대 반값 등록금 + 공기업 지역인재 할당 + 공대 실속\n✅ 인서울: 인턴·스타트업·대외활동 기회 + 문과/IT 접근성\n\n여러분이라면 어디를 추천하시겠나요? 댓글로 투표 👇\n🔗 crossadmit.com/vs/pnu-vs-knu\n\n#부산대 #경북대 #지거국 #인서울 #대학비교 #입시 #수능 #CrossAdmit #릴스",
    },
  },

  // -------------------------------------------------------------------------
  // VIDEO 3 (FLAGSHIP LONG-FORM 16:9 — 5분 30초+ / 38 REAL-PHOTO BEATS!)
  // [디씨 4년제갤 · 에타 10년 논쟁 총정리] 2026 대학 선택, 실제 동시합격 데이터로 끝낸다
  // -------------------------------------------------------------------------
  {
    key: "longform",
    filename: "03-longform-dc4gal-eta-2026-debate-16x9.mp4",
    aspect: "16:9",
    defaultRate: "+3%",
    thumbSlugLeft: "snu",
    thumbSlugRight: "yonsei",
    thumbTopBadge: "디씨 4년제갤 · 에타 10년 논쟁 종결",
    thumbHeadline1: "2026 대한민국 대학 선택",
    thumbHeadline2: "31,427건 실데이터 공개",
    thumbSub: "서울대 vs 의대 · 연고전 · 서성한 2%p 접전 · 지거국 vs 인서울까지",
    beats: [
      // ==================== CHAPTER 1: 오프닝 (~45초) ====================
      {
        id: "lf-01",
        chapter: "INTRO · 2026 대학 선택의 진실",
        location: "서울 관악구 · 서울대학교 정문",
        photoSlug: "snu",
        photoIdx: 1,
        motion: "zoom-in",
        narration:
          "매년 수능이 끝나고 정시 원서 접수 시즌이 돌아오면, 디씨 4년제 대학 갤러리와 에브리타임은 전쟁터로 변합니다.",
        subtitle: "매년 입시 시즌마다 전쟁터가 되는 디씨 4년제갤과 에브리타임",
        bigTitle: "디씨 4년제갤 · 에타 10년 논쟁 총정리",
        bigSub: "2026 대한민국 대학 선택, 실제 동시합격 31,427건 데이터로 끝냅니다",
      },
      {
        id: "lf-02",
        chapter: "INTRO · 2026 대학 선택의 진실",
        location: "서울 서대문구 · 연세대학교",
        photoSlug: "yonsei",
        photoIdx: 1,
        splitRightSlug: "korea",
        splitRightIdx: 1,
        splitLeftLabel: "연세대학교",
        splitRightLabel: "고려대학교",
        motion: "zoom-out",
        narration:
          "서울대 공대냐 지방 의대냐, 연세대냐 고려대냐, 성균관대냐 한양대냐, 그리고 지거국이냐 인서울이냐까지. 댓글창에서는 서로 배치표와 취업 통계를 들고 끝없는 논쟁을 벌입니다.",
        subtitle: "서울대 vs 의대, 연고전, 서성한, 지거국 vs 인서울 — 끝없는 논쟁들",
      },
      {
        id: "lf-03",
        chapter: "INTRO · 2026 대학 선택의 진실",
        location: "서울 성동구 · 한양대학교 캠퍼스",
        photoSlug: "hanyang",
        photoIdx: 1,
        motion: "pan-right",
        narration:
          "그런데 말입니다. 인터넷에서 떠도는 소문이나 학원 배치표가 아니라, 실제로 두 대학에 동시에 합격한 수험생들이 마지막에 도장을 찍은 곳을 보면 어떨까요?",
        subtitle: "배치표가 아닌 ‘실제 동시합격자’들은 마지막에 어디로 등록했을까?",
      },
      {
        id: "lf-04",
        chapter: "INTRO · 2026 대학 선택의 진실",
        location: "서울 종로구 · 성균관대학교",
        photoSlug: "skku",
        photoIdx: 1,
        motion: "zoom-in",
        narration:
          "오늘 영상에서는 크로스어드밋에 쌓인 3만 1천 건 이상의 실제 동시합격 데이터를 바탕으로, 한국 대학 커뮤니티의 5대 레전드 논쟁을 하나씩 데이터로 검증해 보겠습니다.",
        subtitle: "CrossAdmit 31,427건 실측 데이터로 한국 입시 5대 논쟁을 검증합니다",
      },

      // ==================== CHAPTER 2: 서울대 공대 vs 의대 & 카이스트 (~65초) ====================
      {
        id: "lf-05",
        chapter: "CH 01 · 서울대 공대 vs 의대",
        location: "서울 관악구 · 서울대학교 캠퍼스",
        photoSlug: "snu",
        photoIdx: 2,
        splitRightSlug: "ajou",
        splitRightIdx: 1,
        splitLeftLabel: "서울대학교",
        splitRightLabel: "아주대학교",
        motion: "zoom-in",
        narration:
          "첫 번째 논쟁입니다. 대한민국 입시 판도를 완전히 뒤집어 놓은 주제, 바로 서울대 공대냐 의대냐입니다.",
        subtitle: "논쟁 ① 서울대 공대 vs 의대 — 대한민국 입시 판도를 바꾼 질문",
        bigTitle: "CH 01. 서울대 공대 vs 의대",
        bigSub: "서울대 간판도 의대 앞에서는 무너졌을까?",
      },
      {
        id: "lf-06",
        chapter: "CH 01 · 서울대 공대 vs 의대",
        location: "경기 수원시 · 아주대학교 캠퍼스",
        photoSlug: "ajou",
        photoIdx: 1,
        motion: "pan-left",
        narration:
          "크로스어드밋에서 가장 많은 사람들이 보고 깜짝 놀라는 페이지 중 하나가 바로 서울대학교 대 아주대학교 매치업입니다.",
        subtitle: "가장 충격적인 반전 데이터를 보여주는 ‘서울대 vs 아주대’ 매치업",
      },
      {
        id: "lf-07",
        chapter: "CH 01 · 서울대 공대 vs 의대",
        location: "서울대학교 vs 아주대학교",
        photoSlug: "snu",
        photoIdx: 3,
        splitRightSlug: "ajou",
        splitRightIdx: 2,
        splitLeftLabel: "서울대 21%",
        splitRightLabel: "아주대 79%",
        motion: "zoom-out",
        narration:
          "단순 비율만 보면 서울대 21퍼센트, 아주대 79퍼센트입니다. 처음 본 사람들은 사이트 오류 아니냐고 묻지만, 합격 학과를 열어보면 그 이유가 바로 드러납니다.",
        subtitle: "서울대 21% vs 아주대 79% — 학과를 보면 1초 만에 납득되는 이유",
        dataCard: {
          kicker: "CH 01 실측 데이터 · 서울대 vs 아주대",
          leftName: "서울대학교",
          leftPct: 21,
          leftColor: "#1D4ED8",
          leftLogo: "snu",
          rightName: "아주대학교",
          rightPct: 79,
          rightColor: "#0F766E",
          rightLogo: "ajou",
          sampleNote: "동시합격 조합 대부분: 서울대 공대·자연 vs 아주대 의예과",
        },
      },
      {
        id: "lf-08",
        chapter: "CH 01 · 서울대 공대 vs 의대",
        location: "경기 수원시 · 아주대학교",
        photoSlug: "ajou",
        photoIdx: 2,
        motion: "zoom-in",
        voice: "female",
        narration:
          "실제 에브리타임과 4년제갤 댓글을 보면 이런 이야기가 가장 많습니다. 대기업 임원 달아도 50대에 은퇴 걱정해야 하는데, 의대는 정년 없는 전문직 면허라는 겁니다.",
        subtitle: "의대 선택 측: “정년 없는 면허와 안정성, 10년 뒤 현실이 다르다”",
        quoteCard: {
          sourceLabel: "에브리타임 · 서울대/의대 고민글 베스트 댓글",
          sourceTone: "eta",
          headline: "의사 할 생각 조금이라도 있으면 의대가 정답",
          body: "“서울대 공대 간판 정말 멋지지만, 졸업 후 커리어 안정성과 소득 하한선을 현실적으로 비교하면 의대 쪽으로 기우는 게 요즘 대세임.”",
        },
      },
      {
        id: "lf-09",
        chapter: "CH 01 · 서울대 공대 vs 의대",
        location: "서울 관악구 · 서울대학교 캠퍼스",
        photoSlug: "snu",
        photoIdx: 4,
        motion: "pan-right",
        narration:
          "하지만 반대로 21퍼센트의 학생들은 의대를 포기하고 서울대 공대나 컴퓨터공학을 선택했습니다. 피 보는 걸 싫어하거나, 글로벌 인공지능 연구와 창업, 해외 박사 진학이 목표인 학생들입니다.",
        subtitle: "반면 AI·창업·해외박사 지망생 21%는 의대를 포기하고 서울대 선택",
      },
      {
        id: "lf-10",
        chapter: "CH 01 · 서울대 공대 vs 의대",
        location: "대전 유성구 · KAIST 캠퍼스",
        photoSlug: "kaist",
        photoIdx: 1,
        splitRightSlug: "snu",
        splitRightIdx: 1,
        splitLeftLabel: "KAIST 40%",
        splitRightLabel: "서울대 60%",
        motion: "zoom-in",
        narration:
          "이공계 최상위끼리의 대결인 서울대 대 카이스트도 흥미롭습니다. 300건의 표본에서 서울대 60퍼센트, 카이스트 40퍼센트로 카이스트가 무려 40퍼센트나 가져갔습니다.",
        subtitle: "이공계 정점 대결: 서울대 60% vs KAIST 40% (n=300)",
        dataCard: {
          kicker: "이공계 최상위 실측 매치업 (n=300)",
          leftName: "서울대학교",
          leftPct: 60,
          leftColor: "#1D4ED8",
          leftLogo: "snu",
          rightName: "KAIST",
          rightPct: 40,
          rightColor: "#0284C7",
          rightLogo: "kaist",
          sampleNote: "전액 장학금·기숙사 보장·무학과 진학으로 KAIST 40% 선전",
        },
      },
      {
        id: "lf-11",
        chapter: "CH 01 · 서울대 공대 vs 의대",
        location: "경북 포항시 · POSTECH 캠퍼스",
        photoSlug: "postech",
        photoIdx: 1,
        motion: "pan-left",
        narration:
          "전액 장학금과 기숙사, 무학과 선택권, 그리고 빠른 연구실 진입이라는 실속이 서울대 종합대 타이틀과 정면으로 맞붙고 있는 셈입니다.",
        subtitle: "이제 최상위권에서도 ‘간판 하나’가 아니라 ‘진로·실속’이 승부를 가릅니다",
      },

      // ==================== CHAPTER 3: 연세대 vs 고려대 (~55초) ====================
      {
        id: "lf-12",
        chapter: "CH 02 · 연세대 vs 고려대",
        location: "서울 서대문구 · 연세대학교 언더우드관",
        photoSlug: "yonsei",
        photoIdx: 1,
        splitRightSlug: "korea",
        splitRightIdx: 1,
        splitLeftLabel: "연세대학교",
        splitRightLabel: "고려대학교",
        motion: "zoom-in",
        narration:
          "두 번째 논쟁은 대한민국 대학 라이벌의 상징, 연세대학교 대 고려대학교입니다. 연고전이냐 고연전이냐만큼이나 수험생 선택도 늘 뜨거운 관심사입니다.",
        subtitle: "논쟁 ② 연세대 vs 고려대 — 대한민국 최강의 라이벌 매치업",
        bigTitle: "CH 02. 연세대 vs 고려대",
        bigSub: "신촌·송도 1년 vs 안암 4년 본캠, 398명의 실제 선택은?",
      },
      {
        id: "lf-13",
        chapter: "CH 02 · 연세대 vs 고려대",
        location: "연세대학교 vs 고려대학교",
        photoSlug: "yonsei",
        photoIdx: 2,
        splitRightSlug: "korea",
        splitRightIdx: 2,
        splitLeftLabel: "연세대 56%",
        splitRightLabel: "고려대 44%",
        motion: "zoom-out",
        narration:
          "크로스어드밋에 기록된 398건의 동시합격 결과를 보면, 연세대 56퍼센트 대 고려대 44퍼센트로 연세대가 12퍼센트포인트 앞섰습니다.",
        subtitle: "실측 결과 (n=398): 연세대 56% vs 고려대 44%",
        dataCard: {
          kicker: "CH 02 실측 데이터 · 연세대 vs 고려대 (n=398)",
          leftName: "연세대학교",
          leftPct: 56,
          leftColor: "#1E3A8A",
          leftLogo: "yonsei",
          rightName: "고려대학교",
          rightPct: 44,
          rightColor: "#991B1B",
          rightLogo: "korea",
          sampleNote: "CrossAdmit 실제 복수합격 표본 398건 집계",
        },
      },
      {
        id: "lf-14",
        chapter: "CH 02 · 연세대 vs 고려대",
        location: "서울 서대문구 · 연세대학교 백양로",
        photoSlug: "yonsei",
        photoIdx: 3,
        motion: "pan-right",
        voice: "female",
        narration:
          "연세대를 선택한 학생들은 신촌이라는 독보적인 캠퍼스 상권과 세련된 학풍, 그리고 의치약·경영·시스템반도체 등 간판 학과의 선호도를 가장 많이 꼽았습니다.",
        subtitle: "연세대 선택 이유: 신촌 입지·세련된 학풍·의치약 및 계약학과",
        quoteCard: {
          sourceLabel: "에브리타임 · 연고대 동시합격자 후기",
          sourceTone: "eta",
          headline: "신촌 입지와 캠퍼스 분위기 차이",
          body: "“여학생 입장에서는 신촌 상권이랑 연대 캠퍼스 분위기가 확실히 매력적임. 송도 1년 기숙사 생활도 동기들이랑 친해지기 좋았음.”",
        },
      },
      {
        id: "lf-15",
        chapter: "CH 02 · 연세대 vs 고려대",
        location: "서울 성북구 · 고려대학교 본관",
        photoSlug: "korea",
        photoIdx: 2,
        motion: "zoom-in",
        narration:
          "반면 고려대를 선택한 44퍼센트의 학생들은 정반대의 이유를 듭니다. 인천 송도에서 1년을 보내는 것이 싫고, 1학년부터 4년 내내 서울 안암 본캠퍼스에서 생활할 수 있다는 점입니다.",
        subtitle: "고려대 선택 이유: 송도 1년 없이 4년 내내 서울 안암 본캠 생활",
      },
      {
        id: "lf-16",
        chapter: "CH 02 · 연세대 vs 고려대",
        location: "서울 성북구 · 고려대학교 캠퍼스",
        photoSlug: "korea",
        photoIdx: 3,
        motion: "pan-left",
        voice: "female",
        narration:
          "또한 로스쿨, 공인회계사, 행정고시, 그리고 대기업 임원 라인까지 이어지는 고려대 특유의 탄탄한 동문 결속력과 상대적으로 저렴한 안암 자취 물가도 큰 결정타로 작용합니다.",
        subtitle: "고려대 강점: 고시·CPA·로스쿨 결속력 + 안암 생활비 가성비",
        quoteCard: {
          sourceLabel: "디씨 4년제갤 · 고대 재학생",
          sourceTone: "dc",
          headline: "안암 4년 서울 본캠 + 동문 파워는 무시 못함",
          body: "“송도 1년 통학·기숙사 싫어서 고대 온 동기들 진짜 많음. 취업이나 CPA 준비할 때 선배 라인업 탄탄한 게 체감됨.”",
        },
      },
      {
        id: "lf-17",
        chapter: "CH 02 · 연세대 vs 고려대",
        location: "서울 서대문구 · 연세대 vs 서울 성북구 · 고려대",
        photoSlug: "yonsei",
        photoIdx: 4,
        splitRightSlug: "korea",
        splitRightIdx: 4,
        splitLeftLabel: "연세대",
        splitRightLabel: "고려대",
        motion: "zoom-in",
        narration:
          "결국 아웃풋 차이는 거의 없기 때문에, 송도 1년과 신촌 라이프냐, 4년 서울 안암과 고대 특유의 결속력이냐의 취향 싸움으로 귀결됩니다.",
        subtitle: "결론: 아웃풋은 동급 — 송도·신촌 감성 vs 4년 안암 본캠 취향 차이",
      },

      // ==================== CHAPTER 4: 서성한 대전 (~60초) ====================
      {
        id: "lf-18",
        chapter: "CH 03 · 서성한 3파전",
        location: "서울 종로구 · 성균관대학교",
        photoSlug: "skku",
        photoIdx: 1,
        splitRightSlug: "hanyang",
        splitRightIdx: 1,
        splitLeftLabel: "성균관대학교",
        splitRightLabel: "한양대학교",
        motion: "zoom-in",
        narration:
          "세 번째 논쟁은 디씨 4년제갤에서 조회수와 댓글이 가장 폭발적으로 터지는 주제, 서성한 대전입니다. 특히 성균관대와 한양대의 대결은 그야말로 박빙입니다.",
        subtitle: "논쟁 ③ 서성한 대전 — 4년제갤 댓글 화력 1순위 매치업",
        bigTitle: "CH 03. 서성한 3파전",
        bigSub: "성균관대 vs 한양대 vs 서강대 — 단 2%p 초접전의 진실",
      },
      {
        id: "lf-19",
        chapter: "CH 03 · 서성한 3파전",
        location: "성균관대학교 vs 한양대학교",
        photoSlug: "skku",
        photoIdx: 2,
        splitRightSlug: "hanyang",
        splitRightIdx: 2,
        splitLeftLabel: "성균관대 51%",
        splitRightLabel: "한양대 49%",
        motion: "zoom-out",
        narration:
          "실제 325명의 동시합격 데이터를 보면 성균관대 51퍼센트, 한양대 49퍼센트. 말 그대로 동전 던지기 수준의 초접전입니다.",
        subtitle: "실측 결과 (n=325): 성균관대 51% vs 한양대 49% — 단 2%p 차이!",
        dataCard: {
          kicker: "CH 03 실측 데이터 · 성균관대 vs 한양대 (n=325)",
          leftName: "성균관대학교",
          leftPct: 51,
          leftColor: "#15803D",
          leftLogo: "skku",
          rightName: "한양대학교",
          rightPct: 49,
          rightColor: "#1D4ED8",
          rightLogo: "hanyang",
          sampleNote: "문과·반도체 성균관대 vs 서울 원캠 공대 한양대 — 초박빙 접전",
        },
      },
      {
        id: "lf-20",
        chapter: "CH 03 · 서성한 3파전",
        location: "서울 성동구 · 한양대학교 캠퍼스",
        photoSlug: "hanyang",
        photoIdx: 3,
        motion: "pan-right",
        narration:
          "왜 이렇게 반반으로 갈릴까요? 이유는 캠퍼스 위치와 계열 차이 때문입니다. 서울 거주 이공계 수험생 입장에서는 왕십리 서울 단일 캠퍼스인 한양대의 매력이 엄청납니다.",
        subtitle: "이공계 서울 거주자: 왕십리 서울 원캠 + 다이아몬드 학과 = 한양대",
      },
      {
        id: "lf-21",
        chapter: "CH 03 · 서성한 3파전",
        location: "서울 종로구 · 성균관대학교 캠퍼스",
        photoSlug: "skku",
        photoIdx: 3,
        motion: "pan-left",
        voice: "female",
        narration:
          "반대로 문과 상경계열, 로스쿨 지망생, 그리고 경기 남부 거주자나 삼성 반도체 계약학과 합격생들은 압도적으로 성균관대의 손을 들어줍니다.",
        subtitle: "문과·로스쿨·삼성 반도체 트랙: 재단 투자와 규모에서 성균관대 우세",
        quoteCard: {
          sourceLabel: "에브리타임 · 성대·한양 고민 댓글",
          sourceTone: "eta",
          headline: "문과는 성대, 공대는 집 가까운 곳 국룰",
          body: "“서울 강북·강남 살면 수원 자과캠 통학 진짜 빡셈. 서울이면 한양 공대, 경기 남부나 문과·로스쿨이면 성대 가는 게 정석.”",
        },
      },
      {
        id: "lf-22",
        chapter: "CH 03 · 서성한 3파전",
        location: "서울 마포구 · 서강대학교",
        photoSlug: "sogang",
        photoIdx: 1,
        splitRightSlug: "skku",
        splitRightIdx: 1,
        splitLeftLabel: "서강대 55%",
        splitRightLabel: "성균관대 45%",
        motion: "zoom-in",
        narration:
          "그렇다면 서강대는 어떨까요? 서강대 대 성균관대 119건의 표본에서는 서강대 55퍼센트, 성균관대 45퍼센트로 서강대가 만만치 않은 저력을 보여줍니다.",
        subtitle: "서강대 vs 성균관대 (n=119): 서강대 55% vs 성균관대 45%",
        dataCard: {
          kicker: "서강대 vs 성균관대 실측 데이터 (n=119)",
          leftName: "서강대학교",
          leftPct: 55,
          leftColor: "#991B1B",
          leftLogo: "sogang",
          rightName: "성균관대학교",
          rightPct: 45,
          rightColor: "#15803D",
          rightLogo: "skku",
          sampleNote: "문과 입학 후 컴공·경영 무제한 다전공 제도가 핵심 무기",
        },
      },
      {
        id: "lf-23",
        chapter: "CH 03 · 서성한 3파전",
        location: "서울 마포구 · 서강대학교 캠퍼스",
        photoSlug: "sogang",
        photoIdx: 2,
        motion: "zoom-out",
        narration:
          "서강대의 최대 무기는 학점 제한 없이 누구나 경영학과나 컴퓨터공학을 복수전공할 수 있는 다전공 제도입니다. 문과로 들어가 이과 취업을 뚫는 학생들에게는 대체 불가능한 메리트입니다.",
        subtitle: "학점 컷 없는 무제한 다전공 — 문과생에게 대체 불가능한 서강대의 무기",
      },

      // ==================== CHAPTER 5: 지거국 vs 인서울 & 중경외시/건동홍/인아 (~65초) ====================
      {
        id: "lf-24",
        chapter: "CH 04 · 지거국 vs 인서울",
        location: "부산 금정구 · 부산대학교",
        photoSlug: "pnu",
        photoIdx: 1,
        splitRightSlug: "konkuk",
        splitRightIdx: 1,
        splitLeftLabel: "부산대 · 경북대",
        splitRightLabel: "인서울 (건동홍·국숭)",
        motion: "zoom-in",
        narration:
          "네 번째 논쟁은 4년제갤의 영원한 불판, 지거국 상위권인 부산대 경북대냐, 인서울 중위권인 건동홍 국숭세단이냐의 대결입니다.",
        subtitle: "논쟁 ④ 지거국 탑(부산·경북) vs 인서울(건동홍·국숭세단)",
        bigTitle: "CH 04. 지거국 vs 인서울",
        bigSub: "반값 등록금·공기업 지역인재 vs 서울 인프라·인턴십",
      },
      {
        id: "lf-25",
        chapter: "CH 04 · 지거국 vs 인서울",
        location: "서울 동작구 · 중앙대학교 vs 경희대학교",
        photoSlug: "cau",
        photoIdx: 1,
        splitRightSlug: "khu",
        splitRightIdx: 1,
        splitLeftLabel: "중앙대 54%",
        splitRightLabel: "경희대 46%",
        motion: "pan-right",
        narration:
          "먼저 서울 중상위권인 중경외시 라인을 보면, 중앙대 대 경희대는 393명 기준 54 대 46으로 중앙대가 근소 우세하고, 건동홍 라인은 건국대 대 동국대가 58 대 42로 건국대가 앞섭니다.",
        subtitle: "인서울 라인: 중앙대 54% vs 경희대 46% | 건국대 58% vs 동국대 42%",
        dataCard: {
          kicker: "인서울 핵심 라인 실측 (n=393)",
          leftName: "중앙대학교",
          leftPct: 54,
          leftColor: "#1D4ED8",
          leftLogo: "cau",
          rightName: "경희대학교",
          rightPct: 46,
          rightColor: "#991B1B",
          rightLogo: "khu",
          sampleNote: "건국대 vs 동국대(n=307): 건국대 58% vs 동국대 42%",
        },
      },
      {
        id: "lf-26",
        chapter: "CH 04 · 지거국 vs 인서울",
        location: "부산 금정구 · 부산대학교 캠퍼스",
        photoSlug: "pnu",
        photoIdx: 2,
        splitRightSlug: "knu",
        splitRightIdx: 1,
        splitLeftLabel: "부산대 56%",
        splitRightLabel: "경북대 44%",
        motion: "zoom-in",
        narration:
          "그리고 지방 거점 국립대의 양대 산맥인 부산대 대 경북대는 279명 기준 56 대 44로 부산대가 앞서는 양상을 보입니다.",
        subtitle: "지거국 원탑 대결 (n=279): 부산대 56% vs 경북대 44%",
        dataCard: {
          kicker: "지거국 양대 산맥 실측 (n=279)",
          leftName: "부산대학교",
          leftPct: 56,
          leftColor: "#1D4ED8",
          leftLogo: "pnu",
          rightName: "경북대학교",
          rightPct: 44,
          rightColor: "#B91C1C",
          rightLogo: "knu",
          sampleNote: "부울경 인프라·로스쿨·메디컬 라인업 보유한 부산대 우세",
        },
      },
      {
        id: "lf-27",
        chapter: "CH 04 · 지거국 vs 인서울",
        location: "대구 북구 · 경북대학교 캠퍼스",
        photoSlug: "knu",
        photoIdx: 2,
        motion: "pan-left",
        narration:
          "문제는 지방 거주 수험생이 부산대·경북대 공대와 서울 국숭세단이나 건동홍에 동시 합격했을 때입니다. 여기서 커뮤니티 의견은 극명하게 갈립니다.",
        subtitle: "지방 수험생의 최대 딜레마: 지거국 공대 vs 서울 자취 인서울",
      },
      {
        id: "lf-28",
        chapter: "CH 04 · 지거국 vs 인서울",
        location: "부산 금정구 · 부산대학교",
        photoSlug: "pnu",
        photoIdx: 3,
        motion: "zoom-out",
        voice: "female",
        narration:
          "현실파 선배들은 이렇게 조언합니다. 서울 사립대 등록금에 월세와 생활비까지 합치면 4년간 최소 6천만 원 이상 차이가 나는데, 공대나 공기업 목표라면 지역인재 할당이 있는 지거국이 압도적 가성비라는 겁니다.",
        subtitle: "지거국파: “4년 비용 6천만 원 차이 + 공기업 지역인재는 못 이긴다”",
        quoteCard: {
          sourceLabel: "디씨 4년제갤 · 공기업 현직자 댓글",
          sourceTone: "dc",
          headline: "공대 + 공기업이면 지거국이 현실적 1티어",
          body: "“공기업 지역인재 30% 할당 체감 진짜 큼. 국립대 학비 아끼고 전화기 전공 살리면 인서울 하위권보다 취업 훨씬 수월함.”",
        },
      },
      {
        id: "lf-29",
        chapter: "CH 04 · 지거국 vs 인서울",
        location: "서울 성북구 · 국민대학교 / 동작구 · 숭실대학교",
        photoSlug: "kookmin",
        photoIdx: 1,
        splitRightSlug: "soongsil",
        splitRightIdx: 1,
        splitLeftLabel: "국민대학교",
        splitRightLabel: "숭실대학교",
        motion: "zoom-in",
        narration:
          "반면 인서울파는 문과 취업과 IT 스타트업 생태계를 강조합니다. 학기 중 인턴십, 공모전, 부트캠프, 채용 설명회가 전부 서울에 몰려 있어, 지방에서는 정보와 기회 자체가 부족하다는 지적입니다.",
        subtitle: "인서울파: “문과·IT·마케팅은 서울 인턴과 대외활동 기회가 전부다”",
      },
      {
        id: "lf-30",
        chapter: "CH 04 · 지거국 vs 인서울",
        location: "인천 미추홀구 · 인하대학교 vs 경기 수원시 · 아주대학교",
        photoSlug: "inha",
        photoIdx: 1,
        splitRightSlug: "ajou",
        splitRightIdx: 1,
        splitLeftLabel: "인하대 49%",
        splitRightLabel: "아주대 51%",
        motion: "zoom-out",
        narration:
          "수도권 공대 라이벌인 인하대 대 아주대도 눈여겨볼 만합니다. 349명 기준 인하대 49퍼센트, 아주대 51퍼센트로 딱 2퍼센트포인트 차이. 인천 부천이면 인하대, 수원 용인 분당이면 아주대라는 공식이 데이터로 증명됐습니다.",
        subtitle: "수도권 공대 맞대결 (n=349): 인하대 49% vs 아주대 51% — 통학이 답!",
        dataCard: {
          kicker: "수도권 공대 실측 매치업 (n=349)",
          leftName: "인하대학교",
          leftPct: 49,
          leftColor: "#0369A1",
          leftLogo: "inha",
          rightName: "아주대학교",
          rightPct: 51,
          rightColor: "#0F766E",
          rightLogo: "ajou",
          sampleNote: "전통 공대 인하 vs 광교·삼성 수원 라인 아주 — 집 가까운 곳이 승자",
        },
      },

      // ==================== CHAPTER 6: 학벌 vs 학과 vs 통학거리 최종 공식 & 아웃트로 (~65초) ====================
      {
        id: "lf-31",
        chapter: "CH 05 · 선배들이 정리한 최종 공식",
        location: "서울 광진구 · 건국대학교 캠퍼스",
        photoSlug: "konkuk",
        photoIdx: 2,
        motion: "zoom-in",
        narration:
          "자, 지금까지 다섯 가지 핵심 매치업을 실제 데이터로 살펴봤습니다. 그렇다면 에브리타임과 4년제갤 졸업생들이 입을 모아 말하는 2026년 대학 선택의 진짜 공식은 무엇일까요?",
        subtitle: "졸업생·재학생들이 입 모아 말하는 2026 대학 선택 최종 공식 3가지",
        bigTitle: "CH 05. 학벌 vs 학과 vs 통학거리",
        bigSub: "데이터와 선배들의 경험이 증명한 3가지 불변의 법칙",
      },
      {
        id: "lf-32",
        chapter: "CH 05 · 선배들이 정리한 최종 공식",
        location: "서울 동대문구 · 경희대학교 캠퍼스",
        photoSlug: "khu",
        photoIdx: 1,
        motion: "pan-right",
        narration:
          "첫 번째, 문과라면 여전히 대학 간판과 복수전공 난이도가 핵심입니다. 어문이나 인문계열로 들어가더라도 경영·경제·데이터 복수전공을 뚫기 쉬운 학교가 취업 시장에서 압도적으로 유리합니다.",
        subtitle: "공식 ① 문과 = 대학 간판 + 상경·IT 복수전공 진입 난이도 체크",
      },
      {
        id: "lf-33",
        chapter: "CH 05 · 선배들이 정리한 최종 공식",
        location: "대전 유성구 · KAIST 캠퍼스",
        photoSlug: "kaist",
        photoIdx: 2,
        motion: "pan-left",
        narration:
          "두 번째, 이과와 메디컬은 간판보다 학과와 면허입니다. 서울대 비선호 학과보다 수도권 의대를, 한 급간 높은 대학의 비인기과보다 반도체·컴공·전자 계약학과를 선택하는 흐름은 이제 되돌릴 수 없는 대세입니다.",
        subtitle: "공식 ② 이과·메디컬 = 간판보다 전공(의치한약·반도체·전화기·컴공)",
      },
      {
        id: "lf-34",
        chapter: "CH 05 · 선배들이 정리한 최종 공식",
        location: "서울 동대문구 · 서울시립대학교 캠퍼스",
        photoSlug: "uos",
        photoIdx: 1,
        motion: "zoom-in",
        narration:
          "세 번째, 같은 급간이라면 제발 통학 거리와 등록금을 보라는 것입니다. 왕복 세 시간 통학은 1학기 만에 학점과 체력을 모두 갉아먹습니다. 같은 라인에서 30분 이상 차이 난다면 무조건 가까운 학교가 정답입니다.",
        subtitle: "공식 ③ 동급 라인 = 무조건 통학거리 & 등록금·장학금이 승자",
        bulletBox: {
          title: "2026 대학 선택 최종 공식 3가지",
          items: [
            "1. 문과 → 대학 간판 + 상경·컴공 복수전공 컷 확인",
            "2. 이과 → 학교 한 급간보다 전공(메디컬·반도체·전화기)",
            "3. 동급 라인 → 아웃풋 동일! 무조건 통학거리 · 등록금 우선",
          ],
        },
      },
      {
        id: "lf-35",
        chapter: "OUTRO · 당신의 선택은?",
        location: "서울 중구 · 동국대학교 야경",
        photoSlug: "dongguk",
        photoIdx: 1,
        motion: "zoom-out",
        narration:
          "인터넷 커뮤니티에서는 오늘도 어느 대학이 위냐 아래냐로 치열하게 싸우지만, 결국 대학 4년을 살아내는 건 댓글을 쓰는 남이 아니라 바로 본인입니다.",
        subtitle: "대학 4년을 살아내는 건 커뮤니티 댓글이 아니라 바로 본인입니다",
      },
      {
        id: "lf-36",
        chapter: "OUTRO · 당신의 선택은?",
        location: "서울 관악구 · 서울대학교 vs 연세대학교",
        photoSlug: "snu",
        photoIdx: 1,
        splitRightSlug: "yonsei",
        splitRightIdx: 1,
        splitLeftLabel: "CrossAdmit",
        splitRightLabel: "실제 동시합격 DB",
        motion: "zoom-in",
        narration:
          "지금 고민 중인 두 대학이 있다면, 크로스어드밋에서 실제 동시합격 비율과 개별 합격 학과, 그리고 각 대학 익명 토론판까지 무료로 직접 확인해 보세요.",
        subtitle: "고민 중인 두 대학, CrossAdmit에서 실제 데이터와 토론을 확인하세요",
        ctaUrl: "crossadmit.com — 31,427건 실측 동시합격 DB & 익명 토론",
      },
      {
        id: "lf-37",
        chapter: "OUTRO · 당신의 선택은?",
        location: "서울 성동구 · 한양대학교 캠퍼스",
        photoSlug: "hanyang",
        photoIdx: 4,
        motion: "zoom-out",
        narration:
          "오늘 다룬 다섯 가지 논쟁 중에 여러분이 가장 동의하거나, 반박하고 싶은 주제는 무엇이었나요? 댓글로 솔직한 의견을 남겨 주시면 다음 영상에서 데이터로 다시 검증해 드리겠습니다. 시청해 주셔서 감사합니다.",
        subtitle: "가장 치열했던 논쟁은? 댓글로 의견을 남겨주세요! 구독·좋아요 감사합니다",
        ctaUrl: "crossadmit.com/vs",
      },
    ],
    youtube: {
      title:
        "[디씨 4년제갤·에타 10년 논쟁 종결] 2026 대학 선택, 31,427건 실제 동시합격 데이터 대공개",
      description:
        "매년 입시 시즌마다 디씨 4년제 대학 갤러리와 에브리타임에서 불타오르는 5대 레전드 논쟁!\n단순 배치표나 카더라가 아니라, CrossAdmit에 축적된 31,427건의 실제 동시합격 등록 데이터로 하나씩 검증했습니다.\n\n⏱️ 챕터 바로가기\n00:00 인트로 — 왜 2026년 대학 선택 공식이 완전히 바뀌었나\n00:40 CH 01. 서울대 공대 vs 의대 (서울대 21% vs 아주대 79% · 서울대 vs KAIST)\n01:55 CH 02. 연세대 vs 고려대 (n=398 · 56% vs 44% — 송도 1년 vs 안암 4년)\n02:55 CH 03. 서성한 3파전 (성균관대 51% vs 한양대 49% · 서강대 vs 성균관대)\n03:55 CH 04. 지거국(부산대·경북대) vs 인서울(건동홍·국숭세단·인아)\n04:55 CH 05. 학벌 vs 학과 vs 통학거리 — 선배들이 정리한 최종 공식 3가지\n\n📊 내가 고민 중인 두 대학 직접 비교하기 (무료 · 익명 토론판):\n👉 https://www.crossadmit.com/vs\n👉 서울대 vs 아주대: https://www.crossadmit.com/vs/snu-vs-ajou\n👉 연세대 vs 고려대: https://www.crossadmit.com/vs/yonsei-vs-korea\n👉 성균관대 vs 한양대: https://www.crossadmit.com/vs/skku-vs-hanyang\n👉 부산대 vs 경북대: https://www.crossadmit.com/vs/pnu-vs-knu\n\n#대학서열 #입시 #수능 #서울대 #연세대 #고려대 #성균관대 #한양대 #서강대 #부산대 #경북대 #지거국 #인서울 #의대 #디씨4년제갤 #에브리타임 #CrossAdmit",
      tags: [
        "대학서열",
        "대학비교",
        "입시",
        "수능",
        "정시",
        "수시",
        "서울대",
        "연세대",
        "고려대",
        "성균관대",
        "한양대",
        "서강대",
        "부산대",
        "경북대",
        "지거국",
        "인서울",
        "의대",
        "에브리타임",
        "디씨4년제갤",
        "CrossAdmit",
      ],
      pinnedComment:
        "5가지 논쟁 중 여러분이 가장 동의하거나 반박하고 싶은 매치업은 어디인가요? 댓글로 솔직하게 투표해 주세요! 📊 31,427건 실제 동시합격 DB 직접 비교하기 👉 https://www.crossadmit.com/vs",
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
