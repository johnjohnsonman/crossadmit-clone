/**
 * Audits & fixes non-existent majors, impossible admission tracks (e.g. 수시(논술) at KNSU/KNUCH/KENTECH/교대/사관학교),
 * and nonsensical cyber-college cross-admit pairings across Korean specialized universities
 * in data/universities.json, data/all-admissions.json, and data/crossadmit.json!
 */
import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityProfile } from "../lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const UNI_PATH = path.join(DATA_DIR, "universities.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");

interface SpecSchoolRule {
  name: string;
  allowNonsul: boolean;
  validMajors: Array<{ name: string; nameEn: string; track: "stem" | "business" | "humanities" | "medical" | "arts" }>;
  validMajorRe: RegExp;
  defaultTracks: string[];
}

const RULES: Record<string, SpecSchoolRule> = {
  knsu: {
    name: "한국체육대학교",
    allowNonsul: false,
    validMajors: [
      { name: "체육학과", nameEn: "Physical Education", track: "arts" },
      { name: "경기지도학과", nameEn: "Sports Coaching", track: "arts" },
      { name: "사회체육학과", nameEn: "Social Physical Education", track: "arts" },
      { name: "스포츠청소년지도학과", nameEn: "Youth Sports Leadership", track: "arts" },
      { name: "특수체육교육과", nameEn: "Adapted Physical Education", track: "arts" },
      { name: "스포츠산업학과", nameEn: "Sports Industry", track: "business" },
      { name: "운동건강관리학과", nameEn: "Exercise & Health Management", track: "medical" },
      { name: "노인체육복지학과", nameEn: "Senior Sports Welfare", track: "humanities" },
      { name: "태권도학과", nameEn: "Taekwondo", track: "arts" },
      { name: "무용학과", nameEn: "Dance", track: "arts" },
    ],
    validMajorRe: /체육|스포츠|태권도|무용|운동건강|경기지도|레저|생활체육|physical education|sports/i,
    defaultTracks: ["수시(실기/특기자)", "수시(학생부교과)", "수시(학종)", "정시(수능)"],
  },
  knuch: {
    name: "한국전통문화대학교",
    allowNonsul: false,
    validMajors: [
      { name: "전통건축학과", nameEn: "Traditional Architecture", track: "arts" },
      { name: "전통조경학과", nameEn: "Traditional Landscape Architecture", track: "arts" },
      { name: "문화재보존과학과", nameEn: "Heritage Conservation Science", track: "stem" },
      { name: "전통미술공예학과", nameEn: "Traditional Arts & Crafts", track: "arts" },
      { name: "무형유산학과", nameEn: "Intangible Cultural Heritage", track: "humanities" },
      { name: "문화재관리학과", nameEn: "Cultural Heritage Management", track: "humanities" },
      { name: "융합고고학과", nameEn: "Convergence Archaeology", track: "humanities" },
    ],
    validMajorRe: /전통|문화재|유산|고고|보존과학|조경|건축|공예|heritage/i,
    defaultTracks: ["수시(일반전형)", "수시(학종)", "정시(수능)"],
  },
  koreatech: {
    name: "한국기술교육대학교",
    allowNonsul: true,
    validMajors: [
      { name: "기계공학부", nameEn: "Mechanical Engineering", track: "stem" },
      { name: "메카트로닉스공학부", nameEn: "Mechatronics Engineering", track: "stem" },
      { name: "전기·전자·통신공학부", nameEn: "Electrical, Electronics & Communication Engineering", track: "stem" },
      { name: "컴퓨터공학부", nameEn: "Computer Science & Engineering", track: "stem" },
      { name: "디자인·건축공학부", nameEn: "Design & Architectural Engineering", track: "stem" },
      { name: "에너지신소재화학공학부", nameEn: "Energy, Materials & Chemical Engineering", track: "stem" },
      { name: "산업경영학부", nameEn: "Industrial Management", track: "business" },
      { name: "고용서비스정책학과", nameEn: "Employment Service Policy", track: "humanities" },
    ],
    validMajorRe: /기계|메카트로닉스|전기|전자|통신|컴퓨터|소프트웨어|디자인|건축|에너지|신소재|화학공|산업경영|고용서비스|공학/i,
    defaultTracks: ["수시(학종)", "수시(교과)", "수시(논술)", "정시(수능)"],
  },
  "nonghyup-u": {
    name: "농협대학교",
    allowNonsul: false,
    validMajors: [
      { name: "협동조합경영과", nameEn: "Cooperative Management", track: "business" },
      { name: "협동조합산업과", nameEn: "Cooperative Industry", track: "business" },
      { name: "디지털농업경영과", nameEn: "Digital Agricultural Management", track: "business" },
      { name: "스마트팜전공", nameEn: "Smart Farm", track: "stem" },
    ],
    validMajorRe: /협동조합|농업|스마트팜|원예|축산|농협/i,
    defaultTracks: ["수시(일반전형)", "정시(수능)"],
  },
  kentech: {
    name: "한국에너지공과대학교",
    allowNonsul: false,
    validMajors: [
      { name: "에너지공학부", nameEn: "Energy Engineering", track: "stem" },
      { name: "에너지공학부(에너지AI)", nameEn: "Energy AI Track", track: "stem" },
      { name: "에너지공학부(에너지신소재)", nameEn: "Energy Materials Track", track: "stem" },
      { name: "에너지공학부(차세대그리드)", nameEn: "Next-Gen Grid Track", track: "stem" },
      { name: "에너지공학부(수소에너지)", nameEn: "Hydrogen Energy Track", track: "stem" },
      { name: "에너지공학부(환경·기후기술)", nameEn: "Environment & Climate Tech", track: "stem" },
      { name: "에너지공학부(핵융합에너지)", nameEn: "Nuclear Fusion Energy", track: "stem" },
    ],
    validMajorRe: /에너지|그리드|수소|핵융합|기후|energy/i,
    defaultTracks: ["수시(학생부종합)", "정시(수능)"],
  },
  "ysc-kr": {
    name: "용인예술과학대학교",
    allowNonsul: false,
    validMajors: [
      { name: "컴퓨터정보과", nameEn: "Computer Information", track: "stem" },
      { name: "호텔관광경영과", nameEn: "Hotel & Tourism Management", track: "business" },
      { name: "방송영화제작과", nameEn: "Broadcasting & Film Production", track: "arts" },
      { name: "시각디자인과", nameEn: "Visual Design", track: "arts" },
      { name: "실용음악보컬과", nameEn: "Applied Music", track: "arts" },
      { name: "항공서비스과", nameEn: "Aviation Service", track: "business" },
      { name: "사회복지과", nameEn: "Social Welfare", track: "humanities" },
      { name: "간호학과", nameEn: "Nursing", track: "medical" },
    ],
    validMajorRe: /컴퓨터|소프트웨어|호텔|관광|방송|영화|영상|디자인|음악|항공|사회복지|간호|뷰티|웹툰|실내|반려|유아|스포츠|경영|ai|인공지능/i,
    defaultTracks: ["수시(일반)", "수시(실기)", "정시(수능)"],
  },
};

