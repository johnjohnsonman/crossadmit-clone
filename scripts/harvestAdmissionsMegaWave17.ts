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
 * Wave 17 — Deep Cursor-Paginated Real Admissions & Cross-Admit Harvester (Prefix g17- / g17-adm-)
 * - Section-aware parser: excludes Rejections / Waitlists / Deferred sections so ONLY real Acceptances are extracted.
 * - Covers all 1,037 universities in data/universities.json.
 * - Strictly ZERO Orbi data, strictly ZERO synthetic data.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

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
    ucla: ["\\bucla\\b", "uc los angeles", "anderson", "david geffen"],
    "uc-sf": ["\\bucsf\\b", "uc san francisco"],
    usc: ["\\busc\\b", "university of southern california", "usc marshall", "usc viterbi", "keck"],
    cmu: ["\\bcmu\\b", "carnegie mellon", "tepper"],
    duke: ["\\bduke\\b", "\\bfuqua\\b", "duke law"],
    northwestern: ["\\bnorthwestern\\b", "\\bkellogg\\b", "pritzker law", "feinberg"],
    jhu: ["johns hopkins", "\\bjhu\\b", "\\bhopkins\\b"],
    nyu: ["\\bnyu\\b", "new york university", "nyu stern", "nyu law", "grossman", "courant", "tandon"],
    umich: ["\\bumich\\b", "university of michigan", "michigan ross", "michigan law"],
    gatech: ["georgia tech", "\\bgatech\\b", "georgia institute of technology"],
    ucsd: ["\\bucsd\\b", "uc san diego"],
    uiuc: ["\\buiuc\\b", "university of illinois urbana", "urbana-champaign"],
    "ut-austin": ["ut austin", "university of texas at austin", "mccombs", "texas law"],
    uw: ["university of washington", "uw seattle", "foster"],
    bu: ["boston university", "\\bbu\\b"],
    purdue: ["\\bpurdue\\b"],
    uva: ["\\buva\\b", "university of virginia", "\\bdarden\\b", "uva law"],
    rice: ["rice university", "\\brice\\b"],
    vanderbilt: ["\\bvanderbilt\\b", "\\bvandy\\b"],
    washu: ["\\bwashu\\b", "washington university in st\\.? louis", "wash u", "olin"],
    "notre-dame": ["notre dame", "mendoza"],
    emory: ["emory university", "\\bemory\\b", "goizueta"],
    georgetown: ["\\bgeorgetown\\b", "\\bgulc\\b", "mcdonough"],
    unc: ["unc chapel hill", "university of north carolina", "\\bunc\\b", "kenan-flagler"],
    uci: ["uc irvine", "\\buci\\b"],
    ucsb: ["uc santa barbara", "\\bucsb\\b"],
    "uc-davis": ["uc davis", "\\bucd\\b"],
    ucsc: ["uc santa cruz", "\\bucsc\\b"],
    ucr: ["uc riverside", "\\bucr\\b"],
    ufl: ["university of florida", "\\bufl\\b", "\\buf\\b"],
    "uw-madison": ["uw madison", "university of wisconsin"],
    "ohio-state": ["ohio state", "\\bosu\\b"],
    "penn-state": ["penn state", "\\bpsu\\b"],
    umd: ["university of maryland", "\\bumd\\b"],
    umn: ["university of minnesota", "\\bumn\\b"],
    vt: ["virginia tech"],
    pitt: ["university of pittsburgh", "\\bpitt\\b"],
    rochester: ["university of rochester", "simon business"],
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
    oxford: ["university of oxford", "\\boxford\\b", "\\boxbridge\\b", "said business"],
    cambridge: ["university of cambridge", "\\bcambridge\\b", "judge business"],
    imperial: ["imperial college london", "\\bimperial\\b"],
    ucl: ["university college london", "\\bucl\\b"],
    lse: ["london school of economics", "\\blse\\b"],
    edinburgh: ["university of edinburgh", "\\bedinburgh\\b"],
    kcl: ["king'?s college london", "\\bkcl\\b"],
    manchester: ["university of manchester"],
    warwick: ["university of warwick", "\\bwarwick\\b"],
    bristol: ["university of bristol", "\\bbristol\\b"],
    durham: ["durham university", "\\bdurham\\b"],
    "st-andrews": ["st\\.? andrews"],
    glasgow: ["university of glasgow"],
    birmingham: ["university of birmingham"],
    leeds: ["university of leeds"],
    sheffield: ["university of sheffield"],
    nottingham: ["university of nottingham"],
    southampton: ["university of southampton"],
    bath: ["university of bath"],
    exeter: ["university of exeter"],
    york: ["university of york"],
    lbs: ["london business school", "\\blbs\\b"],
    // Canada
    utoronto: ["university of toronto", "\\buoft\\b", "\\bu of t\\b", "rotman"],
    ubc: ["university of british columbia", "\\bubc\\b", "sauder"],
    mcgill: ["\\bmcgill\\b"],
    waterloo: ["university of waterloo", "\\buwaterloo\\b", "\\bwaterloo\\b"],
    mcmaster: ["\\bmcmaster\\b"],
    queens: ["queen'?s university", "smith commerce"],
    western: ["western university", "western ivey", "\\bivey\\b"],
    alberta: ["university of alberta", "\\bualberta\\b"],
    sfu: ["simon fraser", "\\bsfu\\b"],
    ottawa: ["university of ottawa", "\\buottawa\\b"],
    carleton_ca: ["carleton university"],
    // Europe
    "eth-zurich": ["eth zurich", "eth zürich", "\\bethz\\b"],
    epfl: ["\\bepfl\\b"],
    tum: ["technical university of munich", "\\btum\\b", "tu munich"],
    rwth: ["rwth aachen", "\\brwth\\b"],
    lmu: ["lmu munich", "ludwig maximilian"],
    "tu-delft": ["tu delft", "\\btudelft\\b"],
    uva_nl: ["university of amsterdam"],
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
    utokyo: ["university of tokyo", "\\butokyo\\b", "\\btodai\\b"],
    kyoto: ["kyoto university", "\\bkyodai\\b"],
    waseda: ["waseda university", "\\bwaseda\\b"],
    keio: ["keio university", "\\bkeio\\b"],
    osaka: ["osaka university"],
    tohoku: ["tohoku university"],
    tsinghua: ["tsinghua university", "\\btsinghua\\b"],
    peking: ["peking university", "\\bpku\\b"],
    fudan: ["fudan university", "\\bfudan\\b"],
    sjtu: ["shanghai jiao tong", "\\bsjtu\\b"],
    zju: ["zhejiang university", "\\bzju\\b"],
    hku: ["university of hong kong", "\\bhku\\b"],
    cuhk: ["chinese university of hong kong", "\\bcuhk\\b"],
    hkust: ["hong kong university of science", "\\bhkust\\b"],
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

