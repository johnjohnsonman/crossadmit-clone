/**
 * Audits, deduplicates, and atomically merges staged long-tail harvest files
 * into data/all-admissions.json, printing detailed before/after country coverage.
 */
import fs from "fs";
import path from "path";

const DATA_DIR = path.resolve(process.cwd(), "data");
const unis = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "universities.json"), "utf8"));
const bySlug = new Map(unis.map((u) => [u.slug, u]));
const existingAdms = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "all-admissions.json"), "utf8"));
const existingCas = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "crossadmit.json"), "utf8"));

const stageFiles = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const DRY_RUN = process.argv.includes("--dry-run");

const VALID_STATUS = new Set(["등록", "합격", "불합격", "대기", "지원"]);
const JP_BAD_RE = /合格できるレベル|合格した場合|受かった場合|受かったとしたら|合格したとしたら|としたらどちら|だとしたら|受かりますか|合格できますか|合格最低点|合格発表は|勉強法|参考書|偏差値いくつ/;

function refineJpRecord(r, u) {
  const rev = String(r.review || "");
  if (!rev) return true;
  if (JP_BAD_RE.test(rev)) return false;

  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const ja = String(u.name?.ja || "").trim();
  if (!ja) return true;
  const shortJa = ja.endsWith("大学") && ja.length >= 4 ? ja.slice(0, -1) : ja;
  const pat = `(?:${esc(ja)}|${esc(shortJa)})`;

  // Target explicitly admitted (including "X（合格）", "Xは受かり", "Xに合格")
  const targetAdmittedRe = new RegExp(`${pat}(?:（合格）|\\(合格\\)|(?:に|は|が|も|を|へ|から|の).{0,14}(?:合格しました|合格した|合格を|受かりまし|受かった|受かり))`);
  // Target explicitly rejected (including stem form "Xに落ちYに受かり")
  const targetRejectedRe = new RegExp(`${pat}(?:（不合格）|\\(不合格\\)|(?:に|は|が|も|を|へ).{0,18}(?:落ちまし|落ちた|落ち(?!る|たら|てい)|不合格))`);
  // Target explicitly waitlisted
  const targetWaitlistRe = new RegExp(`${pat}.{0,16}(?:補欠合格(?:でした|になり|になった|候補|待ち)|補欠(?:でした|になり|になった|候補|待ち))`);

  if (targetWaitlistRe.test(rev) && !/繰り上げ合格しました/.test(rev)) {
    r.status = "대기";
    delete r.alsoAdmitted;
  } else if (targetRejectedRe.test(rev) && !targetAdmittedRe.test(rev)) {
    r.status = "불합격";
    delete r.alsoAdmitted;
  } else if (targetAdmittedRe.test(rev)) {
    r.status = "합격";
  }
  return true;
}

const existingIds = new Set(existingAdms.map((a) => a.id));
const existingFp = new Set();
for (const a of existingAdms) {
  existingFp.add(`${a.universitySlug}|${a.year}|${(a.major || "").toLowerCase().slice(0, 28)}|${a.status}|${(a.review || "").toLowerCase().slice(0, 45)}`);
}

// Compute counts BEFORE this merge (excluding gc-lt-* as well to show full session delta!)
function countCoverage(admsList, includeGcLt = true) {
  const counts = new Map();
  for (const a of admsList) {
    if (!includeGcLt && String(a.id || "").startsWith("gc-lt-")) continue;
    if (a.universitySlug && bySlug.has(a.universitySlug)) {
      counts.set(a.universitySlug, (counts.get(a.universitySlug) || 0) + 1);
    }
  }
  for (const c of existingCas) {
    if (c.enrolledSlug && bySlug.has(c.enrolledSlug)) counts.set(c.enrolledSlug, (counts.get(c.enrolledSlug) || 0) + 1);
    for (const s of c.admittedSlugs || []) {
      if (bySlug.has(s)) counts.set(s, (counts.get(s) || 0) + 1);
    }
  }
  return counts;
}

const baselineCounts = countCoverage(existingAdms, false);
const preMergeCounts = countCoverage(existingAdms, true);

const accepted = [];
let skippedDup = 0;
let skippedInvalid = 0;

