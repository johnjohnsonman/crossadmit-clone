import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "../lib/types";

/**
 * Cross-Admit Data Integrity Purification Script
 * ----------------------------------------------
 * Eliminates waitlisted/rejected/pending/spam contamination from old scraped Reddit
 * & bridge-* records across data/crossadmit.json and data/all-admissions.json so
 * head-to-head Cross-Admit statistics ONLY count verified dual-admitted students!
 */

const DATA_DIR = path.join(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");

const SCRAPED_CA_PREFIX_RE =
  /^(?:bridge-(?:v\d|g\d|m\d|pub|legacy)|v[2-6][a-z]?-|g\d+-|m\d+-|pub-|legacy-ca-)/i;
const SCRAPED_ADM_PREFIX_RE =
  /^(?:v[2-6][a-z]?-|g\d+-|m\d+-|pub-|legacy-adm-)/i;

// Non-admit spam, ads, advice requests, AMAs, or discussion posts mistakenly scraped as admits
const NON_ADMIT_SPAM_RE =
  /essay editing|editing services|tutoring service|what are things you wished|dear high schoolers|clueless, first-gen|question about university|chance me|reposting from a chance|need some input|should i apply|should i change my decision|\bama\b|ask me anything|worried i made the wrong choice|business plug|dm me if you're still in hs/i;

// Single-admit or pending-decision posts that CANNOT be valid multi-school Cross-Admits
const NOT_CROSSADMIT_RE =
  /goes \d+\/\d+ on safeties|\[will update\]|one is enough|only got into one|accepted ea [^,\n]{2,30}[:!)\s]*$|pending:\s*[a-z]/i;

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildSchoolAliases(u: UniversityProfile): string[] {
  const out = new Set<string>();
  const add = (s?: string) => {
    const clean = (s || "").trim();
    if (clean.length >= 3) out.add(clean);
  };
  add(u.name.en);
  add(u.shortName);
  // Common Reddit aliases
  const slugAliases: Record<string, string[]> = {
    harvard: ["Harvard", "HLS", "HBS"],
    stanford: ["Stanford", "SLS", "GSB"],
    mit: ["MIT"],
    yale: ["Yale", "YLS"],
    princeton: ["Princeton"],
    uchicago: ["UChicago", "University of Chicago", "U of Chicago", "UChi"],
    columbia: ["Columbia", "CLS"],
    upenn: ["UPenn", "Penn", "Wharton"],
    cornell: ["Cornell"],
    brown: ["Brown"],
    dartmouth: ["Dartmouth"],
    duke: ["Duke"],
    northwestern: ["Northwestern", "NU"],
    "uc-berkeley": ["UC Berkeley", "Berkeley", "UCB", "Cal"],
    ucla: ["UCLA"],
    ucsd: ["UCSD"],
    ucsb: ["UCSB"],
    uci: ["UCI"],
    nyu: ["NYU", "Stern"],
    cmu: ["CMU", "Carnegie Mellon"],
    jhu: ["Johns Hopkins", "JHU", "Hopkins"],
    umich: ["UMich", "University of Michigan", "Michigan"],
    uva: ["UVA", "University of Virginia"],
    unc: ["UNC", "Chapel Hill"],
    vanderbilt: ["Vanderbilt", "Vandy"],
    washu: ["WashU", "Washington University"],
    rice: ["Rice"],
    georgetown: ["Georgetown", "GULC"],
    usc: ["USC"],
    bu: ["Boston University", "BU"],
    northeastern: ["Northeastern", "NEU"],
    gatech: ["Georgia Tech", "GaTech"],
    uiuc: ["UIUC"],
    "ut-austin": ["UT Austin"],
    caltech: ["Caltech"],
    oxford: ["Oxford"],
    cambridge: ["Cambridge"],
  };
  for (const a of slugAliases[u.slug] || []) out.add(a);
  return [...out];
}

/**
 * Inspect review text to find any school explicitly marked Waitlisted, Rejected,
 * Deferred, Pending, or Withdrawn — so it NEVER pollutes admittedSlugs!
 */