/**
 * Strips Rejections / Waitlists / Deferred / Ghosted / Pending sections from structured
 * admissions posts so we ONLY match universities the applicant was actually accepted to!
 */
export function extractAcceptedSegment(title: string, body: string): string {
  // Check if the body has explicit Acceptances + Waitlist/Rejection headings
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

    // Also keep any line mentioning committed / attending / enrolled / deposited / matriculating
    const commitLines = body
      .split(/\r?\n/)
      .filter((ln) =>
        /(?:committed|attending|enrolled|deposited|matriculating|final\s+(?:choice|decision)|going\s+to|firm\s+choice|chose\s+)/i.test(
          ln
        )
      )
      .slice(0, 6)
      .join("\n");

    return `${title}\n${acceptedChunk}\n${commitLines}`;
  }

  // Fallback: remove lines explicitly marked rejected/waitlisted/denied/WL/R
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
    text.match(/\b([34]\.\d{2})\s*(?:uw|unweighted|gpa|cgpa)\b/i);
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
    [/\btoefl\b\s*[:=\-]?\s*(9\d|1[0-2]\d)\b/i, "TOEFL"],
    [/\bielts\b\s*[:=\-]?\s*([6789]\.[05])\b/i, "IELTS"],
  ];
  for (const [rx, label] of patterns) {
    const m = text.match(rx);
    if (m) tests.push(label === "A-Level" ? `A-Level ${m[1]}` : `${label} ${m[1]}`);
    if (tests.length >= 2) break;
  }
  if (tests.length > 0) specs.testScore = tests.join(" · ");

  const sch = text.match(
    /(\$\d{2,3},?\d{3}(?:\s*\/\s*yr)?(?:\s*(?:scholarship|aid|grant|fellowship|merit))?|full[- ]ride|full[- ]tuition|full[- ]scholarship|half[- ]tuition|merit\s*(?:aid|scholarship)|mext|gks|csc scholarship|\${3,4}\+?)/i
  );
  if (sch) specs.scholarship = sch[1].trim();
  return specs;
}

