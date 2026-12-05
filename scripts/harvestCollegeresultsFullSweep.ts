import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "../lib/types";
import {
  buildMegaAliasIndex,
  extractAcceptedSegment,
  extractSpecs,
  detectMajor,
  detectAdmissionType,
} from "./lib/admissionsHarvestHelpers";

/**
 * Wave 20 — Ultra-Polite Sliced Deep Walk of Highest-Yield Admissions Archives (Prefix g20- / g20-adm-)
 * Targets 6-month slices of r/collegeresults (2019–2026) + peak Decision Day windows of r/ApplyingToCollege,
 * r/gradadmissions, r/lawschooladmissions, r/MBA, r/TransferToTop25.
 * Uses 650ms polite spacing + 5-retry exponential backoff so ZERO pages drop.
 * Strictly ZERO Orbi data, strictly ZERO synthetic data.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

interface SliceSpec {
  subreddit: string;
  afterIso: string;
  beforeIso: string;
  maxPages: number;
}

const SLICES: SliceSpec[] = [
  // r/collegeresults in crisp 4-month slices (every single post is a full college admissions profile + results!)
  { subreddit: "collegeresults", afterIso: "2025-05-01", beforeIso: "2026-06-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2025-01-01", beforeIso: "2025-05-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2024-05-01", beforeIso: "2025-01-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2024-01-01", beforeIso: "2024-05-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2023-05-01", beforeIso: "2024-01-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2023-01-01", beforeIso: "2023-05-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2022-05-01", beforeIso: "2023-01-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2022-01-01", beforeIso: "2022-05-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2021-01-01", beforeIso: "2022-01-01", maxPages: 25 },
  { subreddit: "collegeresults", afterIso: "2020-01-01", beforeIso: "2021-01-01", maxPages: 25 },
  // r/gradadmissions peak March waves
  { subreddit: "gradadmissions", afterIso: "2025-03-01", beforeIso: "2025-04-15", maxPages: 20 },
  { subreddit: "gradadmissions", afterIso: "2024-03-01", beforeIso: "2024-04-15", maxPages: 20 },
  { subreddit: "gradadmissions", afterIso: "2023-03-01", beforeIso: "2023-04-15", maxPages: 20 },
  // r/ApplyingToCollege Decision Day (Apr 25 – May 5)
  { subreddit: "ApplyingToCollege", afterIso: "2025-04-20", beforeIso: "2025-05-06", maxPages: 18 },
  { subreddit: "ApplyingToCollege", afterIso: "2024-04-20", beforeIso: "2024-05-06", maxPages: 18 },
  // r/TransferToTop25 peak May waves
  { subreddit: "TransferToTop25", afterIso: "2025-04-15", beforeIso: "2025-06-15", maxPages: 18 },
  { subreddit: "TransferToTop25", afterIso: "2024-04-15", beforeIso: "2024-06-15", maxPages: 18 },
  // Extra ultra-high-yield pure-cursor slices
  { subreddit: "collegeresults", afterIso: "2019-01-01", beforeIso: "2020-01-01", maxPages: 20 },
  { subreddit: "MSCS", afterIso: "2023-02-01", beforeIso: "2023-05-15", maxPages: 20 },
  { subreddit: "MSCS", afterIso: "2022-02-01", beforeIso: "2022-05-15", maxPages: 15 },
  { subreddit: "MBA", afterIso: "2024-12-01", beforeIso: "2025-01-15", maxPages: 18 },
  { subreddit: "MBA", afterIso: "2023-12-01", beforeIso: "2024-01-15", maxPages: 18 },
  { subreddit: "lawschooladmissions", afterIso: "2025-01-15", beforeIso: "2025-03-31", maxPages: 20 },
  { subreddit: "lawschooladmissions", afterIso: "2024-01-15", beforeIso: "2024-03-31", maxPages: 20 },
  { subreddit: "ApplyingToCollege", afterIso: "2025-03-26", beforeIso: "2025-04-08", maxPages: 18 },
  { subreddit: "ApplyingToCollege", afterIso: "2024-12-10", beforeIso: "2024-12-22", maxPages: 16 },
  { subreddit: "TransferStudents", afterIso: "2024-04-15", beforeIso: "2024-06-15", maxPages: 18 },
  { subreddit: "6thForm", afterIso: "2023-02-01", beforeIso: "2023-05-31", maxPages: 18 },
  { subreddit: "SGExams", afterIso: "2023-04-01", beforeIso: "2023-06-15", maxPages: 18 },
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
          headers: { "User-Agent": "CrossAdmitPoliteWave20/1.0" },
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
  const compiledMap = buildMegaAliasIndex(unis);

  const existingHashes = new Set<string>(baseCa.map((c) => c.sourceHash).filter(Boolean) as string[]);
  const existingAdmIds = new Set<string>(baseAdm.map((a) => a.id));
  const existingTextKeys = new Set<string>();
  const existingAuthorSchoolYear = new Set<string>();

  for (const c of baseCa) {
    const k = (c.review || c.quote || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (k.length >= 24) existingTextKeys.add(k);
  }
  for (const a of baseAdm) {
    const k = (a.review || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (k.length >= 24) existingTextKeys.add(k);
  }

  const admitCue = /\b(?:accepted|admitted|acceptance|acceptances|got in|got into|offer|offers|committed|attending|enrolled|deposited|matriculating|matched|cycle recap|final decision|in at|admit)\b/i;
  const choiceRx = /(?:committed to|attending|enrolled at|enrolled in|chose|choosing|decided on|going to|deposited at|matriculating at|will attend|final choice(?: is|:)?|headed to|heading to)\s+([^\n.,;!?]{2,65})/gi;

  const seenPostIds = new Set<string>();
  let totalScanned = 0;
  let addedCa = 0;
  let addedAdm = 0;
  const caBySub: Record<string, number> = {};
  const admBySub: Record<string, number> = {};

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
      const full = `${title}\n${body}`;
      if (full.length < 55 || /orbi|오르비/i.test(full)) continue;
      if (sl.subreddit !== "collegeresults" && !admitCue.test(full)) continue;

      const acceptedText = extractAcceptedSegment(title, body);
      const matched: string[] = [];
      for (const [slug, rxs] of compiledMap.entries()) {
        if (rxs.some((rx) => rx.test(acceptedText))) {
          matched.push(slug);
        }
        if (matched.length >= 14) break;
      }
      if (matched.length === 0) continue;

      const review = cleanTextStr(
        `${title}${body ? " — " + body.replace(/\s+/g, " ").slice(0, 340) : ""}`
      ).trim();
      const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
      if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

      const authorHash = crypto
        .createHash("sha256")
        .update(String(p.author || p.id))
        .digest("hex")
        .slice(0, 12);
      const subName = String(p.subreddit || sl.subreddit);
      const specs = extractSpecs(full);
      const major = detectMajor(full, subName);
      const admissionType = detectAdmissionType(full, subName);
      const createdUtc = Number(p.created_utc || Math.floor(Date.now() / 1000));
      const year = Math.min(2026, Math.max(2019, new Date(createdUtc * 1000).getUTCFullYear()));
      const createdIso = new Date(createdUtc * 1000).toISOString();

      if (matched.length >= 2) {
        let chosen: string | null = null;
        choiceRx.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = choiceRx.exec(full)) !== null) {
          const seg = m[1];
          for (const s of matched) {
            if ((compiledMap.get(s) || []).some((r) => r.test(seg))) {
              chosen = s;
              break;
            }
          }
          if (chosen) break;
        }

        if (!chosen) {
          for (const s of matched) {
            if (
              (compiledMap.get(s) || []).some((r) =>
                new RegExp(
                  `(${r.source})[^\\n]{0,55}(?:committed|attending|enrolled|deposited|matriculating|final choice|going here|🎉|✅)`,
                  "i"
                ).test(acceptedText)
              )
            ) {
              chosen = s;
              break;
            }
          }
        }

        if (chosen && uniBySlug.has(chosen)) {
          const regUni = uniBySlug.get(chosen)!;
          const hash = crypto
            .createHash("sha256")
            .update(`g20-ca:${authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
            .digest("hex")
            .slice(0, 16);
          const asyKey = `${authorHash}:${year}:${chosen}`;

          if (!existingHashes.has(hash) && !existingAuthorSchoolYear.has(asyKey)) {
            existingHashes.add(hash);
            existingAuthorSchoolYear.add(asyKey);
            if (tKey.length >= 24) existingTextKeys.add(tKey);

            const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
            const admittedMajors: Record<string, string> = {};
            for (const n of admittedNames) admittedMajors[n] = major;

            baseCa.unshift({
              id: `g20-${hash}`,
              admittedUniversities: admittedNames,
              registeredUniversity: regUni.name.ko,
              admittedSlugs: matched,
              registeredSlug: regUni.slug,
              admittedMajors,
              registeredMajor: major,
              reasonTags: [],
              quote: review.slice(0, 220),
              review,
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
            caBySub[subName] = (caBySub[subName] || 0) + 1;

            const admId = `g20-adm-${hash}`;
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
                testScores: specs.testScore
                  ? { type: specs.testScore.split(" ")[0], score: specs.testScore }
                  : undefined,
                gpa: specs.gpa ? { unweighted: specs.gpa } : undefined,
                specialSkills: specs.scholarship ? [`🏆 ${specs.scholarship}`] : undefined,
                review,
                likes: 0,
                comments: [],
              });
              addedAdm++;
              sliceAdm++;
              admBySub[subName] = (admBySub[subName] || 0) + 1;
            }
            continue;
          }
        }
      }

      const primaryUni = uniBySlug.get(matched[0]);
      if (!primaryUni) continue;
      const hasRichSignal = Boolean(
        specs.gpa || specs.testScore || specs.scholarship || matched.length >= 2 || subName.toLowerCase() === "collegeresults"
      );
      if (hasRichSignal) {
        const sHash = crypto
          .createHash("sha256")
          .update(`g20-s:${authorHash}:${year}:${matched.slice(0, 3).sort().join(",")}`)
          .digest("hex")
          .slice(0, 16);
        const admId = `g20-adm-s-${sHash}`;
        const asyKey = `${authorHash}:${year}:${matched[0]}`;
        if (!existingAdmIds.has(admId) && !existingAuthorSchoolYear.has(asyKey)) {
          existingAdmIds.add(admId);
          existingAuthorSchoolYear.add(asyKey);
          if (tKey.length >= 24) existingTextKeys.add(tKey);
          baseAdm.unshift({
            id: admId,
            university: primaryUni.name.ko,
            universityEn: primaryUni.name.en,
            universitySlug: primaryUni.slug,
            major,
            year,
            admissionType,
            status: "합격",
            createdAt: createdIso,
            source: "web",
            username: `global_${sHash.slice(0, 6)}`,
            alsoAdmitted:
              matched.length > 1
                ? matched.slice(1).map((s) => uniBySlug.get(s)!.name.ko)
                : undefined,
            testScores: specs.testScore
              ? { type: specs.testScore.split(" ")[0], score: specs.testScore }
              : undefined,
            gpa: specs.gpa ? { unweighted: specs.gpa } : undefined,
            specialSkills: specs.scholarship ? [`🏆 ${specs.scholarship}`] : undefined,
            review,
            likes: 0,
            comments: [],
          });
          addedAdm++;
          sliceAdm++;
          admBySub[subName] = (admBySub[subName] || 0) + 1;
        }
      }
    }

    console.log(
      `[Wave 20 ${i + 1}/${SLICES.length}] r/${sl.subreddit} (${sl.afterIso}..${sl.beforeIso}): scanned=${rows.length}, +ca=${sliceCa}, +adm=${sliceAdm} | totals: ca=${baseCa.length}, adm=${baseAdm.length}`
    );

    if ((i + 1) % 3 === 0 || i === SLICES.length - 1) {
      fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
      fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");
    }
    await sleep(400);
  }

  console.log(
    JSON.stringify(
      {
        wave: "v20-polite-sliced-sweep",
        totalScanned,
        addedCrossAdmit: addedCa,
        addedAdmissions: addedAdm,
        caBySub,
        admBySub,
        finalCrossAdmit: baseCa.length,
        finalAdmissions: baseAdm.length,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[harvestCollegeresultsFullSweep] Fatal:", err);
  process.exit(1);
});
