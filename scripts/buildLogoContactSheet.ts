import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { UniversityProfile } from "../lib/types";

async function buildSheet(items: Array<{ slug: string; fp: string }>, outPath: string) {
  const cols = 8;
  const rows = Math.ceil(items.length / cols);
  const cellW = 140;
  const cellH = 145;
  const W = cols * cellW;
  const H = Math.max(cellH, rows * cellH);

  const composites: sharp.OverlayOptions[] = [];
  const labelSvgs: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const { slug, fp } = items[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * cellW;
    const y = row * cellH;
    try {
      const thumb = await sharp(fp)
        .resize(104, 96, { fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
      const meta = await sharp(thumb).metadata();
      const ox = x + Math.round((cellW - (meta.width || 96)) / 2);
      const oy = y + 10 + Math.round((96 - (meta.height || 96)) / 2);
      composites.push({ input: thumb, left: ox, top: oy });
      labelSvgs.push(
        `<rect x="${x + 4}" y="${y + 4}" width="${cellW - 8}" height="${cellH - 8}" rx="8" fill="none" stroke="#E4E4E7" stroke-width="1.5"/>` +
          `<text x="${x + cellW / 2}" y="${y + 130}" text-anchor="middle" font-family="Segoe UI, Arial" font-size="13" font-weight="700" fill="#18181B">${slug.slice(0, 16)}</text>`
      );
    } catch {}
  }

  const bgSvg = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="#FFFFFF"/>${labelSvgs.join("")}</svg>`
  );

  await sharp(bgSvg).composite(composites).png().toFile(outPath);
  console.log(`Saved contact sheet (${items.length} logos) -> ${outPath}`);
}

async function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync("data/universities.json", "utf8"));
  const bySlug = new Map(unis.map((u) => [u.slug, u]));
  const prioritySlugs = [
    "karts", "eth-zurich", "epfl", "zju", "tohoku", "cuhk", "usp", "doshisha",
    "chuo", "hosei", "hit", "beihang", "kth", "unige", "exeter", "otago",
    "chiba", "ynu", "tufs", "hanbat", "bnue", "dnue", "kmou", "knou",
    "andong-u", "kunsan-u", "hknu", "chongshin", "baekseok", "hoseo", "silla-u", "kyungnam",
    "vienna", "macquarie", "ksu-sa", "ucc-ie", "elte", "bme-hu", "ljubljana-u", "comenius-sk",
  ];

  const rescuedInfo = JSON.parse(fs.readFileSync("out/rescued-logos.json", "utf8")) as { rescuedSlugs: string[] };
  const allSlugs = Array.from(new Set([...prioritySlugs, ...rescuedInfo.rescuedSlugs]));

  const validItems: Array<{ slug: string; fp: string }> = [];
  for (const s of allSlugs) {
    const u = bySlug.get(s);
    if (!u?.logoUrl) continue;
    const fp = path.join("public", u.logoUrl);
    if (fs.existsSync(fp)) validItems.push({ slug: s, fp });
  }

  console.log("Key priority status:");
  for (const s of prioritySlugs.slice(0, 20)) {
    const u = bySlug.get(s);
    console.log(`  ${s.padEnd(16)} -> ${u?.logoUrl || "(clean monogram fallback)"}`);
  }

  await buildSheet(validItems.slice(0, 64), "out/qa-rescued-sheet-1.png");
  if (validItems.length > 64) {
    await buildSheet(validItems.slice(64, 128), "out/qa-rescued-sheet-2.png");
  }
}

main();
