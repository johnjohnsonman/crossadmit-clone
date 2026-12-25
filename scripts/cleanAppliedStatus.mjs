import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const unis = JSON.parse(fs.readFileSync(path.join(ROOT, "data/universities-lite.json"), "utf8"));
const legacyRecords = JSON.parse(fs.readFileSync(path.join(ROOT, "data/legacy-records.json"), "utf8"));
const admPath = path.join(ROOT, "data/all-admissions.json");
const caPath = path.join(ROOT, "data/crossadmit.json");

const adm = JSON.parse(fs.readFileSync(admPath, "utf8"));
const ca = JSON.parse(fs.readFileSync(caPath, "utf8"));

const BRANCH_REMAP = {
  "한양대학교(ERICA)": "한양대학교 ERICA",
  "고려대학교(세종캠)": "고려대학교 세종캠퍼스",
  "연세대학교(미래캠)": "연세대학교 미래캠퍼스",
  "연세대학교(원주캠)": "연세대학교 미래캠퍼스",
  "동국대학교(경주캠)": "동국대학교 WISE캠퍼스",
  "건국대학교(글로컬캠)": "건국대학교 글로컬캠퍼스",
  "홍익대학교(세종캠)": "홍익대학교(세종캠)",
};

const uniBySlug = new Map();
const uniByName = new Map();
for (const u of unis) {
  uniBySlug.set(u.slug.toLowerCase(), u);
  uniByName.set(u.name.ko.toLowerCase(), u);
  uniByName.set(u.name.en.toLowerCase(), u);
  uniByName.set(u.shortName.toLowerCase(), u);
  const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
  if (stripped && !uniByName.has(stripped)) uniByName.set(stripped, u);
}

function resolveUni(nameOrSlug) {
  if (!nameOrSlug) return null;
  const raw = BRANCH_REMAP[String(nameOrSlug).trim()] || String(nameOrSlug).trim();
  const k = raw.toLowerCase();
  return uniBySlug.get(k) || uniByName.get(k) || uniByName.get(k.replace(/\([^)]*캠\)$/, "").trim()) || null;
}

function canonicalKey(nameOrSlug) {
  const u = resolveUni(nameOrSlug);
  return u ? u.slug.toLowerCase() : String(nameOrSlug || "").trim().toLowerCase();
}

function addUniqueByKey(arr, value) {
  const k = canonicalKey(value);
  if (k && !arr.some((x) => canonicalKey(x) === k)) arr.push(value);
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getAliases(nameOrSlug) {
  const u = resolveUni(nameOrSlug);
  const set = new Set();
  if (u) {
    if (u.name.en.length >= 3) set.add(u.name.en.toLowerCase());
    if (u.shortName.length >= 2 && u.shortName.toLowerCase() !== "u") set.add(u.shortName.toLowerCase());
    const koBase = u.name.ko.replace(/\([^)]*캠\)$/, "").trim();
    if (koBase.length >= 2) set.add(koBase.toLowerCase());
  } else if (nameOrSlug) {
    set.add(String(nameOrSlug).trim().toLowerCase());
  }
  return Array.from(set).filter((a) => a.length >= 2);
}

function isAppliedOnlyInStructuredSection(schoolName, fullText) {
  if (!fullText || fullText.length < 10) return false;
  const sectionRe = /\b(accept(?:ed|ances?)?|admit(?:ted|s)?|got\s+in(?:to)?|waitlist(?:ed|s)?|wl|reject(?:ed|ions?)?|denied|applied|pending|waiting(?:\s+on)?|interview(?:ed|s)?)\s*[:\-–—]/gi;
  const headers = [];
  let m;
  while ((m = sectionRe.exec(fullText)) !== null) {
    const w = m[1].toLowerCase();
    let kind = "OTHER";
    if (/accept|admit|got\s+in/.test(w)) kind = "ADMIT";
    else if (/applied|pending|waiting|interview/.test(w)) kind = "APPLIED";
    headers.push({ kind, start: m.index, contentStart: m.index + m[0].length });
  }
  if (!headers.some((h) => h.kind === "APPLIED")) return false;
  const aliases = getAliases(schoolName);
  let inAdmit = false;
  let inApplied = false;
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    const nextStart = i + 1 < headers.length ? headers[i + 1].start : fullText.length;
    let seg = fullText.slice(h.contentStart, Math.min(nextStart, h.contentStart + 500));
    const dbl = seg.indexOf("\n\n");
    if (dbl > 0) seg = seg.slice(0, dbl);
    for (const a of aliases) {
      const re = /^[a-z0-9 .-]+$/i.test(a)
        ? new RegExp(`(?<![a-z0-9])${escapeRe(a)}(?![a-z0-9])`, "i")
        : new RegExp(escapeRe(a), "i");
      if (re.test(seg)) {
        if (h.kind === "ADMIT") inAdmit = true;
        else if (h.kind === "APPLIED") inApplied = true;
      }
    }
  }
  return inApplied && !inAdmit;
}

