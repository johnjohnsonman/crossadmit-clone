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
 * Mega Real-Data + Specs + Reviews Harvester (2019-2026)
 *
 * 1. Queries documented public Arctic Shift archive API across 10 decision subreddits
 *    (r/collegeresults, r/TransferToTop25, r/IntltoUSA, r/gradadmissions, r/MBA,
 *    r/lawschooladmissions, r/ApplyingToCollege, r/6thForm, r/OntarioUniversities, r/StudyInKorea).
 * 2. Extracts structured "Admitted [A, B, C] -> Enrolled A" multi-offer records,
 *    REAL applicant specs (GPA, SAT/ACT/GRE/GMAT/LSAT/IB/A-Level/TOEFL/TOPIK, APs, ECs, Scholarship),
 *    and REAL applicant reviews/reflections (anonymized, zero PII/usernames/links).
 * 3. Retroactively enriches legacy crossadmit.com records (legacy-ca-*) with their real specs & reviews
 *    from data/legacy-records.json.
 * 4. Syncs all rich records into BOTH data/crossadmit.json AND data/all-admissions.json.
 */

const ALIAS_MAP: Record<string, string[]> = {
  // US (30)
  stanford: ["stanford", "stanford university", "stanford gsb", "stanford law"],
  harvard: ["harvard", "harvard university", "harvard college", "\\bhbs\\b", "\\bhls\\b"],
  mit: ["\\bmit\\b", "massachusetts institute of technology", "mit sloan"],
  yale: ["yale", "yale university", "yale som", "\\byls\\b"],
  princeton: ["princeton", "princeton university"],
  columbia: ["columbia university", "columbia college", "columbia seas", "columbia business", "\\bcbs\\b", "\\bcls\\b", "\\bcolumbia\\b"],
  upenn: ["upenn", "\\bpenn\\b", "university of pennsylvania", "wharton", "penn carey"],
  cornell: ["cornell", "cornell university", "cornell tech", "cornell johnson"],
  brown: ["brown university", "\\bbrown\\b"],
  dartmouth: ["dartmouth", "dartmouth college", "\\btuck\\b"],
  caltech: ["caltech", "california institute of technology"],
  uchicago: ["uchicago", "university of chicago", "u of chicago", "chicago booth"],
  "uc-berkeley": ["uc berkeley", "\\bucb\\b", "berkeley", "cal berkeley", "\\bhaas\\b"],
  ucla: ["\\bucla\\b", "uc los angeles", "ucla anderson"],
  usc: ["\\busc\\b", "university of southern california", "usc marshall", "usc viterbi"],
  cmu: ["\\bcmu\\b", "carnegie mellon", "tepper"],
  duke: ["duke", "duke university", "fuqua"],
  northwestern: ["northwestern", "northwestern university", "kellogg", "pritzker"],
  jhu: ["johns hopkins", "\\bjhu\\b", "hopkins"],
  nyu: ["\\bnyu\\b", "new york university", "nyu stern", "nyu law"],
  umich: ["umich", "university of michigan", "u of michigan", "michigan ann arbor", "michigan ross"],
  gatech: ["georgia tech", "gatech", "georgia institute of technology"],
  ucsd: ["\\bucsd\\b", "uc san diego"],
  uiuc: ["\\buiuc\\b", "university of illinois urbana", "u of illinois", "illinois urbana"],
  "ut-austin": ["ut austin", "university of texas at austin", "ut-austin", "mccombs"],
  uw: ["university of washington", "uw seattle", "\\budub\\b"],
  bu: ["boston university", "\\bbu\\b"],
  purdue: ["purdue", "purdue university"],
  uva: ["\\buva\\b", "university of virginia", "darden"],
  rice: ["rice university", "\\brice\\b"],
  // UK (10)
  oxford: ["\\boxford(?!\\s+college)\\b", "university of oxford", "said business"],
  cambridge: ["cambridge university", "university of cambridge", "cambridge judge", "\\bcambridge\\b"],
  imperial: ["imperial college", "imperial london", "\\bimperial\\b"],
  lse: ["\\blse\\b", "london school of economics"],
  ucl: ["\\bucl\\b", "university college london"],
  kcl: ["king's college london", "kings college london", "\\bkcl\\b"],
  edinburgh: ["university of edinburgh", "edinburgh"],
  manchester: ["university of manchester", "\\bmanchester\\b"],
  warwick: ["university of warwick", "warwick"],
  bristol: ["university of bristol", "\\bbristol\\b"],
  // CA (4)
  utoronto: ["uoft", "university of toronto", "u of t", "rotman"],
  ubc: ["\\bubc\\b", "university of british columbia", "sauder"],
  waterloo: ["waterloo", "university of waterloo", "\\buwaterloo\\b"],
  mcgill: ["mcgill", "mcgill university"],
  // AU (4)
  unimelb: ["university of melbourne", "unimelb", "melbourne uni"],
  usyd: ["university of sydney", "usyd"],
  unsw: ["\\bunsw\\b", "new south wales"],
  anu: ["australian national university", "\\banu\\b"],
  // EU (4)
  "eth-zurich": ["eth zurich", "\\bethz\\b"],
  epfl: ["\\bepfl\\b"],
  tum: ["tu munich", "technical university of munich", "\\btum\\b"],
  psl: ["psl university", "paris sciences et lettres"],
  // ASIA / CN / JP
  nus: ["\\bnus\\b", "national university of singapore"],
  "ntu-sg": ["nanyang technological", "ntu singapore"],
  hku: ["\\bhku\\b", "university of hong kong"],
  hkust: ["\\bhkust\\b", "hong kong university of science"],
  cuhk: ["\\bcuhk\\b", "chinese university of hong kong"],
  "ntu-tw": ["national taiwan university"],
  "cityu-hk": ["cityu", "city university of hong kong"],
  utokyo: ["university of tokyo", "utokyo", "todai", "도쿄대"],
  kyoto: ["kyoto university", "kyodai", "교토대"],
  waseda: ["waseda", "와세다"],
  keio: ["keio", "게이오"],
  osaka: ["osaka university", "오사카대"],
  tohoku: ["tohoku university", "도호쿠대"],
  tsinghua: ["tsinghua", "칭화대"],
  peking: ["peking university", "\\bpku\\b", "베이징대"],
  fudan: ["fudan", "푸단대"],
  sjtu: ["shanghai jiao tong", "\\bsjtu\\b"],
  zju: ["zhejiang university", "\\bzju\\b"],
  // KR (core)
  snu: ["seoul national", "\\bsnu\\b", "서울대"],
  yonsei: ["yonsei", "연세대"],
  korea: ["korea university", "\\bku\\b.*korea", "고려대"],
  kaist: ["\\bkaist\\b", "카이스트"],
  postech: ["\\bpostech\\b", "포스텍", "포항공대"],
  skku: ["sungkyunkwan", "\\bskku\\b", "성균관대"],
  sogang: ["sogang", "서강대"],
  hanyang: ["hanyang", "한양대"],
  cau: ["chung-ang", "chung ang", "중앙대"],
  khu: ["kyung hee", "kyunghee", "경희대"],
  hufs: ["\\bhufs\\b", "hankuk university of foreign"],
  ewha: ["ewha", "이화여대"],
  konkuk: ["konkuk", "건국대"],
  unist: ["\\bunist\\b"],
  gist: ["\\bgist\\b.*korea"],
  pnu: ["pusan national", "부산대"],
  knu: ["kyungpook national", "경북대"],
  // ==================== EXPANDED GLOBAL ALIASES (US / UK / EU / IN / JP / CN / CA / AU / ASIA / LATAM / MEA) ====================
  // US Top 85 & LACs
  vanderbilt: ["vanderbilt", "\\bvandy\\b"],
  washu: ["\\bwashu\\b", "washington university in st\\.? louis", "wash u"],
  "notre-dame": ["notre dame"],
  emory: ["emory university", "\\bemory\\b"],
  georgetown: ["georgetown"],
  unc: ["unc chapel hill", "university of north carolina", "\\bunc\\b"],
  uci: ["uc irvine", "\\buci\\b"],
  ucsb: ["uc santa barbara", "\\bucsb\\b"],
  "uc-davis": ["uc davis", "\\bucd\\b.*davis"],
  ucsc: ["uc santa cruz", "\\bucsc\\b"],
  ufl: ["university of florida", "\\buf\\b.*florida", "\\bufl\\b"],
  "uw-madison": ["uw madison", "uw-madison", "wisconsin madison", "university of wisconsin"],
  "ohio-state": ["ohio state", "\\bosu\\b.*ohio"],
  "penn-state": ["penn state"],
  umd: ["university of maryland", "\\bumd\\b", "umd college park"],
  umn: ["university of minnesota", "\\bumn\\b"],
  vt: ["virginia tech"],
  tufts: ["tufts university", "\\btufts\\b"],
  "boston-college": ["boston college"],
  northeastern: ["northeastern university", "\\bnortheastern\\b", "\\bneu\\b"],
  "wake-forest": ["wake forest"],
  "case-western": ["case western", "\\bcwru\\b"],
  rochester: ["university of rochester", "\\buofr\\b"],
  lehigh: ["lehigh university", "\\blehigh\\b"],
  rpi: ["rensselaer", "\\brpi\\b"],
  "william-mary": ["william & mary", "william and mary"],
  tulane: ["tulane"],
  umiami: ["university of miami", "\\bumiami\\b"],
  "texas-am": ["texas a&m", "\\btamu\\b"],
  ncsu: ["nc state", "north carolina state", "\\bncsu\\b"],
  rutgers: ["rutgers"],
  "stony-brook": ["stony brook", "\\bsbu\\b"],
  "umass-amherst": ["umass amherst", "\\bumass\\b"],
  pitt: ["university of pittsburgh", "\\bpitt\\b"],
  indiana: ["indiana university bloomington", "kelley school"],
  msu: ["michigan state"],
  asu: ["arizona state", "\\basu\\b"],
  "cu-boulder": ["cu boulder", "colorado boulder"],
  gwu: ["george washington university", "\\bgwu\\b"],
  syracuse: ["syracuse university", "\\bsyracuse\\b"],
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
  parsons: ["parsons school of design", "parsons"],
  juilliard: ["juilliard"],
  smu: ["southern methodist"],
  // UK Russell Group (+14)
  durham: ["durham university", "\\bdurham\\b"],
  "st-andrews": ["st andrews", "st\\. andrews"],
  glasgow: ["university of glasgow", "\\bglasgow\\b"],
  birmingham: ["university of birmingham"],
  leeds: ["university of leeds"],
  sheffield: ["university of sheffield"],
  nottingham: ["university of nottingham"],
  southampton: ["university of southampton"],
  "york-uk": ["university of york"],
  exeter: ["university of exeter", "\\bexeter\\b"],
  bath: ["university of bath"],
  qmul: ["queen mary", "\\bqmul\\b"],
  lancaster: ["lancaster university"],
  cardiff: ["cardiff university"],
  // Europe (+55)
  "lmu-munich": ["lmu munich", "\\blmu\\b.*munich", "ludwig maximilian"],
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
  "hec-paris": ["hec paris", "\\bhec\\b"],
  "paris-saclay": ["paris-saclay", "paris saclay"],
  insead: ["\\binsead\\b"],
  essec: ["\\bessec\\b"],
  "uva-nl": ["university of amsterdam", "\\buva\\b.*amsterdam"],
  "tu-delft": ["tu delft", "delft university of technology", "\\btudelft\\b"],
  utrecht: ["utrecht university"],
  leiden: ["leiden university"],
  erasmus: ["erasmus university", "rotterdam school of management", "\\brsm\\b"],
  "tu-eindhoven": ["tu eindhoven", "tu/e", "eindhoven university of technology"],
  groningen: ["university of groningen"],
  uzh: ["university of zurich", "\\buzh\\b"],
  unige: ["university of geneva"],
  polimi: ["politecnico di milano", "\\bpolimi\\b"],
  bocconi: ["bocconi"],
  bologna: ["university of bologna"],
  sapienza: ["sapienza"],
  "ie-university": ["ie university", "ie business school"],
  kth: ["\\bkth\\b", "kth royal institute"],
  uppsala: ["uppsala university"],
  lund: ["lund university"],
  copenhagen: ["university of copenhagen", "\\bucph\\b"],
  dtu: ["technical university of denmark", "\\bdtu\\b.*denmark"],
  helsinki: ["university of helsinki"],
  aalto: ["aalto university", "\\baalto\\b"],
  "ku-leuven": ["ku leuven"],
  tcd: ["trinity college dublin", "\\btcd\\b"],
  ucd: ["university college dublin"],
  vienna: ["university of vienna"],
  "tu-wien": ["tu wien"],
  // India (+23)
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
  "bits-pilani": ["bits pilani", "\\bbits\\b.*pilani", "bits goa", "bits hyderabad"],
  "iiit-hyderabad": ["iiit hyderabad", "\\biiith\\b", "iiit-h"],
  "nit-trichy": ["nit trichy", "nit tiruchirappalli", "\\bnitt\\b"],
  "nit-surathkal": ["nit surathkal", "nit karnataka", "\\bnitk\\b"],
  "nit-warangal": ["nit warangal", "\\bnitw\\b"],
  "delhi-univ": ["delhi university", "university of delhi", "srcc", "st stephen"],
  jnu: ["jawaharlal nehru university", "\\bjnu\\b"],
  jadavpur: ["jadavpur university"],
  ashoka: ["ashoka university"],
  vit: ["vit vellore", "vellore institute of technology"],
  manipal: ["manipal", "\\bmit manipal\\b"],
  "iim-ahmedabad": ["iim ahmedabad", "\\biima\\b", "iim-a"],
  "iim-bangalore": ["iim bangalore", "\\biimb\\b", "iim-b"],
  // Canada (+8)
  ualberta: ["university of alberta", "ualberta"],
  mcmaster: ["mcmaster"],
  "queens-ca": ["queen's university", "queens university"],
  "western-ca": ["western university", "\\buwo\\b", "ivey business"],
  umontreal: ["universite de montreal", "université de montréal", "udem"],
  ucalgary: ["university of calgary", "ucalgary"],
  sfu: ["simon fraser", "\\bsfu\\b"],
  uottawa: ["university of ottawa", "uottawa"],
  // Australia & NZ (+8)
  monash: ["monash university", "\\bmonash\\b"],
  uq: ["university of queensland", "\\buq\\b"],
  uwa: ["university of western australia", "\\buwa\\b"],
  adelaide: ["university of adelaide"],
  uts: ["university of technology sydney", "\\buts\\b.*sydney"],
  rmit: ["\\brmit\\b"],
  auckland: ["university of auckland", "\\buoa\\b"],
  otago: ["university of otago"],
  // Japan / China / SEA / LatAm / MEA
  nagoya: ["nagoya university"],
  kyushu: ["kyushu university"],
  hokkaido: ["hokkaido university"],
  tsukuba: ["university of tsukuba"],
  kobe: ["kobe university"],
  sophia: ["sophia university"],
  meiji: ["meiji university"],
  doshisha: ["doshisha"],
  ritsumeikan: ["ritsumeikan"],
  "icu-jp": ["international christian university"],
  apu: ["ritsumeikan asia pacific"],
  ustc: ["\\bustc\\b", "university of science and technology of china"],
  nanjing: ["nanjing university"],
  ruc: ["renmin university"],
  wuhan: ["wuhan university"],
  sysu: ["sun yat-sen university", "\\bsysu\\b"],
  hit: ["harbin institute of technology"],
  xjtu: ["xi'an jiaotong", "xian jiaotong"],
  hust: ["huazhong university of science"],
  tongji: ["tongji university"],
  "smu-sg": ["singapore management university"],
  sutd: ["\\bsutd\\b"],
  polyu: ["\\bpolyu\\b", "hong kong polytechnic"],
  "nthu-tw": ["national tsing hua"],
  "nycu-tw": ["yang ming chiao tung"],
  "um-my": ["universiti malaya", "university of malaya"],
  chula: ["chulalongkorn"],
  "ui-id": ["universitas indonesia"],
  "itb-id": ["institut teknologi bandung"],
  usp: ["university of sao paulo", "universidade de são paulo"],
  unicamp: ["\\bunicamp\\b"],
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
};

