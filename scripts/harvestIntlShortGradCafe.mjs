/**
 * Harvester 2C: Short-Name / Local-Name `?institution=` Bonus Pass for Non-US 0-DB Universities
 * Targets remaining 0-DB UK, Germany, France, Italy, Spain, Nordics, Benelux, Austria, Poland,
 * Canada, Australia, NZ, India, China, Taiwan, Turkey, LatAm universities using distinctive
 * short institution tokens (e.g., "Leipzig", "Nottingham Trent", "Curtin", "Bochum", "Padova").
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";

const OUT_PATH =
  (process.argv.find((a) => a.startsWith("--out=")) || "").split("=")[1] ||
  path.resolve(process.cwd(), "data", "_staged_gc_intl_short.json");
const PREV_FILES = process.argv.filter((a) => a.startsWith("--prev=")).map((a) => a.split("=")[1]);

const DATA_DIR = path.resolve(process.cwd(), "data");
const unis = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "universities.json"), "utf8"));
const existingAdms = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "all-admissions.json"), "utf8"));
const existingCas = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "crossadmit.json"), "utf8"));
const prevStaged = PREV_FILES.flatMap((p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : []));

const allPrev = [...existingAdms, ...prevStaged];
const seenIds = new Set(allPrev.map((a) => a.id));
const seenFp = new Set(allPrev.map((a) => `${a.universitySlug}|${a.year}|${(a.major || "").toLowerCase().slice(0, 28)}|${a.status}|${(a.review || "").toLowerCase().slice(0, 40)}`));
const dbCount = new Map();
for (const a of allPrev) if (a.universitySlug) dbCount.set(a.universitySlug, (dbCount.get(a.universitySlug) || 0) + 1);
for (const c of existingCas) {
  if (c.enrolledSlug) dbCount.set(c.enrolledSlug, (dbCount.get(c.enrolledSlug) || 0) + 1);
  for (const s of c.admittedSlugs || []) dbCount.set(s, (dbCount.get(s) || 0) + 1);
}

const bySlug = new Map(unis.map((u) => [u.slug, u]));
const decodeHtml = (s) =>
  String(s || "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ").replace(/https?:\/\/\S+/g, "")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "")
    .replace(/\s+/g, " ").trim();

const norm = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&amp;/g, "&").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();

const normIntl = (s) =>
  norm(s)
    .replace(/\b(universitat|universitaet|universite|universita|universidad|universidade|univerzita|uniwersytet|universiteit|universitet|universitetet|hochschule)\b/g, "university")
    .replace(/\b(degli studi di|di|de|del|della|des|du|la|le|les|der|von|zu|am|an|im|en|y|e|et|und|of|the|at|in|for|and)\b/g, " ")
    .replace(/\s+/g, " ").trim();

const exactMap = new Map();
for (const u of unis) {
  for (const n of [u.name?.en, u.shortName, u.slug?.replace(/-/g, " ")]) {
    const k = norm(n);
    if (k.length >= 4 && !exactMap.has(k)) exactMap.set(k, u);
  }
}

function resolveStrict(rawInst, targetUni) {
  const ke = norm(rawInst);
  if (!ke || ke.length < 3) return null;
  if (exactMap.has(ke)) return exactMap.get(ke);
  const head = norm(String(rawInst || "").split(/[,(\-–]/)[0]);
  if (head.length >= 5 && exactMap.has(head)) return exactMap.get(head);

  // Strict verification against targetUni: reject foreign satellite campuses like "Johns Hopkins SAIS Bologna"
  if (/johns hopkins|sais|nyu |stanford |duke |cornell |columbia |georgetown |tufts /i.test(rawInst) && targetUni.countryCode !== "US") {
    return null;
  }
  const stop = new Set(["university", "college", "institute", "school", "technical", "technology", "science", "sciences", "studies", "arts", "national", "state", "federal", "autonomous", "catholic", "pontifical", "public", "royal", "london", "city"]);
  const tTokens = normIntl(targetUni.name?.en || "").split(" ").filter((t) => t.length >= 4 && !stop.has(t));
  const iNorm = normIntl(rawInst);
  const iTokens = new Set(iNorm.split(" "));
  if (tTokens.length >= 1 && /\b(university|college|institute|school|polytechnic|academy)\b/.test(iNorm)) {
    const directional = ["north", "south", "east", "west", "northern", "southern", "eastern", "western", "central", "new", "metropolitan", "hallam", "trent", "brookes", "beckett"];
    const dirMismatch = directional.some((d) => iTokens.has(d) !== normIntl(targetUni.name?.en || "").split(" ").includes(d));
    if (!dirMismatch && tTokens.every((t) => iTokens.has(t))) {
      return targetUni;
    }
  }
  return null;
}

const mapDecision = (dec) => {
  const d = String(dec || "").toLowerCase();
  if (/\baccepted\b/.test(d)) return "합격";
  if (/\brejected\b/.test(d)) return "불합격";
  if (/\bwait\s*listed\b|\bwaitlisted\b/.test(d)) return "대기";
  if (/\binterview\b/.test(d)) return "지원";
  return null;
};

const parseYear = (meta, added) => {
  const m = String(meta || "").match(/(?:Fall|Spring|Summer|Winter)\s+(20[12]\d)/i) || String(added || "").match(/(20[12]\d)/);
  return m ? Number(m[1]) : 0;
};

const parseGpa = (meta) => {
  const m = String(meta || "").match(/\bGPA\s+([0-4]\.\d{1,2})\b/i);
  if (!m) return "";
  const v = parseFloat(m[1]);
  return v >= 1.5 && v <= 4.0 ? m[1] : "";
};

// Extract distinctive short query from university English name
function makeShortQuery(u) {
  const en = String(u.name?.en || "").replace(/\s*\([^)]*\)\s*/g, " ").trim();
  // e.g. "University of Leipzig" -> "Leipzig", "Nottingham Trent University" -> "Nottingham Trent", "Curtin University" -> "Curtin"
  let q = en
    .replace(/^The\s+/i, "")
    .replace(/^University of\s+/i, "")
    .replace(/\s+University(?:\s+of\s+(?:London|Technology|Science|Applied Sciences).*)?$/i, "")
    .replace(/\s+University$/i, "")
    .trim();
  if (q.length < 4 || /^(the|of|arts|music|science|technology|economics|london|paris|rome|berlin|tokyo|osaka|seoul|national|federal|state|open)$/i.test(q)) {
    return null;
  }
  return q;
}

