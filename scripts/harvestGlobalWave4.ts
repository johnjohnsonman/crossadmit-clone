import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  CrossAdmitSpecs,
  AdmissionRecord,
} from "../lib/types";

/**
 * Wave-4 Deep School-Specific & Historical (2020–2026) Public Archive Harvester
 * Targets 24 high-volume university & global admission subreddits not yet scanned in Waves 1-3.
 * Zero Orbi, 100% open Arctic Shift public JSON archive.
 */

function buildAliasIndex(unis: UniversityProfile[]) {
  const extra: Record<string, string[]> = {
    "uc-berkeley": ["uc berkeley", "\\bucb\\b", "berkeley", "\\bhaas\\b"],
    ucla: ["\\bucla\\b", "uc los angeles"],
    usc: ["\\busc\\b", "university of southern california", "usc marshall", "usc viterbi"],
    cmu: ["\\bcmu\\b", "carnegie mellon"],
    nyu: ["\\bnyu\\b", "new york university", "nyu stern"],
    umich: ["umich", "university of michigan", "michigan ross"],
    gatech: ["georgia tech", "gatech"],
    ucsd: ["\\bucsd\\b", "uc san diego"],
    uiuc: ["\\buiuc\\b", "university of illinois"],
    "ut-austin": ["ut austin", "university of texas at austin", "mccombs"],
    uw: ["university of washington", "uw seattle"],
    bu: ["boston university"],
    upenn: ["upenn", "university of pennsylvania", "wharton"],
    mit: ["\\bmit\\b", "massachusetts institute of technology"],
    jhu: ["johns hopkins", "\\bjhu\\b"],
    uchicago: ["uchicago", "university of chicago"],
    uci: ["uc irvine", "\\buci\\b"],
    ucsb: ["uc santa barbara", "\\bucsb\\b"],
    "uc-davis": ["uc davis"],
    vanderbilt: ["vanderbilt", "\\bvandy\\b"],
    washu: ["\\bwashu\\b", "washington university in st\\.? louis"],
    northeastern: ["northeastern university", "\\bnortheastern\\b"],
    unc: ["unc chapel hill", "university of north carolina"],
    uva: ["university of virginia", "\\buva\\b"],
    "uw-madison": ["uw madison", "uw-madison", "university of wisconsin"],
    utoronto: ["uoft", "university of toronto", "u of t"],
    ubc: ["\\bubc\\b", "university of british columbia"],
    waterloo: ["waterloo", "uwaterloo"],
    mcgill: ["mcgill"],
    mcmaster: ["mcmaster"],
    "queens-ca": ["queen's university", "queens university"],
    "western-ca": ["western university", "ivey"],
    oxford: ["\\boxford(?!\\s+college)\\b", "university of oxford"],
    cambridge: ["university of cambridge", "\\bcambridge\\b"],
    imperial: ["imperial college"],
    lse: ["\\blse\\b", "london school of economics"],
    ucl: ["\\bucl\\b", "university college london"],
    kcl: ["king's college london", "kings college london", "\\bkcl\\b"],
    edinburgh: ["university of edinburgh"],
    warwick: ["university of warwick"],
    durham: ["durham university"],
    "eth-zurich": ["eth zurich", "\\bethz\\b"],
    epfl: ["\\bepfl\\b"],
    tum: ["tu munich", "technical university of munich", "\\btum\\b"],
    "tu-delft": ["tu delft", "delft university of technology"],
    "rwth-aachen": ["rwth aachen"],
    bocconi: ["bocconi"],
    "hec-paris": ["hec paris"],
    "iit-bombay": ["iit bombay", "\\biitb\\b"],
    "iit-delhi": ["iit delhi", "\\biitd\\b"],
    "iit-madras": ["iit madras", "\\biitm\\b"],
    "iit-kanpur": ["iit kanpur", "\\biitk\\b"],
    "iit-kharagpur": ["iit kharagpur", "iit kgp"],
    "iit-roorkee": ["iit roorkee"],
    "bits-pilani": ["bits pilani", "bits goa", "bits hyderabad"],
    "iiit-hyderabad": ["iiit hyderabad", "iiit-h"],
    "nit-trichy": ["nit trichy", "nit tiruchirappalli"],
    "nit-surathkal": ["nit surathkal", "\\bnitk\\b"],
    "nit-warangal": ["nit warangal"],
    "iim-ahmedabad": ["iim ahmedabad", "\\biima\\b"],
    "iim-bangalore": ["iim bangalore", "\\biimb\\b"],
    iisc: ["\\biisc\\b", "indian institute of science"],
    unimelb: ["university of melbourne", "unimelb"],
    usyd: ["university of sydney", "usyd"],
    unsw: ["\\bunsw\\b"],
    monash: ["monash university"],
    nus: ["\\bnus\\b", "national university of singapore"],
    "ntu-sg": ["nanyang technological", "ntu singapore"],
    hku: ["\\bhku\\b", "university of hong kong"],
    hkust: ["\\bhkust\\b"],
    utokyo: ["university of tokyo", "utokyo", "todai"],
    kyoto: ["kyoto university"],
    waseda: ["waseda"],
    keio: ["keio"],
    tsinghua: ["tsinghua"],
    peking: ["peking university", "\\bpku\\b"],
    snu: ["seoul national", "\\bsnu\\b"],
    yonsei: ["yonsei"],
    korea: ["korea university"],
    kaist: ["\\bkaist\\b"],
  };

  const list: Array<{ slug: string; regexes: RegExp[] }> = [];
  for (const u of unis) {
    const pats = new Set<string>(extra[u.slug] || []);
    if (u.name.en.length >= 6 && !/^(university of|college of)$/i.test(u.name.en)) {
      pats.add(u.name.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    }
    if (pats.size === 0) continue;
    list.push({
      slug: u.slug,
      regexes: Array.from(pats).map((p) =>
        p.startsWith("\\b") ? new RegExp(p, "i") : new RegExp(`\\b${p}\\b`, "i")
      ),
    });
  }
  return list;
}

interface RawPost {
  id: string;
  subreddit: string;
  title: string;
  body: string;
  createdUtc: number;
  authorHash: string;
}

async function fetchArctic(subreddit: string, after: number, before: number): Promise<RawPost[]> {
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
    subreddit
  )}&after=${Math.floor(after)}&before=${Math.floor(before)}&limit=100&sort=desc`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "CrossAdmitWave4Bot/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<{
        id?: string;
        subreddit?: string;
        title?: string;
        selftext?: string;
        created_utc?: number;
        author?: string;
      }>;
    };
    return (json.data || [])
      .filter((d) => d.title && d.selftext && d.selftext !== "[deleted]" && d.selftext !== "[removed]")
      .map((d) => ({
        id: String(d.id || ""),
        subreddit: String(d.subreddit || subreddit),
        title: String(d.title || ""),
        body: String(d.selftext || ""),
        createdUtc: Number(d.created_utc || 0),
        authorHash: crypto
          .createHash("sha256")
          .update(String(d.author || d.id || Math.random()))
          .digest("hex")
          .slice(0, 12),
      }));
  } catch {
    return [];
  }
}

function extractSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpaMatch =
    text.match(/(?:uw\s*gpa|unweighted\s*gpa|cgpa|gpa)[:\s]*([0-4]\.\d{1,2}(?:\s*\/\s*4\.?0?)?|[7-9]\.\d\s*\/\s*10)/i) ||
    text.match(/\b([34]\.\d{2})\s*(?:uw|unweighted|gpa)\b/i);
  if (gpaMatch) specs.gpa = gpaMatch[1].trim();

  const tests: string[] = [];
  const patterns: Array<[RegExp, string]> = [
    [/\bsat\b[:\s-]*(1[2-6]\d{2})/i, "SAT"],
    [/\bact\b[:\s-]*(3[0-6]|2[6-9])/i, "ACT"],
    [/\bgre\b[:\s-]*(3[0-4]\d)/i, "GRE"],
    [/\bgmat\b[:\s-]*([67]\d{2})/i, "GMAT"],
    [/\blsat\b[:\s-]*(1[5-8]\d)/i, "LSAT"],
    [/\bielts\b[:\s-]*([6-9](?:\.[05])?)/i, "IELTS"],
    [/\bib\b[:\s-]*(3\d|4[0-5])\s*(?:\/\s*45|pts)?/i, "IB"],
    [/jee\s*(?:adv|advanced|mains)?\s*(?:rank|air)?\s*[:#-]?\s*(\d{2,5})/i, "JEE"],
    [/\bcat\b[:\s-]*(\d{2}\.\d{1,2}\s*%?(?:ile)?)/i, "CAT"],
  ];
  for (const [rx, label] of patterns) {
    const m = text.match(rx);
    if (m?.[1]) tests.push(`${label} ${m[1].trim()}`);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" / ");

  const sch = text.match(
    /(full\s*(?:ride|tuition|scholarship)|regents\s*scholarship|presidential\s*scholarship|merit\s*aid|mext|daad|gks)/i
  );
  if (sch) specs.scholarship = sch[1].trim();

  return specs;
}

function extractMajor(text: string): string {
  const rules: Array<[RegExp, string]> = [
    [/\b(cs|eecs|computer science|cse|software|ai|data science)\b/i, "Computer Science & AI"],
    [/\b(engineering|ece|mechanical|electrical|aerospace|bioengineering|chemical)\b/i, "Engineering"],
    [/\b(mba|finance|business|econ|economics|management|accounting)\b/i, "Business & Economics"],
    [/\b(pre-?med|medicine|biology|biochem|neuroscience|public health)\b/i, "Pre-Med & Bio"],
    [/\b(law|jd|poli\s*sci|political science|international relations|public policy)\b/i, "Law & Policy"],
    [/\b(math|physics|statistics|chemistry)\b/i, "Natural Sciences & Math"],
  ];
  for (const [rx, label] of rules) {
    if (rx.test(text)) return label;
  }
  return "Undecided";
}

function cleanReview(title: string, body: string): string {
  return `${title}. ${body}`
    .replace(/https?:\/\/\S+/g, "")
    .replace(/u\/[A-Za-z0-9_-]+/g, "")
    .replace(/r\/[A-Za-z0-9_-]+/g, "")
    .replace(/[*#_>`~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 480);
}

