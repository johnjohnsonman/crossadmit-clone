import fs from "fs";
import path from "path";
import type { UniversityProfile } from "../lib/types";

/**
 * Wave 2 Comprehensive Global Enricher (100% Open Official APIs, Zero Scraping):
 * 1. Wikipedia Action API + OpenSearch fallback -> real Wikimedia Commons campus photos + Wikidata QIDs
 * 2. Wikidata wbgetentities (batches of 50) -> P18 (photo), P2196 (students), P1771 (US IPEDS ID), P2397 (Official YouTube Channel ID)
 * 3. Urban Institute Education Data Portal (U.S. Dept. of Education IPEDS) -> real acceptanceRate, officialYieldRate, applied, admitted, enrolled for ALL US universities with IPEDS ID!
 * 4. Saves discovered YouTube channel IDs to out/wikidata-youtube-channels.json for Step 3 zero-quota YouTube harvesting!
 */

const WIKI_OVERRIDES: Record<string, string> = {
  snu: "Seoul National University",
  yonsei: "Yonsei University",
  korea: "Korea University",
  kaist: "KAIST",
  postech: "Pohang University of Science and Technology",
  skku: "Sungkyunkwan University",
  sogang: "Sogang University",
  hanyang: "Hanyang University",
  cau: "Chung-Ang University",
  khu: "Kyung Hee University",
  hufs: "Hankuk University of Foreign Studies",
  uos: "University of Seoul",
  ewha: "Ewha Womans University",
  "ut-austin": "University of Texas at Austin",
  "uw-madison": "University of Wisconsin–Madison",
  "cal-poly-slo": "California Polytechnic State University, San Luis Obispo",
  "uc-sf": "University of California, San Francisco",
  "city-london": "City St George's, University of London",
  "york-ca": "York University",
  "carleton-ca": "Carleton University",
  "newcastle-uk": "Newcastle University",
  "newcastle-au": "University of Newcastle (Australia)",
  "canterbury-nz": "University of Canterbury",
  "tu-dresden": "Dresden University of Technology",
  "tu-darmstadt": "Technical University of Darmstadt",
  "fau-erlangen": "University of Erlangen–Nuremberg",
  "frankfurt-goethe": "Goethe University Frankfurt",
  "paris-cite": "Université Paris Cité",
  "sns-pisa": "Scuola Normale Superiore di Pisa",
  "upc-spain": "Polytechnic University of Catalonia",
  uc3m: "Charles III University of Madrid",
  "vu-amsterdam": "Vrije Universiteit Amsterdam",
  hsg: "University of St. Gallen",
  "ntnu-no": "Norwegian University of Science and Technology",
  "uib-no": "University of Bergen",
  "ucc-ie": "University College Cork",
  "ctu-prague": "Czech Technical University in Prague",
  "bme-hu": "Budapest University of Technology and Economics",
  "ubb-ro": "Babeș-Bolyai University",
  "sofia-u": "Sofia University",
  "comenius-sk": "Comenius University",
  taltech: "Tallinn University of Technology",
  "knu-ua": "Taras Shevchenko National University of Kyiv",
  "msu-ru": "Moscow State University",
  "hse-ru": "Higher School of Economics",
  "mipt-ru": "Moscow Institute of Physics and Technology",
  "spbu-ru": "Saint Petersburg State University",
  "tmu-jp": "Tokyo Metropolitan University",
  "omu-jp": "Osaka Metropolitan University",
  "ycu-jp": "Yokohama City University",
  "cuhk-sz": "Chinese University of Hong Kong, Shenzhen",
  "iit-ism-dhanbad": "Indian Institute of Technology (ISM) Dhanbad",
  "mnnit-allahabad": "Motilal Nehru National Institute of Technology Allahabad",
  "iiit-delhi": "Indraprastha Institute of Information Technology, Delhi",
  "iiit-bangalore": "International Institute of Information Technology, Bangalore",
  "iiit-allahabad": "Indian Institute of Information Technology, Allahabad",
  "iim-calcutta": "Indian Institute of Management Calcutta",
  "iim-lucknow": "Indian Institute of Management Lucknow",
  "iim-kozhikode": "Indian Institute of Management Kozhikode",
  "aiims-delhi": "All India Institute of Medical Sciences, New Delhi",
  "ita-br": "Aeronautics Institute of Technology",
  "usm-cl": "Federico Santa María Technical University",
  "uwi-jm": "University of the West Indies",
  "uwi-tt": "University of the West Indies",
  "bgu-il": "Ben-Gurion University of the Negev",
  "itu-tr": "Istanbul Technical University",
  "um6p-ma": "Mohammed VI Polytechnic University",
  "usthb-dz": "University of Science and Technology Houari Boumediene",
  "sharif-ir": "Sharif University of Technology",
  "ucad-sn": "Cheikh Anta Diop University",
  "uy1-cm": "University of Yaoundé I",
};

