/**
 * Harvester 2B: Remaining 0-DB US Colleges + Non-US Local-Name / City GradCafe Sweep
 * 1) Sweeps the remaining ~520 0-DB US regional/private/state universities via `?institution=`
 * 2) Sweeps ~160 non-US European, Asian, Indian, Chinese, Taiwanese, LatAm, and MEA 0-DB
 *    universities using BOTH local/English names via `?q=` (pages 1-2), strictly resolved
 *    against our 5,353-university catalog (supporting local spellings like Universität/Université/
 *    Università/Universidad/Universidade/Univerzita/Uniwersytet!).
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";

const OUT_PATH =
  (process.argv.find((a) => a.startsWith("--out=")) || "").split("=")[1] ||
  path.resolve(process.cwd(), "data", "_staged_gc_live_b.json");
const PREV_STAGED_PATH =
  (process.argv.find((a) => a.startsWith("--prev=")) || "").split("=")[1] || "";
const MAX_PER_SCHOOL = 12;
const CONCURRENCY = 6;

const DATA_DIR = path.resolve(process.cwd(), "data");
const unis = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "universities.json"), "utf8"));
const existingAdms = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "all-admissions.json"), "utf8"));
const existingCas = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "crossadmit.json"), "utf8"));
const prevStaged = PREV_STAGED_PATH && fs.existsSync(PREV_STAGED_PATH)
  ? JSON.parse(fs.readFileSync(PREV_STAGED_PATH, "utf8"))
  : [];

const existingIds = new Set([...existingAdms.map((a) => a.id), ...prevStaged.map((a) => a.id)]);
const existingFp = new Set();
for (const a of [...existingAdms, ...prevStaged]) {
  existingFp.add(`${a.universitySlug}|${a.year}|${(a.major || "").toLowerCase().slice(0, 28)}|${a.status}|${(a.review || "").toLowerCase().slice(0, 40)}`);
}

const dbCount = new Map();
for (const a of [...existingAdms, ...prevStaged]) {
  if (a.universitySlug) dbCount.set(a.universitySlug, (dbCount.get(a.universitySlug) || 0) + 1);
}
for (const c of existingCas) {
  if (c.enrolledSlug) dbCount.set(c.enrolledSlug, (dbCount.get(c.enrolledSlug) || 0) + 1);
  for (const s of c.admittedSlugs || []) dbCount.set(s, (dbCount.get(s) || 0) + 1);
}

const decodeHtml = (s) =>
  String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();

const normExact = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&amp;/g, "&")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Normalize local words ("universitat", "universite", "universita", "universidad", "universidade", "univerzita", "uniwersytet", "universiteit") -> "university"
const normIntl = (s) =>
  normExact(s)
    .replace(/\b(universitat|universitaet|universite|universita|universidad|universidade|univerzita|uniwersytet|universiteit|universitet|universitetet|universiti|universitas|hochschule)\b/g, "university")
    .replace(/\b(technische|tecnica|tecnologica|politenico|politecnico|polytechnique)\b/g, "technical")
    .replace(/\b(degli studi di|di|de|del|della|des|du|la|le|les|der|des|von|zu|am|an|im|en|y|e|et|und|of|the|at|in|for|and)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const exactMap = new Map();
const intlMap = new Map();
const intlCollisions = new Set();
const bySlug = new Map(unis.map((u) => [u.slug, u]));

for (const u of unis) {
  const names = new Set([u.name?.en, u.shortName, u.slug?.replace(/-/g, " ")].filter(Boolean));
  for (const n of names) {
    const ke = normExact(n);
    if (ke.length >= 4 && !exactMap.has(ke)) exactMap.set(ke, u);
    const ki = normIntl(n);
    if (ki.length >= 6) {
      if (intlMap.has(ki) && intlMap.get(ki).slug !== u.slug) intlCollisions.add(ki);
      else intlMap.set(ki, u);
    }
  }
}
for (const k of intlCollisions) intlMap.delete(k);

// European city-name aliases (English -> local spelling)
const CITY_SYNONYMS = {
  munich: "munchen", cologne: "koln", nuremberg: "nurnberg", hanover: "hannover",
  vienna: "wien", zurich: "zurich", geneva: "geneve", basel: "basel",
  turin: "torino", milan: "milano", venice: "venezia", florence: "firenze",
  rome: "roma", naples: "napoli", padua: "padova", genoa: "genova",
  seville: "sevilla", saragossa: "zaragoza", madrid: "madrid", barcelona: "barcelona",
  lisbon: "lisboa", prague: "praha", warsaw: "warszawa", krakow: "krakow",
  gothenburg: "goteborg", copenhagen: "kobenhavn", brussels: "bruxelles",
  antwerp: "antwerpen", ghent: "gent", louvain: "leuven",
};

function applyCitySynonyms(s) {
  let out = s;
  for (const [en, loc] of Object.entries(CITY_SYNONYMS)) {
    if (out.includes(loc)) out = out.replace(new RegExp(`\\b${loc}\\b`, "g"), en);
  }
  return out;
}

function resolveInstitution(rawInst, hintUni) {
  const ke = normExact(rawInst);
  if (!ke || ke.length < 3) return null;
  if (exactMap.has(ke)) return exactMap.get(ke);
  const head = normExact(String(rawInst || "").split(/[,(\-–]/)[0]);
  if (head.length >= 5 && exactMap.has(head)) return exactMap.get(head);

  const ki = applyCitySynonyms(normIntl(rawInst));
  if (ki.length >= 6 && intlMap.has(ki)) return intlMap.get(ki);
  const headI = applyCitySynonyms(normIntl(head));
  if (headI.length >= 6 && intlMap.has(headI)) return intlMap.get(headI);

  // If searching for a specific hintUni, match strictly on ALL distinctive tokens (with city synonym normalization)
  if (hintUni) {
    const stop = new Set(["university", "college", "institute", "school", "technical", "technology", "science", "sciences", "studies", "arts", "national", "state", "federal", "autonomous", "catholic", "pontifical", "public", "royal"]);
    const hintNorm = applyCitySynonyms(normIntl(hintUni.name?.en || ""));
    const hintTokens = hintNorm.split(" ").filter((t) => t.length >= 3 && !stop.has(t));
    if (hintTokens.length >= 1) {
      const instNorm = applyCitySynonyms(normIntl(rawInst));
      const instTokens = new Set(instNorm.split(" "));
      const directional = ["north", "south", "east", "west", "northern", "southern", "eastern", "western", "central", "new", "st", "saint"];
      const dirMismatch = directional.some((d) => instTokens.has(d) !== hintNorm.split(" ").includes(d));
      // Also require institution string to look like a higher-ed institution (university/college/school/institute/polytechnic/etc.)
      const looksLikeUni = /\b(university|college|institute|school|academy|polytechnic|eth|epfl|kit|tu|rwth|lmu|tum|ens|hec|essec|inria|iit|nit|iiit|bits|iim|iisc)\b/i.test(instNorm) || instNorm.includes("university");
      if (!dirMismatch && looksLikeUni && hintTokens.every((t) => instTokens.has(t))) {
        return hintUni;
      }
    }
  }
  return null;
}

function mapDecision(decStr) {
  const d = String(decStr || "").toLowerCase();
  if (/\baccepted\b/.test(d)) return "합격";
  if (/\brejected\b/.test(d)) return "불합격";
  if (/\bwait\s*listed\b|\bwaitlisted\b/.test(d)) return "대기";
  if (/\binterview\b/.test(d)) return "지원";
  return null;
}

function parseYear(metaStr, dateAddedStr) {
  const termM = String(metaStr || "").match(/(?:Fall|Spring|Summer|Winter)\s+(20[12]\d)/i);
  if (termM) return Number(termM[1]);
  const addM = String(dateAddedStr || "").match(/(20[12]\d)/);
  if (addM) return Number(addM[1]);
  return 0;
}

function parseGpa(metaStr) {
  const m = String(metaStr || "").match(/\bGPA\s+([0-4]\.\d{1,2})\b/i);
  if (!m) return "";
  const v = parseFloat(m[1]);
  return v >= 1.5 && v <= 4.0 ? m[1] : "";
}

function parseGre(metaStr) {
  const s = String(metaStr || "");
  const parts = [];
  const q = s.match(/\bGRE\s*Q(?:uant)?\s*:?\s*(\d{3})\b/i);
  const v = s.match(/\bGRE\s*V(?:erbal)?\s*:?\s*(\d{3})\b/i);
  const aw = s.match(/\bGRE\s*AW\s*:?\s*(\d(?:\.\d)?)\b/i);
  const gen = s.match(/\bGRE\s+(\d{3})\b/i);
  if (v) parts.push(`V${v[1]}`);
  if (q) parts.push(`Q${q[1]}`);
  if (aw) parts.push(`AW${aw[1]}`);
  if (!parts.length && gen && Number(gen[1]) >= 260 && Number(gen[1]) <= 340) parts.push(gen[1]);
  return parts.length ? `GRE ${parts.join(" / ")}` : "";
}

async function fetchGradCafe(param, val) {
  const url = `https://www.thegradcafe.com/survey/?${param}=${encodeURIComponent(val)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
        },
      });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      if (!res.ok) return [];
      const html = await res.text();
      const tbodyM = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
      if (!tbodyM) return [];
      const trs = [...tbodyM[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
      const out = [];
      for (let i = 0; i < trs.length; i++) {
        const tds = [...trs[i].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
        if (tds.length >= 4) {
          const inst = decodeHtml(tds[0]);
          const progSpans = [...tds[1].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/gi)].map((m) => decodeHtml(m[1])).filter(Boolean);
          const program = progSpans[0] || decodeHtml(tds[1]).replace(/\b(PhD|Masters|MFA|MBA|JD|EdD|Other)\b.*$/i, "").trim() || "Graduate";
          const degree = progSpans[1] || (decodeHtml(tds[1]).match(/\b(PhD|Masters|MFA|MBA|JD|EdD|MS|MA)\b/i) || [])[1] || "Graduate";
          const dateAdded = decodeHtml(tds[2]);
          const decision = decodeHtml(tds[3]);
          let meta = "";
          let note = "";
          if (i + 1 < trs.length) {
            const nextTds = [...trs[i + 1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
            if (nextTds.length === 1) {
              meta = decodeHtml(nextTds[0]);
              i++;
              if (i + 1 < trs.length) {
                const next2Tds = [...trs[i + 1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
                if (next2Tds.length === 1) {
                  note = decodeHtml(next2Tds[0]);
                  i++;
                }
              }
            }
          }
          out.push({ inst, program, degree, dateAdded, decision, meta, note });
        }
      }
      return out;
    } catch {
      await new Promise((r) => setTimeout(r, 800));
    }
  }
  return [];
}

async function main() {
  // Build job queue:
  // Part A: Remaining 0-DB US colleges (up to 480) via exact `institution=`
  const remainingUs = unis
    .filter((u) => u.countryCode === "US" && (dbCount.get(u.slug) || 0) === 0)
    .filter((u) => {
      const en = String(u.name?.en || "").trim();
      if (en.length < 5 || en.length > 70 || /^uni-q\d+/i.test(u.slug)) return false;
      if (/seminary|theological|bible|rabbinical|yeshiva|conservatory|community college|beauty|barber/i.test(en)) return false;
      const latinRatio = (en.match(/[A-Za-z]/g) || []).length / en.replace(/\s/g, "").length;
      return latinRatio >= 0.8;
    })
    .slice(0, 480)
    .map((u) => ({ param: "institution", query: u.name.en.replace(/\s*\([^)]*\)\s*/g, " ").trim(), hintUni: u }));

  // Part B: 220 0-DB Non-US global universities (DE, IT, ES, FR, PL, SE, NO, DK, FI, AT, CH, BE, IE, PT, CZ, HU, GR, IN, CN, TW, TR, BR, MX, AR, CO, ID, MY, TH, PH, VN, PK, ZA, IL) via `?q=` with distinctive name!
  const intlCCs = new Set(["DE", "IT", "ES", "FR", "GB", "CA", "AU", "NZ", "PL", "SE", "NO", "DK", "FI", "AT", "CH", "BE", "IE", "PT", "CZ", "HU", "GR", "NL", "IN", "CN", "TW", "TR", "BR", "MX", "AR", "CO", "CL", "ID", "MY", "TH", "PH", "VN", "PK", "ZA", "IL", "AE", "SA", "EG", "JP"]);
  const remainingIntl = unis
    .filter((u) => intlCCs.has(u.countryCode) && (dbCount.get(u.slug) || 0) === 0)
    .filter((u) => {
      const en = String(u.name?.en || "").trim();
      if (en.length < 6 || en.length > 55 || /^uni-q\d+/i.test(u.slug)) return false;
      if (/seminary|theological|mahavihara|vikramasila|open university|center for disease|conservatory/i.test(en)) return false;
      const latinRatio = (en.match(/[A-Za-z]/g) || []).length / en.replace(/\s/g, "").length;
      return latinRatio >= 0.8 && /\b(University|Institute|College|Polytechnic|School)\b/i.test(en);
    });

  // Balance across international countries (max 15 per country so DE/IN/CN/IT/ES/FR/GB/BR/TR/PL/TW/SEA all get queried!)
  const byCCCount = new Map();
  const intlJobs = [];
  for (const u of remainingIntl) {
    const cc = u.countryCode;
    const cap = ["DE", "GB", "IT", "ES", "FR", "IN", "CN"].includes(cc) ? 20 : 10;
    if ((byCCCount.get(cc) || 0) >= cap) continue;
    byCCCount.set(cc, (byCCCount.get(cc) || 0) + 1);
    // Use distinctive city/short query for European/Intl schools on `?q=`
    const clean = u.name.en.replace(/\s*\([^)]*\)\s*/g, " ").trim();
    intlJobs.push({ param: "q", query: clean, hintUni: u });
    if (intlJobs.length >= 260) break;
  }

  const jobs = [...remainingUs, ...intlJobs];
  console.log(`=== HARVESTER 2B: ${remainingUs.length} remaining 0-DB US + ${intlJobs.length} 0-DB Intl (${jobs.length} total) ===`);

  const staged = [];
  const addedBySlug = new Map();
  const seenIds = new Set(existingIds);
  const seenFp = new Set(existingFp);
  let completed = 0;

  let idx = 0;
  async function worker() {
    while (idx < jobs.length) {
      const job = jobs[idx++];
      const rows = await fetchGradCafe(job.param, job.query);
      completed++;

      for (const row of rows) {
        const resolved = resolveInstitution(row.inst, job.hintUni);
        if (!resolved || resolved.countryCode === "KR") continue;
        const curTotal = (dbCount.get(resolved.slug) || 0) + (addedBySlug.get(resolved.slug) || 0);
        const addedN = addedBySlug.get(resolved.slug) || 0;
        if (curTotal >= 18 || addedN >= MAX_PER_SCHOOL) continue;

        const status = mapDecision(row.decision);
        if (!status) continue;
        const yr = parseYear(row.meta, row.dateAdded);
        if (yr < 2012 || yr > 2027) continue;

        const prog = String(row.program || "Graduate").slice(0, 60).trim() || "Graduate";
        const deg = String(row.degree || "Graduate").slice(0, 24).trim() || "Graduate";
        const gpa = parseGpa(row.meta);
        const gre = parseGre(row.meta);
        const cleanNote = String(row.note || "")
          .replace(/\b\d+A\/\d+W\/\d+R(?:\/\d+P)?\b/gi, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 360);

        const fp = `${resolved.slug}|${yr}|${prog.toLowerCase().slice(0, 28)}|${status}|${cleanNote.toLowerCase().slice(0, 40)}`;
        if (seenFp.has(fp)) continue;

        const hash = crypto
          .createHash("sha1")
          .update(`gcliveb|${resolved.slug}|${prog}|${deg}|${yr}|${status}|${gpa}|${row.dateAdded}|${cleanNote.slice(0, 60)}`)
          .digest("hex")
          .slice(0, 14);
        const id = `gc-live-${hash}`;
        if (seenIds.has(id)) continue;

        seenIds.add(id);
        seenFp.add(fp);

        staged.push({
          id,
          university: resolved.name.ko || resolved.name.en,
          universityEn: resolved.name.en,
          universitySlug: resolved.slug,
          major: prog,
          year: yr,
          admissionType: `Graduate (${deg})`,
          status,
          createdAt: `${Math.min(yr, 2026)}-03-15T12:00:00.000Z`,
          source: "archive",
          username: `gc_${hash.slice(-6)}`,
          ...(gpa ? { gpa: { unweighted: gpa } } : {}),
          ...(gre ? { testScores: { type: "기타", score: gre } } : {}),
          ...(cleanNote.length >= 6 ? { review: cleanNote } : {}),
          likes: 0,
          comments: [],
        });
        addedBySlug.set(resolved.slug, addedN + 1);
      }

      if (completed % 100 === 0 || completed === jobs.length) {
        console.log(`Progress ${completed}/${jobs.length} | newly lit-up schools: ${addedBySlug.size} | staged: ${staged.length}`);
      }
      await new Promise((r) => setTimeout(r, 110));
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(staged), "utf8");

  const byCC = new Map();
  const schoolsByCC = new Map();
  for (const r of staged) {
    const cc = bySlug.get(r.universitySlug)?.countryCode || "XX";
    byCC.set(cc, (byCC.get(cc) || 0) + 1);
  }
  for (const slug of addedBySlug.keys()) {
    const cc = bySlug.get(slug)?.countryCode || "XX";
    schoolsByCC.set(cc, (schoolsByCC.get(cc) || 0) + 1);
  }

  console.log(`\nDONE! Staged ${staged.length} MORE REAL GradCafe records across ${addedBySlug.size} previously 0-DB universities -> ${OUT_PATH}`);
  console.log("By country:", [...byCC.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k}:${v}(${schoolsByCC.get(k)}u)`).join(", "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