function isOfferDecision(text: string): boolean {
  const positive =
    /(?:committed\s+to|accepted\s+(?:to|into|at)|admitted\s+to|got\s+into|got\s+admitted|firmed|choosing\s+between|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit)|enrolled\s+at|acceptances?:|converted\s+iim)/i.test(
      text
    );
  const bad = /^(?:chance me|chances|reverse chance|should i apply|will i get in)/i.test(text.trim());
  return positive && !bad;
}

async function runPool(tasks: Array<() => Promise<void>>, concurrency = 5) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unis: UniversityProfile[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8")
  );
  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const compiled = buildAliasIndex(unis);
  const compiledMap = new Map(compiled.map((c) => [c.slug, c.regexes]));

  const caPath = path.join(dataDir, "crossadmit.json");
  const admPath = path.join(dataDir, "all-admissions.json");
  const baseCa: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const baseAdm: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const existingHashes = new Set(baseCa.map((c) => c.sourceHash).filter(Boolean));
  const existingAdmIds = new Set(baseAdm.map((a) => a.id));

  // Subreddits + historical windows we haven't tapped yet
  const targets: Array<{ sub: string; windows: Array<[number, number]> }> = [
    // Deep historical collegeresults + gradadmissions + MBA + Law (2020-2022!)
    { sub: "collegeresults", windows: [[2020, 2021], [2021, 2022], [2022, 2023]] },
    { sub: "gradadmissions", windows: [[2021, 2022], [2022, 2023]] },
    { sub: "MBA", windows: [[2021, 2022], [2022, 2023]] },
    { sub: "lawschooladmissions", windows: [[2021, 2022], [2022, 2023]] },
    // School-specific high-yield decision subreddits (2023-2026)
    { sub: "berkeley", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "ucla", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "USC", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "nyu", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "gatech", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "uiuc", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "umich", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "UTAustin", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "Purdue", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "cornell", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "UPenn", windows: [[2024, 2025], [2025, 2026]] },
    // Canada school-specific
    { sub: "UofT", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "UBC", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "uwaterloo", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "mcgill", windows: [[2024, 2025], [2025, 2026]] },
    // India & UK historical
    { sub: "JEENEETards", windows: [[2024, 2025], [2025, 2026]] },
    { sub: "UniUK", windows: [[2022, 2023], [2023, 2024]] },
    { sub: "6thForm", windows: [[2022, 2023], [2023, 2024]] },
  ];

  const rawPosts: RawPost[] = [];
  const seenPostIds = new Set<string>();
  const tasks: Array<() => Promise<void>> = [];

  for (const t of targets) {
    for (const [y1, y2] of t.windows) {
      const after = Date.UTC(y1, 2, 1) / 1000;
      const before = Date.UTC(y2, 2, 1) / 1000;
      tasks.push(async () => {
        let cursor = before;
        for (let p = 0; p < 3; p++) {
          const batch = await fetchArctic(t.sub, after, cursor);
          if (batch.length === 0) break;
          for (const item of batch) {
            if (!seenPostIds.has(item.id)) {
              seenPostIds.add(item.id);
              rawPosts.push(item);
            }
          }
          const oldest = batch[batch.length - 1]?.createdUtc;
          if (!oldest || oldest >= cursor || oldest <= after) break;
          cursor = oldest - 1;
        }
      });
    }
  }

  console.log(`Starting ${tasks.length} Wave-4 archive fetch tasks...`);
  await runPool(tasks, 5);
  console.log(`Scanned ${rawPosts.length} Wave-4 posts.`);

  const choiceRx =
    /(?:committed\s+to|firmed|firming|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit|to\s+join)|choosing|chose|went\s+with|going\s+with|enrolled\s+(?:at|in)|attending|accepted\s+my\s+offer\s+(?:at|from|to)|final\s+(?:choice|decision)\s*(?:is|:)?)\s+([^.!?\n]{2,90})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const byRegion: Record<string, number> = {};

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 100 || /orbi|오르비/i.test(full)) continue;
    if (!isOfferDecision(full)) continue;

    const matched: string[] = [];
    for (const entry of compiled) {
      if (entry.regexes.some((rx) => rx.test(full))) matched.push(entry.slug);
      if (matched.length >= 9) break;
    }
    if (matched.length === 0) continue;

    const year = post.createdUtc
      ? Math.min(2026, Math.max(2020, new Date(post.createdUtc * 1000).getUTCFullYear()))
      : 2024;
    const specs = extractSpecs(full);
    const major = extractMajor(full);
    const review = cleanReview(post.title, post.body);
    const createdIso = post.createdUtc
      ? new Date(post.createdUtc * 1000).toISOString()
      : new Date().toISOString();
    const admissionType =
      post.subreddit === "MBA"
        ? "MBA"
        : post.subreddit === "lawschooladmissions"
        ? "Law (JD)"
        : post.subreddit === "gradadmissions"
        ? "Graduate (MS/PhD)"
        : post.subreddit === "JEENEETards"
        ? "JEE / BTech"
        : post.subreddit === "6thForm" || post.subreddit === "UniUK"
        ? "UCAS"
        : "Regular / EA";

    if (matched.length >= 2 && matched.length <= 8) {
      let chosen: string | null = null;
      choiceRx.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = choiceRx.exec(full)) !== null) {
        const seg = m[1];
        for (const s of matched) {
          const rxs = compiledMap.get(s) || [];
          if (rxs.some((r) => r.test(seg))) {
            chosen = s;
            break;
          }
        }
        if (chosen) break;
      }

      if (chosen && uniBySlug.has(chosen)) {
        const regUni = uniBySlug.get(chosen)!;
        const hash = crypto
          .createHash("sha256")
          .update(`w4-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);

        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `w4-${hash}`,
            admittedUniversities: admittedNames,
            registeredUniversity: regUni.name.ko,
            admittedSlugs: matched,
            registeredSlug: regUni.slug,
            admittedMajors,
            registeredMajor: major,
            reasonTags: [],
            quote: review.slice(0, 220),
            review,
            specs: Object.keys(specs).length > 0 ? specs : undefined,
            admissionType,
            subreddit: `r/${post.subreddit}`,
            verified: false,
            year,
            source: "public-archive",
            sourceHash: hash,
            createdAt: createdIso,
          });
          addedCa++;
          byRegion[regUni.region] = (byRegion[regUni.region] || 0) + 1;

          const admId = `w4-adm-${hash}`;
          if (!existingAdmIds.has(admId)) {
            existingAdmIds.add(admId);
            baseAdm.unshift({
              id: admId,
              university: regUni.name.ko,
              universityEn: regUni.name.en,
              universitySlug: regUni.slug,
              major,
              year,
              admissionType,
              status: "등록",
              createdAt: createdIso,
              source: "web",
              username: `archive_${hash.slice(0, 6)}`,
              alsoAdmitted: admittedNames.filter((n) => n !== regUni.name.ko),
              testScores: specs.testScore
                ? { type: specs.testScore.split(" ")[0], score: specs.testScore }
                : undefined,
              gpa: specs.gpa ? { unweighted: specs.gpa } : undefined,
              specialSkills: specs.scholarship ? [`🏆 ${specs.scholarship}`] : undefined,
              review,
              likes: 0,
              comments: [],
            });
            addedAdm++;
          }
          continue;
        }
      }
    }

    // Rich verified single-offer decision (with specs!)
    if (addedAdm < 1000 && (specs.gpa || specs.testScore)) {
      const primarySlug = matched[0];
      const primaryUni = uniBySlug.get(primarySlug);
      if (!primaryUni) continue;
      const sHash = crypto
        .createHash("sha256")
        .update(`w4-s:${post.authorHash}:${year}:${primarySlug}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `w4-adm-s-${sHash}`;
      if (!existingAdmIds.has(admId)) {
        existingAdmIds.add(admId);
        baseAdm.unshift({
          id: admId,
          university: primaryUni.name.ko,
          universityEn: primaryUni.name.en,
          universitySlug: primaryUni.slug,
          major,
          year,
          admissionType,
          status: "합격",
          createdAt: createdIso,
          source: "web",
          username: `archive_${sHash.slice(0, 6)}`,
          alsoAdmitted: matched.length > 1 ? matched.slice(1).map((s) => uniBySlug.get(s)!.name.ko) : undefined,
          testScores: specs.testScore
            ? { type: specs.testScore.split(" ")[0], score: specs.testScore }
            : undefined,
          gpa: specs.gpa ? { unweighted: specs.gpa } : undefined,
          specialSkills: specs.scholarship ? [`🏆 ${specs.scholarship}`] : undefined,
          review,
          likes: 0,
          comments: [],
        });
        addedAdm++;
        byRegion[primaryUni.region] = (byRegion[primaryUni.region] || 0) + 1;
      }
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2), "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2), "utf-8");

  console.log(
    JSON.stringify(
      {
        postsScanned: rawPosts.length,
        addedCrossAdmit: addedCa,
        addedAdmissions: addedAdm,
        addedByRegion: byRegion,
        finalCrossAdmit: baseCa.length,
        finalAdmissions: baseAdm.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestGlobalWave4] Fatal:", err);
  process.exit(1);
});
