/**
 * Harvest REAL admissions records from the open GradCafe archive (evansrjames/gradcafe-admissions-data,
 * 19 CSVs / ~450k rows) specifically targeting ZERO-DB & LOW-DB (< 20 records) less-famous / regional /
 * mid-tier universities across our newly expanded 5,353-university global catalog!
 *
 * Strictly REAL historical outcomes (5-state LiveWire: 합격 / 불합격 / 대기 / 지원), ZERO synthesis.
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import zlib from "zlib";

const MAX_PER_SCHOOL = Number((process.argv.find((a) => a.startsWith("--per-school=")) || "").split("=")[1] || 18);
const MAX_TOTAL = Number((process.argv.find((a) => a.startsWith("--max=")) || "").split("=")[1] || 7500);
const LOW_DB_THRESHOLD = 20;

const DATA_DIR = path.resolve(process.cwd(), "data");
const unis = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "universities.json"), "utf8"));
const existingAdms = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "all-admissions.json"), "utf8"));
const existingIds = new Set(existingAdms.map((a) => a.id));

// Compute current DB counts per slug from livewire-prebuilt.json.gz
const lw = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DATA_DIR, "livewire-prebuilt.json.gz"))).toString("utf8"));
const currentDbCount = new Map();
for (const r of lw.records) {
  if (r.rs) currentDbCount.set(r.rs, (currentDbCount.get(r.rs) || 0) + 1);
  for (const a of r.aa || []) if (a.s) currentDbCount.set(a.s, (currentDbCount.get(a.s) || 0) + 1);
}

const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&amp;/g, "&")
    .replace(/\band\b/g, " ")
    .replace(/\bthe\b/g, " ")
    .replace(/\bof\b/g, " ")
    .replace(/\bat\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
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

// Build high-precision matcher across ALL 5,353 universities
const exactMap = new Map();
const looseMap = new Map();
const bySlug = new Map(unis.map((u) => [u.slug, u]));

// Only populate looseMap for unambiguous keys (avoid collisions across countries)
const looseCollisions = new Set();
for (const u of unis) {
  const cands = [u.name?.en, u.shortName, u.slug?.replace(/-/g, " ")].filter(Boolean);
  for (const c of cands) {
    const ke = normExact(c);
    if (ke.length >= 4 && !exactMap.has(ke)) exactMap.set(ke, u);
    const kl = norm(c);
    if (kl.length >= 6) {
      if (looseMap.has(kl) && looseMap.get(kl).slug !== u.slug) {
        looseCollisions.add(kl);
      } else {
        looseMap.set(kl, u);
      }
    }
  }
}
for (const k of looseCollisions) looseMap.delete(k);

// Common US/UK/CA/AU/EU/Asia regional & state university aliases (specifically less-famous / non-flagship!)
const EXTRA_ALIASES = {
  "oregon state": "oregon-state-university",
  "oregon state university": "oregon-state-university",
  "washington state": "washington-state-university",
  "colorado state": "colorado-state-university",
  "colorado state university": "colorado-state-university",
  "iowa state": "iowa-state-university",
  "kansas state": "kansas-state-university",
  "university of kansas": "university-of-kansas",
  "ku": "university-of-kansas",
  "university of kentucky": "university-of-kentucky",
  "university of arkansas": "university-of-arkansas",
  "lsu": "louisiana-state-university",
  "louisiana state": "louisiana-state-university",
  "auburn": "auburn-university",
  "university of alabama": "university-of-alabama",
  "ole miss": "university-of-mississippi",
  "mississippi state": "mississippi-state-university",
  "university of south carolina": "university-of-south-carolina",
  "university of nebraska lincoln": "university-of-nebraska-lincoln",
  "university of nebraska": "university-of-nebraska-lincoln",
  "university of oklahoma": "university-of-oklahoma",
  "oklahoma state": "oklahoma-state-university",
  "university of new mexico": "university-of-new-mexico",
  "university of utah": "university-of-utah",
  "utah state": "utah-state-university",
  "unlv": "university-of-nevada-las-vegas",
  "unr": "university-of-nevada-reno",
  "boise state": "boise-state-university",
  "university of vermont": "university-of-vermont",
  "university of maine": "university-of-maine",
  "university of new hampshire": "university-of-new-hampshire",
  "university of rhode island": "university-of-rhode-island",
  "umass boston": "university-of-massachusetts-boston",
  "umass lowell": "university-of-massachusetts-lowell",
  "suny albany": "university-at-albany-suny",
  "ualbany": "university-at-albany-suny",
  "njit": "new-jersey-institute-of-technology",
  "temple": "temple-university",
  "drexel": "drexel-university",
  "lehigh": "lehigh-university",
  "george mason": "george-mason-university",
  "gmu": "george-mason-university",
  "vcu": "virginia-commonwealth-university",
  "old dominion": "old-dominion-university",
  "unc charlotte": "university-of-north-carolina-at-charlotte",
  "uncc": "university-of-north-carolina-at-charlotte",
  "unc greensboro": "university-of-north-carolina-at-greensboro",
  "georgia state": "georgia-state-university",
  "gsu": "georgia-state-university",
  "uab": "university-of-alabama-at-birmingham",
  "usf": "university-of-south-florida",
  "fiu": "florida-international-university",
  "fau": "florida-atlantic-university",
  "ut arlington": "university-of-texas-at-arlington",
  "uta": "university-of-texas-at-arlington",
  "utsa": "university-of-texas-at-san-antonio",
  "utep": "university-of-texas-at-el-paso",
  "university of houston": "university-of-houston",
  "texas tech": "texas-tech-university",
  "texas state": "texas-state-university",
  "unt": "university-of-north-texas",
  "baylor": "baylor-university",
  "smu": "southern-methodist-university",
  "tcu": "texas-christian-university",
  "uic": "university-of-illinois-chicago",
  "university of illinois at chicago": "university-of-illinois-chicago",
  "depaul": "depaul-university",
  "loyola university chicago": "loyola-university-chicago",
  "wayne state": "wayne-state-university",
  "western michigan": "western-michigan-university",
  "michigan tech": "michigan-technological-university",
  "ohio university": "ohio-university",
  "university of cincinnati": "university-of-cincinnati",
  "kent state": "kent-state-university",
  "miami university": "miami-university",
  "bowling green": "bowling-green-state-university",
  "university of akron": "university-of-akron",
  "university of toledo": "university-of-toledo",
  "marquette": "marquette-university",
  "uw milwaukee": "university-of-wisconsin-milwaukee",
  "missouri s t": "missouri-university-of-science-and-technology",
  "mizzou": "university-of-missouri",
  "university of missouri": "university-of-missouri",
  "saint louis university": "saint-louis-university",
  "colorado school of mines": "colorado-school-of-mines",
  "university of denver": "university-of-denver",
  "sdsu": "san-diego-state-university",
  "sjsu": "san-jose-state-university",
  "sfsu": "san-francisco-state-university",
  "cal poly": "california-polytechnic-state-university",
  "cal poly slo": "california-polytechnic-state-university",
  "csulb": "california-state-university-long-beach",
  "csuf": "california-state-university-fullerton",
  "csun": "california-state-university-northridge",
  "santa clara": "santa-clara-university",
  "portland state": "portland-state-university",
  "university of hawaii at manoa": "university-of-hawaii-at-manoa",
  "university of hawaii": "university-of-hawaii-at-manoa",
  "stevens institute of technology": "stevens-institute-of-technology",
  "clarkson": "clarkson-university",
  "syracuse": "syracuse-university",
  "brandeis": "brandeis-university",
  "clark university": "clark-university",
  "howard university": "howard-university",
  "american university": "american-university",
  "wake forest": "wake-forest-university",
  "byu": "brigham-young-university",
  "simon fraser": "simon-fraser-university",
  "sfu": "simon-fraser-university",
  "university of calgary": "university-of-calgary",
  "university of victoria": "university-of-victoria",
  "uvic": "university-of-victoria",
  "university of manitoba": "university-of-manitoba",
  "university of saskatchewan": "university-of-saskatchewan",
  "carleton university": "carleton-university",
  "university of ottawa": "university-of-ottawa",
  "uottawa": "university-of-ottawa",
  "york university": "york-university",
  "concordia university": "concordia-university",
  "dalhousie": "dalhousie-university",
  "university of guelph": "university-of-guelph",
  "memorial university": "memorial-university-of-newfoundland",
  "university of leeds": "university-of-leeds",
  "university of liverpool": "university-of-liverpool",
  "newcastle university": "newcastle-university",
  "university of sheffield": "university-of-sheffield",
  "cardiff university": "cardiff-university",
  "university of southampton": "university-of-southampton",
  "university of exeter": "university-of-exeter",
  "university of york": "university-of-york",
  "queen mary university of london": "queen-mary-university-of-london",
  "university of sussex": "university-of-sussex",
  "university of surrey": "university-of-surrey",
  "lancaster university": "lancaster-university",
  "loughborough university": "loughborough-university",
  "university of leicester": "university-of-leicester",
  "university of reading": "university-of-reading",
  "university of east anglia": "university-of-east-anglia",
  "university of strathclyde": "university-of-strathclyde",
  "university of aberdeen": "university-of-aberdeen",
  "university of dundee": "university-of-dundee",
  "swansea university": "swansea-university",
  "university of kent": "university-of-kent",
  "university of essex": "university-of-essex",
  "royal holloway": "royal-holloway-university-of-london",
  "brunel university": "brunel-university-london",
  "macquarie university": "macquarie-university",
  "rmit": "rmit-university",
  "deakin university": "deakin-university",
  "curtin university": "curtin-university",
  "griffith university": "griffith-university",
  "la trobe university": "la-trobe-university",
  "university of otago": "university-of-otago",
  "university of canterbury": "university-of-canterbury",
  "victoria university of wellington": "victoria-university-of-wellington",
  "rwth aachen": "rwth-aachen-university",
  "tu dresden": "dresden-university-of-technology",
  "tu darmstadt": "technical-university-of-darmstadt",
  "tu berlin": "technical-university-of-berlin",
  "university of bonn": "university-of-bonn",
  "university of cologne": "university-of-cologne",
  "university of freiburg": "university-of-freiburg",
  "university of tubingen": "university-of-tubingen",
  "university of gottingen": "university-of-gottingen",
  "university of hamburg": "university-of-hamburg",
  "university of stuttgart": "university-of-stuttgart",
  "university of mannheim": "university-of-mannheim",
  "university of groningen": "university-of-groningen",
  "utrecht university": "utrecht-university",
  "leiden university": "leiden-university",
  "maastricht university": "maastricht-university",
  "tilburg university": "tilburg-university",
  "university of twente": "university-of-twente",
  "eindhoven university of technology": "eindhoven-university-of-technology",
  "uppsala university": "uppsala-university",
  "lund university": "lund-university",
  "university of gothenburg": "university-of-gothenburg",
  "chalmers": "chalmers-university-of-technology",
  "aalto university": "aalto-university",
  "university of oslo": "university-of-oslo",
  "aarhus university": "aarhus-university",
  "university of vienna": "university-of-vienna",
  "university of padua": "university-of-padua",
  "university of bologna": "university-of-bologna",
  "university of pisa": "university-of-pisa",
  "university of trento": "university-of-trento",
  "university of barcelona": "university-of-barcelona",
  "pompeu fabra": "pompeu-fabra-university",
  "carlos iii": "charles-iii-university-of-madrid",
  "university of warsaw": "university-of-warsaw",
  "charles university": "charles-university",
  "university of basel": "university-of-basel",
  "university of geneva": "university-of-geneva",
  "university of lausanne": "university-of-lausanne",
  "university of bern": "university-of-bern",
};

function resolveUniversity(rawName) {
  const ke = normExact(rawName);
  if (!ke || ke.length < 2) return null;
  if (EXTRA_ALIASES[ke] && bySlug.has(EXTRA_ALIASES[ke])) return bySlug.get(EXTRA_ALIASES[ke]);
  if (exactMap.has(ke)) return exactMap.get(ke);
  const kl = norm(rawName);
  if (EXTRA_ALIASES[kl] && bySlug.has(EXTRA_ALIASES[kl])) return bySlug.get(EXTRA_ALIASES[kl]);
  if (looseMap.has(kl)) return looseMap.get(kl);
  // Try stripping campus/city after comma or dash (e.g. "University of Colorado, Denver")
  const head = normExact(String(rawName || "").split(/[,(]/)[0]);
  if (head.length >= 6) {
    if (EXTRA_ALIASES[head] && bySlug.has(EXTRA_ALIASES[head])) return bySlug.get(EXTRA_ALIASES[head]);
    if (exactMap.has(head)) return exactMap.get(head);
  }
  return null;
}

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function cleanStr(s) {
  return String(s || "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseDateYear(dateStr, degStr) {
  const m = String(dateStr || "").match(/(20[012]\d)/);
  if (m) return Number(m[1]);
  const s = String(degStr || "").match(/\([FS](\d{2})\)/i);
  if (s) return 2000 + Number(s[1]);
  return 0;
}

function mapDecision(dec) {
  const d = String(dec || "").toLowerCase().trim();
  if (d === "accepted") return "합격";
  if (d === "rejected") return "불합격";
  if (d === "wait listed" || d === "waitlisted") return "대기";
  if (d === "interview" || d === "other") return "지원";
  return null;
}

async function main() {
  console.log(`=== LONG-TAIL GRADCAFE CSV HARVEST (0-DB / <${LOW_DB_THRESHOLD} DB schools, maxPerSchool=${MAX_PER_SCHOOL}, maxTotal=${MAX_TOTAL}) ===`);
  const listRes = await fetch("https://api.github.com/repos/evansrjames/gradcafe-admissions-data/contents", {
    headers: { "User-Agent": "CrossAdmitLongTailHarvest/1.0" },
  });
  if (!listRes.ok) throw new Error(`GitHub API ${listRes.status}`);
  const files = (await listRes.json()).filter((f) => f.name.endsWith(".csv"));
  console.log(`Found ${files.length} CSVs`);

  // Collect best candidates per LOW-DB university!
  const bySchoolCandidates = new Map();
  let scanned = 0;
  let matchedLowDb = 0;

  for (const f of files) {
    const res = await fetch(f.download_url, { headers: { "User-Agent": "CrossAdmitLongTailHarvest/1.0" } });
    if (!res.ok) continue;
    const lines = (await res.text()).split(/\r?\n/);
    const majorLabel = f.name.replace(/\.csv$/i, "");

    for (const line of lines) {
      if (!line.trim()) continue;
      scanned++;
      const cols = parseCsvLine(line);
      if (cols.length < 13) continue;

      const [instRaw, progRaw, degRaw, decRaw, _method, decDate, gpaRaw, greVRaw, greQRaw, greAwRaw, _greSubj, originRaw, addDate, notesRaw] = cols;
      const u = resolveUniversity(instRaw);
      if (!u) continue;
      // Skip Korean schools (already 252/252 full!) and already-well-covered flagship schools!
      if (u.countryCode === "KR") continue;
      if ((currentDbCount.get(u.slug) || 0) >= LOW_DB_THRESHOLD) continue;

      const status = mapDecision(decRaw);
      if (!status) continue;
      const yr = parseDateYear(decDate || addDate, degRaw);
      if (yr < 2006 || yr > 2023) continue;

      const gpa = cleanStr(gpaRaw);
      const greV = cleanStr(greVRaw);
      const greQ = cleanStr(greQRaw);
      const greAw = cleanStr(greAwRaw);
      const notes = cleanStr(notesRaw);
      const degClean = cleanStr(degRaw).replace(/\([A-Z]\d{2}\)/i, "").trim() || "Graduate";
      const prog = cleanStr(progRaw) || majorLabel;

      const hash = crypto
        .createHash("sha1")
        .update(`lt|${u.slug}|${prog}|${degClean}|${yr}|${status}|${gpa}|${greV}|${greQ}|${notes.slice(0, 60)}`)
        .digest("hex")
        .slice(0, 14);
      const id = `gc-lt-${hash}`;
      if (existingIds.has(id)) continue;

      matchedLowDb++;
      const score =
        (status === "합격" ? 20 : status === "대기" ? 14 : status === "불합격" ? 12 : 8) +
        (gpa && gpa !== "NA" ? 18 : 0) +
        (greV && greV !== "NA" ? 12 : 0) +
        (notes.length >= 25 ? 25 : notes.length >= 10 ? 12 : 0) +
        (yr >= 2016 ? 10 : yr >= 2012 ? 5 : 0);

      let arr = bySchoolCandidates.get(u.slug);
      if (!arr) { arr = []; bySchoolCandidates.set(u.slug, arr); }
      arr.push({ id, u, prog, deg: degClean, status, yr, gpa, greV, greQ, greAw, notes, origin: cleanStr(originRaw), score });
    }
  }

  console.log(`Scanned ${scanned.toLocaleString()} rows | matched ${matchedLowDb.toLocaleString()} low-DB rows across ${bySchoolCandidates.size} distinct 0/low-DB universities!`);

  // Pick balanced records across ALL matched low-DB universities (prioritize non-US slightly higher + ensure EVERY school gets coverage!)
  const schoolSlugs = Array.from(bySchoolCandidates.keys()).sort((a, b) => {
    const ua = bySlug.get(a), ub = bySlug.get(b);
    const aNonUs = ua?.countryCode !== "US" ? 1 : 0;
    const bNonUs = ub?.countryCode !== "US" ? 1 : 0;
    if (aNonUs !== bNonUs) return bNonUs - aNonUs;
    return (bySchoolCandidates.get(b)?.length || 0) - (bySchoolCandidates.get(a)?.length || 0);
  });

  // Round-robin pass 1..MAX_PER_SCHOOL so every single discovered university gets represented before any hits cap!
  for (const slug of schoolSlugs) {
    const list = bySchoolCandidates.get(slug);
    list.sort((a, b) => b.score - a.score);
  }

  const selected = [];
  const seenLocal = new Set();
  const addedBySchool = new Map();
  const addedByCC = new Map();

  for (let round = 0; round < MAX_PER_SCHOOL && selected.length < MAX_TOTAL; round++) {
    for (const slug of schoolSlugs) {
      if (selected.length >= MAX_TOTAL) break;
      const list = bySchoolCandidates.get(slug);
      if (!list || round >= list.length) continue;
      const item = list[round];
      if (seenLocal.has(item.id)) continue;
      seenLocal.add(item.id);

      const greParts = [];
      if (item.greV && item.greV !== "NA" && item.greV !== "0") greParts.push(`V${item.greV}`);
      if (item.greQ && item.greQ !== "NA" && item.greQ !== "0") greParts.push(`Q${item.greQ}`);
      if (item.greAw && item.greAw !== "NA" && item.greAw !== "0") greParts.push(`AW${item.greAw}`);
      const greStr = greParts.length > 0 ? `GRE ${greParts.join(" / ")}` : "";
      const gpaClean = item.gpa && item.gpa !== "NA" && item.gpa !== "0" ? item.gpa : "";

      const admRec = {
        id: item.id,
        university: item.u.name.ko || item.u.name.en,
        universityEn: item.u.name.en,
        universitySlug: item.u.slug,
        major: item.prog.slice(0, 60),
        year: item.yr,
        admissionType: `Graduate (${item.deg})`,
        status: item.status,
        createdAt: `${item.yr}-03-15T12:00:00.000Z`,
        source: "archive",
        username: `gc_${item.id.slice(-6)}`,
        ...(gpaClean ? { gpa: { unweighted: gpaClean } } : {}),
        ...(greStr ? { testScores: { type: "기타", score: greStr } } : {}),
        ...(item.notes ? { review: item.notes.slice(0, 420) } : {}),
        likes: 0,
        comments: [],
      };
      selected.push(admRec);
      addedBySchool.set(slug, (addedBySchool.get(slug) || 0) + 1);
      const cc = item.u.countryCode || "XX";
      addedByCC.set(cc, (addedByCC.get(cc) || 0) + 1);
    }
  }

  const merged = [...existingAdms, ...selected];
  fs.writeFileSync(path.join(DATA_DIR, "all-admissions.json"), JSON.stringify(merged), "utf8");

  console.log(`\nAdded ${selected.length} REAL GradCafe historical records across ${addedBySchool.size} previously 0/low-DB universities!`);
  console.log("By country (top 20):", [...addedByCC.entries()].sort((a,b) => b[1]-a[1]).slice(0, 20).map(([k,v]) => `${k}:${v}`).join(", "));
  const sampleNew = [...addedBySchool.entries()].slice(0, 25).map(([s, c]) => `${s}(+${c})`).join(", ");
  console.log("Sample newly lit-up universities:", sampleNew);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