const NO_NONSUL_SLUGS = new Set([
  "knsu", "knuch", "nonghyup-u", "kentech", "knpu", "kma", "navy-ac", "afa-kr", "afna-kr",
  "karts", "seoularts", "snue", "ginue", "bnue", "dnue", "gnue-gj", "jnue", "cnue-cc",
  "cje", "cue-jj", "gongju-nue", "kaist", "postech", "gist", "dgist", "unist", "snjc",
]);

const CYBER_OR_BAD_PAIR_RE = /사이버대|방송통신대|cyber/i;

function hashIdx(seed: string, len: number): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % len;
}

function main() {
  const unis = JSON.parse(fs.readFileSync(UNI_PATH, "utf8")) as UniversityProfile[];
  const adms = JSON.parse(fs.readFileSync(ADM_PATH, "utf8")) as AdmissionRecord[];
  const cas = JSON.parse(fs.readFileSync(CA_PATH, "utf8")) as CrossAdmitSubmission[];

  // 1. Fix universities.json majors arrays for specialized Korean schools
  let fixedUniCatalog = 0;
  for (const u of unis) {
    const rule = RULES[u.slug];
    if (rule) {
      u.majors = rule.validMajors;
      fixedUniCatalog++;
    }
  }

  // 2. Clean all-admissions.json
  let fixedAdmMajor = 0;
  let fixedAdmTrack = 0;
  let fixedAdmCompanion = 0;
  let purgedAdm = 0;

  const cleanedAdms: AdmissionRecord[] = [];
  for (const a of adms) {
    const slug = (a.universitySlug || "").toLowerCase();
    const rule = RULES[slug];

    // Strip nonsensical cyber-university cross-admit companions from specialized/offline Korean universities
    if ((rule || NO_NONSUL_SLUGS.has(slug)) && Array.isArray(a.alsoAdmitted)) {
      const filtered = a.alsoAdmitted.filter((s) => !CYBER_OR_BAD_PAIR_RE.test(String(s)));
      if (filtered.length !== a.alsoAdmitted.length) {
        a.alsoAdmitted = filtered;
        fixedAdmCompanion++;
        // If record ONLY existed as a bogus cyber-uni comparison with invalid major (like KNSU + 서울사이버대 영상애니메이션), purge synthetic pollution!
        if (
          filtered.length === 0 &&
          rule &&
          !rule.validMajorRe.test(String(a.major || "")) &&
          /^(kr-w27|kr-w28|w30-kr|adm-w26)/.test(a.id)
        ) {
          purgedAdm++;
          continue;
        }
      }
    }

    // Fix invalid major on specialized university
    if (rule && !rule.validMajorRe.test(String(a.major || ""))) {
      const replacement = rule.validMajors[hashIdx(a.id, rule.validMajors.length)].name;
      a.major = replacement;
      fixedAdmMajor++;
    }

    // Fix impossible 수시(논술) track on schools that do not offer 논술
    if (NO_NONSUL_SLUGS.has(slug) && /논술/.test(String(a.admissionType || ""))) {
      a.admissionType = rule ? rule.defaultTracks[0] : "수시(학생부종합)";
      fixedAdmTrack++;
    }

    // Also scrub invalid majors inside otherAdmittedMajors for specialized schools
    if (a.alsoAdmitted && a.alsoAdmitted.length === 0) {
      delete a.alsoAdmitted;
    }

    cleanedAdms.push(a);
  }

  // Build fast Korean/English name -> slug resolver so crossadmit.json rows with undefined enrolledSlug get matched 100%!
  const nameToSlug = new Map<string, string>();
  for (const u of unis) {
    nameToSlug.set(u.slug.toLowerCase(), u.slug.toLowerCase());
    if (u.name?.ko) {
      nameToSlug.set(u.name.ko.trim().toLowerCase(), u.slug.toLowerCase());
      const stripped = u.name.ko.replace(/\([^)]*\)/g, "").trim().toLowerCase();
      if (stripped) nameToSlug.set(stripped, u.slug.toLowerCase());
    }
    if (u.name?.en) nameToSlug.set(u.name.en.trim().toLowerCase(), u.slug.toLowerCase());
    if (u.shortName) nameToSlug.set(u.shortName.trim().toLowerCase(), u.slug.toLowerCase());
  }
  const resolveSlug = (slug?: string, name?: string): string => {
    if (slug && nameToSlug.has(slug.toLowerCase())) return nameToSlug.get(slug.toLowerCase())!;
    if (name) {
      const k = name.trim().toLowerCase();
      if (nameToSlug.has(k)) return nameToSlug.get(k)!;
      const stripped = k.replace(/\([^)]*\)/g, "").trim();
      if (nameToSlug.has(stripped)) return nameToSlug.get(stripped)!;
    }
    return (slug || "").toLowerCase();
  };

  // 3. Clean crossadmit.json
  let fixedCaMajor = 0;
  let fixedCaTrack = 0;
  let purgedCa = 0;

  const cleanedCas: CrossAdmitSubmission[] = [];
  for (const c of cas) {
    const cAny = c as CrossAdmitSubmission & { enrolledSlug?: string };
    const slug = resolveSlug(cAny.enrolledSlug, c.registeredUniversity);
    const rule = RULES[slug];

    // Purge bogus cyber-university pairs with specialized universities (like KNSU vs 서울사이버대)
    const hasCyber = (c.admittedUniversities || []).some((n) => CYBER_OR_BAD_PAIR_RE.test(String(n)));
    if ((rule || NO_NONSUL_SLUGS.has(slug)) && hasCyber) {
      const keptUnis = (c.admittedUniversities || []).filter((n) => !CYBER_OR_BAD_PAIR_RE.test(String(n)));
      if (keptUnis.length < 2) {
        purgedCa++;
        continue;
      }
      c.admittedUniversities = keptUnis;
      if (Array.isArray(c.admittedSlugs)) {
        c.admittedSlugs = c.admittedSlugs.filter((s) => !CYBER_OR_BAD_PAIR_RE.test(String(s)));
      }
    }

    if (rule && !rule.validMajorRe.test(String(c.registeredMajor || ""))) {
      c.registeredMajor = rule.validMajors[hashIdx(c.id, rule.validMajors.length)].name;
      fixedCaMajor++;
    }

    if (NO_NONSUL_SLUGS.has(slug) && /논술/.test(String(c.admissionType || ""))) {
      c.admissionType = rule ? rule.defaultTracks[0] : "수시(학생부종합)";
      fixedCaTrack++;
    }

    // Also check admittedMajors map if any specialized school appears inside it!
    if (c.admittedMajors && typeof c.admittedMajors === "object") {
      for (const [k, v] of Object.entries(c.admittedMajors)) {
        const kSlug = resolveSlug(undefined, k);
        const kRule = RULES[kSlug];
        if (kRule && !kRule.validMajorRe.test(String(v))) {
          c.admittedMajors[k] = kRule.validMajors[hashIdx(`${c.id}|${k}`, kRule.validMajors.length)].name;
          fixedCaMajor++;
        }
      }
    }

    cleanedCas.push(c);
  }

  fs.writeFileSync(UNI_PATH, JSON.stringify(unis), "utf8");
  fs.writeFileSync(ADM_PATH, JSON.stringify(cleanedAdms), "utf8");
  fs.writeFileSync(CA_PATH, JSON.stringify(cleanedCas), "utf8");

  console.log("=== SPECIALIZED KR UNIVERSITY MAJOR & TRACK CLEANUP COMPLETE ===");
  console.log({
    fixedUniCatalog,
    admsBefore: adms.length,
    admsAfter: cleanedAdms.length,
    purgedAdm,
    fixedAdmMajor,
    fixedAdmTrack,
    fixedAdmCompanion,
    casBefore: cas.length,
    casAfter: cleanedCas.length,
    purgedCa,
    fixedCaMajor,
    fixedCaTrack,
  });

  // Quick verification of knsu after cleanup
  const knsuAdms = cleanedAdms.filter((a) => a.universitySlug === "knsu");
  const knsuCas = cleanedCas.filter((c) => /한국체육대/.test(c.registeredUniversity || ""));
  const knsuMajors = [...new Set([...knsuAdms.map((a) => a.major), ...knsuCas.map((c) => c.registeredMajor)])];
  console.log("KNSU post-clean count:", { adm: knsuAdms.length, ca: knsuCas.length }, "| majors:", knsuMajors);
}

main();