const MAJOR_MAP: Array<[RegExp, string]> = [
  [/\b(?:computer science|cs\b|eecs|software eng|machine learning|ai\b|data science|mscs)\b/i, "Computer Science"],
  [/\b(?:electrical|ece|mechanical|civil|chemical|aerospace|biomedical|industrial)\s+eng/i, "Engineering"],
  [/\b(?:mba|finance|business|economics|econ\b|accounting|management|consulting|ib\b)\b/i, "Business & Economics"],
  [/\b(?:medicine|medical|pre-?med|md\/phd|md\b|mbbs|dental|predental|biology|biochem|neuroscience|public health)\b/i, "Medicine & Bio"],
  [/\b(?:law\b|jd\b|llm\b|political science|international relations|public policy)\b/i, "Law & Policy"],
  [/\b(?:physics|mathematics|math\b|statistics|chemistry)\b/i, "Natural Sciences"],
  [/\b(?:psychology|sociology|english|literature|history|philosophy|linguistics)\b/i, "Humanities & Social Sciences"],
  [/\b(?:architecture|design|film|music|fine arts|media|journalism)\b/i, "Arts & Architecture"],
];

export function detectMajor(text: string, subreddit: string): string {
  const sub = subreddit.toLowerCase();
  if (sub === "lawschooladmissions") return "Law (JD)";
  if (sub === "mba") return "MBA";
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
  if (sub === "mba") return "MBA";
  if (sub === "premed" || sub === "mdphd") return "MD";
  if (sub === "predental") return "DDS";
  if (sub === "transfertotop25" || sub === "transferstudents") return "Transfer";
  if (sub === "mscs" || sub === "gradadmissions" || sub === "phd") {
    return /\bphd\b/i.test(text) ? "PhD" : "Graduate";
  }
  if (sub === "questbridge") return "QuestBridge";
  if (/\bED\s*2\b|early decision 2/i.test(text)) return "ED2";
  if (/\bED\b|early decision/i.test(text)) return "ED";
  if (/\bREA\b|\bSCEA\b/i.test(text)) return "REA";
  if (/\bEA\b|early action/i.test(text)) return "EA";
  return "RD";
}

interface TargetStream {
  subreddit: string;
  title?: string;
  maxPages: number;
  afterIso: string;
  beforeIso?: string;
}

const STREAMS: TargetStream[] = [
  // 1. r/collegeresults — deep walk across 2020-2026
  { subreddit: "collegeresults", maxPages: 32, afterIso: "2020-01-01", beforeIso: "2026-06-01" },
  // 2. r/TransferToTop25 — deep walk across 2021-2026
  { subreddit: "TransferToTop25", maxPages: 14, afterIso: "2021-01-01", beforeIso: "2026-06-01" },
  // 3. r/lawschooladmissions — cycle recaps & decisions
  { subreddit: "lawschooladmissions", title: "recap", maxPages: 18, afterIso: "2020-01-01" },
  { subreddit: "lawschooladmissions", title: "help me decide", maxPages: 8, afterIso: "2020-01-01" },
  { subreddit: "lawschooladmissions", title: "committed", maxPages: 5, afterIso: "2020-01-01" },
  { subreddit: "lawschooladmissions", title: "deposited", maxPages: 5, afterIso: "2020-01-01" },
  // 4. r/MBA — admits, decisions & scholarships
  { subreddit: "MBA", title: "deciding", maxPages: 6, afterIso: "2020-01-01" },
  { subreddit: "MBA", title: "admitted", maxPages: 8, afterIso: "2021-01-01" },
  { subreddit: "MBA", title: "committed", maxPages: 4, afterIso: "2020-01-01" },
  { subreddit: "MBA", title: "recap", maxPages: 5, afterIso: "2020-01-01" },
  // 5. r/gradadmissions — acceptances & decisions
  { subreddit: "gradadmissions", title: "accepted", maxPages: 16, afterIso: "2021-01-01" },
  { subreddit: "gradadmissions", title: "admitted", maxPages: 10, afterIso: "2021-01-01" },
  { subreddit: "gradadmissions", title: "deciding", maxPages: 6, afterIso: "2021-01-01" },
  { subreddit: "gradadmissions", title: "committed", maxPages: 5, afterIso: "2021-01-01" },
  // 6. r/MSCS
  { subreddit: "MSCS", title: "admit", maxPages: 10, afterIso: "2022-01-01" },
  { subreddit: "MSCS", title: "deciding", maxPages: 5, afterIso: "2022-01-01" },
  // 7. r/premed, r/predental, r/mdphd
  { subreddit: "premed", title: "sankey", maxPages: 10, afterIso: "2021-01-01" },
  { subreddit: "premed", title: "cycle", maxPages: 8, afterIso: "2021-01-01" },
  { subreddit: "predental", title: "accepted", maxPages: 6, afterIso: "2021-01-01" },
  { subreddit: "mdphd", title: "cycle", maxPages: 4, afterIso: "2020-01-01" },
  // 8. r/ApplyingToCollege, r/TransferStudents, r/IntltoUSA, r/QuestBridge
  { subreddit: "ApplyingToCollege", title: "committed", maxPages: 8, afterIso: "2021-01-01" },
  { subreddit: "ApplyingToCollege", title: "help me decide", maxPages: 10, afterIso: "2021-01-01" },
  { subreddit: "TransferStudents", title: "accepted", maxPages: 8, afterIso: "2021-01-01" },
  { subreddit: "TransferStudents", title: "committed", maxPages: 6, afterIso: "2021-01-01" },
  { subreddit: "IntltoUSA", title: "results", maxPages: 6, afterIso: "2021-01-01" },
  { subreddit: "IntltoUSA", title: "accepted", maxPages: 6, afterIso: "2021-01-01" },
  { subreddit: "QuestBridge", title: "matched", maxPages: 6, afterIso: "2021-01-01" },
];

