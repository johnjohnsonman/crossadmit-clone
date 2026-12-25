import { NextResponse } from "next/server";
import { getAdmissionRecords, getUniversities } from "@/lib/dataStore";
import type { AdmissionRecord, UniversityProfile } from "@/lib/types";

export const dynamic = "force-dynamic";

type TestKind = "ANY" | "SAT" | "ACT" | "IB" | "LSAT" | "GMAT" | "GRE" | "수능";
type GpaScale = "4.0" | "kr9";
type OutcomeRole = "등록" | "합격" | "대기" | "불합격";

interface ParsedSpec {
  gpa4?: number;
  gpaKr9?: number;
  sat?: number;
  act?: number;
  ib?: number;
  lsat?: number;
  gmat?: number;
  gre?: number;
  suneung?: number;
}

const MAJOR_GROUPS: Array<{ group: string; keywords: string[] }> = [
  {
    group: "cs",
    keywords: [
      "computer",
      "cs",
      "eecs",
      "software",
      "computing",
      "ai",
      "artificial intelligence",
      "cyber",
      "informatics",
      "컴퓨터",
      "소프트웨어",
      "인공지능",
      "전산",
      "정보",
    ],
  },
  {
    group: "eng",
    keywords: [
      "engineering",
      "mechanical",
      "electrical",
      "ece",
      "aerospace",
      "civil",
      "chemical",
      "biomedical",
      "industrial",
      "materials",
      "공학",
      "기계",
      "전기",
      "전자",
      "화공",
      "건축",
    ],
  },
  {
    group: "biz",
    keywords: [
      "business",
      "finance",
      "econ",
      "economics",
      "mba",
      "accounting",
      "management",
      "marketing",
      "commerce",
      "경영",
      "경제",
      "금융",
      "회계",
      "무역",
    ],
  },
  {
    group: "med",
    keywords: [
      "medicine",
      "medical",
      "premed",
      "pre-med",
      "biology",
      "biochem",
      "neuroscience",
      "nursing",
      "pharmacy",
      "dentistry",
      "public health",
      "의예",
      "의대",
      "의학",
      "치의",
      "약학",
      "한의",
      "수의",
      "간호",
      "생명",
    ],
  },
  {
    group: "math",
    keywords: [
      "math",
      "mathematics",
      "statistics",
      "stat",
      "data science",
      "physics",
      "applied math",
      "actuarial",
      "수학",
      "통계",
      "물리",
      "데이터",
    ],
  },
  {
    group: "law",
    keywords: ["law", "jd", "j.d.", "legal", "법학", "로스쿨", "법대"],
  },
  {
    group: "social",
    keywords: [
      "political",
      "poli",
      "international relations",
      "public policy",
      "psychology",
      "sociology",
      "history",
      "philosophy",
      "english",
      "literature",
      "communications",
      "media",
      "정치",
      "외교",
      "심리",
      "사회",
      "행정",
      "언론",
      "미디어",
      "사학",
      "국문",
      "영문",
    ],
  },
  {
    group: "art",
    keywords: [
      "architecture",
      "design",
      "art",
      "music",
      "film",
      "theater",
      "미술",
      "디자인",
      "음악",
      "영상",
      "연극",
    ],
  },
];

function classifyMajorGroup(raw?: string): string | null {
  if (!raw) return null;
  const low = raw.toLowerCase().trim();
  if (!low || low === "전공 미상" || low === "undecided") return null;
  for (const item of MAJOR_GROUPS) {
    if (item.keywords.some((k) => low.includes(k))) return item.group;
  }
  return null;
}

