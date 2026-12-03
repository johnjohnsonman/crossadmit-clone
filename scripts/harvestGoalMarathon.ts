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
 * Goal Marathon Global Harvester (Wave 7 — 2018 to 2026)
 *
 * Waves:
 *   --wave=us-crossadmit-deep   (Deep 12-16 page multi-offer cross-admit mine: collegeresults, TransferToTop25, IntltoUSA, ApplyingToCollege, chanceme)
 *   --wave=grad-mba-law-deep    (Deep grad/MBA/law/med/MSCS/masters/PhD/Canada/Australia 2018-2026)
 *   --wave=eu-uk-deep           (Deep UK + Europe 2019-2026: UniUK, 6thForm, UCAS, StudyInEurope, Germany, Netherlands, France, Italy, Nordics, Ireland)
 *   --wave=in-asia-cn-jp        (India + Japan + China + HK + SG + TW + SEA + KR 2019-2026)
 *   --wave=latam-mea            (Brazil, Mexico, Chile, Argentina, Colombia, Peru, Middle East, South Africa 2019-2026)
 *
 * Strictly zero Orbi, zero PII/usernames/links, clean UTF-16 surrogate sanitization, full 410-uni coverage.
 */

function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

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
    // Canada & Australia / NZ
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
    // China, Japan, Korea, SEA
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
    // Latin America & Middle East / Africa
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
      headers: { "User-Agent": "CrossAdmitGoalMarathonBot/3.0" },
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

function extractSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpaMatch =
    text.match(/(?:uw\s*gpa|unweighted\s*gpa|cgpa|gpa|grade|promedio|nota|abitur|atar)[:\s]*([0-9]\.\d{1,2}(?:\s*\/\s*(?:4\.?0?|5\.?0?|10\.?0?))?|[89]\d(?:\.\d)?%)/i) ||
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
    /(?:committed\s+to|accepted\s+(?:to|into|at)|admitted\s+to|got\s+(?:in|into|admitted|accepted|an?\s+offer|offers|admits?)|received\s+(?:an?\s+)?offers?|have\s+offers?\s+from|firmed|firming|choosing\s+between|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit|to\s+join|to\s+pick)|enrolled\s+(?:at|in)|acceptances?:|converted\s+iim|allotted\s+iit|passei\s+na|fui\s+aprovad|aprovado\s+na|me\s+aceptaron|fui\s+admitid|qued[eé]\s+en|zulassung|zugelassen|je\s+suis\s+admis|got\s+mext|mext\s+scholar)/i.test(
      text
    );
  const bad = /^(?:chance me|chances|reverse chance|should i apply|will i get in|what are my chances|looking for roommate|sublet|sublease)/i.test(
    text.trim()
  );
  return positive && !bad;
}

