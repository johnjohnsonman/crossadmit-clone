import fs from "fs";
import path from "path";

/**
 * Purify Korean Medical / Pharmacy / Dental / Oriental Medicine anomalies:
 * 1. Re-map wrong-campus medical/pharm/dent/oriental entries:
 *    - korea + 약학 -> korea-sejong
 *    - hanyang + 약학 -> hanyang-erica
 *    - dankook + 의/치/약 -> dankook-cheonan
 *    - dongguk + 의/한의 -> dongguk-wise
 *    - konkuk + 의예/의학 -> konkuk-glocal
 * 2. Clear wrong "자교 병원 TO 고려" quote on Pharmacy (약학/제약) records.
 * 3. For impossible same-track inversions (e.g. 동국대 약대 beating 고려대/연세대/서울대 약대,
 *    동아대/충북대/한림대 의대 beating 서울대/연세대/성균관대/가톨릭대/울산대 의대,
 *    지방 치대 beating 서울대/연세대 치대, 지방 한의대 beating 경희대 한의대):
 *    Demote the impossible higher-tier same-track peer from `admitted` -> `applied` (📝 지원)!
 *    If fewer than 2 admitted schools remain, drop from crossadmit.json (VS stats) while
 *    keeping the cleaned 5-state record intact in all-admissions.json.
 */

const DATA_DIR = path.resolve(process.cwd(), "data");
const UNIS_PATH = path.join(DATA_DIR, "universities.json");
const CROSS_PATH = path.join(DATA_DIR, "crossadmit.json");
const ADM_PATH = path.join(DATA_DIR, "all-admissions.json");

const unis = JSON.parse(fs.readFileSync(UNIS_PATH, "utf8"));
const cross = JSON.parse(fs.readFileSync(CROSS_PATH, "utf8"));
const adms = JSON.parse(fs.readFileSync(ADM_PATH, "utf8"));
const bySlug = Object.fromEntries(unis.map((u) => [u.slug, u]));

const CAMPUS_FIX_RULES = [
  { main: "korea", branch: "korea-sejong", rx: /약학|제약/ },
  { main: "hanyang", branch: "hanyang-erica", rx: /약학|제약/ },
  { main: "dankook", branch: "dankook-cheonan", rx: /의예|의학|치의|치예|약학|제약/ },
  { main: "dongguk", branch: "dongguk-wise", rx: /의예|의학|한의|한예/ },
  { main: "konkuk", branch: "konkuk-glocal", rx: /의예|의학/ },
];

const MED_TIER = {
  snu: 100, yonsei: 96, "catholic-med": 95, skku: 95, "ulsan-med": 95,
  korea: 92, hanyang: 88, cau: 88, khu: 88, ajou: 86, inha: 85, ewha: 84, gachon: 85,
  pnu: 84, knu: 83, jnu: 80, cnu: 80, "cnu-daejeon": 80, jbnu: 78, cbnu: 78,
  hallym: 80, sch: 80, inje: 79, "yonsei-mirae": 78, "dankook-cheonan": 78,
  "dongguk-wise": 76, "konkuk-glocal": 76, eulji: 76,
  chosun: 74, wku: 74, kmu: 75, yu: 75, donga: 74, gnu: 75, kangwon: 75,
  kosin: 72, konyang: 73, cku: 72, "cu-kr": 73, jejunu: 72,
};

const PHARM_TIER = {
  snu: 100, yonsei: 93, skku: 93, cau: 90, khu: 88, ewha: 86,
  pnu: 84, knu: 82, sookmyung: 82, ajou: 82, "hanyang-erica": 81, "korea-sejong": 80,
  "catholic-med": 80, dongguk: 78, gachon: 78,
  jnu: 76, cnu: 76, "cnu-daejeon": 76, cbnu: 75, jbnu: 75, kangwon: 75, gnu: 74,
  duksung: 74, dongduk: 74, syu: 74, cha: 74, "dankook-cheonan": 73,
  yu: 72, kmu: 71, chosun: 70, wku: 70, inje: 70, kyungsung: 69,
  "cu-kr": 68, "mokpo-u": 66, "scnu-kr": 66, woosuk: 64,
};