function parseSpecs(r: AdmissionRecord, region?: string): ParsedSpec {
  const out: ParsedSpec = {};
  const gpaText = [r.gpa?.unweighted, r.gpa?.weighted].filter(Boolean).join(" ").trim();
  const testTypeRaw = (r.testScores?.type || "").trim();
  const testScoreRaw = (r.testScores?.score || "").trim();
  const isKrRecord = region === "KR" || /내신|등급|수능/.test(`${gpaText} ${testTypeRaw} ${testScoreRaw}`);

  if (gpaText) {
    // Explicit Korean 내신 grade (1.0 ~ 9.0)
    const krMatch = gpaText.match(/내신\s*([1-9](?:\.\d+)?)|([1-9](?:\.\d+)?)\s*등급/);
    if (krMatch) {
      const val = parseFloat(krMatch[1] || krMatch[2]);
      if (val >= 1.0 && val <= 9.0) out.gpaKr9 = val;
    }

    // Prefer explicit unweighted GPA first
    if (r.gpa?.unweighted) {
      const uwVal = parseFloat(r.gpa.unweighted.replace(/[^\d.]/g, ""));
      if (!Number.isNaN(uwVal)) {
        if (isKrRecord && uwVal >= 1.0 && uwVal <= 5.5 && !/\/\s*4\.5|\/\s*4\.3|gpa/i.test(r.gpa.unweighted)) {
          out.gpaKr9 = uwVal;
        } else if (uwVal >= 1.5 && uwVal <= 4.05) {
          out.gpa4 = Math.min(4.0, uwVal);
        } else if (uwVal > 4.05 && uwVal <= 4.5 && /4\.5/.test(r.gpa.unweighted)) {
          out.gpa4 = Number(((uwVal / 4.5) * 4.0).toFixed(2));
        } else if (uwVal > 4.05 && uwVal <= 4.3 && /4\.3/.test(r.gpa.unweighted)) {
          out.gpa4 = Number(((uwVal / 4.3) * 4.0).toFixed(2));
        }
      }
    }

    if (out.gpa4 == null && out.gpaKr9 == null) {
      const uwMatch = gpaText.match(/(\d\.\d{1,3})\s*(?:\/\s*4(?:\.0)?|uw|unweighted)/i);
      if (uwMatch) {
        const val = parseFloat(uwMatch[1]);
        if (val >= 1.5 && val <= 4.05) out.gpa4 = Math.min(4.0, val);
      } else {
        const generic = gpaText.match(/(?:^|[^0-9.])([1-4]\.\d{1,3})(?:[^0-9.]|$)/);
        if (generic) {
          const val = parseFloat(generic[1]);
          if (isKrRecord && val >= 1.0 && val <= 5.5 && !/\/\s*4\.5|\/\s*4\.3|gpa/i.test(gpaText)) {
            out.gpaKr9 = val;
          } else if (val >= 2.0 && val <= 4.05) {
            out.gpa4 = Math.min(4.0, val);
          }
        }
      }
    }
  }

  const testCombined = `${testTypeRaw} ${testScoreRaw}`.trim();
  if (testCombined) {
    const satM = testCombined.match(/sat[^\d]{0,8}(\d{3,4})/i);
    if (satM) {
      const v = parseInt(satM[1], 10);
      if (v >= 800 && v <= 1600) out.sat = v;
    }
    const actM = testCombined.match(/act[^\d]{0,8}(\d{2})/i);
    if (actM) {
      const v = parseInt(actM[1], 10);
      if (v >= 15 && v <= 36) out.act = v;
    }
    const ibM = testCombined.match(/\bib\b[^\d]{0,10}(\d{2})/i);
    if (ibM) {
      const v = parseInt(ibM[1], 10);
      if (v >= 24 && v <= 45) out.ib = v;
    }
    const lsatM = testCombined.match(/lsat[^\d]{0,8}(\d{3})/i);
    if (lsatM) {
      const v = parseInt(lsatM[1], 10);
      if (v >= 120 && v <= 180) out.lsat = v;
    }
    const gmatM = testCombined.match(/gmat[^\d]{0,8}(\d{3})/i);
    if (gmatM) {
      const v = parseInt(gmatM[1], 10);
      if (v >= 400 && v <= 805) out.gmat = v;
    }
    const greM = testCombined.match(/gre[^\d]{0,8}(\d{3})/i);
    if (greM) {
      const v = parseInt(greM[1], 10);
      if (v >= 260 && v <= 340) out.gre = v;
    }
    const sunM = testCombined.match(/수능[^\d]{0,8}([1-9](?:\.\d+)?)/);
    if (sunM) {
      const v = parseFloat(sunM[1]);
      if (v >= 1.0 && v <= 9.0) out.suneung = v;
    }
    // Fallback bare numbers if testScores.type is explicit
    if (!out.sat && /^sat$/i.test(testTypeRaw)) {
      const n = parseInt(testScoreRaw.replace(/[^\d]/g, ""), 10);
      if (n >= 800 && n <= 1600) out.sat = n;
    }
    if (!out.act && /^act$/i.test(testTypeRaw)) {
      const n = parseInt(testScoreRaw.replace(/[^\d]/g, ""), 10);
      if (n >= 15 && n <= 36) out.act = n;
    }
  }

  return out;
}

