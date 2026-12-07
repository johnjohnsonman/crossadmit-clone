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
 * Polite Query-Targeted Global Admissions Harvest (Wave 23, Prefix v6-)
 *
 * Queries large indexed admissions subreddits on Arctic Shift with specific
 * global university & region keywords (Europe, UK, LatAm, Middle East, China,
 * Japan, Korea, India, Singapore, Canada, Australia, US) with polite 1.8s pacing
 * and full x-ratelimit-reset backoff so almost every call succeeds with high signal.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface QueryJob {
  subreddit: string;
  query: string;
  maxPages: number;
}

const QUERY_JOBS: QueryJob[] = [
  // Europe & UK
  { subreddit: "gradadmissions", query: "ETH Zurich", maxPages: 3 },
  { subreddit: "gradadmissions", query: "EPFL", maxPages: 2 },
  { subreddit: "gradadmissions", query: "TU Munich", maxPages: 3 },
  { subreddit: "gradadmissions", query: "TU Delft", maxPages: 3 },
  { subreddit: "gradadmissions", query: "Oxford", maxPages: 3 },
  { subreddit: "gradadmissions", query: "Cambridge", maxPages: 3 },
  { subreddit: "gradadmissions", query: "Imperial", maxPages: 3 },
  { subreddit: "collegeresults", query: "Oxford", maxPages: 3 },
  { subreddit: "collegeresults", query: "Cambridge", maxPages: 3 },
  { subreddit: "collegeresults", query: "Imperial", maxPages: 2 },
  { subreddit: "collegeresults", query: "Bocconi", maxPages: 2 },
  { subreddit: "collegeresults", query: "Sciences Po", maxPages: 2 },
  { subreddit: "6thForm", query: "Imperial", maxPages: 3 },
  { subreddit: "6thForm", query: "LSE", maxPages: 3 },
  { subreddit: "UniUK", query: "offer", maxPages: 3 },
  // Middle East & LatAm
  { subreddit: "collegeresults", query: "Abu Dhabi", maxPages: 3 },
  { subreddit: "IntltoUSA", query: "Abu Dhabi", maxPages: 3 },
  { subreddit: "gradadmissions", query: "KAUST", maxPages: 3 },
  { subreddit: "gradadmissions", query: "Technion", maxPages: 2 },
  { subreddit: "collegeresults", query: "Brazil", maxPages: 2 },
  { subreddit: "collegeresults", query: "Mexico", maxPages: 2 },
  { subreddit: "IntltoUSA", query: "Brazil", maxPages: 2 },
  { subreddit: "IntltoUSA", query: "Turkey", maxPages: 2 },
  // East Asia (Korea, Japan, China, HK, SG) & India
  { subreddit: "collegeresults", query: "Yonsei", maxPages: 2 },
  { subreddit: "collegeresults", query: "KAIST", maxPages: 2 },
  { subreddit: "collegeresults", query: "Tokyo", maxPages: 2 },
  { subreddit: "collegeresults", query: "Waseda", maxPages: 2 },
  { subreddit: "collegeresults", query: "Tsinghua", maxPages: 2 },
  { subreddit: "collegeresults", query: "NYU Shanghai", maxPages: 2 },
  { subreddit: "collegeresults", query: "NUS", maxPages: 2 },
  { subreddit: "collegeresults", query: "HKU", maxPages: 2 },
  { subreddit: "gradadmissions", query: "Tokyo", maxPages: 2 },
  { subreddit: "gradadmissions", query: "Tsinghua", maxPages: 2 },
  { subreddit: "gradadmissions", query: "KAIST", maxPages: 2 },
  { subreddit: "gradadmissions", query: "NUS", maxPages: 3 },
  { subreddit: "gradadmissions", query: "IIT", maxPages: 3 },
  // Canada, Australia & High-Density US Multi-Offer
  { subreddit: "collegeresults", query: "Toronto", maxPages: 3 },
  { subreddit: "collegeresults", query: "Waterloo", maxPages: 3 },
  { subreddit: "collegeresults", query: "Melbourne", maxPages: 2 },
  { subreddit: "collegeresults", query: "committed", maxPages: 5 },
  { subreddit: "TransferToTop25", query: "committed", maxPages: 4 },
  { subreddit: "MBA", query: "admitted", maxPages: 4 },
  { subreddit: "lawschooladmissions", query: "cycle recap", maxPages: 5 },
];