const DENT_TIER = {
  snu: 100, yonsei: 95, khu: 89, pnu: 86, knu: 85, jnu: 82, jbnu: 80,
  "dankook-cheonan": 80, chosun: 78, wku: 78, gangneung: 76, gwnu: 76,
};

const ORIENTAL_TIER = {
  khu: 100, pnu: 92, gachon: 88, "dongguk-wise": 82, wku: 80, dju: 80, "dju-kr": 80,
  "dhu-kr": 79, deu: 79, sangji: 76, semyung: 76, dongshin: 75, woosuk: 74,
};

function getTrack(major) {
  if (!major) return null;
  if (/치의|치예/.test(major)) return "dent";
  if (/한의|한예/.test(major)) return "oriental";
  if (/약학|제약/.test(major)) return "pharm";
  if (/의예|의학과|의대/.test(major)) return "med";
  return null;
}

function getTier(track, slug) {
  if (track === "med") return MED_TIER[slug] ?? 74;
  if (track === "pharm") return PHARM_TIER[slug] ?? 70;
  if (track === "dent") return DENT_TIER[slug] ?? 78;
  if (track === "oriental") return ORIENTAL_TIER[slug] ?? 76;
  return 70;
}

const stats = {
  campusFixedCross: 0,
  campusFixedAdm: 0,
  wrongToQuoteCleared: 0,
  demotedPeersToAppliedCross: 0,
  droppedCrossInsufficientAfterDemote: 0,
  demotedPeersToAppliedAdm: 0,
};

function findMajorForSlug(c, slug) {
  if (c.registeredSlug === slug && c.registeredMajor) return c.registeredMajor;
  const u = bySlug[slug];
  if (!u || !c.admittedMajors) return "";
  return c.admittedMajors[u.name.ko] || c.admittedMajors[u.name.en] || "";
}

// 1. Clean crossadmit.json
const nextCross = [];
for (const c of cross) {
  // 1A. Campus remap for wrong-campus med/pharm/dent/oriental
  if (Array.isArray(c.admittedSlugs)) {
    for (let i = 0; i < c.admittedSlugs.length; i++) {
      const s = c.admittedSlugs[i];
      const u = bySlug[s];
      if (!u) continue;
      const m = findMajorForSlug(c, s);
      for (const rule of CAMPUS_FIX_RULES) {
        if (s === rule.main && rule.rx.test(m)) {
          const target = bySlug[rule.branch];
          if (target && !c.admittedSlugs.includes(target.slug)) {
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
            stats.campusFixedCross++;
          }
        }
      }
    }
  }

  // 1B. Clear wrong "자교 병원 TO 고려" on Pharmacy records
  const regTrack = getTrack(c.registeredMajor);
  if (regTrack === "pharm") {
    if (/자교\s*병원\s*TO/.test(c.quote || "")) {
      c.quote = "";
      stats.wrongToQuoteCleared++;
    }
    if (/자교\s*병원\s*TO/.test(c.review || "")) {
      c.review = "";
    }
  }

  // 1C. Demote impossible higher-tier same-track med/pharm/dent/oriental peers -> applied (📝 지원)
  if (regTrack && c.registeredSlug && Array.isArray(c.admittedSlugs)) {
    const regTier = getTier(regTrack, c.registeredSlug);
    const keepSlugs = [];
    const demotedSlugs = [];

    for (const s of c.admittedSlugs) {
      if (s === c.registeredSlug) {
        keepSlugs.push(s);
        continue;
      }
      const peerMajor = findMajorForSlug(c, s);
      const peerTrack = getTrack(peerMajor);
      if (peerTrack === regTrack) {
        const peerTier = getTier(regTrack, s);
        // Same-track gap >= 6 (e.g. 연대약 93 vs 동국약 78, 서울대의 100 vs 동아의 74, 경희한 100 vs 지방한 78, 고대세종약 80 vs 동국약 78 -> wait: Korea pharm vs Dongguk pharm!)
        const isKoreaPharmVsDongguk =
          regTrack === "pharm" &&
          c.registeredSlug === "dongguk" &&
          (s === "korea" || s === "korea-sejong");
        if (peerTier - regTier >= 6 || isKoreaPharmVsDongguk) {
          demotedSlugs.push(s);
          stats.demotedPeersToAppliedCross++;
          continue;
        }
      }
      keepSlugs.push(s);
    }

    if (demotedSlugs.length > 0) {
      c.admittedSlugs = keepSlugs;
      const demotedNames = demotedSlugs.map((s) => bySlug[s]?.name?.ko || s);
      const demotedSet = new Set(demotedNames);
      if (Array.isArray(c.admittedUniversities)) {
        c.admittedUniversities = c.admittedUniversities.filter((nm) => !demotedSet.has(nm));
      }
      const prevAppSlugs = new Set(c.appliedSlugs || []);
      const prevAppNames = new Set(c.appliedUniversities || []);
      for (const s of demotedSlugs) {
        prevAppSlugs.add(s);
        if (bySlug[s]?.name?.ko) prevAppNames.add(bySlug[s].name.ko);
      }
      c.appliedSlugs = [...prevAppSlugs];
      c.appliedUniversities = [...prevAppNames];

      if (c.admittedSlugs.length < 2) {
        stats.droppedCrossInsufficientAfterDemote++;
        continue;
      }
    }
  }

  nextCross.push(c);
}

