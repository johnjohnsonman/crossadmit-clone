import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const unis = JSON.parse(fs.readFileSync(path.join(ROOT, "data/universities-lite.json"), "utf8"));
const legacyRecords = JSON.parse(fs.readFileSync(path.join(ROOT, "data/legacy-records.json"), "utf8"));
const admPath = path.join(ROOT, "data/all-admissions.json");
const caPath = path.join(ROOT, "data/crossadmit.json");

const adm = JSON.parse(fs.readFileSync(admPath, "utf8"));
const ca = JSON.parse(fs.readFileSync(caPath, "utf8"));

const EXTRA_ALIASES = {
  snu: ["서울대", "설대", "snu", "seoul national"],
  yonsei: ["연세대", "연대", "yonsei"],
  korea: ["고려대", "고대", "korea univ", "korea university"],
  skku: ["성균관대", "성균관", "성대", "skku", "성균"],
  hanyang: ["한양대", "한대", "hanyang", "hyu"],
  sogang: ["서강대", "서강", "sogang"],
  cau: ["중앙대", "중대", "cau", "chung-ang"],
  khu: ["경희대", "경희", "khu", "kyung hee"],
  hufs: ["한국외대", "외대", "hufs"],
  uos: ["서울시립대", "시립대", "uos"],
  konkuk: ["건국대", "건대", "konkuk"],
  dongguk: ["동국대", "동대", "dongguk"],
  hongik: ["홍익대", "홍대", "hongik"],
  ewha: ["이화여대", "이대", "ewha"],
  sookmyung: ["숙명여대", "숙대", "sookmyung"],
  kookmin: ["국민대", "kookmin"],
  soongsil: ["숭실대", "숭대", "soongsil"],
  sejong: ["세종대", "sejong"],
  dankook: ["단국대", "단대", "dankook"],
  inha: ["인하대", "인하", "inha"],
  ajou: ["아주대", "아주", "ajou"],
  kaist: ["카이스트", "kaist"],
  postech: ["포스텍", "포항공대", "포공", "postech"],
  gist: ["지스트", "gist"],
  dgist: ["디지스트", "dgist"],
  unist: ["유니스트", "unist"],
  knu: ["경북대", "knu"],
  pnu: ["부산대", "pnu"],
  cnu: ["충남대", "cnu"],
  jnu: ["전남대", "jnu"],
  cbnu: ["충북대", "cbnu"],
  jbnu: ["전북대", "jbnu"],
  "uc-berkeley": ["uc berkeley", "berkeley", "ucb", "버클리"],
  ucla: ["ucla"],
  ucsd: ["ucsd", "uc san diego"],
  ucsb: ["ucsb", "uc santa barbara"],
  uci: ["uci", "uc irvine"],
  "uc-davis": ["ucd", "uc davis"],
  ucr: ["ucr", "uc riverside"],
  ucsc: ["ucsc", "uc santa cruz"],
  usc: ["usc", "southern california"],
  nyu: ["nyu", "new york university"],
  mit: ["mit"],
  harvard: ["harvard", "하버드"],
  stanford: ["stanford", "스탠포드"],
  yale: ["yale", "예일"],
  princeton: ["princeton", "프린스턴"],
  columbia: ["columbia", "컬럼비아"],
  upenn: ["upenn", "penn", "wharton", "유펜"],
  cornell: ["cornell", "코넬"],
  brown: ["brown", "브라운"],
  dartmouth: ["dartmouth", "다트머스"],
  uchicago: ["uchicago", "chicago", "시카고"],
  duke: ["duke", "듀크"],
  northwestern: ["northwestern", "노스웨스턴"],
  jhu: ["jhu", "johns hopkins", "hopkins"],
  cmu: ["cmu", "carnegie mellon"],
  vanderbilt: ["vanderbilt", "vandy", "밴더빌트"],
  rice: ["rice", "라이스"],
  washu: ["washu", "wustl"],
  umich: ["umich", "michigan", "미시간"],
  uva: ["uva", "virginia"],
  unc: ["unc", "chapel hill"],
  "ut-austin": ["ut austin", "utaustin"],
  "georgia-tech": ["georgia tech", "gatech", "gt"],
  uiuc: ["uiuc", "illinois"],
  northeastern: ["northeastern", "neu"],
  "boston-univ": ["boston university", "boston univ", "bu"],
  "boston-college": ["boston college", "bc"],
  "notre-dame": ["notre dame"],
  georgetown: ["georgetown", "gtown"],
  emory: ["emory"],
  tufts: ["tufts"],
  tulane: ["tulane"],
  fordham: ["fordham"],
  lehigh: ["lehigh"],
  warwick: ["warwick"],
  juilliard: ["juilliard", "the juilliard school"],
  oxford: ["oxford", "옥스퍼드"],
  cambridge: ["cambridge", "케임브리지"],
  imperial: ["imperial", "임페리얼"],
  ucl: ["ucl"],
  lse: ["lse"],
  utoronto: ["uoft", "utoronto", "toronto"],
  waterloo: ["waterloo"],
  mcgill: ["mcgill"],
  ubc: ["ubc"],
};

