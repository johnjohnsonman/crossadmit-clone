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
  color: string;
  yieldRate: number;
  coverPhotoUrl?: string;
  gallery: GalleryItem[];
}

async function fetchJson(url: string, timeoutMs = 8000): Promise<any | null> {
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: ac.signal,
      headers: { "User-Agent": "CrossAdmitCampusGallery/1.0 (https://www.crossadmit.com)" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const BAD_FILE_RX =
  /(logo|seal|emblem|crest|coat_of_arms|arms|flag|map|locator|location|chart|graph|diagram|signature|portrait|headshot|president|dean|professor|rector|chancellor|icon|symbol|badge|banner|wordmark|blank|stub|ambox|commons-logo|wiki|question|padlock|edit|award|medal|certificate|diploma|plan|blueprint|floorplan|schedule)/i;

function cleanCaption(fileTitle: string, uniName: string): string {
  const base = fileTitle
    .replace(/^File:/i, "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!base || base.length < 4) return `${uniName} Campus View`;
  return base.length > 72 ? base.slice(0, 69) + "..." : base;
}

async function fetchCampusPhotosForSchool(enName: string, limit = 5): Promise<Array<{ url: string; title: string; author: string }>> {
  const cleanName = enName.replace(/\([^)]*\)/g, "").trim();
  const found: Array<{ url: string; title: string; author: string }> = [];
  const seenUrls = new Set<string>();

  // Strategy 1: En Wikipedia page images (best curated campus landmarks!)
  const wpUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(cleanName)}&prop=images&imlimit=25&redirects=1&format=json`;
  const wpData = await fetchJson(wpUrl);
  const wpTitles: string[] = [];
  for (const p of Object.values(wpData?.query?.pages || {}) as any[]) {
    for (const im of (p?.images || []) as Array<{ title: string }>) {
      if (/\.(jpe?g|png)$/i.test(im.title) && !BAD_FILE_RX.test(im.title)) {
        wpTitles.push(im.title);
      }
    }
  }

  // Strategy 2: Wikimedia Commons search for campus/building/library/quad views
  const cmUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srlimit=10&srsearch=${encodeURIComponent(`"${cleanName}" (campus OR library OR hall OR gate OR building OR quad)`)}&format=json`;
  const cmData = await fetchJson(cmUrl);
  const cmTitles: string[] = ((cmData?.query?.search || []) as Array<{ title: string }>)
    .map((r) => r.title)
    .filter((t) => /\.(jpe?g|png)$/i.test(t) && !BAD_FILE_RX.test(t));

  const candidateTitles = [...new Set([...wpTitles.slice(0, 10), ...cmTitles.slice(0, 10)])].slice(0, 14);
  if (candidateTitles.length === 0) return found;

  // Batch imageinfo lookup (1 single HTTP request per school!)
  const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(candidateTitles.join("|"))}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=960&format=json`;
  const infoData = await fetchJson(infoUrl);
  const pages = Object.values(infoData?.query?.pages || {}) as any[];

  for (const p of pages) {
    if (found.length >= limit) break;
    const ii = p?.imageinfo?.[0];
    if (!ii) continue;
    const mime = String(ii.mime || "").toLowerCase();
    if (!mime.includes("jpeg") && !mime.includes("jpg") && !mime.includes("png")) continue;
    const w = Number(ii.width || 0);
    const h = Number(ii.height || 0);
    // Strict landscape high-res photo filter (no tiny thumbnails, no tall portraits, no super-wide strips)
    if (w < 640 || h < 400) continue;
    const ratio = w / h;
    if (ratio < 1.05 || ratio > 2.4) continue;

    const url = String(ii.thumburl || ii.url || "");
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);

    const artistRaw = String(ii.extmetadata?.Artist?.value || "Wikimedia Commons")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const author = artistRaw.length > 32 ? artistRaw.slice(0, 29) + "..." : artistRaw || "Wikimedia Commons";

    found.push({
      url,
      title: cleanCaption(String(p.title || ""), cleanName),
      author,
    });
  }

  return found;
}

const PRIORITY_SLUGS = new Set([
  "snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang", "cau", "khu",
  "hufs", "uos", "ewha", "konkuk", "dongguk", "hongik", "pnu", "knu", "karts", "ajou", "inha",
  "unist", "gist", "kookmin", "soongsil", "sejong", "sookmyung", "cnu", "jnu",
  "harvard", "stanford", "mit", "yale", "princeton", "columbia", "upenn", "cornell", "brown",
  "uchicago", "northwestern", "jhu", "uc-berkeley", "ucla", "usc", "nyu", "bu", "duke", "cmu",
  "umich", "ut-austin", "gatech", "uiuc", "caltech", "dartmouth", "rice", "vanderbilt", "georgetown",
  "oxford", "cambridge", "imperial", "lse", "ucl", "kcl", "edinburgh", "manchester", "warwick", "st-andrews",
  "utokyo", "kyoto", "osaka", "tohoku", "waseda", "keio", "titech", "hitotsubashi", "nagoya", "kyushu",
  "tsinghua", "peking", "fudan", "sjtu", "zju", "ustc", "nju", "whu", "sysu", "hit",
  "eth-zurich", "epfl", "tum", "lmu-munich", "rwth-aachen", "heidelberg", "sciences-po", "hec-paris", "sorbonne", "bocconi", "polimi", "bologna", "delft", "uva-nl", "ku-leuven",
  "nus", "ntu-sg", "hku", "cuhk", "hkust", "ntu-tw", "chula", "mahidol", "ui-id", "itb-id", "um-my",
  "usp", "unicamp", "ufrj", "unam", "tec-monterrey", "uc-chile", "uchile", "uniandes", "unal", "uba",
  "iit-bombay", "iit-delhi", "iit-madras", "iit-kanpur", "bits-pilani", "iiit-hyderabad", "iisc",
  "koc", "metu", "kaust", "kfupm", "nyu-abudhabi", "technion", "tel-aviv", "uct", "auc-eg",
  "utoronto", "waterloo", "ubc", "mcgill", "unimelb", "usyd", "anu", "unsw", "uq", "monash", "auckland",
]);

async function main() {
  const unis: UniRecord[] = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));

  // Pick top 180 priority & highest-yield global + Korean universities
  const sorted = [...unis].sort((a, b) => {
    const ap = PRIORITY_SLUGS.has(a.slug) ? 1 : 0;
    const bp = PRIORITY_SLUGS.has(b.slug) ? 1 : 0;
    if (ap !== bp) return bp - ap;
    return (b.yieldRate || 0) - (a.yieldRate || 0);
  });
  const targets = sorted.slice(0, 180);

  console.log(`[Gallery Enrich] Fetching 4-5 real campus photos for ${targets.length} flagship universities...`);
  let enrichedSchools = 0;
  let addedPhotos = 0;

  for (let i = 0; i < targets.length; i += 6) {
    const batch = targets.slice(i, i + 6);
    await Promise.all(
      batch.map(async (u) => {
        const existingReal = (u.gallery || []).filter((g) => Boolean(g.imageUrl));
        if (existingReal.length >= 4) return;

        const photos = await fetchCampusPhotosForSchool(u.name.en, 5);
        if (photos.length === 0) return;

        const existingUrls = new Set(existingReal.map((g) => g.imageUrl));
        if (u.coverPhotoUrl) existingUrls.add(u.coverPhotoUrl);

        // Rebuild gallery keeping existing real photos first (dropping fake gradient-only placeholders!)
        const nextGallery: GalleryItem[] = [...existingReal];
        if (nextGallery.length === 0 && u.coverPhotoUrl) {
          nextGallery.push({
            id: `${u.slug}-g-cover`,
            title: `${u.name.en} Campus`,
            author: "Wikimedia Commons",
            imageUrl: u.coverPhotoUrl,
            fallbackGradient: `linear-gradient(135deg, ${u.color || "#1D4ED8"} 0%, #0F172A 100%)`,
            icon: "🏛️",
            likes: 42,
            createdAt: "2026-12-01",
          });
        }

        let idx = nextGallery.length + 1;
        for (const p of photos) {
          if (nextGallery.length >= 6) break;
          if (existingUrls.has(p.url)) continue;
          existingUrls.add(p.url);
          nextGallery.push({
            id: `${u.slug}-gal-${idx++}`,
            title: p.title,
            author: p.author,
            imageUrl: p.url,
            fallbackGradient: `linear-gradient(135deg, ${u.color || "#1D4ED8"} 0%, #0F172A 100%)`,
            icon: "📸",
            likes: 18 + (idx * 7) % 45,
            createdAt: "2026-12-08",
          });
          addedPhotos++;
        }

        // Also fill missing coverPhotoUrl if found!
        if (!u.coverPhotoUrl && nextGallery[0]?.imageUrl) {
          u.coverPhotoUrl = nextGallery[0].imageUrl;
        }

        if (nextGallery.length > existingReal.length) {
          u.gallery = nextGallery;
          enrichedSchools++;
        }
      })
    );
    if ((i + 6) % 36 === 0 || i + 6 >= targets.length) {
      console.log(`  Progress ${Math.min(i + 6, targets.length)}/${targets.length} -> enriched=${enrichedSchools} schools, +${addedPhotos} real campus photos`);
    }
  }

  // Also clean fake gradient-only placeholder items from all other schools that ALREADY have >= 1 real image
  let placeholdersRemoved = 0;
  for (const u of unis) {
    const realImgs = (u.gallery || []).filter((g) => Boolean(g.imageUrl));
    if (realImgs.length > 0 && realImgs.length < (u.gallery || []).length) {
      placeholdersRemoved += u.gallery.length - realImgs.length;
      u.gallery = realImgs;
    }
  }

  fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2), "utf8");
  const totalRealImgs = unis.reduce((s, x) => s + (x.gallery || []).filter((g) => g.imageUrl).length, 0);
  const multiPhotoSchools = unis.filter((x) => (x.gallery || []).filter((g) => g.imageUrl).length >= 2).length;
  console.log(`\n=== Campus Gallery Enrichment Complete ===`);
  console.log(`Enriched flagship schools: ${enrichedSchools} (+${addedPhotos} new real high-res photos)`);
  console.log(`Removed fake gradient placeholders: ${placeholdersRemoved}`);
  console.log(`Total real campus gallery photos: ${totalRealImgs} (${multiPhotoSchools} multi-photo galleries)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
