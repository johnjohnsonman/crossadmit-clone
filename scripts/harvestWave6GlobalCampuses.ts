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
 * Wave 6: 65+ University-Specific Global Subreddits Harvester (2021–2026)
 *
 * Uses each subreddit's canonical `defaultSlug` + full 410-university alias detection
 * + multilingual offer detection (EN / PT / ES / DE / FR) to pull high-precision
 * verified admissions & cross-admit records across EVERY continent.
 *
 * 100% open public Arctic Shift archive. Zero Orbi, zero PII, zero URLs.
 */

const CAMPUS_SUBREDDITS: Array<{ sub: string; defaultSlug: string; pages?: number }> = [
  // Europe (DE / CH / NL / IT / FR / BE / IE / SE)
  { sub: "ETH", defaultSlug: "eth-zurich", pages: 4 },
  { sub: "EPFL", defaultSlug: "epfl", pages: 4 },
  { sub: "tum", defaultSlug: "tum", pages: 4 },
  { sub: "rwth", defaultSlug: "rwth-aachen", pages: 4 },
  { sub: "TUDelft", defaultSlug: "tu-delft", pages: 4 },
  { sub: "uva", defaultSlug: "uva-nl", pages: 3 },
  { sub: "Bocconi", defaultSlug: "bocconi", pages: 4 },
  { sub: "polimi", defaultSlug: "polimi", pages: 4 },
  { sub: "KULeuven", defaultSlug: "ku-leuven", pages: 4 },
  { sub: "TCD", defaultSlug: "tcd", pages: 3 },
  { sub: "kth", defaultSlug: "kth", pages: 3 },
  // UK
  { sub: "oxforduni", defaultSlug: "oxford", pages: 4 },
  { sub: "cambridge_uni", defaultSlug: "cambridge", pages: 4 },
  { sub: "Imperial", defaultSlug: "imperial", pages: 4 },
  { sub: "UCL", defaultSlug: "ucl", pages: 4 },
  { sub: "LSE", defaultSlug: "lse", pages: 4 },
  { sub: "KCL", defaultSlug: "kcl", pages: 4 },
  { sub: "Edinburgh_University", defaultSlug: "edinburgh", pages: 4 },
  { sub: "UniversityOfWarwick", defaultSlug: "warwick", pages: 4 },
  { sub: "manchester", defaultSlug: "manchester", pages: 3 },
  { sub: "Durham", defaultSlug: "durham", pages: 3 },
  { sub: "UniOfBristol", defaultSlug: "bristol", pages: 3 },
  // India
  { sub: "iitbombay", defaultSlug: "iit-bombay", pages: 4 },
  { sub: "IITDelhi", defaultSlug: "iit-delhi", pages: 4 },
  { sub: "IITMadras", defaultSlug: "iit-madras", pages: 4 },
  { sub: "IITK", defaultSlug: "iit-kanpur", pages: 3 },
  { sub: "iitkgp", defaultSlug: "iit-kharagpur", pages: 3 },
  { sub: "iisc", defaultSlug: "iisc", pages: 4 },
  { sub: "BITSPilani", defaultSlug: "bits-pilani", pages: 4 },
  { sub: "delhiuniversity", defaultSlug: "delhi-univ", pages: 4 },
  { sub: "Vit", defaultSlug: "vit", pages: 3 },
  // Asia (SG / HK / JP / CN / TW)
  { sub: "nus", defaultSlug: "nus", pages: 4 },
  { sub: "NTU", defaultSlug: "ntu-sg", pages: 4 },
  { sub: "HKU", defaultSlug: "hku", pages: 4 },
  { sub: "HKUST", defaultSlug: "hkust", pages: 4 },
  { sub: "CUHK", defaultSlug: "cuhk", pages: 3 },
  { sub: "waseda", defaultSlug: "waseda", pages: 4 },
  { sub: "UTokyo", defaultSlug: "utokyo", pages: 4 },
  // Latin America (BR / MX / CL / AR / CO)
  { sub: "USP", defaultSlug: "usp", pages: 4 },
  { sub: "Unicamp", defaultSlug: "unicamp", pages: 4 },
  { sub: "UFRJ", defaultSlug: "ufrj", pages: 3 },
  { sub: "UNAM", defaultSlug: "unam", pages: 4 },
  { sub: "TecDeMonterrey", defaultSlug: "tec-monterrey", pages: 4 },
  { sub: "UBA", defaultSlug: "uba", pages: 3 },
  // Canada & Australia / NZ
  { sub: "UofT", defaultSlug: "utoronto", pages: 4 },
  { sub: "UBC", defaultSlug: "ubc", pages: 4 },
  { sub: "uwaterloo", defaultSlug: "waterloo", pages: 4 },
  { sub: "mcgill", defaultSlug: "mcgill", pages: 4 },
  { sub: "McMaster", defaultSlug: "mcmaster", pages: 4 },
  { sub: "queensuniversity", defaultSlug: "queens-ca", pages: 4 },
  { sub: "uwo", defaultSlug: "western-ca", pages: 4 },
  { sub: "uAlberta", defaultSlug: "ualberta", pages: 3 },
  { sub: "unimelb", defaultSlug: "unimelb", pages: 4 },
  { sub: "usyd", defaultSlug: "usyd", pages: 4 },
  { sub: "unsw", defaultSlug: "unsw", pages: 4 },
  { sub: "Monash", defaultSlug: "monash", pages: 4 },
  { sub: "UQ", defaultSlug: "uq", pages: 3 },
  { sub: "universityofauckland", defaultSlug: "auckland", pages: 4 },
  // US Top 25 + Flagships
  { sub: "harvard", defaultSlug: "harvard", pages: 3 },
  { sub: "stanford", defaultSlug: "stanford", pages: 3 },
  { sub: "mit", defaultSlug: "mit", pages: 3 },
  { sub: "yale", defaultSlug: "yale", pages: 3 },
  { sub: "princeton", defaultSlug: "princeton", pages: 3 },
  { sub: "columbia", defaultSlug: "columbia", pages: 3 },
  { sub: "UPenn", defaultSlug: "upenn", pages: 3 },
  { sub: "Cornell", defaultSlug: "cornell", pages: 3 },
  { sub: "uchicago", defaultSlug: "uchicago", pages: 3 },
  { sub: "cmu", defaultSlug: "cmu", pages: 3 },
  { sub: "duke", defaultSlug: "duke", pages: 3 },
  { sub: "Northwestern", defaultSlug: "northwestern", pages: 3 },
  { sub: "jhu", defaultSlug: "jhu", pages: 3 },
  { sub: "Vanderbilt", defaultSlug: "vanderbilt", pages: 3 },
  { sub: "washu", defaultSlug: "washu", pages: 3 },
  { sub: "UCI", defaultSlug: "uci", pages: 3 },
  { sub: "UCSD", defaultSlug: "ucsd", pages: 3 },
  { sub: "UCSantaBarbara", defaultSlug: "ucsb", pages: 3 },
  { sub: "UCDavis", defaultSlug: "uc-davis", pages: 3 },
  { sub: "ufl", defaultSlug: "ufl", pages: 3 },
  { sub: "UWMadison", defaultSlug: "uw-madison", pages: 3 },
  { sub: "NEU", defaultSlug: "northeastern", pages: 3 },
  { sub: "UMD", defaultSlug: "umd", pages: 3 },
  { sub: "VirginiaTech", defaultSlug: "vt", pages: 3 },
  { sub: "UVA", defaultSlug: "uva", pages: 3 },
  { sub: "UNC", defaultSlug: "unc", pages: 3 },
  { sub: "Emory", defaultSlug: "emory", pages: 3 },
  { sub: "georgetown", defaultSlug: "georgetown", pages: 3 },
];

