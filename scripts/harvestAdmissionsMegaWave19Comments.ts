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
 * Wave 19 — Decision Megathread Comments High-Density Harvester (Prefix g19- / g19-adm-)
 * Uses Arctic Shift /api/comments/search to collect structured student decision comments
 * containing explicit GPA / SAT / ACT / LSAT / GMAT / GRE + accepted schools + committed school.
 * Strictly ZERO Orbi data, strictly ZERO synthetic data.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cleanTextStr(s: string): string {
  const noNull = s.replace(/\u0000/g, "");
  return typeof noNull.toWellFormed === "function"
    ? noNull.toWellFormed()
    : noNull.replace(/[\uD800-\uDFFF]/g, "");
}

interface CommentStream {
  subreddit: string;
  body: string;
  maxPages: number;
  afterIso: string;
}

const COMMENT_STREAMS: CommentStream[] = [
  { subreddit: "ApplyingToCollege", body: "committed", maxPages: 18, afterIso: "2021-01-01" },
  { subreddit: "ApplyingToCollege", body: "decision: accepted", maxPages: 18, afterIso: "2021-01-01" },
  { subreddit: "collegeresults", body: "committed", maxPages: 12, afterIso: "2021-01-01" },
  { subreddit: "lawschooladmissions", body: "deposited", maxPages: 14, afterIso: "2021-01-01" },
  { subreddit: "lawschooladmissions", body: "committed", maxPages: 10, afterIso: "2021-01-01" },
  { subreddit: "MBA", body: "matriculating", maxPages: 8, afterIso: "2020-01-01" },
  { subreddit: "MBA", body: "admitted", maxPages: 10, afterIso: "2022-01-01" },
  { subreddit: "gradadmissions", body: "accepted offer", maxPages: 12, afterIso: "2021-01-01" },
  { subreddit: "gradadmissions", body: "committed", maxPages: 10, afterIso: "2021-01-01" },
  { subreddit: "TransferToTop25", body: "committed", maxPages: 8, afterIso: "2021-01-01" },
  { subreddit: "premed", body: "matriculating", maxPages: 8, afterIso: "2021-01-01" },
  { subreddit: "6thForm", body: "firmed", maxPages: 10, afterIso: "2021-01-01" },
  { subreddit: "OntarioUniversities", body: "accepted", maxPages: 10, afterIso: "2022-01-01" },
  { subreddit: "SGExams", body: "accepted offer", maxPages: 8, afterIso: "2021-01-01" },
];

