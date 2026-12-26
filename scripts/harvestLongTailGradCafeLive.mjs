/**
 * Harvester 2: Live GradCafe Survey (2016–2026/2027 REAL Global Admissions)
 * Targets 0-DB and low-DB (< 12) less-famous / mid-tier / regional universities
 * across US, UK, Canada, Australia/NZ, Europe, Asia, India, LatAm, and MEA.
 *
 * Uses exact `institution=` filtering AND strict post-parse institution matching
 * against our 5,353-university catalog so ZERO school misattributions occur.
 * Writes staged output to scratch JSON for audit & atomic merge.
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";

const OUT_PATH =
  (process.argv.find((a) => a.startsWith("--out=")) || "").split("=")[1] ||
  path.resolve(process.cwd(), "data", "_staged_gc_live.json");
const MAX_PER_SCHOOL = Number((process.argv.find((a) => a.startsWith("--per-school=")) || "").split("=")[1] || 12);
const MAX_SCHOOLS = Number((process.argv.find((a) => a.startsWith("--max-schools=")) || "").split("=")[1] || 850);
const CONCURRENCY = Number((process.argv.find((a) => a.startsWith("--concurrency=")) || "").split("=")[1] || 6);

const DATA_DIR = path.resolve(process.cwd(), "data");
const unis = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "universities.json"), "utf8"));
const existingAdms = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "all-admissions.json"), "utf8"));
const existingCas = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "crossadmit.json"), "utf8"));

const existingIds = new Set(existingAdms.map((a) => a.id));
const existingFingerprints = new Set();
for (const a of existingAdms) {
  existingFingerprints.add(`${a.universitySlug}|${a.year}|${(a.major || "").toLowerCase().slice(0, 28)}|${a.status}|${(a.review || "").toLowerCase().slice(0, 40)}`);
}

// Count current DB per slug
const dbCount = new Map();
for (const a of existingAdms) {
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

const normLoose = (s) =>
  normExact(s)
    .replace(/\b(the|of|at|in|and|for|state|city)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Build exact + unambiguous loose matchers across all 5,353 universities
const exactMap = new Map();
const looseMap = new Map();
const looseCollisions = new Set();
const bySlug = new Map(unis.map((u) => [u.slug, u]));

for (const u of unis) {
  const names = new Set([u.name?.en, u.shortName, u.slug?.replace(/-/g, " ")].filter(Boolean));
  for (const n of names) {
    const ke = normExact(n);
    if (ke.length >= 4 && !exactMap.has(ke)) exactMap.set(ke, u);
    const kl = normLoose(n);
    if (kl.length >= 6) {
      if (looseMap.has(kl) && looseMap.get(kl).slug !== u.slug) looseCollisions.add(kl);
      else looseMap.set(kl, u);
    }
  }
}
for (const k of looseCollisions) looseMap.delete(k);

function resolveInstitution(rawInst, hintUni) {
  const ke = normExact(rawInst);
  if (!ke || ke.length < 3) return null;
  if (exactMap.has(ke)) return exactMap.get(ke);
  // Strip campus/school in parens or after comma/dash
  const head = normExact(String(rawInst || "").split(/[,(\-–]/)[0]);
  if (head.length >= 5 && exactMap.has(head)) return exactMap.get(head);
  const kl = normLoose(rawInst);
  if (kl.length >= 6 && looseMap.has(kl)) return looseMap.get(kl);
  const headL = normLoose(head);
  if (headL.length >= 6 && looseMap.has(headL)) return looseMap.get(headL);

  // If searching specifically for `hintUni`, allow exact token containment ONLY when all distinctive tokens of hintUni appear inside rawInst!
  if (hintUni) {
    const stop = new Set(["university", "college", "institute", "school", "of", "the", "at", "in", "and", "for", "technology", "science", "sciences", "studies", "arts", "national", "state"]);
    const hintTokens = normExact(hintUni.name?.en || "").split(" ").filter((t) => t.length >= 3 && !stop.has(t));
    if (hintTokens.length >= 1) {
      const instTokens = new Set(ke.split(" "));
      // Require ALL distinctive tokens of hintUni to appear in rawInst AND avoid false state/directional collisions
      const directional = ["north", "south", "east", "west", "northern", "southern", "eastern", "western", "central", "new", "st", "saint"];
      const dirMismatch = directional.some((d) => instTokens.has(d) !== normExact(hintUni.name?.en || "").split(" ").includes(d));
      if (!dirMismatch && hintTokens.every((t) => instTokens.has(t))) {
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
  if (v < 1.5 || v > 4.0) return "";
  return m[1];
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

function isGoodTargetUniversity(u) {
  if (!u || u.countryCode === "KR") return false;
  const cur = dbCount.get(u.slug) || 0;
  if (cur >= 10) return false;
  const en = String(u.name?.en || "").trim();
  if (!en || en.length < 5 || en.length > 75) return false;
  // Require mostly Latin characters for GradCafe English search
  const latinRatio = (en.match(/[A-Za-z]/g) || []).length / en.replace(/\s/g, "").length;
  if (latinRatio < 0.7) return false;
  // Skip obvious non-degree / ancient / seminary / weird entries
  if (/seminary|theological|bible|rabbinical|yeshiva|conservatory of|mahavihara|vikramasila|center for disease/i.test(en)) return false;
  if (/^uni-q\d+/i.test(u.slug)) return false;
  return true;
}

// Build prioritized balanced target list across regions!
function selectTargets() {
  const eligible = unis.filter(isGoodTargetUniversity);
  const byRegion = {
    US: [],
    GB: [],
    CA: [],
    AU_NZ: [],
    DE: [],
    EU_OTHER: [],
    JP: [],
    ASIA_OTHER: [],
    OTHER: [],
  };
  const euSet = new Set(["FR", "IT", "ES", "NL", "SE", "NO", "DK", "FI", "IE", "CH", "AT", "BE", "PL", "CZ", "PT", "GR", "HU", "RO", "HR", "SK", "SI", "EE", "LV", "LT", "IS", "LU"]);
  const asiaSet = new Set(["IN", "CN", "TW", "HK", "SG", "MY", "TH", "ID", "PH", "VN", "PK", "BD", "LK"]);

  for (const u of eligible) {
    const cc = u.countryCode || "";
    if (cc === "US") byRegion.US.push(u);
    else if (cc === "GB") byRegion.GB.push(u);
    else if (cc === "CA") byRegion.CA.push(u);
    else if (cc === "AU" || cc === "NZ") byRegion.AU_NZ.push(u);
    else if (cc === "DE") byRegion.DE.push(u);
    else if (euSet.has(cc)) byRegion.EU_OTHER.push(u);
    else if (cc === "JP") byRegion.JP.push(u);
    else if (asiaSet.has(cc)) byRegion.ASIA_OTHER.push(u);
    else byRegion.OTHER.push(u);
  }

  // Prefer 0-DB first, then real comprehensive universities ("University" / "Institute of Technology" / "Polytechnic" / "College")
  const rankScore = (u) => {
    const cur = dbCount.get(u.slug) || 0;
    const en = u.name?.en || "";
    let s = cur === 0 ? 50 : 25 - cur;
    if (/\bUniversity\b/i.test(en)) s += 20;
    else if (/\bInstitute of Technology\b|\bPolytechnic\b/i.test(en)) s += 16;
    else if (/\bCollege\b/i.test(en)) s += 8;
    if (u.logoUrl && !u.logoUrl.includes("ui-avatars")) s += 6;
    if (u.city) s += 4;
    // Shorter cleaner university names tend to be real major regional universities
    if (en.length <= 36) s += 6;
    return s;
  };

  for (const k of Object.keys(byRegion)) {
    byRegion[k].sort((a, b) => rankScore(b) - rankScore(a));
  }

  // Quotas summing up to MAX_SCHOOLS
  const quotas = [
    ["US", 320],
    ["GB", 95],
    ["DE", 95],
    ["EU_OTHER", 170],
    ["CA", 38],
    ["AU_NZ", 42],
    ["ASIA_OTHER", 65],
    ["JP", 45],
    ["OTHER", 50],
  ];

  const targets = [];
  for (const [key, cap] of quotas) {
    targets.push(...byRegion[key].slice(0, cap));
  }
  return targets.slice(0, MAX_SCHOOLS);
}

async function fetchGradCafeRows(queryInst) {
  const url = `https://www.thegradcafe.com/survey/?institution=${encodeURIComponent(queryInst)}`;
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
  const targets = selectTargets();
  console.log(`=== HARVESTER 2: LIVE GRADCAFE LONG-TAIL (${targets.length} 0/low-DB global universities, concurrency=${CONCURRENCY}) ===`);

  const addedBySlug = new Map();
  const staged = [];
  const seenIds = new Set(existingIds);
  const seenFp = new Set(existingFingerprints);
  let completed = 0;
  let schoolsWithHits = 0;

  let idx = 0;
  async function worker() {
    while (idx < targets.length) {
      const myIdx = idx++;
      const u = targets[myIdx];
      const queryName = String(u.name.en || "").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
      const rows = await fetchGradCafeRows(queryName);
      completed++;

      let hitForThis = 0;
      for (const row of rows) {
        const resolved = resolveInstitution(row.inst, u);
        if (!resolved || resolved.countryCode === "KR") continue;
        // Never bloat already-well-covered flagship universities
        const existingN = dbCount.get(resolved.slug) || 0;
        const addedN = addedBySlug.get(resolved.slug) || 0;
        if (existingN + addedN >= 22 || addedN >= MAX_PER_SCHOOL) continue;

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
          .update(`gclive|${resolved.slug}|${prog}|${deg}|${yr}|${status}|${gpa}|${row.dateAdded}|${cleanNote.slice(0, 60)}`)
          .digest("hex")
          .slice(0, 14);
        const id = `gc-live-${hash}`;
        if (seenIds.has(id)) continue;

        seenIds.add(id);
        seenFp.add(fp);

        const rec = {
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
        };

        staged.push(rec);
        addedBySlug.set(resolved.slug, addedN + 1);
        hitForThis++;
      }

      if (hitForThis > 0) schoolsWithHits++;
      if (completed % 100 === 0 || completed === targets.length) {
        console.log(`Progress ${completed}/${targets.length} | newly lit-up schools: ${addedBySlug.size} | total staged records: ${staged.length}`);
      }
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(staged), "utf8");

  const byCC = new Map();
  for (const r of staged) {
    const cc = bySlug.get(r.universitySlug)?.countryCode || "XX";
    byCC.set(cc, (byCC.get(cc) || 0) + 1);
  }
  const schoolsByCC = new Map();
  for (const slug of addedBySlug.keys()) {
    const cc = bySlug.get(slug)?.countryCode || "XX";
    schoolsByCC.set(cc, (schoolsByCC.get(cc) || 0) + 1);
  }

  console.log(`\nDONE! Staged ${staged.length} REAL Live GradCafe records across ${addedBySlug.size} previously 0/low-DB universities -> ${OUT_PATH}`);
  console.log("Records by country:", [...byCC.entries()].sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => `${k}:${v}(${schoolsByCC.get(k)}u)`).join(", "));
  console.log("Sample schools:", [...addedBySlug.entries()].slice(0, 30).map(([s, n]) => `${s}(+${n})`).join(", "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