for (const filePath of stageFiles) {
  if (!fs.existsSync(filePath)) {
    console.warn(`Missing staged file: ${filePath}`);
    continue;
  }
  const rows = JSON.parse(fs.readFileSync(filePath, "utf8"));
  let fileAdded = 0;
  for (const r of rows) {
    if (!r || !r.id || !r.universitySlug || !bySlug.has(r.universitySlug)) {
      skippedInvalid++;
      continue;
    }
    const u = bySlug.get(r.universitySlug);
    if (u.countryCode === "KR") {
      skippedInvalid++;
      continue;
    }
    if (!VALID_STATUS.has(r.status)) {
      skippedInvalid++;
      continue;
    }
    if (!r.year || r.year < 2006 || r.year > 2027) {
      skippedInvalid++;
      continue;
    }
    if (r.id.startsWith("yj-jp-")) {
      if (!refineJpRecord(r, u)) {
        skippedInvalid++;
        continue;
      }
    }
    if (existingIds.has(r.id)) {
      skippedDup++;
      continue;
    }
    const fp = `${r.universitySlug}|${r.year}|${(r.major || "").toLowerCase().slice(0, 28)}|${r.status}|${(r.review || "").toLowerCase().slice(0, 45)}`;
    if (existingFp.has(fp)) {
      skippedDup++;
      continue;
    }

    // Sanitize alsoAdmitted (never include self)
    if (Array.isArray(r.alsoAdmitted)) {
      const selfNames = new Set([u.name?.ko, u.name?.en, u.name?.ja, u.slug].filter(Boolean));
      r.alsoAdmitted = [...new Set(r.alsoAdmitted.filter((x) => x && !selfNames.has(x)))];
      if (r.alsoAdmitted.length === 0) delete r.alsoAdmitted;
    }

    existingIds.add(r.id);
    existingFp.add(fp);
    accepted.push(r);
    fileAdded++;
  }
  console.log(`Loaded ${path.basename(filePath)}: ${rows.length} rows -> accepted ${fileAdded}`);
}

const merged = [...existingAdms, ...accepted];
const finalCounts = countCoverage(merged, true);

// Print full country coverage comparison (Pre-Harvest Baseline -> Final)
const byCC = new Map();
for (const u of unis) {
  const cc = u.countryCode || "XX";
  if (!byCC.has(cc)) byCC.set(cc, { country: u.country, total: 0, baseHas: 0, finalHas: 0, newlyLit: 0, newRecs: 0 });
  const b = byCC.get(cc);
  b.total++;
  const bN = baselineCounts.get(u.slug) || 0;
  const fN = finalCounts.get(u.slug) || 0;
  if (bN > 0) b.baseHas++;
  if (fN > 0) b.finalHas++;
  if (bN === 0 && fN > 0) b.newlyLit++;
}
for (const r of [...existingAdms.filter((x) => String(x.id || "").startsWith("gc-lt-")), ...accepted]) {
  const cc = bySlug.get(r.universitySlug)?.countryCode || "XX";
  if (byCC.has(cc)) byCC.get(cc).newRecs++;
}

const baseTotalUnis = [...byCC.values()].reduce((s, v) => s + v.baseHas, 0);
const finalTotalUnis = [...byCC.values()].reduce((s, v) => s + v.finalHas, 0);
const totalNewlyLit = [...byCC.values()].reduce((s, v) => s + v.newlyLit, 0);
const totalSessionNewRecs = [...byCC.values()].reduce((s, v) => s + v.newRecs, 0);

console.log(`\n=== MERGE SUMMARY (${DRY_RUN ? "DRY RUN" : "APPLY"}) ===`);
console.log(`Newly accepted in this merge: ${accepted.length} | skipped dup: ${skippedDup} | skipped invalid: ${skippedInvalid}`);
console.log(`Total all-admissions.json: ${existingAdms.length} -> ${merged.length}`);
console.log(`Total session new REAL records (H1+H2A+H2B+H3): +${totalSessionNewRecs}`);
console.log(`Universities with >=1 DB: ${baseTotalUnis} -> ${finalTotalUnis} (+${totalNewlyLit} previously 0-DB universities lit up!)\n`);

const rowsPrint = [...byCC.entries()]
  .filter(([, v]) => v.newlyLit > 0 || v.newRecs > 0)
  .sort((a, b) => b[1].newlyLit - a[1].newlyLit || b[1].newRecs - a[1].newRecs);

console.log("Country | Total Unis | Before DB Unis | After DB Unis | Newly Lit 0-DB | New Real Recs");
console.log("--------|------------|----------------|---------------|----------------|--------------");
for (const [cc, v] of rowsPrint.slice(0, 30)) {
  console.log(`${cc.padEnd(7)} | ${String(v.total).padStart(10)} | ${String(v.baseHas).padStart(14)} | ${String(v.finalHas).padStart(13)} | +${String(v.newlyLit).padStart(13)} | +${String(v.newRecs).padStart(12)}`);
}

if (!DRY_RUN) {
  const jsonStr = JSON.stringify(merged);
  const mb = (Buffer.byteLength(jsonStr, "utf8") / (1024 * 1024)).toFixed(2);
  fs.writeFileSync(path.join(DATA_DIR, "all-admissions.json"), jsonStr, "utf8");
  console.log(`\nWrote data/all-admissions.json (${mb} MB, ${merged.length} records).`);
}