async function fetchCommentStream(stream: CommentStream): Promise<any[]> {
  const afterTs = Math.floor(new Date(stream.afterIso).getTime() / 1000);
  let beforeTs = Math.floor(Date.now() / 1000);
  const collected: any[] = [];

  for (let page = 0; page < stream.maxPages; page++) {
    const params = new URLSearchParams({
      subreddit: stream.subreddit,
      body: stream.body,
      after: String(afterTs),
      before: String(beforeTs),
      limit: "100",
      sort: "desc",
    });

    const url = `https://arctic-shift.photon-reddit.com/api/comments/search?${params.toString()}`;
    let data: any[] = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitMegaWave19Comments/1.1" },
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
    collected.push(...data);

    const minTs = Math.min(...data.map((d) => Number(d.created_utc || beforeTs)));
    if (!Number.isFinite(minTs) || minTs >= beforeTs) break;
    beforeTs = minTs - 1;
    if (beforeTs <= afterTs) break;
    await sleep(600);
  }
  return collected;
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

  for (const c of baseCa) {
    const k = (c.review || c.quote || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (k.length >= 24) existingTextKeys.add(k);
  }
  for (const a of baseAdm) {
    const k = (a.review || "").toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (k.length >= 24) existingTextKeys.add(k);
  }

  const seenIds = new Set<string>();
  const comments: Array<{
    id: string;
    subreddit: string;
    authorHash: string;
    body: string;
    createdUtc: number;
  }> = [];

  for (const stream of COMMENT_STREAMS) {
    const rows = await fetchCommentStream(stream);
    let kept = 0;
    for (const c of rows) {
      if (!c?.id || seenIds.has(c.id)) continue;
      seenIds.add(c.id);
      const body = cleanTextStr(String(c.body || "")).trim();
      if (!body || body.length < 60 || body === "[deleted]" || body === "[removed]") continue;
      if (/orbi|오르비/i.test(body)) continue;
      const author = String(c.author || c.id);
      if (author === "AutoModerator") continue;
      const authorHash = crypto.createHash("sha256").update(author).digest("hex").slice(0, 12);
      comments.push({
        id: String(c.id),
        subreddit: String(c.subreddit || stream.subreddit),
        authorHash,
        body,
        createdUtc: Number(c.created_utc || Math.floor(Date.now() / 1000)),
      });
      kept++;
    }
    console.log(`[Wave 19] r/${stream.subreddit} (${stream.body}): +${kept} comments (total=${comments.length})`);
    await sleep(140);
  }

  const choiceRx = /(?:committed to|attending|enrolled at|deposited at|matriculating at|firmed|firm choice(?: is|:)?|chose|decided on|going to|accepted offer (?:from|at)|will attend)\s+([^\n.,;!?]{2,65})/gi;

  let addedCa = 0;
  let addedAdm = 0;
  const caBySub: Record<string, number> = {};
  const admBySub: Record<string, number> = {};

  for (const cm of comments) {
    const acceptedText = extractAcceptedSegment("", cm.body);
    const matched: string[] = [];
    for (const [slug, rxs] of compiledMap.entries()) {
      if (rxs.some((rx) => rx.test(acceptedText))) {
        matched.push(slug);
      }
      if (matched.length >= 10) break;
    }
    if (matched.length === 0) continue;

    const specs = extractSpecs(cm.body);
    const hasHardStat = Boolean(specs.gpa || specs.testScore || specs.scholarship);
    // Require either 2+ schools OR hard applicant stats (GPA/test/scholarship) for comment-sourced records
    if (matched.length < 2 && !hasHardStat) continue;

    const review = cleanTextStr(cm.body.replace(/\s+/g, " ").slice(0, 340)).trim();
    const tKey = review.toLowerCase().replace(/[^a-z0-9가-힣]/g, "").slice(0, 64);
    if (tKey.length >= 24 && existingTextKeys.has(tKey)) continue;

    const major = detectMajor(cm.body, cm.subreddit);
    const admissionType = detectAdmissionType(cm.body, cm.subreddit);
    const year = Math.min(2026, Math.max(2020, new Date(cm.createdUtc * 1000).getUTCFullYear()));
    const createdIso = new Date(cm.createdUtc * 1000).toISOString();

    if (matched.length >= 2) {
      let chosen: string | null = null;
      choiceRx.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = choiceRx.exec(cm.body)) !== null) {
        const seg = m[1];
        for (const s of matched) {
          if ((compiledMap.get(s) || []).some((r) => r.test(seg))) {
            chosen = s;
            break;
          }
        }
        if (chosen) break;
      }

      if (chosen && uniBySlug.has(chosen)) {
        const regUni = uniBySlug.get(chosen)!;
        const hash = crypto
          .createHash("sha256")
          .update(`g19-ca:${cm.authorHash}:${year}:${[...matched].sort().join(",")}:${chosen}`)
          .digest("hex")
          .slice(0, 16);

        if (!existingHashes.has(hash)) {
          existingHashes.add(hash);
          if (tKey.length >= 24) existingTextKeys.add(tKey);

          const admittedNames = matched.map((s) => uniBySlug.get(s)!.name.ko);
          const admittedMajors: Record<string, string> = {};
          for (const n of admittedNames) admittedMajors[n] = major;

          baseCa.unshift({
            id: `g19-${hash}`,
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
            subreddit: `r/${cm.subreddit}`,
            verified: false,
            year,
            source: "public-archive",
            sourceHash: hash,
            createdAt: createdIso,
          });
          addedCa++;
          caBySub[cm.subreddit] = (caBySub[cm.subreddit] || 0) + 1;

          const admId = `g19-adm-${hash}`;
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
            admBySub[cm.subreddit] = (admBySub[cm.subreddit] || 0) + 1;
          }
          continue;
        }
      }
    }

    // Spec-rich admission comment
    if (hasHardStat) {
      const primaryUni = uniBySlug.get(matched[0]);
      if (!primaryUni) continue;
      const sHash = crypto
        .createHash("sha256")
        .update(`g19-s:${cm.authorHash}:${year}:${matched[0]}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `g19-adm-s-${sHash}`;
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
        admBySub[cm.subreddit] = (admBySub[cm.subreddit] || 0) + 1;
      }
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2) + "\n", "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2) + "\n", "utf-8");

  console.log(
    JSON.stringify(
      {
        wave: "v19-megathread-comments",
        commentsScanned: comments.length,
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
  console.error("[harvestAdmissionsMegaWave19Comments] Fatal:", err);
  process.exit(1);
});