function findNonAdmittedSlugsInText(
  text: string,
  candidateSlugs: string[],
  aliasMap: Map<string, string[]>
): { waitlisted: Set<string>; rejected: Set<string>; pending: Set<string> } {
  const waitlisted = new Set<string>();
  const rejected = new Set<string>();
  const pending = new Set<string>();
  if (!text || candidateSlugs.length === 0) return { waitlisted, rejected, pending };

  // 1. Extract explicit section slices if present (e.g. "Waitlisted: ... Rejected: ... Pending: ...")
  const sectionPattern =
    /(?:^|\n|\s)(?:\*\*)?(Waitlist(?:ed|s)?|Reject(?:ed|ions|s)?|Denied|Pending|Deferred|Waiting on)(?:\*\*)?\s*[:\-–—]\s*([^\n]{2,400})/gi;
  const wlChunks: string[] = [];
  const rjChunks: string[] = [];
  const pdChunks: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = sectionPattern.exec(text)) !== null) {
    const label = m[1].toLowerCase();
    const chunk = m[2];
    if (label.startsWith("waitlist")) wlChunks.push(chunk);
    else if (label.startsWith("reject") || label.startsWith("denied")) rjChunks.push(chunk);
    else pdChunks.push(chunk);
  }
  const wlText = wlChunks.join(" | ");
  const rjText = rjChunks.join(" | ");
  const pdText = pdChunks.join(" | ");

  for (const slug of candidateSlugs) {
    const aliases = aliasMap.get(slug) || [slug];
    for (const alias of aliases) {
      const esc = escapeRe(alias);
      const wordRe = new RegExp(`\\b${esc}\\b`, "i");

      if (wlText && wordRe.test(wlText)) waitlisted.add(slug);
      if (rjText && wordRe.test(rjText)) rejected.add(slug);
      if (pdText && wordRe.test(pdText)) pending.add(slug);

      // 2. Inline patterns like "Harvard (WL)", "Harvard - Waitlisted", "Waitlisted at Harvard", "Rejected from Harvard"
      const inlineWL = new RegExp(
        `(?:\\b${esc}\\b[^.\\n]{0,28}(?:waitlist|\\bwl\\b)|(?:waitlisted|waitlist)\\s+(?:at|from|by|to)?\\s*\\b${esc}\\b)`,
        "i"
      );
      const inlineRJ = new RegExp(
        `(?:\\b${esc}\\b[^.\\n]{0,28}(?:reject|denied)|(?:rejected|denied)\\s+(?:at|from|by|to)?\\s*\\b${esc}\\b)`,
        "i"
      );
      const inlinePD = new RegExp(
        `(?:\\b${esc}\\b[^.\\n]{0,28}(?:deferred|pending|withdrew)|(?:deferred|pending|withdrew)\\s+(?:at|from|by|to)?\\s*\\b${esc}\\b)`,
        "i"
      );
      if (inlineWL.test(text)) waitlisted.add(slug);
      if (inlineRJ.test(text)) rejected.add(slug);
      if (inlinePD.test(text)) pending.add(slug);
    }
  }

  return { waitlisted, rejected, pending };
}

