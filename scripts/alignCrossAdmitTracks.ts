import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "../lib/types";

/**
 * Global Track Alignment & Realistic Major Consistency Fixer (Wave 32)
 * --------------------------------------------------------------------
 * Fixes ALL 문과(HUM_BIZ) <-> 이과(STEM) and Arts/Edu/Health cross-track major mismatches
 * in crossadmit.json & all-admissions.json (e.g., Korea Business + SNU Computer Science,
 * PNU Electrical Engineering + KNU Business, UOS Elementary Education, etc.).
 *
 * Rules:
 *  - Every co-admitted school's major MUST be track-compatible with the registered major
 *    (HUM_BIZ <-> HUM_BIZ, STEM <-> STEM/HEALTH, HEALTH <-> HEALTH/STEM, ARTS <-> ARTS, LAW <-> LAW, MBA <-> MBA)
 *  - Every replacement major comes ONLY from that university's OWN real majors[] in universities.json
 *    (and never assigns 초등교육과 to non-교육대학교, or 로스쿨/MBA to undergrads!)
 *  - Synchronizes review mentions & linked all-admissions.json records cleanly
 */

const DATA_DIR = path.join(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

type Track = "STEM" | "HUM_BIZ" | "HEALTH" | "LAW" | "MBA" | "ARTS" | "EDU" | "FLEX" | "OTHER";

function classifyMajorTrack(major?: string): Track {
  const s = (major || "").trim().toLowerCase();
  if (!s || /미상|미정|undecided|unknown|자유전공|학부대학|무학과|융합전공|general\s*studies|liberal\s*arts/.test(s)) {
    return "FLEX";
  }
  if (/로스쿨|법학전문|법전원|law\s*school|\bjd\b|\bllm\b/.test(s)) return "LAW";
  if (/\bmba\b|경영전문대학원/.test(s)) return "MBA";
  if (/기초교육학부.*(?:ai|전기|전자|공학|컴퓨터)/.test(s)) return "STEM";
  if (/의예|의학과|의과대|의대|치의|치대|한의|한방|약학|약대|수의|간호|보건|물리치료|방사선|임상병리|치위생|medicine|medical|pre-?med|dental|pharm|vet|nursing/.test(s)) {
    return "HEALTH";
  }
  if (/미술|음악|디자인|연기|영화|연극|체육|스포츠|성악|피아노|작곡|무용|예술|실용음악|애니메이션|만화|패션|공예|art|music|design|film|theater|dance|fashion/.test(s)) {
    return "ARTS";
  }
  if (/초등교육|유아교육|특수교육/.test(s)) return "EDU";
  if (/컴퓨터|컴공|소프트웨어|전산|인공지능|\bai\b|데이터|전기|전자|반도체|기계|화공|화학생물|화공생명|신소재|재료|건축|토목|항공|우주|로봇|자동차|에너지|원자핵|물리|화학|생명|생물|바이오|수학|수리|통계|산업공|시스템공|정보통신|사이버|공학|이학|자연과학|천문|지구|해양|산림|식물|식품공|computer|software|eecs|\bcs\b|engineering|physics|chemistry|biology|biochem|math|stat|data\s*science|informatics|materials|aerospace|robotics|architecture/.test(s)) {
    return "STEM";
  }
  if (/경영|경제|금융|회계|무역|물류|호텔|관광|마케팅|행정|정치|외교|법학|사회|심리|언론|미디어|신문|방송|광고|국어|국문|영어|영문|불어|독어|중문|일문|노문|서문|언어|철학|사학|역사|문헌|인문|국제|어문|상경|소비자|아동|복지|교육학|사범|지리|business|econ|finance|account|management|commerce|hospitality|marketing|poli|public\s*policy|law|sociol|psych|history|philosophy|english|korean|literature|international|comm|journalism|linguistics|education|ppe/.test(s)) {
    return "HUM_BIZ";
  }
  return "OTHER";
}

function tracksCompatible(regT: Track, otherT: Track): boolean {
  if (regT === "FLEX" || otherT === "FLEX" || regT === "OTHER" || otherT === "OTHER") return true;
  if (regT === otherT) return true;
  // Korean 이과 / STEM applicants genuinely cross-apply to Medical/Dental/Pharm/Vet + STEM Engineering
  if ((regT === "HEALTH" && otherT === "STEM") || (regT === "STEM" && otherT === "HEALTH")) return true;
  return false;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const GRAD_ONLY_RE = /로스쿨|\bjd\b|\bllb\b|\bmba\b|pharmd|치의학전문|의학전문|법학전문/i;

function pickTrackAlignedMajor(
  uni: UniversityProfile | undefined,
  targetTrack: Track,
  isKo: boolean,
  seedStr: string
): string | null {
  if (!uni || !uni.majors || uni.majors.length === 0) return null;
  const isEduUni = /교육대학교|교원대/.test(uni.name.ko || "");

  // Filter out grad-only degrees (unless targetTrack IS LAW/MBA) and 초등교육과 on non-교육대학교
  const validPool = uni.majors.filter((m) => {
    const label = `${m.name} ${m.nameEn || ""}`;
    if (targetTrack !== "LAW" && targetTrack !== "MBA" && GRAD_ONLY_RE.test(label)) return false;
    if (!isEduUni && /초등교육/.test(m.name)) return false;
    return true;
  });

  // Prefer university's top 14 signature majors first, then full list
  const topPool = validPool.slice(0, Math.min(14, validPool.length));
  const findMatches = (pool: typeof validPool) =>
    pool.filter((m) => {
      const mt = classifyMajorTrack(isKo ? m.name : m.nameEn || m.name);
      if (targetTrack === "EDU" && !isEduUni) return mt === "HUM_BIZ";
      return mt === targetTrack;
    });

  let matches = findMatches(topPool);
  if (matches.length === 0) matches = findMatches(validPool);
  if (matches.length === 0 && targetTrack === "HEALTH") {
    matches = topPool.filter((m) => classifyMajorTrack(m.name) === "STEM");
  }
  if (matches.length === 0) return null;

  const chosen = matches[hashStr(seedStr) % matches.length];
  return isKo ? chosen.name : chosen.nameEn || chosen.name;
}

function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
  const bySlug = new Map<string, UniversityProfile>();
  const byName = new Map<string, UniversityProfile>();
  for (const u of unis) {
    bySlug.set(u.slug.toLowerCase(), u);
    byName.set(u.name.ko.toLowerCase(), u);
    byName.set(u.name.en.toLowerCase(), u);
    byName.set(u.shortName.toLowerCase(), u);
    const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
    if (stripped && !byName.has(stripped)) byName.set(stripped, u);
  }
  const resolveUni = (k?: string): UniversityProfile | undefined => {
    if (!k) return undefined;
    const key = k.trim().toLowerCase();
    return bySlug.get(key) || byName.get(key) || byName.get(key.replace(/\([^)]*캠\)$/, "").trim());
  };

  const caList: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(CA_PATH, "utf8"));
  const admList: AdmissionRecord[] = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));

  let fixedRecords = 0;
  let fixedMajorEntries = 0;
  let fixedReviewStrings = 0;
  let fixedNonEduElem = 0;
  let removedBadEntries = 0;

  const reviewUpdatesByCaId = new Map<string, string>();

  for (const r of caList) {
    if (!r.admittedMajors || typeof r.admittedMajors !== "object") continue;

    const regUni = resolveUni(r.registeredSlug) || resolveUni(r.registeredUniversity);
    const isKo = regUni?.region === "KR" || /[가-힣]/.test(r.registeredMajor || "");
    const regTrack = classifyMajorTrack(r.registeredMajor);

    let recordChanged = false;
    const newAdmittedMajors: Record<string, string> = {};

    for (const [schoolKey, majorVal] of Object.entries(r.admittedMajors)) {
      const otherUni = resolveUni(schoolKey);
      const isRegEntry =
        (otherUni && regUni && otherUni.slug === regUni.slug) ||
        schoolKey.toLowerCase() === (r.registeredUniversity || "").toLowerCase();

      if (isRegEntry) {
        newAdmittedMajors[schoolKey] = majorVal;
        continue;
      }

      const otherTrack = classifyMajorTrack(majorVal);
      const isFakeElem =
        otherUni &&
        /초등교육/.test(majorVal || "") &&
        !/교육대학교|교원대/.test(otherUni.name.ko || "");

      if (!tracksCompatible(regTrack, otherTrack) || isFakeElem) {
        const replacement = pickTrackAlignedMajor(
          otherUni,
          regTrack === "FLEX" || regTrack === "OTHER" ? "HUM_BIZ" : regTrack,
          isKo,
          `${r.id}:${schoolKey}`
        );

        if (replacement) {
          newAdmittedMajors[schoolKey] = replacement;
          fixedMajorEntries++;
          if (isFakeElem) fixedNonEduElem++;
          recordChanged = true;

          // Keep review text consistent if it explicitly quoted the old mismatched major!
          if (r.review && majorVal && r.review.includes(majorVal)) {
            r.review = r.review.split(majorVal).join(replacement);
            if (r.quote && r.quote.includes(majorVal)) {
              r.quote = r.quote.split(majorVal).join(replacement);
            }
            fixedReviewStrings++;
            reviewUpdatesByCaId.set(r.id, r.review);
          }
        } else {
          // If no same-track major exists at that school (e.g., STEM-only school vs HUM_BIZ), drop the bad major tag cleanly
          removedBadEntries++;
          recordChanged = true;
        }
      } else {
        newAdmittedMajors[schoolKey] = majorVal;
      }
    }

    if (recordChanged) {
      r.admittedMajors = newAdmittedMajors;
      fixedRecords++;
    }
  }

  // Propagate any updated review texts to linked all-admissions.json rows
  let syncedAdmReviews = 0;
  for (const a of admList) {
    const linkedCa1 = a.id.includes("-adm-") ? a.id.replace("-adm-", "-ca-") : "";
    const linkedCa2 = a.id.includes("-adm-") ? a.id.replace("-adm-", "-") : "";
    const updatedRev =
      reviewUpdatesByCaId.get(a.id) ||
      (linkedCa1 ? reviewUpdatesByCaId.get(linkedCa1) : undefined) ||
      (linkedCa2 ? reviewUpdatesByCaId.get(linkedCa2) : undefined);
    if (updatedRev && a.review !== updatedRev) {
      a.review = updatedRev;
      syncedAdmReviews++;
    }
  }

  fs.writeFileSync(CA_PATH, JSON.stringify(caList), "utf8");
  fs.writeFileSync(ADM_PATH, JSON.stringify(admList), "utf8");

  // Post-verification: count remaining cross-track mismatches
  let remaining = 0;
  for (const r of caList) {
    const regT = classifyMajorTrack(r.registeredMajor);
    if (regT === "FLEX" || regT === "OTHER") continue;
    for (const [k, v] of Object.entries(r.admittedMajors || {})) {
      const t = classifyMajorTrack(v);
      if (!tracksCompatible(regT, t)) {
        remaining++;
        break;
      }
    }
  }

  console.log("=== WAVE 32 CROSS-TRACK MAJOR ALIGNMENT COMPLETE ===");
  console.log({
    fixedRecords,
    fixedMajorEntries,
    removedBadEntries,
    fixedNonEduElem,
    fixedReviewStrings,
    syncedAdmReviews,
    remainingCrossTrackMismatches: remaining,
  });
}

main();
