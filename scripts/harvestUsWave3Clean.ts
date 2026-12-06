import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "../lib/types";
import {
  buildStrictAliasRules,
  parseAdmissionPostStrict,
  extractSpecsStrict,
  cleanTextStr,
} from "./lib/strictAdmissionsParser";
import { detectMajor, detectAdmissionType } from "./lib/admissionsHarvestHelpers";

/**
 * Step 4 — Clean Mega Re-Harvest v2 (Prefix v2- / v2-adm-)
 * Uses Strict Whitelist Parser v2:
 * - Zero leakage of rejected/waitlisted schools into admitted lists
 * - Zero Chance Me / Profile Review / School List / Current-school leakage
 * - Saves full 1,200-char reviews
 * - Saves verified waitlistedSchools & rejectedSchools separately (including rejection/waitlist-only records!)
 * - Strictly ZERO Orbi data, strictly ZERO synthetic data.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface SliceSpec {
  subreddit: string;
  afterIso: string;
  beforeIso: string;
  maxPages: number;
}

const CLEAN_SLICES: SliceSpec[] = [
  // 1. Fresh 2025–2026 US Admission Cycles (untapped windows after previous v2 sweep!)
  { subreddit: "collegeresults", afterIso: "2026-06-01", beforeIso: "2026-12-06", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2018-01-01", beforeIso: "2019-06-01", maxPages: 22 },
  { subreddit: "ApplyingToCollege", afterIso: "2025-12-01", beforeIso: "2026-06-01", maxPages: 20 },
  { subreddit: "ApplyingToCollege", afterIso: "2022-03-20", beforeIso: "2022-05-06", maxPages: 18 },
  { subreddit: "TransferToTop25", afterIso: "2025-06-30", beforeIso: "2026-12-06", maxPages: 22 },
  { subreddit: "TransferStudents", afterIso: "2025-06-15", beforeIso: "2026-12-06", maxPages: 22 },
  { subreddit: "TransferStudents", afterIso: "2022-04-15", beforeIso: "2022-06-15", maxPages: 16 },
  { subreddit: "lawschooladmissions", afterIso: "2025-06-01", beforeIso: "2026-06-01", maxPages: 20 },
  { subreddit: "MBA", afterIso: "2025-05-15", beforeIso: "2026-06-01", maxPages: 18 },
  { subreddit: "gradadmissions", afterIso: "2025-04-20", beforeIso: "2026-05-01", maxPages: 20 },
  { subreddit: "MSCS", afterIso: "2025-05-15", beforeIso: "2026-06-01", maxPages: 18 },
  { subreddit: "premed", afterIso: "2025-06-05", beforeIso: "2026-06-01", maxPages: 16 },

  // 2. US State, Public Flagship & Regional University Subreddits (Purdue, UIUC, OSU, Penn State, UMD, Rutgers, ASU, UF, Virginia Tech, NCSU, UC campuses, etc.)
  { subreddit: "UIUC", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "Purdue", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "gatech", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "UTAustin", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "uofm", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "UCSD", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "UCI", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "OSU", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 10 },
  { subreddit: "PennStateUniversity", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 10 },
  { subreddit: "rutgers", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 10 },
  { subreddit: "UMD", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 10 },
  { subreddit: "VirginiaTech", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 10 },
  { subreddit: "NCSU", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 10 },
  { subreddit: "ASU", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 10 },
  { subreddit: "ufl", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 10 },
];

async function fetchSlice(slice: SliceSpec): Promise<any[]> {
  const afterTs = Math.floor(new Date(slice.afterIso).getTime() / 1000);
  let beforeTs = Math.floor(new Date(slice.beforeIso).getTime() / 1000);
  const out: any[] = [];

  for (let page = 0; page < slice.maxPages; page++) {
    const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
      slice.subreddit
    )}&after=${afterTs}&before=${beforeTs}&limit=100&sort=desc`;

    let data: any[] = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitStrictV2/1.0" },
          signal: AbortSignal.timeout(20000),
        });
        if (res.status === 429 || res.status >= 500) {
          await sleep(4000 * (attempt + 1));
          continue;
        }
        if (!res.ok) break;
        const json = await res.json();
        data = Array.isArray(json?.data) ? json.data : [];
        break;
      } catch {
        await sleep(3000 * (attempt + 1));
      }
    }

    if (data.length === 0) break;
    out.push(...data);

    const minTs = Math.min(...data.map((d) => Number(d.created_utc || beforeTs)));
    if (!Number.isFinite(minTs) || minTs >= beforeTs) break;
    beforeTs = minTs - 1;
    if (beforeTs <= afterTs) break;
    await sleep(550);
  }
  return out;
}

async function main() {
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const caPath = path.join(process.cwd(), "data", "crossadmit.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf-8"));
  const baseCa: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const baseAdm: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const rules = buildStrictAliasRules(unis);

  const existingHashes = new Set<string>(baseCa.map((c) => c.sourceHash).filter(Boolean) as string[]);
  const existingAdmIds = new Set<string>(baseAdm.map((a) => a.id));
  const existingTextKeys = new Set<string>();

  for (const c of baseCa) {
    const k = (c.review || c.quote || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 72);
    if (k.length >= 24) existingTextKeys.add(k);
  }
  for (const a of baseAdm) {
    const k = (a.review || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 72);
    if (k.length >= 24) existingTextKeys.add(k);
  }

  const seenPostIds = new Set<string>();
  let totalScanned = 0;
  let addedCa = 0;
  let addedAdm = 0;
  const addedStatus: Record<string, number> = { 등록: 0, 합격: 0, 대기: 0, 불합격: 0 };
  const addedWithRej = { count: 0 };
  const addedWithWl = { count: 0 };

  for (let i = 0; i < CLEAN_SLICES.length; i++) {
    const sl = CLEAN_SLICES[i];
    const rows = await fetchSlice(sl);
    let sliceCa = 0;
    let sliceAdm = 0;

    for (const p of rows) {
      if (!p?.id || seenPostIds.has(p.id)) continue;
      seenPostIds.add(p.id);
      totalScanned++;

      const title = cleanTextStr(String(p.title || "")).trim();
      const body = cleanTextStr(String(p.selftext || "")).trim();
      if (!title || body === "[deleted]" || body === "[removed]") continue;
      if (title.length + body.length < 40) continue;

      const subName = String(p.subreddit || sl.subreddit);
      const parsed = parseAdmissionPostStrict(title, body, rules, subName);
      if (parsed.confidence === "none") continue;

      const tKey = parsed.review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 72);
      if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

      const fullText = `${title}\n${body}`;
      const specs = extractSpecsStrict(fullText);
      const major = detectMajor(fullText, subName);
      const admissionType = detectAdmissionType(fullText, subName);
      const authorHash = crypto
        .createHash("sha256")
        .update(String(p.author || p.id))
        .digest("hex")
        .slice(0, 12);
      const createdUtc = Number(p.created_utc || Math.floor(Date.now() / 1000));
      const year = Math.min(2026, Math.max(2019, new Date(createdUtc * 1000).getUTCFullYear()));
      const createdIso = new Date(createdUtc * 1000).toISOString();

      const waitlistedNames = parsed.waitlistedSlugs
        .map((s) => uniBySlug.get(s)?.name.ko)
        .filter((x): x is string => Boolean(x));
      const rejectedNames = parsed.rejectedSlugs
        .map((s) => uniBySlug.get(s)?.name.ko)
        .filter((x): x is string => Boolean(x));

      // Case 1: Verified Cross-Admit (>= 2 verified acceptances AND verified enrolled school)
      if (
        parsed.acceptedSlugs.length >= 2 &&
        parsed.enrolledSlug &&
        uniBySlug.has(parsed.enrolledSlug)
      ) {
        const regUni = uniBySlug.get(parsed.enrolledSlug)!;
        const hash = crypto
          .createHash("sha256")
          .update(`v2-ca:${authorHash}:${year}:${[...parsed.acceptedSlugs].sort().join(",")}:${parsed.enrolledSlug}`)
          .digest("hex")
          .slice(0, 16);

        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          if (tKey.length >= 24) existingTextKeys.add(tKey);

          const admittedNames = parsed.acceptedSlugs
            .map((s) => uniBySlug.get(s)?.name.ko)
            .filter((x): x is string => Boolean(x));
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `v3-${hash}`,
            admittedUniversities: admittedNames,
            registeredUniversity: regUni.name.ko,
            admittedSlugs: parsed.acceptedSlugs,
            registeredSlug: regUni.slug,
            waitlistedUniversities: waitlistedNames.length ? waitlistedNames : undefined,
            rejectedUniversities: rejectedNames.length ? rejectedNames : undefined,
            waitlistedSlugs: parsed.waitlistedSlugs.length ? parsed.waitlistedSlugs : undefined,
            rejectedSlugs: parsed.rejectedSlugs.length ? parsed.rejectedSlugs : undefined,
            admittedMajors,
            registeredMajor: major,
            reasonTags: [],
            quote: parsed.review.slice(0, 260),
            review: parsed.review,
            specs: Object.keys(specs).length > 0 ? specs : undefined,
            admissionType,
            subreddit: `r/${subName}`,
            verified: false,
            year,
            source: "public-archive",
            sourceHash: hash,
            createdAt: createdIso,
          });
          addedCa++;
          sliceCa++;

          const admId = `v3-adm-${hash}`;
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
              waitlistedSchools: waitlistedNames.length ? waitlistedNames : undefined,
              rejectedSchools: rejectedNames.length ? rejectedNames : undefined,
              testScores: specs.testScore
                ? { type: specs.testScore.split(" ")[0], score: specs.testScore }
                : undefined,
              gpa: specs.gpa ? { unweighted: specs.gpa } : undefined,
              specialSkills: specs.scholarship ? [`🏆 ${specs.scholarship}`] : undefined,
              review: parsed.review,
              likes: 0,
              comments: [],
            });
            addedAdm++;
            sliceAdm++;
            addedStatus["등록"]++;
            if (rejectedNames.length) addedWithRej.count++;
            if (waitlistedNames.length) addedWithWl.count++;
          }
          continue;
        }
      }

      // Case 2: Verified Admission / Waitlist / Rejection record (strictly separated buckets!)
      const hasAccepted = parsed.acceptedSlugs.length > 0;
      const hasRejected = parsed.rejectedSlugs.length > 0;
      const hasWaitlisted = parsed.waitlistedSlugs.length > 0;
      if (!hasAccepted && !hasRejected && !hasWaitlisted) continue;

      const primarySlug = hasAccepted
        ? parsed.enrolledSlug || parsed.acceptedSlugs[0]
        : hasRejected
        ? parsed.rejectedSlugs[0]
        : parsed.waitlistedSlugs[0];
      const primaryUni = uniBySlug.get(primarySlug);
      if (!primaryUni) continue;

      const status: "등록" | "합격" | "대기" | "불합격" = hasAccepted
        ? parsed.enrolledSlug
          ? "등록"
          : "합격"
        : hasRejected
        ? "불합격"
        : "대기";

      const alsoAdmitted = hasAccepted
        ? parsed.acceptedSlugs
            .filter((s) => s !== primarySlug)
            .map((s) => uniBySlug.get(s)?.name.ko)
            .filter((x): x is string => Boolean(x))
        : [];

      const sHash = crypto
        .createHash("sha256")
        .update(`v3-s:${authorHash}:${year}:${status}:${primarySlug}:${alsoAdmitted.length}:${rejectedNames.length}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `v3-adm-s-${sHash}`;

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
          status,
          createdAt: createdIso,
          source: "web",
          username: `global_${sHash.slice(0, 6)}`,
          alsoAdmitted: alsoAdmitted.length ? alsoAdmitted : undefined,
          waitlistedSchools: waitlistedNames.length ? waitlistedNames : undefined,
          rejectedSchools: rejectedNames.length ? rejectedNames : undefined,
          testScores: specs.testScore
            ? { type: specs.testScore.split(" ")[0], score: specs.testScore }
            : undefined,
          gpa: specs.gpa ? { unweighted: specs.gpa } : undefined,
          specialSkills: specs.scholarship ? [`🏆 ${specs.scholarship}`] : undefined,
          review: parsed.review,
          likes: 0,
          comments: [],
        });
        addedAdm++;
        sliceAdm++;
        addedStatus[status]++;
        if (rejectedNames.length) addedWithRej.count++;
        if (waitlistedNames.length) addedWithWl.count++;
      }
    }

    console.log(
      `[CleanV2 ${i + 1}/${CLEAN_SLICES.length}] r/${sl.subreddit} (${sl.afterIso}..${sl.beforeIso}): scanned=${rows.length}, +ca=${sliceCa}, +adm=${sliceAdm} | totals: ca=${baseCa.length}, adm=${baseAdm.length}`
    );

    if ((i + 1) % 4 === 0 || i === CLEAN_SLICES.length - 1) {
      fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
      fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");
    }
    await sleep(300);
  }

  console.log(
    JSON.stringify(
      {
        wave: "v2-clean-whitelist-harvest",
        totalScanned,
        addedCrossAdmit: addedCa,
        addedAdmissions: addedAdm,
        addedStatus,
        addedWithRejected: addedWithRej.count,
        addedWithWaitlisted: addedWithWl.count,
        finalCrossAdmit: baseCa.length,
        finalAdmissions: baseAdm.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestCleanMegaV2] Fatal:", err);
  process.exit(1);
});
