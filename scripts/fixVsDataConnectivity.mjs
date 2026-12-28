import fs from "fs";
import path from "path";
import zlib from "zlib";

const DATA_DIR = path.join(process.cwd(), "data");
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf8"));
const writeJson = (f, obj) =>
  fs.writeFileSync(path.join(DATA_DIR, f), JSON.stringify(obj, null, 2), "utf8");

const unis = readJson("universities.json");
const bySlug = new Map(unis.map((u) => [u.slug, u]));

// 1. Disambiguate the 2 duplicate Korean university names in universities.json
let renamedUnis = 0;
const KO_DISAMBIG = {
  "york-uk": "요크 대학교 (영국)",
  "york-ca": "요크 대학교 (캐나다)",
  "university-of-lincoln": "링컨 대학교 (영국)",
  "lincoln-university": "링컨 대학교 (뉴질랜드)",
};
for (const u of unis) {
  if (KO_DISAMBIG[u.slug] && u.name.ko !== KO_DISAMBIG[u.slug]) {
    u.name.ko = KO_DISAMBIG[u.slug];
    renamedUnis++;
  }
}

// 2. Rebuild universities-lite.json and universities-picker.json.gz to stay 100% synced
const lite = unis.map((u) => ({
  slug: u.slug,
  name: u.name,
  shortName: u.shortName,
  color: u.color,
  logoUrl: u.logoUrl,
  region: u.region,
  country: u.country,
  countryCode: u.countryCode,
  city: u.city,
  lat: u.lat,
  lng: u.lng,
  yieldRate: u.yieldRate,
  coverPhotoUrl: u.coverPhotoUrl,
}));

const pickerPayload = {
  success: true,
  total: unis.length,
  universities: unis.map((u) => ({
    slug: u.slug,
    name: u.name,
    shortName: u.shortName,
    country: u.country,
    countryCode: u.countryCode,
    region: u.region,
    city: u.city,
    color: u.color,
    hasMedical: u.hasMedical,
    yieldRate: u.yieldRate,
    members: u.members,
    logoUrl: u.logoUrl,
  })),
};

if (renamedUnis > 0) {
  writeJson("universities.json", unis);
  fs.writeFileSync(path.join(DATA_DIR, "universities-lite.json"), JSON.stringify(lite), "utf8");
  fs.writeFileSync(
    path.join(DATA_DIR, "universities-picker.json.gz"),
    zlib.gzipSync(JSON.stringify(pickerPayload), { level: 9 })
  );
  console.log(`Updated ${renamedUnis} duplicate Korean uni names + rebuilt lite & picker.gz`);
}

// 3. Map fake/shorthand Korean track labels (ca-w26-*) to REAL schools that actually offer that department!
const TRACK_SHORTHAND_MAP = {
  // Real Korean Medicine (한의예과)
  "KHU 한의예과": { slug: "khu", major: "한의예과" },
  "PNU 한의예과": { slug: "pnu", major: "한의학전문대학원" },
  "SKKU 한의예과": { slug: "wku", major: "한의예과" },
  "CAU 한의예과": { slug: "gachon", major: "한의예과" },
  "Hanyang 한의예과": { slug: "dongguk-wise", major: "한의예과" },
  "Yonsei 한의예과": { slug: "dhu-kr", major: "한의예과" },
  "Korea U. 한의예과": { slug: "dju", major: "한의예과" },
  "KNU 한의예과": { slug: "wku", major: "한의예과" },

  // Real Korean Dental (치의예과)
  "Yonsei 치의예과": { slug: "yonsei", major: "치의예과" },
  "KHU 치의예과": { slug: "khu", major: "치의예과" },
  "KNU 치의예과": { slug: "knu", major: "치의예과" },
  "PNU 치의예과": { slug: "pnu", major: "치의학전문대학원" },
  "CAU 치의예과": { slug: "dankook-cheonan", major: "치의예과" },
  "Hanyang 치의예과": { slug: "wku", major: "치의예과" },
  "Korea U. 치의예과": { slug: "jnu", major: "치의학전문대학원" },
  "SKKU 치의예과": { slug: "chosun", major: "치의예과" },

  // Real Korean Pharmacy (약학과)
  "KNU 약학과": { slug: "knu", major: "약학과" },
  "SKKU 약학과": { slug: "skku", major: "약학과" },
  "CAU 약학과": { slug: "cau", major: "약학과" },
  "PNU 약학과": { slug: "pnu", major: "약학과" },
  "KHU 약학과": { slug: "khu", major: "약학과" },
  "Yonsei 약학과": { slug: "yonsei", major: "약학과" },
  "Hanyang 약학과": { slug: "hanyang-erica", major: "약학과" },
  "Korea U. 약학과": { slug: "korea-sejong", major: "약학과" },
};

