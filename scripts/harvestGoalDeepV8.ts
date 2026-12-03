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
 * Goal Marathon Deep Global Harvester (Wave 8 — Prefix g8- / g8-adm-)
 *
 * Polite, zero-bypass Arctic Shift pagination (concurrency=2, 450ms spacing,
 * graceful retry on transient 422/429) across:
 *   1) Deep full-year multi-offer Cross-Admit subreddits (collegeresults, TransferToTop25, IntltoUSA, MBA, lawschooladmissions, gradadmissions, MSCS, 6thForm, UniUK, OntarioUniversities)
 *   2) High-signal regional & dedicated university subreddits (JP, CN, IN, LATAM, MEA, ASIA, EU, CA, AU)
 *
 * Strictly 1 authentic post = at most 1 crossadmit + 1 admission record.
 * Strictly zero Orbi, zero PII/usernames/links, clean UTF-16 surrogate sanitization.
 */

function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

function buildFullAliasIndex(unis: UniversityProfile[]) {
  const manual: Record<string, string[]> = {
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
    uiuc: ["\\buiuc\\b", "university of illinois urbana", "illinois urbana", "u of illinois"],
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
    "eth-zurich": ["eth zurich", "\\bethz\\b", "\\beth\\b.*zurich"],
    epfl: ["\\bepfl\\b"],
    tum: ["tu munich", "technical university of munich", "\\btum\\b"],
    "lmu-munich": ["lmu munich", "ludwig maximilian", "\\blmu\\b"],
    heidelberg: ["heidelberg university", "uni heidelberg"],
    "humboldt-berlin": ["humboldt university", "hu berlin"],
    "rwth-aachen": ["rwth aachen", "\\brwth\\b"],
    kit: ["karlsruhe institute of technology", "\\bkit\\b.*karlsruhe"],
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
    "uva-nl": ["university of amsterdam", "\\buva\\b.*amsterdam"],
    "tu-delft": ["tu delft", "delft university of technology", "\\btudelft\\b"],
    utrecht: ["utrecht university"],
    leiden: ["leiden university"],
    erasmus: ["erasmus university", "rotterdam school of management"],
    "tu-eindhoven": ["tu eindhoven", "eindhoven university of technology", "\\btu/e\\b"],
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
    tcd: ["trinity college dublin", "\\btcd\\b"],
    ucd: ["university college dublin", "\\bucd\\b"],
    vienna: ["university of vienna"],
    "tu-wien": ["tu wien"],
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
    "bits-pilani": ["bits pilani", "bits goa", "bits hyderabad", "\\bbits\\b.*pilani"],
    "iiit-hyderabad": ["iiit hyderabad", "\\biiith\\b", "iiit-h"],
    "nit-trichy": ["nit trichy", "nit tiruchirappalli", "\\bnitt\\b"],
    "nit-surathkal": ["nit surathkal", "nit karnataka", "\\bnitk\\b"],
    "nit-warangal": ["nit warangal", "\\bnitw\\b"],
    "delhi-univ": ["delhi university", "university of delhi", "\\bsrcc\\b", "st stephen"],
    jnu: ["jawaharlal nehru university", "\\bjnu\\b"],
    jadavpur: ["jadavpur university"],
    ashoka: ["ashoka university"],
    vit: ["vit vellore", "vellore institute of technology"],
    manipal: ["manipal institute", "\\bmit manipal\\b"],
    "iim-ahmedabad": ["iim ahmedabad", "\\biima\\b", "iim-a"],
    "iim-bangalore": ["iim bangalore", "\\biimb\\b", "iim-b"],
    utoronto: ["uoft", "university of toronto", "u of t", "rotman"],
    ubc: ["\\bubc\\b", "university of british columbia", "sauder"],
    waterloo: ["waterloo", "uwaterloo"],
    mcgill: ["mcgill"],
    ualberta: ["university of alberta", "ualberta"],
    mcmaster: ["mcmaster"],
    "queens-ca": ["queen's university", "queens university", "smith commerce"],
    "western-ca": ["western university", "ivey business", "\\buwo\\b"],
    ucalgary: ["university of calgary", "ucalgary"],
    sfu: ["simon fraser", "\\bsfu\\b"],
    uottawa: ["university of ottawa", "uottawa"],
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
    tsinghua: ["tsinghua", "清华大学"],
    peking: ["peking university", "\\bpku\\b", "beida", "北京大学"],
    fudan: ["fudan", "复旦"],
    sjtu: ["shanghai jiao tong", "\\bsjtu\\b", "上海交通"],
    zju: ["zhejiang university", "\\bzju\\b", "浙江大学"],
    ustc: ["\\bustc\\b", "university of science and technology of china"],
    nanjing: ["nanjing university", "\\bnju\\b"],
    ruc: ["renmin university"],
    wuhan: ["wuhan university"],
    sysu: ["sun yat-sen university", "\\bsysu\\b"],
    hit: ["harbin institute of technology"],
    xjtu: ["xi'an jiaotong", "xian jiaotong"],
    hust: ["huazhong university"],
    tongji: ["tongji university"],
    utokyo: ["university of tokyo", "utokyo", "todai", "東京大学"],
    kyoto: ["kyoto university", "kyodai", "京都大学"],
    waseda: ["waseda", "早稲田"],
    keio: ["keio", "慶應"],
    osaka: ["osaka university", "大阪大学"],
    tohoku: ["tohoku university"],
    nagoya: ["nagoya university"],
    kyushu: ["kyushu university"],
    hokkaido: ["hokkaido university"],
    tsukuba: ["university of tsukuba"],
    sophia: ["sophia university"],
    meiji: ["meiji university"],
    doshisha: ["doshisha"],
    ritsumeikan: ["ritsumeikan"],
    "icu-jp": ["international christian university"],
    apu: ["ritsumeikan asia pacific"],
    nus: ["\\bnus\\b", "national university of singapore"],
    "ntu-sg": ["nanyang technological", "ntu singapore", "\\bntu\\b.*(?:singapore|nus|smu)"],
    "smu-sg": ["singapore management university", "\\bsmu\\b.*(?:nus|ntu|singapore)"],
    sutd: ["\\bsutd\\b"],
    hku: ["\\bhku\\b", "university of hong kong"],
    hkust: ["\\bhkust\\b"],
    cuhk: ["\\bcuhk\\b"],
    polyu: ["\\bpolyu\\b"],
    "ntu-tw": ["national taiwan university"],
    "nthu-tw": ["national tsing hua"],
    "nycu-tw": ["yang ming chiao tung"],
    "um-my": ["universiti malaya", "university of malaya"],
    chula: ["chulalongkorn"],
    mahidol: ["mahidol"],
    "ui-id": ["universitas indonesia"],
    "itb-id": ["institut teknologi bandung"],
    "ugm-id": ["gadjah mada"],
    "up-ph": ["university of the philippines"],
    snu: ["seoul national", "\\bsnu\\b"],
    yonsei: ["yonsei"],
    korea: ["korea university"],
    kaist: ["\\bkaist\\b"],
    postech: ["\\bpostech\\b"],
    skku: ["sungkyunkwan", "\\bskku\\b"],
    sogang: ["sogang"],
    hanyang: ["hanyang"],
    ewha: ["ewha"],
    usp: ["university of sao paulo", "universidade de são paulo", "\\busp\\b"],
    unicamp: ["\\bunicamp\\b"],
    ufrj: ["\\bufrj\\b", "federal university of rio de janeiro"],
    unesp: ["\\bunesp\\b"],
    ufmg: ["\\bufmg\\b"],
    "puc-rio": ["puc-rio", "puc rio"],
    fgv: ["\\bfgv\\b", "getulio vargas"],
    unam: ["\\bunam\\b", "universidad nacional autónoma de méxico"],
    "tec-monterrey": ["tec de monterrey", "tecnológico de monterrey", "tecnologico de monterrey"],
    "ipn-mx": ["\\bipn\\b.*(?:mexico|méxico|unam|poli)", "politécnico nacional"],
    itam: ["\\bitam\\b"],
    "uc-chile": ["uc chile", "católica de chile", "catolica de chile", "\\bpuc\\b.*chile"],
    uchile: ["universidad de chile", "\\buchile\\b"],
    uba: ["universidad de buenos aires", "\\buba\\b.*(?:argentina|buenos aires|cbc|facultad)"],
    unlp: ["\\bunlp\\b", "universidad nacional de la plata"],
    uniandes: ["uniandes", "universidad de los andes"],
    unal: ["\\bunal\\b", "universidad nacional de colombia"],
    javeriana: ["javeriana"],
    pucp: ["\\bpucp\\b"],
    "nyu-abudhabi": ["nyu abu dhabi", "\\bnyuad\\b"],
    khalifa: ["khalifa university"],
    kaust: ["\\bkaust\\b"],
    kfupm: ["\\bkfupm\\b"],
    technion: ["\\btechnion\\b"],
    "tel-aviv": ["tel aviv university"],
    "hebrew-u": ["hebrew university"],
    koc: ["koc university", "koç university"],
    metu: ["\\bmetu\\b", "odtu", "odtü"],
    uct: ["university of cape town", "\\buct\\b.*(?:cape town|south africa|wits)"],
    wits: ["university of the witwatersrand", "\\bwits\\b.*(?:south africa|uct|johannesburg)"],
    stellenbosch: ["stellenbosch"],
    "cairo-u": ["cairo university"],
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
        p.startsWith("\\b") || p.includes(".*") || /[\u4e00-\u9fff\u3040-\u30ff]/.test(p)
          ? new RegExp(p, "i")
          : new RegExp(`\\b${p}\\b`, "i")
      ),
    });
  }
  return out;
}