async function fetchJob(job: QueryJob): Promise<any[]> {
  let beforeTs = Math.floor(Date.now() / 1000);
  const out: any[] = [];

  for (let p = 0; p < job.maxPages; p++) {
    const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
      job.subreddit
    )}&query=${encodeURIComponent(job.query)}&before=${beforeTs}&limit=100&sort=desc`;

    let data: any[] = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": "CrossAdmitMarathonV6/1.0" },
          signal: AbortSignal.timeout(20000),
        });
        if (res.status === 429) {
          const resetHdr = Number(res.headers.get("x-ratelimit-reset") || res.headers.get("retry-after") || 25);
          const waitMs = Math.min(60000, Math.max(10000, (resetHdr + 3) * 1000));
          console.log(`  [429] r/${job.subreddit} "${job.query}" p${p}: waiting ${Math.round(waitMs / 1000)}s...`);
          await sleep(waitMs);
          continue;
        }
        if (res.status >= 500) {
          await sleep(5000 * (attempt + 1));
          continue;
        }
        if (!res.ok) break;
        const json = await res.json();
        data = Array.isArray(json?.data) ? json.data : [];
        break;
      } catch {
        await sleep(4000 * (attempt + 1));
      }
    }

    if (data.length === 0) break;
    out.push(...data);
    const minTs = Math.min(...data.map((d) => Number(d.created_utc || beforeTs)));
    if (!Number.isFinite(minTs) || minTs >= beforeTs) break;
    beforeTs = minTs - 1;
    await sleep(1800);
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

  const save = () => {
    fs.writeFileSync(caPath, JSON.stringify(baseCa, null, 2), "utf-8");
    fs.writeFileSync(admPath, JSON.stringify(baseAdm, null, 2), "utf-8");
  };

  for (let i = 0; i < QUERY_JOBS.length; i++) {
    const job = QUERY_JOBS[i];
    const rows = await fetchJob(job);
    let sCa = 0;
    let sAdm = 0;

    for (const p of rows) {
      if (!p?.id || seenPostIds.has(p.id)) continue;
      seenPostIds.add(p.id);
      totalScanned++;

      const title = cleanTextStr(String(p.title || "")).trim();
      const body = cleanTextStr(String(p.selftext || "")).trim();
      if (!title || body === "[deleted]" || body === "[removed]") continue;
      if (title.length + body.length < 40) continue;
      if (/orbi\.kr|오르비/i.test(title) || /orbi\.kr|오르비/i.test(body)) continue;

      const subName = String(p.subreddit || job.subreddit);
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

      if (
        parsed.acceptedSlugs.length >= 2 &&
        parsed.enrolledSlug &&
        uniBySlug.has(parsed.enrolledSlug)
      ) {
        const regUni = uniBySlug.get(parsed.enrolledSlug)!;
        const hash = crypto
          .createHash("sha256")
          .update(`v6-ca:${authorHash}:${year}:${[...parsed.acceptedSlugs].sort().join(",")}:${parsed.enrolledSlug}`)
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
            id: `v6-${hash}`,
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
          sCa++;

          const admId = `v6-adm-${hash}`;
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
            sAdm++;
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

      const singleHash = crypto
        .createHash("sha256")
        .update(`v6-s:${p.id}:${primaryUni.slug}:${status}`)
        .digest("hex")
        .slice(0, 16);
      const admId = `v6-adm-s-${singleHash}`;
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
      sAdm++;
      addedByRegion[primaryUni.region] = (addedByRegion[primaryUni.region] || 0) + 1;
    }

    console.log(
      `[Wave23 ${i + 1}/${QUERY_JOBS.length}] r/${job.subreddit} "${job.query}": scanned=${rows.length}, +ca=${sCa}, +adm=${sAdm} | total +adm=${addedAdm}, +ca=${addedCa}`
    );
    if ((i + 1) % 6 === 0) save();
  }

  save();
  console.log("\n=== WAVE 23 COMPLETE ===");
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