function buildUniLookup(unis: UniversityProfile[]) {
  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();
  for (const u of unis) {
    bySlug.set(u.slug.toLowerCase(), u);
    byName.set(u.name.ko.toLowerCase(), u);
    byName.set(u.name.en.toLowerCase(), u);
    if (u.name.zh) byName.set(u.name.zh.toLowerCase(), u);
    if (u.name.ja) byName.set(u.name.ja.toLowerCase(), u);
    byName.set(u.shortName.toLowerCase(), u);
  }
  const resolve = (key?: string): UniversityProfile | undefined => {
    if (!key) return undefined;
    const k = key.trim().toLowerCase();
    return bySlug.get(k) || byName.get(k);
  };
  return { resolve };
}

function getTargetOutcomeForRecord(
  r: AdmissionRecord,
  targetUni: UniversityProfile | undefined,
  targetRaw: string,
  resolveUni: (k?: string) => UniversityProfile | undefined
): OutcomeRole | null {
  const targetKey = (targetUni?.slug || targetRaw).trim().toLowerCase();
  if (!targetKey) return null;

  const matches = (val?: string): boolean => {
    if (!val) return false;
    const u = resolveUni(val);
    if (u && targetUni && u.slug === targetUni.slug) return true;
    const v = val.trim().toLowerCase();
    return (
      v === targetKey ||
      (targetUni ? v === targetUni.name.ko.toLowerCase() || v === targetUni.name.en.toLowerCase() : false)
    );
  };

  if (matches(r.universitySlug) || matches(r.university) || matches(r.universityEn)) {
    return r.status === "지원" ? null : r.status;
  }
  if ((r.alsoAdmitted || []).some(matches)) return "합격";
  if ((r.waitlistedSchools || []).some(matches)) return "대기";
  if ((r.rejectedSchools || []).some(matches)) return "불합격";
  return null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const targetSchoolRaw = (searchParams.get("school") || "").trim();
    const regionFilter = (searchParams.get("region") || "ALL").trim().toUpperCase();
    const gpaScale: GpaScale = searchParams.get("gpaScale") === "kr9" ? "kr9" : "4.0";
    const gpaInput = searchParams.get("gpa") ? parseFloat(searchParams.get("gpa")!) : NaN;
    const testType = ((searchParams.get("testType") || "ANY").trim().toUpperCase() === "수능"
      ? "수능"
      : (searchParams.get("testType") || "ANY").trim().toUpperCase()) as TestKind;
    const testScoreInput = searchParams.get("testScore")
      ? parseFloat(searchParams.get("testScore")!)
      : NaN;
    const majorInput = (searchParams.get("major") || "").trim();
    const outcomeFilter = (searchParams.get("outcome") || "ALL").trim();

    const hasGpa = !Number.isNaN(gpaInput) && gpaInput > 0;
    const hasTest = !Number.isNaN(testScoreInput) && testScoreInput > 0;
    const majorGroup = classifyMajorGroup(majorInput);
    const majorLow = majorInput.toLowerCase();

    const unis = getUniversities();
    const { resolve: resolveUni } = buildUniLookup(unis);
    const targetUni = targetSchoolRaw ? resolveUni(targetSchoolRaw) : undefined;
    const allRecords = getAdmissionRecords();

    interface ScoredItem {
      record: AdmissionRecord;
      parsed: ParsedSpec;
      similarity: number;
      reasons: string[];
      targetOutcome: OutcomeRole | null;
    }

    const scored: ScoredItem[] = [];
    const targetAllCounts = { enrolled: 0, admitted: 0, waitlisted: 0, rejected: 0 };

    for (const r of allRecords) {
      const recUni = resolveUni(r.universitySlug) || resolveUni(r.university) || resolveUni(r.universityEn);
      const recRegion = recUni?.region || (/[가-힣]/.test(r.university) ? "KR" : "US");

      if (regionFilter !== "ALL" && recRegion !== regionFilter) {
        // Still allow if target school matches!
        if (!targetSchoolRaw) continue;
      }

      const targetOutcome = targetSchoolRaw
        ? getTargetOutcomeForRecord(r, targetUni, targetSchoolRaw, resolveUni)
        : null;

      if (targetSchoolRaw) {
        if (!targetOutcome) continue;
        if (targetOutcome === "등록") targetAllCounts.enrolled++;
        else if (targetOutcome === "합격") targetAllCounts.admitted++;
        else if (targetOutcome === "대기") targetAllCounts.waitlisted++;
        else if (targetOutcome === "불합격") targetAllCounts.rejected++;
      }

      const parsed = parseSpecs(r, recRegion);
      let score = 0;
      let maxPossible = 0;
      const reasons: string[] = [];

      // 1. GPA similarity (weight 40)
      if (hasGpa) {
        maxPossible += 40;
        if (gpaScale === "kr9" && parsed.gpaKr9 != null) {
          const diff = Math.abs(gpaInput - parsed.gpaKr9);
          const pts = Math.max(0, 40 * (1 - diff / 1.8));
          score += pts;
          if (diff <= 0.35) reasons.push(`내신 매우 유사 (${parsed.gpaKr9.toFixed(2)})`);
          else if (diff <= 0.8) reasons.push(`내신 유사 (${parsed.gpaKr9.toFixed(2)})`);
        } else if (gpaScale === "4.0" && parsed.gpa4 != null) {
          const diff = Math.abs(gpaInput - parsed.gpa4);
          const pts = Math.max(0, 40 * (1 - diff / 0.45));
          score += pts;
          if (diff <= 0.08) reasons.push(`GPA 거의 일치 (${parsed.gpa4.toFixed(2)})`);
          else if (diff <= 0.2) reasons.push(`GPA 유사 (${parsed.gpa4.toFixed(2)})`);
        }
      }

      // 2. Test score similarity (weight 40)
      if (hasTest) {
        maxPossible += 40;
        const matchTest = (
          actual: number | undefined,
          tolerance: number,
          label: string,
          closeThresh: number
        ) => {
          if (actual == null) return false;
          const diff = Math.abs(testScoreInput - actual);
          const pts = Math.max(0, 40 * (1 - diff / tolerance));
          score += pts;
          if (diff <= closeThresh) reasons.push(`${label} 매우 유사 (${actual})`);
          else if (pts >= 18) reasons.push(`${label} 유사 (${actual})`);
          return true;
        };

        if (testType === "SAT" || (testType === "ANY" && testScoreInput >= 800 && testScoreInput <= 1600)) {
          matchTest(parsed.sat, 150, "SAT", 30);
        } else if (testType === "ACT" || (testType === "ANY" && testScoreInput >= 15 && testScoreInput <= 36)) {
          matchTest(parsed.act, 4.5, "ACT", 1);
        } else if (testType === "IB") {
          matchTest(parsed.ib, 6, "IB", 2);
        } else if (testType === "LSAT") {
          matchTest(parsed.lsat, 12, "LSAT", 3);
        } else if (testType === "GMAT") {
          matchTest(parsed.gmat, 90, "GMAT", 25);
        } else if (testType === "GRE") {
          matchTest(parsed.gre, 18, "GRE", 5);
        } else if (testType === "수능") {
          matchTest(parsed.suneung, 1.8, "수능", 0.4);
        }
      }

      // 3. Major fit (weight 20)
      if (majorInput) {
        maxPossible += 20;
        const recMajorLow = (r.major || "").toLowerCase();
        const recGroup = classifyMajorGroup(r.major);
        if (recMajorLow && (recMajorLow.includes(majorLow) || majorLow.includes(recMajorLow))) {
          score += 20;
          reasons.push(`전공 일치 (${r.major})`);
        } else if (majorGroup && recGroup && majorGroup === recGroup) {
          score += 15;
          reasons.push(`동일 계열 (${r.major})`);
        }
      }

      // Normalize to 0..100
      let similarity: number;
      if (maxPossible > 0) {
        similarity = Math.round((score / maxPossible) * 100);
      } else {
        // No spec inputs given (browsing by target school / region): score by richness
        similarity = 70;
      }

      // Require at least one actual spec match when user entered specs
      if ((hasGpa || hasTest) && reasons.length === 0 && similarity < 25) continue;

      // Mild region bonus & richness tie-breaker (capped at 99 unless exact)
      if (regionFilter !== "ALL" && recRegion === regionFilter) {
        similarity = Math.min(99, similarity + 4);
      }
      if (r.review && r.review.length >= 250) {
        similarity = Math.min(99, similarity + 2);
      }
      if (targetOutcome && reasons.length < 3) {
        reasons.unshift(`${targetUni?.shortName || targetSchoolRaw} ${targetOutcome}`);
      }

      scored.push({
        record: r,
        parsed,
        similarity,
        reasons: reasons.slice(0, 3),
        targetOutcome,
      });
    }

    // Sort by similarity desc, then richness (review length + school counts)
    scored.sort((a, b) => {
      if (b.similarity !== a.similarity) return b.similarity - a.similarity;
      const richA =
        (a.record.review?.length || 0) +
        ((a.record.alsoAdmitted?.length || 0) + (a.record.rejectedSchools?.length || 0)) * 80;
      const richB =
        (b.record.review?.length || 0) +
        ((b.record.alsoAdmitted?.length || 0) + (b.record.rejectedSchools?.length || 0)) * 80;
      return richB - richA;
    });

    // Pool of genuinely similar peers for aggregate statistics
    const peerPool = scored.filter((s) => s.similarity >= 50).slice(0, 250);
    const statsPool = peerPool.length >= 12 ? peerPool : scored.slice(0, 120);

    // Aggregate admitted, waitlisted, and rejected university frequencies among similar peers
    interface SchoolAgg {
      key: string;
      name: string;
      shortName: string;
      slug?: string;
      color: string;
      logoUrl?: string;
      country?: string;
      count: number;
    }

    const admittedMap = new Map<string, SchoolAgg>();
    const waitlistedMap = new Map<string, SchoolAgg>();
    const rejectedMap = new Map<string, SchoolAgg>();

    const bump = (map: Map<string, SchoolAgg>, rawName?: string) => {
      if (!rawName) return;
      const u = resolveUni(rawName);
      const key = (u?.slug || rawName).toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count++;
      } else {
        map.set(key, {
          key,
          name: u ? (u.region === "KR" ? u.name.ko : u.name.en) : rawName,
          shortName: u?.shortName || rawName.slice(0, 10),
          slug: u?.slug,
          color: u?.color || "#18181B",
          logoUrl: u?.logoUrl,
          country: u?.country,
          count: 1,
        });
      }
    };

    const similarTargetCounts = { enrolled: 0, admitted: 0, waitlisted: 0, rejected: 0 };

    for (const item of statsPool) {
      const r = item.record;
      const seenAdm = new Set<string>();
      const seenWl = new Set<string>();
      const seenRej = new Set<string>();

      if (r.status === "등록" || r.status === "합격") {
        const k = (r.universitySlug || r.university).toLowerCase();
        seenAdm.add(k);
        bump(admittedMap, r.universitySlug || r.university);
      } else if (r.status === "대기") {
        const k = (r.universitySlug || r.university).toLowerCase();
        seenWl.add(k);
        bump(waitlistedMap, r.universitySlug || r.university);
      } else if (r.status === "불합격") {
        const k = (r.universitySlug || r.university).toLowerCase();
        seenRej.add(k);
        bump(rejectedMap, r.universitySlug || r.university);
      }

      for (const s of r.alsoAdmitted || []) {
        const k = (resolveUni(s)?.slug || s).toLowerCase();
        if (!seenAdm.has(k)) {
          seenAdm.add(k);
          bump(admittedMap, s);
        }
      }
      for (const s of r.waitlistedSchools || []) {
        const k = (resolveUni(s)?.slug || s).toLowerCase();
        if (!seenWl.has(k) && !seenAdm.has(k)) {
          seenWl.add(k);
          bump(waitlistedMap, s);
        }
      }
      for (const s of r.rejectedSchools || []) {
        const k = (resolveUni(s)?.slug || s).toLowerCase();
        if (!seenRej.has(k) && !seenAdm.has(k)) {
          seenRej.add(k);
          bump(rejectedMap, s);
        }
      }

      if (item.targetOutcome === "등록") similarTargetCounts.enrolled++;
      else if (item.targetOutcome === "합격") similarTargetCounts.admitted++;
      else if (item.targetOutcome === "대기") similarTargetCounts.waitlisted++;
      else if (item.targetOutcome === "불합격") similarTargetCounts.rejected++;
    }

    const sortAgg = (m: Map<string, SchoolAgg>, limit: number) =>
      Array.from(m.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);

    // Optional outcome filter for displayed matches list
    const filteredMatches = scored
      .filter((s) => {
        if (outcomeFilter === "ALL") return true;
        const role = s.targetOutcome || s.record.status;
        if (outcomeFilter === "ADMITTED") return role === "등록" || role === "합격";
        if (outcomeFilter === "WAITLISTED")
          return role === "대기" || (!s.targetOutcome && (s.record.waitlistedSchools?.length || 0) > 0);
        if (outcomeFilter === "REJECTED")
          return role === "불합격" || (!s.targetOutcome && (s.record.rejectedSchools?.length || 0) > 0);
        return true;
      })
      .slice(0, 30)
      .map((s) => {
        const r = s.record;
        const primaryUni = resolveUni(r.universitySlug) || resolveUni(r.university) || resolveUni(r.universityEn);
        const tType = r.testScores?.type || "";
        const tScore = r.testScores?.score || "";
        const testDisplay =
          tType && tScore
            ? tScore.toLowerCase().startsWith(tType.toLowerCase())
              ? tScore
              : `${tType} ${tScore}`
            : tScore || tType || undefined;
        const gpaDisplay = r.gpa?.unweighted || r.gpa?.weighted || undefined;
        const scholarshipHint = (r.specialSkills || []).find((sk) =>
          /장학|scholar|full\s*ride|aid|grant|merit/i.test(sk)
        );

        return {
          id: r.id,
          detailHref: `/admissions/${encodeURIComponent(r.id)}`,
          similarity: s.similarity,
          reasons: s.reasons,
          status: r.status,
          targetOutcome: s.targetOutcome,
          university: primaryUni
            ? primaryUni.region === "KR"
              ? primaryUni.name.ko
              : primaryUni.name.en
            : r.universityEn || r.university,
          universitySlug: primaryUni?.slug || r.universitySlug,
          universityColor: primaryUni?.color || "#18181B",
          universityLogoUrl: primaryUni?.logoUrl,
          major: r.major,
          year: r.year,
          admissionType: r.admissionType,
          gpa: gpaDisplay,
          testDisplay,
          scholarship: scholarshipHint,
          alsoAdmitted: r.alsoAdmitted || [],
          waitlistedSchools: r.waitlistedSchools || [],
          rejectedSchools: r.rejectedSchools || [],
          review: r.review,
          source: r.source,
        };
      });

    const simTotal =
      similarTargetCounts.enrolled +
      similarTargetCounts.admitted +
      similarTargetCounts.waitlisted +
      similarTargetCounts.rejected;

    return NextResponse.json({
      success: true,
      totalScanned: allRecords.length,
      matchedPoolSize: statsPool.length,
      targetSchoolSummary: targetSchoolRaw
        ? {
            school: targetUni
              ? {
                  slug: targetUni.slug,
                  name: targetUni.region === "KR" ? targetUni.name.ko : targetUni.name.en,
                  nameKo: targetUni.name.ko,
                  nameEn: targetUni.name.en,
                  shortName: targetUni.shortName,
                  color: targetUni.color,
                  logoUrl: targetUni.logoUrl,
                  country: targetUni.country,
                }
              : {
                  slug: targetSchoolRaw,
                  name: targetSchoolRaw,
                  nameKo: targetSchoolRaw,
                  nameEn: targetSchoolRaw,
                  shortName: targetSchoolRaw,
                  color: "#18181B",
                },
            similar: {
              total: simTotal,
              ...similarTargetCounts,
              admitRate:
                simTotal > 0
                  ? Math.round(
                      ((similarTargetCounts.enrolled + similarTargetCounts.admitted) / simTotal) * 100
                    )
                  : 0,
            },
            allApplicants: {
              total:
                targetAllCounts.enrolled +
                targetAllCounts.admitted +
                targetAllCounts.waitlisted +
                targetAllCounts.rejected,
              ...targetAllCounts,
            },
          }
        : null,
      topAdmittedSchools: sortAgg(admittedMap, 8),
      topRejectedSchools: sortAgg(rejectedMap, 8),
      topWaitlistedSchools: sortAgg(waitlistedMap, 6),
      matches: filteredMatches,
    });
  } catch (error) {
    console.error("[API /match] Error:", error);
    return NextResponse.json({ success: false, error: "Matching failed" }, { status: 500 });
  }
}