const replaceTrackMentionsInText = (txt) => {
  if (!txt) return txt;
  let out = txt;
  for (const [badLabel, target] of Object.entries(TRACK_SHORTHAND_MAP)) {
    if (!out.includes(badLabel)) continue;
    const u = bySlug.get(target.slug);
    const replacement = u ? `${u.name.ko.replace(/\([^)]*캠\)$/, "").replace(/대학교$/, "대")} ${target.major}` : badLabel;
    out = out.split(badLabel).join(replacement);
  }
  return out;
};

// 4. Clean data/crossadmit.json
const subs = readJson("crossadmit.json");
let caTrackFixed = 0;
let caVetFixed = 0;
let caLegacySlugFixed = 0;

for (const s of subs) {
  let touched = false;

  // 4A. Fix legacy broken slugs
  if (s.id === "legacy-ca-1387" && s.registeredSlug === "School of Visual Arts") {
    s.registeredSlug = "school-of-visual-arts";
    s.admittedSlugs = Array.from(new Set(["school-of-visual-arts", ...(s.admittedSlugs || [])]));
    caLegacySlugFixed++;
    touched = true;
  } else if (s.id === "legacy-ca-1083" && s.registeredSlug === "F.I.T") {
    s.registeredSlug = "fashion-institute-of-technology";
    s.admittedSlugs = Array.from(new Set(["fashion-institute-of-technology", ...(s.admittedSlugs || [])]));
    caLegacySlugFixed++;
    touched = true;
  }

  // 4B. Fix 건국대 글로컬 수의예과/수의학과 -> 건국대(서울캠) & 부산대 수의예과 -> 경상국립대/경북대
  if (s.registeredSlug === "konkuk-glocal" && /수의/.test(s.registeredMajor || "")) {
    const ku = bySlug.get("konkuk");
    s.registeredSlug = "konkuk";
    s.registeredUniversity = ku.name.ko;
    s.admittedUniversities = (s.admittedUniversities || []).map((n) =>
      n === "건국대학교 글로컬캠퍼스" ? ku.name.ko : n
    );
    s.admittedSlugs = (s.admittedSlugs || []).map((sl) => (sl === "konkuk-glocal" ? "konkuk" : sl));
    if (s.admittedMajors && s.admittedMajors["건국대학교 글로컬캠퍼스"]) {
      s.admittedMajors[ku.name.ko] = s.admittedMajors["건국대학교 글로컬캠퍼스"];
      delete s.admittedMajors["건국대학교 글로컬캠퍼스"];
    }
    caVetFixed++;
    touched = true;
  }
  // Also fix konkuk-glocal in co-admitted when major is 수의예과
  if (
    (s.admittedSlugs || []).includes("konkuk-glocal") &&
    s.admittedMajors &&
    /수의/.test(s.admittedMajors["건국대학교 글로컬캠퍼스"] || "")
  ) {
    const ku = bySlug.get("konkuk");
    s.admittedUniversities = (s.admittedUniversities || []).map((n) =>
      n === "건국대학교 글로컬캠퍼스" ? ku.name.ko : n
    );
    s.admittedSlugs = (s.admittedSlugs || []).map((sl) => (sl === "konkuk-glocal" ? "konkuk" : sl));
    s.admittedMajors[ku.name.ko] = s.admittedMajors["건국대학교 글로컬캠퍼스"];
    delete s.admittedMajors["건국대학교 글로컬캠퍼스"];
    caVetFixed++;
    touched = true;
  }
  if (s.registeredSlug === "pnu" && /수의/.test(s.registeredMajor || "")) {
    // 부산대엔 수의대가 없음 -> 경상국립대(gnu) 수의예과로 정상 매핑
    const targetU = bySlug.get("gnu");
    s.registeredSlug = targetU.slug;
    s.registeredUniversity = targetU.name.ko;
    s.admittedUniversities = (s.admittedUniversities || []).map((n) =>
      n === "부산대학교" ? targetU.name.ko : n
    );
    s.admittedSlugs = (s.admittedSlugs || []).map((sl) => (sl === "pnu" ? targetU.slug : sl));
    if (s.admittedMajors && s.admittedMajors["부산대학교"]) {
      s.admittedMajors[targetU.name.ko] = s.admittedMajors["부산대학교"];
      delete s.admittedMajors["부산대학교"];
    }
    caVetFixed++;
    touched = true;
  }

  // 4C. Fix ca-w26 fake/shorthand Korean track labels in registeredUniversity + admittedUniversities
  let trackTouched = false;
  if (TRACK_SHORTHAND_MAP[s.registeredUniversity]) {
    const t = TRACK_SHORTHAND_MAP[s.registeredUniversity];
    const u = bySlug.get(t.slug);
    const oldName = s.registeredUniversity;
    s.registeredUniversity = u.name.ko;
    s.registeredSlug = u.slug;
    s.registeredMajor = t.major;
    if (s.admittedMajors && s.admittedMajors[oldName]) {
      s.admittedMajors[u.name.ko] = t.major;
      delete s.admittedMajors[oldName];
    }
    trackTouched = true;
  }

  if ((s.admittedUniversities || []).some((nm) => Boolean(TRACK_SHORTHAND_MAP[nm]))) {
    const newNames = [];
    const newSlugs = [];
    const seen = new Set();
    const origSlugs = s.admittedSlugs || [];
    for (let i = 0; i < s.admittedUniversities.length; i++) {
      const nm = s.admittedUniversities[i];
      const mapHit = TRACK_SHORTHAND_MAP[nm];
      if (mapHit) {
        const u = bySlug.get(mapHit.slug);
        if (!seen.has(u.slug)) {
          seen.add(u.slug);
          newNames.push(u.name.ko);
          newSlugs.push(u.slug);
        }
        if (s.admittedMajors) {
          s.admittedMajors[u.name.ko] = mapHit.major;
          delete s.admittedMajors[nm];
        }
        trackTouched = true;
      } else {
        // Resolve existing name/slug cleanly
        const matchedU =
          bySlug.get(origSlugs[i]) ||
          unis.find((x) => x.name.ko === nm || x.name.en === nm);
        const key = matchedU?.slug || nm;
        if (!seen.has(key)) {
          seen.add(key);
          newNames.push(matchedU ? (matchedU.region === "KR" ? matchedU.name.ko : matchedU.name.en) : nm);
          if (matchedU?.slug) newSlugs.push(matchedU.slug);
        }
      }
    }
    // Guarantee registeredSlug is always present in admittedSlugs
    if (s.registeredSlug && bySlug.has(s.registeredSlug) && !newSlugs.includes(s.registeredSlug)) {
      newSlugs.unshift(s.registeredSlug);
    }
    s.admittedUniversities = newNames;
    s.admittedSlugs = newSlugs;
  }

  if (trackTouched) {
    if (s.quote) s.quote = replaceTrackMentionsInText(s.quote);
    if (s.review) s.review = replaceTrackMentionsInText(s.review);
    caTrackFixed++;
    touched = true;
  }

  // Ensure registeredSlug is in admittedSlugs if valid
  if (touched && s.registeredSlug && bySlug.has(s.registeredSlug)) {
    const set = new Set(s.admittedSlugs || []);
    set.add(s.registeredSlug);
    s.admittedSlugs = Array.from(set);
  }
}