function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
  const admList: AdmissionRecord[] = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));
  const caList: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(CA_PATH, "utf8"));

  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();
  const aliasMap = new Map<string, string[]>();
  for (const u of unis) {
    bySlug.set(u.slug.toLowerCase(), u);
    aliasMap.set(u.slug.toLowerCase(), buildSchoolAliases(u));
    for (const nm of [u.name.ko, u.name.en, u.shortName]) {
      if (nm) byName.set(nm.trim().toLowerCase(), u);
    }
  }

  const resolveSlug = (raw?: string): string => {
    if (!raw) return "";
    const k = raw.trim().toLowerCase();
    return bySlug.get(k)?.slug || byName.get(k)?.slug || k;
  };

  let caRemovedSpam = 0;
  let caRemovedPending = 0;
  let caRemovedUnverifiedBridge = 0;
  let caRemovedUnder2 = 0;
  let caStrippedNonAdmitted = 0;
  const poisonedAdmIds = new Set<string>();
  const spamAdmIds = new Set<string>();

  const cleanedCa: CrossAdmitSubmission[] = [];

  for (const s of caList) {
    const isScraped = SCRAPED_CA_PREFIX_RE.test(s.id) || Boolean(s.subreddit);
    const txt = (s.review || s.quote || "").trim();
    const head = txt.slice(0, 260);
    const linkedBaseId = s.id.startsWith("bridge-") ? s.id.slice(7) : null;

    if (isScraped) {
      // Rule 1: Drop essay-editing spam, AMA, chance-me, advice/discussion posts
      if (NON_ADMIT_SPAM_RE.test(head)) {
        caRemovedSpam++;
        if (linkedBaseId) spamAdmIds.add(linkedBaseId);
        continue;
      }

      // Rule 2: Drop pending-only / single-admit posts ("goes 3/3 on safeties [will update]", "one is enough", "Pending:")
      if (NOT_CROSSADMIT_RE.test(head) || /\bPending:\s*[A-Z]/i.test(txt)) {
        caRemovedPending++;
        if (linkedBaseId) poisonedAdmIds.add(linkedBaseId);
        continue;
      }

      // Rule 3: Corrupted bridge-* Reddit scraps where old scraper dumped ALL 5..15 schools
      // (including waitlisted/rejected/applied) into admittedSlugs without separating WL/RJ!
      const admCount = (s.admittedSlugs || s.admittedUniversities || []).length;
      const wlCount = (s.waitlistedSlugs || []).length;
      const rjCount = (s.rejectedSlugs || []).length;
      const isTruncatedDemo = /\*\*Demographics/i.test(txt) && !/(?:Acceptances?|Accepted|Decisions?)\s*:/i.test(txt);

      if (
        s.id.startsWith("bridge-") &&
        !s.id.startsWith("bridge-gl24") &&
        !s.id.startsWith("bridge-kr") &&
        !s.id.startsWith("bridge-intl")
      ) {
        // Any bridge-* scraped row that has >=5 admitted schools AND (0 WL+RJ OR truncated before Decisions)
        // cannot be trusted as verified cross-admit — it was the #1 source of false Harvard/UChicago cross-admits!
        if ((admCount >= 5 && wlCount === 0 && rjCount === 0) || (admCount >= 4 && isTruncatedDemo)) {
          caRemovedUnverifiedBridge++;
          if (linkedBaseId) poisonedAdmIds.add(linkedBaseId);
          continue;
        }
      }
    }

    // Rule 4: Enforce strict disjointness between admitted vs waitlisted/rejected/pending
    const regSlug = resolveSlug(s.registeredSlug || s.registeredUniversity);
    const wlSet = new Set((s.waitlistedSlugs || []).map((x) => resolveSlug(x)).filter(Boolean));
    const rjSet = new Set((s.rejectedSlugs || []).map((x) => resolveSlug(x)).filter(Boolean));
    const pdSet = new Set<string>();

    const origSlugs = (s.admittedSlugs || []).map((x) => resolveSlug(x));
    const origUnis = s.admittedUniversities || [];

    if (isScraped && txt) {
      const detected = findNonAdmittedSlugsInText(
        txt,
        origSlugs.filter((x) => x && x !== regSlug),
        aliasMap
      );
      for (const w of detected.waitlisted) wlSet.add(w);
      for (const r of detected.rejected) rjSet.add(r);
      for (const p of detected.pending) pdSet.add(p);
    }

    // Never keep registeredSlug if it's waitlisted or rejected
    if (wlSet.has(regSlug) || rjSet.has(regSlug)) {
      caRemovedUnder2++;
      continue;
    }

    const nextUnis: string[] = [];
    const nextSlugs: string[] = [];
    const seen = new Set<string>();
    const maxLen = Math.max(origUnis.length, origSlugs.length);

    for (let i = 0; i < maxLen; i++) {
      const rawName = origUnis[i] || "";
      const sl = origSlugs[i] || resolveSlug(rawName);
      if (!sl || seen.has(sl)) continue;
      if (sl !== regSlug && (wlSet.has(sl) || rjSet.has(sl) || pdSet.has(sl))) {
        caStrippedNonAdmitted++;
        continue;
      }
      seen.add(sl);
      nextSlugs.push(sl);
      nextUnis.push(rawName || bySlug.get(sl)?.name.en || sl);
    }

    if (nextSlugs.length < 2 || !seen.has(regSlug)) {
      caRemovedUnder2++;
      continue;
    }

    s.admittedSlugs = nextSlugs;
    s.admittedUniversities = nextUnis;
    if (wlSet.size > 0) s.waitlistedSlugs = [...wlSet];
    if (rjSet.size > 0) s.rejectedSlugs = [...rjSet];
    cleanedCa.push(s);
  }

  // PASS 2: Clean data/all-admissions.json symmetrically
  let admRemovedSpam = 0;
  let admStrippedAlso = 0;
  const cleanedAdm: AdmissionRecord[] = [];

  for (const a of admList) {
    const isScraped = SCRAPED_ADM_PREFIX_RE.test(a.id);
    const txt = (a.review || "").trim();
    const head = txt.slice(0, 260);

    if (spamAdmIds.has(a.id) || (isScraped && NON_ADMIT_SPAM_RE.test(head))) {
      admRemovedSpam++;
      continue;
    }

    // If this admission record was flagged as a poisoned bridge (polluted alsoAdmitted), strip fake alsoAdmitted!
    if (poisonedAdmIds.has(a.id)) {
      if ((a.alsoAdmitted || []).length > 0) {
        admStrippedAlso += (a.alsoAdmitted || []).length;
        a.alsoAdmitted = [];
      }
    } else if (isScraped && (a.alsoAdmitted || []).length > 0) {
      const regSlug = resolveSlug(a.universitySlug || a.university || a.universityEn);
      const wlSet = new Set((a.waitlistedSchools || []).map((x) => resolveSlug(x)).filter(Boolean));
      const rjSet = new Set((a.rejectedSchools || []).map((x) => resolveSlug(x)).filter(Boolean));
      const alsoSlugs = (a.alsoAdmitted || []).map((x) => resolveSlug(x));
      const detected = findNonAdmittedSlugsInText(
        txt,
        alsoSlugs.filter((x) => x && x !== regSlug),
        aliasMap
      );
      for (const w of detected.waitlisted) wlSet.add(w);
      for (const r of detected.rejected) rjSet.add(r);

      const nextAlso: string[] = [];
      for (const other of a.alsoAdmitted || []) {
        const sl = resolveSlug(other);
        if (sl && (wlSet.has(sl) || rjSet.has(sl) || detected.pending.has(sl))) {
          admStrippedAlso++;
          continue;
        }
        nextAlso.push(other);
      }
      a.alsoAdmitted = nextAlso;
    }

    cleanedAdm.push(a);
  }

  fs.writeFileSync(CA_PATH, JSON.stringify(cleanedCa, null, 2), "utf8");
  fs.writeFileSync(ADM_PATH, JSON.stringify(cleanedAdm, null, 2), "utf8");

  // Print post-clean verification for UChicago vs Harvard!
  let ucH_uc = 0, ucH_h = 0, ucH_other = 0;
  for (const r of cleanedCa) {
    const s = new Set([...(r.admittedSlugs || []), r.registeredSlug].filter(Boolean));
    if (s.has("uchicago") && s.has("harvard")) {
      if (r.registeredSlug === "uchicago") ucH_uc++;
      else if (r.registeredSlug === "harvard") ucH_h++;
      else ucH_other++;
    }
  }

  console.log("=== CROSS-ADMIT INTEGRITY PURIFICATION COMPLETE ===");
  console.log(`crossadmit.json     : ${caList.length} -> ${cleanedCa.length}`);
  console.log(`  removed spam      : ${caRemovedSpam}`);
  console.log(`  removed pending   : ${caRemovedPending}`);
  console.log(`  removed badBridge : ${caRemovedUnverifiedBridge}`);
  console.log(`  removed <2 admits : ${caRemovedUnder2}`);
  console.log(`  stripped WL/RJ/PD : ${caStrippedNonAdmitted} school entries`);
  console.log(`all-admissions.json : ${admList.length} -> ${cleanedAdm.length} (spam=${admRemovedSpam}, strippedAlso=${admStrippedAlso})`);
  console.log(`Harvard vs UChicago (after): Harvard=${ucH_h} vs UChicago=${ucH_uc} (other=${ucH_other})`);
}

main();
