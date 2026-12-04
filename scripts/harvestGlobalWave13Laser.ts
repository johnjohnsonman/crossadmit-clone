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
 * Wave 13 — Laser-Targeted Arctic Shift Full-Text Cross-Admit Harvester (Prefix g13- / g13-adm-)
 *
 * Uses Arctic Shift's `title=` and `query=` full-text filters (words >= 4 chars) across 30+ global
 * admissions & university subreddits so EVERY fetched post is a high-signal commit/decision/comparison!
 * - Zero Orbi (strictly excluded)
 * - Polite concurrency=2 with automatic backoff
 * - Strictly 1 post = at most 1 crossadmit + 1 admission record, SHA-256 + text-key deduplicated
 */

function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

function buildAliasIndex(unis: UniversityProfile[]) {
  const manual: Record<string, string[]> = {
    stanford: ["stanford", "stanford gsb", "stanford law", "\\bgsb\\b"],
    harvard: ["harvard", "\\bhbs\\b", "\\bhls\\b", "\\bhms\\b"],
    mit: ["\\bmit\\b", "massachusetts institute of technology", "mit sloan"],
    yale: ["yale", "yale som", "\\byls\\b"],
    princeton: ["princeton"],
    columbia: ["columbia university", "columbia college", "columbia seas", "\\bcbs\\b", "\\bcls\\b", "\\bcolumbia\\b"],
    upenn: ["upenn", "\\bpenn\\b", "university of pennsylvania", "wharton", "penn carey"],
    cornell: ["cornell", "weill cornell", "cornell tech"],
    brown: ["brown university", "\\bbrown\\b"],
    dartmouth: ["dartmouth", "\\btuck\\b"],
    caltech: ["caltech", "california institute of technology"],
    uchicago: ["uchicago", "university of chicago", "chicago booth", "pritzker"],
    "uc-berkeley": ["uc berkeley", "\\bucb\\b", "berkeley", "\\bhaas\\b"],
    ucla: ["\\bucla\\b", "uc los angeles", "david geffen"],
    usc: ["\\busc\\b", "university of southern california", "usc marshall", "usc viterbi"],
    cmu: ["\\bcmu\\b", "carnegie mellon"],
    duke: ["duke", "fuqua"],
    northwestern: ["northwestern", "kellogg", "feinberg"],
    jhu: ["johns hopkins", "\\bjhu\\b", "hopkins"],
    nyu: ["\\bnyu\\b", "new york university", "nyu stern", "nyu courant", "nyu tandon"],
    umich: ["umich", "university of michigan", "michigan ross"],
    gatech: ["georgia tech", "gatech", "georgia institute of technology"],
    ucsd: ["\\bucsd\\b", "uc san diego"],
    uiuc: ["\\buiuc\\b", "university of illinois urbana"],
    "ut-austin": ["ut austin", "university of texas at austin"],
    uw: ["university of washington", "uw seattle"],
    bu: ["boston university", "\\bbu\\b"],
    purdue: ["purdue"],
    uva: ["\\buva\\b", "university of virginia", "darden"],
    rice: ["rice university", "\\brice\\b"],
    vanderbilt: ["vanderbilt", "\\bvandy\\b"],
    washu: ["\\bwashu\\b", "washington university in st\\.? louis", "wash u"],
    "notre-dame": ["notre dame"],
    emory: ["emory university", "\\bemory\\b"],
    georgetown: ["georgetown", "\\bgulc\\b"],
    unc: ["unc chapel hill", "university of north carolina", "\\bunc\\b"],
    uci: ["uc irvine", "\\buci\\b"],
    ucsb: ["uc santa barbara", "\\bucsb\\b"],
    "uc-davis": ["uc davis"],
    ucsc: ["uc santa cruz", "\\bucsc\\b"],
    ucr: ["uc riverside", "\\bucr\\b"],
    ufl: ["university of florida", "\\bufl\\b"],
    "uw-madison": ["uw madison", "university of wisconsin"],
    "ohio-state": ["ohio state"],
    "penn-state": ["penn state"],
    umd: ["university of maryland", "\\bumd\\b"],
    umn: ["university of minnesota", "\\bumn\\b"],
    vt: ["virginia tech"],
    pitt: ["university of pittsburgh", "\\bpitt\\b"],
    rochester: ["university of rochester"],
    "case-western": ["case western", "\\bcwru\\b"],
    tufts: ["tufts university", "\\btufts\\b"],
    "boston-college": ["boston college"],
    northeastern: ["northeastern university", "\\bnortheastern\\b", "\\bneu\\b"],
    "wake-forest": ["wake forest"],
    lehigh: ["lehigh"],
    tulane: ["tulane"],
    umiami: ["university of miami", "umiami"],
    "texas-am": ["texas a&m", "\\btamu\\b"],
    ncsu: ["nc state", "north carolina state"],
    rutgers: ["rutgers"],
    "stony-brook": ["stony brook"],
    "umass-amherst": ["umass amherst", "umass"],
    indiana: ["indiana university", "kelley school"],
    msu: ["michigan state"],
    asu: ["arizona state", "\\basu\\b"],
    "cu-boulder": ["cu boulder", "colorado boulder"],
    gwu: ["george washington"],
    syracuse: ["syracuse"],
    fordham: ["fordham"],
    babson: ["babson"],
    "ut-dallas": ["ut dallas", "\\butd\\b"],
    williams: ["williams college"],
    amherst: ["amherst college"],
    swarthmore: ["swarthmore"],
    pomona: ["pomona college"],
    wellesley: ["wellesley"],
    "harvey-mudd": ["harvey mudd", "\\bhmc\\b"],
    bowdoin: ["bowdoin"],
    cmc: ["claremont mckenna", "\\bcmc\\b"],
    middlebury: ["middlebury"],
    carleton: ["carleton college"],
    grinnell: ["grinnell"],
    haverford: ["haverford"],
    vassar: ["vassar"],
    colgate: ["colgate"],
    hamilton: ["hamilton college"],
    davidson: ["davidson college"],
    barnard: ["barnard"],
    smith: ["smith college"],
    bates: ["bates college"],
    colby: ["colby college"],
    macalester: ["macalester"],
    reed: ["reed college"],
    oberlin: ["oberlin"],
    wesleyan: ["wesleyan"],
    brandeis: ["brandeis"],
    villanova: ["villanova"],
    "santa-clara": ["santa clara"],
    "cal-poly-slo": ["cal poly slo", "cal poly san luis"],
    sdsu: ["san diego state", "\\bsdsu\\b"],
    sjsu: ["san jose state", "\\bsjsu\\b"],
    uga: ["university of georgia", "\\buga\\b"],
    fsu: ["florida state", "\\bfsu\\b"],
    uconn: ["uconn", "university of connecticut"],
    clemson: ["clemson"],
    binghamton: ["binghamton"],
    ubuffalo: ["university at buffalo", "suny buffalo"],
    baruch: ["baruch"],
    stevens: ["stevens institute"],
    wpi: ["\\bwpi\\b", "worcester polytechnic"],
    drexel: ["drexel"],
    oxford: ["\\boxford(?!\\s+college)\\b", "university of oxford"],
    cambridge: ["university of cambridge", "\\bcambridge\\b"],
    imperial: ["imperial college", "\\bimperial\\b"],
    lse: ["\\blse\\b", "london school of economics"],
    ucl: ["\\bucl\\b", "university college london"],
    kcl: ["king'?s college london", "\\bkcl\\b"],
    edinburgh: ["university of edinburgh", "\\bedinburgh\\b"],
    manchester: ["university of manchester", "\\bmanchester\\b"],
    warwick: ["warwick"],
    bristol: ["university of bristol", "\\bbristol\\b"],
    durham: ["durham university", "\\bdurham\\b"],
    "st-andrews": ["st\\.? andrews"],
    glasgow: ["university of glasgow", "\\bglasgow\\b"],
    birmingham: ["university of birmingham"],
    leeds: ["university of leeds", "\\bleeds\\b"],
    sheffield: ["university of sheffield"],
    nottingham: ["university of nottingham"],
    southampton: ["university of southampton"],
    "york-uk": ["university of york"],
    exeter: ["university of exeter", "\\bexeter\\b"],
    bath: ["university of bath"],
    qmul: ["queen mary", "\\bqmul\\b"],
    lancaster: ["lancaster university"],
    cardiff: ["cardiff university"],
    lbs: ["london business school", "\\blbs\\b"],
    utoronto: ["uoft", "university of toronto", "u of t", "\\butsg\\b"],
    ubc: ["\\bubc\\b", "university of british columbia"],
    waterloo: ["waterloo", "uwaterloo"],
    mcgill: ["mcgill"],
    ualberta: ["university of alberta", "ualberta"],
    mcmaster: ["mcmaster"],
    "queens-ca": ["queen'?s university", "queensu"],
    "western-ca": ["western university", "uwo", "ivey"],
    umontreal: ["universit[eé] de montr[eé]al", "udem"],
    ucalgary: ["university of calgary", "ucalgary"],
    sfu: ["simon fraser", "\\bsfu\\b"],
    uottawa: ["uottawa", "university of ottawa"],
    dalhousie: ["dalhousie"],
    uvic: ["university of victoria", "\\buvic\\b"],
    "york-ca": ["york university", "schulich"],
    "carleton-ca": ["carleton university"],
    concordia: ["concordia university"],
    guelph: ["university of guelph"],
    tmu: ["toronto metropolitan", "ryerson"],
    laurier: ["wilfrid laurier", "laurier"],
    unimelb: ["university of melbourne", "unimelb"],
    usyd: ["university of sydney", "usyd"],
    unsw: ["\\bunsw\\b", "university of new south wales"],
    anu: ["australian national university", "\\banu\\b"],
    monash: ["monash"],
    uq: ["university of queensland", "\\buq\\b"],
    uwa: ["university of western australia", "\\buwa\\b"],
    adelaide: ["university of adelaide"],
    uts: ["university of technology sydney", "\\buts\\b"],
    rmit: ["\\brmit\\b"],
    auckland: ["university of auckland"],
    macquarie: ["macquarie"],
    "eth-zurich": ["eth zurich", "eth z[uü]rich", "\\bethz\\b"],
    epfl: ["\\bepfl\\b"],
    tum: ["tu munich", "technical university of munich", "\\btum\\b"],
    "lmu-munich": ["lmu munich"],
    "rwth-aachen": ["rwth aachen", "\\brwth\\b"],
    kit: ["karlsruhe institute of technology"],
    heidelberg: ["heidelberg university"],
    "tu-berlin": ["tu berlin"],
    "tu-delft": ["tu delft", "delft university"],
    "uva-nl": ["university of amsterdam"],
    utrecht: ["utrecht university"],
    leiden: ["leiden university"],
    erasmus: ["erasmus university", "rotterdam school of management"],
    "tu-eindhoven": ["tu eindhoven", "\\btue\\b"],
    groningen: ["university of groningen"],
    "vu-amsterdam": ["vu amsterdam", "vrije universiteit"],
    maastricht: ["maastricht university"],
    wageningen: ["wageningen"],
    sorbonne: ["sorbonne"],
    "sciences-po": ["sciences po"],
    polytechnique: ["[eé]cole polytechnique"],
    "hec-paris": ["hec paris"],
    insead: ["\\binsead\\b"],
    essec: ["\\bessec\\b"],
    escp: ["\\bescp\\b"],
    bocconi: ["bocconi"],
    polimi: ["politecnico di milano", "polimi"],
    "ie-university": ["ie university", "ie business school"],
    esade: ["\\besade\\b"],
    iese: ["\\biese\\b"],
    kth: ["\\bkth\\b", "royal institute of technology"],
    uppsala: ["uppsala"],
    lund: ["lund university"],
    chalmers: ["chalmers"],
    copenhagen: ["university of copenhagen"],
    aalto: ["aalto"],
    "ku-leuven": ["ku leuven"],
    tcd: ["trinity college dublin", "\\btcd\\b"],
    ucd: ["university college dublin"],
    hsg: ["st\\.? gallen", "\\bhsg\\b"],
    "iit-bombay": ["iit bombay", "\\biitb\\b"],
    "iit-delhi": ["iit delhi", "\\biitd\\b"],
    "iit-madras": ["iit madras", "\\biitm\\b"],
    "iit-kanpur": ["iit kanpur", "\\biitk\\b"],
    "iit-kharagpur": ["iit kharagpur", "\\biitkgp\\b"],
    "iit-roorkee": ["iit roorkee", "\\biitr\\b"],
    "iit-guwahati": ["iit guwahati", "\\biitg\\b"],
    "iit-hyderabad": ["iit hyderabad", "\\biith\\b"],
    "iit-bhu": ["iit bhu"],
    "iit-indore": ["iit indore"],
    iisc: ["\\biisc\\b", "indian institute of science"],
    "bits-pilani": ["bits pilani"],
    "iiit-hyderabad": ["iiit hyderabad", "\\biiith\\b"],
    "iiit-delhi": ["iiit delhi", "\\biiitd\\b"],
    "iiit-bangalore": ["iiit bangalore", "\\biiitb\\b"],
    "nit-trichy": ["nit trichy", "\\bnitt\\b"],
    "nit-surathkal": ["nit surathkal", "\\bnitk\\b"],
    "nit-warangal": ["nit warangal", "\\bnitw\\b"],
    "nit-rourkela": ["nit rourkela"],
    "iim-ahmedabad": ["iim ahmedabad", "\\biima\\b"],
    "iim-bangalore": ["iim bangalore", "\\biimb\\b"],
    "iim-calcutta": ["iim calcutta", "\\biimc\\b"],
    "iim-lucknow": ["iim lucknow", "\\biiml\\b"],
    "iim-kozhikode": ["iim kozhikode", "\\biimk\\b"],
    "isb-hyderabad": ["indian school of business"],
    nus: ["\\bnus\\b", "national university of singapore"],
    "ntu-sg": ["nanyang technological", "ntu singapore"],
    "smu-sg": ["singapore management university"],
    sutd: ["\\bsutd\\b"],
    hku: ["\\bhku\\b", "university of hong kong"],
    hkust: ["\\bhkust\\b"],
    cuhk: ["\\bcuhk\\b", "chinese university of hong kong"],
    tsinghua: ["tsinghua"],
    peking: ["peking university", "\\bpku\\b"],
    fudan: ["fudan"],
    sjtu: ["shanghai jiao tong", "\\bsjtu\\b"],
    zju: ["zhejiang university", "\\bzju\\b"],
    utokyo: ["university of tokyo", "utokyo", "todai"],
    kyoto: ["kyoto university"],
    waseda: ["waseda"],
    keio: ["keio"],
    snu: ["seoul national", "\\bsnu\\b", "서울대"],
    yonsei: ["yonsei", "연세대"],
    korea: ["korea university", "고려대"],
    kaist: ["\\bkaist\\b", "카이스트"],
    postech: ["\\bpostech\\b", "포스텍"],
    skku: ["sungkyunkwan", "\\bskku\\b", "성균관대"],
    hanyang: ["hanyang", "한양대"],
  };

  const out: Array<{ slug: string; regexes: RegExp[] }> = [];
  for (const u of unis) {
    const pats = new Set<string>(manual[u.slug] || []);
    if (u.name.en.length >= 8 && !/^(university of|college of|institute of)$/i.test(u.name.en)) {
      pats.add(u.name.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    }
    if (pats.size === 0) continue;
    out.push({
      slug: u.slug,
      regexes: Array.from(pats).map((p) =>
        p.startsWith("\\b") || p.includes(".*") || p.includes("[") || /[가-힣]/.test(p)
          ? new RegExp(p, "i")
          : new RegExp(`\\b${p}\\b`, "i")
      ),
    });
  }
  return out;
}

interface RawPost {
  id: string;
  subreddit: string;
  title: string;
  body: string;
  createdUtc: number;
  authorHash: string;
}

async function fetchArcticLaser(params: Record<string, string>): Promise<RawPost[]> {
  const qs = new URLSearchParams({ limit: "100", sort: "desc", ...params });
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?${qs.toString()}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "CrossAdmitLaserWave13/1.0" },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 2500));
          continue;
        }
        return [];
      }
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
          subreddit: String(d.subreddit || params.subreddit || ""),
          title: cleanTextStr(String(d.title || "")),
          body: cleanTextStr(String(d.selftext || "")),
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
  return [];
}

function extractSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpaMatch =
    text.match(/(?:uw\s*gpa|unweighted\s*gpa|cgpa|gpa|sgpa)[:\s]*([0-9]\.\d{1,2}(?:\s*\/\s*(?:4\.?0?|5\.?0?|10\.?0?))?)/i) ||
    text.match(/\b([34]\.\d{2})\s*(?:uw|unweighted|gpa|cgpa)\b/i);
  if (gpaMatch) specs.gpa = gpaMatch[1].trim();

  const tests: string[] = [];
  const patterns: Array<[RegExp, string]> = [
    [/\bmcat\b[:\s-]*(5[0-2]\d)/i, "MCAT"],
    [/\bsat\b[:\s-]*(1[2-6]\d{2})/i, "SAT"],
    [/\bact\b[:\s-]*(3[0-6]|2[6-9])/i, "ACT"],
    [/\blsat\b[:\s-]*(1[5-8]\d)/i, "LSAT"],
    [/\bgmat\b[:\s-]*([67]\d{2})/i, "GMAT"],
    [/\bgre\b[:\s-]*(3[0-4]\d)/i, "GRE"],
    [/\bib\b[:\s-]*(3\d|4[0-5])/i, "IB"],
    [/\bcat\b[:\s-]*(9[5-9]\.\d{1,2}%?)/i, "CAT"],
  ];
  for (const [rx, label] of patterns) {
    const m = text.match(rx);
    if (m) tests.push(`${label} ${m[1].trim()}`);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" / ");

  const sch = text.match(/(full\s*(?:ride|tuition|scholarship|funding)|merit\s*(?:aid|scholarship)|fellowship)/i);
  if (sch) specs.scholarship = sch[1].trim();
  return specs;
}

