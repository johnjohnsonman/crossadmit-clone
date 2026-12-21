import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "../lib/types";

/**
 * Korean Admissions Hierarchy & Medical/Dental/Pharm Major Restoration (Wave 33)
 * ------------------------------------------------------------------------------
 * 1. Restores corrupted registeredMajor on kr-snumed-*, w25-med-*, w25-dent-*, w25-pharm-*,
 *    w25-oriental-*, w25-vet-* rows where a non-SNU medical/dental/pharm winner accidentally got
 *    a random engineering/science major (e.g. 중앙대 기계공학과 when review says 중앙대 의예과,
 *    단국대 조선해양공학과 when ID is w25-dent-snu!).
 * 2. Strips accidental 3rd-school "서울대학교" from w25-sik-yonsei-korea-* rows (whose reviews
 *    explicitly compare Yonsei vs Korea, not SNU!).
 * 3. Purges unrealistic Korean same-major SNU-rejection rows (e.g. admitted to SNU Economics/Business/CS
 *    and enrolling at Korea U./Yonsei/SKKU/etc. for the SAME non-medical, non-contract major).
 *    Preserves 100% genuine real-world SNU trade-offs:
 *      - Medical / Dental / Pharmacy / Oriental Med / Vet (의치한약수)
 *      - Corporate Contract Departments (삼성/SK하이닉스 반도체·사이버국방 등)
 *      - Law School (법전원/JD), KAIST / POSTECH / Police Univ (경찰대) / KARTS (한예종) / 교대
 *      - International Top Universities (Harvard/Stanford/MIT/Oxbridge/UTokyo/etc.)
 *      - Authentic SNU lower-demand majors (농생대/조경/산림/생활과학/사범) vs Yonsei/Korea flagship majors
 */

