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
 * Wave 4C — Rock-Solid Rate-Limit-Aware Global Multi-Country Harvest
 * Fixes mid-download timeouts (45s AbortSignal + full status logging + polite 1.25s pacing)
 * Runs International Priority slices FIRST (UK, Canada, Singapore/Asia, Europe, Australia, India),
 * then Global Grad/MBA/MSCS/Law & Structured Results slices until TARGET_NEW_ADM (+2,000 => 12,280+ total!).
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const TARGET_NEW_ADM = 2000;

interface SliceSpec {
  subreddit: string;
  afterIso: string;
  beforeIso: string;
  maxPages: number;
  tier: "intl" | "global_grad" | "structured";
}

const SLICES: SliceSpec[] = [
  // === TIER 1: INTERNATIONAL MULTI-COUNTRY PRIORITY (runs in full before any early stop!) ===
  // UK
  { subreddit: "6thForm", afterIso: "2026-02-01", beforeIso: "2026-05-15", maxPages: 18, tier: "intl" },
  { subreddit: "6thForm", afterIso: "2023-02-01", beforeIso: "2023-05-20", maxPages: 16, tier: "intl" },
  { subreddit: "UniUK", afterIso: "2026-02-01", beforeIso: "2026-06-01", maxPages: 14, tier: "intl" },
  { subreddit: "OxfordUni", afterIso: "2021-01-01", beforeIso: "2026-12-07", maxPages: 10, tier: "intl" },
  { subreddit: "cambridge_uni", afterIso: "2021-01-01", beforeIso: "2026-12-07", maxPages: 10, tier: "intl" },
  { subreddit: "Edinburgh_University", afterIso: "2021-01-01", beforeIso: "2026-12-07", maxPages: 10, tier: "intl" },

  // Canada (these returned 200 OK 300KB in diagnostic!)
  { subreddit: "OntarioUniversities", afterIso: "2026-02-01", beforeIso: "2026-06-05", maxPages: 22, tier: "intl" },
  { subreddit: "OntarioUniversities", afterIso: "2023-02-01", beforeIso: "2023-06-05", maxPages: 18, tier: "intl" },
  { subreddit: "OntarioUniversities", afterIso: "2022-02-01", beforeIso: "2022-06-05", maxPages: 16, tier: "intl" },
  { subreddit: "CanadaUniversities", afterIso: "2026-01-15", beforeIso: "2026-06-15", maxPages: 16, tier: "intl" },
  { subreddit: "UofT", afterIso: "2026-02-01", beforeIso: "2026-06-05", maxPages: 14, tier: "intl" },
  { subreddit: "uwaterloo", afterIso: "2026-02-01", beforeIso: "2026-06-05", maxPages: 14, tier: "intl" },

  // Singapore / HK / Asia / India / Europe / Australia
  { subreddit: "SGExams", afterIso: "2026-03-01", beforeIso: "2026-06-15", maxPages: 16, tier: "intl" },
  { subreddit: "IntltoUSA", afterIso: "2026-02-15", beforeIso: "2026-05-20", maxPages: 20, tier: "intl" },
  { subreddit: "IntltoUSA", afterIso: "2021-02-15", beforeIso: "2022-05-20", maxPages: 16, tier: "intl" },
  { subreddit: "StudyInTheNetherlands", afterIso: "2022-01-01", beforeIso: "2026-12-07", maxPages: 12, tier: "intl" },
  { subreddit: "StudyInGermany", afterIso: "2023-01-01", beforeIso: "2026-12-07", maxPages: 12, tier: "intl" },
  { subreddit: "StudyInEurope", afterIso: "2024-01-01", beforeIso: "2026-12-07", maxPages: 12, tier: "intl" },
  { subreddit: "unimelb", afterIso: "2024-01-01", beforeIso: "2026-12-07", maxPages: 10, tier: "intl" },
  { subreddit: "unsw", afterIso: "2024-01-01", beforeIso: "2026-12-07", maxPages: 10, tier: "intl" },
  { subreddit: "Indian_Academia", afterIso: "2024-01-01", beforeIso: "2026-12-07", maxPages: 12, tier: "intl" },

  // === TIER 2: HIGH-YIELD STRUCTURED GLOBAL + MULTI-COUNTRY RESULTS ===
  { subreddit: "collegeresults", afterIso: "2026-03-01", beforeIso: "2026-06-01", maxPages: 28, tier: "structured" },
  { subreddit: "collegeresults", afterIso: "2025-11-01", beforeIso: "2026-03-01", maxPages: 24, tier: "structured" },
  { subreddit: "collegeresults", afterIso: "2025-04-01", beforeIso: "2025-08-15", maxPages: 22, tier: "structured" },
  { subreddit: "collegeresults", afterIso: "2024-05-01", beforeIso: "2024-10-15", maxPages: 22, tier: "structured" },
  { subreddit: "collegeresults", afterIso: "2023-05-01", beforeIso: "2023-10-15", maxPages: 22, tier: "structured" },
  { subreddit: "collegeresults", afterIso: "2022-05-01", beforeIso: "2022-10-15", maxPages: 22, tier: "structured" },
  { subreddit: "collegeresults", afterIso: "2021-01-01", beforeIso: "2021-08-15", maxPages: 22, tier: "structured" },
  { subreddit: "collegeresults", afterIso: "2020-01-01", beforeIso: "2020-12-31", maxPages: 22, tier: "structured" },

  // === TIER 3: HIGH-YIELD GLOBAL GRAD / PHD / MBA / MSCS / LAW / TRANSFER / A2C ===
  { subreddit: "gradadmissions", afterIso: "2026-02-01", beforeIso: "2026-05-01", maxPages: 24, tier: "global_grad" },
  { subreddit: "gradadmissions", afterIso: "2023-02-01", beforeIso: "2023-05-01", maxPages: 22, tier: "global_grad" },
  { subreddit: "gradadmissions", afterIso: "2022-02-01", beforeIso: "2022-05-01", maxPages: 20, tier: "global_grad" },
  { subreddit: "gradadmissions", afterIso: "2020-02-01", beforeIso: "2020-05-01", maxPages: 20, tier: "global_grad" },
  { subreddit: "MSCS", afterIso: "2026-02-01", beforeIso: "2026-05-15", maxPages: 20, tier: "global_grad" },
  { subreddit: "MSCS", afterIso: "2022-02-01", beforeIso: "2023-02-15", maxPages: 16, tier: "global_grad" },
  { subreddit: "MBA", afterIso: "2025-11-15", beforeIso: "2026-05-15", maxPages: 22, tier: "global_grad" },
  { subreddit: "MBA", afterIso: "2022-12-01", beforeIso: "2023-05-15", maxPages: 18, tier: "global_grad" },
  { subreddit: "lawschooladmissions", afterIso: "2026-01-15", beforeIso: "2026-05-31", maxPages: 24, tier: "global_grad" },
  { subreddit: "lawschooladmissions", afterIso: "2022-03-01", beforeIso: "2022-06-01", maxPages: 20, tier: "global_grad" },
  { subreddit: "TransferStudents", afterIso: "2026-03-15", beforeIso: "2026-06-30", maxPages: 22, tier: "global_grad" },
  { subreddit: "TransferToTop25", afterIso: "2026-03-15", beforeIso: "2026-06-30", maxPages: 22, tier: "global_grad" },
  { subreddit: "ApplyingToCollege", afterIso: "2026-03-25", beforeIso: "2026-04-20", maxPages: 20, tier: "global_grad" },
  { subreddit: "ApplyingToCollege", afterIso: "2025-12-10", beforeIso: "2026-01-05", maxPages: 18, tier: "global_grad" },
];

