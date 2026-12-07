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
 * Global Multi-Region Marathon Harvest Wave 22 (Prefix v5- / v5-adm- / v5-adm-s-)
 *
 * Pulls 100% REAL public admissions & decision posts from Arctic Shift across untapped
 * international & US/EU/UK/LatAm/Middle East/China/Japan/Korea/India/SEA subreddits:
 * - Zero Orbi, Zero Chance-Me leakage, Zero future dates, Zero accepted/rejected overlap.
 * - Checkpoints every 5 slices so progress is never lost.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const TARGET_NEW_ADM = 3200;

interface SliceSpec {
  subreddit: string;
  afterIso: string;
  beforeIso: string;
  maxPages: number;
  tier: "priority" | "expansion";
}

const MARATHON_SLICES: SliceSpec[] = [
  // === TIER 1: EUROPE, UK, LATAM, MIDDLE EAST, CHINA, JAPAN, KOREA, INDIA, ASIA ===
  // Europe (Switzerland, Germany, Netherlands, Italy, France, UK)
  { subreddit: "ethzurich", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 18, tier: "priority" },
  { subreddit: "EPFL", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "tum", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 18, tier: "priority" },
  { subreddit: "TUDelft", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 18, tier: "priority" },
  { subreddit: "bocconi", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "StudyInGermany", afterIso: "2024-01-01", beforeIso: "2026-12-07", maxPages: 18, tier: "priority" },
  { subreddit: "StudyInTheNetherlands", afterIso: "2024-01-01", beforeIso: "2026-12-07", maxPages: 18, tier: "priority" },
  { subreddit: "StudyInEurope", afterIso: "2024-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "oxforduni", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "cambridge_uni", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "Edinburgh", afterIso: "2021-01-01", beforeIso: "2026-12-07", maxPages: 12, tier: "priority" },
  { subreddit: "KCL", afterIso: "2020-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "UniUK", afterIso: "2024-02-01", beforeIso: "2025-06-01", maxPages: 20, tier: "priority" },
  { subreddit: "6thForm", afterIso: "2024-02-01", beforeIso: "2025-06-01", maxPages: 22, tier: "priority" },

  // Middle East & Africa
  { subreddit: "NYUAbuDhabi", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "KAUST", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "KFUPM", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "UniversityTR", afterIso: "2022-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "uct", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 12, tier: "priority" },

  // Latin America
  { subreddit: "USP", afterIso: "2021-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "unicamp", afterIso: "2020-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "TecDeMonterrey", afterIso: "2020-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "UNAM", afterIso: "2020-01-01", beforeIso: "2026-12-07", maxPages: 12, tier: "priority" },

  // Korea / Study in Korea / Japan / China / HK / SG / India
  { subreddit: "StudyInKorea", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "StudyInJapan", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "utokyo", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "Waseda", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "ChinaLiuXueSheng", afterIso: "2020-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "HKU", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "HKUST", afterIso: "2019-01-01", beforeIso: "2026-12-07", maxPages: 14, tier: "priority" },
  { subreddit: "nus", afterIso: "2022-01-01", beforeIso: "2026-12-07", maxPages: 18, tier: "priority" },
  { subreddit: "NTU", afterIso: "2022-01-01", beforeIso: "2026-12-07", maxPages: 18, tier: "priority" },
  { subreddit: "Btechtards", afterIso: "2023-01-01", beforeIso: "2026-12-07", maxPages: 20, tier: "priority" },
  { subreddit: "BITSPilani", afterIso: "2022-01-01", beforeIso: "2026-12-07", maxPages: 16, tier: "priority" },
  { subreddit: "JEENEETards", afterIso: "2024-05-01", beforeIso: "2026-12-07", maxPages: 18, tier: "priority" },

  // === TIER 2: HIGH-YIELD GLOBAL GRAD / TRANSFER / US / CANADA / AU UNTAPPED WINDOWS ===
  { subreddit: "collegeresults", afterIso: "2025-07-01", beforeIso: "2026-12-07", maxPages: 30, tier: "expansion" },
  { subreddit: "collegeresults", afterIso: "2019-01-01", beforeIso: "2021-05-01", maxPages: 28, tier: "expansion" },
  { subreddit: "TransferToTop25", afterIso: "2025-06-01", beforeIso: "2026-12-07", maxPages: 24, tier: "expansion" },
  { subreddit: "TransferToTop25", afterIso: "2020-01-01", beforeIso: "2023-04-01", maxPages: 24, tier: "expansion" },
  { subreddit: "gradadmissions", afterIso: "2025-06-01", beforeIso: "2026-12-07", maxPages: 32, tier: "expansion" },
  { subreddit: "gradadmissions", afterIso: "2021-01-01", beforeIso: "2022-05-01", maxPages: 28, tier: "expansion" },
  { subreddit: "MSCS", afterIso: "2024-06-01", beforeIso: "2026-12-07", maxPages: 24, tier: "expansion" },
  { subreddit: "MBA", afterIso: "2025-06-01", beforeIso: "2026-12-07", maxPages: 24, tier: "expansion" },
  { subreddit: "lawschooladmissions", afterIso: "2025-06-01", beforeIso: "2026-12-07", maxPages: 28, tier: "expansion" },
  { subreddit: "OntarioUniversities", afterIso: "2023-05-01", beforeIso: "2025-06-05", maxPages: 24, tier: "expansion" },
  { subreddit: "ApplyingToCollege", afterIso: "2025-12-01", beforeIso: "2026-05-15", maxPages: 28, tier: "expansion" },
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
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitMarathonV5/1.0" },
          signal: AbortSignal.timeout(20000),
        });
        if (res.status === 429) {
          const resetHdr = Number(res.headers.get("x-ratelimit-reset") || res.headers.get("retry-after") || 15);
          const waitMs = Math.min(45000, Math.max(6000, (resetHdr + 2) * 1000));
          await sleep(waitMs);
          continue;
        }
        if (res.status >= 500) {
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
    await sleep(650);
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
  const addedByRegion: Record<string, number> = {};
  const nowMs = Date.now();

  const saveCheckpoint = () => {
    fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2), "utf-8");
    fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2), "utf-8");
  };

  for (let i = 0; i < MARATHON_SLICES.length; i++) {
    const sl = MARATHON_SLICES[i];
    if (sl.tier !== "priority" && addedAdm >= TARGET_NEW_ADM) {
      console.log(`[Wave22] Hit target +${addedAdm} >= ${TARGET_NEW_ADM} after all priority international slices.`);
      break;
    }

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
      if (/orbi\.kr|오르비/i.test(title) || /orbi\.kr|오르비/i.test(body)) continue;

      const subName = String(p.subreddit || sl.subreddit);
      const parsed = parseAdmissionPostStrict(title, body, rules, subName);
      if (parsed.confidence === "none") continue;

      const tKey = parsed.review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 72);
      if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

      const accSet = new Set(parsed.acceptedSlugs);
      const cleanWaitlistedSlugs = parsed.waitlistedSlugs.filter((s) => !accSet.has(s));
      const cleanRejectedSlugs = parsed.rejectedSlugs.filter((s) => !accSet.has(s));

      const fullText = `${title}\n${body}`;
      const specs = extractSpecsStrict(fullText);
      const major = detectMajor(fullText, subName);
      const admissionType = detectAdmissionType(fullText, subName);
      const authorHash = crypto
        .createHash("sha256")
        .update(String(p.author || p.id))
        .digest("hex")
        .slice(0, 12);

      const rawUtcMs = Number(p.created_utc || Math.floor(nowMs / 1000)) * 1000;
      const safeMs = Math.min(rawUtcMs, nowMs - 60_000);
      const year = Math.min(2026, Math.max(2019, new Date(safeMs).getUTCFullYear()));
      const createdIso = new Date(safeMs).toISOString();

      const waitlistedNames = cleanWaitlistedSlugs
        .map((s) => uniBySlug.get(s)?.name.ko)
        .filter((x): x is string => Boolean(x));
      const rejectedNames = cleanRejectedSlugs
        .map((s) => uniBySlug.get(s)?.name.ko)
        .filter((x): x is string => Boolean(x));

      // Case 1: Cross-Admit (>= 2 accepted & enrolled)
      if (
        parsed.acceptedSlugs.length >= 2 &&
        parsed.enrolledSlug &&
        uniBySlug.has(parsed.enrolledSlug)
      ) {
        const regUni = uniBySlug.get(parsed.enrolledSlug)!;
        const hash = crypto
          .createHash("sha256")
          .update(`v5-ca:${authorHash}:${year}:${[...parsed.acceptedSlugs].sort().join(",")}:${parsed.enrolledSlug}`)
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

          baseCa.push({
            id: `v5-${hash}`,
            admittedUniversities: admittedNames,
            registeredUniversity: regUni.name.ko,
            admittedSlugs: parsed.acceptedSlugs,
            registeredSlug: regUni.slug,
            waitlistedUniversities: waitlistedNames.length ? waitlistedNames : undefined,
            rejectedUniversities: rejectedNames.length ? rejectedNames : undefined,
            waitlistedSlugs: cleanWaitlistedSlugs.length ? cleanWaitlistedSlugs : undefined,
            rejectedSlugs: cleanRejectedSlugs.length ? cleanRejectedSlugs : undefined,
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

          const admId = `v5-adm-${hash}`;
          if (!existingAdmIds.has(admId)) {
            existingAdmIds.add(admId);
            baseAdm.push({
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
              username: `gl_${hash.slice(0, 6)}`,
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
            addedByRegion[regUni.region] = (addedByRegion[regUni.region] || 0) + 1;
          }
          continue;
        }
      }

      // Case 2: Individual Admission / Waitlist / Rejection
      const hasAccepted = parsed.acceptedSlugs.length > 0;
      const hasRejected = cleanRejectedSlugs.length > 0;
      const hasWaitlisted = cleanWaitlistedSlugs.length > 0;
      if (!hasAccepted && !hasRejected && !hasWaitlisted) continue;

      const primarySlug = hasAccepted
        ? parsed.enrolledSlug || parsed.acceptedSlugs[0]
        : hasRejected
        ? cleanRejectedSlugs[0]
        : cleanWaitlistedSlugs[0];
      const primaryUni = uniBySlug.get(primarySlug);
      if (!primaryUni) continue;

      const status: "등록" | "합격" | "대기" | "불합격" = hasAccepted
        ? parsed.enrolledSlug
          ? "등록"
          : "합격"
        : hasRejected
        ? "불합격"
        : "대기";

      const singleHash = crypto
        .createHash("sha256")
        .update(`v5-s:${p.id}:${primaryUni.slug}:${status}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `v5-adm-s-${singleHash}`;
      if (existingAdmIds.has(admId)) continue;

      existingAdmIds.add(admId);
      if (tKey.length >= 24) existingTextKeys.add(tKey);

      const alsoAdmitted = hasAccepted
        ? parsed.acceptedSlugs
            .filter((s) => s !== primaryUni.slug)
            .map((s) => uniBySlug.get(s)?.name.ko)
            .filter((x): x is string => Boolean(x))
        : [];

      baseAdm.push({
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
        username: `gl_${singleHash.slice(0, 6)}`,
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
      addedByRegion[primaryUni.region] = (addedByRegion[primaryUni.region] || 0) + 1;
    }

    console.log(
      `[Wave22 ${i + 1}/${MARATHON_SLICES.length}] r/${sl.subreddit} (${sl.tier}): scanned=${rows.length}, +ca=${sliceCa}, +adm=${sliceAdm} | total +adm=${addedAdm}, +ca=${addedCa}`
    );

    if ((i + 1) % 5 === 0) {
      saveCheckpoint();
    }
  }

  saveCheckpoint();
  console.log("\n=== WAVE 22 COMPLETE ===");
  console.log({
    totalScanned,
    addedCa,
    addedAdm,
    totalCa: baseCa.length,
    totalAdm: baseAdm.length,
    addedByRegion,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
