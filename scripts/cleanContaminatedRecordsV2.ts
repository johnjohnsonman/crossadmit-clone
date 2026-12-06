import fs from "fs";
import path from "path";
import type {
  UniversityProfile,
  CrossAdmitSubmission,
  AdmissionRecord,
} from "../lib/types";
import {
  buildStrictAliasRules,
  parseAdmissionPostStrict,
} from "./lib/strictAdmissionsParser";

/**
 * Step 3 — Full Strict Clean-up of Existing DB
 * - Preserves clean direct/Korean structured records (ca-*, adm-*, clean legacy-*)
 * - Re-verifies ALL harvested public-archive records (m5, w4, intl, pub, g7..g21) through v2 Strict Whitelist Parser
 * - Drops Chance Me / Profile Review / Question / Unverifiable truncated records
 * - Splits Accepted vs Waitlisted vs Rejected cleanly so ZERO rejected/waitlisted schools remain in admitted lists
 */

function splitReviewTitleBody(review: string): { title: string; body: string } {
  const sep = review.indexOf(" — ");
  if (sep > 0 && sep < 220) {
    return { title: review.slice(0, sep).trim(), body: review.slice(sep + 3).trim() };
  }
  const dot = review.indexOf(". ");
  if (dot > 0 && dot < 140) {
    return { title: review.slice(0, dot).trim(), body: review.slice(dot + 2).trim() };
  }
  return { title: "", body: review.trim() };
}

function isTrustedLocalId(id: string): boolean {
  return /^(?:ca-|adm-|legacy-|kr-dc-|pub-kr-|user-)/.test(id);
}