function buildPeerAliases(unis: UniversityProfile[]) {
  const shortExtra: Record<string, string[]> = {
    "uc-berkeley": ["uc berkeley", "\\bucb\\b", "berkeley"],
    ucla: ["\\bucla\\b"],
    usc: ["\\busc\\b"],
    cmu: ["\\bcmu\\b", "carnegie mellon"],
    nyu: ["\\bnyu\\b", "new york university"],
    umich: ["umich", "university of michigan"],
    gatech: ["georgia tech", "gatech"],
    ucsd: ["\\bucsd\\b"],
    uiuc: ["\\buiuc\\b"],
    "ut-austin": ["ut austin"],
    upenn: ["upenn", "wharton", "university of pennsylvania"],
    mit: ["\\bmit\\b", "massachusetts institute of technology"],
    "eth-zurich": ["eth zurich", "\\bethz\\b"],
    epfl: ["\\bepfl\\b"],
    tum: ["tu munich", "\\btum\\b"],
    "rwth-aachen": ["rwth aachen", "\\brwth\\b"],
    "tu-delft": ["tu delft"],
    "lmu-munich": ["lmu munich"],
    bocconi: ["bocconi"],
    polimi: ["politecnico di milano", "\\bpolimi\\b"],
    "hec-paris": ["hec paris"],
    insead: ["\\binsead\\b"],
    "ku-leuven": ["ku leuven"],
    oxford: ["\\boxford(?!\\s+college)\\b", "university of oxford"],
    cambridge: ["university of cambridge", "\\bcambridge\\b"],
    imperial: ["imperial college"],
    lse: ["\\blse\\b"],
    ucl: ["\\bucl\\b"],
    kcl: ["\\bkcl\\b", "king's college london"],
    edinburgh: ["university of edinburgh"],
    warwick: ["university of warwick"],
    durham: ["durham university"],
    "iit-bombay": ["iit bombay", "\\biitb\\b"],
    "iit-delhi": ["iit delhi", "\\biitd\\b"],
    "iit-madras": ["iit madras", "\\biitm\\b"],
    "iit-kanpur": ["iit kanpur", "\\biitk\\b"],
    "iit-kharagpur": ["iit kharagpur", "iit kgp"],
    "iit-roorkee": ["iit roorkee"],
    iisc: ["\\biisc\\b"],
    "bits-pilani": ["bits pilani", "bits goa", "bits hyderabad"],
    "iiit-hyderabad": ["iiit hyderabad", "iiit-h"],
    "nit-trichy": ["nit trichy"],
    "nit-surathkal": ["nit surathkal", "\\bnitk\\b"],
    "iim-ahmedabad": ["iim ahmedabad", "\\biima\\b"],
    "iim-bangalore": ["iim bangalore", "\\biimb\\b"],
    utoronto: ["uoft", "university of toronto"],
    ubc: ["\\bubc\\b"],
    waterloo: ["waterloo", "uwaterloo"],
    mcgill: ["mcgill"],
    mcmaster: ["mcmaster"],
    unimelb: ["unimelb", "university of melbourne"],
    usyd: ["usyd", "university of sydney"],
    unsw: ["\\bunsw\\b"],
    monash: ["monash"],
    anu: ["australian national university"],
    nus: ["\\bnus\\b"],
    "ntu-sg": ["nanyang technological", "ntu singapore"],
    hku: ["\\bhku\\b"],
    hkust: ["\\bhkust\\b"],
    cuhk: ["\\bcuhk\\b"],
    utokyo: ["university of tokyo", "utokyo", "todai"],
    kyoto: ["kyoto university"],
    waseda: ["waseda"],
    keio: ["keio"],
    tsinghua: ["tsinghua"],
    peking: ["peking university"],
    unicamp: ["\\bunicamp\\b"],
    ufrj: ["\\bufrj\\b"],
    unam: ["\\bunam\\b"],
    "tec-monterrey": ["tec de monterrey", "tecnológico de monterrey"],
    "uc-chile": ["uc chile", "católica de chile"],
    uba: ["universidad de buenos aires"],
    snu: ["seoul national", "\\bsnu\\b"],
    yonsei: ["yonsei"],
    korea: ["korea university"],
    kaist: ["\\bkaist\\b"],
  };

  const out: Array<{ slug: string; regexes: RegExp[] }> = [];
  for (const u of unis) {
    const pats = new Set<string>(shortExtra[u.slug] || []);
    if (u.name.en.length >= 7 && !/^(university of|college of)$/i.test(u.name.en)) {
      pats.add(u.name.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    }
    if (pats.size === 0) continue;
    out.push({
      slug: u.slug,
      regexes: Array.from(pats).map((p) =>
        p.startsWith("\\b") ? new RegExp(p, "i") : new RegExp(`\\b${p}\\b`, "i")
      ),
    });
  }
  return out;
}

interface RawPost {
  id: string;
  subreddit: string;
  defaultSlug: string;
  title: string;
  body: string;
  createdUtc: number;
  authorHash: string;
}

async function fetchArctic(subreddit: string, defaultSlug: string, after: number, before: number): Promise<RawPost[]> {
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
    subreddit
  )}&after=${Math.floor(after)}&before=${Math.floor(before)}&limit=100&sort=desc`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "CrossAdmitWave6CampusBot/1.0" },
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
        defaultSlug,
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

function isCampusAdmissionPost(text: string): boolean {
  const positive =
    /(?:got\s+(?:in|into|admitted|accepted|an?\s+offer|offers|admits?)|just\s+got\s+(?:accepted|admitted)|i\s+was\s+(?:accepted|admitted)|committed\s+to|firmed|firming|incoming\s+(?:freshman|student|master|msc|phd|fall)|received\s+(?:an?\s+)?offer|admitted\s+for\s+(?:fall|spring|202\d)|decided\s+to\s+(?:attend|commit|join|go\s+with)|passei\s+na|fui\s+aprovad|me\s+aceptaron|fui\s+admitid|qued[eé]\s+en|zulassung\s+erhalten|wurde\s+zugelassen|je\s+suis\s+admis)/i.test(
      text
    );
  const bad =
    /^(?:chance me|chances|will i get in|can i get in|housing|sublease|sublet|selling|looking for roommate|lost and found)/i.test(
      text.trim()
    );
  return positive && !bad;
}

function extractSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpa =
    text.match(/(?:uw\s*gpa|cgpa|gpa|grade|promedio|nota|abitur|atar)[:\s]*([0-9]\.\d{1,2}(?:\s*\/\s*(?:4\.?0?|5\.?0?|10\.?0?))?|[89]\d(?:\.\d)?%)/i);
  if (gpa) specs.gpa = gpa[1].trim();

  const tests: string[] = [];
  const rules: Array<[RegExp, string]> = [
    [/\bsat\b[:\s-]*(1[2-6]\d{2})/i, "SAT"],
    [/\bact\b[:\s-]*(3[0-6]|2[6-9])/i, "ACT"],
    [/\bgre\b[:\s-]*(3[0-4]\d)/i, "GRE"],
    [/\bgmat\b[:\s-]*([67]\d{2})/i, "GMAT"],
    [/\bielts\b[:\s-]*([6-9](?:\.[05])?)/i, "IELTS"],
    [/\btoefl\b[:\s-]*(1[01]\d|120|[89]\d)/i, "TOEFL"],
    [/\bib\b[:\s-]*(3\d|4[0-5])\s*(?:\/\s*45|pts)?/i, "IB"],
    [/a-?levels?[:\s-]*([A\*]{3,4}|A\*A\*A|A\*AA|AAA|AAB)/i, "A-Level"],
    [/\batar\b[:\s-]*(9\d(?:\.\d{1,2})?)/i, "ATAR"],
    [/jee\s*(?:adv|advanced|mains)?\s*(?:rank|air)?\s*[:#-]?\s*(\d{2,5})/i, "JEE"],
    [/\bgate\b[:\s-]*(?:rank|score)?\s*(\d{2,4})/i, "GATE"],
    [/\bfuvest\b|\benem\b/i, "FUVEST/ENEM"],
  ];
  for (const [rx, label] of rules) {
    const m = text.match(rx);
    if (m) tests.push(m[1] ? `${label} ${m[1].trim()}` : label);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" / ");

  const sch = text.match(
    /(full\s*(?:ride|tuition|scholarship|funding)|merit\s*(?:aid|scholarship)|mext|daad|erasmus|chevening|fellowship|beca)/i
  );
  if (sch) specs.scholarship = sch[1].trim();
  return specs;
}

function extractMajor(text: string): string {
  const rules: Array<[RegExp, string]> = [
    [/\b(cs|eecs|computer science|cse|informatik|computa[cç][aã]o|software|ai|data science)\b/i, "Computer Science & AI"],
    [/\b(engineering|engenharia|ingenier[ií]a|maschinenbau|ece|mechanical|electrical|aerospace|civil)\b/i, "Engineering"],
    [/\b(mba|mim|finance|business|econ|economics|economia|management|accounting|bwl)\b/i, "Business & Economics"],
    [/\b(medicine|medicina|mbbs|pre-?med|biology|biochem|neuroscience|pharmacy)\b/i, "Medicine & Bio"],
    [/\b(law|direito|derecho|jd|llb|llm|poli\s*sci|international relations|public policy)\b/i, "Law & Policy"],
    [/\b(math|physics|statistics|chemistry|f[ií]sica|matem[aá]tica)\b/i, "Natural Sciences & Math"],
    [/\b(architecture|arquitetura|design)\b/i, "Architecture & Design"],
  ];
  for (const [rx, label] of rules) {
    if (rx.test(text)) return label;
  }
  return "General / Undecided";
}

function cleanReview(title: string, body: string): string {
  return `${title}. ${body}`
    .replace(/https?:\/\/\S+/g, "")
    .replace(/u\/[A-Za-z0-9_-]+/g, "")
    .replace(/r\/[A-Za-z0-9_-]+/g, "")
    .replace(/[*#_>`~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
}

