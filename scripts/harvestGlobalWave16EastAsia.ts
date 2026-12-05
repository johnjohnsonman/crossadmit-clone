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
 * Wave 16 — East Asia (KR/JP/CN/HK/TW) + Global Deep Harvester (Prefix g16- / g16-adm-)
 * Polite Arctic Shift public Reddit archive harvester matching all 1,037 universities.
 * Strictly ZERO Orbi data.
 */

function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

function escapeRx(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildAliasIndex(unis: UniversityProfile[]) {
  const manual: Record<string, string[]> = {
    // Korea
    snu: ["seoul national university", "\\bsnu\\b", "서울대"],
    yonsei: ["yonsei university", "\\byonsei\\b", "연세대"],
    korea: ["korea university", "\\bku seoul\\b", "고려대"],
    kaist: ["\\bkaist\\b", "카이스트"],
    postech: ["\\bpostech\\b", "pohang university of science"],
    skku: ["sungkyunkwan", "\\bskku\\b"],
    hanyang: ["hanyang university", "\\bhanyang\\b"],
    sogang: ["sogang university", "\\bsogang\\b"],
    ewha: ["ewha womans", "\\bewha\\b"],
    cau: ["chung-ang university", "chung ang university"],
    khu: ["kyung hee university", "kyunghee"],
    hufs: ["hankuk university of foreign studies", "\\bhufs\\b"],
    konkuk: ["konkuk university", "\\bkonkuk\\b"],
    dongguk: ["dongguk university", "\\bdongguk\\b"],
    hongik: ["hongik university", "\\bhongik\\b"],
    gist: ["gwangju institute of science", "\\bgist\\b"],
    unist: ["ulsan national institute of science", "\\bunist\\b"],
    dgist: ["daegu gyeongbuk institute", "\\bdgist\\b"],
    pnu: ["pusan national university", "\\bpnu\\b"],
    knu: ["kyungpook national university"],
    snu_med: [],
    // Japan
    utokyo: ["university of tokyo", "\\butokyo\\b", "\\btodai\\b", "tokyo university", "東京大学"],
    kyoto: ["kyoto university", "\\bkyodai\\b", "京都大学"],
    osaka: ["osaka university", "\\bhandai\\b", "大阪大学"],
    tohoku: ["tohoku university", "東北大学"],
    nagoya: ["nagoya university", "名古屋大学"],
    kyushu: ["kyushu university", "九州大学"],
    hokkaido: ["hokkaido university", "北海道大学"],
    "tokyo-tech": ["tokyo institute of technology", "institute of science tokyo", "\\btitech\\b", "tokyo tech"],
    waseda: ["waseda university", "\\bwaseda\\b", "早稲田"],
    keio: ["keio university", "\\bkeio\\b", "慶應"],
    hitotsubashi: ["hitotsubashi university", "\\bhitotsubashi\\b"],
    sophia: ["sophia university", "jochi university"],
    doshisha: ["doshisha university", "\\bdoshisha\\b"],
    ritsumeikan: ["ritsumeikan university", "\\britsumeikan\\b", "\\bapu\\b"],
    meiji: ["meiji university"],
    aoyama: ["aoyama gakuin"],
    rikkyo: ["rikkyo university"],
    chuo: ["chuo university"],
    hosei: ["hosei university"],
    tsukuba: ["university of tsukuba", "\\btsukuba\\b"],
    kobe: ["kobe university"],
    "icu-japan": ["international christian university", "\\bicu tokyo\\b"],
    // China / HK / TW
    tsinghua: ["tsinghua university", "\\btsinghua\\b", "清华"],
    peking: ["peking university", "\\bpku\\b", "beida", "北大"],
    fudan: ["fudan university", "\\bfudan\\b", "复旦"],
    sjtu: ["shanghai jiao tong", "\\bsjtu\\b"],
    zju: ["zhejiang university", "\\bzju\\b"],
    ustc: ["university of science and technology of china", "\\bustc\\b"],
    nju: ["nanjing university", "\\bnju\\b"],
    renmin: ["renmin university", "\\bruc\\b"],
    whu: ["wuhan university", "\\bwhu\\b"],
    sysu: ["sun yat-sen university", "\\bsysu\\b"],
    hit: ["harbin institute of technology"],
    xjtu: ["xi'an jiaotong", "xian jiaotong"],
    tongji: ["tongji university", "\\btongji\\b"],
    nankai: ["nankai university", "\\bnankai\\b"],
    bnu: ["beijing normal university"],
    beihang: ["beihang university"],
    "nyu-shanghai": ["nyu shanghai"],
    "duke-kunshan": ["duke kunshan", "\\bdku\\b"],
    hku: ["university of hong kong", "\\bhku\\b"],
    cuhk: ["chinese university of hong kong", "\\bcuhk\\b"],
    hkust: ["hong kong university of science", "\\bhkust\\b"],
    cityu: ["city university of hong kong", "\\bcityu\\b"],
    polyu: ["hong kong polytechnic", "\\bpolyu\\b"],
    ntu: ["national taiwan university", "\\bntu taiwan\\b"],
    nthu: ["national tsing hua", "\\bnthu\\b"],
    nycu: ["national yang ming chiao tung", "\\bnycu\\b"],
    ncku: ["national cheng kung", "\\bncku\\b"],
    // Singapore & Global top
    nus: ["national university of singapore", "\\bnus\\b"],
    "ntu-sg": ["nanyang technological university", "\\bntu singapore\\b"],
    smu: ["singapore management university"],
    stanford: ["\\bstanford\\b"],
    harvard: ["\\bharvard\\b", "\\bhbs\\b", "\\bhls\\b"],
    mit: ["\\bmit\\b", "massachusetts institute of technology"],
    yale: ["\\byale\\b"],
    princeton: ["\\bprinceton\\b"],
    columbia: ["columbia university", "\\bcolumbia\\b"],
    upenn: ["upenn", "university of pennsylvania", "\\bwharton\\b"],
    cornell: ["\\bcornell\\b"],
    brown: ["brown university"],
    dartmouth: ["\\bdartmouth\\b"],
    caltech: ["\\bcaltech\\b"],
    uchicago: ["uchicago", "university of chicago"],
    "uc-berkeley": ["uc berkeley", "\\bberkeley\\b", "\\bucb\\b"],
    ucla: ["\\bucla\\b"],
    usc: ["\\busc\\b", "university of southern california"],
    cmu: ["carnegie mellon", "\\bcmu\\b"],
    duke: ["duke university", "\\bduke\\b"],
    northwestern: ["northwestern university", "\\bnorthwestern\\b"],
    jhu: ["johns hopkins", "\\bjhu\\b"],
    nyu: ["\\bnyu\\b", "new york university"],
    umich: ["\\bumich\\b", "university of michigan"],
    gatech: ["georgia tech", "\\bgatech\\b"],
    ucsd: ["\\bucsd\\b", "uc san diego"],
    uiuc: ["\\buiuc\\b", "university of illinois urbana"],
    "ut-austin": ["ut austin", "university of texas at austin"],
    uw: ["university of washington", "uw seattle"],
    oxford: ["university of oxford", "\\boxford\\b"],
    cambridge: ["university of cambridge", "\\bcambridge\\b"],
    imperial: ["imperial college london", "imperial college"],
    ucl: ["university college london", "\\bucl\\b"],
    lse: ["london school of economics", "\\blse\\b"],
    edinburgh: ["university of edinburgh"],
    kcl: ["king's college london", "kings college london", "\\bkcl\\b"],
    manchester: ["university of manchester"],
    warwick: ["university of warwick"],
    utoronto: ["university of toronto", "\\buoft\\b", "\\bu of t\\b"],
    ubc: ["university of british columbia", "\\bubc\\b"],
    mcgill: ["\\bmcgill\\b"],
    waterloo: ["university of waterloo", "\\buwaterloo\\b"],
    "eth-zurich": ["eth zurich", "eth zürich"],
    epfl: ["\\bepfl\\b"],
    tum: ["technical university of munich", "\\btum\\b"],
    melbourne: ["university of melbourne", "\\bunimelb\\b"],
    sydney: ["university of sydney", "\\busyd\\b"],
    unsw: ["\\bunsw\\b"],
    anu: ["australian national university", "\\banu\\b"],
    "iit-bombay": ["iit bombay", "\\biitb\\b"],
    "iit-delhi": ["iit delhi", "\\biitd\\b"],
    "iit-madras": ["iit madras", "\\biitm\\b"],
    "iit-kanpur": ["iit kanpur", "\\biitk\\b"],
  };

  const compiled = new Map<string, RegExp[]>();
  const slugSet = new Set(unis.map((u) => u.slug));

  for (const u of unis) {
    const patterns: string[] = [];
    if (manual[u.slug]) patterns.push(...manual[u.slug]);
    const en = u.name.en.trim();
    if (en.length >= 9 && !/^the /i.test(en)) {
      patterns.push(`\\b${escapeRx(en)}\\b`);
    } else if (en.length >= 12) {
      patterns.push(`\\b${escapeRx(en.replace(/^The /i, ""))}\\b`);
    }
    if (patterns.length > 0) {
      compiled.set(
        u.slug,
        Array.from(new Set(patterns)).map((p) => new RegExp(p, "i"))
      );
    }
  }

  for (const [slug, pats] of Object.entries(manual)) {
    if (!slugSet.has(slug) || pats.length === 0) continue;
    const prev = compiled.get(slug) || [];
    const merged = [...prev, ...pats.map((p) => new RegExp(p, "i"))];
    compiled.set(slug, merged);
  }

  return compiled;
}

const MAJOR_MAP: Array<[RegExp, string]> = [
  [/\b(?:computer science|cs|eecs|software engineering|ai|machine learning|data science)\b/i, "Computer Science"],
  [/\b(?:electrical|ece|mechanical|civil|chemical|aerospace|biomedical|industrial)\s+eng/i, "Engineering"],
  [/\b(?:mba|finance|business|economics|econ|accounting|management|consulting)\b/i, "Business & Economics"],
  [/\b(?:medicine|medical|pre-?med|md|mbbs|biology|biochem|neuroscience|public health)\b/i, "Medicine & Bio"],
  [/\b(?:law|jd|llm|political science|international relations|public policy)\b/i, "Law & Policy"],
  [/\b(?:physics|mathematics|math|statistics|chemistry)\b/i, "Natural Sciences"],
  [/\b(?:psychology|sociology|linguistics|literature|history|philosophy|east asian|japanese|korean|chinese studies)\b/i, "Humanities & Social Sciences"],
  [/\b(?:architecture|design|film|music|fine arts|media|journalism)\b/i, "Arts & Architecture"],
];

function detectMajor(text: string): string {
  for (const [rx, label] of MAJOR_MAP) {
    if (rx.test(text)) return label;
  }
  return "General Studies";
}

function extractSpecs(text: string): CrossAdmitSpecs {
  const specs: CrossAdmitSpecs = {};
  const gpaMatch = text.match(/\b(?:gpa|cgpa)\s*[:=]?\s*([234]\.\d{1,2})\b/i);
  if (gpaMatch) specs.gpa = gpaMatch[1];

  const sat = text.match(/\bsat\s*[:=]?\s*(1[2-6]\d{2})\b/i);
  const act = text.match(/\bact\s*[:=]?\s*(2[5-9]|3[0-6])\b/i);
  const gre = text.match(/\bgre\s*[:=]?\s*(3[0-3]\d)\b/i);
  const gmat = text.match(/\bgmat\s*[:=]?\s*([67]\d{2})\b/i);
  const lsat = text.match(/\blsat\s*[:=]?\s*(1[5-8]\d)\b/i);
  const ib = text.match(/\bib\s*[:=]?\s*(3[5-9]|4[0-5])\s*(?:\/\s*45)?\b/i);
  const jlpt = text.match(/\bjlpt\s*(n[1-3])\b/i);
  const topik = text.match(/\btopik\s*(?:level\s*)?([3-6])\b/i);
  const toefl = text.match(/\btoefl\s*[:=]?\s*(9\d|1[0-2]\d)\b/i);
  const ielts = text.match(/\bielts\s*[:=]?\s*([6789]\.[05])\b/i);

  const scores: string[] = [];
  if (sat) scores.push(`SAT ${sat[1]}`);
  if (act) scores.push(`ACT ${act[1]}`);
  if (gre) scores.push(`GRE ${gre[1]}`);
  if (gmat) scores.push(`GMAT ${gmat[1]}`);
  if (lsat) scores.push(`LSAT ${lsat[1]}`);
  if (ib) scores.push(`IB ${ib[1]}/45`);
  if (jlpt) scores.push(`JLPT ${jlpt[1].toUpperCase()}`);
  if (topik) scores.push(`TOPIK ${topik[1]}`);
  if (toefl) scores.push(`TOEFL ${toefl[1]}`);
  if (ielts) scores.push(`IELTS ${ielts[1]}`);
  if (scores.length > 0) specs.testScore = scores.slice(0, 2).join(" · ");

  const sch = text.match(
    /\b(mext|gks|kgsp|csc scholarship|full[- ]ride|full tuition|full scholarship|\$\d{2,3},?000(?:\s*\/\s*yr)?(?:\s*(?:scholarship|aid|grant|fellowship))?)\b/i
  );
  if (sch) specs.scholarship = sch[1];

  return specs;
}

interface WindowSpec {
  subreddit: string;
  afterIso: string;
  beforeIso: string;
}

const WINDOWS: WindowSpec[] = [
  // East Asia subreddits (multi-year windows)
  { subreddit: "StudyInJapan", afterIso: "2024-01-01", beforeIso: "2025-01-01" },
  { subreddit: "StudyInJapan", afterIso: "2025-01-01", beforeIso: "2026-06-01" },
  { subreddit: "StudyInJapan", afterIso: "2022-01-01", beforeIso: "2024-01-01" },
  { subreddit: "StudyInChina", afterIso: "2022-01-01", beforeIso: "2026-06-01" },
  { subreddit: "living_in_korea", afterIso: "2024-01-01", beforeIso: "2026-06-01" },
  // International & UK/CA/Global fresh decision waves
  { subreddit: "IntltoUSA", afterIso: "2025-03-01", beforeIso: "2025-06-01" },
  { subreddit: "IntltoUSA", afterIso: "2024-03-01", beforeIso: "2024-06-01" },
  { subreddit: "collegeresults", afterIso: "2025-05-01", beforeIso: "2025-09-01" },
  { subreddit: "collegeresults", afterIso: "2025-09-01", beforeIso: "2026-06-01" },
  { subreddit: "gradadmissions", afterIso: "2025-03-15", beforeIso: "2025-05-15" },
  { subreddit: "gradadmissions", afterIso: "2025-05-15", beforeIso: "2026-06-01" },
  { subreddit: "UniUK", afterIso: "2025-01-01", beforeIso: "2025-06-01" },
  { subreddit: "UniUK", afterIso: "2024-01-01", beforeIso: "2024-06-01" },
  { subreddit: "OntarioUniversities", afterIso: "2025-02-01", beforeIso: "2025-06-15" },
  { subreddit: "OntarioUniversities", afterIso: "2024-02-01", beforeIso: "2024-06-15" },
  { subreddit: "TransferStudents", afterIso: "2025-04-01", beforeIso: "2025-07-01" },
  { subreddit: "MBA", afterIso: "2025-03-01", beforeIso: "2025-07-01" },
  { subreddit: "lawschooladmissions", afterIso: "2025-03-01", beforeIso: "2025-06-01" },
  { subreddit: "PhD", afterIso: "2025-02-01", beforeIso: "2025-06-01" },
  { subreddit: "MSCS", afterIso: "2025-02-01", beforeIso: "2025-06-01" },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchArctic(spec: WindowSpec): Promise<any[]> {
  const after = Math.floor(new Date(spec.afterIso).getTime() / 1000);
  const before = Math.floor(new Date(spec.beforeIso).getTime() / 1000);
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
    spec.subreddit
  )}&after=${after}&before=${before}&limit=100&sort=desc`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "CrossAdmitEastAsiaWave16/1.0" },
        signal: AbortSignal.timeout(16000),
      });
      if (res.status === 429 || res.status === 422) {
        if (attempt === 0) {
          await sleep(2000);
          continue;
        }
        return [];
      }
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function main() {
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const caPath = path.join(process.cwd(), "data", "crossadmit.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf-8"));
  const baseCa: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const baseAdm: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const compiledMap = buildAliasIndex(unis);

  const existingHashes = new Set<string>(baseCa.map((c) => c.sourceHash).filter(Boolean) as string[]);
  const existingAdmIds = new Set<string>(baseAdm.map((a) => a.id));
  const existingTextKeys = new Set<string>();
  for (const c of baseCa) {
    const k = (c.review || c.quote || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 60);
    if (k.length >= 24) existingTextKeys.add(k);
  }
  for (const a of baseAdm) {
    const k = (a.review || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 60);
    if (k.length >= 24) existingTextKeys.add(k);
  }

  const rawPosts: Array<{
    id: string;
    subreddit: string;
    authorHash: string;
    title: string;
    body: string;
    createdUtc: number;
  }> = [];
  const seenPostIds = new Set<string>();

  for (const spec of WINDOWS) {
    const posts = await fetchArctic(spec);
    for (const p of posts) {
      if (!p?.id || seenPostIds.has(p.id)) continue;
      seenPostIds.add(p.id);
      const title = cleanTextStr(String(p.title || "")).trim();
      const body = cleanTextStr(String(p.selftext || "")).trim();
      if (!title || body === "[deleted]" || body === "[removed]") continue;
      if (/orbi|오르비/i.test(`${title} ${body}`)) continue;
      const author = String(p.author || p.id);
      const authorHash = crypto.createHash("sha256").update(author).digest("hex").slice(0, 12);
      rawPosts.push({
        id: p.id,
        subreddit: String(p.subreddit || spec.subreddit),
        authorHash,
        title,
        body,
        createdUtc: Number(p.created_utc || Math.floor(Date.now() / 1000)),
      });
    }
    await sleep(300);
  }

  const admitCue = /\b(?:accepted|admitted|got in|got into|offer|offers|committed|attending|enrolled|deposited|matriculating|firm choice|matched|mext|gks|csc)\b/i;
  const choiceRx = /(?:committed to|attending|enrolled at|enrolled in|chose|choosing|decided on|going to|deposited at|matriculating at|firm choice(?: is|:)?|will attend)\s+([^\n.,;!]{2,65})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const caBySub: Record<string, number> = {};
  const admBySub: Record<string, number> = {};

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 40 || !admitCue.test(full)) continue;

    const matched: string[] = [];
    for (const [slug, rxs] of compiledMap.entries()) {
      if (rxs.some((rx) => rx.test(full))) {
        matched.push(slug);
      }
      if (matched.length >= 10) break;
    }
    if (matched.length === 0) continue;

    const review = cleanTextStr(`${post.title}${post.body ? " — " + post.body.replace(/\s+/g, " ").slice(0, 320) : ""}`).trim();
    const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 60);
    if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

    const specs = extractSpecs(full);
    const major = detectMajor(full);
    const year = Math.min(2026, Math.max(2020, new Date(post.createdUtc * 1000).getUTCFullYear()));
    const createdIso = new Date(post.createdUtc * 1000).toISOString();
    const admissionType = /mext/i.test(full)
      ? "MEXT"
      : /gks|kgsp/i.test(full)
      ? "GKS"
      : /csc/i.test(full)
      ? "CSC"
      : /transfer/i.test(post.subreddit)
      ? "Transfer"
      : /mba/i.test(post.subreddit)
      ? "MBA"
      : /law/i.test(post.subreddit)
      ? "JD"
      : /grad|phd/i.test(post.subreddit)
      ? "Graduate"
      : /\bED\b|early decision/i.test(full)
      ? "ED"
      : /\bEA\b|early action/i.test(full)
      ? "EA"
      : "RD";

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
              new RegExp(`(${r.source})[^\\n]{0,45}(?:committed|attending|enrolled|deposited|matriculating|firm choice|🎉|✅)`, "i").test(full)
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
          .update(`g16-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);

        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          if (tKey.length >= 24) existingTextKeys.add(tKey);
          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `g16-${hash}`,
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

          const admId = `g16-adm-${hash}`;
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

    // Single-school high-signal admission record (especially East Asia or spec-rich)
    const primaryUni = uniBySlug.get(matched[0]);
    if (!primaryUni) continue;
    const isEastAsiaUni = ["KR", "JP", "CN", "ASIA"].includes(primaryUni.region);
    if ((isEastAsiaUni || Boolean(specs.gpa || specs.testScore || matched.length >= 2)) && addedAdm < 2000) {
      const sHash = crypto
        .createHash("sha256")
        .update(`g16-s:${post.authorHash}:${year}:${matched[0]}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `g16-adm-s-${sHash}`;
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
        admBySub[post.subreddit] = (admBySub[post.subreddit] || 0) + 1;
      }
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");

  console.log(
    JSON.stringify(
      {
        wave: "v16-east-asia-global",
        postsScanned: rawPosts.length,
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
  console.error("[harvestGlobalWave16EastAsia] Fatal:", err);
  process.exit(1);
});
