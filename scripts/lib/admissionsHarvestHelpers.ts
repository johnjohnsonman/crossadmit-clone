import type { UniversityProfile, CrossAdmitSpecs } from "../../lib/types";

function escapeRx(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildMegaAliasIndex(unis: UniversityProfile[]): Map<string, RegExp[]> {
  const manual: Record<string, string[]> = {
    harvard: ["\\bharvard\\b", "\\bhbs\\b", "\\bhls\\b", "\\bhms\\b", "\\bhsdm\\b"],
    stanford: ["\\bstanford\\b", "\\bgsb\\b", "stanford law"],
    mit: ["\\bmit\\b", "massachusetts institute of technology", "mit sloan"],
    yale: ["\\byale\\b", "yale som", "\\byls\\b"],
    princeton: ["\\bprinceton\\b"],
    columbia: ["columbia university", "columbia college", "columbia seas", "\\bcbs\\b", "\\bcls\\b", "\\bcolumbia\\b"],
    upenn: ["\\bupenn\\b", "\\bpenn\\b", "university of pennsylvania", "\\bwharton\\b", "penn carey", "perelman"],
    cornell: ["\\bcornell\\b", "weill cornell", "cornell tech", "cornell johnson"],
    brown: ["brown university", "\\bbrown\\b"],
    dartmouth: ["\\bdartmouth\\b", "\\btuck\\b", "geisel"],
    caltech: ["\\bcaltech\\b", "california institute of technology"],
    uchicago: ["\\buchicago\\b", "university of chicago", "chicago booth", "pritzker"],
    "uc-berkeley": ["uc berkeley", "\\bucb\\b", "\\bberkeley\\b", "\\bhaas\\b", "berkeley law"],
    ucla: ["\\bucla\\b", "uc los angeles", "david geffen"],
    "uc-sf": ["\\bucsf\\b", "uc san francisco"],
    usc: ["\\busc\\b", "university of southern california", "usc marshall", "usc viterbi", "keck"],
    cmu: ["\\bcmu\\b", "carnegie mellon", "tepper"],
    duke: ["\\bduke\\b", "\\bfuqua\\b", "duke law"],
    northwestern: ["\\bnorthwestern\\b", "\\bkellogg\\b", "feinberg"],
    jhu: ["johns hopkins", "\\bjhu\\b", "\\bhopkins\\b"],
    nyu: ["\\bnyu\\b", "new york university", "nyu stern", "nyu law", "grossman", "courant", "tandon"],
    umich: ["\\bumich\\b", "university of michigan", "michigan ross", "michigan law"],
    gatech: ["georgia tech", "\\bgatech\\b", "georgia institute of technology"],
    ucsd: ["\\bucsd\\b", "uc san diego"],
    uiuc: ["\\buiuc\\b", "university of illinois urbana", "urbana-champaign"],
    "ut-austin": ["ut austin", "university of texas at austin", "mccombs", "texas law"],
    uw: ["university of washington", "uw seattle"],
    bu: ["boston university", "\\bbu\\b"],
    purdue: ["\\bpurdue\\b"],
    uva: ["\\buva\\b", "university of virginia", "\\bdarden\\b", "uva law"],
    rice: ["rice university", "\\brice\\b"],
    vanderbilt: ["\\bvanderbilt\\b", "\\bvandy\\b"],
    washu: ["\\bwashu\\b", "washington university in st\\.? louis", "wash u"],
    "notre-dame": ["notre dame"],
    emory: ["emory university", "\\bemory\\b", "goizueta"],
    georgetown: ["\\bgeorgetown\\b", "\\bgulc\\b", "mcdonough"],
    unc: ["unc chapel hill", "university of north carolina", "\\bunc\\b", "kenan-flagler"],
    uci: ["uc irvine", "\\buci\\b"],
    ucsb: ["uc santa barbara", "\\bucsb\\b"],
    "uc-davis": ["uc davis", "\\bucd\\b"],
    ucsc: ["uc santa cruz", "\\bucsc\\b"],
    ucr: ["uc riverside", "\\bucr\\b"],
    ufl: ["university of florida", "\\bufl\\b"],
    "uw-madison": ["uw madison", "university of wisconsin"],
    "ohio-state": ["ohio state", "\\bosu\\b"],
    "penn-state": ["penn state", "\\bpsu\\b"],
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
    lehigh: ["\\blehigh\\b"],
    tulane: ["\\btulane\\b"],
    umiami: ["university of miami", "\\bumiami\\b"],
    "texas-am": ["texas a&m", "\\btamu\\b"],
    ncsu: ["nc state", "north carolina state"],
    rutgers: ["\\brutgers\\b"],
    "stony-brook": ["stony brook", "\\bsbu\\b"],
    "umass-amherst": ["umass amherst", "\\bumass\\b"],
    indiana: ["indiana university", "iu kelley"],
    msu: ["michigan state"],
    asu: ["arizona state", "\\basu\\b"],
    "cu-boulder": ["cu boulder", "colorado boulder"],
    gwu: ["george washington", "\\bgwu\\b"],
    syracuse: ["\\bsyracuse\\b"],
    fordham: ["\\bfordham\\b"],
    babson: ["\\bbabson\\b"],
    "ut-dallas": ["ut dallas", "\\butd\\b"],
    williams: ["williams college"],
    amherst: ["amherst college"],
    swarthmore: ["\\bswarthmore\\b"],
    pomona: ["pomona college"],
    wellesley: ["\\bwellesley\\b"],
    "harvey-mudd": ["harvey mudd", "\\bhmc\\b"],
    bowdoin: ["\\bbowdoin\\b"],
    cmc: ["claremont mckenna", "\\bcmc\\b"],
    middlebury: ["\\bmiddlebury\\b"],
    carleton: ["carleton college"],
    grinnell: ["\\bgrinnell\\b"],
    haverford: ["\\bhaverford\\b"],
    vassar: ["\\bvassar\\b"],
    colgate: ["\\bcolgate\\b"],
    hamilton: ["hamilton college"],
    barnard: ["\\bbarnard\\b"],
    smith: ["smith college"],
    wesleyan: ["wesleyan university"],
    davidson: ["davidson college"],
    colby: ["colby college"],
    bates: ["bates college"],
    macalester: ["\\bmacalester\\b"],
    oberlin: ["\\boberlin\\b"],
    kenyon: ["kenyon college"],
    reed: ["reed college"],
    // UK
    oxford: ["university of oxford", "\\boxford\\b", "said business"],
    cambridge: ["university of cambridge", "\\bcambridge\\b", "judge business"],
    imperial: ["imperial college london", "\\bimperial\\b"],
    ucl: ["university college london", "\\bucl\\b"],
    lse: ["london school of economics", "\\blse\\b"],
    edinburgh: ["university of edinburgh", "\\bedinburgh\\b"],
    kcl: ["king'?s college london", "\\bkcl\\b"],
    manchester: ["university of manchester", "\\bmanchester\\b"],
    warwick: ["university of warwick", "\\bwarwick\\b"],
    bristol: ["university of bristol", "\\bbristol\\b"],
    durham: ["durham university", "\\bdurham\\b"],
    "st-andrews": ["st\\.? andrews"],
    glasgow: ["university of glasgow", "\\bglasgow\\b"],
    birmingham: ["university of birmingham"],
    leeds: ["university of leeds"],
    sheffield: ["university of sheffield"],
    nottingham: ["university of nottingham"],
    southampton: ["university of southampton"],
    bath: ["university of bath", "\\bbath\\b"],
    exeter: ["university of exeter", "\\bexeter\\b"],
    york: ["university of york"],
    lbs: ["london business school", "\\blbs\\b"],
    // Canada
    utoronto: ["university of toronto", "\\buoft\\b", "\\bu of t\\b", "rotman"],
    ubc: ["university of british columbia", "\\bubc\\b", "sauder"],
    mcgill: ["\\bmcgill\\b"],
    waterloo: ["university of waterloo", "\\buwaterloo\\b", "\\bwaterloo\\b"],
    mcmaster: ["\\bmcmaster\\b", "\\bmac health sci\\b"],
    queens: ["queen'?s university", "smith commerce", "queens commerce"],
    western: ["western university", "western ivey", "\\bivey\\b"],
    alberta: ["university of alberta", "\\bualberta\\b"],
    sfu: ["simon fraser", "\\bsfu\\b"],
    ottawa: ["university of ottawa", "\\buottawa\\b"],
    // Europe
    "eth-zurich": ["eth zurich", "eth zürich", "\\bethz\\b"],
    epfl: ["\\bepfl\\b"],
    tum: ["technical university of munich", "\\btum\\b", "tu munich"],
    rwth: ["rwth aachen", "\\brwth\\b"],
    lmu: ["lmu munich", "ludwig maximilian"],
    "tu-delft": ["tu delft", "\\btudelft\\b"],
    insead: ["\\binsead\\b"],
    "hec-paris": ["hec paris"],
    bocconi: ["\\bbocconi\\b"],
    sorbonne: ["\\bsorbonne\\b"],
    polytechnique: ["ecole polytechnique", "école polytechnique"],
    "sciences-po": ["sciences po"],
    // Asia & Australia
    nus: ["national university of singapore", "\\bnus\\b"],
    "ntu-sg": ["nanyang technological university", "\\bntu\\b"],
    smu: ["singapore management university", "\\bsmu\\b"],
    snu: ["seoul national university", "\\bsnu\\b"],
    yonsei: ["yonsei university", "\\byonsei\\b"],
    korea: ["korea university"],
    kaist: ["\\bkaist\\b"],
    postech: ["\\bpostech\\b"],
    skku: ["sungkyunkwan", "\\bskku\\b"],
    hanyang: ["hanyang university", "\\bhanyang\\b"],
    utokyo: ["university of tokyo", "\\butokyo\\b", "\\btodai\\b"],
    kyoto: ["kyoto university", "\\bkyodai\\b"],
    waseda: ["waseda university", "\\bwaseda\\b"],
    keio: ["keio university", "\\bkeio\\b"],
    osaka: ["osaka university"],
    tohoku: ["tohoku university"],
    sophia: ["sophia university"],
    doshisha: ["doshisha university", "\\bdoshisha\\b"],
    ritsumeikan: ["ritsumeikan university", "\\britsumeikan\\b"],
    tsinghua: ["tsinghua university", "\\btsinghua\\b"],
    peking: ["peking university", "\\bpku\\b"],
    fudan: ["fudan university", "\\bfudan\\b"],
    sjtu: ["shanghai jiao tong", "\\bsjtu\\b"],
    zju: ["zhejiang university", "\\bzju\\b"],
    hku: ["university of hong kong", "\\bhku\\b"],
    cuhk: ["chinese university of hong kong", "\\bcuhk\\b"],
    hkust: ["hong kong university of science", "\\bhkust\\b"],
    cityu: ["city university of hong kong", "\\bcityu\\b"],
    polyu: ["hong kong polytechnic", "\\bpolyu\\b"],
    melbourne: ["university of melbourne", "\\bunimelb\\b"],
    sydney: ["university of sydney", "\\busyd\\b"],
    unsw: ["\\bunsw\\b"],
    anu: ["australian national university", "\\banu\\b"],
    monash: ["monash university", "\\bmonash\\b"],
    uq: ["university of queensland"],
    "iit-bombay": ["iit bombay", "\\biitb\\b"],
    "iit-delhi": ["iit delhi", "\\biitd\\b"],
    "iit-madras": ["iit madras", "\\biitm\\b"],
    "iit-kanpur": ["iit kanpur", "\\biitk\\b"],
    "iit-kharagpur": ["iit kharagpur", "\\biitkgp\\b"],
    "iit-roorkee": ["iit roorkee"],
    "bits-pilani": ["bits pilani"],
  };

  const compiled = new Map<string, RegExp[]>();
  const slugSet = new Set(unis.map((u) => u.slug));

  for (const u of unis) {
    const pats: string[] = [];
    if (manual[u.slug]) pats.push(...manual[u.slug]);
    const en = u.name.en.trim();
    if (en.length >= 10 && !/^the /i.test(en)) {
      pats.push(`\\b${escapeRx(en)}\\b`);
    } else if (en.length >= 14) {
      pats.push(`\\b${escapeRx(en.replace(/^The /i, ""))}\\b`);
    }
    if (pats.length > 0) {
      compiled.set(
        u.slug,
        Array.from(new Set(pats)).map((p) => new RegExp(p, "i"))
      );
    }
  }

  for (const [slug, pats] of Object.entries(manual)) {
    if (!slugSet.has(slug)) continue;
    const prev = compiled.get(slug) || [];
    compiled.set(slug, [...prev, ...pats.map((p) => new RegExp(p, "i"))]);
  }

  return compiled;
}

export function extractAcceptedSegment(title: string, body: string): string {
  const accMatch = body.match(
    /(?:^|\n)\s*[#*\-_>\s]*(?:acceptances?|accepted|admits?|admitted|offers?|offers?\s+received|got\s+into|in\s*:)\s*[:\-\n]/i
  );
  if (accMatch && accMatch.index !== undefined) {
    const afterAcc = body.slice(accMatch.index);
    const stopMatch = afterAcc.slice(12).match(
      /(?:^|\n)\s*[#*\-_>\s]*(?:waitlist(?:s|ed)?|rejections?|rejected|denied|deferred|ghosted|pending|withdrew|withdrawn|additional\s+info|reflection|advice|extracurriculars?|awards?|essays?|demographics?|hooks?)\s*[:\-\n]/i
    );
    const acceptedChunk =
      stopMatch && stopMatch.index !== undefined
        ? afterAcc.slice(0, stopMatch.index + 12)
        : afterAcc.slice(0, 1400);

    const commitLines = body
      .split(/\r?\n/)
      .filter((ln) =>
        /(?:committed|attending|enrolled|deposited|matriculating|final\s+(?:choice|decision)|going\s+to|firm\s+choice|firmed|chose\s+)/i.test(
          ln
        )
      )
      .slice(0, 6)
      .join("\n");

    return `${title}\n${acceptedChunk}\n${commitLines}`;
  }

  const lines = body.split(/\r?\n/).filter((ln) => {
    const trimmed = ln.trim();
    if (!trimmed) return false;
    if (/^(?:rejected|rejection|denied|waitlisted|waitlist|deferred|wl|r)\s*[:\-]/i.test(trimmed)) return false;
    if (/\b(?:rejected from|denied from|waitlisted at|deferred from|got rejected|took an L)\b/i.test(trimmed)) return false;
    if (/\((?:rejected|denied|waitlist(?:ed)?|deferred|wl|r)\)/i.test(trimmed)) return false;
    return true;
  });

  return `${title}\n${lines.join("\n")}`;
}

export function extractSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpaMatch =
    text.match(/(?:uw\s*gpa|unweighted\s*gpa|cgpa|gpa|sgpa)\s*[:=\-]?\s*([234]\.\d{1,2}(?:\s*\/\s*(?:4\.?0?|5\.?0?|10\.?0?))?)/i) ||
    text.match(/\b([34]\.\d{2})\s*(?:uw|unweighted|gpa|cgpa)\b/i) ||
    text.match(/\b(9\d(?:\.\d)?%)\s*(?:avg|average|top\s*6)\b/i);
  if (gpaMatch) specs.gpa = gpaMatch[1].trim();

  const tests: string[] = [];
  const patterns: Array<[RegExp, string]> = [
    [/\blsat\b\s*[:=\-]?\s*(1[4-8]\d)\b/i, "LSAT"],
    [/\bmcat\b\s*[:=\-]?\s*(5[0-2]\d)\b/i, "MCAT"],
    [/\bdat\b\s*[:=\-]?\s*(2[0-9]|1[89])\b/i, "DAT"],
    [/\bgmat\b\s*[:=\-]?\s*([67]\d{2}|[567]\d5)\b/i, "GMAT"],
    [/\bgre\b\s*[:=\-]?\s*(3[0-4]\d)\b/i, "GRE"],
    [/\bsat\b\s*[:=\-]?\s*(1[2-6]\d{2})\b/i, "SAT"],
    [/\bact\b\s*[:=\-]?\s*(2[6-9]|3[0-6])\b/i, "ACT"],
    [/\bib\b\s*[:=\-]?\s*(3[4-9]|4[0-5])\s*(?:\/\s*45)?\b/i, "IB"],
    [/\b(A\*A\*A\*?A?)\b/, "A-Level"],
    [/\b([789]\d(?:\.\d)?\s*rp)\b/i, "RP"],
    [/\btoefl\b\s*[:=\-]?\s*(9\d|1[0-2]\d)\b/i, "TOEFL"],
    [/\bielts\b\s*[:=\-]?\s*([6789]\.[05])\b/i, "IELTS"],
  ];
  for (const [rx, label] of patterns) {
    const m = text.match(rx);
    if (m) tests.push(label === "A-Level" ? `A-Level ${m[1]}` : label === "RP" ? m[1].toUpperCase() : `${label} ${m[1]}`);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" · ");

  const sch = text.match(
    /(\$\d{2,3},?\d{3}(?:\s*\/\s*yr)?(?:\s*(?:scholarship|aid|grant|fellowship|merit))?|full[- ]ride|full[- ]tuition|full[- ]scholarship|half[- ]tuition|merit\s*(?:aid|scholarship)|mext|gks|csc scholarship)/i
  );
  if (sch) specs.scholarship = sch[1].trim();
  return specs;
}

const MAJOR_MAP: Array<[RegExp, string]> = [
  [/\b(?:computer science|cs\b|eecs|software eng|machine learning|ai\b|data science|mscs)\b/i, "Computer Science"],
  [/\b(?:electrical|ece|mechanical|civil|chemical|aerospace|biomedical|industrial)\s+eng/i, "Engineering"],
  [/\b(?:mba|finance|business|economics|econ\b|accounting|management|consulting|commerce)\b/i, "Business & Economics"],
  [/\b(?:medicine|medical|pre-?med|md\/phd|md\b|mbbs|dental|predental|biology|biochem|neuroscience|public health|health sci)\b/i, "Medicine & Bio"],
  [/\b(?:law\b|jd\b|llm\b|llb\b|ppe\b|political science|international relations|public policy)\b/i, "Law & Policy"],
  [/\b(?:physics|mathematics|math\b|maths\b|statistics|chemistry)\b/i, "Natural Sciences"],
  [/\b(?:psychology|sociology|english|literature|history|philosophy|linguistics)\b/i, "Humanities & Social Sciences"],
  [/\b(?:architecture|design|film|music|fine arts|media|journalism)\b/i, "Arts & Architecture"],
];

export function detectMajor(text: string, subreddit: string): string {
  const sub = subreddit.toLowerCase();
  if (sub === "lawschooladmissions") return "Law (JD)";
  if (sub === "mba" || sub === "catpreparation") return "MBA";
  if (sub === "premed" || sub === "mdphd") return "Medicine (MD)";
  if (sub === "predental") return "Dentistry (DDS/DMD)";
  if (sub === "mscs") return "MS Computer Science";
  for (const [rx, label] of MAJOR_MAP) {
    if (rx.test(text)) return label;
  }
  return "General Studies";
}

export function detectAdmissionType(text: string, subreddit: string): string {
  const sub = subreddit.toLowerCase();
  if (sub === "lawschooladmissions") return "JD";
  if (sub === "mba" || sub === "catpreparation") return "MBA";
  if (sub === "premed" || sub === "mdphd") return "MD";
  if (sub === "predental") return "DDS";
  if (sub === "transfertotop25" || sub === "transferstudents") return "Transfer";
  if (sub === "mscs" || sub === "gradadmissions" || sub === "phd") {
    return /\bphd\b/i.test(text) ? "PhD" : "Graduate";
  }
  if (sub === "6thform" || sub === "uniuk") return "UCAS";
  if (sub === "ontariouniversities" || sub === "canadauniversities") return "OUAC / CA";
  if (sub === "sgexams" || sub === "nus") return "SG Direct";
  if (sub === "questbridge") return "QuestBridge";
  if (/\bED\s*2\b|early decision 2/i.test(text)) return "ED2";
  if (/\bED\b|early decision/i.test(text)) return "ED";
  if (/\bREA\b|\bSCEA\b/i.test(text)) return "REA";
  if (/\bEA\b|early action/i.test(text)) return "EA";
  return "RD";
}
