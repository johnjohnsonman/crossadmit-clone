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
 * Wave 5 — Japan, China, and US Regional / State / CSU / SUNY / Tech / Art / Specialty Harvest
 * Prefix: v5- / v5-adm- / v5-adm-s-
 * Strictly uses Whitelist Parser v2 + 422/429 retry + zero overlap + zero Orbi.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface SliceSpec {
  subreddit: string;
  afterIso: string;
  beforeIso: string;
  maxPages: number;
  bucket: "JP" | "CN" | "US_REGIONAL";
}

const SLICES: SliceSpec[] = [
  // === 1. JAPAN (StudyInJapan, mext, movingtojapan, Waseda, japanlife) ===
  { subreddit: "StudyInJapan", afterIso: "2020-01-01", beforeIso: "2026-12-08", maxPages: 18, bucket: "JP" },
  { subreddit: "mext", afterIso: "2021-01-01", beforeIso: "2026-12-08", maxPages: 22, bucket: "JP" },
  { subreddit: "Waseda", afterIso: "2020-01-01", beforeIso: "2026-12-08", maxPages: 14, bucket: "JP" },
  { subreddit: "movingtojapan", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 14, bucket: "JP" },

  // === 2. CHINA (ChinaLiuXueSheng, NYUShanghai, DukeKunshan, chinalife, tsinghua) ===
  { subreddit: "ChinaLiuXueSheng", afterIso: "2020-01-01", beforeIso: "2026-12-08", maxPages: 22, bucket: "CN" },
  { subreddit: "NYUShanghai", afterIso: "2019-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "CN" },
  { subreddit: "DukeKunshan", afterIso: "2019-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "CN" },
  { subreddit: "tsinghua", afterIso: "2019-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "CN" },
  { subreddit: "chinalife", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "CN" },

  // === 3. US REGIONAL / STATE / CSU / SUNY / TECH / ART / SPECIALTY ===
  { subreddit: "CalPoly", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "SJSU", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "SDSU", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "UCMerced", afterIso: "2021-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "BinghamtonUniversity", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "UBreddit", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "SBU", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "rutgers", afterIso: "2024-01-01", beforeIso: "2026-12-08", maxPages: 14, bucket: "US_REGIONAL" },
  { subreddit: "PennStateUniversity", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "VirginiaTech", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "NCSU", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "msu", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "Drexel", afterIso: "2022-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "Temple", afterIso: "2022-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "RIT", afterIso: "2022-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "RPI", afterIso: "2021-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "WPI", afterIso: "2021-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "NJIT", afterIso: "2021-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "ucf", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "fsu", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "UConn", afterIso: "2022-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "Clemson", afterIso: "2022-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "UTK", afterIso: "2021-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "aggies", afterIso: "2024-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "utdallas", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 12, bucket: "US_REGIONAL" },
  { subreddit: "cuboulder", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "uoregon", afterIso: "2022-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "UofArizona", afterIso: "2022-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "villanova", afterIso: "2020-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "scad", afterIso: "2020-01-01", beforeIso: "2026-12-08", maxPages: 10, bucket: "US_REGIONAL" },
  { subreddit: "CollegeTransfer", afterIso: "2023-01-01", beforeIso: "2026-12-08", maxPages: 14, bucket: "US_REGIONAL" },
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
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitWave5Regional/1.0" },
          signal: AbortSignal.timeout(40000),
        });
        if (res.status === 429 || res.status === 422 || res.status >= 500 || res.status === 408) {
          const resetHdr = Number(res.headers.get("x-ratelimit-reset") || res.headers.get("retry-after") || 0);
          const waitMs =
            res.status === 429
              ? Math.min(60000, Math.max(10000, (resetHdr + 2) * 1000))
              : 4000 * (attempt + 1);
          await sleep(waitMs);
          continue;
        }
        if (!res.ok) {
          data = [];
          break;
        }
        const json = await res.json();
        data = Array.isArray(json?.data) ? json.data : [];
        break;
      } catch {
        await sleep(4500 * (attempt + 1));
      }
    }

    if (!data || data.length === 0) break;
    out.push(...data);

    const minTs = Math.min(...data.map((d) => Number(d.created_utc || beforeTs)));
    if (!Number.isFinite(minTs) || minTs >= beforeTs) break;
    beforeTs = minTs - 1;
    if (beforeTs <= afterTs) break;
    await sleep(950);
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
  const addedByBucket: Record<string, number> = { JP: 0, CN: 0, US_REGIONAL: 0 };

  for (let i = 0; i < SLICES.length; i++) {
    const sl = SLICES[i];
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
      if (title.length + body.length < 36) continue;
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

          baseCa.unshift({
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
            addedByBucket[sl.bucket]++;
            addedByRegion[regUni.region] = (addedByRegion[regUni.region] || 0) + 1;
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
        .update(`v5-s:${authorHash}:${year}:${status}:${primarySlug}:${alsoAdmitted.length}:${rejectedNames.length}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `v5-adm-s-${sHash}`;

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
        addedByBucket[sl.bucket]++;
        addedByRegion[primaryUni.region] = (addedByRegion[primaryUni.region] || 0) + 1;
      }
    }

    console.log(
      `[Wave5 ${i + 1}/${SLICES.length}][${sl.bucket}] r/${sl.subreddit}: scanned=${rows.length}, +ca=${sliceCa}, +adm=${sliceAdm} | addedAdm=${addedAdm} | totals: ca=${baseCa.length}, adm=${baseAdm.length}`
    );

    if ((i + 1) % 4 === 0 || i === SLICES.length - 1) {
      fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
      fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");
    }
    await sleep(300);
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");

  console.log(
    JSON.stringify(
      {
        wave: "v5-jp-cn-us-regional-specialty",
        totalScanned,
        addedCrossAdmit: addedCa,
        addedAdmissions: addedAdm,
        addedByBucket,
        addedByRegion,
        finalCrossAdmit: baseCa.length,
        finalAdmissions: baseAdm.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestRegionalUsJpCnWave5] Fatal:", err);
  process.exit(1);
});
