import fs from "fs";
import path from "path";
import type { AdmissionRecord, CrossAdmitSubmission, UniversityMajor, UniversityProfile } from "../lib/types";
import { MULTILINGUAL_MAJOR_CATALOG, findCatalogEntryForMajor } from "../lib/majorCatalog";

/**
 * Global Overseas 890 Universities Comprehensive Major Expander
 *
 * - Tailors authentic, comprehensive department rosters for ALL 890 non-KR universities
 *   across US, UK, JP, CN, CA, EU, AU, ASIA, IN, LATAM, MEA:
 *   - Comprehensive research unis: 65–95 real majors (STEM, CS/AI, Econ/Biz, Humanities, Social, Arts, Grad/Med)
 *   - US Liberal Arts Colleges: authentic humanities/social/natural sciences/CS/econ/arts roster
 *   - Global STEM/Tech institutes (MIT, Caltech, ETH, EPFL, TUM, TU Delft, RWTH, Science Tokyo, IITs, CMU, GaTech, Olin, etc.): rich STEM/CS/Eng/Quant roster
 *   - Global Business Schools (LBS, INSEAD, HEC Paris, Bocconi, ESSEC, ESCP, IIMs, Babson): rich Business/Finance/MBA/Quant/Econ roster
 *   - Art/Design/Music Conservatories (Juilliard, Berklee, RISD, Pratt, CalArts, SCAD, Parsons, UAL, RCA, BFA-CN, CAFA-CN, Geidai): authentic arts/design/music/film roster
 *   - Medical/Health Schools (UCSF, Rockefeller, Karolinska, AIIMS): authentic Medicine/Biomed/Public Health/Nursing/Pharmacy roster
 * - Merges EVERY real observed major from `all-admissions.json` (13,112) & `crossadmit.json` (1,389) into its exact university!
 * - Keeps JSON lean by storing `{ name, nameEn, track }` (multilingual JA/ZH + aliases are resolved dynamically in O(1) via `lib/majorCatalog.ts`!).
 */

const US_LAC_SLUGS = new Set([
  "williams", "amherst", "swarthmore", "pomona", "wellesley", "bowdoin", "middlebury", "carleton",
  "grinnell", "haverford", "vassar", "colgate", "hamilton", "barnard", "smith", "wesleyan",
  "davidson", "colby", "bates", "macalester", "oberlin", "kenyon", "reed", "cmc", "pitzer",
  "washington-lee", "bryn-mawr", "colorado-college", "scripps", "mount-holyoke", "skidmore",
  "kenyon", "lafayette", "bucknell", "holy-cross", "richmond", "trinity-ct", "occidental", "whitman",
]);

const STEM_TECH_SLUGS = new Set([
  "mit", "caltech", "gatech", "cmu", "harvey-mudd", "olin", "rpi", "wpi", "rit", "stevens", "njit",
  "colorado-mines", "imperial", "eth-zurich", "epfl", "tum", "rwth", "tu-delft", "kit", "kth", "chalmers",
  "aalto", "dtu", "polytechnique", "tu-berlin", "tu-darmstadt", "tu-wien", "eindhoven", "twente",
  "science-tokyo", "tus", "shibaura", "ustc", "hit", "beihang", "bit-cn", "scut", "dlut", "uestc",
  "nwpu", "sustech", "westlake", "shanghaitech", "ntu-sg", "hkust", "sutd",
  "iit-bombay", "iit-delhi", "iit-madras", "iit-kanpur", "iit-kharagpur", "iit-roorkee",
  "iit-guwahati", "iit-hyderabad", "iisc", "bits-pilani", "iiit-hyderabad", "nit-trichy",
  "technion", "waterloo", "upc-spain", "polimi", "polito",
]);

const BUSINESS_SCHOOL_SLUGS = new Set([
  "lse", "lbs", "insead", "hec-paris", "essec", "escp", "bocconi", "st-gallen", "ie-university", "esade",
  "whu", "frankfurt-school", "mannheim", "sse", "rotterdam", "babson", "smu-sg", "hitotsubashi",
  "iim-ahmedabad", "iim-bangalore", "iim-calcutta", "isb", "uibe-cn", "sufe-cn",
]);

const ARTS_CONSERVATORY_SLUGS = new Set([
  "juilliard", "berklee", "risd", "pratt", "calarts", "scad", "parsons", "sva", "cooper-union",
  "ual", "rca", "gsmd", "ram-uk", "rcm-uk", "geidai", "tama-art", "musashino-art", "cafa-cn", "bfa-cn",
]);