async function fetchInst(q) {
  const url = `https://www.thegradcafe.com/survey/?institution=${encodeURIComponent(q)}`;
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 12000);
    const r = await fetch(url, { signal: c.signal, headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } });
    clearTimeout(t);
    if (!r.ok) return [];
    const html = await r.text();
    const m = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
    if (!m) return [];
    const trs = [...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((x) => x[1]);
    const out = [];
    for (let i = 0; i < trs.length; i++) {
      const tds = [...trs[i].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => x[1]);
      if (tds.length >= 4) {
        const inst = decodeHtml(tds[0]);
        const spans = [...tds[1].matchAll(/<span[^>]*>([\s\S]*?)<\/span>/gi)].map((x) => decodeHtml(x[1])).filter(Boolean);
        const program = spans[0] || decodeHtml(tds[1]).slice(0, 50) || "Graduate";
        const degree = spans[1] || "Graduate";
        const dateAdded = decodeHtml(tds[2]);
        const decision = decodeHtml(tds[3]);
        let meta = "", note = "";
        if (i + 1 < trs.length) {
          const nt = [...trs[i + 1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => x[1]);
          if (nt.length === 1) {
            meta = decodeHtml(nt[0]); i++;
            if (i + 1 < trs.length) {
              const n2 = [...trs[i + 1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => x[1]);
              if (n2.length === 1) { note = decodeHtml(n2[0]); i++; }
            }
          }
        }
        out.push({ inst, program, degree, dateAdded, decision, meta, note });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function main() {
  const targetCCs = new Set(["GB", "DE", "CA", "AU", "NZ", "FR", "IT", "ES", "SE", "NO", "DK", "FI", "IE", "CH", "AT", "BE", "NL", "PL", "CZ", "PT", "GR", "HU", "IN", "CN", "TW", "TR", "BR", "MX", "AR", "CO", "CL", "SG", "HK", "MY", "TH", "ID", "PH", "ZA", "IL", "AE"]);
  const targets = [];
  const seenQ = new Set();

  for (const u of unis) {
    if (!targetCCs.has(u.countryCode) || (dbCount.get(u.slug) || 0) > 0) continue;
    if (/^uni-q\d+/i.test(u.slug)) continue;
    const en = String(u.name?.en || "");
    if (!/\b(University|Institute|College|Polytechnic)\b/i.test(en)) continue;
    if (/seminary|theological|open university|mahavihara|vikramasila/i.test(en)) continue;
    const sq = makeShortQuery(u);
    if (!sq || seenQ.has(sq.toLowerCase())) continue;
    seenQ.add(sq.toLowerCase());
    targets.push({ u, q: sq });
  }

  // Cap at 340 balanced across regions (prioritizing GB, DE, AU, CA, NZ, EU, Asia)
  const prio = (cc) => ({ GB: 1, DE: 2, CA: 3, AU: 3, NZ: 3, FR: 4, IT: 4, ES: 4, SE: 5, NO: 5, DK: 5, FI: 5, IE: 5, AT: 5, CH: 5, BE: 5, PL: 6, IN: 6, CN: 6, TW: 6 }[cc] || 8);
  targets.sort((a, b) => prio(a.u.countryCode) - prio(b.u.countryCode));
  const picked = targets.slice(0, 340);

  console.log(`=== HARVESTER 2C: INTL SHORT-NAME GRADCAFE (${picked.length} 0-DB non-US universities) ===`);

  const staged = [];
  const addedBySlug = new Map();
  let idx = 0, done = 0;

  async function worker() {
    while (idx < picked.length) {
      const { u, q } = picked[idx++];
      const rows = await fetchInst(q);
      done++;
      for (const row of rows) {
        const resU = resolveStrict(row.inst, u);
        if (!resU || resU.countryCode === "KR" || resU.countryCode === "US") continue;
        const curN = (dbCount.get(resU.slug) || 0) + (addedBySlug.get(resU.slug) || 0);
        if (curN >= 14 || (addedBySlug.get(resU.slug) || 0) >= 10) continue;
        const status = mapDecision(row.decision);
        if (!status) continue;
        const yr = parseYear(row.meta, row.dateAdded);
        if (yr < 2012 || yr > 2027) continue;
        const prog = String(row.program || "Graduate").slice(0, 60).trim() || "Graduate";
        const gpa = parseGpa(row.meta);
        const note = String(row.note || "").replace(/\b\d+A\/\d+W\/\d+R(?:\/\d+P)?\b/gi, "").replace(/\s+/g, " ").trim().slice(0, 340);
        const fp = `${resU.slug}|${yr}|${prog.toLowerCase().slice(0, 28)}|${status}|${note.toLowerCase().slice(0, 40)}`;
        if (seenFp.has(fp)) continue;
        const hash = crypto.createHash("sha1").update(`gc2c|${resU.slug}|${prog}|${yr}|${status}|${gpa}|${row.dateAdded}|${note.slice(0, 50)}`).digest("hex").slice(0, 14);
        const id = `gc-live-${hash}`;
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        seenFp.add(fp);
        staged.push({
          id,
          university: resU.name.ko || resU.name.en,
          universityEn: resU.name.en,
          universitySlug: resU.slug,
          major: prog,
          year: yr,
          admissionType: `Graduate (${String(row.degree || "Graduate").slice(0, 24)})`,
          status,
          createdAt: `${Math.min(yr, 2026)}-03-15T12:00:00.000Z`,
          source: "archive",
          username: `gc_${hash.slice(-6)}`,
          ...(gpa ? { gpa: { unweighted: gpa } } : {}),
          ...(note.length >= 6 ? { review: note } : {}),
          likes: 0,
          comments: [],
        });
        addedBySlug.set(resU.slug, (addedBySlug.get(resU.slug) || 0) + 1);
      }
      if (done % 85 === 0 || done === picked.length) {
        console.log(`Progress ${done}/${picked.length} | newly lit-up Intl schools: ${addedBySlug.size} | staged: ${staged.length}`);
      }
      await new Promise((r) => setTimeout(r, 90));
    }
  }

  await Promise.all(Array.from({ length: 8 }, () => worker()));
  fs.writeFileSync(OUT_PATH, JSON.stringify(staged), "utf8");
  const byCC = new Map();
  for (const s of addedBySlug.keys()) {
    const cc = bySlug.get(s)?.countryCode || "XX";
    byCC.set(cc, (byCC.get(cc) || 0) + 1);
  }
  console.log(`\nDONE! Staged ${staged.length} records across ${addedBySlug.size} previously 0-DB Intl universities -> ${OUT_PATH}`);
  console.log("Newly lit-up Intl schools by country:", [...byCC.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}u`).join(", "));
}
main().catch((e) => { console.error(e); process.exit(1); });
