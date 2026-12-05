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
} from "./lib/admissionsHarvestHelpers";

/**
 * Wave 18 — Global Non-US & International Pure Cursor-Paginated Deep Sweep (Prefix g18- / g18-adm-)
 * Uses indexed (subreddit, created_utc) cursor sweeps across UK, Canada, Singapore, East Asia, Europe, India & Australia.
 * Strictly ZERO Orbi data, strictly ZERO synthetic data.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

interface SweepRange {
  subreddit: string;
  afterIso: string;
  beforeIso: string;
  maxPages: number;
}

const GLOBAL_SWEEPS: SweepRange[] = [
  // UK: peak UCAS offer & firm/insurance season (Feb–May)
  { subreddit: "6thForm", afterIso: "2025-02-01", beforeIso: "2025-05-31", maxPages: 25 },
  { subreddit: "6thForm", afterIso: "2024-02-01", beforeIso: "2024-05-31", maxPages: 25 },
  { subreddit: "UniUK", afterIso: "2025-02-01", beforeIso: "2025-06-01", maxPages: 18 },
  { subreddit: "UniUK", afterIso: "2024-02-01", beforeIso: "2024-06-01", maxPages: 18 },
  // Canada: peak OUAC/UBC/McGill offer season (Mar–May)
  { subreddit: "OntarioUniversities", afterIso: "2025-03-01", beforeIso: "2025-06-05", maxPages: 22 },
  { subreddit: "OntarioUniversities", afterIso: "2024-03-01", beforeIso: "2024-06-05", maxPages: 22 },
  { subreddit: "CanadaUniversities", afterIso: "2024-02-01", beforeIso: "2025-06-15", maxPages: 20 },
  // Singapore & HK: peak university offer season (Apr–Jun)
  { subreddit: "SGExams", afterIso: "2025-04-01", beforeIso: "2025-06-15", maxPages: 22 },
  { subreddit: "SGExams", afterIso: "2024-04-01", beforeIso: "2024-06-15", maxPages: 22 },
  { subreddit: "nus", afterIso: "2024-04-01", beforeIso: "2025-06-30", maxPages: 12 },
  // East Asia: JP / KR / CN
  { subreddit: "StudyInJapan", afterIso: "2022-01-01", beforeIso: "2026-06-01", maxPages: 20 },
  { subreddit: "StudyinKorea", afterIso: "2022-01-01", beforeIso: "2026-06-01", maxPages: 16 },
  { subreddit: "StudyInChina", afterIso: "2022-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  // Europe: Germany, Netherlands, Switzerland
  { subreddit: "studying_in_germany", afterIso: "2024-06-01", beforeIso: "2026-06-01", maxPages: 18 },
  { subreddit: "StudyInTheNetherlands", afterIso: "2023-01-01", beforeIso: "2026-06-01", maxPages: 16 },
  { subreddit: "ethz", afterIso: "2022-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "TUDelft", afterIso: "2022-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  // India & Australia
  { subreddit: "CATpreparation", afterIso: "2025-04-01", beforeIso: "2025-06-15", maxPages: 18 },
  { subreddit: "unimelb", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  { subreddit: "unsw", afterIso: "2024-01-01", beforeIso: "2026-06-01", maxPages: 12 },
  // Global PhD & TransferStudents
  { subreddit: "PhD", afterIso: "2025-02-01", beforeIso: "2025-05-01", maxPages: 18 },
  { subreddit: "TransferStudents", afterIso: "2025-04-01", beforeIso: "2025-06-15", maxPages: 18 },
];

async function fetchRange(range: SweepRange): Promise<any[]> {
  const afterTs = Math.floor(new Date(range.afterIso).getTime() / 1000);
  let beforeTs = Math.floor(new Date(range.beforeIso).getTime() / 1000);
  const out: any[] = [];

  for (let page = 0; page < range.maxPages; page++) {
    const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
      range.subreddit
    )}&after=${afterTs}&before=${beforeTs}&limit=100&sort=desc`;

    let data: any[] = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitDeepSweep18Global/1.1" },
          signal: AbortSignal.timeout(20000),
        });
        if (res.status === 429 || res.status >= 500) {
          await sleep(3500 * (attempt + 1));
          continue;
        }
        if (!res.ok) break;
        const json = await res.json();
        data = Array.isArray(json?.data) ? json.data : [];
        break;
      } catch {
        await sleep(2500 * (attempt + 1));
      }
    }

    if (data.length === 0) break;
    out.push(...data);

    const minTs = Math.min(...data.map((d) => Number(d.created_utc || beforeTs)));
    if (!Number.isFinite(minTs) || minTs >= beforeTs) break;
    beforeTs = minTs - 1;
    if (beforeTs <= afterTs) break;
    await sleep(600);
  }
  return out;
}

function detectGlobalType(text: string, sub: string): string {
  const s = sub.toLowerCase();
  if (s === "6thform" || s === "uniuk") return "UCAS";
  if (s === "ontariouniversities" || s === "canadauniversities") return "OUAC / CA";
  if (s === "sgexams" || s === "nus") return "SG Direct";
  if (s === "studyinjapan") return /mext/i.test(text) ? "MEXT" : "JP Intl";
  if (s === "studyinkorea") return /gks|kgsp/i.test(text) ? "GKS" : "KR Intl";
  if (s === "studyinchina") return /csc/i.test(text) ? "CSC" : "CN Intl";
  if (s === "studying_in_germany" || s === "studyinthenetherlands" || s === "ethz" || s === "tudelft") return "EU Direct";
  if (s === "catpreparation") return "MBA (CAT)";
  if (s === "unimelb" || s === "unsw" || s === "usyd") return "AU Direct";
  if (s === "phd") return "PhD";
  if (s === "transferstudents") return "Transfer";
  return "RD";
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

  const admitCue = /\b(?:accepted|admitted|offer|offers|bread|baked|firm choice|firmed|committed|attending|enrolled|converted|got in|got into|mext|gks|csc|unconditional|conditional offer|received offer)\b/i;
  const choiceRx = /(?:firm(?:ed|ing)?(?:\s+choice)?(?:\s+is|\s+at)?|committed to|attending|enrolled at|chose|choosing|decided on|going to|accepted offer (?:from|at)|headed to|converted and joining)\s+([^\n.,;!?]{2,65})/gi;

  const seenPostIds = new Set<string>();
  let totalScanned = 0;
  let addedCa = 0;
  let addedAdm = 0;
  const caBySub: Record<string, number> = {};
  const admBySub: Record<string, number> = {};

  for (let sIdx = 0; sIdx < GLOBAL_SWEEPS.length; sIdx++) {
    const sw = GLOBAL_SWEEPS[sIdx];
    const rows = await fetchRange(sw);
    let rangeCa = 0;
    let rangeAdm = 0;

    for (const p of rows) {
      if (!p?.id || seenPostIds.has(p.id)) continue;
      seenPostIds.add(p.id);
      totalScanned++;

      const title = cleanTextStr(String(p.title || "")).trim();
      const body = cleanTextStr(String(p.selftext || "")).trim();
      if (!title || body === "[deleted]" || body === "[removed]") continue;
      const full = `${title}\n${body}`;
      if (full.length < 35 || /orbi|오르비/i.test(full)) continue;
      if (!admitCue.test(full)) continue;
      if (/\?\s*$/.test(title) && !/\b(?:accepted|admitted|offer|got in|firmed|committed|bread|converted)\b/i.test(title)) {
        continue;
      }

      const acceptedText = extractAcceptedSegment(title, body);
      const matched: string[] = [];
      for (const [slug, rxs] of compiledMap.entries()) {
        if (rxs.some((rx) => rx.test(acceptedText))) {
          matched.push(slug);
        }
        if (matched.length >= 10) break;
      }
      if (matched.length === 0) continue;

      const review = cleanTextStr(
        `${title}${body ? " — " + body.replace(/\s+/g, " ").slice(0, 320) : ""}`
      ).trim();
      const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
      if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

      const authorHash = crypto
        .createHash("sha256")
        .update(String(p.author || p.id))
        .digest("hex")
        .slice(0, 12);
      const subName = String(p.subreddit || sw.subreddit);
      const specs = extractSpecs(full);
      const major = detectMajor(full, subName);
      const admissionType = detectGlobalType(full, subName);
      const createdUtc = Number(p.created_utc || Math.floor(Date.now() / 1000));
      const year = Math.min(2026, Math.max(2020, new Date(createdUtc * 1000).getUTCFullYear()));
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
                new RegExp(`(${r.source})[^\\n]{0,45}(?:firm|committed|attending|enrolled|going here|🎉|✅|🍞)`, "i").test(
                  acceptedText
                )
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
            .update(`g18-ca:${authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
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
              id: `g18-${hash}`,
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
            rangeCa++;
            caBySub[subName] = (caBySub[subName] || 0) + 1;

            const admId = `g18-adm-${hash}`;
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
              rangeAdm++;
              admBySub[subName] = (admBySub[subName] || 0) + 1;
            }
            continue;
          }
        }
      }

      const primaryUni = uniBySlug.get(matched[0]);
      if (!primaryUni) continue;
      const isNonUs = primaryUni.region !== "US";
      const strongSignal = Boolean(
        specs.gpa ||
          specs.testScore ||
          specs.scholarship ||
          matched.length >= 2 ||
          (isNonUs && /\b(?:bread|offer|accepted|admitted|converted|mext|gks|csc|got in|got into)\b/i.test(title))
      );
      if (strongSignal) {
        const sHash = crypto
          .createHash("sha256")
          .update(`g18-s:${authorHash}:${year}:${matched.slice(0, 3).sort().join(",")}`)
          .digest("hex")
          .slice(0, 16);
        const admId = `g18-adm-s-${sHash}`;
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
          rangeAdm++;
          admBySub[subName] = (admBySub[subName] || 0) + 1;
        }
      }
    }

    console.log(
      `[Wave 18 ${sIdx + 1}/${GLOBAL_SWEEPS.length}] r/${sw.subreddit} (${sw.afterIso}..${sw.beforeIso}): scanned=${rows.length}, +ca=${rangeCa}, +adm=${rangeAdm} | totals: ca=${baseCa.length}, adm=${baseAdm.length}`
    );

    if ((sIdx + 1) % 4 === 0 || sIdx === GLOBAL_SWEEPS.length - 1) {
      fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
      fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");
    }
    await sleep(300);
  }

  console.log(
    JSON.stringify(
      {
        wave: "v18-global-cursor-sweep",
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
  console.error("[harvestAdmissionsMegaWave18Global] Fatal:", err);
  process.exit(1);
});