async function fetchStream(stream: TargetStream): Promise<any[]> {
  const afterTs = Math.floor(new Date(stream.afterIso).getTime() / 1000);
  let beforeTs = stream.beforeIso
    ? Math.floor(new Date(stream.beforeIso).getTime() / 1000)
    : Math.floor(Date.now() / 1000);

  const collected: any[] = [];
  for (let page = 0; page < stream.maxPages; page++) {
    const params = new URLSearchParams({
      subreddit: stream.subreddit,
      after: String(afterTs),
      before: String(beforeTs),
      limit: "100",
      sort: "desc",
    });
    if (stream.title) params.set("title", stream.title);

    const url = `https://arctic-shift.photon-reddit.com/api/posts/search?${params.toString()}`;
    let data: any[] = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitMegaWave17/1.0" },
          signal: AbortSignal.timeout(16000),
        });
        if (res.status === 429) {
          await sleep(2500);
          continue;
        }
        if (!res.ok) break;
        const json = await res.json();
        data = Array.isArray(json?.data) ? json.data : [];
        break;
      } catch {
        await sleep(800);
      }
    }

    if (data.length === 0) break;
    collected.push(...data);

    const minTs = Math.min(...data.map((d) => Number(d.created_utc || beforeTs)));
    if (!Number.isFinite(minTs) || minTs >= beforeTs) break;
    beforeTs = minTs - 1;
    if (data.length < 85 || beforeTs <= afterTs) break;
    await sleep(180);
  }
  return collected;
}

