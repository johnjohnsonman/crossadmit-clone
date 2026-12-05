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
 * Wave 17B — Pure B-Tree Cursor-Paginated Deep Sweep (Prefix g17b- / g17b-adm-)
 * Avoids slow full-text `title=` search; walks indexed `(subreddit, created_utc)` ranges cleanly.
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

const SWEEPS: SweepRange[] = [
  // r/collegeresults: full multi-year sweep (every post is an admissions outcome!)
  { subreddit: "collegeresults", afterIso: "2024-06-01", beforeIso: "2026-06-01", maxPages: 45 },
  { subreddit: "collegeresults", afterIso: "2023-01-01", beforeIso: "2024-06-01", maxPages: 45 },
  { subreddit: "collegeresults", afterIso: "2021-06-01", beforeIso: "2023-01-01", maxPages: 45 },
  { subreddit: "collegeresults", afterIso: "2019-01-01", beforeIso: "2021-06-01", maxPages: 35 },

  // r/TransferToTop25: spring & summer decision waves
  { subreddit: "TransferToTop25", afterIso: "2024-03-01", beforeIso: "2025-07-01", maxPages: 25 },
  { subreddit: "TransferToTop25", afterIso: "2022-03-01", beforeIso: "2024-03-01", maxPages: 25 },

  // r/lawschooladmissions: peak cycle recap & deposit season (Apr 1 – May 31 each year)
  { subreddit: "lawschooladmissions", afterIso: "2025-04-01", beforeIso: "2025-06-01", maxPages: 20 },
  { subreddit: "lawschooladmissions", afterIso: "2024-04-01", beforeIso: "2024-06-01", maxPages: 20 },
  { subreddit: "lawschooladmissions", afterIso: "2023-04-01", beforeIso: "2023-06-01", maxPages: 20 },
  { subreddit: "lawschooladmissions", afterIso: "2022-04-01", beforeIso: "2022-06-01", maxPages: 15 },

  // r/MBA: peak R1 (Dec) & R2 (Mar-Apr) decision waves
  { subreddit: "MBA", afterIso: "2025-03-15", beforeIso: "2025-05-15", maxPages: 18 },
  { subreddit: "MBA", afterIso: "2024-03-15", beforeIso: "2024-05-15", maxPages: 18 },
  { subreddit: "MBA", afterIso: "2023-03-15", beforeIso: "2023-05-15", maxPages: 15 },

  // r/gradadmissions & r/MSCS: peak offer & decision waves (Mar 1 – Apr 20)
  { subreddit: "gradadmissions", afterIso: "2025-03-01", beforeIso: "2025-04-20", maxPages: 25 },
  { subreddit: "gradadmissions", afterIso: "2024-03-01", beforeIso: "2024-04-20", maxPages: 25 },
  { subreddit: "MSCS", afterIso: "2024-02-15", beforeIso: "2025-05-15", maxPages: 25 },

  // r/premed & r/predental: peak Sankey / decision season (Apr 15 – Jun 1)
  { subreddit: "premed", afterIso: "2025-04-15", beforeIso: "2025-06-05", maxPages: 18 },
  { subreddit: "premed", afterIso: "2024-04-15", beforeIso: "2024-06-05", maxPages: 18 },
  { subreddit: "predental", afterIso: "2024-12-10", beforeIso: "2025-04-15", maxPages: 15 },

  // r/IntltoUSA & r/QuestBridge
  { subreddit: "IntltoUSA", afterIso: "2024-03-15", beforeIso: "2025-05-20", maxPages: 18 },
  { subreddit: "QuestBridge", afterIso: "2023-11-25", beforeIso: "2025-05-15", maxPages: 18 },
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
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitDeepSweep17B/1.0" },
          signal: AbortSignal.timeout(18000),
        });
        if (res.status === 429 || res.status >= 500) {
          await sleep(2500 * (attempt + 1));
          continue;
        }
        if (!res.ok) break;
        const json = await res.json();
        data = Array.isArray(json?.data) ? json.data : [];
        break;
      } catch {
        await sleep(1500 * (attempt + 1));
      }
    }

    if (data.length === 0) break;
    out.push(...data);

    const minTs = Math.min(...data.map((d) => Number(d.created_utc || beforeTs)));
    if (!Number.isFinite(minTs) || minTs >= beforeTs) break;
    beforeTs = minTs - 1;
    if (beforeTs <= afterTs) break;
    await sleep(320);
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

  const admitCue = /\b(?:accepted|admitted|acceptance|acceptances|got in|got into|offer|offers|committed|attending|enrolled|deposited|matriculating|matched|cycle recap|sankey|firm choice|in at|admit)\b/i;
  const choiceRx = /(?:committed to|attending|enrolled at|enrolled in|chose|choosing|decided on|going to|deposited at|matriculating at|will attend|final choice(?: is|:)?|headed to|heading to|matched (?:to|with))\s+([^\n.,;!?]{2,65})/gi;

  const seenPostIds = new Set<string>();
  let totalScanned = 0;
  let addedCa = 0;
  let addedAdm = 0;
  const caBySub: Record<string, number> = {};
  const admBySub: Record<string, number> = {};

  for (let sIdx = 0; sIdx < SWEEPS.length; sIdx++) {
    const sw = SWEEPS[sIdx];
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
      if (full.length < 50 || /orbi|오르비/i.test(full)) continue;
      if (sw.subreddit !== "collegeresults" && !admitCue.test(full)) continue;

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
      const subName = String(p.subreddit || sw.subreddit);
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
            .update(`g17b-ca:${authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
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
              id: `g17b-${hash}`,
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

            const admId = `g17b-adm-${hash}`;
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

      // Spec-rich or multi-admit record
      const primaryUni = uniBySlug.get(matched[0]);
      if (!primaryUni) continue;
      const hasRichSignal = Boolean(
        specs.gpa || specs.testScore || specs.scholarship || matched.length >= 2 || subName.toLowerCase() === "collegeresults"
      );
      if (hasRichSignal) {
        const sHash = crypto
          .createHash("sha256")
          .update(`g17b-s:${authorHash}:${year}:${matched.slice(0, 3).sort().join(",")}`)
          .digest("hex")
          .slice(0, 16);
        const admId = `g17b-adm-s-${sHash}`;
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
      `[Wave 17B ${sIdx + 1}/${SWEEPS.length}] r/${sw.subreddit} (${sw.afterIso}..${sw.beforeIso}): scanned=${rows.length}, +ca=${rangeCa}, +adm=${rangeAdm} | totals: ca=${baseCa.length}, adm=${baseAdm.length}`
    );

    // Periodic checkpoint save every 4 ranges
    if ((sIdx + 1) % 4 === 0 || sIdx === SWEEPS.length - 1) {
      fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
      fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");
    }
    await sleep(300);
  }

  console.log(
    JSON.stringify(
      {
        wave: "v17b-deep-cursor-sweep",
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
  console.error("[harvestAdmissionsMegaWave17DeepWalk] Fatal:", err);
  process.exit(1);
});
