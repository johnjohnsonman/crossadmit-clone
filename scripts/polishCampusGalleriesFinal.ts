import fs from "fs";
import path from "path";

const UNIS_PATH = path.join(process.cwd(), "data", "universities.json");

interface GalleryItem {
  id: string;
  title: string;
  author: string;
  imageUrl?: string;
  fallbackGradient: string;
  icon: string;
  likes: number;
  createdAt: string;
}

interface UniRecord {
  slug: string;
  name: { ko: string; en: string; zh?: string; ja?: string };
  shortName: string;
  city: string;
  country: string;
  countryCode: string;
  region: string;
  color: string;
  yieldRate: number;
  coverPhotoUrl?: string;
  coverGradient: string;
  gallery: GalleryItem[];
}

function extractFilename(url: string): string {
  if (!url) return "";
  try {
    const clean = url.split("?")[0];
    const parts = clean.split("/");
    let name = decodeURIComponent(parts[parts.length - 1] || "");
    name = name.replace(/^\d+px-/, "");
    return name;
  } catch {
    return url;
  }
}

function normFileKey(url: string): string {
  return extractFilename(url)
    .toLowerCase()
    .replace(/[\s_-]+/g, "")
    .replace(/\.jpeg$/i, ".jpg");
}

const STRICT_GALLERY_PURGE_RX: RegExp[] = [
  // Subway / transit / signs / plaques / benches
  /(\bstn\b|stn[-_\s.]|platform|subway|metro|station|bus[\s_-]*stop|clean[\s_-]*air[\s_-]*zone|no[\s_-]*smoking|signage|signboard|bench\b|lights[\s_-]*on[\s_-]*a[\s_-]*tree)/i,
  // Historical/military/riot/museum artifacts/maps/diagrams
  /(enigma[\s_-]*machine|puerto[\s_-]*rico|songgirls|four[\s_-]*miler|after[\s_-]*drill|\bnara\b|scholastica[\s_-]*day|riot|cheonhado|ideahexagon|logodetail|wii[\s_-]*harvard|kaist[\s_-]*campus[\s_-]*at[\s_-]*night|lee[\s_-]*han[\s_-]*yeol)/i,
  // Generic bad non-campus subjects caught across 1,142 schools
  /(marathon|runner|5k[\s_-]*run|cheerleader|marching[\s_-]*band|symphony|choir|theater[\s_-]*performance|graduation[\s_-]*cap|commencement|convocation|diploma|transcript|id[\s_-]*card|student[\s_-]*card|menu|cafeteria[\s_-]*food|ramen|noodle|coffee[\s_-]*cup|vending[\s_-]*machine|bicycle[\s_-]*rack|trash|garbage|graffiti|protest|demonstration|strike|strike[\s_-]*rally|memorial[\s_-]*plaque|gravestone|tombstone|cemetery|skeleton|skull|fossil|specimen|herbarium|insect|beetle|butterfly|spider|mushroom|fungus|micrograph|cell[\s_-]*culture|petri[\s_-]*dish|oscilloscope|circuit[\s_-]*board|server[\s_-]*rack|supercomputer[\s_-]*rack|wind[\s_-]*tunnel|jet[\s_-]*engine)/i,
  // File-level junk
  /\.(svg|gif|tiff?|pdf)(\.png)?$/i,
  /(coat[\s_-]*of[\s_-]*arms|emblem|insignia|wordmark|seal[\s_-]*of|logo|flag[\s_-]*of|locator|blank[\s_-]*map|distribution[\s_-]*map|floor[\s_-]*plan|blueprint|schematic|flowchart|histogram|scatter[\s_-]*plot|graph[\s_-]*of)/i,
  /(18[4-9]\d|190\d|191\d|192\d|193\d.*nara|old[\s_-]*postcard|engraving|woodcut|lithograph|etching|watercolor|oil[\s_-]*on[\s_-]*canvas)/i,
];

function shouldPurgeGalleryItem(u: UniRecord, g: GalleryItem): boolean {
  if (!g.imageUrl) return true;
  const fn = extractFilename(g.imageUrl);
  const hay = `${fn} ${g.title || ""}`;
  for (const rx of STRICT_GALLERY_PURGE_RX) {
    if (rx.test(hay)) return true;
  }
  // Never allow random .png diagrams unless filename explicitly says campus/hall/building/gate/library/university
  if (/\.png$/i.test(fn) && !/(campus|hall|building|gate|library|university|main|quad|전경|본관|정문|캠퍼스)/i.test(fn)) {
    return true;
  }
  // Check Harvard-specific wrong-school photo
  if (u.slug === "harvard" && /puerto[\s_-]*rico/i.test(hay)) return true;
  return false;
}

function cleanDisplayTitle(title: string, shortName: string, fn: string): string {
  if (/대표 캠퍼스 전경$/.test(title)) return `${shortName} 대표 캠퍼스 전경`;
  // Clean ugly file IDs / panoramio / numeric prefixes
  let t = (title || fn)
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/\s*-\s*panoramio/gi, "")
    .replace(/\s*panoramio/gi, "")
    .replace(/\s*\(\d{7,}\)/g, "")
    .replace(/^\d{6}-\d{3}-/g, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t || t.length < 4 || /^\d+$/.test(t)) return `${shortName} 캠퍼스 풍경`;
  return t.length > 64 ? t.slice(0, 61) + "..." : t;
}