const SUBREDDIT_DEFAULT_SLUG: Record<string, string> = {
  Waseda: "waseda",
  todai: "utokyo",
  Keio: "keio",
  KyotoUniversity: "kyoto",
  Tsinghua: "tsinghua",
  PKU: "peking",
  IITB: "iit-bombay",
  iitdelhi: "iit-delhi",
  IITMadras: "iit-madras",
  BITSPilani: "bits-pilani",
  delhiuniversity: "delhi-univ",
  nus: "nus",
  NTU: "ntu-sg",
  HKU: "hku",
  HKUST: "hkust",
  CUHK: "cuhk",
  USP: "usp",
  Unicamp: "unicamp",
  UNAM: "unam",
  TecDeMonterrey: "tec-monterrey",
  UBA: "uba",
  Uniandes: "uniandes",
  NYUAD: "nyu-abudhabi",
  KAUST: "kaust",
  KFUPM: "kfupm",
  ODTU: "metu",
  UCT: "uct",
  ethz: "eth-zurich",
  EPFL: "epfl",
  tum: "tum",
  TUDelft: "tu-delft",
  polimi: "polimi",
  bocconi: "bocconi",
  kth: "kth",
  Aalto: "aalto",
  KULeuven: "ku-leuven",
  UofT: "utoronto",
  uwaterloo: "waterloo",
  UBC: "ubc",
  mcgill: "mcgill",
  unimelb: "unimelb",
  unsw: "unsw",
  usyd: "usyd",
  anu: "anu",
  Monash: "monash",
};