async function fetchSlice(slice: SliceSpec): Promise<any[]> {
  const afterTs = Math.floor(new Date(slice.afterIso).getTime() / 1000);
  let beforeTs = Math.floor(new Date(slice.beforeIso).getTime() / 1000);
  const out: any[] = [];

  for (let page = 0; page < slice.maxPages; page++) {
    const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
      slice.subreddit
    )}&after=${afterTs}&before=${beforeTs}&limit=100&sort=desc`;

    let data: any[] | null = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitWave4C/1.0" },
          signal: AbortSignal.timeout(45000),
        });
        if (res.status === 429) {
          const resetHdr = Number(res.headers.get("x-ratelimit-reset") || res.headers.get("retry-after") || 20);
          const waitMs = Math.min(65000, Math.max(10000, (resetHdr + 2) * 1000));
          console.log(`  [429] r/${slice.subreddit} p${page}: wait ${Math.round(waitMs / 1000)}s`);
          await sleep(waitMs);
          continue;
        }
        if (res.status >= 500 || res.status === 408) {
          console.log(`  [${res.status}] r/${slice.subreddit} p${page} try=${attempt + 1}`);
          await sleep(7000 * (attempt + 1));
          continue;
        }
        if (!res.ok) {
          console.log(`  [HTTP ${res.status}] r/${slice.subreddit} p${page}`);
          data = [];
          break;
        }
        const json = await res.json();
        data = Array.isArray(json?.data) ? json.data : [];
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (attempt >= 2) console.log(`  [ERR] r/${slice.subreddit} p${page} try=${attempt + 1}: ${msg.slice(0, 80)}`);
        await sleep(6000 * (attempt + 1));
      }
    }

    if (!data || data.length === 0) break;
    out.push(...data);

    const minTs = Math.min(...data.map((d) => Number(d.created_utc || beforeTs)));
    if (!Number.isFinite(minTs) || minTs >= beforeTs) break;
    beforeTs = minTs - 1;
    if (beforeTs <= afterTs) break;
    await sleep(1250);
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
  const addedByRegion: Record<string, number> = {};
  const addedWithRej = { count: 0 };
  const addedWithWl = { count: 0 };

  for (let i = 0; i < SLICES.length; i++) {
    const sl = SLICES[i];

    if (sl.tier !== "intl" && addedAdm >= TARGET_NEW_ADM) {
      console.log(`[Wave4C] Reached target +${addedAdm} >= ${TARGET_NEW_ADM} after completing all international slices! Stopping cleanly.`);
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
      const createdUtc = Number(p.created_utc || Math.floor(Date.now() / 1000));
      const year = Math.min(2026, Math.max(2019, new Date(createdUtc * 1000).getUTCFullYear()));
      const createdIso = new Date(createdUtc * 1000).toISOString();

      const waitlistedNames = cleanWaitlistedSlugs
        .map((s) => uniBySlug.get(s)?.name.ko)
        .filter((x): x is string => Boolean(x));
      const rejectedNames = cleanRejectedSlugs
        .map((s) => uniBySlug.get(s)?.name.ko)
        .filter((x): x is string => Boolean(x));

      if (
        parsed.acceptedSlugs.length >= 2 &&
        parsed.enrolledSlug &&
        uniBySlug.has(parsed.enrolledSlug)
      ) {
        const regUni = uniBySlug.get(parsed.enrolledSlug)!;
        const hash = crypto
          .createHash("sha256")
          .update(`v4c-ca:${authorHash}:${year}:${[...parsed.acceptedSlugs].sort().join(",")}:${parsed.enrolledSlug}`)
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
            id: `v4c-${hash}`,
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

          const admId = `v4c-adm-${hash}`;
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
            addedByRegion[regUni.region] = (addedByRegion[regUni.region] || 0) + 1;
            if (rejectedNames.length) addedWithRej.count++;
            if (waitlistedNames.length) addedWithWl.count++;
          }
          continue;
        }
      }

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

      const alsoAdmitted = hasAccepted
        ? parsed.acceptedSlugs
            .filter((s) => s !== primarySlug)
            .map((s) => uniBySlug.get(s)?.name.ko)
            .filter((x): x is string => Boolean(x))
        : [];

      const sHash = crypto
        .createHash("sha256")
        .update(`v4c-s:${authorHash}:${year}:${status}:${primarySlug}:${alsoAdmitted.length}:${rejectedNames.length}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `v4c-adm-s-${sHash}`;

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
        addedByRegion[primaryUni.region] = (addedByRegion[primaryUni.region] || 0) + 1;
        if (rejectedNames.length) addedWithRej.count++;
        if (waitlistedNames.length) addedWithWl.count++;
      }
    }

    console.log(
      `[Wave4C ${i + 1}/${SLICES.length}][${sl.tier}] r/${sl.subreddit} (${sl.afterIso}..${sl.beforeIso}): scanned=${rows.length}, +ca=${sliceCa}, +adm=${sliceAdm} | addedAdm=${addedAdm} | totals: ca=${baseCa.length}, adm=${baseAdm.length}`
    );

    if ((i + 1) % 3 === 0 || i === SLICES.length - 1) {
      fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
      fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");
    }
    await sleep(400);
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");

  console.log(
    JSON.stringify(
      {
        wave: "v4c-global-multi-country",
        totalScanned,
        addedCrossAdmit: addedCa,
        addedAdmissions: addedAdm,
        addedStatus,
        addedByRegion,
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
  console.error("[harvestGlobalWave4C] Fatal:", err);
  process.exit(1);
});
