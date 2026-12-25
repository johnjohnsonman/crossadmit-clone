import fs from "fs";
import path from "path";

const DATA_DIR = path.resolve(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const CROSS_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

const unis = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
const cross = JSON.parse(fs.readFileSync(CROSS_PATH, "utf8"));
const adms = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));

const stats = {
  shortNameFixed: 0,
  branchRemappedCross: 0,
  branchRemappedAdm: 0,
  medMajorFixedCross: 0,
  medMajorFixedAdm: 0,
  purgedCross: {
    kr2yrCyberVsTop4yr: 0,
    krNursingOverMedPharm: 0,
    krImpossibleTierInversion: 0,
    krUsSpecInSynth: 0,
    iimUndergradEng: 0,
    globalExtremeInversion: 0,
  },
  purgedAdm: {
    kr2yrCyberVsTop4yr: 0,
    krNursingOverMedPharm: 0,
    krImpossibleTierInversion: 0,
    iimUndergradEng: 0,
    globalExtremeInversion: 0,
  },
};

// 1. Fix misleading "CUK Med" / "Ulsan Med" shortNames on unified universities
for (const u of unis) {
  if (u.slug === "catholic-med" && u.shortName === "CUK Med") {
    u.shortName = "가톨릭대";
    stats.shortNameFixed++;
  }
  if (u.slug === "ulsan-med" && u.shortName === "Ulsan Med") {
    u.shortName = "울산대";
    stats.shortNameFixed++;
  }
}

const bySlug = Object.fromEntries(unis.map((u) => [u.slug, u]));
const byKoName = Object.fromEntries(unis.map((u) => [u.name.ko, u]));

// Helper classifiers
const KR_4YR_WOMEN = new Set(["ewha", "sookmyung", "sungshin", "duksung", "dongduk", "swu", "kwu-kr"]);
const KR_ART_SPECIAL_2YR = new Set(["seoularts", "dima", "kaywon", "chungkang"]);
const KR_2YR_CYBER_RX =
  /전문대|보건대|공업전문|사이버대|방송통신|기능대|폴리텍|방송예술|계원예술|청강문화|부천대|동양미래|인하공전|명지전문|서일대|한양여대|배화여대|숭의여대|삼육보건|제주한라|동의과학|영진전문|경남정보|울산과학|재능대|동서울대|신구대|연성대|유한대|대림대|경복대|오산대|여주대|수원과학|수원여자|동남보건|농수산|농협|서울여자간호/;

function isKr2yrOrCyber(slug) {
  if (!slug || KR_4YR_WOMEN.has(slug)) return false;
  const u = bySlug[slug];
  if (!u || (u.region !== "KR" && u.countryCode !== "KR")) return false;
  return KR_2YR_CYBER_RX.test(u.name.ko || "");
}

function isKr2yrOrCyberName(name) {
  if (!name) return false;
  if (/이화여자|숙명여자|성신여자|덕성여자|동덕여자|서울여자대학교|광주여자/.test(name)) return false;
  return KR_2YR_CYBER_RX.test(name);
}

const KR_TOP_4YR = new Set([
  "snu", "kaist", "postech", "yonsei", "korea",
  "skku", "sogang", "hanyang", "unist", "gist", "dgist", "kentech",
  "cau", "khu", "hufs", "uos", "ewha",
  "konkuk", "dongguk", "hongik", "pnu", "knu",
  "knpu", "kma", "afa-kr", "navy-ac", "knue", "snue",
]);