interface RawPost {
  id: string;
  subreddit: string;
  title: string;
  body: string;
  createdUtc: number;
  authorHash: string;
}

async function fetchArcticPolite(
  subreddit: string,
  after: number,
  before: number
): Promise<RawPost[]> {
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
    subreddit
  )}&after=${Math.floor(after)}&before=${Math.floor(before)}&limit=100&sort=desc`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "CrossAdmitGoalDeepV8/2.0" },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 422 || res.status === 429) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 2200));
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
          subreddit: String(d.subreddit || subreddit),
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
    text.match(/(?:uw\s*gpa|unweighted\s*gpa|cgpa|gpa|grade|promedio|nota|abitur|atar|average|wam)[:\s]*([0-9]\.\d{1,2}(?:\s*\/\s*(?:4\.?0?|5\.?0?|10\.?0?))?|[89]\d(?:\.\d)?%)/i) ||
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
    [/\bgate\b[:\s-]*(?:rank|score|air)?\s*(\d{2,4})/i, "GATE"],
    [/\bjlpt\b[:\s-]*(n[1-3])/i, "JLPT"],
    [/\beju\b[:\s-]*(\d{3})/i, "EJU"],
    [/\bhsk\b[:\s-]*([4-6])/i, "HSK"],
    [/\benem\b[:\s-]*([6-9]\d{2})/i, "ENEM"],
    [/\bfuvest\b/i, "FUVEST"],
    [/\bpaes\b|\bpsu\b/i, "PAES"],
  ];
  for (const [rx, label] of patterns) {
    const m = text.match(rx);
    if (m) tests.push(m[1] ? `${label} ${m[1].trim()}` : label);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" / ");

  const sch = text.match(
    /(full\s*(?:ride|tuition|scholarship|funding)|regents\s*scholarship|presidential\s*scholarship|merit\s*(?:aid|scholarship)|mext|csc\s*scholarship|daad|erasmus\s*mundus|chevening|gks|fellowship|beca)/i
  );
  if (sch) specs.scholarship = sch[1].trim();
  return specs;
}

function extractMajor(text: string): string {
  const rules: Array<[RegExp, string]> = [
    [/\b(cs|eecs|computer science|cse|informatik|computa[cç][aã]o|software|ai|machine learning|data science)\b/i, "Computer Science & AI"],
    [/\b(engineering|engenharia|ingenier[ií]a|ece|eee|mechanical|electrical|aerospace|bioengineering|chemical|civil|robotics)\b/i, "Engineering"],
    [/\b(mba|mim|finance|business|econ|economics|economia|management|accounting|commerce)\b/i, "Business & Economics"],
    [/\b(pre-?med|medicine|medicina|mbbs|biology|biochem|neuroscience|public health|pharmacy)\b/i, "Medicine & Bio"],
    [/\b(law|direito|derecho|jd|llb|llm|poli\s*sci|political science|international relations|public policy)\b/i, "Law & Policy"],
    [/\b(math|mathematics|physics|statistics|chemistry|f[ií]sica|matem[aá]tica)\b/i, "Natural Sciences & Math"],
    [/\b(architecture|arquitetura|design|film|music|arts)\b/i, "Arts & Design"],
  ];
  for (const [rx, label] of rules) {
    if (rx.test(text)) return label;
  }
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

function isRealDecisionPost(text: string): boolean {
  const positive =
    /(?:committed\s+to|accepted\s+(?:to|into|at|for)|admitted\s+(?:to|into|at)|got\s+(?:in|into|admitted|accepted|an?\s+offer|offers|admits?|my\s+offer)|received\s+(?:an?\s+)?offers?|have\s+offers?\s+from|firmed|firming|choosing\s+between|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit|to\s+join|to\s+pick)|enrolled\s+(?:at|in)|acceptances?:|converted\s+iim|allotted\s+iit|got\s+allotted|passei\s+(?:na|no|em)|fui\s+aprovad|aprovado\s+(?:na|no|em)|me\s+aceptaron|fui\s+admitid|qued[eé]\s+en|zulassung|zugelassen|je\s+suis\s+admis|got\s+mext|mext\s+scholar|got\s+csc|csc\s+scholar|cycle\s+recap|got\s+the\s+bread|bread\s+baked|offer\s+holder|conditional\s+offer|unconditional\s+offer)/i.test(
      text
    );
  const bad = /^(?:chance me|chances|reverse chance|should i apply|will i get in|what are my chances|looking for roommate|sublet|sublease|selling|buying|textbook|housing wanted)/i.test(
    text.trim()
  );
  return positive && !bad;
}

function extractAcceptedSection(text: string): string {
  const m = text.match(
    /(?:acceptances?|accepted|admitted|offers?)[:\s\n]+([\s\S]{15,1500}?)(?:\n\s*(?:waitlist|waitlisted|rejected|rejections|deferred|denials|decisions?)|$)/i
  );
  return m ? m[1] : text;
}

async function runPool(tasks: Array<() => Promise<void>>, concurrency = 2) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      await tasks[i]();
      await new Promise((r) => setTimeout(r, 420));
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
}

interface FetchJob {
  sub: string;
  pages: number;
  windows: Array<[number, number, number, number]>;
}

function getJobs(): FetchJob[] {
  return [
    // Deep Cross-Admit powerhouses (every page has dozens of verified multi-offer decisions)
    {
      sub: "collegeresults",
      pages: 10,
      windows: [
        [2026, 0, 2026, 5],
        [2025, 0, 2025, 11],
        [2024, 0, 2024, 11],
        [2023, 0, 2023, 11],
        [2022, 0, 2022, 11],
        [2021, 0, 2021, 11],
        [2020, 0, 2020, 11],
        [2019, 0, 2019, 11],
      ],
    },
    { sub: "TransferToTop25", pages: 6, windows: [[2025, 0, 2026, 5], [2023, 0, 2024, 11], [2021, 0, 2022, 11]] },
    { sub: "IntltoUSA", pages: 6, windows: [[2025, 0, 2026, 5], [2023, 0, 2024, 11]] },
    { sub: "lawschooladmissions", pages: 8, windows: [[2025, 0, 2026, 5], [2024, 0, 2024, 11], [2023, 0, 2023, 11]] },
    { sub: "MBA", pages: 8, windows: [[2025, 0, 2026, 5], [2024, 0, 2024, 11], [2023, 0, 2023, 11]] },
    { sub: "gradadmissions", pages: 8, windows: [[2025, 0, 2026, 5], [2024, 0, 2024, 11]] },
    { sub: "MSCS", pages: 8, windows: [[2024, 0, 2026, 5], [2022, 0, 2023, 11]] },
    { sub: "6thForm", pages: 8, windows: [[2025, 0, 2026, 5], [2024, 0, 2024, 11]] },
    { sub: "OntarioUniversities", pages: 8, windows: [[2025, 0, 2026, 5], [2024, 0, 2024, 11]] },

    // Underrepresented Regions (JP, CN, IN, LATAM, MEA, ASIA, EU, AU)
    // JP
    { sub: "mext", pages: 8, windows: [[2023, 0, 2026, 5], [2020, 0, 2022, 11]] },
    { sub: "StudyInJapan", pages: 8, windows: [[2023, 0, 2026, 5], [2020, 0, 2022, 11]] },
    { sub: "Waseda", pages: 4, windows: [[2021, 0, 2026, 5]] },
    // CN
    { sub: "StudyInChina", pages: 6, windows: [[2020, 0, 2026, 5]] },
    { sub: "Tsinghua", pages: 4, windows: [[2020, 0, 2026, 5]] },
    { sub: "chinalife", pages: 6, windows: [[2023, 0, 2026, 5]] },
    // IN
    { sub: "CATpreparation", pages: 8, windows: [[2024, 0, 2026, 5], [2022, 0, 2023, 11]] },
    { sub: "Btechtards", pages: 8, windows: [[2024, 0, 2026, 5]] },
    { sub: "Indians_StudyAbroad", pages: 8, windows: [[2024, 0, 2026, 5]] },
    { sub: "GATEtard", pages: 6, windows: [[2024, 0, 2026, 5]] },
    { sub: "BITSPilani", pages: 6, windows: [[2023, 0, 2026, 5]] },
    { sub: "delhiuniversity", pages: 5, windows: [[2024, 0, 2026, 5]] },
    // ASIA (SG / HK / KR)
    { sub: "SGExams", pages: 8, windows: [[2024, 0, 2026, 5]] },
    { sub: "nus", pages: 5, windows: [[2024, 0, 2026, 5]] },
    { sub: "NTU", pages: 5, windows: [[2024, 0, 2026, 5]] },
    { sub: "HKU", pages: 4, windows: [[2022, 0, 2026, 5]] },
    { sub: "HKUST", pages: 4, windows: [[2022, 0, 2026, 5]] },
    { sub: "StudyInKorea", pages: 6, windows: [[2022, 0, 2026, 5]] },
    // LATAM
    { sub: "vestibular", pages: 8, windows: [[2023, 0, 2026, 5]] },
    { sub: "USP", pages: 6, windows: [[2023, 0, 2026, 5]] },
    { sub: "enem", pages: 6, windows: [[2023, 0, 2026, 5]] },
    { sub: "Unicamp", pages: 4, windows: [[2022, 0, 2026, 5]] },
    { sub: "UNAM", pages: 4, windows: [[2022, 0, 2026, 5]] },
    { sub: "TecDeMonterrey", pages: 4, windows: [[2022, 0, 2026, 5]] },
    { sub: "UBA", pages: 4, windows: [[2022, 0, 2026, 5]] },
    { sub: "Uniandes", pages: 4, windows: [[2021, 0, 2026, 5]] },
    // MEA
    { sub: "NYUAD", pages: 6, windows: [[2021, 0, 2026, 5]] },
    { sub: "KAUST", pages: 6, windows: [[2021, 0, 2026, 5]] },
    { sub: "KFUPM", pages: 4, windows: [[2022, 0, 2026, 5]] },
    { sub: "ODTU", pages: 4, windows: [[2022, 0, 2026, 5]] },
    { sub: "UCT", pages: 4, windows: [[2022, 0, 2026, 5]] },
    // EU
    { sub: "studying_in_germany", pages: 8, windows: [[2024, 0, 2026, 5]] },
    { sub: "StudyInTheNetherlands", pages: 6, windows: [[2023, 0, 2026, 5]] },
    { sub: "StudyInEurope", pages: 6, windows: [[2023, 0, 2026, 5]] },
    { sub: "ethz", pages: 5, windows: [[2022, 0, 2026, 5]] },
    { sub: "TUDelft", pages: 5, windows: [[2023, 0, 2026, 5]] },
    { sub: "bocconi", pages: 5, windows: [[2023, 0, 2026, 5]] },
    { sub: "polimi", pages: 5, windows: [[2023, 0, 2026, 5]] },
    // AU & CA
    { sub: "unimelb", pages: 5, windows: [[2023, 0, 2026, 5]] },
    { sub: "unsw", pages: 5, windows: [[2023, 0, 2026, 5]] },
    { sub: "uwaterloo", pages: 5, windows: [[2024, 0, 2026, 5]] },
    { sub: "UofT", pages: 5, windows: [[2024, 0, 2026, 5]] },
  ];
}

async function main() {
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

  const jobs = getJobs();
  const rawPosts: RawPost[] = [];
  const seenPosts = new Set<string>();
  const tasks: Array<() => Promise<void>> = [];

  for (const job of jobs) {
    for (const [y1, m1, y2, m2] of job.windows) {
      const after = Date.UTC(y1, m1, 1) / 1000;
      const before = Date.UTC(y2, m2, 28) / 1000;
      tasks.push(async () => {
        let cursor = before;
        for (let p = 0; p < job.pages; p++) {
          const batch = await fetchArcticPolite(job.sub, after, cursor);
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
          await new Promise((r) => setTimeout(r, 320));
        }
      });
    }
  }

  console.log(`[GoalWave8-Polite] Running ${tasks.length} Arctic Shift tasks (concurrency=2)...`);
  await runPool(tasks, 2);
  console.log(`[GoalWave8-Polite] Scanned ${rawPosts.length} unique posts.`);

  const choiceRx =
    /(?:committed\s+to|committed:|attending:|decision:|going\s+to:|final\s+(?:choice|decision)\s*(?:is|:)?|firmed|firming|firm\s*choice\s*(?:is|:)?|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit|to\s+join|to\s+pick)|choosing|chose|went\s+with|going\s+with|enrolled\s+(?:at|in)|attending|accepted\s+my\s+offer\s+(?:at|from|to)|joining|joined|picked|escog[ií]|eleg[ií]|escolhi|vou\s+pra|vou\s+para)\s+([^.!?\n]{2,115})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const caByRegion: Record<string, number> = {};
  const admByRegion: Record<string, number> = {};

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 75 || /orbi|오르비/i.test(full)) continue;
    if (!isRealDecisionPost(full)) continue;

    const acceptedScope = extractAcceptedSection(full);
    const matched: string[] = [];
    for (const entry of compiled) {
      if (entry.regexes.some((rx) => rx.test(acceptedScope))) matched.push(entry.slug);
      if (matched.length >= 10) break;
    }

    const defaultSlug = SUBREDDIT_DEFAULT_SLUG[post.subreddit];
    if (defaultSlug && !matched.includes(defaultSlug) && uniBySlug.has(defaultSlug)) {
      matched.unshift(defaultSlug);
    }
    if (matched.length === 0) continue;

    const review = cleanReview(post.title, post.body);
    const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

    const year = post.createdUtc
      ? Math.min(2026, Math.max(2018, new Date(post.createdUtc * 1000).getUTCFullYear()))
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
        : /grad|MSCS|masters|PhD|GATE|KAUST|ethz|EPFL|tum|TUDelft|polimi|kth|Aalto|KULeuven/i.test(post.subreddit)
        ? "Graduate (MS/PhD)"
        : /Transfer/i.test(post.subreddit)
        ? "Transfer"
        : /6thForm|UniUK/i.test(post.subreddit)
        ? "UCAS"
        : /Btechtards|BITS|IIT|JEE|delhi/i.test(post.subreddit)
        ? "JEE / BTech"
        : /enem|USP|Unicamp|vestibular/i.test(post.subreddit)
        ? "FUVEST / ENEM"
        : /mext/i.test(post.subreddit)
        ? "MEXT Scholarship"
        : "Regular / ED·EA";

    // 1) Multi-offer Cross-Admit record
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

      if (!chosen) {
        for (const s of matched) {
          const rxs = compiledMap.get(s) || [];
          const hasCommit = rxs.some((r) => {
            const m2 = full.match(
              new RegExp(
                `(${r.source})[^\\n]{0,55}(?:committed|attending|enrolled|firmed|final choice|deposited|going here|🎉|✅)`,
                "i"
              )
            );
            return Boolean(m2);
          });
          if (hasCommit) {
            chosen = s;
            break;
          }
        }
      }

      if (chosen && uniBySlug.has(chosen)) {
        const regUni = uniBySlug.get(chosen)!;
        const hash = crypto
          .createHash("sha256")
          .update(`g8-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);

        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          if (tKey.length >= 24) existingTextKeys.add(tKey);

          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `g8-${hash}`,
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
          caByRegion[regUni.region] = (caByRegion[regUni.region] || 0) + 1;

          const admId = `g8-adm-${hash}`;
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
            admByRegion[regUni.region] = (admByRegion[regUni.region] || 0) + 1;
          }
          continue;
        }
      }
    }

    // 2) Authentic single/multi admission record
    const primarySlug = matched[0];
    const primaryUni = uniBySlug.get(primarySlug);
    if (!primaryUni) continue;
    const isRich = Boolean(specs.gpa || specs.testScore || specs.scholarship);
    const isDedicatedSub = Boolean(SUBREDDIT_DEFAULT_SLUG[post.subreddit]);
    const isNonUs = primaryUni.region !== "US";
    const allow =
      isRich ||
      matched.length >= 2 ||
      (isDedicatedSub && review.length >= 85) ||
      (isNonUs && review.length >= 100);

    if (allow && addedAdm < 4500) {
      const sHash = crypto
        .createHash("sha256")
        .update(`g8-s:${post.authorHash}:${year}:${primarySlug}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `g8-adm-s-${sHash}`;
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
        admByRegion[primaryUni.region] = (admByRegion[primaryUni.region] || 0) + 1;
      }
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2), "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2), "utf-8");

  console.log(
    JSON.stringify(
      {
        wave: "v8-polite-deep",
        postsScanned: rawPosts.length,
        addedCrossAdmit: addedCa,
        addedAdmissions: addedAdm,
        caByRegion,
        admByRegion,
        finalCrossAdmit: baseCa.length,
        finalAdmissions: baseAdm.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestGoalDeepV8] Fatal:", err);
  process.exit(1);
});