async function main() {
  const unis = JSON.parse(fs.readFileSync(UNIS_PATH, "utf-8")) as UniRecord[];

  // Build global filename dedupe map so no two universities share the exact same image file
  const globalFileOwners = new Map<string, Set<string>>();
  for (const u of unis) {
    const urls = [u.coverPhotoUrl, ...(u.gallery || []).map((g) => g.imageUrl)].filter(Boolean) as string[];
    for (const url of urls) {
      const k = normFileKey(url);
      if (!globalFileOwners.has(k)) globalFileOwners.set(k, new Set());
      globalFileOwners.get(k)!.add(u.slug);
    }
  }

  let removedItems = 0;
  let dedupedItems = 0;
  let fixedCovers = 0;
  let cleanedTitles = 0;

  for (const u of unis) {
    // 1. Check coverPhotoUrl
    if (u.coverPhotoUrl) {
      const k = normFileKey(u.coverPhotoUrl);
      const shared = globalFileOwners.get(k)?.size || 0;
      const fakeItem: GalleryItem = {
        id: "cov",
        title: "",
        author: "",
        imageUrl: u.coverPhotoUrl,
        fallbackGradient: u.coverGradient,
        icon: "",
        likes: 0,
        createdAt: "",
      };
      if (shared > 1 || shouldPurgeGalleryItem(u, fakeItem)) {
        u.coverPhotoUrl = undefined;
        fixedCovers++;
      }
    }

    // 2. Clean & dedupe gallery[] by normalized filename
    const seenKeys = new Set<string>();
    const cleanGal: GalleryItem[] = [];

    for (const g of u.gallery || []) {
      if (!g.imageUrl) continue;
      const k = normFileKey(g.imageUrl);
      const shared = globalFileOwners.get(k)?.size || 0;
      if (shared > 1 || shouldPurgeGalleryItem(u, g)) {
        removedItems++;
        continue;
      }
      if (seenKeys.has(k)) {
        dedupedItems++;
        continue;
      }
      seenKeys.add(k);

      const fn = extractFilename(g.imageUrl);
      const betterTitle = cleanDisplayTitle(g.title, u.shortName, fn);
      if (betterTitle !== g.title) cleanedTitles++;
      cleanGal.push({
        ...g,
        title: betterTitle,
      });
    }

    // 3. Ensure coverPhotoUrl matches cleanGal[0] (or vice versa) with zero duplicate title like two "대표 캠퍼스 전경"
    if (!u.coverPhotoUrl && cleanGal.length > 0) {
      u.coverPhotoUrl = cleanGal[0].imageUrl;
    }
    if (u.coverPhotoUrl) {
      const covKey = normFileKey(u.coverPhotoUrl);
      const covIdx = cleanGal.findIndex((g) => normFileKey(g.imageUrl || "") === covKey);
      if (covIdx > 0) {
        const [covItem] = cleanGal.splice(covIdx, 1);
        covItem.title = `${u.shortName} 대표 캠퍼스 전경`;
        cleanGal.unshift(covItem);
      } else if (covIdx === 0) {
        cleanGal[0].title = `${u.shortName} 대표 캠퍼스 전경`;
      }
      // Make sure NO second item also says "대표 캠퍼스 전경"
      for (let i = 1; i < cleanGal.length; i++) {
        if (/대표 캠퍼스 전경$/.test(cleanGal[i].title)) {
          const fn = extractFilename(cleanGal[i].imageUrl || "");
          cleanGal[i].title = cleanDisplayTitle("", u.shortName, fn);
        }
      }
    }

    u.gallery = cleanGal.slice(0, 6);
  }

  fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2), "utf-8");

  const finalCovers = unis.filter((u) => u.coverPhotoUrl).length;
  const finalGal = unis.reduce((s, u) => s + (u.gallery || []).length, 0);
  const crossDupsLeft = (() => {
    const m = new Map<string, number>();
    for (const u of unis) {
      const ks = new Set([u.coverPhotoUrl, ...(u.gallery || []).map((g) => g.imageUrl)].filter(Boolean).map((x) => normFileKey(x!)));
      for (const k of ks) m.set(k, (m.get(k) || 0) + 1);
    }
    return [...m.values()].filter((c) => c > 1).length;
  })();

  console.log("=== FINAL GALLERY POLISH COMPLETE ===");
  console.log({
    totalUnis: unis.length,
    removedItems,
    dedupedItems,
    fixedCovers,
    cleanedTitles,
    finalCovers,
    finalGal,
    crossDupsLeft,
  });

  for (const slug of ["kaist", "korea", "snu", "yonsei", "mit", "harvard", "oxford", "usc", "uva", "bu", "yu", "hufs"]) {
    const u = unis.find((x) => x.slug === slug);
    if (!u) continue;
    console.log(`\n[${slug}] cover=${extractFilename(u.coverPhotoUrl || "NONE")} | gallery(${u.gallery.length}):`);
    for (const g of u.gallery) {
      console.log(`   - ${g.title} -> ${extractFilename(g.imageUrl || "")}`);
    }
  }
}

main().catch((err) => {
  console.error("[polishCampusGalleriesFinal] Fatal:", err);
  process.exit(1);
});
