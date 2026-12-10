import fs from "fs";
import path from "path";

const UNIS_PATH = path.join(process.cwd(), "data", "universities.json");
const BAD_FILE_RX =
  /(logo|seal|emblem|crest|coat_of_arms|arms|flag|map|locator|location|chart|graph|diagram|signature|portrait|headshot|president|dean|professor|rector|chancellor|icon|symbol|badge|banner|wordmark|blank|stub|ambox|commons-logo|wiki|question|padlock|edit|award|medal|certificate|diploma|plan|blueprint|floorplan|schedule)/i;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url: string, timeoutMs = 8000): Promise<any | null> {
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: ac.signal,
      headers: { "User-Agent": "CrossAdmitGalleryBot/1.1 (https://www.crossadmit.com; contact@crossadmit.com)" },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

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

async function fetchPhotos(enName: string, limit = 5) {
  const cleanName = enName.replace(/\([^)]*\)/g, "").trim();
  const found: Array<{ url: string; title: string; author: string }> = [];
  const seen = new Set<string>();

  const wpData = await fetchJson(
    `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(cleanName)}&prop=images&imlimit=25&redirects=1&format=json`
  );
  const wpTitles: string[] = [];
  for (const p of Object.values(wpData?.query?.pages || {}) as any[]) {
    for (const im of (p?.images || []) as Array<{ title: string }>) {
      if (/\.(jpe?g|png)$/i.test(im.title) && !BAD_FILE_RX.test(im.title)) wpTitles.push(im.title);
    }
  }
  await sleep(180);

  const cmData = await fetchJson(
    `https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srlimit=8&srsearch=${encodeURIComponent(`"${cleanName}" (campus OR library OR hall OR building)`)}&format=json`
  );
  const cmTitles: string[] = ((cmData?.query?.search || []) as Array<{ title: string }>)
    .map((r) => r.title)
    .filter((t) => /\.(jpe?g|png)$/i.test(t) && !BAD_FILE_RX.test(t));

  const candidateTitles = [...new Set([...wpTitles.slice(0, 10), ...cmTitles.slice(0, 8)])].slice(0, 12);
  if (candidateTitles.length === 0) return found;

  await sleep(180);
  const infoData = await fetchJson(
    `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(candidateTitles.join("|"))}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=960&format=json`
  );
  for (const p of Object.values(infoData?.query?.pages || {}) as any[]) {
    if (found.length >= limit) break;
    const ii = p?.imageinfo?.[0];
    if (!ii) continue;
    const mime = String(ii.mime || "").toLowerCase();
    if (!mime.includes("jpeg") && !mime.includes("jpg") && !mime.includes("png")) continue;
    const w = Number(ii.width || 0);
    const h = Number(ii.height || 0);
    if (w < 640 || h < 400) continue;
    const ratio = w / h;
    if (ratio < 1.05 || ratio > 2.4) continue;
    const url = String(ii.thumburl || ii.url || "");
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const artistRaw = String(ii.extmetadata?.Artist?.value || "Wikimedia Commons")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    found.push({
      url,
      title: cleanCaption(String(p.title || ""), cleanName),
      author: artistRaw.length > 32 ? artistRaw.slice(0, 29) + "..." : artistRaw || "Wikimedia Commons",
    });
  }
  return found;
}

const PRIORITY_SLUGS = [
  "snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang", "cau", "khu",
  "hufs", "uos", "ewha", "konkuk", "dongguk", "hongik", "pnu", "knu", "karts", "ajou", "inha",
  "unist", "gist", "harvard", "stanford", "mit", "yale", "princeton", "columbia", "upenn",
  "cornell", "brown", "uchicago", "northwestern", "jhu", "uc-berkeley", "ucla", "usc", "nyu",
  "bu", "duke", "cmu", "umich", "ut-austin", "gatech", "uiuc", "caltech", "oxford", "cambridge",
  "imperial", "lse", "ucl", "kcl", "edinburgh", "utokyo", "kyoto", "osaka", "tohoku", "waseda",
  "keio", "tsinghua", "peking", "fudan", "sjtu", "zju", "ustc", "eth-zurich", "epfl", "tum",
  "lmu-munich", "rwth-aachen", "sciences-po", "hec-paris", "sorbonne", "bocconi", "polimi",
  "nus", "ntu-sg", "hku", "cuhk", "hkust", "chula", "mahidol", "ui-id", "itb-id",
  "usp", "unicamp", "unam", "tec-monterrey", "uc-chile", "uchile", "uniandes", "unal", "uba",
  "iit-bombay", "iit-delhi", "iit-madras", "iit-kanpur", "bits-pilani", "iiit-hyderabad",
  "koc", "metu", "kaust", "kfupm", "nyu-abudhabi", "technion", "tel-aviv",
  "utoronto", "waterloo", "ubc", "mcgill", "unimelb", "usyd", "anu", "unsw",
];

async function main() {
  const unis = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8")) as any[];
  const bySlug = new Map(unis.map((u) => [u.slug, u]));
  const targets = PRIORITY_SLUGS.map((s) => bySlug.get(s)).filter(
    (u) => u && (u.gallery || []).filter((g: any) => Boolean(g.imageUrl)).length < 3
  );

  console.log(`[Gallery Pass 2] Gentle Wikimedia fetch for remaining ${targets.length} flagship schools...`);
  let enriched = 0;
  let added = 0;

  for (let i = 0; i < targets.length; i += 2) {
    const batch = targets.slice(i, i + 2);
    await Promise.all(
      batch.map(async (u) => {
        const photos = await fetchPhotos(u.name.en, 5);
        if (photos.length === 0) return;
        const existingReal = (u.gallery || []).filter((g: any) => Boolean(g.imageUrl));
        const seenUrls = new Set(existingReal.map((g: any) => g.imageUrl));
        const next = [...existingReal];
        let idx = next.length + 1;
        for (const p of photos) {
          if (next.length >= 6) break;
          if (seenUrls.has(p.url)) continue;
          seenUrls.add(p.url);
          next.push({
            id: `${u.slug}-gal2-${idx++}`,
            title: p.title,
            author: p.author,
            imageUrl: p.url,
            fallbackGradient: `linear-gradient(135deg, ${u.color || "#1D4ED8"} 0%, #0F172A 100%)`,
            icon: "📸",
            likes: 15 + (idx * 9) % 40,
            createdAt: "2026-12-10",
          });
          added++;
        }
        if (!u.coverPhotoUrl && next[0]?.imageUrl) u.coverPhotoUrl = next[0].imageUrl;
        if (next.length > existingReal.length) {
          u.gallery = next;
          enriched++;
        }
      })
    );
    await sleep(350);
  }

  fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2), "utf8");
  const totalReal = unis.reduce((s, x) => s + (x.gallery || []).filter((g: any) => g.imageUrl).length, 0);
  const multi = unis.filter((x) => (x.gallery || []).filter((g: any) => g.imageUrl).length >= 2).length;
  console.log(`[Gallery Pass 2 Done] +${enriched} schools, +${added} photos -> total=${totalReal} real photos (${multi} multi-photo galleries)`);
}

main();
