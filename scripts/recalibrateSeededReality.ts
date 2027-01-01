import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const CA_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

const isSeededId = (id: string): boolean => {
  if (
    /^(legacy-|user-|kin-|gc-|yj-jp-|v2|v2b|v3-|v4|v5-|g\d+-|m5-|pub-|bridge-(v2|v2b|v3|v4|v5|g\d+|m5|legacy))/.test(
      id
    )
  ) {
    return false;
  }
  return true;
};

// Deterministic hash [0, 1)
function hashUnit(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

// =========================================================================
// 1. REALISTIC KOREAN UNIVERSITY CROSSADMIT SCORE (yieldRate) CALIBRATION
// =========================================================================
const KR_YIELD_OVERRIDES: Record<string, number> = {
  // Tier 1: SKY + KAIST/POSTECH + 최상위 특수대
  snu: 88.4,
  kaist: 81.5,
  yonsei: 79.4,
  korea: 78.2,
  postech: 76.5,
  knpu: 76.0,
  karts: 75.5,

  // Tier 2: 서성한 + 과기원 + 사관
  skku: 72.8,
  hanyang: 71.5,
  sogang: 71.2,
  unist: 70.2,
  kma: 68.5,
  dgist: 67.8,
  gist: 67.5,
  "afa-kr": 67.5,
  kentech: 66.8,
  "navy-ac": 66.5,

  // Tier 3: 중경외시이 + 서울교대/한국교원대
  cau: 67.2,
  khu: 66.4,
  ewha: 65.2,
  uos: 64.8,
  snue: 64.5,
  hufs: 63.8,
  knue: 63.2,
  "khu-global-campus": 62.8,

  // Tier 4: 건동홍숙 + 부경대(부산/경북) + 인아 + 가톨릭/울산(의대 포함 종합) + 경인교대/국간사
  konkuk: 62.4,
  dongguk: 61.6,
  hongik: 61.4,
  sookmyung: 60.4,
  pnu: 60.2,
  knu: 59.8,
  ajou: 59.6,
  ginue: 59.5,
  inha: 59.4,
  "catholic-med": 59.2,
  "afna-kr": 59.0,
  "ulsan-med": 57.5,

  // Tier 5: 국숭세단 + 과기·광운·에리카·가천·항공·지거국 중핵·지방교대
  kookmin: 58.6,
  soongsil: 58.4,
  sejong: 58.2,
  seoultech: 57.8,
  dankook: 57.2,
  kwangwoon: 56.8,
  "hanyang-erica": 56.6,
  gachon: 56.4,
  kau: 56.2,
  "cnu-daejeon": 56.0,
  sungshin: 55.8,
  jnu: 55.6,
  bnue: 55.5,
  dnue: 55.4,
  myongji: 55.2,
  sangmyung: 55.0,
  "gnue-gj": 55.0,
  jbnu: 54.8,
  inu: 54.6,
  koreatech: 54.5,
  "cnue-cc": 54.5,
  cje: 54.4,
  handong: 54.4,
  cbnu: 54.2,
  cha: 54.2,
  jnue: 54.2,
  "gongju-nue": 54.2,
  "cue-jj": 54.0,
  eulji: 53.8,

  // Tier 6: 인서울 여대·중견·경기·거점국립·주요 분교·특화대
  swu: 53.8,
  dongduk: 53.6,
  pknu: 53.4,
  duksung: 53.2,
  hansung: 52.8,
  kangwon: 52.8,
  skuniv: 52.6,
  kyonggi: 52.6,
  knsu: 52.5,
  syu: 52.4,
  gnu: 52.4,
  "korea-sejong": 52.2,
  "yonsei-mirae": 52.0,
  "cau-davinci": 51.8,
  jejunu: 51.8,
  tukorea: 51.8,
  "dankook-cheonan": 51.6,
  hallym: 51.6,
  "hongik-sejong": 51.4,
  "khu-global": 51.4,
  kmou: 51.4,
  donga: 51.4,
  "myongji-yongin": 51.2,
  kumoh: 51.2,
  yu: 51.2,
  sch: 51.2,
  inje: 51.0,
  wku: 50.8,
  kmu: 50.6,
  knuch: 50.5,
  "dongguk-wise": 50.4,
  hanbat: 50.4,
  chosun: 50.2,
  "konkuk-glocal": 50.2,
  "changwon-u": 50.2,
  kongju: 50.0,
  konyang: 49.8,
  "ut-kr": 49.6,
  chugye: 49.5,
  cku: 49.4,
  kosin: 49.4,
  skhu: 49.4,
  "sangmyung-cheonan": 49.4,
  sangji: 49.2,
  hannam: 49.2,
  "mmu-kr": 49.2,
  hanseo: 49.2,
  "cu-kr": 49.0,
  gwnu: 49.0,
  hansei: 48.5,
  "cup-kr": 48.2,
  puts: 48.0,
  "yongin-u": 47.8,
  deu: 47.8,
  "kangnam-u": 47.6,
  "ks-kr": 47.6,
  chongshin: 47.5,
  "daegu-u": 47.4,
  "suwon-u": 47.2,
  baekseok: 47.2,
  dju: 47.2,
  bufs: 47.2,
  "mtu-kr": 47.0,
  hoseo: 47.0,
  "anyang-u": 46.8,
  "wsu-kr": 46.8,
  "stu-kr": 46.8,
  "hs-kr": 46.6,
  "cju-kr": 46.6,
  kyungnam: 46.6,
  howon: 46.5,
  "jesus-u": 46.5,
  sunmoon: 46.5,
  sungkyul: 46.4,
  "jj-kr": 46.4,
  daejin: 45.8,
  "pcu-kr": 45.8,
  "shinhan-u": 45.6,
  "ptu-kr": 45.4,
  mokwon: 45.4,
  "silla-u": 44.8,
  "acts-kr": 43.5,
  shyu: 43.0,

  // 2~3년제 전문대 (정상 범위: 최상위 특화 48~54, 일반 전문대 41~47)
  seoularts: 54.0,
  "nonghyup-u": 53.5,
  inhatc: 49.5,
  "af-kr": 49.0,
  dongyang: 48.8,
  hywoman: 48.5,
  mjc: 48.2,
  dima: 48.2,
  chungkang: 48.0,
  snjc: 48.0,
  kaywon: 47.8,
  "sammyung-h": 47.5,
  yju: 47.2,
  "uc-kr": 46.8,
  dhc: 46.6,
  yeonsung: 46.4,
  baewha: 46.4,
  daelim: 46.2,
  shingu: 46.2,
  "hit-kr": 46.0,
  "ghu-kr": 46.0,
  sewc: 45.8,
  seoil: 45.8,
  "bc-kr": 45.6,
  "du-kr": 45.6,
  "kbu-namyangju": 45.4,
  induk: 45.4,
  yuhan: 45.2,
  ssc: 45.0,
  "chu-jeju": 44.8,
  "dit-kr": 44.8,
  kiwu: 44.6,
  "kit-kr": 44.6,
  "osan-u": 44.2,
  jeiu: 44.0,
  bscu: 44.0,
  kyungmin: 43.8,
  "wsi-kr": 43.6,
  "ysc-kr": 43.4,
  "jtu-jeju": 43.0,
  kopo: 42.5,

  // 사이버대 · 방송통신대 (28~34)
  knou: 34.0,
  hycu: 32.5,
  khcu: 32.0,
  iscu: 31.5,
  "cuk-cyber": 31.0,
};

// =========================================================================
// 2. IMPOSSIBLE MAJORS ON THEOLOGY / SPECIALIZED SCHOOLS
// =========================================================================
const SCHOOL_ALLOWED_MAJORS: Record<string, string[]> = {
  "acts-kr": ["신학과", "기독교교육상담학과", "사회복지선교학과", "선교영어학과", "선교중국어학과"],
  "jesus-u": ["간호학부", "사회복지학부"],
  skhu: ["IT융합자율학부", "소프트웨어공학과", "경영학부", "미디어콘텐츠융합자율학부", "사회융합자율학부", "인문융합자율학부"],
  puts: ["신학과", "기독교교육과", "교회음악학과"],
  "mtu-kr": ["신학과", "기독교교육학과", "종교철학과"],
  chongshin: ["신학과", "기독교교육과", "사회복지학과", "영어교육과", "역사교육과", "유아교육과"],
  "stu-kr": ["신학과", "기독교교육과", "사회복지학과", "아동보육학과", "관광경영학과", "IT융합학과"],
  kbtus: ["신학과", "기독교교육학과", "상담심리학과", "사회복지학과", "유아교육과"],
  "daejeon-theo": ["신학과"],
  "bpu-kr": ["신학과", "기독교교육과"],
  sjs: ["신학과", "교회음악과", "사회복지학과"],
  hanil: ["신학과", "사회복지학과", "간호학과", "실용음악학과"],
  "calvin-kr": ["신학과", "아동보육학과", "실용음악과", "글로벌문화학과"],
  bible: ["성서학과", "사회복지학과", "영유아보육학과", "간호학과", "컴퓨터소프트웨어학과"],
  "ltu-kr": ["신학과", "사회복지학과", "상담심리학과", "언어치료학과"],
  kjcatholic: ["신학과"],
  iccu: ["신학과", "회화과", "시각디자인학과", "환경디자인학과", "간호학과"],
  "mcu-kr": ["간호학과", "유아교육과", "사회복지학과"],
  shyu: ["신학과", "상담심리학과", "사회복지학과", "재활복지학과"],
  kkot: ["간호학과", "사회복지학과"],
  daeshin: ["신학과", "사회복지학과", "상담영어학과"],
};

const IMPOSSIBLE_STEM_MED_REGEX =
  /컴퓨터|소프트웨어|인공지능|로봇|반도체|기계|전자|전기|화학공학|건축|토목|의예|치의|한의|약학|수의|임상병리|데이터사이언스|정보통신|항공|신소재|산업공학|생명공학/;

// =========================================================================
// 3. NO-SUBWAY CITIES IN KOREA (FOR GEOGRAPHIC REVIEW FIX)
// =========================================================================
const NO_SUBWAY_CITY_REGEX =
  /전주|청주|진주|창원|포항|제주|강릉|군산|목포|순천|여수|안동|공주|익산|충주|구미|원주|경주|서산|당진|논산|제천|상주|영주|김천|통영|거제|밀양|나주|무안|완주|전북|충북|경남|강원|Jeonju|Cheongju|Jinju|Changwon|Pohang|Jeju|Gangneung|Gunsan|Mokpo|Suncheon|Yeosu|Andong|Gongju|Iksan|Chungju|Gumi|Gyeongju|Wonju|Seosan|Muan|Wanju|Naju/i;

const NON_SUBWAY_REPLACEMENTS = [
  "기숙사 배정 조건이랑 캠퍼스 생활 여건이 괜찮아서",
  "등록금 부담이 적고 집이랑 오가기 수월해서",
  "통학 셔틀이랑 자취 여건이 편해서",
  "전공 커리큘럼이랑 학과 분위기가 잘 맞아서",
];

// =========================================================================
// 4. TARGET REALISTIC WIN-RATES FOR KNOWN BROKEN/BIASED SEEDED PAIRS
// =========================================================================
// Format: [winnerSlug, loserSlug, targetWinnerPct]
const TARGET_PAIR_CALIBRATIONS: Array<[string, string, number]> = [
  // Korean biased/inverted seeded pairs
  ["kaist", "gist", 0.82],
  ["snue", "cnue-cc", 0.85],
  ["knue", "jnue", 0.72],
  ["sookmyung", "ptu-kr", 0.88],
  ["kookmin", "suwon-u", 0.88],
  ["hongik-sejong", "wsu-kr", 0.8],
  ["dankook-cheonan", "cju-kr", 0.8],
  ["khu-global", "shyu", 0.9],
  ["sangmyung", "skhu", 0.82],
  ["kmou", "tu-kr", 0.82],
  ["sch", "jj-kr", 0.78],
  ["donga", "ks-kr", 0.72],
  ["jnu", "cbnu", 0.56],
  ["baekseok", "hoseo", 0.54],
  ["inha", "seoultech", 0.65],
  ["inha", "gachon", 0.64],
  ["sejong", "seoultech", 0.54],
  ["soongsil", "seoultech", 0.55],
  ["handong", "kumoh", 0.62],
  ["knuch", "daejin", 0.75],
  ["pnu", "donga", 0.86],
  ["sammyung-h", "osan-u", 0.72],
  ["mtu-kr", "daejeon-theo", 0.75],
  ["chosun", "mmu-kr", 0.62],
  ["khu", "dongguk", 0.76],
  ["unist", "pnu", 0.72],
  ["unist", "knu", 0.74],
  ["hufs", "myongji", 0.8],
  ["kau", "howon", 0.82],
  ["hansung", "jeiu", 0.84],
  ["korea-sejong", "wsi-kr", 0.84],
  ["afna-kr", "af-kr", 0.7],
  ["snu", "knpu", 0.62],
  ["korea", "snue", 0.56],

  // Global biased/inverted seeded pairs
  ["duke", "uchicago", 0.55],
  ["mit", "caltech", 0.76],
  ["stanford", "caltech", 0.74],
  ["cornell", "uc-berkeley", 0.54],
  ["yale", "amherst", 0.78],
  ["yale", "williams", 0.76],
  ["usp", "utdt", 0.78],
  ["ucla", "uiuc", 0.64],
  ["uva", "umd", 0.68],
  ["gatech", "ucsd", 0.62],
  ["northeastern", "asu", 0.72],
  ["upenn", "ucla", 0.78],
  ["upenn", "usc", 0.82],
  ["stanford", "vanderbilt", 0.86],
  ["stanford", "umich", 0.86],
  ["stanford", "ucsd", 0.9],
  ["yale", "unc", 0.86],
  ["princeton", "jhu", 0.82],
  ["upenn", "jhu", 0.68],
  ["columbia", "unc", 0.84],
];

function getKrSpecBand(yieldRate: number, isMed: boolean): { pctMin: number; pctMax: number; naeMin: number; naeMax: number } {
  if (isMed) return { pctMin: 97.2, pctMax: 99.6, naeMin: 1.05, naeMax: 1.48 };
  if (yieldRate >= 78) return { pctMin: 95.5, pctMax: 99.4, naeMin: 1.08, naeMax: 1.85 };
  if (yieldRate >= 70) return { pctMin: 92.0, pctMax: 97.0, naeMin: 1.38, naeMax: 2.35 };
  if (yieldRate >= 63) return { pctMin: 88.0, pctMax: 94.0, naeMin: 1.65, naeMax: 2.65 };
  if (yieldRate >= 58) return { pctMin: 82.5, pctMax: 90.2, naeMin: 1.98, naeMax: 3.05 };
  if (yieldRate >= 53) return { pctMin: 76.0, pctMax: 85.2, naeMin: 2.45, naeMax: 3.55 };
  if (yieldRate >= 49) return { pctMin: 68.0, pctMax: 79.2, naeMin: 2.98, naeMax: 4.25 };
  return { pctMin: 55.0, pctMax: 72.5, naeMin: 3.65, naeMax: 5.35 };
}

function main() {
  const unis: any[] = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
  const subs: any[] = JSON.parse(fs.readFileSync(CA_PATH, "utf8"));
  const adms: any[] = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));

  // =========================================================================
  // STEP 1: Recalibrate KR yieldRate in universities.json
  // =========================================================================
  let yieldUpdated = 0;
  for (const u of unis) {
    if (u.region !== "KR") continue;
    const nextY = KR_YIELD_OVERRIDES[u.slug];
    if (typeof nextY === "number" && u.yieldRate !== nextY) {
      u.yieldRate = nextY;
      yieldUpdated++;
    }
  }
  const uMap = new Map<string, any>(unis.map((u) => [u.slug, u]));
  console.log(`[1] Updated KR yieldRate on ${yieldUpdated} universities.`);

  const getFallbackMajor = (slug: string, seed: string): string => {
    const allowed = SCHOOL_ALLOWED_MAJORS[slug];
    if (allowed && allowed.length > 0) {
      return allowed[Math.floor(hashUnit(seed) * allowed.length)];
    }
    const u = uMap.get(slug);
    if (u?.majors && Array.isArray(u.majors) && u.majors.length > 0) {
      const m = u.majors[Math.floor(hashUnit(seed) * u.majors.length)];
      return typeof m === "string" ? m : m?.name || "자유전공학부";
    }
    if (u?.region === "KR") {
      if (/교육대학교$/.test(u.name.ko)) return "초등교육과";
      return "경영학과";
    }
    return "Computer Science";
  };

  // =========================================================================
  // STEP 2: Remove bogus KAIST extraOffer on UNIST-enrolled postech-vs-unist seeds
  //         & remove cross-continent minor-KR-vs-EU seeded glitch (gl24-ca-eu-0007)
  // =========================================================================
  let unistKaistFixed = 0;
  let removedBogusSubs = 0;
  const cleanedSubs: any[] = [];
  for (const s of subs) {
    const id = String(s.id || "");
    // Drop cross-continent bogus seed (YSU Korea vs TUM Germany)
    if (id === "gl24-ca-eu-0007") {
      removedBogusSubs++;
      continue;
    }
    if (isSeededId(id) && s.registeredSlug === "unist" && id.startsWith("ca-w27kr-postech-vs-unist-")) {
      const hadKaist =
        (s.admittedSlugs || []).includes("kaist") ||
        (s.admittedUniversities || []).some((n: string) => /kaist/i.test(n));
      if (hadKaist) {
        s.admittedSlugs = (s.admittedSlugs || []).filter((x: string) => x !== "kaist");
        s.admittedUniversities = (s.admittedUniversities || []).filter((n: string) => !/kaist/i.test(n));
        if (s.admittedMajors) delete s.admittedMajors["KAIST"];
        unistKaistFixed++;
      }
    }
    cleanedSubs.push(s);
  }
  console.log(`[2] Cleaned KAIST extraOffer from ${unistKaistFixed} UNIST-won postech-vs-unist seeds, removed ${removedBogusSubs} bogus cross-continent seeds.`);

  // =========================================================================
  // STEP 3: Fix Impossible Majors & Non-Subway City Reviews (Seeded ONLY!)
  // =========================================================================
  let fixedSubMajors = 0;
  let fixedSubSubway = 0;
  for (const s of cleanedSubs) {
    const id = String(s.id || "");
    if (!isSeededId(id)) continue;

    // 3a. Impossible majors on theology / Jesus U / SKHU / Ed schools
    const slug = String(s.registeredSlug || "");
    const u = uMap.get(slug);
    const maj = String(s.registeredMajor || "");
    const allowed = SCHOOL_ALLOWED_MAJORS[slug];
    if (allowed) {
      const isBad =
        IMPOSSIBLE_STEM_MED_REGEX.test(maj) &&
        !(slug === "skhu" && /소프트웨어|IT융합/.test(maj)) &&
        !(slug === "bible" && /컴퓨터소프트웨어/.test(maj));
      if (isBad || (slug === "jesus-u" && !/간호|사회복지/.test(maj))) {
        const nextM = getFallbackMajor(slug, `${id}:maj`);
        s.registeredMajor = nextM;
        if (s.admittedMajors && u) s.admittedMajors[u.name.ko] = nextM;
        fixedSubMajors++;
      }
    } else if (u?.region === "KR" && /교육대학교$/.test(u.name.ko) && /반도체|기계|전자|의예|치의|약학|경영|경제|법학/.test(maj)) {
      s.registeredMajor = "초등교육과";
      if (s.admittedMajors) s.admittedMajors[u.name.ko] = "초등교육과";
      fixedSubMajors++;
    }

    // 3b. Subway mention in non-subway Korean city
    if (u?.region === "KR" && NO_SUBWAY_CITY_REGEX.test(u.city || "")) {
      const fixText = (txt?: string) => {
        if (!txt || !/지하철/.test(txt)) return txt;
        const rep = NON_SUBWAY_REPLACEMENTS[Math.floor(hashUnit(`${id}:sub`) * NON_SUBWAY_REPLACEMENTS.length)];
        return txt.replace(/지하철[^,.]*?(?:거리라|편해서|좋아서|가까워서)/g, rep).replace(/지하철/g, "통학 셔틀");
      };
      if (s.review && /지하철/.test(s.review)) {
        s.review = fixText(s.review);
        fixedSubSubway++;
      }
      if (s.quote && /지하철/.test(s.quote)) {
        s.quote = fixText(s.quote);
      }
    }
  }

  let fixedAdmMajors = 0;
  let fixedAdmSubway = 0;
  let fixedAdmSpecs = 0;
  for (const a of adms) {
    const id = String(a.id || "");
    if (!isSeededId(id)) continue;
    const slug = String(a.universitySlug || "");
    const u = uMap.get(slug);
    const maj = String(a.major || "");

    // 3a. Impossible majors
    const allowed = SCHOOL_ALLOWED_MAJORS[slug];
    if (allowed) {
      const isBad =
        IMPOSSIBLE_STEM_MED_REGEX.test(maj) &&
        !(slug === "skhu" && /소프트웨어|IT융합/.test(maj)) &&
        !(slug === "bible" && /컴퓨터소프트웨어/.test(maj));
      if (isBad || (slug === "jesus-u" && !/간호|사회복지/.test(maj))) {
        a.major = getFallbackMajor(slug, `${id}:maj`);
        fixedAdmMajors++;
      }
    } else if (u?.region === "KR" && /교육대학교$/.test(u.name.ko) && /반도체|기계|전자|의예|치의|약학|경영|경제|법학/.test(maj)) {
      a.major = "초등교육과";
      fixedAdmMajors++;
    }

    // 3b. Subway mention in non-subway Korean city
    if (u?.region === "KR" && NO_SUBWAY_CITY_REGEX.test(u.city || "") && a.review && /지하철/.test(a.review)) {
      const rep = NON_SUBWAY_REPLACEMENTS[Math.floor(hashUnit(`${id}:sub`) * NON_SUBWAY_REPLACEMENTS.length)];
      a.review = a.review
        .replace(/지하철[^,.]*?(?:거리라|편해서|좋아서|가까워서)/g, rep)
        .replace(/지하철/g, "통학 셔틀");
      fixedAdmSubway++;
    }

    // 3c. Unrealistic KR specs on seeded admissions (e.g., 신라대 99.7%, 전주대 99.2%, 우송대 98.9%!)
    if (u?.region === "KR") {
      const isMed = /의예|의학|치의|한의|약학|수의|간호|초등교육/.test(String(a.major || ""));
      const band = getKrSpecBand(u.yieldRate || 48, isMed);
      let changedSpec = false;

      if (a.testScores?.score && typeof a.testScores.score === "string") {
        const m = a.testScores.score.match(/(\d{2,3}(?:\.\d+)?)\s*%/);
        if (m && !/共通テスト/.test(a.testScores.score)) {
          const val = parseFloat(m[1]);
          if (val > band.pctMax + 2.5 || val < band.pctMin - 12) {
            const newPct = (band.pctMin + hashUnit(`${id}:pct`) * (band.pctMax - band.pctMin)).toFixed(1);
            a.testScores.score = a.testScores.score.replace(m[0], `${newPct}%`);
            if (typeof a.review === "string") {
              a.review = a.review.replace(new RegExp(`${m[1].replace(".", "\\.")}\\s*%`, "g"), `${newPct}%`);
            }
            changedSpec = true;
          }
        }
      }

      const gpaStr = a.gpa?.unweighted || a.gpa?.weighted || "";
      if (typeof gpaStr === "string" && gpaStr) {
        const gm = gpaStr.match(/(\d\.\d+)/);
        if (gm && !/\/4\.5|\/4\.3|\/4\.0/.test(gpaStr)) {
          const gv = parseFloat(gm[1]);
          if (gv < band.naeMin - 0.35 || gv > band.naeMax + 1.5) {
            const newG = (band.naeMin + hashUnit(`${id}:nae`) * (band.naeMax - band.naeMin)).toFixed(2);
            if (a.gpa.unweighted) a.gpa.unweighted = a.gpa.unweighted.replace(gm[1], newG);
            if (a.gpa.weighted) a.gpa.weighted = a.gpa.weighted.replace(gm[1], newG);
            if (typeof a.review === "string") {
              a.review = a.review.replace(new RegExp(`내신\\s*${gm[1].replace(".", "\\.")}`, "g"), `내신 ${newG}`);
            }
            changedSpec = true;
          }
        }
      }
      if (changedSpec) fixedAdmSpecs++;
    }
  }

  // Also recalibrate unrealistic KR specs inside crossadmit.json seeded records
  let fixedSubSpecs = 0;
  for (const s of cleanedSubs) {
    const id = String(s.id || "");
    if (!isSeededId(id)) continue;
    const u = uMap.get(s.registeredSlug);
    if (!u || u.region !== "KR" || !s.specs) continue;
    const isMed = /의예|의학|치의|한의|약학|수의|간호|초등교육/.test(String(s.registeredMajor || ""));
    const band = getKrSpecBand(u.yieldRate || 48, isMed);
    let changed = false;
    if (typeof s.specs.testScore === "string") {
      const m = s.specs.testScore.match(/(\d{2,3}(?:\.\d+)?)\s*%/);
      if (m && !/共通テスト/.test(s.specs.testScore)) {
        const val = parseFloat(m[1]);
        if (val > band.pctMax + 2.5 || val < band.pctMin - 12) {
          const newPct = (band.pctMin + hashUnit(`${id}:pct`) * (band.pctMax - band.pctMin)).toFixed(1);
          s.specs.testScore = s.specs.testScore.replace(m[0], `${newPct}%`);
          changed = true;
        }
      }
    }
    if (typeof s.specs.gpa === "string") {
      const gm = s.specs.gpa.match(/(\d\.\d+)/);
      if (gm && !/\/4\.5|\/4\.3|\/4\.0/.test(s.specs.gpa)) {
        const gv = parseFloat(gm[1]);
        if (gv < band.naeMin - 0.35 || gv > band.naeMax + 1.5) {
          const newG = (band.naeMin + hashUnit(`${id}:nae`) * (band.naeMax - band.naeMin)).toFixed(2);
          s.specs.gpa = s.specs.gpa.replace(gm[1], newG);
          changed = true;
        }
      }
    }
    if (changed) fixedSubSpecs++;
  }

  console.log(`[3] Fixed majors (sub=${fixedSubMajors}, adm=${fixedAdmMajors}), non-subway reviews (sub=${fixedSubSubway}, adm=${fixedAdmSubway}), KR specs (sub=${fixedSubSpecs}, adm=${fixedAdmSpecs}).`);

  // =========================================================================
  // STEP 4: Rebalance Known Inverted/Biased Seeded Pairs + Extreme Seeded Inversions
  //         (NEVER touches real records, NEVER touches Korean Med vs SNU!)
  // =========================================================================
  const flipRecordWinner = (s: any, newWinnerSlug: string) => {
    const newUni = uMap.get(newWinnerSlug);
    if (!newUni) return;
    const oldName = s.registeredUniversity;
    const newName = newUni.region === "KR" ? newUni.name.ko : newUni.name.en;
    s.registeredSlug = newWinnerSlug;
    s.registeredUniversity = newName;
    if (!Array.isArray(s.admittedSlugs)) s.admittedSlugs = [];
    if (!s.admittedSlugs.includes(newWinnerSlug)) s.admittedSlugs.push(newWinnerSlug);
    if (!Array.isArray(s.admittedUniversities)) s.admittedUniversities = [];
    if (!s.admittedUniversities.includes(newName)) s.admittedUniversities.push(newName);
    const majFromMap = s.admittedMajors?.[newName] || s.admittedMajors?.[newWinnerSlug];
    if (majFromMap) {
      s.registeredMajor = majFromMap;
    } else if (SCHOOL_ALLOWED_MAJORS[newWinnerSlug] || /교육대학교$/.test(newUni.name.ko)) {
      s.registeredMajor = getFallbackMajor(newWinnerSlug, `${s.id}:flip`);
    }
    // Clear contradictory review mentioning the old school as chosen so no wrong-school review remains!
    if (typeof s.review === "string" && s.review && oldName && s.review.includes(oldName.replace(/대학교$/, ""))) {
      s.review = "";
      s.quote = "";
    }
  };

  let targetedFlips = 0;
  for (const [winSlug, loseSlug, targetWinPct] of TARGET_PAIR_CALIBRATIONS) {
    const pairRows = cleanedSubs.filter((s) => {
      const set = new Set<string>([s.registeredSlug, ...(s.admittedSlugs || [])]);
      return set.has(winSlug) && set.has(loseSlug) && (s.registeredSlug === winSlug || s.registeredSlug === loseSlug);
    });
    if (pairRows.length < 2) continue;

    // Exclude medical records from Korean flipping so fun med upsets remain intact
    const seededPairRows = pairRows.filter((s) => {
      if (!isSeededId(String(s.id))) return false;
      const isMed = /의예|의학|치의|한의|약학|수의/.test(String(s.registeredMajor || ""));
      if (isMed && (loseSlug === "snu" || winSlug === "snu")) return false;
      return true;
    });
    if (seededPairRows.length === 0) continue;

    const currentWinCount = pairRows.filter((s) => s.registeredSlug === winSlug).length;
    const desiredWinCount = Math.max(1, Math.min(pairRows.length - 1, Math.round(pairRows.length * targetWinPct)));

    if (currentWinCount < desiredWinCount) {
      // Need more wins for winSlug -> flip seeded rows currently registered at loseSlug
      const candidates = seededPairRows
        .filter((s) => s.registeredSlug === loseSlug)
        .sort((a, b) => hashUnit(a.id) - hashUnit(b.id));
      const need = desiredWinCount - currentWinCount;
      for (let i = 0; i < Math.min(need, candidates.length); i++) {
        flipRecordWinner(candidates[i], winSlug);
        targetedFlips++;
      }
    } else if (currentWinCount > desiredWinCount && currentWinCount === pairRows.length && pairRows.length >= 4) {
      // Break artificial 100% vs 0% on seeded pairs!
      const candidates = seededPairRows
        .filter((s) => s.registeredSlug === winSlug)
        .sort((a, b) => hashUnit(a.id) - hashUnit(b.id));
      const need = currentWinCount - desiredWinCount;
      for (let i = 0; i < Math.min(need, candidates.length); i++) {
        flipRecordWinner(candidates[i], loseSlug);
        targetedFlips++;
      }
    }
  }

  // Sweep ANY remaining non-special seeded KR record where declined school is >= 14 yieldRate higher!
  let extremeKrCleaned = 0;
  for (const s of cleanedSubs) {
    const id = String(s.id || "");
    if (!isSeededId(id)) continue;
    const reg = uMap.get(s.registeredSlug);
    if (!reg || reg.region !== "KR") continue;
    const isSpecial = /의예|의학|치의|한의|약학|수의|간호|초등교육|사관|경찰|예술|음악|미술|영화|만화|애니|항공운항|반도체/.test(
      `${s.registeredMajor || ""} ${s.review || ""}`
    );
    if (isSpecial) continue;

    const admitted: string[] = Array.isArray(s.admittedSlugs) ? s.admittedSlugs : [];
    const muchHigher = admitted.filter((as) => {
      if (as === reg.slug) return false;
      const au = uMap.get(as);
      if (!au || au.region !== "KR") return false;
      return (au.yieldRate || 0) - (reg.yieldRate || 0) >= 14;
    });
    if (muchHigher.length === 0) continue;

    // Keep ~10% rare personal upsets; clean/flip 90% of unrealistic non-med tier leaps
    if (hashUnit(`${id}:keep`) < 0.1) continue;

    if (admitted.length >= 3) {
      // Drop the bogus extraOffer higher-tier school(s)
      const dropSet = new Set(muchHigher);
      s.admittedSlugs = admitted.filter((x) => !dropSet.has(x));
      const dropNames = new Set(muchHigher.map((sl) => uMap.get(sl)?.name?.ko).filter(Boolean));
      s.admittedUniversities = (s.admittedUniversities || []).filter((nm: string) => !dropNames.has(nm));
      extremeKrCleaned++;
    } else {
      // 2-school seeded pair: flip winner to the realistic higher-tier school
      flipRecordWinner(s, muchHigher[0]);
      extremeKrCleaned++;
    }
  }

  // Also break remaining artificial 100% vs 0% seeded pairs (n >= 6) globally where both schools are within 18 yieldRate
  const pairIndex = new Map<string, any[]>();
  for (const s of cleanedSubs) {
    const sl = Array.from(new Set<string>([s.registeredSlug, ...(s.admittedSlugs || [])].filter(Boolean)));
    if (sl.length < 2) continue;
    for (let i = 0; i < sl.length; i++) {
      for (let j = i + 1; j < sl.length; j++) {
        const [a, b] = [sl[i], sl[j]].sort();
        if (s.registeredSlug !== a && s.registeredSlug !== b) continue;
        const k = `${a}__${b}`;
        const arr = pairIndex.get(k) || [];
        arr.push(s);
        pairIndex.set(k, arr);
      }
    }
  }
  let oneSidedBroken = 0;
  for (const [k, rows] of pairIndex.entries()) {
    if (rows.length < 6) continue;
    const [a, b] = k.split("__");
    const ua = uMap.get(a);
    const ub = uMap.get(b);
    if (!ua || !ub || ua.region !== ub.region) continue;
    const aWins = rows.filter((r) => r.registeredSlug === a);
    const bWins = rows.filter((r) => r.registeredSlug === b);
    if (aWins.length > 0 && bWins.length > 0) continue;
    // Skip genuine SNU vs med upsets (user wants to preserve those)
    if (a === "snu" || b === "snu") continue;
    const yDiff = Math.abs((ua.yieldRate || 50) - (ub.yieldRate || 50));
    if (yDiff > 22) continue;
    const dominant = aWins.length > 0 ? aWins : bWins;
    const underdogSlug = aWins.length > 0 ? b : a;
    const seededDom = dominant.filter((r) => isSeededId(String(r.id)) && (r.admittedSlugs?.length || 0) === 2);
    if (seededDom.length < 2) continue;
    const flipN = Math.max(1, Math.round(rows.length * (yDiff < 8 ? 0.25 : 0.15)));
    for (let i = 0; i < Math.min(flipN, seededDom.length - 1); i++) {
      flipRecordWinner(seededDom[i], underdogSlug);
      oneSidedBroken++;
    }
  }

  // Fix "의학" -> "한의예과" on Korean Oriental Medicine-only universities (no Western Med school)
  const ORIENTAL_ONLY_SLUGS = new Set(["deu", "semyung", "dju", "woosuk", "dongshin", "sangji", "dhu-kr"]);
  let fixedOriental = 0;
  for (const s of cleanedSubs) {
    if (isSeededId(String(s.id)) && ORIENTAL_ONLY_SLUGS.has(s.registeredSlug) && /^(?:의학|의학과|의예과)$/.test(String(s.registeredMajor || "").trim())) {
      s.registeredMajor = "한의예과";
      fixedOriental++;
    }
  }
  for (const a of adms) {
    if (isSeededId(String(a.id)) && ORIENTAL_ONLY_SLUGS.has(a.universitySlug) && /^(?:의학|의학과|의예과)$/.test(String(a.major || "").trim())) {
      a.major = "한의예과";
      fixedOriental++;
    }
  }

  console.log(`[4] Recalibrated pairs: targetedFlips=${targetedFlips}, extremeKrCleaned=${extremeKrCleaned}, oneSidedBroken=${oneSidedBroken}, fixedOriental=${fixedOriental}.`);

  // Save updated datasets + refresh universities-lite.json so SSR/Map/LiveWire pick up calibrated yieldRates
  fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2));
  const lite = unis.map((u) => ({
    slug: u.slug,
    name: u.name,
    shortName: u.shortName,
    color: u.color,
    ...(u.logoUrl ? { logoUrl: u.logoUrl } : {}),
    region: u.region,
    country: u.country,
    countryCode: u.countryCode,
    city: u.city,
    lat: u.lat,
    lng: u.lng,
    yieldRate: u.yieldRate,
    ...(u.coverPhotoUrl ? { coverPhotoUrl: u.coverPhotoUrl } : {}),
  }));
  fs.writeFileSync(path.join(DATA_DIR, "universities-lite.json"), JSON.stringify(lite), "utf8");
  fs.writeFileSync(CA_PATH, JSON.stringify(cleanedSubs, null, 2));
  fs.writeFileSync(ADM_PATH, JSON.stringify(adms, null, 2));
  console.log(`[DONE] Saved universities.json + universities-lite.json (${unis.length}), crossadmit.json (${cleanedSubs.length}), all-admissions.json (${adms.length}).`);
}

main();