const BRANCH_REMAP = {
  "한양대학교(ERICA)": { name: "한양대학교 ERICA", slug: "hanyang-erica", conflatedWith: "hanyang" },
  "고려대학교(세종캠)": { name: "고려대학교 세종캠퍼스", slug: "korea-sejong", conflatedWith: "korea" },
  "연세대학교(미래캠)": { name: "연세대학교 미래캠퍼스", slug: "yonsei-mirae", conflatedWith: "yonsei" },
  "연세대학교(원주캠)": { name: "연세대학교 미래캠퍼스", slug: "yonsei-mirae", conflatedWith: "yonsei" },
  "동국대학교(경주캠)": { name: "동국대학교 WISE캠퍼스", slug: "dongguk-wise", conflatedWith: "dongguk" },
  "건국대학교(글로컬캠)": { name: "건국대학교 글로컬캠퍼스", slug: "konkuk-glocal", conflatedWith: "konkuk" },
  "홍익대학교(세종캠)": { name: "홍익대학교(세종캠)", slug: "hongik-sejong", conflatedWith: "hongik" },
};

const uniBySlug = new Map();
const uniByName = new Map();
for (const u of unis) {
  uniBySlug.set(u.slug.toLowerCase(), u);
  uniByName.set(u.name.ko.toLowerCase(), u);
  uniByName.set(u.name.en.toLowerCase(), u);
  uniByName.set(u.shortName.toLowerCase(), u);
  const stripped = u.name.ko.replace(/\([^)]*캠\)$/, "").trim().toLowerCase();
  if (stripped && !uniByName.has(stripped)) uniByName.set(stripped, u);
  const noUniv = stripped.replace(/대학교$/, "대").trim();
  if (noUniv && noUniv.length >= 2 && !uniByName.has(noUniv)) uniByName.set(noUniv, u);
}

function resolveUni(nameOrSlug) {
  if (!nameOrSlug) return null;
  const raw = String(nameOrSlug).trim();
  if (BRANCH_REMAP[raw]) return uniBySlug.get(BRANCH_REMAP[raw].slug) || null;
  const k = raw.toLowerCase();
  return uniBySlug.get(k) || uniByName.get(k) || uniByName.get(k.replace(/\([^)]*캠\)$/, "").trim()) || null;
}

function canonicalKey(nameOrSlug) {
  const u = resolveUni(nameOrSlug);
  return u ? u.slug.toLowerCase() : String(nameOrSlug || "").trim().toLowerCase();
}