async function runPool(tasks: Array<() => Promise<void>>, concurrency = 6) {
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
  const compiled = buildPeerAliases(unis);

  const caPath = path.join(dataDir, "crossadmit.json");
  const admPath = path.join(dataDir, "all-admissions.json");
  const baseCa: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const baseAdm: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const existingHashes = new Set(baseCa.map((c) => c.sourceHash).filter(Boolean));
  const existingAdmIds = new Set(baseAdm.map((a) => a.id));
  const existingTextKeys = new Set(
    baseAdm
      .map((a) => (a.review || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64))
      .filter((k) => k.length >= 24)
  );

  const windows: Array<[number, number]> = [
    [Date.UTC(2025, 0, 1) / 1000, Date.UTC(2026, 6, 1) / 1000],
    [Date.UTC(2023, 0, 1) / 1000, Date.UTC(2025, 0, 1) / 1000],
  ];

  const rawPosts: RawPost[] = [];
  const seenPosts = new Set<string>();
  const tasks: Array<() => Promise<void>> = [];

  for (const cfg of CAMPUS_SUBREDDITS) {
    if (!uniBySlug.has(cfg.defaultSlug)) continue;
    for (const [after, before] of windows) {
      tasks.push(async () => {
        let cursor = before;
        const maxPages = cfg.pages || 3;
        for (let p = 0; p < maxPages; p++) {
          const batch = await fetchArctic(cfg.sub, cfg.defaultSlug, after, cursor);
          if (batch.length === 0) break;
          for (const item of batch) {
            if (!seenPosts.has(item.id)) {
              seenPosts.add(item.id);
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

  console.log(`[Wave6] Starting ${tasks.length} campus subreddit tasks across ${CAMPUS_SUBREDDITS.length} universities...`);
  await runPool(tasks, 6);
  console.log(`[Wave6] Scanned ${rawPosts.length} campus posts.`);

  let addedCa = 0;
  let addedAdm = 0;
  const byRegion: Record<string, number> = {};
  const perSchoolCap = new Map<string, number>();

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 90 || /orbi|오르비/i.test(full)) continue;
    if (!isCampusAdmissionPost(full)) continue;

    const primaryUni = uniBySlug.get(post.defaultSlug);
    if (!primaryUni) continue;

    const review = cleanReview(post.title, post.body);
    const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

    const specs = extractSpecs(full);
    const major = extractMajor(full);
    const year = post.createdUtc
      ? Math.min(2026, Math.max(2021, new Date(post.createdUtc * 1000).getUTCFullYear()))
      : 2025;
    const createdIso = post.createdUtc
      ? new Date(post.createdUtc * 1000).toISOString()
      : new Date().toISOString();

    // Detect co-admitted peer universities mentioned alongside defaultSlug
    const peers: string[] = [];
    for (const entry of compiled) {
      if (entry.slug === primaryUni.slug) continue;
      if (entry.regexes.some((rx) => rx.test(full))) peers.push(entry.slug);
      if (peers.length >= 5) break;
    }

    const admissionType =
      /\b(msc|ms|master|phd|grad)\b/i.test(full)
        ? "Graduate (MS/PhD)"
        : /\b(mba|mim)\b/i.test(full)
        ? "MBA / MiM"
        : /\b(transfer)\b/i.test(full)
        ? "Transfer"
        : primaryUni.region === "UK"
        ? "UCAS"
        : primaryUni.region === "IN"
        ? "JEE / BTech"
        : "Global Admission";

    // Case 1: Student in school's own subreddit who mentions co-admitted peers and clearly chose this school
    const clearlyChosePrimary =
      /(?:committed|incoming|firmed|decided\s+to\s+(?:attend|commit|join)|choosing|chose|went\s+with|enrolled|accepted\s+my\s+offer|glad\s+to\s+join|see\s+you\s+in\s+fall|passei\s+na|fui\s+aprovad|me\s+aceptaron)/i.test(
        full
      );

    if (peers.length >= 1 && clearlyChosePrimary) {
      const allSlugs = [primaryUni.slug, ...peers];
      const hash = crypto
        .createHash("sha256")
        .update(`w6-ca:${post.authorHash}:${year}:${[...allSlugs].sort().join(",")}:${primaryUni.slug}`)
        .digest("hex")
        .slice(0, 16);

      if (!existingHashes.has(hash)) {
        existingHashes.add(hash);
        if (tKey.length >= 24) existingTextKeys.add(tKey);
        const admittedNames = allSlugs.map((s) => uniBySlug.get(s)!.name.ko);
        const admittedMajors: Record<string, string> = {};
        for (const n of admittedNames) admittedMajors[n] = major;

        baseCa.unshift({
          id: `m5-${hash}`,
          admittedUniversities: admittedNames,
          registeredUniversity: primaryUni.name.ko,
          admittedSlugs: allSlugs,
          registeredSlug: primaryUni.slug,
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
        byRegion[primaryUni.region] = (byRegion[primaryUni.region] || 0) + 1;

        const admId = `m5-adm-${hash}`;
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
            status: "등록",
            createdAt: createdIso,
            source: "web",
            username: `campus_${hash.slice(0, 6)}`,
            alsoAdmitted: admittedNames.filter((n) => n !== primaryUni.name.ko),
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

    // Case 2: Balanced per-school rich admission record (max 25 per school so every continent stays balanced!)
    const schoolCount = perSchoolCap.get(primaryUni.slug) || 0;
    const hasQuality = Boolean(specs.gpa || specs.testScore || specs.scholarship || review.length >= 180);
    if (schoolCount < 25 && hasQuality) {
      const sHash = crypto
        .createHash("sha256")
        .update(`w6-s:${post.authorHash}:${year}:${primaryUni.slug}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `m5-adm-s-${sHash}`;
      if (!existingAdmIds.has(admId)) {
        existingAdmIds.add(admId);
        if (tKey.length >= 24) existingTextKeys.add(tKey);
        perSchoolCap.set(primaryUni.slug, schoolCount + 1);
        baseAdm.unshift({
          id: admId,
          university: primaryUni.name.ko,
          universityEn: primaryUni.name.en,
          universitySlug: primaryUni.slug,
          major,
          year,
          admissionType,
          status: clearlyChosePrimary ? "등록" : "합격",
          createdAt: createdIso,
          source: "web",
          username: `campus_${sHash.slice(0, 6)}`,
          alsoAdmitted:
            peers.length > 0 ? peers.map((s) => uniBySlug.get(s)!.name.ko) : undefined,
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
        wave: "wave6-global-campuses",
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
  console.error("[harvestWave6GlobalCampuses] Fatal:", err);
  process.exit(1);
});