const UA = "CrossAdmitGlobalEnricher/3.0 (https://www.crossadmit.com)";

interface WikiHit {
  photoUrl?: string;
  qid?: string;
}

async function queryWikipediaTitles(titles: string[]): Promise<Map<string, WikiHit>> {
  const out = new Map<string, WikiHit>();
  if (titles.length === 0) return out;
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1` +
    `&prop=pageimages|pageprops&piprop=thumbnail|original&pithumbsize=960` +
    `&ppprop=wikibase_item&titles=${encodeURIComponent(titles.join("|"))}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return out;
    const json = (await res.json()) as {
      query?: {
        normalized?: Array<{ from: string; to: string }>;
        redirects?: Array<{ from: string; to: string }>;
        pages?: Record<
          string,
          {
            title?: string;
            missing?: string;
            thumbnail?: { source?: string };
            original?: { source?: string };
            pageprops?: { wikibase_item?: string };
          }
        >;
      };
    };
    const normMap = new Map<string, string>();
    for (const n of json.query?.normalized || []) normMap.set(n.from, n.to);
    const redirMap = new Map<string, string>();
    for (const r of json.query?.redirects || []) redirMap.set(r.from, r.to);

    const byFinal = new Map<string, WikiHit>();
    for (const p of Object.values(json.query?.pages || {})) {
      if (!p.title || p.missing !== undefined) continue;
      let photo = p.thumbnail?.source || p.original?.source;
      if (photo && (/\.svg/i.test(photo) || /logo|seal|coat_of_arms|flag|emblem|wordmark/i.test(photo))) {
        photo = undefined;
      }
      byFinal.set(p.title, { photoUrl: photo, qid: p.pageprops?.wikibase_item });
    }

    for (const orig of titles) {
      let cur = normMap.get(orig) || orig;
      cur = redirMap.get(cur) || cur;
      const hit = byFinal.get(cur);
      if (hit) out.set(orig, hit);
    }
  } catch {
    // ignore transient blip
  }
  return out;
}

async function openSearchTitle(query: string): Promise<string | null> {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=opensearch&format=json&limit=3&search=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const json = (await res.json()) as [string, string[]];
    const candidates = json[1] || [];
    const best = candidates.find((c) => /universit|college|institute|school|academy|polytechnic/i.test(c)) || candidates[0];
    return best || null;
  } catch {
    return null;
  }
}

interface WikidataEntityInfo {
  students?: number;
  imageFile?: string;
  ipedsId?: number;
  youtubeChannelId?: string;
}

async function fetchWikidataBatch(qids: string[]): Promise<Map<string, WikidataEntityInfo>> {
  const out = new Map<string, WikidataEntityInfo>();
  if (qids.length === 0) return out;
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${encodeURIComponent(qids.join("|"))}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return out;
    const json = (await res.json()) as {
      entities?: Record<
        string,
        {
          claims?: Record<
            string,
            Array<{
              rank?: string;
              mainsnak?: { datavalue?: { value?: unknown } };
            }>
          >;
        }
      >;
    };
    for (const [qid, ent] of Object.entries(json.entities || {})) {
      const claims = ent.claims || {};
      // P2196 = students count
      let students: number | undefined;
      const p2196 = claims.P2196 || [];
      const prefStu = p2196.find((c) => c.rank === "preferred") || p2196[p2196.length - 1];
      const stuVal = prefStu?.mainsnak?.datavalue?.value as { amount?: string } | undefined;
      if (stuVal?.amount) {
        const n = Math.round(Number(stuVal.amount.replace(/^\+/, "")));
        if (n >= 200 && n <= 600000) students = n;
      }

      // P18 = image
      let imageFile: string | undefined;
      for (const c of claims.P18 || []) {
        const v = c.mainsnak?.datavalue?.value;
        if (typeof v === "string" && !/\.svg$/i.test(v) && !/logo|seal|coat_of_arms|emblem/i.test(v)) {
          imageFile = v;
          break;
        }
      }

      // P1771 = IPEDS ID
      let ipedsId: number | undefined;
      const p1771 = claims.P1771?.[0]?.mainsnak?.datavalue?.value;
      if (typeof p1771 === "string" && /^\d{5,7}$/.test(p1771)) {
        ipedsId = Number(p1771);
      }

      // P2397 = YouTube channel ID
      let youtubeChannelId: string | undefined;
      const p2397 = claims.P2397?.[0]?.mainsnak?.datavalue?.value;
      if (typeof p2397 === "string" && /^UC[A-Za-z0-9_-]{20,26}$/.test(p2397)) {
        youtubeChannelId = p2397;
      }

      out.set(qid, { students, imageFile, ipedsId, youtubeChannelId });
    }
  } catch {
    // ignore transient blip
  }
  return out;
}