function getAliasesForSchool(nameOrSlug) {
  const u = resolveUni(nameOrSlug);
  const set = new Set();
  if (u) {
    const koBase = u.name.ko.replace(/\([^)]*캠\)$/, "").trim();
    if (koBase.length >= 2) set.add(koBase.toLowerCase());
    const koShort = koBase.replace(/대학교$/, "대");
    if (koShort.length >= 2) set.add(koShort.toLowerCase());
    if (u.name.en.length >= 3) set.add(u.name.en.toLowerCase());
    if (u.shortName.length >= 2 && u.shortName.toLowerCase() !== "u") set.add(u.shortName.toLowerCase());
    const extra = EXTRA_ALIASES[u.slug.toLowerCase()];
    if (extra) for (const a of extra) set.add(a.toLowerCase());
  } else if (nameOrSlug) {
    const raw = String(nameOrSlug).trim().toLowerCase();
    if (raw.length >= 2) set.add(raw);
    const noUniv = raw.replace(/\([^)]*캠\)$/, "").replace(/대학교$/, "대").trim();
    if (noUniv.length >= 2) set.add(noUniv);
  }
  return Array.from(set).filter((a) => a.length >= 2);
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildAliasRegex(alias) {
  const esc = escapeRe(alias);
  if (/^[a-z0-9 .-]+$/i.test(alias)) {
    return new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])`, "gi");
  }
  return new RegExp(esc, "gi");
}

function classifySchoolInText(schoolNameOrSlug, fullText) {
  if (!fullText || fullText.length < 4) return null;
  const aliases = getAliasesForSchool(schoolNameOrSlug);
  if (aliases.length === 0) return null;
  const textLower = fullText.toLowerCase();
  const matchedAliases = aliases.filter((a) => textLower.includes(a));
  if (matchedAliases.length === 0) return null;

  // 1. English Structured Blocks (Accepted: ... / Waitlisted: ... / Rejected: ...)
  const sectionPattern = /\b(accept(?:ed|ances?)?|admit(?:ted|s)?|got\s+in(?:to)?|waitlist(?:ed|s)?|wl|defer(?:red|rals?)?|reject(?:ed|ions?)?|denied)\s*[:\-–—]/gi;
  const headers = [];
  let hm;
  while ((hm = sectionPattern.exec(fullText)) !== null) {
    const word = hm[1].toLowerCase();
    let kind = "ADMIT";
    if (/reject|denied/.test(word)) kind = "REJECT";
    else if (/waitlist|^wl$|defer/.test(word)) kind = "WAITLIST";
    headers.push({ kind, start: hm.index, contentStart: hm.index + hm[0].length });
  }
  if (headers.length >= 1) {
    let inAdmit = false;
    let inWaitlist = false;
    let inReject = false;
    for (let i = 0; i < headers.length; i++) {
      const h = headers[i];
      const nextStart = i + 1 < headers.length ? headers[i + 1].start : fullText.length;
      let seg = fullText.slice(h.contentStart, Math.min(nextStart, h.contentStart + 500));
      const dblNl = seg.indexOf("\n\n");
      if (dblNl > 0) seg = seg.slice(0, dblNl);
      for (const a of matchedAliases) {
        if (buildAliasRegex(a).test(seg)) {
          if (h.kind === "ADMIT") inAdmit = true;
          else if (h.kind === "WAITLIST") inWaitlist = true;
          else if (h.kind === "REJECT") inReject = true;
        }
      }
    }
    if (!inAdmit) {
      if (inReject) return "REJECTED";
      if (inWaitlist) return "WAITLISTED";
    }
  }

  // 2. Korean Local Window
  const koPosRe = /(최초합|추합|추가합격|전화추합|합격|붙었|붙음|붙고|붙어|등록|입학|최합)/;
  const koRejRe = /(불합격|불합|탈락|광탈|떨어졌|떨어짐|떨어지|1차탈|서류탈|면접탈|논술탈|최저탈|최종불|추합불|결시|미응시|낙방)/;
  const koWlRe = /(예비\s*\d+|예비번호|예비\s*받|대기\s*\d+)/;
  const koNegContextGuard = /(떨어질\s*것\s*같|떨어진다고\s*했|떨어지시\s*마|불합격할\s*줄|광탈할\s*줄|떨어질\s*줄|탈락할\s*줄)/;

  let koFoundAdmit = false;
  let koFoundRej = false;
  let koFoundWl = false;

  for (const a of matchedAliases) {
    if (/^[a-z0-9 .-]+$/i.test(a)) continue;
    const re = buildAliasRegex(a);
    let m;
    while ((m = re.exec(fullText)) !== null) {
      const after = fullText.slice(m.index + m[0].length, m.index + m[0].length + 48);
      const cutAt = after.search(/\n|[,/·|;()]|\s+(?:서울대|연세대|연대|고려대|고대|성균관대|성대|한양대|한대|서강대|중앙대|중대|경희대|외대|시립대|건국대|건대|동국대|홍익대|이화여대|숙명여대|카이스트|포스텍)/);
      const localAfter = cutAt > 0 ? after.slice(0, cutAt) : after;
      const before = fullText.slice(Math.max(0, m.index - 18), m.index);

      if (koNegContextGuard.test(localAfter)) continue;
      if (koPosRe.test(localAfter) && !/불합/.test(localAfter) && !/추합\s*불/.test(localAfter)) {
        koFoundAdmit = true;
      } else if (koRejRe.test(localAfter)) {
        koFoundRej = true;
      } else if (koWlRe.test(localAfter) && !koPosRe.test(localAfter)) {
        koFoundWl = true;
      } else if (/(불합격|불합|탈락|광탈)\s*[:：\-]?\s*$/.test(before)) {
        koFoundRej = true;
      }
    }
  }
  if (!koFoundAdmit) {
    if (koFoundRej) return "REJECTED";
    if (koFoundWl) return "WAITLISTED";
  }

  // 3. English Inline Phrases
  let enAdmit = false;
  let enRej = false;
  let enWl = false;
  for (const a of matchedAliases) {
    if (!/^[a-z0-9 .-]+$/i.test(a) || a.length < 3) continue;
    const esc = escapeRe(a);
    const posRe = new RegExp(`(?:accepted|admitted|got\\s+in(?:to)?|committed|enrolled|off\\s+(?:the\\s+)?waitlist)\\s+(?:to|at|into|for|by)?\\s*(?:[a-z, &]+\\s+){0,4}(?<![a-z0-9])${esc}(?![a-z0-9])`, "i");
    const posAfterRe = new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])\\s*(?:\\(|-|–|:|\\s)+(?:accepted|admitted|enrolled|committed|in!)`, "i");
    if (posRe.test(fullText) || posAfterRe.test(fullText)) {
      enAdmit = true;
      continue;
    }
    const rejBeforeRe = new RegExp(`(?:rejected|denied|didn'?t\\s+get\\s+in(?:to)?)\\s+(?:from|by|at|to)?\\s*(?:the\\s+)?(?<![a-z0-9])${esc}(?![a-z0-9])`, "i");
    const rejAfterRe = new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])\\s*(?:\\(|-|–|:)?\\s*(?:rejected|rejection|denied)\\b`, "i");
    const wlBeforeRe = new RegExp(`(?:waitlist(?:ed)?(?:\\s+offer)?|wl'?d|deferred)\\s+(?:at|from|by|to|for)?\\s*(?:the\\s+)?(?<![a-z0-9])${esc}(?![a-z0-9])`, "i");
    const wlAfterRe = new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])\\s*(?:\\(|-|–|:)?\\s*(?:waitlist(?:ed)?|wl|deferred)\\b`, "i");
    if (rejBeforeRe.test(fullText) || rejAfterRe.test(fullText)) enRej = true;
    if ((wlBeforeRe.test(fullText) || wlAfterRe.test(fullText)) && !/off\s+(?:the\\s+)?waitlist/i.test(fullText)) enWl = true;
  }
  if (!enAdmit) {
    if (enRej) return "REJECTED";
    if (enWl) return "WAITLISTED";
  }

  return null;
}

const legacyById = new Map(legacyRecords.map((r) => [String(r.legacyId), r]));

const stats = {
  admDupRejRemoved: 0,
  admDupWlRemoved: 0,
  admTextMovedRej: 0,
  admTextMovedWl: 0,
  admLegacyRejMoved: 0,
  admLegacyAppRemoved: 0,
  admBranchFixed: 0,
  caDupRejRemoved: 0,
  caDupWlRemoved: 0,
  caTextMovedRej: 0,
  caTextMovedWl: 0,
  caLegacyRejMoved: 0,
  caLegacyAppRemoved: 0,
  caBranchFixed: 0,
  caSyncedFromAdm: 0,
};

function addUniqueByKey(arr, value) {
  const k = canonicalKey(value);
  if (!arr.some((x) => canonicalKey(x) === k)) arr.push(value);
}

// Track cleanups made on all-admissions so bridge-* in crossadmit can mirror them
const admMovedById = new Map(); // id -> { rejKeys: Set, wlKeys: Set, removedKeys: Set }

// === PASS 1: Clean data/all-admissions.json ===
for (const r of adm) {
  const also = Array.isArray(r.alsoAdmitted) ? [...r.alsoAdmitted] : [];
  const rj = Array.isArray(r.rejectedSchools) ? [...r.rejectedSchools] : [];
  const wl = Array.isArray(r.waitlistedSchools) ? [...r.waitlistedSchools] : [];
  const primaryKey = canonicalKey(r.universitySlug || r.university);

  const rjKeys = new Set(rj.map(canonicalKey));
  const wlKeys = new Set(wl.map(canonicalKey));
  const movedRej = new Set();
  const movedWl = new Set();
  const removedOnly = new Set();

  // Layer 1: Legacy ground-truth status & branch campus fix
  const legMatch = String(r.id || "").match(/^legacy-adm-(\d+)$/);
  if (legMatch && legacyById.has(legMatch[1])) {
    const lr = legacyById.get(legMatch[1]);
    const legRejKeys = new Set();
    const legAppKeys = new Set();
    const legAdmitKeys = new Set();
    const legBranches = [];
    for (const sc of lr.schools || []) {
      const br = BRANCH_REMAP[sc.name];
      if (br) legBranches.push({ ...br, status: sc.status });
      const sk = canonicalKey(sc.name);
      if (sc.status === "등록" || sc.status === "합격" || sc.status === "졸업") legAdmitKeys.add(sk);
      else if (sc.status === "불합격") legRejKeys.add(sk);
      else if (sc.status === "지원") legAppKeys.add(sk);
    }

    // Fix branch campus conflation inside alsoAdmitted (e.g. 한양대학교(ERICA) wrongly stored as 한양대학교)
    for (const br of legBranches) {
      if (br.status !== "등록" && br.status !== "합격" && br.status !== "졸업") continue;
      if (legAdmitKeys.has(br.conflatedWith)) continue; // genuinely also admitted to Seoul campus
      for (let i = 0; i < also.length; i++) {
        if (canonicalKey(also[i]) === br.conflatedWith) {
          also[i] = br.name;
          stats.admBranchFixed++;
        }
      }
    }

    for (const rk of legRejKeys) {
      if (!legAdmitKeys.has(rk)) movedRej.add(rk);
    }
    for (const ak of legAppKeys) {
      if (!legAdmitKeys.has(ak)) removedOnly.add(ak);
    }
  }

  // Layer 2 & 3 & 4: Check each school in alsoAdmitted
  const fullText = [
    r.review || "",
    r.testScores?.score || "",
    r.gpa?.unweighted || "",
    r.gpa?.weighted || "",
    Array.isArray(r.specialSkills) ? r.specialSkills.join(" ") : "",
  ].join("\n");

  const nextAlso = [];
  for (const s of also) {
    const sk = canonicalKey(s);
    if (!sk || sk === primaryKey) continue;

    if (rjKeys.has(sk)) {
      stats.admDupRejRemoved++;
      movedRej.add(sk);
      continue;
    }
    if (wlKeys.has(sk)) {
      stats.admDupWlRemoved++;
      movedWl.add(sk);
      continue;
    }
    if (movedRej.has(sk)) {
      addUniqueByKey(rj, s);
      rjKeys.add(sk);
      stats.admLegacyRejMoved++;
      continue;
    }
    if (removedOnly.has(sk)) {
      stats.admLegacyAppRemoved++;
      continue;
    }

    const txtCls = classifySchoolInText(s, fullText);
    if (txtCls === "REJECTED") {
      addUniqueByKey(rj, s);
      rjKeys.add(sk);
      movedRej.add(sk);
      stats.admTextMovedRej++;
      continue;
    }
    if (txtCls === "WAITLISTED") {
      addUniqueByKey(wl, s);
      wlKeys.add(sk);
      movedWl.add(sk);
      stats.admTextMovedWl++;
      continue;
    }

    nextAlso.push(s);
  }

  r.alsoAdmitted = nextAlso;
  if (rj.length > 0) r.rejectedSchools = rj;
  if (wl.length > 0) r.waitlistedSchools = wl;

  if (movedRej.size > 0 || movedWl.size > 0 || removedOnly.size > 0) {
    admMovedById.set(r.id, { rejKeys: movedRej, wlKeys: movedWl, removedKeys: removedOnly });
  }
}

// === PASS 2: Clean data/crossadmit.json ===
for (const r of ca) {
  const regKey = canonicalKey(r.registeredSlug || r.registeredUniversity);
  const admList = Array.isArray(r.admittedUniversities) ? [...r.admittedUniversities] : [];
  const rj = Array.isArray(r.rejectedUniversities) ? [...r.rejectedUniversities] : [];
  const wl = Array.isArray(r.waitlistedUniversities) ? [...r.waitlistedUniversities] : [];

  const rjKeys = new Set(rj.map(canonicalKey));
  const wlKeys = new Set(wl.map(canonicalKey));
  const forcedRej = new Set();
  const forcedWl = new Set();
  const forcedRemove = new Set();

  // Layer 1: Legacy ground-truth sync (fixes legacy-ca-1880 SKKU 1칸--불합, all 19 legacy rejections, 19 '지원'-only, & branch campuses!)
  const legMatch = String(r.id || "").match(/^(?:legacy-ca-|bridge-legacy-adm-)(\d+)$/);
  if (legMatch && legacyById.has(legMatch[1])) {
    const lr = legacyById.get(legMatch[1]);
    const legRejKeys = new Set();
    const legAppKeys = new Set();
    const legAdmitKeys = new Set();
    const legBranches = [];
    for (const sc of lr.schools || []) {
      const br = BRANCH_REMAP[sc.name];
      if (br) legBranches.push({ ...br, status: sc.status });
      const sk = canonicalKey(sc.name);
      if (sc.status === "등록" || sc.status === "합격" || sc.status === "졸업") legAdmitKeys.add(sk);
      else if (sc.status === "불합격") legRejKeys.add(sk);
      else if (sc.status === "지원") legAppKeys.add(sk);
    }

    // Fix branch campus conflation (e.g. 한양대학교(ERICA) -> 한양대학교 ERICA)
    for (const br of legBranches) {
      if (br.status !== "등록" && br.status !== "합격" && br.status !== "졸업") continue;
      if (legAdmitKeys.has(br.conflatedWith)) continue;
      for (let i = 0; i < admList.length; i++) {
        if (canonicalKey(admList[i]) === br.conflatedWith && canonicalKey(admList[i]) !== regKey) {
          const oldName = admList[i];
          admList[i] = br.name;
          if (r.admittedMajors && r.admittedMajors[oldName]) {
            r.admittedMajors[br.name] = r.admittedMajors[oldName];
            delete r.admittedMajors[oldName];
          }
          stats.caBranchFixed++;
        }
      }
    }

    for (const rk of legRejKeys) {
      if (!legAdmitKeys.has(rk)) forcedRej.add(rk);
    }
    for (const ak of legAppKeys) {
      if (!legAdmitKeys.has(ak)) forcedRemove.add(ak);
    }
  }

  // Layer 5: Mirror cleanups from linked all-admissions record (bridge-*)
  if (String(r.id || "").startsWith("bridge-")) {
    const srcId = r.id.slice(7);
    const moved = admMovedById.get(srcId);
    if (moved) {
      for (const k of moved.rejKeys) forcedRej.add(k);
      for (const k of moved.wlKeys) forcedWl.add(k);
      for (const k of moved.removedKeys) forcedRemove.add(k);
    }
  }

  const fullText = [
    r.review || "",
    r.quote || "",
    r.specs?.testScore || "",
    r.specs?.gpa || "",
    r.specs?.extracurricular || "",
    r.specs?.scholarship || "",
  ].join("\n");

  const nextAdm = [];
  const nextSlugs = [];
  const seenNext = new Set();

  for (const s of admList) {
    const sk = canonicalKey(s);
    if (!sk) continue;

    // Never demote the enrolled school itself
    if (sk === regKey) {
      if (!seenNext.has(sk)) {
        seenNext.add(sk);
        nextAdm.push(s);
        const u = resolveUni(s);
        if (u) nextSlugs.push(u.slug);
      }
      continue;
    }

    const dropMajor = () => {
      if (r.admittedMajors && typeof r.admittedMajors === "object") {
        for (const mk of Object.keys(r.admittedMajors)) {
          if (canonicalKey(mk) === sk) delete r.admittedMajors[mk];
        }
      }
    };

    if (rjKeys.has(sk)) {
      stats.caDupRejRemoved++;
      dropMajor();
      continue;
    }
    if (wlKeys.has(sk)) {
      stats.caDupWlRemoved++;
      dropMajor();
      continue;
    }
    if (forcedRej.has(sk)) {
      addUniqueByKey(rj, s);
      rjKeys.add(sk);
      dropMajor();
      if (legMatch) stats.caLegacyRejMoved++;
      else stats.caSyncedFromAdm++;
      continue;
    }
    if (forcedWl.has(sk)) {
      addUniqueByKey(wl, s);
      wlKeys.add(sk);
      dropMajor();
      stats.caSyncedFromAdm++;
      continue;
    }
    if (forcedRemove.has(sk)) {
      dropMajor();
      stats.caLegacyAppRemoved++;
      continue;
    }

    const txtCls = classifySchoolInText(s, fullText);
    if (txtCls === "REJECTED") {
      addUniqueByKey(rj, s);
      rjKeys.add(sk);
      dropMajor();
      stats.caTextMovedRej++;
      continue;
    }
    if (txtCls === "WAITLISTED") {
      addUniqueByKey(wl, s);
      wlKeys.add(sk);
      dropMajor();
      stats.caTextMovedWl++;
      continue;
    }

    if (!seenNext.has(sk)) {
      seenNext.add(sk);
      nextAdm.push(s);
      const u = resolveUni(s);
      if (u) nextSlugs.push(u.slug);
    }
  }

  r.admittedUniversities = nextAdm;
  if (Array.isArray(r.admittedSlugs)) {
    r.admittedSlugs = nextSlugs;
  }
  if (rj.length > 0) {
    r.rejectedUniversities = rj;
    r.rejectedSlugs = rj.map((x) => resolveUni(x)?.slug).filter(Boolean);
  }
  if (wl.length > 0) {
    r.waitlistedUniversities = wl;
    r.waitlistedSlugs = wl.map((x) => resolveUni(x)?.slug).filter(Boolean);
  }
}

console.log("=== CLEANUP SUMMARY ===");
console.log(stats);
console.log(
  "TOTAL RECORDS PRESERVED:",
  `all-admissions=${adm.length}`,
  `crossadmit=${ca.length}`
);

// Verify legacy-ca-1880 & legacy-ca-1854 & kr-w27-adm-karts-0006
console.log("\n=== VERIFICATION SAMPLES ===");
const s1880 = ca.find((x) => x.id === "legacy-ca-1880");
console.log("legacy-ca-1880:", JSON.stringify({
  reg: s1880?.registeredUniversity,
  adm: s1880?.admittedUniversities,
  rj: s1880?.rejectedUniversities,
  majors: s1880?.admittedMajors,
}));
const s1854 = ca.find((x) => x.id === "legacy-ca-1854");
console.log("legacy-ca-1854:", JSON.stringify({
  reg: s1854?.registeredUniversity,
  adm: s1854?.admittedUniversities,
  slugs: s1854?.admittedSlugs,
}));
const sKarts = adm.find((x) => x.id === "kr-w27-adm-karts-0006");
console.log("kr-w27-adm-karts-0006:", JSON.stringify({
  univ: sKarts?.university,
  also: sKarts?.alsoAdmitted,
  rj: sKarts?.rejectedSchools,
}));

fs.writeFileSync(admPath, JSON.stringify(adm));
fs.writeFileSync(caPath, JSON.stringify(ca));
console.log("\nSaved cleaned data/all-admissions.json and data/crossadmit.json!");