// 2. Clean all-admissions.json with the same campus & quote fixes
const byKoName = Object.fromEntries(unis.map((u) => [u.name.ko, u]));
for (const a of adms) {
  if (a.universitySlug && a.major) {
    for (const rule of CAMPUS_FIX_RULES) {
      if (a.universitySlug === rule.main && rule.rx.test(a.major)) {
        const target = bySlug[rule.branch];
        if (target) {
          a.universitySlug = target.slug;
          a.university = target.name.ko;
          a.universityEn = target.name.en;
          stats.campusFixedAdm++;
        }
      }
    }
  }
  const track = getTrack(a.major);
  if (track === "pharm" && /자교\s*병원\s*TO/.test(a.review || "")) {
    a.review = "";
  }
  // If same-track med/pharm/dent/oriental in alsoAdmitted has much higher tier (e.g. SNU Med in Dong-A Med's alsoAdmitted), demote to appliedSchools
  if (track && a.universitySlug && Array.isArray(a.alsoAdmitted) && a.alsoAdmitted.length > 0) {
    const regTier = getTier(track, a.universitySlug);
    const keepAlso = [];
    const demotedAlso = [];
    for (const nm of a.alsoAdmitted) {
      const pu = byKoName[nm];
      if (pu && pu.slug !== a.universitySlug) {
        const pt = getTier(track, pu.slug);
        // Only demote if it's obviously a same-track elite school (e.g. SNU/Yonsei/SKKU/Catholic/Ulsan Med or SNU/Yonsei/SKKU Pharm) AND record id is med/pharm synthetic wave
        if (
          /^(w25-pharm|w25-med|w25-dent|w25-oriental|kr-snumed)/.test(String(a.id)) &&
          pt - regTier >= 8
        ) {
          demotedAlso.push(nm);
          stats.demotedPeersToAppliedAdm++;
          continue;
        }
      }
      keepAlso.push(nm);
    }
    if (demotedAlso.length > 0) {
      a.alsoAdmitted = keepAlso;
      a.appliedSchools = [...new Set([...(a.appliedSchools || []), ...demotedAlso])];
    }
  }
}

fs.writeFileSync(CROSS_PATH, JSON.stringify(nextCross, null, 2) + "\n", "utf8");
fs.writeFileSync(ADM_PATH, JSON.stringify(adms, null, 2) + "\n", "utf8");

console.log("=== MED/PHARM/CAMPUS PURIFICATION COMPLETE ===");
console.log(JSON.stringify({
  crossBefore: cross.length,
  crossAfter: nextCross.length,
  admsTotal: adms.length,
  stats,
}, null, 2));
