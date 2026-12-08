import fs from "fs";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
import type { UniversityProfile } from "../lib/types";

interface LogoAuditItem {
  slug: string;
  name: string;
  region: string;
  logoUrl: string;
  reason: string;
  w: number;
  h: number;
  entropy: number;
  whiteBorder: number;
  flatBorder: number;
  alphaPct: number;
  isJpg: boolean;
}

async function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync("data/universities.json", "utf8"));
  const hashMap = new Map<string, string[]>();
  const suspects: LogoAuditItem[] = [];
  const badBanners: Array<{ slug: string; name: string; url: string }> = [];

  for (const u of unis) {
    for (const g of u.gallery || []) {
      const url = g.imageUrl || "";
      if (
        /\.(svg|gif)(\?|$)/i.test(url) ||
        /(logo|seal|emblem|coat_of_arms|wordmark|crest|blazon|mark|symbol|flag_of)/i.test(url)
      ) {
        badBanners.push({ slug: u.slug, name: u.name.ko, url });
      }
    }
    if (!u.logoUrl || !u.logoUrl.startsWith("/logos/")) continue;
    const fp = path.join("public", u.logoUrl);
    if (!fs.existsSync(fp)) continue;
    const buf = fs.readFileSync(fp);
    const md5 = crypto.createHash("md5").update(buf).digest("hex");
    if (!hashMap.has(md5)) hashMap.set(md5, []);
    hashMap.get(md5)!.push(u.slug);
    const isJpg = /\.(jpe?g)$/i.test(fp);

    try {
      const img = sharp(buf);
      const meta = await img.metadata();
      const w = meta.width || 0;
      const h = meta.height || 0;
      const stats = await img.stats();
      const entropy = stats.entropy || 0;

      const { data, info } = await sharp(buf)
        .resize(48, 48, { fit: "fill" })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      let transparentPx = 0;
      let whiteBorder = 0;
      let borderTotal = 0;
      let flatColorBorder = 0;
      const c0r = data[0],
        c0g = data[1],
        c0b = data[2],
        c0a = data[3];

      for (let y = 0; y < info.height; y++) {
        for (let x = 0; x < info.width; x++) {
          const i = (y * info.width + x) * 4;
          const r = data[i],
            g = data[i + 1],
            b = data[i + 2],
            a = data[i + 3];
          if (a < 200) transparentPx++;
          if (x === 0 || y === 0 || x === info.width - 1 || y === info.height - 1) {
            borderTotal++;
            if (a < 200 || (r > 238 && g > 238 && b > 238)) whiteBorder++;
            if (
              Math.abs(r - c0r) < 18 &&
              Math.abs(g - c0g) < 18 &&
              Math.abs(b - c0b) < 18 &&
              Math.abs(a - c0a) < 30
            ) {
              flatColorBorder++;
            }
          }
        }
      }
      const alphaPct = transparentPx / (info.width * info.height);
      const whiteBorderPct = whiteBorder / borderTotal;
      const flatBorderPct = flatColorBorder / borderTotal;
      const aspect = h > 0 ? w / h : 1;

      const reasons: string[] = [];
      if (w < 36 || h < 36) reasons.push("tiny");
      if (aspect > 4.2 || aspect < 0.28) reasons.push("extreme-aspect");
      // Photographic detector: zero transparency, non-uniform non-white border, high entropy!
      if (alphaPct < 0.02 && whiteBorderPct < 0.45 && flatBorderPct < 0.55 && entropy > 6.2) {
        reasons.push("photo-like");
      } else if (alphaPct < 0.01 && whiteBorderPct < 0.25 && flatBorderPct < 0.40 && entropy > 5.5) {
        reasons.push("textured-photo");
      }
      if (reasons.length > 0) {
        suspects.push({
          slug: u.slug,
          name: u.name.ko,
          region: u.region,
          logoUrl: u.logoUrl,
          reason: reasons.join("+"),
          w,
          h,
          entropy: Number(entropy.toFixed(2)),
          whiteBorder: Number(whiteBorderPct.toFixed(2)),
          flatBorder: Number(flatBorderPct.toFixed(2)),
          alphaPct: Number(alphaPct.toFixed(2)),
          isJpg,
        });
      }
    } catch {
      suspects.push({
        slug: u.slug,
        name: u.name.ko,
        region: u.region,
        logoUrl: u.logoUrl,
        reason: "corrupt",
        w: 0,
        h: 0,
        entropy: 0,
        whiteBorder: 0,
        flatBorder: 0,
        alphaPct: 0,
        isJpg,
      });
    }
  }

  const dups = [...hashMap.entries()]
    .filter(([, slugs]) => slugs.length >= 2)
    .map(([hash, slugs]) => ({ hash, count: slugs.length, slugs }));

  fs.mkdirSync("out", { recursive: true });
  fs.writeFileSync("out/logo-audit.json", JSON.stringify({ suspects, dups, badBanners }, null, 2));

  console.log("=== LOGO & BANNER FORENSIC AUDIT ===");
  console.log("Total universities:", unis.length);
  console.log("Missing logoUrl:", unis.filter((u) => !u.logoUrl).length);
  console.log("Suspect logos found:", suspects.length);
  console.log("  - photo-like / textured-photo:", suspects.filter((s) => s.reason.includes("photo")).length);
  console.log("  - extreme-aspect:", suspects.filter((s) => s.reason.includes("extreme-aspect")).length);
  console.log("  - tiny / corrupt:", suspects.filter((s) => s.reason.includes("tiny") || s.reason.includes("corrupt")).length);
  console.log("Duplicate logo hash groups:", dups.length);
  for (const d of dups.slice(0, 15)) {
    console.log(`  DUP (${d.count}): ${d.slugs.join(", ")}`);
  }
  console.log("Bad gallery banners (logo/svg/gif):", badBanners.length);
  console.log("\nFirst 40 suspect logos:");
  for (const s of suspects.slice(0, 40)) {
    console.log(
      `  ${s.slug.padEnd(22)} [${s.region.padEnd(5)}] ${s.reason.padEnd(18)} ${s.w}x${s.h} ent=${s.entropy} wb=${s.whiteBorder} fb=${s.flatBorder}`
    );
  }
}

main();
