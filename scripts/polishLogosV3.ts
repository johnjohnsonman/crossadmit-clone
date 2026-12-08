import fs from "fs";
import path from "path";
import sharp from "sharp";
import type { UniversityProfile } from "../lib/types";

const MANUAL_BAD = new Set([
  "hit",
  "hoseo",
  "comenius-sk",
  "gwangju-u",
  "yongin-u",
  "gimcheon",
  "yewon",
  "hanil",
  "cuc-cn",
  "heu-cn",
  "naples",
  "unnc-cn",
  "kbu-kr",
  "hallym-poly",
  "ipn-mx",
  "swufe-cn",
  "shyu",
  "njmu-cn",
]);

const UA = "CrossAdmitLogoBot/3.0 (https://www.crossadmit.com)";

async function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync("data/universities.json", "utf8"));
  let purgedWhiteOrBad = 0;

  for (const u of unis) {
    if (!u.logoUrl || !u.logoUrl.startsWith("/logos/")) continue;
    const fp = path.join("public", u.logoUrl);
    if (!fs.existsSync(fp)) {
      u.logoUrl = undefined;
      continue;
    }

    let bad = MANUAL_BAD.has(u.slug);
    if (!bad) {
      try {
        const { data } = await sharp(fp)
          .resize(48, 48, { fit: "fill" })
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
        let visiblePx = 0;
        let darkOrColoredPx = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i],
            g = data[i + 1],
            b = data[i + 2],
            a = data[i + 3];
          if (a > 80) {
            visiblePx++;
            if (r < 228 || g < 228 || b < 228) darkOrColoredPx++;
          }
        }
        if (visiblePx < 25 || darkOrColoredPx / Math.max(1, visiblePx) < 0.04) {
          bad = true;
          console.log("AUTO-PURGED INVISIBLE/WHITE LOGO:", u.slug, u.name.ko);
        }
      } catch {
        bad = true;
      }
    }

    if (bad) {
      try {
        fs.unlinkSync(fp);
      } catch {}
      u.logoUrl = undefined;
      purgedWhiteOrBad++;
    }
  }

  // Install official K-ARTS wordmark cleanly as /logos/karts.png
  const karts = unis.find((u) => u.slug === "karts");
  if (karts) {
    try {
      const res = await fetch("https://upload.wikimedia.org/wikipedia/commons/9/93/Karts.gif", {
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const png = await sharp(buf)
          .resize(320, 320, { fit: "inside", withoutEnlargement: true })
          .png()
          .toBuffer();
        fs.writeFileSync("public/logos/karts.png", png);
        karts.logoUrl = "/logos/karts.png";
        console.log("INSTALLED OFFICIAL K-ARTS LOGO -> /logos/karts.png");
      }
    } catch (e) {
      console.log("K-ARTS fetch fallback:", e);
    }
  }

  // Install official Harbin Institute of Technology (hit) colored emblem
  const hit = unis.find((u) => u.slug === "hit");
  if (hit && !hit.logoUrl) {
    try {
      const res = await fetch(
        "https://commons.wikimedia.org/w/api.php?action=query&titles=File:Harbin_Institute_of_Technology_logo.svg&prop=imageinfo&iiprop=url&iiurlwidth=320&format=json",
        { headers: { "User-Agent": UA } }
      );
      const j = (await res.json()) as any;
      const thumb = (Object.values(j?.query?.pages || {})[0] as any)?.imageinfo?.[0]?.thumburl;
      if (thumb) {
        const r2 = await fetch(thumb, { headers: { "User-Agent": UA } });
        if (r2.ok) {
          const png = await sharp(Buffer.from(await r2.arrayBuffer()))
            .resize(320, 320, { fit: "inside", withoutEnlargement: true })
            .png()
            .toBuffer();
          fs.writeFileSync("public/logos/hit.png", png);
          hit.logoUrl = "/logos/hit.png";
          console.log("INSTALLED OFFICIAL HIT LOGO -> /logos/hit.png");
        }
      }
    } catch {}
  }

  fs.writeFileSync("data/universities.json", JSON.stringify(unis, null, 2), "utf8");
  const totalWithLogo = unis.filter((u) => Boolean(u.logoUrl)).length;
  console.log(
    `POLISH DONE! Purged invisible/wrong=${purgedWhiteOrBad} | Verified clean logos=${totalWithLogo}/${unis.length}`
  );
}

main();