function extractMajor(text: string, sub: string): string {
  if (sub === "premed") return "Medicine & Bio";
  if (sub === "lawschooladmissions") return "Law & Policy";
  if (sub === "MBA" || sub === "CATpreparation") return "Business & Economics";
  if (sub === "MSCS") return "Computer Science & AI";
  if (/\b(cs|eecs|computer science|ai|machine learning|data science|cse)\b/i.test(text)) return "Computer Science & AI";
  if (/\b(engineering|ece|mechanical|electrical|aerospace)\b/i.test(text)) return "Engineering";
  if (/\b(finance|business|econ|economics|accounting|commerce)\b/i.test(text)) return "Business & Economics";
  if (/\b(bio|biology|pre-?med|medicine|neuroscience|chemistry)\b/i.test(text)) return "Medicine & Bio";
  if (/\b(law|poli\s*sci|political|international relations|public policy)\b/i.test(text)) return "Law & Policy";
  return "General / Undecided";
}

function cleanReview(title: string, body: string): string {
  return cleanTextStr(`${title}. ${body}`)
    .replace(/https?:\/\/\S+/g, "")
    .replace(/u\/[A-Za-z0-9_-]+/g, "")
    .replace(/r\/[A-Za-z0-9_-]+/g, "")
    .replace(/[*#_>`~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 520);
}

async function runPool(tasks: Array<() => Promise<void>>, concurrency = 2) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      await tasks[i]();
      await new Promise((r) => setTimeout(r, 260));
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8"));
  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const compiled = buildAliasIndex(unis);
  const compiledMap = new Map(compiled.map((c) => [c.slug, c.regexes]));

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

  // Laser-targeted queries (every keyword >= 4 chars!) across 26 high-value global subreddits
  const queryPlan: Array<{ sub: string; field: "title" | "query"; term: string; pages: number }> = [
    // US Undergrad & Transfer
    { sub: "collegeresults", field: "title", term: "committed", pages: 6 },
    { sub: "collegeresults", field: "title", term: "headed", pages: 4 },
    { sub: "collegeresults", field: "title", term: "bound", pages: 4 },
    { sub: "collegeresults", field: "title", term: "choosing", pages: 4 },
    { sub: "collegeresults", field: "title", term: "decided", pages: 4 },
    { sub: "ApplyingToCollege", field: "title", term: "committed", pages: 6 },
    { sub: "ApplyingToCollege", field: "title", term: "decided", pages: 5 },
    { sub: "ApplyingToCollege", field: "title", term: "chose", pages: 5 },
    { sub: "TransferToTop25", field: "title", term: "committed", pages: 5 },
    { sub: "TransferToTop25", field: "title", term: "results", pages: 5 },
    { sub: "TransferToTop25", field: "title", term: "decided", pages: 4 },
    { sub: "IntltoUSA", field: "title", term: "committed", pages: 5 },
    { sub: "IntltoUSA", field: "title", term: "results", pages: 5 },
    // Grad / MSCS / MBA / Law / Med
    { sub: "MSCS", field: "title", term: "admit", pages: 5 },
    { sub: "MSCS", field: "title", term: "decided", pages: 4 },
    { sub: "MSCS", field: "title", term: "final", pages: 4 },
    { sub: "gradadmissions", field: "title", term: "committed", pages: 5 },
    { sub: "gradadmissions", field: "title", term: "decided", pages: 5 },
    { sub: "gradadmissions", field: "title", term: "recap", pages: 5 },
    { sub: "MBA", field: "title", term: "decided", pages: 5 },
    { sub: "MBA", field: "title", term: "matriculating", pages: 4 },
    { sub: "MBA", field: "title", term: "recap", pages: 5 },
    { sub: "lawschooladmissions", field: "title", term: "recap", pages: 6 },
    { sub: "lawschooladmissions", field: "title", term: "deposited", pages: 5 },
    { sub: "lawschooladmissions", field: "title", term: "committed", pages: 5 },
    { sub: "premed", field: "title", term: "sankey", pages: 6 },
    { sub: "premed", field: "title", term: "recap", pages: 5 },
    // UK (Oxbridge / Imperial / LSE / UCL / Warwick / Edinburgh)
    { sub: "6thForm", field: "title", term: "firmed", pages: 6 },
    { sub: "6thForm", field: "title", term: "firm", pages: 6 },
    { sub: "6thForm", field: "title", term: "bread", pages: 6 },
    { sub: "UniUK", field: "title", term: "firmed", pages: 4 },
    { sub: "UniUK", field: "title", term: "choosing", pages: 4 },
    // Canada (UofT / Waterloo / UBC / McGill / McMaster / Queen's)
    { sub: "OntarioUniversities", field: "title", term: "committed", pages: 6 },
    { sub: "OntarioUniversities", field: "title", term: "accepted", pages: 6 },
    { sub: "OntarioUniversities", field: "title", term: "decided", pages: 5 },
    { sub: "CanadaUniversities", field: "title", term: "accepted", pages: 4 },
    // India (IIT / NIT / BITS / IIM / ISB)
    { sub: "CATpreparation", field: "title", term: "converted", pages: 6 },
    { sub: "CATpreparation", field: "title", term: "joining", pages: 5 },
    { sub: "Btechtards", field: "title", term: "joining", pages: 5 },
    { sub: "Indian_Academia", field: "title", term: "admitted", pages: 4 },
    // Singapore & Asia
    { sub: "SGExams", field: "title", term: "accepted", pages: 5 },
    { sub: "SGExams", field: "title", term: "offered", pages: 5 },
    // Europe (Germany / Netherlands / Switzerland)
    { sub: "studying_in_germany", field: "title", term: "admitted", pages: 5 },
    { sub: "studying_in_germany", field: "title", term: "accepted", pages: 4 },
    { sub: "StudyInTheNetherlands", field: "title", term: "accepted", pages: 4 },
    // Australia
    { sub: "unimelb", field: "title", term: "offer", pages: 4 },
    { sub: "unsw", field: "title", term: "offer", pages: 4 },
    { sub: "usyd", field: "title", term: "offer", pages: 4 },
  ];

  const rawPosts: RawPost[] = [];
  const seenPosts = new Set<string>();
  const tasks: Array<() => Promise<void>> = [];

  const minAfter = Math.floor(Date.UTC(2020, 0, 1) / 1000);

  for (const q of queryPlan) {
    tasks.push(async () => {
      let cursor = Math.floor(Date.now() / 1000);
      for (let p = 0; p < q.pages; p++) {
        const params: Record<string, string> = {
          subreddit: q.sub,
          [q.field]: q.term,
          after: String(minAfter),
          before: String(cursor),
        };
        const batch = await fetchArcticLaser(params);
        if (batch.length === 0) break;
        for (const item of batch) {
          if (!seenPosts.has(item.id)) {
            seenPosts.add(item.id);
            rawPosts.push(item);
          }
        }
        const oldest = batch[batch.length - 1]?.createdUtc;
        if (!oldest || oldest >= cursor || oldest <= minAfter) break;
        cursor = oldest - 1;
        await new Promise((r) => setTimeout(r, 180));
      }
    });
  }

  console.log(`[Wave 13 Laser] Running ${tasks.length} full-text laser queries across 26 global subreddits...`);
  await runPool(tasks, 2);
  console.log(`[Wave 13 Laser] Fetched ${rawPosts.length} high-signal unique posts.`);

  const positiveRx =
    /(?:committed\s+to|accepted\s+(?:to|into|at)|admitted\s+(?:to|into|at)|got\s+(?:in|into|admitted|accepted|an?\s+offer|offers)|received\s+(?:an?\s+)?offers?|choosing\s+between|decided\s+(?:on|to\s+attend|to\s+commit)|enrolled\s+(?:at|in)|matriculat|deposited|firmed|firm\s+choice|acceptances?:|cycle\s+recap|sankey|headed\s+to|bound\s+for|converted|joining|bread)/i;
  const choiceRx =
    /(?:committed\s+to|committed:|attending:|will\s+attend|headed\s+to|bound\s+for|decision:|final\s+(?:choice|decision)\s*(?:is|:)?|firmed|firm\s*[:\-]|firm\s+choice\s*(?:is|:)?|deposited\s+(?:at|to)|matriculating\s+(?:at|to)|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit)|chose|went\s+with|going\s+with|enrolled\s+(?:at|in)|joining|accepted\s+(?:my\s+)?offer\s+(?:at|from|to)|picked)\s+([^.!?\n]{2,115})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const caBySub: Record<string, number> = {};

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 70 || /orbi|오르비/i.test(full)) continue;
    if (!positiveRx.test(full)) continue;
    if (/^(?:chance me|chances|should i apply|will i get in)/i.test(full.trim())) continue;

    const mScope = full.match(
      /(?:acceptances?|accepted|admitted|offers?|converts?|bread)[:\s\n]+([\s\S]{15,1600}?)(?:\n\s*(?:waitlist|rejected|rejections|deferred|denials)|$)/i
    );
    const scope = mScope ? mScope[1] : full;

    const matched: string[] = [];
    for (const entry of compiled) {
      if (entry.regexes.some((rx) => rx.test(scope))) matched.push(entry.slug);
      if (matched.length >= 9) break;
    }
    if (matched.length === 0) continue;

    const review = cleanReview(post.title, post.body);
    const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

    const year = post.createdUtc
      ? Math.min(2026, Math.max(2020, new Date(post.createdUtc * 1000).getUTCFullYear()))
      : 2025;
    const specs = extractSpecs(full);
    const major = extractMajor(full, post.subreddit);
    const createdIso = post.createdUtc
      ? new Date(post.createdUtc * 1000).toISOString()
      : new Date().toISOString();

    const admissionType =
      post.subreddit === "TransferToTop25"
        ? "Transfer"
        : post.subreddit === "MSCS" || post.subreddit === "gradadmissions"
        ? "Graduate (MS/PhD)"
        : post.subreddit === "lawschooladmissions"
        ? "Law (JD)"
        : post.subreddit === "premed"
        ? "Medical (MD/DO)"
        : post.subreddit === "MBA" || post.subreddit === "CATpreparation"
        ? "MBA / PGDM"
        : post.subreddit === "6thForm" || post.subreddit === "UniUK"
        ? "UCAS (UK)"
        : post.subreddit === "OntarioUniversities" || post.subreddit === "CanadaUniversities"
        ? "OUAC / Canada"
        : post.subreddit === "Btechtards" || post.subreddit === "Indian_Academia"
        ? "JEE / India"
        : post.subreddit === "SGExams"
        ? "Singapore Admissions"
        : "Regular / ED·EA";

    if (matched.length >= 2) {
      let chosen: string | null = null;
      choiceRx.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = choiceRx.exec(full)) !== null) {
        const seg = m[1];
        for (const s of matched) {
          if ((compiledMap.get(s) || []).some((r) => r.test(seg))) {
            chosen = s;
            break;
          }
        }
        if (chosen) break;
      }

      if (!chosen) {
        for (const s of matched) {
          if (
            (compiledMap.get(s) || []).some((r) =>
              new RegExp(`(${r.source})[^\\n]{0,50}(?:committed|attending|enrolled|deposited|matriculating|firmed|firm|joining|🎉|✅)`, "i").test(full)
            )
          ) {
            chosen = s;
            break;
          }
        }
      }

      if (chosen && uniBySlug.has(chosen)) {
        const regUni = uniBySlug.get(chosen)!;
        const hash = crypto
          .createHash("sha256")
          .update(`g13-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);

        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          if (tKey.length >= 24) existingTextKeys.add(tKey);
          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `g13-${hash}`,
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
          caBySub[post.subreddit] = (caBySub[post.subreddit] || 0) + 1;

          const admId = `g13-adm-${hash}`;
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

    const primaryUni = uniBySlug.get(matched[0]);
    if (!primaryUni) continue;
    if (Boolean(specs.gpa || specs.testScore || matched.length >= 2) && addedAdm < 4000) {
      const sHash = crypto
        .createHash("sha256")
        .update(`g13-s:${post.authorHash}:${year}:${matched[0]}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `g13-adm-s-${sHash}`;
      if (!existingAdmIds.has(admId)) {
        existingAdmIds.add(admId);
        if (tKey.length >= 24) existingTextKeys.add(tKey);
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
      }
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2), "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2), "utf-8");

  console.log(
    JSON.stringify(
      {
        wave: "v13-laser-global",
        postsScanned: rawPosts.length,
        addedCrossAdmit: addedCa,
        addedAdmissions: addedAdm,
        caBySub,
        finalCrossAdmit: baseCa.length,
        finalAdmissions: baseAdm.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestGlobalWave13Laser] Fatal:", err);
  process.exit(1);
});