async function main() {
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const caPath = path.join(process.cwd(), "data", "crossadmit.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf-8"));
  const oldCa: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));
  const oldAdm: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));

  const uniBySlug = new Map(unis.map((u) => [u.slug, u]));
  const rules = buildStrictAliasRules(unis);

  const cleanCa: CrossAdmitSubmission[] = [];
  let caTrustedKept = 0;
  let caHarvestKept = 0;
  let caDropped = 0;

  for (const r of oldCa) {
    const rev = String(r.review || r.quote || "");
    if (/orbi|오르비/i.test(rev)) {
      caDropped++;
      continue;
    }

    if (isTrustedLocalId(r.id) || r.source === "direct" || r.source === "seed") {
      cleanCa.push(r);
      caTrustedKept++;
      continue;
    }

    if (!rev || rev.length < 25) {
      caDropped++;
      continue;
    }

    const { title, body } = splitReviewTitleBody(rev);
    const sub = (r.subreddit || "").replace(/^r\//i, "");
    const parsed = parseAdmissionPostStrict(title, body, rules, sub);

    // CrossAdmit requires >= 2 VERIFIED acceptances AND a VERIFIED enrolled choice
    if (
      parsed.confidence === "none" ||
      parsed.acceptedSlugs.length < 2 ||
      !parsed.enrolledSlug ||
      !uniBySlug.has(parsed.enrolledSlug)
    ) {
      caDropped++;
      continue;
    }

    const regUni = uniBySlug.get(parsed.enrolledSlug)!;
    const admittedNames = parsed.acceptedSlugs
      .map((s) => uniBySlug.get(s)?.name.ko)
      .filter((x): x is string => Boolean(x));
    const waitlistedNames = parsed.waitlistedSlugs
      .map((s) => uniBySlug.get(s)?.name.ko)
      .filter((x): x is string => Boolean(x));
    const rejectedNames = parsed.rejectedSlugs
      .map((s) => uniBySlug.get(s)?.name.ko)
      .filter((x): x is string => Boolean(x));

    const admittedMajors: Record<string, string> = {};
    for (const n of admittedNames) admittedMajors[n] = r.registeredMajor || "General Studies";

    cleanCa.push({
      ...r,
      admittedUniversities: admittedNames,
      registeredUniversity: regUni.name.ko,
      admittedSlugs: parsed.acceptedSlugs,
      registeredSlug: regUni.slug,
      waitlistedUniversities: waitlistedNames.length ? waitlistedNames : undefined,
      rejectedUniversities: rejectedNames.length ? rejectedNames : undefined,
      waitlistedSlugs: parsed.waitlistedSlugs.length ? parsed.waitlistedSlugs : undefined,
      rejectedSlugs: parsed.rejectedSlugs.length ? parsed.rejectedSlugs : undefined,
      admittedMajors,
    });
    caHarvestKept++;
  }

  const cleanAdm: AdmissionRecord[] = [];
  let admTrustedKept = 0;
  let admHarvestKept = 0;
  let admDropped = 0;
  const admStatusCounts: Record<string, number> = { 등록: 0, 합격: 0, 대기: 0, 불합격: 0 };

  for (const r of oldAdm) {
    const rev = String(r.review || "");
    if (/orbi|오르비/i.test(rev)) {
      admDropped++;
      continue;
    }

    if (isTrustedLocalId(r.id) || r.source === "verified") {
      cleanAdm.push(r);
      admTrustedKept++;
      admStatusCounts[r.status] = (admStatusCounts[r.status] || 0) + 1;
      continue;
    }

    if (!rev || rev.length < 25) {
      admDropped++;
      continue;
    }

    const { title, body } = splitReviewTitleBody(rev);
    const parsed = parseAdmissionPostStrict(title, body, rules, "");

    if (parsed.confidence === "none") {
      admDropped++;
      continue;
    }

    const waitlistedNames = parsed.waitlistedSlugs
      .map((s) => uniBySlug.get(s)?.name.ko)
      .filter((x): x is string => Boolean(x));
    const rejectedNames = parsed.rejectedSlugs
      .map((s) => uniBySlug.get(s)?.name.ko)
      .filter((x): x is string => Boolean(x));

    if (parsed.acceptedSlugs.length > 0) {
      const primarySlug = parsed.enrolledSlug || parsed.acceptedSlugs[0];
      const primaryUni = uniBySlug.get(primarySlug);
      if (!primaryUni) {
        admDropped++;
        continue;
      }
      const alsoNames = parsed.acceptedSlugs
        .filter((s) => s !== primarySlug)
        .map((s) => uniBySlug.get(s)?.name.ko)
        .filter((x): x is string => Boolean(x));
      const status: "등록" | "합격" = parsed.enrolledSlug ? "등록" : "합격";

      cleanAdm.push({
        ...r,
        university: primaryUni.name.ko,
        universityEn: primaryUni.name.en,
        universitySlug: primaryUni.slug,
        status,
        alsoAdmitted: alsoNames.length ? alsoNames : undefined,
        waitlistedSchools: waitlistedNames.length ? waitlistedNames : undefined,
        rejectedSchools: rejectedNames.length ? rejectedNames : undefined,
      });
      admHarvestKept++;
      admStatusCounts[status]++;
    } else if (parsed.rejectedSlugs.length > 0 || parsed.waitlistedSlugs.length > 0) {
      // Genuine waitlist-only or rejection-only record!
      const isRejPrimary = parsed.rejectedSlugs.length > 0;
      const primarySlug = isRejPrimary ? parsed.rejectedSlugs[0] : parsed.waitlistedSlugs[0];
      const primaryUni = uniBySlug.get(primarySlug);
      if (!primaryUni) {
        admDropped++;
        continue;
      }
      const status: "불합격" | "대기" = isRejPrimary ? "불합격" : "대기";

      cleanAdm.push({
        ...r,
        university: primaryUni.name.ko,
        universityEn: primaryUni.name.en,
        universitySlug: primaryUni.slug,
        status,
        alsoAdmitted: undefined,
        waitlistedSchools: waitlistedNames.length ? waitlistedNames : undefined,
        rejectedSchools: rejectedNames.length ? rejectedNames : undefined,
      });
      admHarvestKept++;
      admStatusCounts[status]++;
    } else {
      admDropped++;
    }
  }

  fs.writeFileSync(caPath, JSON.stringify(cleanCa, null, 2) + "\n", "utf-8");
  fs.writeFileSync(admPath, JSON.stringify(cleanAdm, null, 2) + "\n", "utf-8");

  console.log(
    JSON.stringify(
      {
        crossadmit: {
          before: oldCa.length,
          after: cleanCa.length,
          trustedKept: caTrustedKept,
          harvestVerifiedKept: caHarvestKept,
          droppedContaminatedOrUnverifiable: caDropped,
        },
        admissions: {
          before: oldAdm.length,
          after: cleanAdm.length,
          trustedKept: admTrustedKept,
          harvestVerifiedKept: admHarvestKept,
          droppedContaminatedOrUnverifiable: admDropped,
          statusBreakdown: admStatusCounts,
        },
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("[cleanContaminatedRecordsV2] Fatal:", err);
  process.exit(1);
});