const COMPILED_ALIASES: Array<{ slug: string; regexes: RegExp[] }> = Object.entries(ALIAS_MAP).map(
  ([slug, patterns]) => ({
    slug,
    regexes: patterns.map((pat) =>
      pat.startsWith("\\b") || pat.includes(".*") || /[가-힣]/.test(pat)
        ? new RegExp(pat, "i")
        : new RegExp(`\\b${pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i")
    ),
  })
);

function matchSchoolsInText(text: string): string[] {
  const found: string[] = [];
  for (const entry of COMPILED_ALIASES) {
    for (const rx of entry.regexes) {
      if (rx.test(text)) {
        found.push(entry.slug);
        break;
      }
    }
  }
  return found;
}

function cleanText(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\/?u\/[A-Za-z0-9_-]+/g, "")
    .replace(/[*_`~#>]+/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x200B;/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractMajor(text: string, subreddit: string): string {
  const sub = subreddit.toLowerCase();
  if (sub === "mba") return "MBA";
  if (sub === "lawschooladmissions") return "JD / Law";

  const m = text.match(
    /(?:intended major|major\(s\)|major|program|field|course)[:\s*-]+([^\n\r|\\(]{2,45})/i
  );
  if (m && m[1]) {
    const cleaned = cleanText(m[1])
      .split(/\b(?:when|for|with|because|according|applied|depending|at|minor)\b/i)[0]
      .replace(/[,/;\-–\s]+$/, "")
      .trim()
      .slice(0, 34);
    if (cleaned.length >= 2 && !/^(n\/a|none|undecided|varies)$/i.test(cleaned)) {
      return cleaned;
    }
  }
  if (/computer science|\bcs\b|machine learning|artificial intelligence/i.test(text)) return "Computer Science";
  if (/economics|\becon\b/i.test(text)) return "Economics";
  if (/biology|pre-?med|biomedical|neuroscience|biochem/i.test(text)) return "Biology / Pre-Med";
  if (/electrical|mechanical|aerospace|chemical engineering|\bece\b|\beecs\b|engineering/i.test(text)) return "Engineering";
  if (/business|finance|wharton|stern|haas|accounting/i.test(text)) return "Business / Finance";
  if (/mathematics|\bmath\b|statistics|data science/i.test(text)) return "Math / Data Science";
  if (/political science|public policy|international relations|govt/i.test(text)) return "Political Science";
  if (/psychology|cognitive science/i.test(text)) return "Psychology";
  if (/physics|chemistry|astrophysics/i.test(text)) return "Natural Sciences";
  if (/architecture|design|film|music|arts/i.test(text)) return "Arts / Design";
  if (/korean|linguistics|east asian/i.test(text)) return "Korean / Area Studies";
  return sub === "gradadmissions" ? "Graduate / PhD" : "General / Undecided";
}

function extractSpecs(text: string, subreddit: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const sub = subreddit.toLowerCase();

  // 1. GPA
  const uwMatch =
    text.match(/(?:unweighted|uw)\s*(?:gpa)?[:\s*-]*([2-4]\.\d{1,3}(?:\s*\/\s*[45]\.?0?)?)/i) ||
    text.match(/gpa[:\s*-]*([2-4]\.\d{1,3})\s*(?:uw|unweighted)/i);
  const wMatch =
    text.match(/(?:weighted|\bw\b)\s*(?:gpa)?[:\s*-]*([3-5]\.\d{1,3}(?:\s*\/\s*[456]\.?0?)?)/i) ||
    text.match(/gpa[:\s*-]*([3-5]\.\d{1,3})\s*(?:w|weighted)/i);
  const genericGpa = text.match(/\bgpa[:\s*-]*([2-4]\.\d{1,3}(?:\s*\/\s*(?:4\.0|4\.3|4\.5|4|5\.0))?)/i);
  const avgPct = text.match(/(?:average|avg|grade\s*12\s*avg)[:\s*-]*(8\d(?:\.\d)?%|9\d(?:\.\d)?%|100%)/i);

  if (uwMatch && wMatch) {
    specs.gpa = `${uwMatch[1].replace(/\s+/g, "")} UW / ${wMatch[1].replace(/\s+/g, "")} W`;
  } else if (uwMatch) {
    specs.gpa = `${uwMatch[1].replace(/\s+/g, "")} UW`;
  } else if (genericGpa) {
    specs.gpa = genericGpa[1].replace(/\s+/g, "");
  } else if (avgPct) {
    specs.gpa = `Avg ${avgPct[1]}`;
  }

  // 2. Standardized Test Scores
  const testParts: string[] = [];
  const satMatch = text.match(/\bsat[:\s*-]*(1[0-5]\d0|1600)\b/i);
  const actMatch = text.match(/\bact[:\s*-]*(2[4-9]|3[0-6])\b/i);
  const gmatMatch = text.match(/\bgmat(?:\s*focus)?[:\s*-]*([5-7]\d0|800|805)\b/i);
  const greMatch = text.match(/\bgre[:\s*-]*(3[0-3]\d|340)\b/i);
  const lsatMatch = text.match(/\blsat[:\s*-]*(1[5-7]\d|180)\b/i);
  const ibMatch = text.match(/\bib(?:\s*predicted|\s*score|\s*diploma)?[:\s*-]*(3[4-9]|4[0-5])(?:\s*\/\s*45)?\b/i);
  const alevelMatch = text.match(/\b((?:A\*|[A-C]){3,4})\b.*(?:a-?level|predicted|achieved)/i) ||
    text.match(/(?:a-?level|predicted|achieved)[^.\n]{0,30}\b((?:A\*|[A-C]){3,4})\b/i);
  const toeflMatch = text.match(/\btoefl[:\s*-]*(9\d|1[0-1]\d|120)\b/i);
  const ieltsMatch = text.match(/\bielts[:\s*-]*([6-8]\.[05]|9\.0)\b/i);
  const topikMatch = text.match(/\btopik[:\s*-]*(?:level\s*)?([1-6])\b/i);

  if (satMatch) testParts.push(`SAT ${satMatch[1]}`);
  if (actMatch) testParts.push(`ACT ${actMatch[1]}`);
  if (gmatMatch) testParts.push(`GMAT ${gmatMatch[1]}`);
  if (greMatch) testParts.push(`GRE ${greMatch[1]}`);
  if (lsatMatch) testParts.push(`LSAT ${lsatMatch[1]}`);
  if (ibMatch) testParts.push(`IB ${ibMatch[1]}/45`);
  if (alevelMatch) testParts.push(`A-Level ${alevelMatch[1].toUpperCase()}`);
  if (toeflMatch) testParts.push(`TOEFL ${toeflMatch[1]}`);
  if (ieltsMatch) testParts.push(`IELTS ${ieltsMatch[1]}`);
  if (topikMatch) testParts.push(`TOPIK ${topikMatch[1]}`);

  if (testParts.length > 0) {
    specs.testScore = testParts.slice(0, 2).join(" · ");
  } else if (/test[- ]?optional/i.test(text)) {
    specs.testScore = "Test-Optional";
  }

  // 3. AP / IB coursework
  const apCount = text.match(/\b(\d{1,2})\s*ap(?:s|\s+classes|\s+courses|\s+exams)\b/i);
  if (apCount && Number(apCount[1]) >= 2 && Number(apCount[1]) <= 24) {
    specs.apIb = `${apCount[1]} APs`;
  } else if (ibMatch) {
    specs.apIb = `IB ${ibMatch[1]}/45`;
  } else if (/ib diploma/i.test(text)) {
    specs.apIb = "IB Diploma";
  }

  // 4. Scholarship / Financial Aid
  const grantMatch = text.match(/(\$[1-9]\d{1,2}(?:,\d{3})+|\$\d{2,3}k)\s*(?:grant|scholarship|aid|merit|fellowship|per year|\/yr|total)?/i);
  if (/full[- ]?ride/i.test(text)) {
    specs.scholarship = "Full Ride";
  } else if (/full[- ]?tuition/i.test(text)) {
    specs.scholarship = "Full Tuition";
  } else if (/\bgks\b|kgsp|global korea scholarship/i.test(text)) {
    specs.scholarship = "GKS 장학금";
  } else if (/full(?:y)? funded|funding|stipend/i.test(text) && sub === "gradadmissions") {
    specs.scholarship = "Fully Funded";
  } else if (grantMatch) {
    specs.scholarship = `${grantMatch[1]} Aid/Grant`;
  }

  // 5. Extracurriculars & Awards (up to 4 concise clean bullets)
  const lines = text.split(/\r?\n/);
  let inEcSection = false;
  const ecs: string[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^[*#\s>_•-]*(?:extracurriculars?|activities|awards?(?:\/honors?)?|honors?|research|work experience)/i.test(line) && line.length < 90) {
      inEcSection = true;
      continue;
    }
    if (
      inEcSection &&
      /^[*#\s>_•-]*(?:decisions?|acceptances?|accepted|waitlist|reject|essays?|letters? of rec|lor|reflection|additional|demographics?|schools?)/i.test(
        line
      )
    ) {
      inEcSection = false;
      continue;
    }
    if (inEcSection && ecs.length < 4) {
      if (/^(?:[-*•]|\d+[.)])\s+/.test(line)) {
        const cleaned = cleanText(line.replace(/^(?:[-*•]|\d+[.)])\s+/, "")).slice(0, 72);
        if (cleaned.length >= 8 && !/^n\/a$/i.test(cleaned)) {
          ecs.push(cleaned);
        }
      }
    }
  }
  if (ecs.length > 0) {
    specs.extracurriculars = ecs;
  }

  // 6. Track / Demographics badge
  if (sub === "transfertotop25") specs.demographics = "Transfer";
  else if (sub === "intltousa") specs.demographics = "International";
  else if (sub === "studyinkorea") specs.demographics = "Study in Korea";
  else if (sub === "mba") specs.demographics = "MBA";
  else if (sub === "gradadmissions") specs.demographics = "Graduate / PhD";
  else if (sub === "lawschooladmissions") specs.demographics = "Law (JD)";
  else if (sub === "6thform" || sub === "uniuk") specs.demographics = "UK / UCAS";
  else if (sub === "ontariouniversities") specs.demographics = "Canada";
  else if (/international\s+(?:student|applicant)/i.test(text)) specs.demographics = "International";

  return specs;
}

function extractReview(text: string): string | undefined {
  const lines = text.split(/\r?\n/);

  // 1. Prefer explicit Reflection / Final Thoughts / Advice / Decision Reason sections
  let capturing = false;
  const captured: string[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (capturing && captured.join(" ").length > 140) break;
      continue;
    }
    if (
      /^[*#\s>_•-]*(?:reflection|final thoughts?|takeaways?|advice|conclusion|why i chose|decision explanation|additional info(?:rmation)?)/i.test(
        line
      ) &&
      line.length < 100
    ) {
      capturing = true;
      const afterColon = line.split(/[:\-–—]/).slice(1).join(":").trim();
      if (afterColon.length > 25) captured.push(afterColon);
      continue;
    }
    if (
      capturing &&
      /^[*#\s>_•-]*(?:demographics?|stats?|academics?|extracurriculars?|awards?|decisions?|acceptances?|rejections?|waitlists?)/i.test(
        line
      )
    ) {
      break;
    }
    if (capturing) {
      captured.push(line);
      if (captured.join(" ").length >= 380) break;
    }
  }

  if (captured.length > 0) {
    const cleaned = cleanText(captured.join(" ")).slice(0, 380);
    if (cleaned.length >= 35) return cleaned;
  }

  // 2. Fallback: find a meaningful sentence/paragraph explaining the choice (skip decision lists!)
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => cleanText(p))
    .filter(
      (p) =>
        p.length >= 45 &&
        p.length <= 700 &&
        !(
          (p.match(/\b(?:accepted|rejected|waitlisted|deferred)\b/gi) || []).length >= 3
        )
    );

  const choicePara = paragraphs.find((p) =>
    /(?:chose|decided|committed|dream school|financial aid|scholarship|program|campus|fit|culture|research|grateful|happy with|advice|overall|couldn't be happier)/i.test(
      p
    ) && !/^(?:demographics|hooks|intended major|sat|act|gpa|accepted|rejected|waitlisted)/i.test(p)
  );

  if (choicePara) {
    return choicePara.slice(0, 360);
  }

  return undefined;
}

function deriveReasonTags(text: string, specs: CrossAdmitSpecs): string[] {
  const tags: string[] = [];
  if (specs.scholarship || /scholarship|financial aid|tuition|cheaper|grant|funded|cost/i.test(text)) {
    tags.push("장학·학비");
  }
  if (/research|lab|professor|phd|faculty|curriculum|major|program/i.test(text)) {
    tags.push("전공·연구");
  }
  if (/career|job|internship|recruiting|placement|startup|wall street|tech|co-op/i.test(text)) {
    tags.push("취업·커리어");
  }
  if (/location|city|weather|campus|vibe|culture|community|close to home/i.test(text)) {
    tags.push("캠퍼스·입지");
  }
  if (/prestige|ranking|brand|dream school|network|alumni/i.test(text)) {
    tags.push("명성·네트워크");
  }
  if (tags.length === 0) tags.push("공개 아카이브 실측");
  return tags.slice(0, 3);
}

function detectAdmissionType(text: string, subreddit: string): string {
  const sub = subreddit.toLowerCase();
  if (sub === "mba") return /round\s*1|\br1\b/i.test(text) ? "MBA R1" : "MBA";
  if (sub === "transfertotop25") return "Transfer";
  if (sub === "gradadmissions") return /phd/i.test(text) ? "PhD" : "MS/Grad";
  if (sub === "lawschooladmissions") return "JD / Law";
  if (sub === "6thform" || sub === "uniuk") return "UCAS";
  if (sub === "studyinkorea") return /gks|kgsp/i.test(text) ? "GKS / Int'l" : "Int'l Track";
  if (/\bed\b|early decision/i.test(text)) return "ED / RD";
  if (/\brea\b|\bscea\b|\bea\b|early action/i.test(text)) return "EA / RD";
  return "RD / Regular";
}

interface RawPost {
  id: string;
  authorHash: string;
  title: string;
  body: string;
  createdUtc: number;
  subreddit: string;
}

interface ParsedDecision {
  admittedSlugs: string[];
  registeredSlug: string;
  major: string;
  year: number;
  specs: CrossAdmitSpecs;
  review?: string;
  reasonTags: string[];
  admissionType: string;
}

function parseDecisionPost(post: RawPost): ParsedDecision | null {
  const fullText = `${post.title}\n${post.body}`;
  const lines = fullText.split(/\r?\n/);

  let inAcceptedSection = false;
  const acceptedLines: string[] = [];
  const committedCandidates: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^[*#\s>_•-]*(?:accept(?:ances|ed)|offers?|admits?|admitted)/i.test(line) && line.length < 180) {
      inAcceptedSection = true;
      acceptedLines.push(line);
      if (/(committed|attending|enrolled|going to|final choice|matriculating|firm choice|firmed)/i.test(line)) {
        committedCandidates.push(line);
      }
      continue;
    }
    if (
      inAcceptedSection &&
      /^[*#\s>_•-]*(?:waitlist|defer|reject|denied|additional info|reflection|conclusion|extracurricular|award|essay|interview|stats)/i.test(
        line
      )
    ) {
      inAcceptedSection = false;
      if (/(committed|attending|enrolled|going to|final choice|matriculating|firm choice|firmed)/i.test(line)) {
        committedCandidates.push(line);
      }
      continue;
    }

    if (inAcceptedSection) {
      acceptedLines.push(line);
    }

    if (
      /(committed|attending|enrolled|final choice|going to|matriculating|decided on|chose to attend|deposited at|firm choice|firmed|will be attending|choosing\s+\w+\s+over)/i.test(
        line
      )
    ) {
      committedCandidates.push(line);
    }
  }

  const admittedSet = new Set<string>(matchSchoolsInText(acceptedLines.join("\n")));

  if (admittedSet.size < 2) {
    const inlineAcc = fullText.match(
      /(?:accepted|admitted|got into|offers? from)\s*(?:to|at|into|:)?\s+([^\n.]{5,260})/i
    );
    if (inlineAcc) {
      matchSchoolsInText(inlineAcc[1]).forEach((s) => admittedSet.add(s));
    }
  }

  // Also check explicit "X over Y" patterns (e.g., "Choosing Stanford over Harvard and MIT")
  const overMatch = fullText.match(
    /(?:chose|choosing|picked|picking|committed to|going to|attending)\s+([^.,;\n]{2,45})\s+over\s+([^.\n]{2,120})/i
  );
  let registeredSlug: string | null = null;
  if (overMatch) {
    const chosen = matchSchoolsInText(overMatch[1]);
    const others = matchSchoolsInText(overMatch[2]);
    if (chosen.length === 1 && others.length >= 1) {
      registeredSlug = chosen[0];
      admittedSet.add(chosen[0]);
      others.forEach((s) => admittedSet.add(s));
    }
  }

  if (!registeredSlug) {
    for (const cLine of committedCandidates) {
      const beforePat = cLine.match(
        /([^.,;!\n]{2,55})\s*[\(\[\-–—:]\s*(?:committed|attending|enrolled|matriculating|going|deposited|firm)/i
      );
      if (beforePat) {
        const m = matchSchoolsInText(beforePat[1]);
        if (m.length === 1) {
          registeredSlug = m[0];
          admittedSet.add(registeredSlug);
          break;
        }
      }
      const afterPat = cLine.match(
        /(?:committed to|will be attending|attending|enrolled at|going to|matriculating at|decided on|chose to attend|deposited at|final choice|firm choice|firmed)[:\s-]+([^.,;!\n]{2,55})/i
      );
      if (afterPat) {
        const m = matchSchoolsInText(afterPat[1]);
        if (m.length >= 1) {
          registeredSlug = m[0];
          admittedSet.add(registeredSlug);
          break;
        }
      }
      const allInLine = matchSchoolsInText(cLine);
      if (allInLine.length === 1) {
        registeredSlug = allInLine[0];
        admittedSet.add(registeredSlug);
        break;
      }
    }
  }

  if (!registeredSlug) return null;
  const admittedSlugs = Array.from(admittedSet).slice(0, 12);
  if (admittedSlugs.length < 2 || !admittedSlugs.includes(registeredSlug)) return null;

  const year = post.createdUtc ? new Date(post.createdUtc * 1000).getFullYear() : 2026;
  const specs = extractSpecs(fullText, post.subreddit);
  const review = extractReview(fullText);
  const reasonTags = deriveReasonTags(review || fullText, specs);

  return {
    admittedSlugs,
    registeredSlug,
    major: extractMajor(fullText, post.subreddit),
    year: Math.min(2027, Math.max(2019, year)),
    specs,
    review,
    reasonTags,
    admissionType: detectAdmissionType(fullText, post.subreddit),
  };
}

/**
 * Also parse rich single-school admitted posts with real specs + review for /admissions DB
 */
function parseRichSingleAdmission(post: RawPost): {
  slug: string;
  major: string;
  year: number;
  specs: CrossAdmitSpecs;
  review: string;
  admissionType: string;
} | null {
  const sub = post.subreddit.toLowerCase();
  if (!["collegeresults", "studyinkorea", "transfertotop25", "intltousa"].includes(sub)) {
    return null;
  }
  const fullText = `${post.title}\n${post.body}`;
  const specs = extractSpecs(fullText, post.subreddit);
  if (!specs.gpa && !specs.testScore) return null;
  const review = extractReview(fullText);
  if (!review || review.length < 45) return null;

  // Find explicitly committed/accepted school
  const committed = fullText.match(
    /(?:committed to|attending|enrolled at|accepted (?:to|at|into)|admitted (?:to|at|into))[:\s-]+([^.,;!\n]{2,55})/i
  );
  if (!committed) return null;
  const matched = matchSchoolsInText(committed[1]);
  if (matched.length === 0) return null;

  const year = post.createdUtc ? new Date(post.createdUtc * 1000).getFullYear() : 2026;
  return {
    slug: matched[0],
    major: extractMajor(fullText, post.subreddit),
    year: Math.min(2027, Math.max(2019, year)),
    specs,
    review,
    admissionType: detectAdmissionType(fullText, post.subreddit),
  };
}

async function fetchArcticShiftWindow(
  subreddit: string,
  after?: number,
  before?: number,
  limit = 100
): Promise<RawPost[]> {
  const params = new URLSearchParams({
    subreddit,
    limit: String(limit),
    sort: "desc",
  });
  if (after) params.set("after", String(after));
  if (before) params.set("before", String(before));

  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?${params.toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "CrossAdmitResearchBot/2.0",
        Accept: "application/json",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<{
        id: string;
        author?: string;
        title?: string;
        selftext?: string;
        created_utc?: number;
        subreddit?: string;
      }>;
    };
    return (json.data || [])
      .filter((p) => p.id && p.selftext && p.selftext.length > 60 && p.selftext !== "[deleted]" && p.selftext !== "[removed]")
      .map((p) => ({
        id: p.id,
        authorHash:
          p.author && p.author !== "[deleted]"
            ? crypto.createHash("sha256").update(p.author).digest("hex").slice(0, 10)
            : p.id,
        title: p.title || "",
        body: p.selftext || "",
        createdUtc: p.created_utc || 0,
        subreddit: p.subreddit || subreddit,
      }));
  } catch {
    clearTimeout(timer);
    return [];
  }
}

interface LegacyRecordRaw {
  legacyId: number;
  year: number;
  admissionType: string;
  likes: number;
  schools: Array<{ name: string; major: string; status: string }>;
  testScore?: string;
  gpa?: string;
  skills?: string;
  review?: string;
}

function enrichLegacyCrossAdmits(
  dataDir: string,
  submissions: CrossAdmitSubmission[]
): number {
  const legacyPath = path.join(dataDir, "legacy-records.json");
  if (!fs.existsSync(legacyPath)) return 0;

  const legacyList: LegacyRecordRaw[] = JSON.parse(fs.readFileSync(legacyPath, "utf-8"));
  const legacyById = new Map(legacyList.map((r) => [`legacy-ca-${r.legacyId}`, r]));

  let enriched = 0;
  for (const sub of submissions) {
    const legacy = legacyById.get(sub.id);
    if (!legacy) continue;

    const specs: CrossAdmitSpecs = { ...(sub.specs || {}) };
    const cleanScore = (legacy.testScore || "").trim();
    const cleanGpa = (legacy.gpa || "").trim();
    const cleanSkills = (legacy.skills || "").trim();
    const cleanRev = cleanText(legacy.review || "");

    if (cleanScore && cleanScore.length >= 3 && !/^\d{1,2}$/.test(cleanScore) && cleanScore !== "-") {
      specs.testScore = cleanScore.slice(0, 60);
    }
    if (cleanGpa && cleanGpa.length >= 3 && !/^\d{3,}$/.test(cleanGpa) && cleanGpa !== "-") {
      specs.gpa = cleanGpa.slice(0, 40);
    }
    if (cleanSkills && cleanSkills.length >= 4 && !/^\d+$/.test(cleanSkills) && cleanSkills !== "-") {
      specs.extracurriculars = cleanSkills
        .split(/[,/\n]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
        .slice(0, 4);
    }
    const grantMatch = cleanRev.match(/(\$[1-9]\d{1,2}(?:,\d{3})+)\s*(?:grant|scholarship)?/i);
    if (grantMatch && !specs.scholarship) {
      specs.scholarship = `${grantMatch[1]} Grant`;
    }

    if (Object.keys(specs).length > 0) {
      sub.specs = specs;
    }
    if (cleanRev && cleanRev.length >= 12) {
      sub.review = cleanRev.slice(0, 360);
      sub.quote = cleanRev.slice(0, 220);
      sub.reasonTags = deriveReasonTags(cleanRev, specs);
    }
    if (legacy.admissionType && legacy.admissionType !== "-") {
      sub.admissionType = legacy.admissionType;
    }
    enriched++;
  }
  return enriched;
}

async function runPool<T>(tasks: Array<() => Promise<T>>, concurrency: number): Promise<T[]> {
  const results: T[] = [];
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const current = idx++;
      results[current] = await tasks[current]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker()));
  return results;
}

