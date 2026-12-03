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
 * Global Multi-Wave Admissions & Cross-Admit Marathon Harvester (2018–2026)
 *
 * Waves:
 *   --wave=core          (collegeresults, TransferToTop25, CollegeTransfer, IntltoUSA, ApplyingToCollege)
 *   --wave=grad          (gradadmissions, MBA, lawschooladmissions, premed, MSCS, masters, PhD)
 *   --wave=eu-uk-ca-au   (UK, Europe, Canada, Australia/NZ university & admissions communities)
 *   --wave=asia-in-latam (India, Japan, China, SEA, Korea, Latin America, CS/Eng global communities)
 *
 * 100% open public Arctic Shift JSON archive. Zero Orbi, zero PII, zero URLs, strict dedupe.
 */

function buildFullAliasIndex(unis: UniversityProfile[]) {
  const manual: Record<string, string[]> = {
    // US Core + Top 85 + LACs
    stanford: ["stanford", "stanford gsb", "stanford law"],
    harvard: ["harvard", "\\bhbs\\b", "\\bhls\\b"],
    mit: ["\\bmit\\b", "massachusetts institute of technology", "mit sloan"],
    yale: ["yale", "yale som", "\\byls\\b"],
    princeton: ["princeton"],
    columbia: ["columbia university", "columbia college", "columbia seas", "\\bcbs\\b", "\\bcls\\b", "\\bcolumbia\\b"],
    upenn: ["upenn", "\\bpenn\\b", "university of pennsylvania", "wharton", "penn carey"],
    cornell: ["cornell", "cornell tech", "cornell johnson"],
    brown: ["brown university", "\\bbrown\\b"],
    dartmouth: ["dartmouth", "\\btuck\\b"],
    caltech: ["caltech", "california institute of technology"],
    uchicago: ["uchicago", "university of chicago", "chicago booth"],
    "uc-berkeley": ["uc berkeley", "\\bucb\\b", "berkeley", "cal berkeley", "\\bhaas\\b"],
    ucla: ["\\bucla\\b", "uc los angeles", "ucla anderson"],
    usc: ["\\busc\\b", "university of southern california", "usc marshall", "usc viterbi"],
    cmu: ["\\bcmu\\b", "carnegie mellon", "tepper"],
    duke: ["duke", "fuqua"],
    northwestern: ["northwestern", "kellogg", "pritzker"],
    jhu: ["johns hopkins", "\\bjhu\\b", "hopkins"],
    nyu: ["\\bnyu\\b", "new york university", "nyu stern", "nyu law"],
    umich: ["umich", "university of michigan", "michigan ross", "michigan ann arbor"],
    gatech: ["georgia tech", "gatech", "georgia institute of technology"],
    ucsd: ["\\bucsd\\b", "uc san diego"],
    uiuc: ["\\buiuc\\b", "university of illinois urbana", "illinois urbana"],
    "ut-austin": ["ut austin", "university of texas at austin", "ut-austin", "mccombs"],
    uw: ["university of washington", "uw seattle", "\\budub\\b"],
    bu: ["boston university", "\\bbu\\b"],
    purdue: ["purdue"],
    uva: ["\\buva\\b", "university of virginia", "darden"],
    rice: ["rice university", "\\brice\\b"],
    vanderbilt: ["vanderbilt", "\\bvandy\\b"],
    washu: ["\\bwashu\\b", "washington university in st\\.? louis", "wash u"],
    "notre-dame": ["notre dame"],
    emory: ["emory university", "\\bemory\\b"],
    georgetown: ["georgetown"],
    unc: ["unc chapel hill", "university of north carolina", "\\bunc\\b"],
    uci: ["uc irvine", "\\buci\\b"],
    ucsb: ["uc santa barbara", "\\bucsb\\b"],
    "uc-davis": ["uc davis"],
    ucsc: ["uc santa cruz", "\\bucsc\\b"],
    ufl: ["university of florida", "\\bufl\\b"],
    "uw-madison": ["uw madison", "uw-madison", "university of wisconsin"],
    "ohio-state": ["ohio state"],
    "penn-state": ["penn state"],
    umd: ["university of maryland", "\\bumd\\b", "umd college park"],
    umn: ["university of minnesota", "\\bumn\\b"],
    vt: ["virginia tech"],
    tufts: ["tufts university", "\\btufts\\b"],
    "boston-college": ["boston college"],
    northeastern: ["northeastern university", "\\bnortheastern\\b"],
    "wake-forest": ["wake forest"],
    "case-western": ["case western", "\\bcwru\\b"],
    rochester: ["university of rochester"],
    lehigh: ["lehigh university", "\\blehigh\\b"],
    rpi: ["rensselaer", "\\brpi\\b"],
    "william-mary": ["william & mary", "william and mary"],
    tulane: ["tulane"],
    umiami: ["university of miami", "\\bumiami\\b"],
    "texas-am": ["texas a&m", "\\btamu\\b"],
    ncsu: ["nc state", "north carolina state", "\\bncsu\\b"],
    rutgers: ["rutgers"],
    "stony-brook": ["stony brook"],
    "umass-amherst": ["umass amherst", "\\bumass\\b"],
    pitt: ["university of pittsburgh", "\\bpitt\\b"],
    indiana: ["indiana university bloomington", "kelley school"],
    msu: ["michigan state"],
    asu: ["arizona state", "\\basu\\b"],
    "cu-boulder": ["cu boulder", "colorado boulder"],
    gwu: ["george washington university", "\\bgwu\\b"],
    syracuse: ["syracuse university"],
    fordham: ["fordham"],
    babson: ["babson"],
    "ut-dallas": ["ut dallas", "\\butd\\b"],
    williams: ["williams college"],
    amherst: ["amherst college"],
    swarthmore: ["swarthmore"],
    pomona: ["pomona college"],
    wellesley: ["wellesley college", "\\bwellesley\\b"],
    "harvey-mudd": ["harvey mudd", "\\bhmc\\b"],
    bowdoin: ["bowdoin"],
    cmc: ["claremont mckenna", "\\bcmc\\b"],
    middlebury: ["middlebury"],
    risd: ["\\brisd\\b", "rhode island school of design"],
    parsons: ["parsons school of design"],
    juilliard: ["juilliard"],
    smu: ["southern methodist"],
    // UK
    oxford: ["\\boxford(?!\\s+college)\\b", "university of oxford", "said business"],
    cambridge: ["university of cambridge", "\\bcambridge\\b", "cambridge judge"],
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
    lancaster: ["lancaster university"],
    cardiff: ["cardiff university"],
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
    "delhi-univ": ["delhi university", "university of delhi", "\\bsrcc\\b"],
    jnu: ["jawaharlal nehru university", "\\bjnu\\b"],
    jadavpur: ["jadavpur university"],
    ashoka: ["ashoka university"],
    vit: ["vit vellore", "vellore institute of technology"],
    manipal: ["manipal institute", "\\bmit manipal\\b"],
    "iim-ahmedabad": ["iim ahmedabad", "\\biima\\b", "iim-a"],
    "iim-bangalore": ["iim bangalore", "\\biimb\\b", "iim-b"],
    // Canada
    utoronto: ["uoft", "university of toronto", "u of t", "rotman"],
    ubc: ["\\bubc\\b", "university of british columbia", "sauder"],
    waterloo: ["waterloo", "uwaterloo"],
    mcgill: ["mcgill"],
    ualberta: ["university of alberta", "ualberta"],
    mcmaster: ["mcmaster"],
    "queens-ca": ["queen's university", "queens university"],
    "western-ca": ["western university", "ivey business"],
    ucalgary: ["university of calgary", "ucalgary"],
    sfu: ["simon fraser", "\\bsfu\\b"],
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
    otago: ["university of otago"],
    // Asia / Japan / China / Korea / LatAm / MEA
    nus: ["\\bnus\\b", "national university of singapore"],
    "ntu-sg": ["nanyang technological", "ntu singapore"],
    "smu-sg": ["singapore management university"],
    sutd: ["\\bsutd\\b"],
    hku: ["\\bhku\\b", "university of hong kong"],
    hkust: ["\\bhkust\\b"],
    cuhk: ["\\bcuhk\\b"],
    polyu: ["\\bpolyu\\b"],
    "ntu-tw": ["national taiwan university"],
    "nthu-tw": ["national tsing hua"],
    "nycu-tw": ["yang ming chiao tung"],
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
    "ui-id": ["universitas indonesia"],
    "itb-id": ["institut teknologi bandung"],
    usp: ["university of sao paulo", "universidade de são paulo", "\\busp\\b.*(?:brazil|brasil|sao paulo|são paulo|unicamp|fuvest)"],
    unicamp: ["\\bunicamp\\b"],
    ufrj: ["\\bufrj\\b", "federal university of rio de janeiro"],
    unam: ["\\bunam\\b", "national autonomous university of mexico"],
    "tec-monterrey": ["tec de monterrey", "tecnológico de monterrey", "tecnologico de monterrey"],
    "uc-chile": ["católica de chile", "catolica de chile", "uc chile"],
    uba: ["universidad de buenos aires"],
    uniandes: ["universidad de los andes"],
    "nyu-abudhabi": ["nyu abu dhabi", "\\bnyuad\\b"],
    kaust: ["\\bkaust\\b"],
    technion: ["\\btechnion\\b"],
    "tel-aviv": ["tel aviv university"],
    "hebrew-u": ["hebrew university"],
    uct: ["university of cape town"],
    snu: ["seoul national", "\\bsnu\\b"],
    yonsei: ["yonsei"],
    korea: ["korea university"],
    kaist: ["\\bkaist\\b"],
    postech: ["\\bpostech\\b"],
    skku: ["sungkyunkwan", "\\bskku\\b"],
    sogang: ["sogang"],
    hanyang: ["hanyang"],
    ewha: ["ewha"],
  };

  const out: Array<{ slug: string; regexes: RegExp[] }> = [];
  for (const u of unis) {
    const pats = new Set<string>(manual[u.slug] || []);
    if (u.name.en.length >= 7 && !/^(university of|college of)$/i.test(u.name.en)) {
      pats.add(u.name.en.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    }
    if (pats.size === 0) continue;
    out.push({
      slug: u.slug,
      regexes: Array.from(pats).map((p) =>
        p.startsWith("\\b") || p.includes(".*") ? new RegExp(p, "i") : new RegExp(`\\b${p}\\b`, "i")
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

async function fetchArctic(subreddit: string, after: number, before: number): Promise<RawPost[]> {
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
    subreddit
  )}&after=${Math.floor(after)}&before=${Math.floor(before)}&limit=100&sort=desc`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "CrossAdmitMarathonBot/2.0" },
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
    text.match(/(?:uw\s*gpa|unweighted\s*gpa|cgpa|gpa|grade)[:\s]*([0-4]\.\d{1,2}(?:\s*\/\s*(?:4\.?0?|5\.?0?))?|[7-9]\.\d{1,2}\s*\/\s*10)/i) ||
    text.match(/\b([34]\.\d{2})\s*(?:uw|unweighted|gpa)\b/i);
  if (gpaMatch) specs.gpa = gpaMatch[1].trim();

  const tests: string[] = [];
  const patterns: Array<[RegExp, string]> = [
    [/\bsat\b[:\s-]*(1[2-6]\d{2})/i, "SAT"],
    [/\bact\b[:\s-]*(3[0-6]|2[6-9])/i, "ACT"],
    [/\bgre\b[:\s-]*(3[0-4]\d)/i, "GRE"],
    [/\bgmat\b[:\s-]*([67]\d{2})/i, "GMAT"],
    [/\blsat\b[:\s-]*(1[5-8]\d)/i, "LSAT"],
    [/\bmcat\b[:\s-]*(5[0-2]\d)/i, "MCAT"],
    [/\bielts\b[:\s-]*([6-9](?:\.[05])?)/i, "IELTS"],
    [/\btoefl\b[:\s-]*(1[01]\d|120|[89]\d)/i, "TOEFL"],
    [/\bib\b[:\s-]*(3\d|4[0-5])\s*(?:\/\s*45|pts)?/i, "IB"],
    [/a-?levels?[:\s-]*([A\*]{3,4}|A\*A\*A|A\*AA|AAA|AAB)/i, "A-Level"],
    [/jee\s*(?:adv|advanced|mains)?\s*(?:rank|air)?\s*[:#-]?\s*(\d{2,5})/i, "JEE"],
    [/\bcat\b[:\s-]*(\d{2}\.\d{1,2}\s*%?(?:ile)?)/i, "CAT"],
    [/\bgate\b[:\s-]*(?:rank|score)?\s*(\d{2,4})/i, "GATE"],
  ];
  for (const [rx, label] of patterns) {
    const m = text.match(rx);
    if (m?.[1]) tests.push(`${label} ${m[1].trim()}`);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" / ");

  const sch = text.match(
    /(full\s*(?:ride|tuition|scholarship|funding)|regents\s*scholarship|presidential\s*scholarship|merit\s*(?:aid|scholarship)|mext|daad|erasmus\s*mundus|chevening|gks|fellowship)/i
  );
  if (sch) specs.scholarship = sch[1].trim();
  return specs;
}

function extractMajor(text: string): string {
  const rules: Array<[RegExp, string]> = [
    [/\b(cs|eecs|computer science|cse|software engineering|ai|machine learning|data science)\b/i, "Computer Science & AI"],
    [/\b(engineering|ece|eee|mechanical|electrical|aerospace|bioengineering|chemical|civil|robotics)\b/i, "Engineering"],
    [/\b(mba|mim|finance|business|econ|economics|management|accounting|commerce)\b/i, "Business & Economics"],
    [/\b(pre-?med|medicine|mbbs|biology|biochem|neuroscience|public health|pharmacy)\b/i, "Medicine & Bio"],
    [/\b(law|jd|llb|llm|poli\s*sci|political science|international relations|public policy)\b/i, "Law & Policy"],
    [/\b(math|mathematics|physics|statistics|chemistry)\b/i, "Natural Sciences & Math"],
    [/\b(architecture|design|film|music|arts)\b/i, "Arts & Design"],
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
    .slice(0, 520);
}

function isRealDecisionPost(text: string): boolean {
  const positive =
    /(?:committed\s+to|accepted\s+(?:to|into|at)|admitted\s+to|got\s+into|got\s+admitted|received\s+(?:an?\s+)?offers?|have\s+offers?\s+from|firmed|firming|choosing\s+between|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit|to\s+join)|enrolled\s+(?:at|in)|acceptances?:|converted\s+iim|allotted\s+iit|passed\s+fuvest|aprovado\s+na)/i.test(
      text
    );
  const bad = /^(?:chance me|chances|reverse chance|should i apply|will i get in|what are my chances)/i.test(
    text.trim()
  );
  return positive && !bad;
}

function extractAcceptedSection(text: string): string {
  // Prefer the "Accepted / Acceptances / Admitted" section when present so waitlists/rejections aren't mixed in!
  const m = text.match(
    /(?:acceptances?|accepted|admitted|offers?)[:\s\n]+([\s\S]{15,900}?)(?:\n\s*(?:waitlist|rejected|rejections|deferred|denials|decisions?)|$)/i
  );
  return m ? m[1] : text;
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

function getWaveConfig(wave: string): Array<{ sub: string; pages: number; windows: Array<[number, number, number, number]> }> {
  // Each window is [startYear, startMonth0, endYear, endMonth0]
  if (wave === "core") {
    return [
      {
        sub: "collegeresults",
        pages: 8,
        windows: [
          [2025, 2, 2025, 5],
          [2024, 2, 2024, 5],
          [2023, 2, 2023, 5],
          [2022, 2, 2022, 5],
          [2021, 2, 2021, 5],
          [2020, 2, 2020, 5],
          [2025, 11, 2026, 2],
          [2024, 11, 2025, 2],
          [2023, 11, 2024, 2],
        ],
      },
      {
        sub: "TransferToTop25",
        pages: 6,
        windows: [
          [2025, 3, 2025, 7],
          [2024, 3, 2024, 7],
          [2023, 3, 2023, 7],
          [2022, 3, 2022, 7],
        ],
      },
      {
        sub: "CollegeTransfer",
        pages: 5,
        windows: [
          [2025, 2, 2025, 7],
          [2024, 2, 2024, 7],
          [2023, 2, 2023, 7],
        ],
      },
      {
        sub: "IntltoUSA",
        pages: 6,
        windows: [
          [2025, 2, 2025, 5],
          [2024, 2, 2024, 5],
          [2023, 2, 2023, 5],
          [2022, 2, 2022, 5],
        ],
      },
      {
        sub: "ApplyingToCollege",
        pages: 5,
        windows: [
          [2025, 2, 2025, 4],
          [2024, 2, 2024, 4],
          [2023, 2, 2023, 4],
        ],
      },
    ];
  }

  if (wave === "grad") {
    return [
      {
        sub: "gradadmissions",
        pages: 7,
        windows: [
          [2026, 1, 2026, 4],
          [2025, 1, 2025, 4],
          [2024, 1, 2024, 4],
          [2023, 1, 2023, 4],
          [2022, 1, 2022, 4],
          [2021, 1, 2021, 4],
        ],
      },
      {
        sub: "MBA",
        pages: 6,
        windows: [
          [2026, 0, 2026, 4],
          [2025, 0, 2025, 4],
          [2024, 0, 2024, 4],
          [2023, 0, 2023, 4],
          [2022, 0, 2022, 4],
        ],
      },
      {
        sub: "lawschooladmissions",
        pages: 6,
        windows: [
          [2026, 0, 2026, 4],
          [2025, 0, 2025, 4],
          [2024, 0, 2024, 4],
          [2023, 0, 2023, 4],
          [2022, 0, 2022, 4],
        ],
      },
      {
        sub: "MSCS",
        pages: 5,
        windows: [
          [2025, 1, 2026, 4],
          [2024, 1, 2025, 1],
          [2023, 1, 2024, 1],
        ],
      },
      {
        sub: "masters",
        pages: 5,
        windows: [
          [2025, 0, 2026, 4],
          [2024, 0, 2025, 0],
          [2023, 0, 2024, 0],
        ],
      },
      {
        sub: "premed",
        pages: 5,
        windows: [
          [2025, 1, 2026, 4],
          [2024, 1, 2025, 1],
          [2023, 1, 2024, 1],
        ],
      },
      {
        sub: "PhD",
        pages: 4,
        windows: [
          [2025, 1, 2026, 4],
          [2024, 1, 2025, 1],
        ],
      },
    ];
  }

  if (wave === "eu-uk-ca-au") {
    return [
      { sub: "6thForm", pages: 6, windows: [[2025, 2, 2026, 5], [2024, 2, 2025, 2], [2023, 2, 2024, 2], [2022, 2, 2023, 2]] },
      { sub: "UniUK", pages: 6, windows: [[2025, 2, 2026, 5], [2024, 2, 2025, 2], [2023, 2, 2024, 2], [2022, 2, 2023, 2]] },
      { sub: "StudyInEurope", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
      { sub: "studying_in_germany", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
      { sub: "StudyInTheNetherlands", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
      { sub: "ETH", pages: 4, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
      { sub: "EPFL", pages: 4, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
      { sub: "TUDelft", pages: 4, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
      { sub: "CanadaUniversities", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
      { sub: "OntarioUniversities", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
      { sub: "UofT", pages: 4, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0]] },
      { sub: "uwaterloo", pages: 4, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0]] },
      { sub: "UBC", pages: 4, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0]] },
      { sub: "mcgill", pages: 4, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0]] },
      { sub: "unimelb", pages: 4, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
      { sub: "usyd", pages: 4, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
      { sub: "unsw", pages: 4, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
      { sub: "Monash", pages: 4, windows: [[2024, 0, 2026, 5]] },
      { sub: "universityofauckland", pages: 4, windows: [[2024, 0, 2026, 5]] },
    ];
  }

  // asia-in-latam
  return [
    { sub: "Btechtards", pages: 6, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
    { sub: "Indian_Academia", pages: 6, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
    { sub: "CATpreparation", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
    { sub: "GATEtard", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0]] },
    { sub: "Indians_StudyAbroad", pages: 6, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
    { sub: "BITSPilani", pages: 4, windows: [[2024, 0, 2026, 5]] },
    { sub: "SGExams", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
    { sub: "nus", pages: 4, windows: [[2024, 0, 2026, 5]] },
    { sub: "NTU", pages: 4, windows: [[2024, 0, 2026, 5]] },
    { sub: "StudyInJapan", pages: 5, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "StudyInKorea", pages: 5, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "StudyAbroad", pages: 5, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0], [2023, 0, 2024, 0]] },
    { sub: "USP", pages: 4, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "csMajors", pages: 4, windows: [[2025, 0, 2026, 5], [2024, 0, 2025, 0]] },
  ];
}

async function main() {
  const waveArg = process.argv.find((a) => a.startsWith("--wave="))?.split("=")[1] || "core";
  const dataDir = path.join(process.cwd(), "data");
  const unis: UniversityProfile[] = JSON.parse(
    fs.readFileSync(path.join(dataDir, "universities.json"), "utf-8")
  );
  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const compiled = buildFullAliasIndex(unis);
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

  const configs = getWaveConfig(waveArg);
  const rawPosts: RawPost[] = [];
  const seenPosts = new Set<string>();
  const tasks: Array<() => Promise<void>> = [];

  for (const cfg of configs) {
    for (const [y1, m1, y2, m2] of cfg.windows) {
      const after = Date.UTC(y1, m1, 1) / 1000;
      const before = Date.UTC(y2, m2, 28) / 1000;
      tasks.push(async () => {
        let cursor = before;
        for (let p = 0; p < cfg.pages; p++) {
          const batch = await fetchArctic(cfg.sub, after, cursor);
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

  console.log(`[Wave=${waveArg}] Starting ${tasks.length} Arctic Shift tasks...`);
  await runPool(tasks, 5);
  console.log(`[Wave=${waveArg}] Scanned ${rawPosts.length} unique posts.`);

  const choiceRx =
    /(?:committed\s+to|firmed|firming|firm\s*choice\s*(?:is|:)?|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit|to\s+join|to\s+pick)|choosing|chose|went\s+with|going\s+with|enrolled\s+(?:at|in)|attending|accepted\s+my\s+offer\s+(?:at|from|to)|joining|joined|final\s+(?:choice|decision)\s*(?:is|:)?)\s+([^.!?\n]{2,95})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const byRegion: Record<string, number> = {};

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 90 || /orbi|오르비/i.test(full)) continue;
    if (!isRealDecisionPost(full)) continue;

    const acceptedScope = extractAcceptedSection(full);
    const matched: string[] = [];
    for (const entry of compiled) {
      if (entry.regexes.some((rx) => rx.test(acceptedScope))) matched.push(entry.slug);
      if (matched.length >= 10) break;
    }
    if (matched.length === 0) continue;

    const review = cleanReview(post.title, post.body);
    const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

    const year = post.createdUtc
      ? Math.min(2026, Math.max(2019, new Date(post.createdUtc * 1000).getUTCFullYear()))
      : 2025;
    const specs = extractSpecs(full);
    const major = extractMajor(full);
    const createdIso = post.createdUtc
      ? new Date(post.createdUtc * 1000).toISOString()
      : new Date().toISOString();

    const admissionType =
      post.subreddit === "MBA" || post.subreddit === "CATpreparation"
        ? "MBA / PGDM"
        : post.subreddit === "lawschooladmissions"
        ? "Law (JD)"
        : post.subreddit === "premed"
        ? "Medical (MD/DO)"
        : /grad|MSCS|masters|PhD|GATE/i.test(post.subreddit)
        ? "Graduate (MS/PhD)"
        : /Transfer/i.test(post.subreddit)
        ? "Transfer"
        : /6thForm|UniUK/i.test(post.subreddit)
        ? "UCAS"
        : /Btechtards|BITS|JEE/i.test(post.subreddit)
        ? "JEE / BTech"
        : "Regular / ED·EA";

    // Case 1: Multi-offer cross-admit with clear chosen university
    if (matched.length >= 2 && matched.length <= 9) {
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
          .update(`m5-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);
        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          if (tKey.length >= 24) existingTextKeys.add(tKey);

          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `m5-${hash}`,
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

          const admId = `m5-adm-${hash}`;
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

    // Case 2: Rich spec/review admission record
    const primarySlug = matched[0];
    const primaryUni = uniBySlug.get(primarySlug);
    if (!primaryUni) continue;
    const isRich = Boolean(specs.gpa || specs.testScore || specs.scholarship);
    const allowNoSpecIntl = primaryUni.region !== "US" && review.length >= 160;
    if ((isRich || allowNoSpecIntl) && addedAdm < 1800) {
      const sHash = crypto
        .createHash("sha256")
        .update(`m5-s:${post.authorHash}:${year}:${primarySlug}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `m5-adm-s-${sHash}`;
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
          alsoAdmitted:
            matched.length > 1 ? matched.slice(1).map((s) => uniBySlug.get(s)!.name.ko) : undefined,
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
        wave: waveArg,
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
  console.error("[harvestGlobalMarathon] Fatal:", err);
  process.exit(1);
});