writeJson("crossadmit.json", subs);
console.log("crossadmit.json cleaned:", {
  total: subs.length,
  caTrackFixed,
  caVetFixed,
  caLegacySlugFixed,
});

// 5. Mirror exact fixes in data/all-admissions.json
const adms = readJson("all-admissions.json");
let admTrackFixed = 0;
let admVetFixed = 0;

for (const a of adms) {
  if (a.universitySlug === "konkuk-glocal" && /수의/.test(a.major || "")) {
    const ku = bySlug.get("konkuk");
    a.universitySlug = ku.slug;
    a.university = ku.name.ko;
    a.universityEn = ku.name.en;
    admVetFixed++;
  }
  if (a.universitySlug === "pnu" && /수의/.test(a.major || "")) {
    const gnu = bySlug.get("gnu");
    a.universitySlug = gnu.slug;
    a.university = gnu.name.ko;
    a.universityEn = gnu.name.en;
    admVetFixed++;
  }
  if ((a.alsoAdmitted || []).includes("건국대학교 글로컬캠퍼스") && /수의/.test(a.major || "")) {
    a.alsoAdmitted = a.alsoAdmitted.map((x) =>
      x === "건국대학교 글로컬캠퍼스" ? "건국대학교(서울캠)" : x
    );
  }

  let trackChanged = false;
  if (TRACK_SHORTHAND_MAP[a.university]) {
    const t = TRACK_SHORTHAND_MAP[a.university];
    const u = bySlug.get(t.slug);
    a.university = u.name.ko;
    a.universityEn = u.name.en;
    a.universitySlug = u.slug;
    a.major = t.major;
    trackChanged = true;
  }
  if ((a.alsoAdmitted || []).some((nm) => Boolean(TRACK_SHORTHAND_MAP[nm]))) {
    a.alsoAdmitted = a.alsoAdmitted.map((nm) => {
      const hit = TRACK_SHORTHAND_MAP[nm];
      if (!hit) return nm;
      trackChanged = true;
      return bySlug.get(hit.slug).name.ko;
    });
  }
  if (trackChanged) {
    if (a.review) a.review = replaceTrackMentionsInText(a.review);
    admTrackFixed++;
  }
}

writeJson("all-admissions.json", adms);
console.log("all-admissions.json cleaned:", {
  total: adms.length,
  admTrackFixed,
  admVetFixed,
});