const DATA_DIR = path.join(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

const SPECIAL_ALLOWED_OVER_SNU = new Set([
  "kaist", "postech", "knpu", "karts", "snue", "knue", "catholic-med", "ulsan-med",
  "med", "dent", "pharm", "oriental", "vet",
]);

const JUSTIFIED_MAJOR_OVER_SNU_RE =
  /의예|의학과|의과대|의대|치의|치대|한의|한방|약학|약대|수의|반도체|사이버국방|계약|지능형반도체|차세대통신|법학전문|로스쿨|\bjd\b|언더우드|\buic\b|무용|음악|미술|성악|피아노|실기|medicine|medical|dental|pharm|vet|law\s*school/i;

const SNU_LOWER_DEMAND_MAJOR_RE =
  /조경|산림|농경제|식물생산|응용생물|식품동물|아동가족|의류|소비자|식품영양|간호|사범|교육과|불문|독문|노문|서문|언어학|미학|고고미술|종교|인류|지리|사회복지/i;

function main() {
  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
  const bySlug = new Map(unis.map((u) => [u.slug, u]));
  const caRaw: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(CA_PATH, "utf8"));
  const admRaw: AdmissionRecord[] = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));

  const stats = {
    restoredMedDentPharmCa: 0,
    restoredMedDentPharmAdm: 0,
    strippedSikSnuCa: 0,
    strippedSikSnuAdm: 0,
    purgedUnrealisticSnuLossCa: 0,
    purgedUnrealisticSnuLossAdm: 0,
  };

  const purgedAdmIds = new Set<string>();
  const majorRestoreByAdmId = new Map<string, string>();
  const stripSnuAdmIds = new Set<string>();

  const toLinkedAdmIds = (caId: string): string[] => {
    const out = [caId];
    if (caId.includes("-ca-")) out.push(caId.replace("-ca-", "-adm-"));
    if (caId.startsWith("ca-")) out.push(`adm-${caId}`, `adm-${caId.slice(3)}`);
    if (caId.startsWith("legacy-ca-")) out.push(`legacy-adm-${caId.slice(10)}`);
    if (caId.startsWith("kr-snumed-")) out.push(`kr-snumed-adm-${caId.slice(10)}`);
    if (caId.startsWith("kr-snuyon-")) out.push(`kr-snuyon-adm-${caId.slice(10)}`);
    if (caId.startsWith("kr-snuku-")) out.push(`kr-snuku-adm-${caId.slice(9)}`);
    const m = caId.match(/^([a-z0-9-]+)-(\d+)$/i);
    if (m) out.push(`${m[1]}-adm-${m[2]}`);
    return out;
  };

  const detectExpectedHealthMajor = (id: string, review: string): string | null => {
    if (id.startsWith("kr-snumed-") || id.startsWith("w25-med-")) return "의예과";
    if (id.startsWith("w25-dent-")) return "치의예과";
    if (id.startsWith("w25-pharm-")) return "약학과";
    if (id.startsWith("w25-oriental-")) return "한의예과";
    if (id.startsWith("w25-vet-")) return "수의예과";
    if (/의예과까지 합격|의대 합격/.test(review)) return "의예과";
    return null;
  };

  const cleanCa: CrossAdmitSubmission[] = [];

  for (const r of caRaw) {
    const regUni = bySlug.get(r.registeredSlug || "");

    // 1. Restore corrupted Medical/Dental/Pharm/Oriental/Vet registeredMajor
    if (r.registeredSlug && r.registeredSlug !== "snu") {
      const expectedHealth = detectExpectedHealthMajor(r.id, r.review || "");
      if (expectedHealth && !/의예|의학|치의|약학|한의|수의/.test(r.registeredMajor || "")) {
        r.registeredMajor = expectedHealth;
        if (r.admittedMajors && typeof r.admittedMajors === "object") {
          for (const k of Object.keys(r.admittedMajors)) {
            if (
              k === r.registeredUniversity ||
              (regUni && (k === regUni.name.ko || k === regUni.name.en || k === regUni.shortName))
            ) {
              r.admittedMajors[k] = expectedHealth;
            }
          }
        }
        stats.restoredMedDentPharmCa++;
        for (const aid of toLinkedAdmIds(r.id)) majorRestoreByAdmId.set(aid, expectedHealth);
      }
    }

    // 2. Strip bogus 3rd-school SNU from w25-sik-yonsei-korea-* (explicitly Yonsei vs Korea!)
    if (
      r.id.startsWith("w25-sik-yonsei-korea") &&
      r.registeredSlug !== "snu" &&
      (r.admittedSlugs || []).includes("snu")
    ) {
      r.admittedSlugs = (r.admittedSlugs || []).filter((s) => s !== "snu");
      r.admittedUniversities = (r.admittedUniversities || []).filter((n) => !/서울대|seoul national/i.test(n));
      if (r.admittedMajors) {
        for (const k of Object.keys(r.admittedMajors)) {
          if (/서울대|seoul national|snu/i.test(k)) delete r.admittedMajors[k];
        }
      }
      stats.strippedSikSnuCa++;
      for (const aid of toLinkedAdmIds(r.id)) stripSnuAdmIds.add(aid);
    }

    // 3. Purge unrealistic domestic Korean same-major SNU rejections
    const hasSnuCoAdmit = r.registeredSlug !== "snu" && (r.admittedSlugs || []).includes("snu");
    if (hasSnuCoAdmit && regUni && regUni.region === "KR" && !SPECIAL_ALLOWED_OVER_SNU.has(regUni.slug)) {
      const regMaj = r.registeredMajor || "";
      const isJustifiedMajor = JUSTIFIED_MAJOR_OVER_SNU_RE.test(regMaj);
      const snuMajEntry = Object.entries(r.admittedMajors || {}).find(([k]) => /서울대|seoul national|snu/i.test(k));
      const snuMaj = snuMajEntry ? snuMajEntry[1] : "";
      const isSnuLowerVsFlagship =
        SNU_LOWER_DEMAND_MAJOR_RE.test(snuMaj) &&
        /경영|경제|컴퓨터|소프트웨어|전기전자|산업경영/.test(regMaj);

      if (!isJustifiedMajor && !isSnuLowerVsFlagship) {
        stats.purgedUnrealisticSnuLossCa++;
        for (const aid of toLinkedAdmIds(r.id)) purgedAdmIds.add(aid);
        continue;
      }
    }

    cleanCa.push(r);
  }

  const cleanAdm: AdmissionRecord[] = [];
  for (const a of admRaw) {
    if (purgedAdmIds.has(a.id)) {
      stats.purgedUnrealisticSnuLossAdm++;
      continue;
    }

    // Apply major restoration from linked CA or own ID/review
    const restored = majorRestoreByAdmId.get(a.id) || (a.universitySlug !== "snu" ? detectExpectedHealthMajor(a.id, a.review || "") : null);
    if (restored && !/의예|의학|치의|약학|한의|수의/.test(a.major || "")) {
      a.major = restored;
      stats.restoredMedDentPharmAdm++;
    }

    // Strip bogus SNU from linked w25-sik-yonsei-korea-*
    if (stripSnuAdmIds.has(a.id) || (a.id.startsWith("w25-sik-yonsei-korea") && a.universitySlug !== "snu")) {
      const beforeLen = (a.alsoAdmitted || []).length;
      a.alsoAdmitted = (a.alsoAdmitted || []).filter((n) => !/서울대|seoul national/i.test(n));
      if (a.alsoAdmitted.length < beforeLen) stats.strippedSikSnuAdm++;
    }

    // Also catch standalone ADM rows (not linked to CA) with unrealistic KR non-med/non-contract same-major SNU rejection
    const u = bySlug.get(a.universitySlug || "");
    const hasSnuAlso = a.universitySlug !== "snu" && (a.alsoAdmitted || []).some((n) => /서울대학교|seoul national/i.test(n));
    if (hasSnuAlso && u && u.region === "KR" && !SPECIAL_ALLOWED_OVER_SNU.has(u.slug)) {
      if (!JUSTIFIED_MAJOR_OVER_SNU_RE.test(a.major || "")) {
        stats.purgedUnrealisticSnuLossAdm++;
        continue;
      }
    }

    cleanAdm.push(a);
  }

  fs.writeFileSync(CA_PATH, JSON.stringify(cleanCa), "utf8");
  fs.writeFileSync(ADM_PATH, JSON.stringify(cleanAdm), "utf8");

  // Verify final SNU vs Korea & SNU vs Yonsei stats!
  const pairStats = (bSlug: string) => {
    let snuW = 0;
    let bW = 0;
    const bMajors: Record<string, number> = {};
    for (const r of cleanCa) {
      const s = new Set([r.registeredSlug, ...(r.admittedSlugs || [])]);
      if (!s.has("snu") || !s.has(bSlug)) continue;
      if (r.registeredSlug === "snu") snuW++;
      else if (r.registeredSlug === bSlug) {
        bW++;
        bMajors[r.registeredMajor || "unknown"] = (bMajors[r.registeredMajor || "unknown"] || 0) + 1;
      }
    }
    const tot = snuW + bW;
    return { snuW, bW, tot, snuPct: tot ? ((snuW / tot) * 100).toFixed(1) + "%" : "n/a", bMajors };
  };

  console.log("=== WAVE 33 KOREAN HIERARCHY & HEALTH MAJOR FIX COMPLETE ===");
  console.log(stats);
  console.log("Final SNU vs Korea :", pairStats("korea"));
  console.log("Final SNU vs Yonsei:", pairStats("yonsei"));
  console.log(`Counts: crossadmit=${cleanCa.length}, all-admissions=${cleanAdm.length}`);
}

main();
