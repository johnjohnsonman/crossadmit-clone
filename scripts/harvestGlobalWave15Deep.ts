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
 * Wave 15 — Deep Untapped Tracks Harvester (Prefix g15- / g15-adm-)
 * Targets:
 * - r/TransferStudents (2021–2023 commit waves)
 * - r/predental (2022–2025 Dec–Apr dental school decisions)
 * - r/gradadmissions (Feb–Mar 2023–2025 & Apr 2021)
 * - r/MBA (Dec–Feb R1 2023–2025)
 * - r/lawschooladmissions (Jun–Aug waitlist & Dec ED 2022–2024)
 * - r/QuestBridge (2021–2022 Match & RD)
 * - r/ApplyingToCollege (Dec 12–22 ED waves 2022–2024 & Apr 28–May 3 Decision Day 2025)
 * - r/MSCS (Mar–Apr 2022–2024)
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
    harvard: ["harvard", "\\bhbs\\b", "\\bhls\\b", "\\bhms\\b", "\\bhsdm\\b"],
    mit: ["\\bmit\\b", "massachusetts institute of technology", "mit sloan"],
    yale: ["yale", "yale som", "\\byls\\b"],
    princeton: ["princeton"],
    columbia: ["columbia university", "columbia college", "columbia seas", "\\bcbs\\b", "\\bcls\\b", "\\bcolumbia\\b"],
    upenn: ["upenn", "\\bpenn\\b", "university of pennsylvania", "wharton", "penn carey", "penn dental"],
    cornell: ["cornell", "weill cornell", "cornell tech"],
    brown: ["brown university", "\\bbrown\\b"],
    dartmouth: ["dartmouth", "\\btuck\\b"],
    caltech: ["caltech", "california institute of technology"],
    uchicago: ["uchicago", "university of chicago", "chicago booth", "pritzker"],
    "uc-berkeley": ["uc berkeley", "\\bucb\\b", "berkeley", "\\bhaas\\b"],
    ucla: ["\\bucla\\b", "uc los angeles", "david geffen"],
    "uc-sf": ["\\bucsf\\b", "uc san francisco"],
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
    wesleyan: ["wesleyan"],
    brandeis: ["brandeis"],
    villanova: ["villanova"],
    "cal-poly-slo": ["cal poly slo", "cal poly san luis"],
    sdsu: ["san diego state", "\\bsdsu\\b"],
    sjsu: ["san jose state", "\\bsjsu\\b"],
    uga: ["university of georgia", "\\buga\\b"],
    fsu: ["florida state", "\\bfsu\\b"],
    uconn: ["uconn", "university of connecticut"],
    temple: ["temple university", "temple dental"],
    ubuffalo: ["university at buffalo", "suny buffalo"],
    oxford: ["\\boxford(?!\\s+college)\\b", "university of oxford"],
    cambridge: ["university of cambridge", "\\bcambridge\\b"],
    imperial: ["imperial college", "\\bimperial\\b"],
    lse: ["\\blse\\b", "london school of economics"],
    ucl: ["\\bucl\\b", "university college london"],
    kcl: ["king'?s college london", "\\bkcl\\b"],
    edinburgh: ["university of edinburgh", "\\bedinburgh\\b"],
    manchester: ["university of manchester", "\\bmanchester\\b"],
    warwick: ["warwick"],
    lbs: ["london business school", "\\blbs\\b"],
    utoronto: ["uoft", "university of toronto", "u of t"],
    ubc: ["\\bubc\\b", "university of british columbia"],
    waterloo: ["waterloo", "uwaterloo"],
    mcgill: ["mcgill"],
    insead: ["\\binsead\\b"],
    "hec-paris": ["hec paris"],
    "eth-zurich": ["eth zurich", "\\bethz\\b"],
    epfl: ["\\bepfl\\b"],
    tum: ["tu munich", "\\btum\\b"],
    "tu-delft": ["tu delft"],
    nus: ["\\bnus\\b", "national university of singapore"],
    "ntu-sg": ["nanyang technological", "ntu singapore"],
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
        p.startsWith("\\b") || p.includes(".*") || p.includes("[")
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