const MEDICAL_INSTITUTE_SLUGS = new Set([
  "uc-sf", "rockefeller", "karolinska", "aiims-delhi", "pumc-cn", "tmdu",
]);

const GLOBAL_SIGNATURE_MAJORS: Record<string, UniversityMajor[]> = {
  harvard: [
    { name: "경제학과", nameEn: "Economics", track: "business" },
    { name: "컴퓨터공학과", nameEn: "Computer Science", track: "stem" },
    { name: "응용수학·계산과학", nameEn: "Applied Mathematics", track: "stem" },
    { name: "정치외교학과", nameEn: "Government", track: "humanities" },
    { name: "생명과학과", nameEn: "Human Developmental & Regenerative Biology", track: "stem" },
    { name: "MBA (경영학 석사)", nameEn: "Harvard Business School (MBA)", track: "business" },
    { name: "로스쿨 (JD / LLB)", nameEn: "Harvard Law School (JD)", track: "law" },
    { name: "의예과", nameEn: "Harvard Medical School (MD)", track: "medical" },
    { name: "공공정책학 (MPP/MPA)", nameEn: "Harvard Kennedy School (MPP/MPA)", track: "humanities" },
  ],
  stanford: [
    { name: "컴퓨터공학과", nameEn: "Computer Science", track: "stem" },
    { name: "심볼릭시스템·인지과학", nameEn: "Symbolic Systems", track: "stem" },
    { name: "경영정보학과", nameEn: "Management Science & Engineering (MS&E)", track: "stem" },
    { name: "생명과학과", nameEn: "Human Biology", track: "stem" },
    { name: "MBA (경영학 석사)", nameEn: "Stanford GSB (MBA)", track: "business" },
    { name: "로스쿨 (JD / LLB)", nameEn: "Stanford Law School (JD)", track: "law" },
  ],
  mit: [
    { name: "전기·컴퓨터공학(EECS)", nameEn: "Electrical Engineering & Computer Science (Course 6)", track: "stem" },
    { name: "금융공학·퀀트", nameEn: "Mathematics with Computer Science (Course 18C)", track: "stem" },
    { name: "MBA (경영학 석사)", nameEn: "MIT Sloan (MBA / Finance)", track: "business" },
    { name: "항공우주공학과", nameEn: "Aeronautics & Astronautics (Course 16)", track: "stem" },
  ],
  upenn: [
    { name: "금융·재무학과", nameEn: "Wharton Finance & Business", track: "business" },
    { name: "기술경영학과", nameEn: "Jerome Fisher M&T (Engineering & Wharton)", track: "business" },
    { name: "국제학부", nameEn: "Huntsman Program (International Studies & Business)", track: "intl" },
    { name: "간호학과", nameEn: "Penn Nursing", track: "medical" },
  ],
  "uc-berkeley": [
    { name: "전기·컴퓨터공학(EECS)", nameEn: "Electrical Engineering & Computer Sciences (EECS)", track: "stem" },
    { name: "경영학과", nameEn: "Haas School of Business", track: "business" },
    { name: "데이터사이언스학과", nameEn: "Data Science", track: "stem" },
    { name: "기술경영학과", nameEn: "MET (Management, Entrepreneurship & Technology)", track: "business" },
  ],
  cmu: [
    { name: "컴퓨터공학과", nameEn: "School of Computer Science (SCS)", track: "stem" },
    { name: "인공지능학과", nameEn: "Artificial Intelligence (B.S. in AI)", track: "stem" },
    { name: "경영학과", nameEn: "Tepper School of Business", track: "business" },
    { name: "연극·연기학과", nameEn: "School of Drama", track: "arts" },
  ],
  cornell: [
    { name: "호텔관광경영학과", nameEn: "Nolan School of Hotel Administration", track: "business" },
    { name: "경제학과", nameEn: "Industrial & Labor Relations (ILR)", track: "humanities" },
    { name: "건축학과", nameEn: "College of Architecture, Art, and Planning (AAP)", track: "stem" },
    { name: "경영학과", nameEn: "Dyson School of Applied Economics & Management", track: "business" },
  ],
  nyu: [
    { name: "금융·재무학과", nameEn: "Stern School of Business", track: "business" },
    { name: "영화·영상·애니메이션학과", nameEn: "Tisch School of the Arts (Film & TV)", track: "arts" },
    { name: "수학과", nameEn: "Courant Institute of Mathematical Sciences", track: "stem" },
  ],
  oxford: [
    { name: "철학·정치·경제학(PPE)", nameEn: "Philosophy, Politics & Economics (PPE)", track: "humanities" },
    { name: "법학과", nameEn: "Jurisprudence (Law)", track: "law" },
    { name: "경제학과", nameEn: "Economics & Management (E&M)", track: "business" },
    { name: "수학과", nameEn: "Mathematics & Computer Science", track: "stem" },
  ],
  cambridge: [
    { name: "자연과학통합(Natural Sciences)", nameEn: "Natural Sciences (NatSci)", track: "stem" },
    { name: "수학과", nameEn: "Mathematics (Mathematical Tripos)", track: "stem" },
    { name: "정치외교학과", nameEn: "Human, Social, and Political Sciences (HSPS)", track: "humanities" },
    { name: "경제학과", nameEn: "Land Economy / Economics", track: "business" },
  ],
  warwick: [
    { name: "금융공학·퀀트", nameEn: "MORSE (Mathematics, Operational Research, Statistics & Economics)", track: "business" },
  ],
  utokyo: [
    { name: "자유전공학부", nameEn: "PEAK / College of Arts & Sciences (教養学部)", track: "intl" },
    { name: "법학과", nameEn: "Faculty of Law (法学部)", track: "law" },
    { name: "의예과", nameEn: "Faculty of Medicine (医学部)", track: "medical" },
  ],
  waseda: [
    { name: "정치외교학과", nameEn: "School of Political Science & Economics (SPSE / 政治経済学部)", track: "humanities" },
    { name: "국제학부", nameEn: "School of International Liberal Studies (SILS / 国際教養学部)", track: "intl" },
    { name: "경영학과", nameEn: "School of Commerce (商学部)", track: "business" },
  ],
  keio: [
    { name: "경제학과", nameEn: "PEARL / Faculty of Economics (経済学部)", track: "business" },
    { name: "경영학과", nameEn: "Faculty of Business & Commerce (商学部)", track: "business" },
    { name: "정보통신공학과", nameEn: "SFC (Policy Management & Environment/Information Studies)", track: "stem" },
  ],
  tsinghua: [
    { name: "컴퓨터공학과", nameEn: "Yao Class / Computer Science & Technology (计算机系)", track: "stem" },
    { name: "경영학과", nameEn: "School of Economics & Management (经管学院)", track: "business" },
    { name: "건축학과", nameEn: "School of Architecture (建筑学院)", track: "stem" },
  ],
  peking: [
    { name: "금융·재무학과", nameEn: "Guanghua School of Management (光华管理学院)", track: "business" },
    { name: "자유전공학부", nameEn: "Yuanpei College (元培学院)", track: "humanities" },
    { name: "수학과", nameEn: "School of Mathematical Sciences (数院)", track: "stem" },
  ],
};