async function main() {
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const caPath = path.join(process.cwd(), "data", "crossadmit.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf-8"));
  const baseCa: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const baseAdm: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const compiledMap = buildMegaAliasIndex(unis);

  const existingHashes = new Set<string>(baseCa.map((c) => c.sourceHash).filter(Boolean) as string[]);
  const existingAdmIds = new Set<string>(baseAdm.map((a) => a.id));
  const existingCaKeys = new Set<string>();
  const existingTextKeys = new Set<string>();

  for (const c of baseCa) {
    const k = (c.review || c.quote || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (k.length >= 24) existingTextKeys.add(k);
    if (c.registeredSlug && c.admittedSlugs?.length) {
      existingCaKeys.add(`${c.year}:${c.registeredSlug}:${[...c.admittedSlugs].sort().join(",")}:${k.slice(0, 24)}`);
    }
  }
  for (const a of baseAdm) {
    const k = (a.review || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (k.length >= 24) existingTextKeys.add(k);
  }

  const seenPostIds = new Set<string>();
  const posts: Array<{
    id: string;
    subreddit: string;
    authorHash: string;
    title: string;
    body: string;
    createdUtc: number;
  }> = [];

  for (const stream of STREAMS) {
    const rows = await fetchStream(stream);
    let kept = 0;
    for (const p of rows) {
      if (!p?.id || seenPostIds.has(p.id)) continue;
      seenPostIds.add(p.id);
      const title = cleanTextStr(String(p.title || "")).trim();
      const body = cleanTextStr(String(p.selftext || "")).trim();
      if (!title || body === "[deleted]" || body === "[removed]") continue;
      if (/orbi|오르비/i.test(`${title} ${body}`)) continue;
      const author = String(p.author || p.id);
      const authorHash = crypto.createHash("sha256").update(author).digest("hex").slice(0, 12);
      posts.push({
        id: String(p.id),
        subreddit: String(p.subreddit || stream.subreddit),
        authorHash,
        title,
        body,
        createdUtc: Number(p.created_utc || Math.floor(Date.now() / 1000)),
      });
      kept++;
    }
    console.log(`[Wave 17] r/${stream.subreddit}${stream.title ? ` (${stream.title})` : ""}: +${kept} posts (total=${posts.length})`);
    await sleep(150);
  }

  const admitCue = /\b(?:accepted|admitted|acceptance|acceptances|got in|got into|offer|offers|committed|attending|enrolled|deposited|matriculating|matched|cycle recap|sankey|firm choice|in at)\b/i;
  const choiceRx = /(?:committed to|attending|enrolled at|enrolled in|chose|choosing|decided on|going to|deposited at|matriculating at|will attend|final choice(?: is|:)?|headed to|heading to|matched (?:to|with))\s+([^\n.,;!?]{2,65})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const caBySub: Record<string, number> = {};
  const admBySub: Record<string, number> = {};

  for (const post of posts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 45 || !admitCue.test(full)) continue;

    // Section-aware extraction: ONLY search universities in accepted segment!
    const acceptedText = extractAcceptedSegment(post.title, post.body);

    const matched: string[] = [];
    for (const [slug, rxs] of compiledMap.entries()) {
      if (rxs.some((rx) => rx.test(acceptedText))) {
        matched.push(slug);
      }
      if (matched.length >= 14) break;
    }
    if (matched.length === 0) continue;

    const review = cleanTextStr(
      `${post.title}${post.body ? " — " + post.body.replace(/\s+/g, " ").slice(0, 340) : ""}`
    ).trim();
    const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

    const specs = extractSpecs(full);
    const major = detectMajor(full, post.subreddit);
    const admissionType = detectAdmissionType(full, post.subreddit);
    const year = Math.min(2026, Math.max(2019, new Date(post.createdUtc * 1000).getUTCFullYear()));
    const createdIso = new Date(post.createdUtc * 1000).toISOString();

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
              new RegExp(
                `(${r.source})[^\\n]{0,55}(?:committed|attending|enrolled|deposited|matriculating|final choice|going here|🎉|✅)`,
                "i"
              ).test(acceptedText)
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
          .update(`g17-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);
        const caKey = `${year}:${chosen}:${[...matched].sort().join(",")}:${tKey.slice(0, 24)}`;

        if (!existingHashes.has(hash) && !existingCaKeys.has(caKey)) {
          existingHashes.add(hash);
          existingCaKeys.add(caKey);
          if (tKey.length >= 24) existingTextKeys.add(tKey);

          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `g17-${hash}`,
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

          const admId = `g17-adm-${hash}`;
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
            admBySub[post.subreddit] = (admBySub[post.subreddit] || 0) + 1;
          }
          continue;
        }
      }
    }

    // High-signal admission record (multi-admit without explicit commit OR spec-rich single-admit)
    const primaryUni = uniBySlug.get(matched[0]);
    if (!primaryUni) continue;
    const hasRichSignal = Boolean(specs.gpa || specs.testScore || specs.scholarship || matched.length >= 2);
    if (hasRichSignal) {
      const sHash = crypto
        .createHash("sha256")
        .update(`g17-s:${post.authorHash}:${year}:${matched.slice(0, 3).sort().join(",")}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `g17-adm-s-${sHash}`;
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
            matched.length > 1
              ? matched.slice(1).map((s) => uniBySlug.get(s)!.name.ko)
              : undefined,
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
        admBySub[post.subreddit] = (admBySub[post.subreddit] || 0) + 1;
      }
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");

  console.log(
    JSON.stringify(
      {
        wave: "v17-mega-core",
        postsScanned: posts.length,
        addedCrossAdmit: addedCa,
        addedAdmissions: addedAdm,
        caBySub,
        admBySub,
        finalCrossAdmit: baseCa.length,
        finalAdmissions: baseAdm.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestAdmissionsMegaWave17] Fatal:", err);
  process.exit(1);
});