async function fetchArcticPolite(subreddit: string, after: number, before: number): Promise<RawPost[]> {
  const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
    subreddit
  )}&after=${Math.floor(after)}&before=${Math.floor(before)}&limit=100&sort=desc`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "CrossAdmitDeepWave15/1.0" },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 422 || res.status === 429) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 2000));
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
    text.match(/(?:uw\s*gpa|unweighted\s*gpa|cgpa|gpa|sgpa)[:\s]*([0-9]\.\d{1,2}(?:\s*\/\s*(?:4\.?0?|5\.?0?))?)/i) ||
    text.match(/\b([34]\.\d{2})\s*(?:uw|unweighted|gpa|cgpa)\b/i);
  if (gpaMatch) specs.gpa = gpaMatch[1].trim();

  const tests: string[] = [];
  const patterns: Array<[RegExp, string]> = [
    [/\bdat\b[:\s-]*(2[0-9]|1[89])\b/i, "DAT"],
    [/\bmcat\b[:\s-]*(5[0-2]\d)/i, "MCAT"],
    [/\bsat\b[:\s-]*(1[2-6]\d{2})/i, "SAT"],
    [/\bact\b[:\s-]*(3[0-6]|2[6-9])/i, "ACT"],
    [/\blsat\b[:\s-]*(1[5-8]\d)/i, "LSAT"],
    [/\bgmat\b[:\s-]*([67]\d{2})/i, "GMAT"],
    [/\bgre\b[:\s-]*(3[0-4]\d)/i, "GRE"],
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
  if (sub === "predental") return "Medicine & Bio";
  if (sub === "lawschooladmissions") return "Law & Policy";
  if (sub === "MBA") return "Business & Economics";
  if (sub === "MSCS") return "Computer Science & AI";
  if (/\b(cs|eecs|computer science|ai|machine learning|data science)\b/i.test(text)) return "Computer Science & AI";
  if (/\b(engineering|ece|mechanical|electrical)\b/i.test(text)) return "Engineering";
  if (/\b(finance|business|econ|economics)\b/i.test(text)) return "Business & Economics";
  if (/\b(bio|pre-?med|medicine|dental|neuroscience)\b/i.test(text)) return "Medicine & Bio";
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

async function runPool(tasks: Array<() => Promise<void>>, concurrency = 3) {
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      await tasks[i]();
      await new Promise((r) => setTimeout(r, 200));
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

  const jobs: Array<{ sub: string; pages: number; windows: Array<[number, number, number, number, number, number]> }> = [
    {
      sub: "TransferStudents",
      pages: 10,
      windows: [
        [2023, 3, 15, 2023, 6, 15],
        [2022, 3, 15, 2022, 6, 15],
        [2021, 3, 15, 2021, 6, 15],
      ],
    },
    {
      sub: "predental",
      pages: 10,
      windows: [
        [2024, 11, 10, 2025, 3, 30],
        [2023, 11, 10, 2024, 3, 30],
        [2022, 11, 10, 2023, 3, 30],
      ],
    },
    {
      sub: "gradadmissions",
      pages: 10,
      windows: [
        [2025, 1, 15, 2025, 2, 31],
        [2024, 1, 15, 2024, 2, 31],
        [2023, 1, 15, 2023, 2, 31],
      ],
    },
    {
      sub: "MBA",
      pages: 8,
      windows: [
        [2024, 11, 1, 2025, 1, 28],
        [2023, 11, 1, 2024, 1, 28],
      ],
    },
    {
      sub: "lawschooladmissions",
      pages: 8,
      windows: [
        [2024, 5, 1, 2024, 8, 15],
        [2023, 5, 1, 2023, 8, 15],
      ],
    },
    {
      sub: "QuestBridge",
      pages: 8,
      windows: [
        [2022, 11, 1, 2023, 5, 10],
        [2021, 11, 1, 2022, 5, 10],
      ],
    },
    {
      sub: "MSCS",
      pages: 8,
      windows: [
        [2024, 2, 1, 2024, 4, 20],
        [2023, 2, 1, 2023, 4, 20],
      ],
    },
    {
      sub: "ApplyingToCollege",
      pages: 8,
      windows: [
        [2025, 3, 25, 2025, 4, 5],
        [2024, 11, 12, 2024, 11, 23],
        [2023, 11, 12, 2023, 11, 23],
      ],
    },
  ];

  const rawPosts: RawPost[] = [];
  const seenPosts = new Set<string>();
  const tasks: Array<() => Promise<void>> = [];

  for (const job of jobs) {
    for (const [y1, m1, d1, y2, m2, d2] of job.windows) {
      const after = Date.UTC(y1, m1, d1) / 1000;
      const before = Date.UTC(y2, m2, d2) / 1000;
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
          await new Promise((r) => setTimeout(r, 150));
        }
      });
    }
  }

  console.log(`[Wave 15 Deep] Running ${tasks.length} tasks across 8 untapped tracks...`);
  await runPool(tasks, 3);
  console.log(`[Wave 15 Deep] Scanned ${rawPosts.length} unique posts.`);

  const positiveRx =
    /(?:committed\s+to|accepted\s+(?:to|into|at)|admitted\s+(?:to|into|at)|got\s+(?:in|into|admitted|accepted|an?\s+offer|offers)|received\s+(?:an?\s+)?offers?|choosing\s+between|decided\s+(?:on|to\s+attend|to\s+commit)|enrolled\s+(?:at|in)|matriculat|deposited|acceptances?:|cycle\s+recap|sankey|headed\s+to|bound\s+for|matched\s+(?:to|with))/i;
  const choiceRx =
    /(?:committed\s+to|committed:|attending:|will\s+attend|headed\s+to|bound\s+for|decision:|final\s+(?:choice|decision)\s*(?:is|:)?|deposited\s+(?:at|to)|matriculating\s+(?:at|to)|decided\s+(?:on|to\s+attend|to\s+go\s+with|to\s+commit)|chose|went\s+with|going\s+with|enrolled\s+(?:at|in)|accepted\s+(?:my\s+)?offer\s+(?:at|from|to)|picked|matched\s+(?:to|with))\s+([^.!?\n]{2,115})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const caBySub: Record<string, number> = {};

  for (const post of rawPosts) {
    const full = `${post.title}\n${post.body}`;
    if (full.length < 75 || /orbi|오르비/i.test(full)) continue;
    if (!positiveRx.test(full)) continue;
    if (/^(?:chance me|chances|should i apply|will i get in)/i.test(full.trim())) continue;

    const mScope = full.match(
      /(?:acceptances?|accepted|admitted|offers?)[:\s\n]+([\s\S]{15,1600}?)(?:\n\s*(?:waitlist|rejected|rejections|deferred|denials)|$)/i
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
      post.subreddit === "TransferStudents"
        ? "Transfer"
        : post.subreddit === "predental"
        ? "Dental (DDS/DMD)"
        : post.subreddit === "QuestBridge"
        ? "QuestBridge / ED"
        : post.subreddit === "gradadmissions" || post.subreddit === "MSCS"
        ? "Graduate (MS/PhD)"
        : post.subreddit === "lawschooladmissions"
        ? "Law (JD)"
        : post.subreddit === "MBA"
        ? "MBA / PGDM"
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
              new RegExp(`(${r.source})[^\\n]{0,50}(?:committed|attending|enrolled|deposited|matriculating|🎉|✅)`, "i").test(full)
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
          .update(`g15-ca:${post.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);

        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          if (tKey.length >= 24) existingTextKeys.add(tKey);
          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `g15-${hash}`,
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

          const admId = `g15-adm-${hash}`;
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
    if (Boolean(specs.gpa || specs.testScore || matched.length >= 2) && addedAdm < 3500) {
      const sHash = crypto
        .createHash("sha256")
        .update(`g15-s:${post.authorHash}:${year}:${matched[0]}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `g15-adm-s-${sHash}`;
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
        wave: "v15-deep-tracks",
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
  console.error("[harvestGlobalWave15Deep] Fatal:", err);
  process.exit(1);
});