function toCompactMajor(m: Pick<UniversityMajor, "name" | "nameEn" | "track">): UniversityMajor {
  return {
    name: m.name,
    nameEn: m.nameEn,
    track: m.track,
  };
}

function main() {
  const uniPath = path.join(process.cwd(), "data", "universities.json");
  const admPath = path.join(process.cwd(), "data", "all-admissions.json");
  const caPath = path.join(process.cwd(), "data", "crossadmit.json");

  const unis: UniversityProfile[] = JSON.parse(fs.readFileSync(uniPath, "utf-8"));
  const adms: AdmissionRecord[] = JSON.parse(fs.readFileSync(admPath, "utf-8"));
  const cas: CrossAdmitSubmission[] = JSON.parse(fs.readFileSync(caPath, "utf-8"));

  // 1. Collect every REAL observed major per university slug from our 13,112 admissions DB!
  const observedBySlug = new Map<string, Set<string>>();
  const addObserved = (slug?: string, major?: string) => {
    if (!slug || !major) return;
    const clean = major.trim();
    if (!clean || clean.length < 2 || clean.length > 44) return;
    if (/^(?:전공\s*미상|전공|미정|undecided|unknown|general|n\/a|-|none|other)$/i.test(clean)) return;
    if (!observedBySlug.has(slug)) observedBySlug.set(slug, new Set());
    observedBySlug.get(slug)!.add(clean);
  };
  for (const a of adms) addObserved(a.universitySlug, a.major);
  for (const c of cas) addObserved(c.registeredSlug, c.registeredMajor);

  // Build curated catalog pools (compact { name, nameEn, track } — JA/ZH resolved dynamically via majorCatalog.ts!)
  const EXCLUDE_KR_ONLY = new Set([
    "한의예과", "초등교육과", "수산생명의학과", "국어교육과", "전통건축·문화재보존학과",
    "철도운전·시스템공학과", "항해학·해상운송학부", "기관시스템공학부", "국방·군사학과",
    "경찰행정학과", "특수외국어학부", "안경광학과", "치위생학과", "응급구조학과",
  ]);

  const byCats = (cats: string[]) =>
    MULTILINGUAL_MAJOR_CATALOG.filter(
      (m) => cats.includes(m.category) && !EXCLUDE_KR_ONLY.has(m.name)
    ).map(toCompactMajor);

  const globalComprehensive = byCats([
    "IT·컴퓨터·AI",
    "공학·반도체·건축",
    "자연과학·생명",
    "경영·경제·금융",
    "사회·법정·미디어",
    "인문·어문·철학",
    "예체능·디자인",
  ]).concat(
    MULTILINGUAL_MAJOR_CATALOG.filter((m) =>
      ["의예과", "약학과", "간호학과", "공중보건학 (MPH / Public Health)", "교육학과", "식품영양학과"].includes(m.name)
    ).map(toCompactMajor)
  );

  const lacPool = MULTILINGUAL_MAJOR_CATALOG.filter(
    (m) =>
      ["자연과학·생명", "인문·어문·철학", "사회·법정·미디어"].includes(m.category) &&
      !EXCLUDE_KR_ONLY.has(m.name) &&
      !["로스쿨 (JD / LLB)", "법학과"].includes(m.name)
  )
    .concat(
      MULTILINGUAL_MAJOR_CATALOG.filter((m) =>
        [
          "컴퓨터공학과", "데이터사이언스학과", "인공지능학과", "심볼릭시스템·인지과학",
          "경제학과", "금융·재무학과", "환경과학·지속가능성학", "교육학과",
          "시각디자인학과", "영화·영상·애니메이션학과", "연극·연기학과", "회화·조소·공예학과",
          "클래식음악·기악·성악과", "미술사·큐레이터학", "무용학과",
        ].includes(m.name)
      )
    )
    .map(toCompactMajor);

  const stemPool = byCats(["IT·컴퓨터·AI", "공학·반도체·건축", "자연과학·생명"]).concat(
    MULTILINGUAL_MAJOR_CATALOG.filter((m) =>
      ["경영학과", "경제학과", "금융공학·퀀트", "기술경영학과", "공급망·물류경영학", "산업디자인학과", "MBA (경영학 석사)"].includes(m.name)
    ).map(toCompactMajor)
  );

  const businessPool = byCats(["경영·경제·금융"]).concat(
    MULTILINGUAL_MAJOR_CATALOG.filter((m) =>
      [
        "데이터사이언스학과", "인공지능학과", "통계학과", "응용수학·계산과학",
        "정치외교학과", "행정학과", "공공정책학 (MPP/MPA)", "법학과", "로스쿨 (JD / LLB)",
        "사회학과", "심리학과", "국제학부", "철학·정치·경제학(PPE)", "미디어커뮤니케이션학과",
      ].includes(m.name)
    ).map(toCompactMajor)
  );

  const artsPool = byCats(["예체능·디자인"]).concat(
    MULTILINGUAL_MAJOR_CATALOG.filter((m) =>
      ["건축학과", "주거환경·실내건축학과", "문예창작학과", "미디어커뮤니케이션학과", "광고홍보학과", "게임공학과", "미술사·큐레이터학"].includes(m.name)
    ).map(toCompactMajor)
  );

  const medicalPool = MULTILINGUAL_MAJOR_CATALOG.filter(
    (m) =>
      ["의약·보건·간호", "자연과학·생명"].includes(m.category) &&
      !EXCLUDE_KR_ONLY.has(m.name)
  )
    .concat(
      MULTILINGUAL_MAJOR_CATALOG.filter((m) =>
        ["생명공학과", "의공학과", "심리학과", "데이터사이언스학과", "식품영양학과"].includes(m.name)
      )
    )
    .map(toCompactMajor);

  let overseasCount = 0;
  let beforeTotal = 0;
  let afterTotal = 0;
  let observedMerged = 0;
  const byRegionTotals: Record<string, { unis: number; majors: number }> = {};

  for (const u of unis) {
    beforeTotal += (u.majors || []).length;

    // For Korean unis: strip redundant inline nameJa/nameZh (resolved dynamically via majorCatalog.ts) to keep JSON super lean!
    if (u.region === "KR") {
      u.majors = (u.majors || []).map((m) => ({
        name: m.name,
        nameEn: m.nameEn,
        track: m.track,
      }));
      afterTotal += u.majors.length;
      byRegionTotals.KR = {
        unis: (byRegionTotals.KR?.unis || 0) + 1,
        majors: (byRegionTotals.KR?.majors || 0) + u.majors.length,
      };
      continue;
    }

    overseasCount++;
    const merged: UniversityMajor[] = [];
    const seen = new Set<string>();
    const pushUnique = (m: UniversityMajor) => {
      const kKo = (m.name || "").trim().toLowerCase();
      const kEn = (m.nameEn || "").trim().toLowerCase();
      if (!kKo && !kEn) return;
      if ((kKo && seen.has(kKo)) || (kEn && seen.has(kEn))) return;
      if (kKo) seen.add(kKo);
      if (kEn) seen.add(kEn);
      merged.push({
        name: m.name || m.nameEn,
        nameEn: m.nameEn || m.name,
        track: m.track || "stem",
      });
    };

    // 1. Keep existing curated university majors first
    for (const ex of u.majors || []) pushUnique(ex);

    // 2. Add signature flagship majors if defined
    for (const sig of GLOBAL_SIGNATURE_MAJORS[u.slug] || []) pushUnique(sig);

    // 3. Merge every real observed major from our 13,112 admissions DB for this exact university!
    for (const obs of observedBySlug.get(u.slug) || []) {
      const cat = findCatalogEntryForMajor(obs, obs);
      const beforeLen = merged.length;
      pushUnique({
        name: cat ? cat.name : obs,
        nameEn: /[A-Za-z]/.test(obs) ? obs : cat?.nameEn || obs,
        track: cat?.track || "stem",
      });
      if (merged.length > beforeLen) observedMerged++;
    }

    // 4. Add authentic school-type roster
    const nameEnLow = (u.name.en || "").toLowerCase();
    const isMedical =
      MEDICAL_INSTITUTE_SLUGS.has(u.slug) ||
      /\bmedical\s+university\b|\bhealth\s+sciences\b/.test(nameEnLow);
    const isArts =
      ARTS_CONSERVATORY_SLUGS.has(u.slug) ||
      /\b(?:art|arts|music|design|conservatory|film)\b/.test(nameEnLow) && !/liberal\s+arts|science/.test(nameEnLow);
    const isBusiness =
      BUSINESS_SCHOOL_SLUGS.has(u.slug) ||
      /\b(?:business\s+school|school\s+of\s+economics|management\s+university)\b/.test(nameEnLow);
    const isStem =
      STEM_TECH_SLUGS.has(u.slug) ||
      /\b(?:institute\s+of\s+technology|polytechnic|technical\s+university|science\s+and\s+technology|mines)\b/.test(nameEnLow);
    const isLac = US_LAC_SLUGS.has(u.slug);

    const pool = isMedical
      ? medicalPool
      : isArts
      ? artsPool
      : isBusiness
      ? businessPool
      : isStem
      ? stemPool
      : isLac
      ? lacPool
      : globalComprehensive;

    for (const m of pool) pushUnique(m);

    // Keep Japan / China / UK country-authentic extras
    if (u.region === "UK" && !isArts && !isStem && !isMedical) {
      const ppe = findCatalogEntryForMajor("철학·정치·경제학(PPE)");
      if (ppe) pushUnique(toCompactMajor(ppe));
    }

    u.majors = merged;
    afterTotal += merged.length;
    byRegionTotals[u.region] = {
      unis: (byRegionTotals[u.region]?.unis || 0) + 1,
      majors: (byRegionTotals[u.region]?.majors || 0) + merged.length,
    };
  }

  fs.writeFileSync(uniPath, JSON.stringify(unis, null, 2) + "\n", "utf-8");
  const fileSizeMb = (fs.statSync(uniPath).size / (1024 * 1024)).toFixed(2);

  const samples = [
    "harvard", "stanford", "mit", "williams", "juilliard", "oxford", "cambridge", "lse",
    "utokyo", "waseda", "tsinghua", "peking", "utoronto", "eth-zurich", "melbourne", "nus", "iit-bombay",
  ].map((s) => {
    const u = unis.find((x) => x.slug === s);
    return { slug: s, en: u?.name.en, majorCount: u?.majors.length || 0 };
  });

  console.log(
    JSON.stringify(
      {
        status: "ok",
        overseasUniversitiesExpanded: overseasCount,
        beforeTotalAllUnis: beforeTotal,
        afterTotalAllUnis: afterTotal,
        avgMajorsPerUni: (afterTotal / unis.length).toFixed(1),
        observedGlobalMajorsMerged: observedMerged,
        universitiesJsonSizeMB: fileSizeMb,
        byRegionTotals,
        samples,
      },
      null,
      2
    )
  );
}

main();