function extractAcceptedSection(text: string): string {
  const m = text.match(
    /(?:acceptances?|accepted|admitted|offers?)[:\s\n]+([\s\S]{15,1000}?)(?:\n\s*(?:waitlist|rejected|rejections|deferred|denials|decisions?)|$)/i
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

function getWaveConfig(
  wave: string
): Array<{ sub: string; pages: number; windows: Array<[number, number, number, number]> }> {
  if (wave === "us-crossadmit-deep") {
    return [
      {
        sub: "collegeresults",
        pages: 14,
        windows: [
          [2026, 2, 2026, 5],
          [2025, 2, 2025, 5],
          [2024, 2, 2024, 5],
          [2023, 2, 2023, 5],
          [2022, 2, 2022, 5],
          [2021, 2, 2021, 5],
          [2020, 2, 2020, 5],
          [2019, 2, 2019, 6],
        ],
      },
      {
        sub: "TransferToTop25",
        pages: 10,
        windows: [
          [2026, 2, 2026, 6],
          [2025, 2, 2025, 6],
          [2024, 2, 2024, 6],
          [2023, 2, 2023, 6],
          [2022, 2, 2022, 6],
        ],
      },
      {
        sub: "IntltoUSA",
        pages: 10,
        windows: [
          [2026, 2, 2026, 5],
          [2025, 2, 2025, 5],
          [2024, 2, 2024, 5],
          [2023, 2, 2023, 5],
          [2022, 2, 2022, 5],
        ],
      },
      {
        sub: "ApplyingToCollege",
        pages: 8,
        windows: [
          [2026, 2, 2026, 4],
          [2025, 2, 2025, 4],
          [2024, 2, 2024, 4],
          [2023, 2, 2023, 4],
        ],
      },
    ];
  }

  if (wave === "grad-mba-law-deep") {
    return [
      {
        sub: "gradadmissions",
        pages: 10,
        windows: [
          [2026, 0, 2026, 4],
          [2025, 0, 2025, 4],
          [2024, 0, 2024, 4],
          [2023, 0, 2023, 4],
          [2022, 0, 2022, 4],
          [2021, 0, 2021, 4],
          [2020, 0, 2020, 4],
        ],
      },
      {
        sub: "MBA",
        pages: 10,
        windows: [
          [2026, 0, 2026, 5],
          [2025, 0, 2025, 5],
          [2024, 0, 2024, 5],
          [2023, 0, 2023, 5],
          [2022, 0, 2022, 5],
          [2021, 0, 2021, 5],
        ],
      },
      {
        sub: "lawschooladmissions",
        pages: 10,
        windows: [
          [2026, 0, 2026, 5],
          [2025, 0, 2025, 5],
          [2024, 0, 2024, 5],
          [2023, 0, 2023, 5],
          [2022, 0, 2022, 5],
        ],
      },
      {
        sub: "MSCS",
        pages: 7,
        windows: [
          [2025, 0, 2026, 5],
          [2024, 0, 2025, 0],
          [2023, 0, 2024, 0],
        ],
      },
      {
        sub: "premed",
        pages: 7,
        windows: [
          [2025, 0, 2026, 5],
          [2024, 0, 2025, 0],
          [2023, 0, 2024, 0],
        ],
      },
      {
        sub: "StatementOfPurpose",
        pages: 5,
        windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]],
      },
    ];
  }

  if (wave === "eu-uk-deep") {
    return [
      { sub: "6thForm", pages: 8, windows: [[2026, 0, 2026, 5], [2025, 0, 2025, 6], [2024, 0, 2024, 6], [2023, 0, 2023, 6], [2022, 0, 2022, 6]] },
      { sub: "UniUK", pages: 8, windows: [[2026, 0, 2026, 5], [2025, 0, 2025, 6], [2024, 0, 2024, 6], [2023, 0, 2023, 6]] },
      { sub: "StudyInEurope", pages: 7, windows: [[2024, 0, 2026, 5], [2021, 0, 2024, 0]] },
      { sub: "studying_in_germany", pages: 7, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0], [2021, 0, 2023, 0]] },
      { sub: "StudyInTheNetherlands", pages: 7, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0], [2021, 0, 2023, 0]] },
      { sub: "masters", pages: 7, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0]] },
      { sub: "france", pages: 4, windows: [[2024, 0, 2026, 5]] },
      { sub: "germany", pages: 4, windows: [[2024, 0, 2026, 5]] },
      { sub: "Netherlands", pages: 4, windows: [[2024, 0, 2026, 5]] },
      { sub: "sweden", pages: 4, windows: [[2024, 0, 2026, 5]] },
      { sub: "Finland", pages: 4, windows: [[2024, 0, 2026, 5]] },
      { sub: "ireland", pages: 4, windows: [[2024, 0, 2026, 5]] },
    ];
  }

  if (wave === "in-asia-cn-jp") {
    return [
      { sub: "Indians_StudyAbroad", pages: 8, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0], [2021, 0, 2023, 0]] },
      { sub: "Btechtards", pages: 7, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0]] },
      { sub: "Indian_Academia", pages: 7, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0], [2021, 0, 2023, 0]] },
      { sub: "CATpreparation", pages: 7, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0]] },
      { sub: "GATEtard", pages: 7, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
      { sub: "JEENEETards", pages: 6, windows: [[2024, 0, 2026, 5]] },
      { sub: "StudyInJapan", pages: 7, windows: [[2024, 0, 2026, 5], [2021, 0, 2024, 0]] },
      { sub: "movingtojapan", pages: 6, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
      { sub: "chinalife", pages: 6, windows: [[2024, 0, 2026, 5], [2021, 0, 2024, 0]] },
      { sub: "China", pages: 5, windows: [[2023, 0, 2026, 5]] },
      { sub: "HongKong", pages: 5, windows: [[2023, 0, 2026, 5]] },
      { sub: "taiwan", pages: 5, windows: [[2023, 0, 2026, 5]] },
      { sub: "SGExams", pages: 7, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0]] },
      { sub: "StudyInKorea", pages: 6, windows: [[2023, 0, 2026, 5], [2020, 0, 2023, 0]] },
      { sub: "malaysia", pages: 4, windows: [[2024, 0, 2026, 5]] },
      { sub: "indonesia", pages: 4, windows: [[2024, 0, 2026, 5]] },
      { sub: "Philippines", pages: 4, windows: [[2024, 0, 2026, 5]] },
    ];
  }

  // latam-mea
  return [
    { sub: "brasil", pages: 6, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "faculdade", pages: 6, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "enem", pages: 6, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "USP", pages: 6, windows: [[2023, 0, 2026, 5], [2020, 0, 2023, 0]] },
    { sub: "mexico", pages: 6, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "chile", pages: 5, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "argentina", pages: 5, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "Colombia", pages: 5, windows: [[2024, 0, 2026, 5], [2022, 0, 2024, 0]] },
    { sub: "PERU", pages: 4, windows: [[2024, 0, 2026, 5]] },
    { sub: "dubai", pages: 5, windows: [[2024, 0, 2026, 5]] },
    { sub: "saudiarabia", pages: 5, windows: [[2024, 0, 2026, 5]] },
    { sub: "israel", pages: 5, windows: [[2024, 0, 2026, 5]] },
    { sub: "Turkey", pages: 5, windows: [[2024, 0, 2026, 5]] },
    { sub: "southafrica", pages: 5, windows: [[2024, 0, 2026, 5]] },
    { sub: "StudyAbroad", pages: 7, windows: [[2025, 0, 2026, 5], [2023, 0, 2025, 0]] },
  ];
}