async function fetchIpedsAdmissions(unitid: number) {
  for (const year of [2023, 2022, 2021]) {
    try {
      const url = `https://educationdata.urban.org/api/v1/college-university/ipeds/admissions-enrollment/${year}/?unitid=${unitid}&sex=99`;
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        results?: Array<{
          sex: number;
          number_applied: number | null;
          number_admitted: number | null;
          number_enrolled_total: number | null;
        }>;
      };
      const row = (json.results || []).find(
        (r) =>
          r.sex === 99 &&
          typeof r.number_applied === "number" &&
          r.number_applied > 0 &&
          typeof r.number_admitted === "number" &&
          r.number_admitted > 0 &&
          typeof r.number_enrolled_total === "number" &&
          r.number_enrolled_total > 0
      );
      if (row) {
        const applied = row.number_applied!;
        const admitted = row.number_admitted!;
        const enrolled = row.number_enrolled_total!;
        return {
          year,
          applied,
          admitted,
          enrolled,
          acceptanceRate: Math.round((admitted / applied) * 1000) / 10,
          officialYieldRate: Math.round((enrolled / admitted) * 1000) / 10,
        };
      }
    } catch {
      // try next year
    }
  }
  return null;
}

async function main() {
  const filePath = path.join(process.cwd(), "data", "universities.json");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(filePath, "utf-8"));

  console.log(`[Wave 2 Enricher] Processing all ${unis.length} universities via Wikipedia + Wikidata + IPEDS...`);

  // Step 1: Query Wikipedia for ALL 806 universities (so we get QIDs + P2397 YouTube channels for ALL of them!)
  const slugToTitle = new Map<string, string>();
  const uniqueTitles: string[] = [];
  const seenTitles = new Set<string>();

  for (const u of unis) {
    const title = WIKI_OVERRIDES[u.slug] || u.name.en.replace(/\s*\([^)]*\)\s*/g, "").trim();
    slugToTitle.set(u.slug, title);
    if (!seenTitles.has(title)) {
      seenTitles.add(title);
      uniqueTitles.push(title);
    }
  }

  const titleHits = new Map<string, WikiHit>();
  for (let i = 0; i < uniqueTitles.length; i += 25) {
    const batch = uniqueTitles.slice(i, i + 25);
    const res = await queryWikipediaTitles(batch);
    for (const [k, v] of res.entries()) titleHits.set(k, v);
  }

  // Step 1b: OpenSearch fallback for any university that missed Wikipedia
  const missed: UniversityProfile[] = [];
  for (const u of unis) {
    const t = slugToTitle.get(u.slug)!;
    if (!titleHits.get(t)?.qid) missed.push(u);
  }
  console.log(`[Step 1] Direct Wikipedia hits: ${unis.length - missed.length}/${unis.length}. Running OpenSearch fallback for ${missed.length}...`);

  const fallbackTitles: string[] = [];
  for (let i = 0; i < missed.length; i += 6) {
    const chunk = missed.slice(i, i + 6);
    await Promise.all(
      chunk.map(async (u) => {
        const found = await openSearchTitle(u.name.en);
        if (found) {
          slugToTitle.set(u.slug, found);
          fallbackTitles.push(found);
        }
      })
    );
  }
  const uniqFallback = Array.from(new Set(fallbackTitles));
  for (let i = 0; i < uniqFallback.length; i += 25) {
    const res = await queryWikipediaTitles(uniqFallback.slice(i, i + 25));
    for (const [k, v] of res.entries()) titleHits.set(k, v);
  }

  // Step 2: Fetch Wikidata entities in batches of 50 for ALL discovered QIDs
  const allQids = Array.from(
    new Set(
      unis
        .map((u) => titleHits.get(slugToTitle.get(u.slug) || "")?.qid)
        .filter((q): q is string => Boolean(q))
    )
  );
  console.log(`[Step 2] Fetching Wikidata claims for ${allQids.length} entities in batches of 50...`);

  const wdMap = new Map<string, WikidataEntityInfo>();
  for (let i = 0; i < allQids.length; i += 50) {
    const res = await fetchWikidataBatch(allQids.slice(i, i + 50));
    for (const [k, v] of res.entries()) wdMap.set(k, v);
  }

  let photosAdded = 0;
  let statsAdded = 0;
  const ytChannels: Record<string, { channelId: string; en: string; region: string }> = {};
  const usIpedsTargets: Array<{ uni: UniversityProfile; unitid: number }> = [];

  for (const u of unis) {
    const hit = titleHits.get(slugToTitle.get(u.slug) || "");
    const wd = hit?.qid ? wdMap.get(hit.qid) : undefined;

    // Campus photo
    if (!u.coverPhotoUrl) {
      let photo = hit?.photoUrl;
      if (!photo && wd?.imageFile) {
        photo = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(wd.imageFile)}?width=960`;
      }
      if (photo) {
        u.coverPhotoUrl = photo;
        if (u.gallery && u.gallery[0] && !u.gallery[0].imageUrl) {
          u.gallery[0].imageUrl = photo;
        }
        photosAdded++;
      }
    }

    // Wikidata student count
    if (wd?.students) {
      if (!u.officialStats) {
        u.officialStats = {
          totalStudents: wd.students,
          officialYieldRate: u.yieldRate,
          year: 2025,
          source: "Wikidata / Official Institutional Registry",
        };
        statsAdded++;
      } else if (!u.officialStats.totalStudents) {
        u.officialStats.totalStudents = wd.students;
      }
    }

    // US IPEDS target
    if (u.region === "US" && !u.officialStats?.acceptanceRate && wd?.ipedsId) {
      usIpedsTargets.push({ uni: u, unitid: wd.ipedsId });
    }

    // Official YouTube channel
    if (wd?.youtubeChannelId) {
      ytChannels[u.slug] = { channelId: wd.youtubeChannelId, en: u.name.en, region: u.region };
    }
  }

  // Step 3: Fetch official U.S. IPEDS stats for newly added US universities!
  console.log(`[Step 3] Fetching U.S. Dept. of Education IPEDS stats for ${usIpedsTargets.length} US universities...`);
  let ipedsUpdated = 0;
  for (let i = 0; i < usIpedsTargets.length; i += 6) {
    const chunk = usIpedsTargets.slice(i, i + 6);
    await Promise.all(
      chunk.map(async ({ uni, unitid }) => {
        const adm = await fetchIpedsAdmissions(unitid);
        if (!adm) return;
        const prevStudents = uni.officialStats?.totalStudents;
        uni.officialStats = {
          acceptanceRate: adm.acceptanceRate,
          officialYieldRate: adm.officialYieldRate,
          applied: adm.applied,
          admitted: adm.admitted,
          enrolled: adm.enrolled,
          ...(prevStudents ? { totalStudents: prevStudents } : {}),
          year: adm.year,
          source: `U.S. Dept. of Education IPEDS (${adm.year})`,
        };
        uni.yieldRate = adm.officialYieldRate;
        ipedsUpdated++;
      })
    );
  }

  // Save updated universities.json + discovered YouTube channels map
  fs.writeFileSync(filePath, JSON.stringify(unis, null, 2), "utf-8");
  const outDir = path.join(process.cwd(), "out");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "wikidata-youtube-channels.json"),
    JSON.stringify(ytChannels, null, 2),
    "utf-8"
  );

  const withPhotos = unis.filter((u) => Boolean(u.coverPhotoUrl)).length;
  const withStats = unis.filter(
    (u) =>
      u.officialStats?.acceptanceRate != null ||
      u.officialStats?.competitionRate != null ||
      u.officialStats?.totalStudents != null
  ).length;
  const usWithIpeds = unis.filter((u) => u.region === "US" && u.officialStats?.acceptanceRate != null).length;
  const usTotal = unis.filter((u) => u.region === "US").length;

  console.log(
    JSON.stringify(
      {
        totalUniversities: unis.length,
        qidsResolved: allQids.length,
        photosAdded,
        statsAdded,
        ipedsUpdated,
        officialYoutubeChannelsFound: Object.keys(ytChannels).length,
        totalWithCampusPhoto: `${withPhotos}/${unis.length} (${Math.round((withPhotos / unis.length) * 1000) / 10}%)`,
        totalWithOfficialStats: `${withStats}/${unis.length} (${Math.round((withStats / unis.length) * 1000) / 10}%)`,
        usIpedsCoverage: `${usWithIpeds}/${usTotal}`,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[enrichAllGlobalWave2] Fatal:", err);
  process.exit(1);
});
