import {
  getAdmissionRecords,
  getCrossAdmitSubmissions,
  getUniversities,
} from "@/lib/dataStore";
import { getSupabaseAdmin } from "@/lib/supabase";
import { fetchAdmissionsFromBlob, fetchCrossAdmitsFromBlob } from "@/lib/blobStore";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "@/lib/types";

export interface ResolvedAdmissionResult {
  record: AdmissionRecord;
  linkedCross?: CrossAdmitSubmission;
  fromCrossAdmitOnly?: boolean;
}

function safeDecodeId(raw: string): string {
  const trimmed = (raw || "").trim();
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

function buildIdCandidates(id: string): string[] {
  const out = new Set<string>([id]);
  // Handle adm- <-> ca- and -adm- <-> - aliases cleanly
  if (id.includes("-adm-")) out.add(id.replace("-adm-", "-"));
  if (id.startsWith("adm-")) {
    out.add(id.slice(4));
    out.add(`ca-${id.slice(4)}`);
  }
  if (id.startsWith("ca-")) {
    out.add(`adm-${id.slice(3)}`);
    out.add(`adm-${id}`);
  }
  if (id.startsWith("pub-adm-")) out.add(`pub-${id.slice(8)}`);
  if (id.startsWith("pub-") && !id.startsWith("pub-adm-")) out.add(`pub-adm-${id.slice(4)}`);
  if (id.startsWith("legacy-ca-")) out.add(`legacy-adm-${id.slice(10)}`);
  if (id.startsWith("legacy-adm-")) out.add(`legacy-ca-${id.slice(11)}`);
  if (id.startsWith("user-ca-")) out.add(`user-adm-${id.slice(8)}`);
  if (id.startsWith("user-adm-")) out.add(`user-ca-${id.slice(9)}`);
  return Array.from(out);
}

/**
 * Converts a CrossAdmitSubmission (data/crossadmit.json or Supabase crossadmit_submissions)
 * into a full AdmissionRecord so EVERY cross-admit record renders a rich /admissions/[id] page
 * with zero 404 errors!
 */
export function convertCrossAdmitToAdmission(
  sub: CrossAdmitSubmission,
  unis: UniversityProfile[]
): AdmissionRecord {
  const regKey = (sub.registeredSlug || sub.registeredUniversity || "").trim().toLowerCase();
  const uni = unis.find(
    (u) =>
      u.slug.toLowerCase() === regKey ||
      u.name.ko.toLowerCase() === regKey ||
      u.name.en.toLowerCase() === regKey ||
      u.shortName.toLowerCase() === regKey
  );

  const otherNames = (sub.admittedUniversities || []).filter((name) => {
    const low = (name || "").trim().toLowerCase();
    if (!low) return false;
    if (low === (sub.registeredUniversity || "").trim().toLowerCase()) return false;
    if (uni && (low === uni.name.ko.toLowerCase() || low === uni.name.en.toLowerCase())) return false;
    return true;
  });

  const testScoreStr = sub.specs?.testScore?.trim() || "";
  let testType: "SAT" | "ACT" | "수능" | "기타" = "기타";
  if (/\bSAT\b/i.test(testScoreStr)) testType = "SAT";
  else if (/\bACT\b/i.test(testScoreStr)) testType = "ACT";
  else if (/수능|백분위|등급|모평|언매|미적|확통/.test(testScoreStr)) testType = "수능";

  const apList = sub.specs?.apIb
    ? sub.specs.apIb
        .split(/[,·/|]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const specialSkills: string[] = [];
  if (sub.specs?.scholarship) specialSkills.push(`🏆 ${sub.specs.scholarship}`);
  const extraSingle = (sub.specs as { extracurricular?: string } | undefined)?.extracurricular;
  if (extraSingle) specialSkills.push(extraSingle);
  if (Array.isArray(sub.specs?.extracurriculars)) {
    for (const ec of sub.specs.extracurriculars) {
      if (ec && !specialSkills.includes(ec)) specialSkills.push(ec);
    }
  }

  return {
    id: sub.id,
    university: uni ? (uni.region === "KR" ? uni.name.ko : uni.name.en) : sub.registeredUniversity,
    universityEn: uni?.name.en || sub.registeredUniversity,
    universitySlug: uni?.slug || sub.registeredSlug,
    major: sub.registeredMajor || "전공 미상",
    year: sub.year || 2026,
    admissionType: sub.admissionType || "복수합격",
    status: "등록",
    username: sub.username || (sub.verified ? "인증 합격자" : "익명"),
    hasPassword: sub.hasPassword,
    gpa: sub.specs?.gpa ? { unweighted: sub.specs.gpa, ap: apList } : apList ? { ap: apList } : undefined,
    testScores: testScoreStr ? { type: testType, score: testScoreStr } : undefined,
    specialSkills: specialSkills.length > 0 ? specialSkills : undefined,
    alsoAdmitted: otherNames,
    waitlistedSchools: sub.waitlistedUniversities,
    appliedSchools: sub.appliedUniversities,
    rejectedSchools: sub.rejectedUniversities,
    review: sub.review || sub.quote || "",
    source: sub.verified ? "verified" : sub.source === "direct" ? "user" : "web",
    createdAt: sub.createdAt ? new Date(sub.createdAt) : new Date(`${sub.year || 2026}-01-01T00:00:00.000Z`),
    likes: 0,
    comments: [],
  };
}

/**
 * Unified admission detail resolver:
 * 1. Exact/alias match in all-admissions.json (56,956+ records)
 * 2. Exact/alias match in crossadmit.json (31,427+ submissions — fixes 25,292 previously 404 IDs!)
 * 3. Live Supabase fallback (admissions_records + crossadmit_submissions) for newly submitted user records!
 */
export async function resolveAdmissionById(rawId: string): Promise<ResolvedAdmissionResult | null> {
  const id = safeDecodeId(rawId);
  if (!id) return null;
  const candidates = buildIdCandidates(id);
  const candidateSet = new Set(candidates);

  const allRecords = getAdmissionRecords();
  const exactAdm =
    allRecords.find((r) => r.id === id) ||
    allRecords.find((r) => candidateSet.has(r.id));

  if (exactAdm) {
    return { record: exactAdm };
  }

  // Fallback 2: CrossAdmit submissions JSON (all 31,427 cross-admit records!)
  const allCrossSubs = getCrossAdmitSubmissions();
  const exactCross =
    allCrossSubs.find((s) => s.id === id) ||
    allCrossSubs.find((s) => candidateSet.has(s.id));

  if (exactCross) {
    const unis = getUniversities();
    return {
      record: convertCrossAdmitToAdmission(exactCross, unis),
      linkedCross: exactCross,
      fromCrossAdmitOnly: true,
    };
  }

  // Fallbacks 3A & 3B ONLY apply to live user-submitted records (user-adm-* / user-ca-*).
  // Never resurrect purged static/scraped records (g*-adm-*, v*-adm-*, kin-*, etc.) from stale Supabase snapshots!
  const isUserSubmittedId = candidates.some((c) => /^user-(?:adm|ca)-/i.test(c));
  if (!isUserSubmittedId) {
    return null;
  }

  // Fallback 3A: Live Vercel Blob store (instant lookup for freshly submitted user records!)
  try {
    const blobAdms = await fetchAdmissionsFromBlob();
    const blobAdmHit =
      blobAdms.find((r) => r.id === id) || blobAdms.find((r) => candidateSet.has(r.id));
    if (blobAdmHit) {
      return { record: blobAdmHit };
    }
    const blobCas = await fetchCrossAdmitsFromBlob();
    const blobCaHit =
      blobCas.find((s) => s.id === id) || blobCas.find((s) => candidateSet.has(s.id));
    if (blobCaHit) {
      const unis = getUniversities();
      return {
        record: convertCrossAdmitToAdmission(blobCaHit, unis),
        linkedCross: blobCaHit,
        fromCrossAdmitOnly: true,
      };
    }
  } catch (err) {
    console.error("[resolveAdmissionById] Blob fallback error:", err);
  }

  // Fallback 3B: Live Supabase query (for fresh user-submitted records not yet baked into JSON)
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data: admRow } = await sb
        .from("admissions_records")
        .select("payload")
        .in("id", candidates)
        .limit(1)
        .maybeSingle();
      if (admRow?.payload) {
        return { record: admRow.payload as AdmissionRecord };
      }

      const { data: caRow } = await sb
        .from("crossadmit_submissions")
        .select("payload")
        .in("id", candidates)
        .limit(1)
        .maybeSingle();
      if (caRow?.payload) {
        const sub = caRow.payload as CrossAdmitSubmission;
        const unis = getUniversities();
        return {
          record: convertCrossAdmitToAdmission(sub, unis),
          linkedCross: sub,
          fromCrossAdmitOnly: true,
        };
      }
    } catch (err) {
      console.error("[resolveAdmissionById] Supabase fallback error:", err);
    }
  }

  return null;
}