// Strict high-precision detector for posts where the applicant explicitly has NOT received an admission yet
const STRICT_PENDING_ONLY_RE =
  /\b(possible\s+to\s+still\s+get\s+an?\s+admit|haven'?t\s+heard\s+back|waiting\s+(?:to\s+hear\s+back|for\s+(?:my\s+)?(?:decision|results?))|still\s+waiting\s+(?:on|for)|chance\s+me|chanceme|just\s+submitted\s+my\s+app|doubts?\s+regarding\s+.*application|interview\s+invite\s+(?:only|at|from)|did\s+anyone\s+hear\s+back)\b/i;

const CONFIRMED_ADMIT_GUARD_RE =
  /\b(accepted|admitted|got\s+in(?:to)?|committed|enrolled|attending|received\s+an?\s+offer|offer\s+of\s+admission|chose\s+|choosing\s+between|deciding\s+between|wwyd|i\s+was\s+admitted|i\s+got\s+accepted|admit\s+day|my\s+acceptances)\b/i;

const legacyById = new Map(legacyRecords.map((r) => [String(r.legacyId), r]));

const stats = {
  legacyAppliedSchoolsAddedAdm: 0,
  legacyAppliedSchoolsAddedCa: 0,
  legacyPrimarySetApplied: 0,
  enSectionMovedAppliedAdm: 0,
  enSectionMovedAppliedCa: 0,
  strictPendingPrimarySetApplied: 0,
};

// 1. Update all-admissions.json
const admAppliedOnlyIds = new Set();
for (const r of adm) {
  const also = Array.isArray(r.alsoAdmitted) ? [...r.alsoAdmitted] : [];
  const applied = Array.isArray(r.appliedSchools) ? [...r.appliedSchools] : [];
  const rjKeys = new Set((r.rejectedSchools || []).map(canonicalKey));
  const wlKeys = new Set((r.waitlistedSchools || []).map(canonicalKey));
  const primaryKey = canonicalKey(r.universitySlug || r.university);

  // Rule A: Restore legacy-records.json '지원' schools & '지원'-only primary status
  const legMatch = String(r.id || "").match(/^legacy-adm-(\d+)$/);
  if (legMatch && legacyById.has(legMatch[1])) {
    const lr = legacyById.get(legMatch[1]);
    const hasPos = (lr.schools || []).some(
      (s) => s.status === "등록" || s.status === "합격" || s.status === "졸업"
    );
    const appSchools = (lr.schools || []).filter((s) => s.status === "지원");
    if (!hasPos && appSchools.length > 0 && r.status !== "불합격" && r.status !== "대기") {
      r.status = "지원";
      stats.legacyPrimarySetApplied++;
      admAppliedOnlyIds.add(r.id);
    }
    for (const sc of appSchools) {
      const cleanName = BRANCH_REMAP[sc.name] || sc.name;
      const sk = canonicalKey(cleanName);
      if (sk && sk !== primaryKey && !rjKeys.has(sk) && !wlKeys.has(sk)) {
        const beforeLen = applied.length;
        addUniqueByKey(applied, cleanName);
        if (applied.length > beforeLen) stats.legacyAppliedSchoolsAddedAdm++;
      }
    }
  }

  // Rule B: English structured Applied/Pending/Waiting/Interview section -> move from alsoAdmitted to appliedSchools
  const revText = r.review || "";
  if (also.length > 0 && revText.length >= 15) {
    const keptAlso = [];
    for (const s of also) {
      if (isAppliedOnlyInStructuredSection(s, revText)) {
        addUniqueByKey(applied, s);
        stats.enSectionMovedAppliedAdm++;
      } else {
        keptAlso.push(s);
      }
    }
    r.alsoAdmitted = keptAlso;
  }

  // Rule C: Strict unconfirmed / pending-only primary post -> status = "지원"
  if (
    r.status !== "불합격" &&
    r.status !== "대기" &&
    r.status !== "지원" &&
    STRICT_PENDING_ONLY_RE.test(revText) &&
    !CONFIRMED_ADMIT_GUARD_RE.test(revText)
  ) {
    r.status = "지원";
    stats.strictPendingPrimarySetApplied++;
    admAppliedOnlyIds.add(r.id);
    for (const s of r.alsoAdmitted || []) addUniqueByKey(applied, s);
    r.alsoAdmitted = [];
  }

  // Ensure zero overlap between alsoAdmitted and appliedSchools
  const aplKeys = new Set(applied.map(canonicalKey));
  if (aplKeys.size > 0 && Array.isArray(r.alsoAdmitted)) {
    r.alsoAdmitted = r.alsoAdmitted.filter((s) => !aplKeys.has(canonicalKey(s)));
  }

  if (applied.length > 0) r.appliedSchools = applied;
}

// 2. Update crossadmit.json (restore legacy '지원' into appliedUniversities + move section-applied schools)
for (const r of ca) {
  const regKey = canonicalKey(r.registeredSlug || r.registeredUniversity);
  const admList = Array.isArray(r.admittedUniversities) ? [...r.admittedUniversities] : [];
  const applied = Array.isArray(r.appliedUniversities) ? [...r.appliedUniversities] : [];
  const rjKeys = new Set((r.rejectedUniversities || []).map(canonicalKey));
  const wlKeys = new Set((r.waitlistedUniversities || []).map(canonicalKey));

  const legMatch = String(r.id || "").match(/^(?:legacy-ca-|bridge-legacy-adm-)(\d+)$/);
  if (legMatch && legacyById.has(legMatch[1])) {
    const lr = legacyById.get(legMatch[1]);
    for (const sc of (lr.schools || []).filter((x) => x.status === "지원")) {
      const cleanName = BRANCH_REMAP[sc.name] || sc.name;
      const sk = canonicalKey(cleanName);
      if (sk && sk !== regKey && !rjKeys.has(sk) && !wlKeys.has(sk)) {
        const beforeLen = applied.length;
        addUniqueByKey(applied, cleanName);
        if (applied.length > beforeLen) stats.legacyAppliedSchoolsAddedCa++;
      }
    }
  }

  const revText = `${r.review || ""}\n${r.quote || ""}`;
  if (admList.length > 1 && revText.length >= 15) {
    const keptAdm = [];
    for (const s of admList) {
      const sk = canonicalKey(s);
      if (sk !== regKey && isAppliedOnlyInStructuredSection(s, revText)) {
        addUniqueByKey(applied, s);
        if (r.admittedMajors && r.admittedMajors[s]) delete r.admittedMajors[s];
        stats.enSectionMovedAppliedCa++;
      } else {
        keptAdm.push(s);
      }
    }
    r.admittedUniversities = keptAdm;
    if (Array.isArray(r.admittedSlugs)) {
      r.admittedSlugs = keptAdm.map((x) => resolveUni(x)?.slug).filter(Boolean);
    }
  }

  // Ensure zero overlap
  const aplKeys = new Set(applied.map(canonicalKey));
  if (aplKeys.size > 0) {
    r.admittedUniversities = (r.admittedUniversities || []).filter(
      (s) => canonicalKey(s) === regKey || !aplKeys.has(canonicalKey(s))
    );
    if (Array.isArray(r.admittedSlugs)) {
      r.admittedSlugs = r.admittedUniversities.map((x) => resolveUni(x)?.slug).filter(Boolean);
    }
    r.appliedUniversities = applied;
    r.appliedSlugs = applied.map((x) => resolveUni(x)?.slug).filter(Boolean);
  }
}

console.log("=== APPLIED STATUS CLEANUP SUMMARY ===");
console.log(stats);

fs.writeFileSync(admPath, JSON.stringify(adm));
fs.writeFileSync(caPath, JSON.stringify(ca));
console.log("Saved updated data/all-admissions.json and data/crossadmit.json!");