async function main() {
  const waveArg = process.argv.find((a) => a.startsWith("--wave="))?.split("=")[1] || "us-crossadmit-deep";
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

  console.log(`[GoalWave=${waveArg}] Starting ${tasks.length} Arctic Shift tasks...`);
  await runPool(tasks, 5);
  console.log(`[GoalWave=${waveArg}] Scanned ${rawPosts.length} unique posts.`);

  const choiceRx =
    /(?:committed\s+to|firmed|firming|firm\s*choice\s*(?:is|:)?|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit|to\s+join|to\s+pick)|choosing|chose|went\s+with|going\s+with|enrolled\s+(?:at|in)|attending|accepted\s+my\s+offer\s+(?:at|from|to)|joining|joined|picked|final\s+(?:choice|decision)\s*(?:is|:)?|escog[ií]|eleg[ií]|escolhi)\s+([^.!?\n]{2,110})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const byRegion: Record<string, number> = {};

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 85 || /orbi|오르비/i.test(full)) continue;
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
        : /grad|MSCS|masters|PhD|GATE|Statement/i.test(post.subreddit)
        ? "Graduate (MS/PhD)"
        : /Transfer/i.test(post.subreddit)
        ? "Transfer"
        : /6thForm|UniUK/i.test(post.subreddit)
        ? "UCAS"
        : /Btechtards|BITS|JEE/i.test(post.subreddit)
        ? "JEE / BTech"
        : /enem|USP|faculdade|brasil/i.test(post.subreddit)
        ? "FUVEST / ENEM"
        : "Regular / ED·EA";

    // Case 1: Multi-offer Cross-Admit decision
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

      // Also detect "School X -> Attending/Committed!" or "[School X] (Committed)" markdown markers common on r/collegeresults
      if (!chosen) {
        for (const s of matched) {
          const rxs = compiledMap.get(s) || [];
          const hasBracketCommit = rxs.some((r) => {
            const m2 = full.match(new RegExp(`(${r.source})[^\\n]{0,45}(?:committed|attending|enrolled|firmed|final choice|🎉|✅)`, "i"));
            return Boolean(m2);
          });
          if (hasBracketCommit) {
            chosen = s;
            break;
          }
        }
      }

      if (chosen && uniBySlug.has(chosen)) {
        const regUni = uniBySlug.get(chosen)!;
        const hash = crypto
          .createHash("sha256")
          .update(`g7-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);

        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          if (tKey.length >= 24) existingTextKeys.add(tKey);

          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `g7-${hash}`,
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

          const admId = `g7-adm-${hash}`;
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

    // Case 2: Rich spec/review admission record (boost underrepresented regions cleanly!)
    const primarySlug = matched[0];
    const primaryUni = uniBySlug.get(primarySlug);
    if (!primaryUni) continue;
    const isRich = Boolean(specs.gpa || specs.testScore || specs.scholarship);
    const isUnderrepresented = ["CN", "JP", "LATAM", "IN", "ASIA", "MEA", "EU"].includes(
      primaryUni.region
    );
    const allow = isRich || (isUnderrepresented && review.length >= 130);
    if (allow && addedAdm < 1600) {
      const sHash = crypto
        .createHash("sha256")
        .update(`g7-s:${post.authorHash}:${year}:${primarySlug}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `g7-adm-s-${sHash}`;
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
  console.error("[harvestGoalMarathon] Fatal:", err);
  process.exit(1);
});
