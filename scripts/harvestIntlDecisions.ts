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
 * International Multi-Offer & Verified Decision Harvester (Zero Orbi, 100% Open Public Archives)
 *
 * Specifically tuned for non-US natural-language admission decisions across:
 * - India (IITs, IISc, BITS Pilani, IIIT-H, NITs, IIMs, DU, Ashoka, VIT)
 * - Continental Europe (ETH, EPFL, TUM, LMU, RWTH, KIT, TU Delft, UvA, Bocconi, PoliMi, HEC, Sciences Po, KTH, KU Leuven, TCD, IE)
 * - UK UCAS (Firm/Insurance across Oxford, Cambridge, Imperial, LSE, UCL, KCL, Edinburgh, Manchester, Warwick, Bristol, Durham, St Andrews, Bath, Glasgow, Leeds, Exeter, York)
 * - Australia & NZ (UniMelb, USYD, UNSW, ANU, Monash, UQ, UWA, Auckland)
 * - Canada (UofT, UBC, Waterloo, McGill, Alberta, McMaster, Queen's, Western, SFU)
 * - Japan, China, Singapore, Hong Kong, Taiwan, Korea, Latin America, Middle East
 */

const INTL_ALIASES: Record<string, string[]> = {
  // India
  "iit-bombay": ["iit bombay", "\\biitb\\b"],
  "iit-delhi": ["iit delhi", "\\biitd\\b"],
  "iit-madras": ["iit madras", "\\biitm\\b"],
  "iit-kanpur": ["iit kanpur", "\\biitk\\b"],
  "iit-kharagpur": ["iit kharagpur", "iit kgp", "\\biitkgp\\b"],
  "iit-roorkee": ["iit roorkee", "\\biitr\\b"],
  "iit-guwahati": ["iit guwahati", "\\biitg\\b"],
  "iit-hyderabad": ["iit hyderabad", "\\biith\\b"],
  "iit-bhu": ["iit bhu", "iit \\(bhu\\)"],
  iisc: ["\\biisc\\b", "indian institute of science"],
  "bits-pilani": ["bits pilani", "bits goa", "bits hyderabad"],
  "iiit-hyderabad": ["iiit hyderabad", "\\biiith\\b", "iiit-h"],
  "nit-trichy": ["nit trichy", "nit tiruchirappalli", "\\bnitt\\b"],
  "nit-surathkal": ["nit surathkal", "nit karnataka", "\\bnitk\\b"],
  "nit-warangal": ["nit warangal", "\\bnitw\\b"],
  "delhi-univ": ["delhi university", "university of delhi", "\\bsrcc\\b", "st\\.? stephen"],
  jnu: ["jawaharlal nehru university", "\\bjnu\\b"],
  jadavpur: ["jadavpur university"],
  ashoka: ["ashoka university"],
  vit: ["vit vellore", "vellore institute of technology"],
  manipal: ["manipal institute", "\\bmit manipal\\b"],
  "iim-ahmedabad": ["iim ahmedabad", "\\biima\\b", "iim-a"],
  "iim-bangalore": ["iim bangalore", "\\biimb\\b", "iim-b"],
  // Europe
  "eth-zurich": ["eth zurich", "\\bethz\\b"],
  epfl: ["\\bepfl\\b"],
  tum: ["tu munich", "technical university of munich", "\\btum\\b"],
  "lmu-munich": ["lmu munich", "ludwig maximilian"],
  heidelberg: ["heidelberg university", "uni heidelberg"],
  "humboldt-berlin": ["humboldt university", "hu berlin"],
  "rwth-aachen": ["rwth aachen", "\\brwth\\b"],
  kit: ["karlsruhe institute of technology"],
  "tu-berlin": ["tu berlin", "technical university of berlin"],
  "fu-berlin": ["free university of berlin", "fu berlin"],
  freiburg: ["university of freiburg"],
  bonn: ["university of bonn"],
  mannheim: ["university of mannheim"],
  sorbonne: ["sorbonne"],
  "sciences-po": ["sciences po"],
  polytechnique: ["ecole polytechnique", "école polytechnique", "ip paris"],
  "hec-paris": ["hec paris"],
  "paris-saclay": ["paris-saclay", "paris saclay"],
  insead: ["\\binsead\\b"],
  essec: ["\\bessec\\b"],
  "uva-nl": ["university of amsterdam"],
  "tu-delft": ["tu delft", "delft university of technology", "\\btudelft\\b"],
  utrecht: ["utrecht university"],
  leiden: ["leiden university"],
  erasmus: ["erasmus university", "rotterdam school of management"],
  "tu-eindhoven": ["tu eindhoven", "eindhoven university of technology"],
  groningen: ["university of groningen"],
  uzh: ["university of zurich", "\\buzh\\b"],
  polimi: ["politecnico di milano", "\\bpolimi\\b"],
  bocconi: ["bocconi"],
  bologna: ["university of bologna"],
  sapienza: ["sapienza"],
  "ie-university": ["ie university", "ie business school"],
  kth: ["\\bkth\\b", "kth royal institute"],
  uppsala: ["uppsala university"],
  lund: ["lund university"],
  copenhagen: ["university of copenhagen"],
  dtu: ["technical university of denmark"],
  helsinki: ["university of helsinki"],
  aalto: ["aalto university", "\\baalto\\b"],
  "ku-leuven": ["ku leuven"],
  tcd: ["trinity college dublin"],
  ucd: ["university college dublin"],
  vienna: ["university of vienna"],
  "tu-wien": ["tu wien"],
  // UK
  oxford: ["\\boxford(?!\\s+college)\\b", "university of oxford"],
  cambridge: ["university of cambridge", "\\bcambridge\\b"],
  imperial: ["imperial college", "\\bimperial\\b"],
  lse: ["\\blse\\b", "london school of economics"],
  ucl: ["\\bucl\\b", "university college london"],
  kcl: ["king's college london", "kings college london", "\\bkcl\\b"],
  edinburgh: ["university of edinburgh", "\\bedinburgh\\b"],
  manchester: ["university of manchester"],
  warwick: ["university of warwick", "\\bwarwick\\b"],
  bristol: ["university of bristol", "\\bbristol\\b"],
  durham: ["durham university", "\\bdurham\\b"],
  "st-andrews": ["st andrews", "st\\. andrews"],
  glasgow: ["university of glasgow"],
  birmingham: ["university of birmingham"],
  leeds: ["university of leeds"],
  sheffield: ["university of sheffield"],
  nottingham: ["university of nottingham"],
  southampton: ["university of southampton"],
  "york-uk": ["university of york"],
  exeter: ["university of exeter"],
  bath: ["university of bath"],
  qmul: ["queen mary", "\\bqmul\\b"],
  // Canada
  utoronto: ["uoft", "university of toronto", "u of t"],
  ubc: ["\\bubc\\b", "university of british columbia"],
  waterloo: ["waterloo", "uwaterloo"],
  mcgill: ["mcgill"],
  ualberta: ["university of alberta", "ualberta"],
  mcmaster: ["mcmaster"],
  "queens-ca": ["queen's university", "queens university"],
  "western-ca": ["western university", "ivey business"],
  ucalgary: ["university of calgary", "ucalgary"],
  sfu: ["simon fraser"],
  uottawa: ["university of ottawa", "uottawa"],
  // Australia & NZ
  unimelb: ["university of melbourne", "unimelb", "melbourne uni"],
  usyd: ["university of sydney", "usyd"],
  unsw: ["\\bunsw\\b", "new south wales"],
  anu: ["australian national university", "\\banu\\b"],
  monash: ["monash university", "\\bmonash\\b"],
  uq: ["university of queensland", "\\buq\\b"],
  uwa: ["university of western australia"],
  adelaide: ["university of adelaide"],
  uts: ["university of technology sydney"],
  rmit: ["\\brmit\\b"],
  auckland: ["university of auckland"],
  // Asia / Japan / China / LatAm / MEA
  nus: ["\\bnus\\b", "national university of singapore"],
  "ntu-sg": ["nanyang technological", "ntu singapore", "\\bntu\\b"],
  "smu-sg": ["singapore management university", "\\bsmu\\b"],
  sutd: ["\\bsutd\\b"],
  hku: ["\\bhku\\b", "university of hong kong"],
  hkust: ["\\bhkust\\b"],
  cuhk: ["\\bcuhk\\b"],
  polyu: ["\\bpolyu\\b"],
  utokyo: ["university of tokyo", "utokyo", "todai"],
  kyoto: ["kyoto university", "kyodai"],
  waseda: ["waseda"],
  keio: ["keio"],
  osaka: ["osaka university"],
  tohoku: ["tohoku university"],
  nagoya: ["nagoya university"],
  kyushu: ["kyushu university"],
  hokkaido: ["hokkaido university"],
  tsukuba: ["university of tsukuba"],
  sophia: ["sophia university"],
  doshisha: ["doshisha"],
  ritsumeikan: ["ritsumeikan"],
  "icu-jp": ["international christian university"],
  tsinghua: ["tsinghua"],
  peking: ["peking university", "\\bpku\\b"],
  fudan: ["fudan"],
  sjtu: ["shanghai jiao tong", "\\bsjtu\\b"],
  zju: ["zhejiang university"],
  ustc: ["\\bustc\\b"],
  "um-my": ["universiti malaya", "university of malaya"],
  chula: ["chulalongkorn"],
  usp: ["university of sao paulo", "universidade de são paulo"],
  unicamp: ["\\bunicamp\\b"],
  unam: ["\\bunam\\b", "national autonomous university of mexico"],
  "tec-monterrey": ["tec de monterrey", "tecnológico de monterrey", "tecnologico de monterrey"],
  "uc-chile": ["católica de chile", "catolica de chile", "uc chile"],
  uba: ["universidad de buenos aires"],
  "nyu-abudhabi": ["nyu abu dhabi", "\\bnyuad\\b"],
  kaust: ["\\bkaust\\b"],
  technion: ["\\btechnion\\b"],
  uct: ["university of cape town"],
  // Core US for cross-continent matches (e.g. ETH vs MIT, IIT vs CMU)
  stanford: ["stanford"],
  harvard: ["harvard"],
  mit: ["\\bmit\\b", "massachusetts institute of technology"],
  cmu: ["\\bcmu\\b", "carnegie mellon"],
  "uc-berkeley": ["uc berkeley", "\\bucb\\b", "berkeley"],
  columbia: ["columbia university"],
  upenn: ["upenn", "university of pennsylvania", "wharton"],
  cornell: ["cornell"],
  gatech: ["georgia tech"],
  umich: ["umich", "university of michigan"],
  uiuc: ["\\buiuc\\b"],
  nyu: ["\\bnyu\\b", "new york university"],
  ucla: ["\\bucla\\b"],
  purdue: ["purdue"],
  snu: ["seoul national", "\\bsnu\\b"],
  yonsei: ["yonsei"],
  korea: ["korea university"],
  kaist: ["\\bkaist\\b"],
};

const COMPILED = Object.entries(INTL_ALIASES).map(([slug, pats]) => ({
  slug,
  regexes: pats.map((p) =>
    p.startsWith("\\b") ? new RegExp(p, "i") : new RegExp(`\\b${p}\\b`, "i")
  ),
}));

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
      headers: { "User-Agent": "CrossAdmitIntlBot/1.0" },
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

function findMatchedSlugs(text: string): string[] {
  const found: string[] = [];
  for (const entry of COMPILED) {
    if (entry.regexes.some((rx) => rx.test(text))) {
      found.push(entry.slug);
    }
  }
  return found;
}

function extractIntlSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpaMatch =
    text.match(/(?:cgpa|gpa|grade)[:\s]*([0-9]\.[0-9]{1,2}(?:\s*\/\s*(?:4\.0|4|5\.0|10\.0|10))?)/i) ||
    text.match(/\b([89]\d(?:\.\d)?%|\d\.\d\s*\/\s*10)\b/);
  if (gpaMatch) specs.gpa = gpaMatch[1].trim();

  const testPatterns: Array<[RegExp, string]> = [
    [/jee\s*(?:adv|advanced)?\s*(?:rank|air)?\s*[:#-]?\s*(\d{2,5})/i, "JEE"],
    [/\bcat\b[:\s-]*(\d{2}\.\d{1,2}\s*%?(?:ile)?)/i, "CAT"],
    [/\bgate\b[:\s-]*(?:rank|score)?\s*(\d{2,4})/i, "GATE"],
    [/\bgre\b[:\s-]*(\d{3})/i, "GRE"],
    [/\bgmat\b[:\s-]*(\d{3})/i, "GMAT"],
    [/\bielts\b[:\s-]*([6-9](?:\.[05])?)/i, "IELTS"],
    [/\btoefl\b[:\s-]*(1\d{2}|[89]\d)/i, "TOEFL"],
    [/\bib\b[:\s-]*(3\d|4[0-5])\s*(?:\/\s*45|pts|points)?/i, "IB"],
    [/a-?levels?[:\s-]*([A\*]{3,4}|A\*A\*A|A\*AA|AAA|AAB)/i, "A-Level"],
    [/\bsat\b[:\s-]*(1[2-6]\d{2})/i, "SAT"],
  ];
  const tests: string[] = [];
  for (const [rx, label] of testPatterns) {
    const m = text.match(rx);
    if (m && m[1]) tests.push(`${label} ${m[1].trim()}`);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" / ");

  if (/full\s*(?:ride|scholarship|tuition)|mext|daad|erasmus\s*mundus|chevening|gks/i.test(text)) {
    const sch = text.match(/(full\s*(?:ride|scholarship|tuition)|mext|daad|erasmus\s*mundus|chevening|gks)/i);
    if (sch) specs.scholarship = sch[1].toUpperCase();
  }
  return specs;
}

function extractMajor(text: string): string {
  const rules: Array<[RegExp, string]> = [
    [/\b(cs|computer science|cse|software engineering|ai|machine learning|data science)\b/i, "Computer Science & AI"],
    [/\b(electrical|ece|eee|mechanical|civil|aerospace|robotics|engineering)\b/i, "Engineering"],
    [/\b(mba|mim|finance|business|management|economics|econ|accounting|commerce)\b/i, "Business & Economics"],
    [/\b(medicine|mbbs|medical|biomed|biology|biotech|pharmacy)\b/i, "Medicine & Bio"],
    [/\b(law|llb|llm|jd|international relations|political science|public policy)\b/i, "Law & Policy"],
    [/\b(physics|math|mathematics|chemistry|statistics)\b/i, "Natural Sciences & Math"],
    [/\b(architecture|design|urban)\b/i, "Architecture & Design"],
  ];
  for (const [rx, label] of rules) {
    if (rx.test(text)) return label;
  }
  return "General / Undecided";
}

function cleanReview(title: string, body: string): string {
  const cleaned = `${title}. ${body}`
    .replace(/https?:\/\/\S+/g, "")
    .replace(/u\/[A-Za-z0-9_-]+/g, "")
    .replace(/r\/[A-Za-z0-9_-]+/g, "")
    .replace(/[*#_>`~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, 480);
}

function detectChosenSlug(text: string, slugs: string[]): string | null {
  const choiceClauses = [
    /(?:firmed|firming|firm\s*choice\s*(?:is|:)?|decided\s+(?:on|to\s+go\s+with|to\s+join|to\s+attend|to\s+pick)|choosing|chose|went\s+with|going\s+with|going\s+to|joining|joined|enrolled\s+(?:at|in)|committed\s+to|accepted\s+my\s+offer\s+(?:at|from|to)|picked|final\s+(?:choice|decision)\s*(?:is|:)?)\s+([^.!?\n]{2,90})/gi,
  ];
  for (const rx of choiceClauses) {
    let m: RegExpExecArray | null;
    while ((m = rx.exec(text)) !== null) {
      const seg = m[1];
      for (const s of slugs) {
        const entry = COMPILED.find((c) => c.slug === s);
        if (entry && entry.regexes.some((r) => r.test(seg))) {
          return s;
        }
      }
    }
  }
  return null;
}

function isRealOfferPost(text: string): boolean {
  const hasOfferSignal =
    /(?:got\s+(?:into|admitted|an?\s+offer|offers|admits?)|admitted\s+to|accepted\s+(?:to|into|at)|received\s+(?:an?\s+)?offers?|firm(?:ed|ing)?\s+.{2,40}insurance|have\s+offers?\s+from|got\s+my\s+offer|allotted|converted\s+iim)/i.test(
      text
    );
  const isPureQuestion =
    /^(?:chance me|chances|should i apply|will i get in|can i get into|what are my chances)/i.test(
      text.trim()
    );
  return hasOfferSignal && !isPureQuestion;
}

async function runPool<T>(tasks: Array<() => Promise<T>>, concurrency = 5) {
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
  const caPath = path.join(dataDir, "crossadmit.json");
  const admPath = path.join(dataDir, "all-admissions.json");
  const baseCa: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const baseAdm: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const existingHashes = new Set(baseCa.map((c) => c.sourceHash).filter(Boolean));
  const existingAdmIds = new Set(baseAdm.map((a) => a.id));

  const subreddits = [
    // India
    "Btechtards",
    "Indian_Academia",
    "CATpreparation",
    // Europe
    "StudyInEurope",
    "studying_in_germany",
    "StudyInTheNetherlands",
    "masters",
    "ETH",
    "TUDelft",
    // UK
    "UniUK",
    "6thForm",
    // Canada
    "CanadaUniversities",
    "OntarioUniversities",
    // Australia
    "unimelb",
    "usyd",
    "unsw",
    // Asia / Japan / Global
    "SGExams",
    "StudyInJapan",
    "StudyAbroad",
    "gradadmissions",
    "MBA",
  ];

  const windows = [
    { label: "2026 H1", after: Date.UTC(2026, 0, 1) / 1000, before: Date.UTC(2026, 5, 30) / 1000 },
    { label: "2025 H2", after: Date.UTC(2025, 6, 1) / 1000, before: Date.UTC(2025, 11, 31) / 1000 },
    { label: "2025 H1", after: Date.UTC(2025, 0, 1) / 1000, before: Date.UTC(2025, 5, 30) / 1000 },
    { label: "2024 H2", after: Date.UTC(2024, 6, 1) / 1000, before: Date.UTC(2024, 11, 31) / 1000 },
    { label: "2024 H1", after: Date.UTC(2024, 0, 1) / 1000, before: Date.UTC(2024, 5, 30) / 1000 },
    { label: "2023 Full", after: Date.UTC(2023, 0, 1) / 1000, before: Date.UTC(2023, 11, 31) / 1000 },
  ];

  const rawPosts: RawPost[] = [];
  const seenPosts = new Set<string>();
  const tasks: Array<() => Promise<void>> = [];

  for (const sub of subreddits) {
    for (const win of windows) {
      tasks.push(async () => {
        let cursor = win.before;
        for (let p = 0; p < 3; p++) {
          const batch = await fetchArctic(sub, win.after, cursor);
          if (batch.length === 0) break;
          for (const item of batch) {
            if (!seenPosts.has(item.id)) {
              seenPosts.add(item.id);
              rawPosts.push(item);
            }
          }
          const oldest = batch[batch.length - 1]?.createdUtc;
          if (!oldest || oldest >= cursor || oldest <= win.after) break;
          cursor = oldest - 1;
        }
      });
    }
  }

  console.log(`Starting ${tasks.length} international archive tasks...`);
  await runPool(tasks, 5);
  console.log(`Scanned ${rawPosts.length} international posts.`);

  let addedCa = 0;
  let addedAdm = 0;
  const byRegion: Record<string, number> = {};

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 80 || /orbi|오르비/i.test(full)) continue;
    if (!isRealOfferPost(full)) continue;

    const matched = findMatchedSlugs(full).filter((s) => uniBySlug.has(s));
    if (matched.length === 0) continue;

    const year = post.createdUtc
      ? Math.min(2026, Math.max(2021, new Date(post.createdUtc * 1000).getUTCFullYear()))
      : 2025;
    const specs = extractIntlSpecs(full);
    const major = extractMajor(full);
    const review = cleanReview(post.title, post.body);
    const createdIso = post.createdUtc
      ? new Date(post.createdUtc * 1000).toISOString()
      : new Date().toISOString();

    const admissionType =
      post.subreddit === "MBA" || post.subreddit === "CATpreparation"
        ? "MBA / PGDM"
        : post.subreddit === "gradadmissions" || post.subreddit === "masters"
        ? "Graduate (MS/PhD)"
        : post.subreddit === "6thForm" || post.subreddit === "UniUK"
        ? "UCAS"
        : post.subreddit === "Btechtards"
        ? "JEE / BTech"
        : "Global Admission";

    // Case 1: Multi-offer cross-admit with clear chosen university
    if (matched.length >= 2 && matched.length <= 8) {
      const chosen = detectChosenSlug(full, matched);
      if (chosen) {
        const regUni = uniBySlug.get(chosen)!;
        const hash = crypto
          .createHash("sha256")
          .update(`intl-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);
        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `intl-${hash}`,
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

          const admId = `intl-adm-${hash}`;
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
              username: `global_${hash.slice(0, 6)}`,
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

    // Case 2: Rich international offer/review record (non-US focus so EU/IN/UK/AU/CA/JP/ASIA/LATAM/MEA fill out!)
    const primarySlug = matched[0];
    const primaryUni = uniBySlug.get(primarySlug)!;
    if (
      primaryUni.region !== "US" &&
      addedAdm < 1200 &&
      (specs.gpa || specs.testScore || specs.scholarship || review.length >= 160)
    ) {
      const sHash = crypto
        .createHash("sha256")
        .update(`intl-s:${post.authorHash}:${year}:${primarySlug}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `intl-adm-s-${sHash}`;
      if (!existingAdmIds.has(admId)) {
        existingAdmIds.add(admId);
        const alsoNames = matched
          .slice(1)
          .map((s) => uniBySlug.get(s)!.name.ko);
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
          username: `global_${sHash.slice(0, 6)}`,
          alsoAdmitted: alsoNames.length > 0 ? alsoNames : undefined,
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
  console.error("[harvestIntlDecisions] Fatal:", err);
  process.exit(1);
});