async function main() {
  const dataDir = path.join(process.cwd(), "data");
  const unisPath = path.join(dataDir, "universities.json");
  const caPath = path.join(dataDir, "crossadmit.json");
  const admPath = path.join(dataDir, "all-admissions.json");

  const universities: UniversityProfile[] = JSON.parse(fs.readFileSync(unisPath, "utf-8"));
  const uniBySlug = new Map(universities.map((u) => [u.slug, u]));
  const existingCa: CrossAdmitSubmission[] = fs.existsSync(caPath)
    ? JSON.parse(fs.readFileSync(caPath, "utf-8"))
    : [];
  const existingAdm: AdmissionRecord[] = fs.existsSync(admPath)
    ? JSON.parse(fs.readFileSync(admPath, "utf-8"))
    : [];

  const springDeep = process.argv.includes("--spring-deep");
  const wave2 = process.argv.includes("--wave2");
  const globalMega = process.argv.includes("--global-mega");
  const mega = process.argv.includes("--mega");
  const backfill = springDeep || wave2 || globalMega || mega || process.argv.includes("--backfill");
  const refresh = process.argv.includes("--refresh");

  const baseCa = refresh ? existingCa.filter((e) => e.source !== "public-archive") : existingCa;
  const baseAdm = refresh ? existingAdm.filter((e) => !e.id.startsWith("pub-adm-")) : existingAdm;

  // Step A: Enrich legacy crossadmit.com records with real specs & reviews
  const legacyEnriched = enrichLegacyCrossAdmits(dataDir, baseCa);
  console.log(`[Legacy Enrich] Enriched ${legacyEnriched} legacy cross-admit records with specs & reviews.`);

  const existingHashes = new Set(baseCa.map((e) => e.sourceHash).filter(Boolean));
  const existingAdmIds = new Set(baseAdm.map((e) => e.id));
  const seenPostIds = new Set<string>();
  const rawPosts: RawPost[] = [];

  // Time windows covering 2019–2026
  const windows: Array<{ label: string; after: number; before: number }> = globalMega
    ? [
        { label: "2026 H1", after: Date.UTC(2026, 0, 1) / 1000, before: Date.UTC(2026, 5, 30) / 1000 },
        { label: "2025 H2", after: Date.UTC(2025, 6, 1) / 1000, before: Date.UTC(2025, 11, 31) / 1000 },
        { label: "2025 H1", after: Date.UTC(2025, 0, 1) / 1000, before: Date.UTC(2025, 5, 30) / 1000 },
        { label: "2024 H2", after: Date.UTC(2024, 6, 1) / 1000, before: Date.UTC(2024, 11, 31) / 1000 },
        { label: "2024 H1", after: Date.UTC(2024, 0, 1) / 1000, before: Date.UTC(2024, 5, 30) / 1000 },
        { label: "2023 Full", after: Date.UTC(2023, 0, 1) / 1000, before: Date.UTC(2023, 11, 31) / 1000 },
        { label: "2022 Full", after: Date.UTC(2022, 0, 1) / 1000, before: Date.UTC(2022, 11, 31) / 1000 },
      ]
    : wave2
    ? [
        { label: "2026 H2", after: Date.UTC(2026, 5, 1) / 1000, before: Date.UTC(2026, 11, 31) / 1000 },
        { label: "2026 Winter ED/EA", after: Date.UTC(2025, 11, 1) / 1000, before: Date.UTC(2026, 2, 1) / 1000 },
        { label: "2025 H2", after: Date.UTC(2025, 5, 1) / 1000, before: Date.UTC(2025, 11, 1) / 1000 },
        { label: "2025 Winter ED/EA", after: Date.UTC(2024, 11, 1) / 1000, before: Date.UTC(2025, 2, 1) / 1000 },
        { label: "2024 H2", after: Date.UTC(2024, 5, 1) / 1000, before: Date.UTC(2024, 11, 1) / 1000 },
        { label: "2024 Winter ED/EA", after: Date.UTC(2023, 11, 1) / 1000, before: Date.UTC(2024, 2, 1) / 1000 },
        { label: "2023 H2", after: Date.UTC(2023, 5, 1) / 1000, before: Date.UTC(2023, 11, 1) / 1000 },
        { label: "2022 H2", after: Date.UTC(2022, 5, 1) / 1000, before: Date.UTC(2022, 11, 31) / 1000 },
      ]
    : springDeep
    ? [
        { label: "2026 Spring Peak", after: Date.UTC(2026, 2, 1) / 1000, before: Date.UTC(2026, 5, 30) / 1000 },
        { label: "2025 Spring Peak", after: Date.UTC(2025, 2, 1) / 1000, before: Date.UTC(2025, 5, 30) / 1000 },
        { label: "2024 Spring Peak", after: Date.UTC(2024, 2, 1) / 1000, before: Date.UTC(2024, 5, 30) / 1000 },
        { label: "2023 Spring Peak", after: Date.UTC(2023, 2, 1) / 1000, before: Date.UTC(2023, 5, 30) / 1000 },
        { label: "2022 Spring Peak", after: Date.UTC(2022, 2, 1) / 1000, before: Date.UTC(2022, 5, 30) / 1000 },
        { label: "2021 Spring Peak", after: Date.UTC(2021, 2, 1) / 1000, before: Date.UTC(2021, 5, 30) / 1000 },
        { label: "2020 Spring Peak", after: Date.UTC(2020, 2, 1) / 1000, before: Date.UTC(2020, 5, 30) / 1000 },
      ]
    : mega
    ? [
        { label: "2026 H1-H2", after: Date.UTC(2026, 0, 1) / 1000, before: Date.UTC(2026, 11, 31) / 1000 },
        { label: "2025 H2", after: Date.UTC(2025, 6, 1) / 1000, before: Date.UTC(2025, 11, 31) / 1000 },
        { label: "2025 H1", after: Date.UTC(2025, 0, 1) / 1000, before: Date.UTC(2025, 5, 30) / 1000 },
        { label: "2024 H2", after: Date.UTC(2024, 6, 1) / 1000, before: Date.UTC(2024, 11, 31) / 1000 },
        { label: "2024 H1", after: Date.UTC(2024, 0, 1) / 1000, before: Date.UTC(2024, 5, 30) / 1000 },
        { label: "2023 H2", after: Date.UTC(2023, 6, 1) / 1000, before: Date.UTC(2023, 11, 31) / 1000 },
        { label: "2023 H1", after: Date.UTC(2023, 0, 1) / 1000, before: Date.UTC(2023, 5, 30) / 1000 },
        { label: "2022 H1-H2", after: Date.UTC(2022, 0, 1) / 1000, before: Date.UTC(2022, 11, 31) / 1000 },
        { label: "2021 H1-H2", after: Date.UTC(2021, 0, 1) / 1000, before: Date.UTC(2021, 11, 31) / 1000 },
        { label: "2019-2020", after: Date.UTC(2019, 0, 1) / 1000, before: Date.UTC(2020, 11, 31) / 1000 },
      ]
    : backfill
      ? [
          { label: "2026", after: Date.UTC(2026, 0, 1) / 1000, before: Date.UTC(2026, 11, 31) / 1000 },
          { label: "2025", after: Date.UTC(2025, 0, 1) / 1000, before: Date.UTC(2025, 11, 31) / 1000 },
          { label: "2024", after: Date.UTC(2024, 0, 1) / 1000, before: Date.UTC(2024, 11, 31) / 1000 },
          { label: "2023", after: Date.UTC(2023, 0, 1) / 1000, before: Date.UTC(2023, 11, 31) / 1000 },
        ]
      : [{ label: "Latest", after: Date.UTC(2025, 6, 1) / 1000, before: Date.UTC(2026, 11, 31) / 1000 }];

  const subreddits = globalMega
    ? [
        // US Expanded Top 85 & LACs + Grad + MBA + Law + Transfer
        { name: "collegeresults", pagesPerWindow: 6, maxWindows: 6 },
        { name: "TransferToTop25", pagesPerWindow: 4, maxWindows: 5 },
        { name: "gradadmissions", pagesPerWindow: 5, maxWindows: 6 },
        { name: "MBA", pagesPerWindow: 4, maxWindows: 5 },
        { name: "lawschooladmissions", pagesPerWindow: 4, maxWindows: 5 },
        { name: "IntltoUSA", pagesPerWindow: 4, maxWindows: 5 },
        // UK & Continental Europe
        { name: "UniUK", pagesPerWindow: 4, maxWindows: 5 },
        { name: "6thForm", pagesPerWindow: 4, maxWindows: 5 },
        { name: "StudyInEurope", pagesPerWindow: 4, maxWindows: 6 },
        { name: "studying_in_germany", pagesPerWindow: 4, maxWindows: 6 },
        { name: "StudyInTheNetherlands", pagesPerWindow: 4, maxWindows: 6 },
        { name: "masters", pagesPerWindow: 4, maxWindows: 6 },
        { name: "ETH", pagesPerWindow: 3, maxWindows: 5 },
        { name: "TUDelft", pagesPerWindow: 3, maxWindows: 5 },
        // India (IIT / BITS / NIT / IIM / DU)
        { name: "Btechtards", pagesPerWindow: 5, maxWindows: 6 },
        { name: "Indian_Academia", pagesPerWindow: 5, maxWindows: 6 },
        { name: "CATpreparation", pagesPerWindow: 4, maxWindows: 6 },
        // Canada & Australia / NZ
        { name: "CanadaUniversities", pagesPerWindow: 4, maxWindows: 5 },
        { name: "OntarioUniversities", pagesPerWindow: 4, maxWindows: 5 },
        { name: "unimelb", pagesPerWindow: 3, maxWindows: 5 },
        { name: "usyd", pagesPerWindow: 3, maxWindows: 5 },
        { name: "unsw", pagesPerWindow: 3, maxWindows: 5 },
        // Japan / SEA / Study Abroad / Korea
        { name: "StudyInJapan", pagesPerWindow: 3, maxWindows: 6 },
        { name: "StudyAbroad", pagesPerWindow: 4, maxWindows: 6 },
        { name: "SGExams", pagesPerWindow: 4, maxWindows: 5 },
        { name: "StudyInKorea", pagesPerWindow: 3, maxWindows: 6 },
      ]
    : wave2
    ? [
        { name: "collegeresults", pagesPerWindow: 6, maxWindows: 8 },
        { name: "TransferToTop25", pagesPerWindow: 4, maxWindows: 7 },
        { name: "CollegeTransfer", pagesPerWindow: 3, maxWindows: 6 },
        { name: "TransferStudents", pagesPerWindow: 3, maxWindows: 6 },
        { name: "gradadmissions", pagesPerWindow: 4, maxWindows: 7 },
        { name: "UniUK", pagesPerWindow: 4, maxWindows: 7 },
        { name: "6thForm", pagesPerWindow: 4, maxWindows: 7 },
        { name: "CanadaUniversities", pagesPerWindow: 4, maxWindows: 7 },
        { name: "OntarioUniversities", pagesPerWindow: 4, maxWindows: 7 },
        { name: "SGExams", pagesPerWindow: 3, maxWindows: 6 },
        { name: "StudyInKorea", pagesPerWindow: 4, maxWindows: 8 },
        { name: "ApplyingToCollege", pagesPerWindow: 4, maxWindows: 6 },
        { name: "MBA", pagesPerWindow: 4, maxWindows: 7 },
        { name: "lawschooladmissions", pagesPerWindow: 4, maxWindows: 7 },
        { name: "premed", pagesPerWindow: 3, maxWindows: 6 },
      ]
    : springDeep
    ? [
        { name: "collegeresults", pagesPerWindow: 12, maxWindows: 7 },
        { name: "TransferToTop25", pagesPerWindow: 6, maxWindows: 6 },
        { name: "IntltoUSA", pagesPerWindow: 5, maxWindows: 6 },
        { name: "MBA", pagesPerWindow: 5, maxWindows: 6 },
        { name: "lawschooladmissions", pagesPerWindow: 5, maxWindows: 5 },
      ]
    : mega
    ? [
        { name: "collegeresults", pagesPerWindow: 6, maxWindows: 10 },
        { name: "TransferToTop25", pagesPerWindow: 3, maxWindows: 8 },
        { name: "IntltoUSA", pagesPerWindow: 3, maxWindows: 8 },
        { name: "gradadmissions", pagesPerWindow: 3, maxWindows: 7 },
        { name: "MBA", pagesPerWindow: 3, maxWindows: 8 },
        { name: "lawschooladmissions", pagesPerWindow: 3, maxWindows: 7 },
        { name: "6thForm", pagesPerWindow: 2, maxWindows: 6 },
        { name: "OntarioUniversities", pagesPerWindow: 2, maxWindows: 6 },
        { name: "StudyInKorea", pagesPerWindow: 2, maxWindows: 8 },
        { name: "ApplyingToCollege", pagesPerWindow: 2, maxWindows: 5 },
      ]
    : [{ name: "collegeresults", pagesPerWindow: 4, maxWindows: 4 }];

  const fetchTasks: Array<() => Promise<void>> = [];

  for (const sub of subreddits) {
    const subWindows = windows.slice(0, sub.maxWindows);
    for (const win of subWindows) {
      fetchTasks.push(async () => {
        let cursor = win.before;
        let winCount = 0;
        for (let p = 1; p <= sub.pagesPerWindow; p++) {
          const batch = await fetchArcticShiftWindow(sub.name, win.after, cursor, 100);
          if (batch.length === 0) break;
          for (const item of batch) {
            if (!seenPostIds.has(item.id)) {
              seenPostIds.add(item.id);
              rawPosts.push(item);
              winCount++;
            }
          }
          const oldest = batch[batch.length - 1]?.createdUtc;
          if (!oldest || oldest >= cursor || oldest <= win.after) break;
          cursor = oldest - 1;
        }
        if (winCount > 0) {
          console.log(`[ArcticShift] r/${sub.name} (${win.label}): +${winCount} posts`);
        }
      });
    }
  }

  console.log(`Starting ${fetchTasks.length} Arctic Shift archive fetch tasks (concurrency=4)...`);
  await runPool(fetchTasks, 4);

  let parsedCrossCount = 0;
  let addedCrossCount = 0;
  let withSpecsCount = 0;
  let withReviewCount = 0;
  let addedAdmCount = 0;
  const pairCounter = new Map<string, number>();

  for (const post of rawPosts) {
    const parsed = parseDecisionPost(post);
    if (parsed) {
      parsedCrossCount++;

      const hash = crypto
        .createHash("sha256")
        .update(
          `arctic:${post.authorHash}:${parsed.year}:${parsed.registeredSlug}:${[...parsed.admittedSlugs].sort().join(",")}`
        )
        .digest("hex")
        .slice(0, 16);

      if (existingHashes.has(hash)) continue;
      existingHashes.add(hash);

      const regUni = uniBySlug.get(parsed.registeredSlug);
      if (!regUni) continue;

      const admittedNames: string[] = [];
      const admittedSlugs: string[] = [];
      const admittedMajors: Record<string, string> = {};

      for (const s of parsed.admittedSlugs) {
        const u = uniBySlug.get(s);
        if (!u) continue;
        admittedSlugs.push(u.slug);
        admittedNames.push(u.name.ko);
        admittedMajors[u.name.ko] = parsed.major;
      }

      if (admittedSlugs.length < 2) continue;

      const hasSpecs = Boolean(
        parsed.specs.gpa ||
          parsed.specs.testScore ||
          parsed.specs.apIb ||
          parsed.specs.scholarship ||
          (parsed.specs.extracurriculars && parsed.specs.extracurriculars.length > 0)
      );
      if (hasSpecs) withSpecsCount++;
      if (parsed.review) withReviewCount++;

      for (const s of admittedSlugs) {
        if (s === regUni.slug) continue;
        const key = [regUni.shortName, uniBySlug.get(s)!.shortName].sort().join(" vs ");
        pairCounter.set(key, (pairCounter.get(key) || 0) + 1);
      }

      const createdIso = post.createdUtc
        ? new Date(post.createdUtc * 1000).toISOString()
        : new Date().toISOString();

      const quoteText = parsed.review
        ? parsed.review.slice(0, 220)
        : [
            parsed.specs.gpa ? `GPA ${parsed.specs.gpa}` : "",
            parsed.specs.testScore || "",
            parsed.specs.scholarship || "",
          ]
            .filter(Boolean)
            .join(" · ") || `${parsed.year} 공개 입시 아카이브(r/${post.subreddit}) 복수합격 선택 기록`;

      baseCa.unshift({
        id: `pub-${hash}`,
        admittedUniversities: admittedNames,
        registeredUniversity: regUni.name.ko,
        admittedSlugs,
        registeredSlug: regUni.slug,
        admittedMajors,
        registeredMajor: parsed.major,
        reasonTags: parsed.reasonTags,
        quote: quoteText,
        review: parsed.review,
        specs: hasSpecs ? parsed.specs : undefined,
        admissionType: parsed.admissionType,
        subreddit: `r/${post.subreddit}`,
        verified: false,
        year: parsed.year,
        source: "public-archive",
        sourceHash: hash,
        createdAt: createdIso,
      });
      addedCrossCount++;

      // Sync to all-admissions.json as a rich AdmissionRecord too!
      const admId = `pub-adm-${hash}`;
      if (!existingAdmIds.has(admId)) {
        existingAdmIds.add(admId);
        const testType = parsed.specs.testScore
          ? parsed.specs.testScore.split(" ")[0]
          : undefined;
        baseAdm.unshift({
          id: admId,
          university: regUni.name.ko,
          universityEn: regUni.name.en,
          universitySlug: regUni.slug,
          major: parsed.major,
          year: parsed.year,
          admissionType: parsed.admissionType,
          status: "등록",
          createdAt: createdIso,
          source: "web",
          username: `archive_${hash.slice(0, 6)}`,
          alsoAdmitted: admittedNames.filter((n) => n !== regUni.name.ko),
          testScores: parsed.specs.testScore
            ? { type: testType || "Test", score: parsed.specs.testScore }
            : undefined,
          gpa: parsed.specs.gpa || parsed.specs.apIb
            ? {
                unweighted: parsed.specs.gpa,
                ap: parsed.specs.apIb ? [parsed.specs.apIb] : undefined,
              }
            : undefined,
          specialSkills: [
            ...(parsed.specs.scholarship ? [`🏆 ${parsed.specs.scholarship}`] : []),
            ...(parsed.specs.extracurriculars || []),
          ].slice(0, 5),
          review: parsed.review || quoteText,
          likes: 0,
          comments: [],
        });
        addedAdmCount++;
      }
      continue;
    }

    // Also harvest rich single-school spec+review posts into /admissions DB (capped cleanly)
    if (addedAdmCount < 4500) {
      const single = parseRichSingleAdmission(post);
      if (single) {
        const regUni = uniBySlug.get(single.slug);
        if (!regUni) continue;
        const sHash = crypto
          .createHash("sha256")
          .update(`arctic-single:${post.authorHash}:${single.year}:${single.slug}`)
          .digest("hex")
          .slice(0, 16);
        const admId = `pub-adm-s-${sHash}`;
        if (existingAdmIds.has(admId)) continue;
        existingAdmIds.add(admId);
        const createdIso = post.createdUtc
          ? new Date(post.createdUtc * 1000).toISOString()
          : new Date().toISOString();
        const testType = single.specs.testScore
          ? single.specs.testScore.split(" ")[0]
          : undefined;
        baseAdm.unshift({
          id: admId,
          university: regUni.name.ko,
          universityEn: regUni.name.en,
          universitySlug: regUni.slug,
          major: single.major,
          year: single.year,
          admissionType: single.admissionType,
          status: "합격",
          createdAt: createdIso,
          source: "web",
          username: `archive_${sHash.slice(0, 6)}`,
          testScores: single.specs.testScore
            ? { type: testType || "Test", score: single.specs.testScore }
            : undefined,
          gpa: single.specs.gpa || single.specs.apIb
            ? {
                unweighted: single.specs.gpa,
                ap: single.specs.apIb ? [single.specs.apIb] : undefined,
              }
            : undefined,
          specialSkills: [
            ...(single.specs.scholarship ? [`🏆 ${single.specs.scholarship}`] : []),
            ...(single.specs.extracurriculars || []),
          ].slice(0, 5),
          review: single.review,
          likes: 0,
          comments: [],
        });
        addedAdmCount++;
      }
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2), "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2), "utf-8");

  const totalCaWithSpecs = baseCa.filter((c) => c.specs && Object.keys(c.specs).length > 0).length;
  const totalCaWithReview = baseCa.filter((c) => c.review && c.review.length >= 20).length;
  const totalAdmWithSpecs = baseAdm.filter((a) => a.testScores?.score || a.gpa?.unweighted).length;
  const totalAdmWithReview = baseAdm.filter((a) => a.review && a.review.length >= 20).length;

  const topPairs = Array.from(pairCounter.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([k, v]) => `  - ${k}: +${v} records`);

  console.log(`\n=== MEGA HARVEST SUMMARY ===`);
  console.log(`Total public posts scanned: ${rawPosts.length}`);
  console.log(`Valid multi-offer decisions extracted: ${parsedCrossCount}`);
  console.log(`Unique cross-admit records merged: ${addedCrossCount} (with specs: ${withSpecsCount}, with review: ${withReviewCount})`);
  console.log(`Admissions DB records added: ${addedAdmCount}`);
  console.log(`--- FINAL TOTALS ---`);
  console.log(`data/crossadmit.json: ${baseCa.length} total (with specs: ${totalCaWithSpecs}, with review: ${totalCaWithReview})`);
  console.log(`data/all-admissions.json: ${baseAdm.length} total (with specs: ${totalAdmWithSpecs}, with review: ${totalAdmWithReview})`);
  if (topPairs.length > 0) {
    console.log("\nTop REAL global pairs harvested:\n" + topPairs.join("\n"));
  }
}

main().catch((err) => {
  console.error("[MegaHarvest] Fatal:", err);
  process.exit(1);
});