const KR_TOP_4YR_NAME_RX =
  /서울대|연세대\(서울|고려대\(서울|KAIST|카이스트|POSTECH|포항공과|포스텍|성균관대|서강대|한양대학교$|UNIST|GIST|DGIST|KENTECH|중앙대학교$|경희대\(서울|한국외국어대|서울시립대|이화여자대|건국대\(서울|동국대\(서울|홍익대|부산대|경북대|경찰대|육군사관|해군사관|공군사관|한국교원대|서울교육대/;

const ART_PERFORM_MAJOR_RX =
  /연기|연극|영화|방송|영상|문예창작|실용음악|음악|디자인|미술|애니|만화|웹툰|공간연출|공연|무용|미디어콘텐츠|광고제작|사진/i;

const ART_4YR_SLUGS = new Set(["cau", "dongguk", "hongik", "konkuk", "khu", "sejong", "sangmyung", "sangmyung-cheonan", "karts"]);

// Branch campus rules (only majors that exclusively exist on branch campus)
const BRANCH_RULES = [
  {
    main: "hanyang",
    branch: "hanyang-erica",
    rx: /ict융합|보험계리|약학과|로봇공학|재료화학|국방정보|스마트융합|해양융합|문화콘텐츠|광고홍보|엔터테인먼트|실용음악|실용무용|주얼리|커뮤니케이션디자인|산업디자인|영상디자인|교통물류|한국언어문학|영미언어문화|문화인류|분자생명과학|나노광전자|화학분자공학|에리카|erica/i,
  },
  {
    main: "yonsei",
    branch: "yonsei-mirae",
    rx: /의공학|임상병리|물리치료|작업치료|방사선|치위생|보건행정|디자인예술|패키징|글로벌행정|동아시아국제|디지털헬스케어|미래캠|원주/i,
  },
  {
    main: "korea",
    branch: "korea-sejong",
    rx: /공공사회|통일외교|문화유산|고고미술|빅데이터사이언스|스마트도시|전자및정보공|생명정보공|식품생명공|환경시스템|전자기계융합|신소재화학|글로벌경영|디지털경영|응용수리과학|데이터계산과학|지능형반도체|미래모빌리티|세종/i,
  },
];

function remapBranchSlugAndName(slug, major) {
  if (!slug || !major) return null;
  for (const r of BRANCH_RULES) {
    if (slug === r.main && r.rx.test(major)) {
      const target = bySlug[r.branch];
      if (target) return target;
    }
  }
  return null;
}

// Oriental / Pharmacy major recovery lists (schools that actually have these departments!)
const ORIENTAL_SCHOOLS = new Set([
  "dongshin", "dhu-kr", "wku", "dju-kr", "sangji", "semyung", "woosuk", "deu", "gachon", "khu", "dongguk-wise", "pnu",
]);
const PHARM_SCHOOLS = new Set([
  "mokpo-u", "scnu-kr", "cu-kr", "woosuk", "syu", "yu", "kmu", "chosun", "wku", "duksung", "dongduk", "sookmyung", "ewha", "cau", "skku", "snu", "yonsei", "korea-sejong", "hanyang-erica", "pnu", "knu", "jnu", "cbnu", "cnu", "kangwon", "gnu", "jejunu", "ajou", "gachon", "catholic-med", "cha", "dankook-cheonan", "khu", "inje", "kyungsung", "chosun",
]);

const MED_PHARM_EXEMPT_RX =
  /의예|의학|의대|치의|치예|한의|한예|약학|약대|수의|교대|초등교육|사범|연기|연극|영화|실용음악|성악|피아노|작곡|미술|디자인|체육|무용|항공운항|경찰|군사|계약|국방|치위생|물리치료|방사선|임상병리|응급구조/i;

const KR_TIER = {
  snu: 100, kaist: 96, postech: 95, yonsei: 92, korea: 92,
  skku: 86, sogang: 86, hanyang: 86,
  unist: 83, gist: 82, dgist: 80, kentech: 76,
  cau: 80, khu: 80, hufs: 78, uos: 79, ewha: 79,
  konkuk: 74, dongguk: 74, hongik: 74,
  pnu: 72, knu: 71, seoultech: 69,
  kookmin: 68, soongsil: 68, sejong: 68, dankook: 68, ajou: 68, inha: 68,
  "hanyang-erica": 65, kwangwoon: 63, myongji: 62, sangmyung: 61, gachon: 62,
  "khu-global-campus": 76,
};

const KR_EXEMPT_SPECIAL_SLUGS = new Set([
  "knpu", "kma", "afa-kr", "navy-ac", "afna-kr", "snue", "knue", "ginue", "bnue", "dnue",
  "karts", "seoularts", "dima", "chungkang", "knsu",
  "catholic-med", "ulsan-med", "cha", "med", "dent", "pharm", "oriental", "vet",
]);

const SYNTH_PREFIX_RX = /^(ca-w27fl|gl24-ca|bridge-gl24|w30-kr|kr-w2-ca|kr-reg|kr-spreg)/;
const ELITE_GLOBAL = new Set([
  "harvard", "mit", "stanford", "yale", "princeton", "caltech", "oxford", "cambridge", "eth-zurich", "utokyo", "tsinghua", "peking",
]);
const UNDERGRAD_ENG_RX =
  /game engineering|mechanical engineering|electrical|computer science|aerospace|civil engineering|chemical engineering|nursing|architecture|biology|physics/i;

// 2. Process crossadmit.json
const cleanedCross = [];
const purgedCrossIds = new Set();

for (const c of cross) {
  // 2A. Branch campus remap
  const mainUniMap = {};
  if (c.admittedSlugs && Array.isArray(c.admittedSlugs)) {
    for (let i = 0; i < c.admittedSlugs.length; i++) {
      const s = c.admittedSlugs[i];
      const u = bySlug[s];
      if (!u) continue;
      const m =
        (c.admittedMajors && (c.admittedMajors[u.name.ko] || c.admittedMajors[u.name.en])) ||
        (c.registeredSlug === s ? c.registeredMajor : "") ||
        "";
      const target = remapBranchSlugAndName(s, m);
      if (target && !c.admittedSlugs.includes(target.slug)) {
        mainUniMap[s] = { oldU: u, newU: target, major: m };
        c.admittedSlugs[i] = target.slug;
        if (Array.isArray(c.admittedUniversities)) {
          c.admittedUniversities = c.admittedUniversities.map((nm) =>
            nm === u.name.ko || nm === u.name.en ? target.name.ko : nm
          );
        }
        if (c.admittedMajors) {
          if (c.admittedMajors[u.name.ko] !== undefined) {
            c.admittedMajors[target.name.ko] = c.admittedMajors[u.name.ko];
            delete c.admittedMajors[u.name.ko];
          } else if (c.admittedMajors[u.name.en] !== undefined) {
            c.admittedMajors[target.name.ko] = c.admittedMajors[u.name.en];
            delete c.admittedMajors[u.name.en];
          }
        }
        if (c.registeredSlug === s) {
          c.registeredSlug = target.slug;
          c.registeredUniversity = target.name.ko;
        }
        stats.branchRemappedCross++;
      }
    }
  }

  const slugs = c.admittedSlugs || [];
  const regSlug = c.registeredSlug;
  const regU = bySlug[regSlug];
  const regMajor = c.registeredMajor || "";
  const allMajors = Object.values(c.admittedMajors || {});

  // 2B. Fix kr-spreg / kr-reg mislabeled oriental/pharm major
  if (regSlug && regU && regU.region === "KR") {
    const peersHaveOriental = allMajors.some((m) => /한의예|한의학/.test(m));
    const peersHavePharm = allMajors.some((m) => /약학/.test(m));
    const peersHaveMedDent = allMajors.some((m) => /의예|의학과|치의예|치의학/.test(m));

    if (peersHaveOriental && ORIENTAL_SCHOOLS.has(regSlug) && !/한의|의예|치의|약학/.test(regMajor)) {
      c.registeredMajor = "한의예과";
      if (c.admittedMajors && c.admittedMajors[regU.name.ko] !== undefined) {
        c.admittedMajors[regU.name.ko] = "한의예과";
      }
      stats.medMajorFixedCross++;
    } else if (peersHavePharm && PHARM_SCHOOLS.has(regSlug) && !/약학|의예|치의|한의|간호/.test(regMajor)) {
      c.registeredMajor = "약학과";
      if (c.admittedMajors && c.admittedMajors[regU.name.ko] !== undefined) {
        c.admittedMajors[regU.name.ko] = "약학과";
      }
      stats.medMajorFixedCross++;
    } else if (/간호/.test(regMajor) && (peersHaveMedDent || peersHavePharm || peersHaveOriental)) {
      stats.purgedCross.krNursingOverMedPharm++;
      purgedCrossIds.add(c.id);
      continue;
    }
  }

  // 2C. Purge KR 2-3yr / Cyber / Polytechnic / 농협대 / 한농대 mixed with Top 4-yr universities
  const hasTop4 = slugs.some((s) => KR_TOP_4YR.has(s));
  const col2Slugs = slugs.filter((s) => isKr2yrOrCyber(s));
  if (hasTop4 && col2Slugs.length > 0) {
    // Allow ONLY genuine art-school overlaps (e.g. 서울예대 연기/영화 vs 중앙대/동국대/홍익대 연기/영화/디자인)
    const isLegitArtOverlap =
      col2Slugs.every((s) => KR_ART_SPECIAL_2YR.has(s)) &&
      slugs.every((s) => KR_ART_SPECIAL_2YR.has(s) || ART_4YR_SLUGS.has(s)) &&
      (ART_PERFORM_MAJOR_RX.test(c.registeredMajor || "") ||
        allMajors.some((m) => ART_PERFORM_MAJOR_RX.test(m)));
    if (!isLegitArtOverlap) {
      stats.purgedCross.kr2yrCyberVsTop4yr++;
      purgedCrossIds.add(c.id);
      continue;
    }
  }

  // 2D. Purge synthetic KR records with US GPA/SAT specs (e.g., ca-w27fl Korean school with GPA 3.42/4.0)
  if (
    SYNTH_PREFIX_RX.test(String(c.id)) &&
    slugs.length > 0 &&
    slugs.every((s) => bySlug[s]?.region === "KR") &&
    /GPA\s*\d\.\d+\/4\.0|SAT\s*1\d\d\d|ACT\s*\d\d/i.test(JSON.stringify(c.specs || {}))
  ) {
    stats.purgedCross.krUsSpecInSynth++;
    purgedCrossIds.add(c.id);
    continue;
  }

  // 2E. Purge impossible KR tier inversions in synthetic/wave batches (non-med/art/edu/mil)
  if (
    regU &&
    regU.region === "KR" &&
    SYNTH_PREFIX_RX.test(String(c.id)) &&
    !KR_EXEMPT_SPECIAL_SLUGS.has(regSlug) &&
    !MED_PHARM_EXEMPT_RX.test(c.registeredMajor || "")
  ) {
    const regT = KR_TIER[regSlug] ?? 52;
    let impossible = false;
    for (const s of slugs) {
      if (s === regSlug) continue;
      const rejU = bySlug[s];
      if (!rejU || rejU.region !== "KR") continue;
      const rejT = KR_TIER[s] ?? 52;
      // e.g. 동아대(52) over UNIST(83), 루터대(52) over 이화여대(79), 계명대(52) over DGIST(80), 대전보건대 over 경북대
      if (rejT - regT >= 22) {
        impossible = true;
        break;
      }
    }
    if (impossible) {
      stats.purgedCross.krImpossibleTierInversion++;
      purgedCrossIds.add(c.id);
      continue;
    }
  }

  // 2F. Purge IIM MBA schools assigned undergraduate engineering majors or mixed with AIIMS
  if (
    slugs.some((s) => s.startsWith("iim-")) &&
    (UNDERGRAD_ENG_RX.test(c.registeredMajor || "") ||
      allMajors.some((m) => UNDERGRAD_ENG_RX.test(m)) ||
      slugs.includes("aiims-delhi"))
  ) {
    stats.purgedCross.iimUndergradEng++;
    purgedCrossIds.add(c.id);
    continue;
  }

  // 2G. Purge extreme impossible Global inversions (e.g., Vermont 17% OVER Harvard 83.7%, SMU 17% OVER Oxford 83.2%)
  if (
    regU &&
    regU.region !== "KR" &&
    !/med|pharm|dent|vet|md|jd|mba|scholarship|full ride|full tuition/i.test(
      `${c.registeredMajor || ""} ${c.quote || ""} ${c.review || ""} ${JSON.stringify(c.specs || {})}`
    )
  ) {
    let extremeBad = false;
    for (const s of slugs) {
      if (s === regSlug) continue;
      if (ELITE_GLOBAL.has(s) && !ELITE_GLOBAL.has(regSlug)) {
        const rejU = bySlug[s];
        const diff = (rejU?.yieldRate || 0) - (regU.yieldRate || 0);
        if ((regU.yieldRate || 0) < 35 && diff >= 35) {
          extremeBad = true;
          break;
        }
      }
    }
    if (extremeBad) {
      stats.purgedCross.globalExtremeInversion++;
      purgedCrossIds.add(c.id);
      continue;
    }
  }

  cleanedCross.push(c);
}

// 3. Process all-admissions.json with the exact same surgical rules
const cleanedAdms = [];
for (const a of adms) {
  // 3A. Branch campus remap on universitySlug + alsoAdmitted
  if (a.universitySlug && a.major) {
    const target = remapBranchSlugAndName(a.universitySlug, a.major);
    if (target) {
      a.universitySlug = target.slug;
      a.university = target.name.ko;
      a.universityEn = target.name.en;
      stats.branchRemappedAdm++;
    }
  }

  const u = bySlug[a.universitySlug];
  const also = Array.isArray(a.alsoAdmitted) ? a.alsoAdmitted : [];

  // 3B. Purge KR 2-3yr/Cyber mixed with Top 4-yr in all-admissions.json
  const selfIs2yr = isKr2yrOrCyber(a.universitySlug) || isKr2yrOrCyberName(a.university);
  const selfIsTop4 = KR_TOP_4YR.has(a.universitySlug);
  const alsoHasTop4 = also.some((nm) => KR_TOP_4YR_NAME_RX.test(nm));
  const alsoHas2yr = also.some((nm) => isKr2yrOrCyberName(nm));

  if ((selfIs2yr && alsoHasTop4) || (selfIsTop4 && alsoHas2yr)) {
    const isLegitArt =
      ART_PERFORM_MAJOR_RX.test(a.major || "") &&
      (KR_ART_SPECIAL_2YR.has(a.universitySlug) || ART_4YR_SLUGS.has(a.universitySlug));
    if (!isLegitArt) {
      stats.purgedAdm.kr2yrCyberVsTop4yr++;
      continue;
    }
  }

  // 3C. Purge IIM MBA with undergrad engineering majors
  if (
    (a.universitySlug && a.universitySlug.startsWith("iim-")) &&
    UNDERGRAD_ENG_RX.test(a.major || "")
  ) {
    stats.purgedAdm.iimUndergradEng++;
    continue;
  }

  // 3D. Purge mirrored gl24-adm-kr-* / kr-w27-* impossible tier inversions
  if (
    u &&
    u.region === "KR" &&
    /^(gl24-adm-kr-|kr-w27-|w30-kr-)/.test(String(a.id)) &&
    !KR_EXEMPT_SPECIAL_SLUGS.has(a.universitySlug) &&
    !MED_PHARM_EXEMPT_RX.test(a.major || "") &&
    also.length > 0
  ) {
    const regT = KR_TIER[a.universitySlug] ?? 52;
    let impossible = false;
    for (const nm of also) {
      const peer = byKoName[nm];
      if (!peer) continue;
      const rejT = KR_TIER[peer.slug] ?? 52;
      if (rejT - regT >= 22) {
        impossible = true;
        break;
      }
    }
    if (impossible) {
      stats.purgedAdm.krImpossibleTierInversion++;
      continue;
    }
  }

  // 3E. Purge mirrored extreme Global inversions in all-admissions.json
  if (
    u &&
    u.region !== "KR" &&
    (u.yieldRate || 0) < 35 &&
    also.length > 0 &&
    !/med|pharm|dent|vet|md|jd|mba|scholarship|full ride|full tuition/i.test(
      `${a.major || ""} ${a.review || ""}`
    )
  ) {
    const hasElite = also.some((nm) => {
      const low = String(nm || "").toLowerCase();
      return (
        low.includes("harvard") ||
        low.includes("mit") ||
        low.includes("stanford") ||
        low.includes("oxford") ||
        low.includes("cambridge") ||
        low.includes("princeton") ||
        low.includes("yale") ||
        low.includes("caltech")
      );
    });
    if (hasElite) {
      stats.purgedAdm.globalExtremeInversion++;
      continue;
    }
  }

  cleanedAdms.push(a);
}

fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2) + "\n", "utf8");
fs.writeFileSync(CROSS_PATH, JSON.stringify(cleanedCross, null, 2) + "\n", "utf8");
fs.writeFileSync(ADM_PATH, JSON.stringify(cleanedAdms, null, 2) + "\n", "utf8");

console.log("=== PURIFICATION COMPLETE ===");
console.log(JSON.stringify({
  before: { unis: unis.length, cross: cross.length, adms: adms.length },
  after: { unis: unis.length, cross: cleanedCross.length, adms: cleanedAdms.length },
  removedCross: cross.length - cleanedCross.length,
  removedAdms: adms.length - cleanedAdms.length,
  stats,
}, null, 2));
