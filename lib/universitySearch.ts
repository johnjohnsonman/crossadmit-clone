import type { Lang } from "./types";

export interface SearchableUniversity {
  slug: string;
  name: { ko: string; en: string; zh: string; ja: string };
  shortName: string;
  country: string;
  countryCode: string;
  city: string;
  color: string;
  logoUrl?: string;
  yieldRate: number;
}

export const TRACK_GROUP_SLUGS = new Set([
  "med",
  "dent",
  "oriental",
  "pharm",
  "vet",
  "law",
  "mba",
  "medgrad",
  "dentgrad",
]);

/**
 * Common Korean & global university abbreviations, nicknames, and alternate spellings
 * mapped directly to canonical slugs so users never hit "일치하는 대학이 없습니다".
 */
export const UNIVERSITY_SEARCH_ALIASES: Record<string, string[]> = {
  // Korean Special Tracks
  med: ["의대", "의예과", "의예", "전국 의대", "의과대학", "medical", "premed"],
  dent: ["치대", "치의예과", "치의예", "전국 치대", "치과대학", "dental"],
  oriental: ["한의대", "한의예과", "한의예", "전국 한의대", "한의학", "hanui", "oriental"],
  pharm: ["약대", "약학과", "전국 약대", "약학대학", "pharmacy"],
  vet: ["수의대", "수의예과", "수의예", "전국 수의대", "수의학", "veterinary"],
  law: ["로스쿨", "법전원", "법학전문대학원", "jd", "law school", "t14"],
  mba: ["mba", "경영전문대학원", "경영전문", "m7", "비즈니스스쿨"],
  medgrad: ["의전원", "의학전문대학원", "md", "미국 의대"],
  dentgrad: ["치전원", "치의학전문대학원", "dds", "dmd", "미국 치대"],

  // Korean Flagship & Major Universities
  snu: ["서울대", "설대", "서울대학교", "관악", "snu", "seoul national"],
  yonsei: ["연세대", "연대", "연세", "신촌", "연세대학교", "yonsei"],
  korea: ["고려대", "고대", "고려", "안암", "고려대학교", "ku", "korea university"],
  kaist: ["카이스트", "카대", "한국과학기술원", "과기원", "kaist"],
  postech: ["포스텍", "포항공대", "포공", "포항공과대학교", "postech"],
  skku: ["성균관대", "성대", "성균관", "성균관대학교", "skku", "sungkyunkwan"],
  sogang: ["서강대", "서강", "서강대학교", "sogang"],
  hanyang: ["한양대", "한대", "한양", "한양대학교", "hyu", "hanyang"],
  cau: ["중앙대", "중대", "중앙", "중앙대학교", "cau", "chung-ang", "chungang"],
  khu: ["경희대", "경희", "경희대 서울", "경희대학교", "khu", "kyung hee", "kyunghee"],
  "khu-global-campus": ["경희대 국제", "경희대 국제캠", "경희국제", "경국"],
  hufs: ["한국외대", "외대", "외국어대", "한국외국어대학교", "hufs"],
  "khu-global": ["외대 글로벌", "외대 글캠", "한국외대 글로벌", "외글"],
  uos: ["서울시립대", "시립대", "시립", "서울시립대학교", "uos"],
  konkuk: ["건국대", "건대", "건국", "건국대학교", "konkuk"],
  "konkuk-glocal": ["건국대 글로컬", "건대 글로컬", "건글"],
  dongguk: ["동국대", "동대", "동국", "동국대학교", "dongguk"],
  "dongguk-wise": ["동국대 와이즈", "동국대 경주", "동국대 wise"],
  hongik: ["홍익대", "홍대", "홍익", "홍익대학교", "hongik"],
  ewha: ["이화여대", "이대", "이화", "이화여자대학교", "ewha"],
  sookmyung: ["숙명여대", "숙대", "숙명", "숙명여자대학교", "sookmyung"],
  gist: ["지스트", "광주과기원", "광주과학기술원", "gist"],
  dgist: ["디지스트", "대구과기원", "대구경북과학기술원", "dgist"],
  unist: ["유니스트", "울산과기원", "울산과학기술원", "unist"],
  kentech: ["켄텍", "한국에너지공대", "한전공대", "kentech"],
  ajou: ["아주대", "아주", "아주대학교", "ajou"],
  inha: ["인하대", "인하", "인하대학교", "inha"],
  kookmin: ["국민대", "국대", "국민대학교", "kookmin"],
  soongsil: ["숭실대", "숭실", "숭실대학교", "ssu", "soongsil"],
  sejong: ["세종대", "세종", "세종대학교", "sejong"],
  dankook: ["단국대", "단대", "단국대학교", "dankook"],
  "dankook-cheonan": ["단국대 천안", "단대 천안"],
  kwangwoon: ["광운대", "광운", "광운대학교", "kw", "kwangwoon"],
  myongji: ["명지대", "명지대학교", "myongji"],
  sangmyung: ["상명대", "상명대학교", "sangmyung"],
  "catholic-med": ["가톨릭대", "가톨릭대학교", "가대", "성심", "성의", "catholic"],
  "ulsan-med": ["울산대", "울산대학교", "울산의대", "ulsan"],
  gachon: ["가천대", "가천대학교", "gachon"],
  seoultech: ["과기대", "서울과기대", "서울과학기술대", "seoultech"],
  "hanyang-erica": ["한양대 에리카", "한양 에리카", "에리카", "erica"],
  "korea-sejong": ["고려대 세종", "고대 세종", "고세"],
  "yonsei-mirae": ["연세대 미래", "연대 미래", "연세대 원주", "연미"],
  pnu: ["부산대", "부대", "부산대학교", "pnu", "pusan"],
  knu: ["경북대", "경대", "경북대학교", "knu", "kyungpook"],
  jnu: ["전남대", "전대", "전남대학교", "jnu", "chonnam"],
  "cnu-daejeon": ["충남대", "충대", "충남대학교", "cnu", "chungnam"],
  jbnu: ["전북대", "전북대학교", "jbnu", "jeonbuk"],
  cbnu: ["충북대", "충북대학교", "cbnu", "chungbuk"],
  gnu: ["경상국립대", "경상대", "gnu"],
  kangwon: ["강원대", "강원대학교", "kangwon"],
  jejunu: ["제주대", "제주대학교", "jejunu"],
  karts: ["한예종", "한국예술종합학교", "karts"],
  knpu: ["경찰대", "경찰대학", "knpu"],
  snue: ["서울교대", "서울교육대학교", "snue"],
  ginue: ["경인교대", "경인교육대학교", "ginue"],
  knue: ["교원대", "한국교원대", "한국교원대학교", "knue"],
  seoularts: ["서울예대", "서울예술대학교", "seoularts"],
  dima: ["동아방송예대", "동아방송예술대학교", "동방예대", "dima"],
  kma: ["육사", "육군사관학교", "kma"],
  "afa-kr": ["공사", "공군사관학교"],
  "navy-ac": ["해사", "해군사관학교"],
  "afna-kr": ["국간사", "국군간호사관학교"],
  knsu: ["한체대", "한국체육대학교", "knsu"],
  sungshin: ["성신여대", "성신여자대학교"],
  duksung: ["덕성여대", "덕성여자대학교"],
  dongduk: ["동덕여대", "동덕여자대학교"],
  swu: ["서울여대", "서울여자대학교"],
  handong: ["한동대", "한동대학교", "handong"],
  koreatech: ["한기대", "한국기술교육대", "코리아텍", "koreatech"],
  hallym: ["한림대", "한림대학교"],
  inje: ["인제대", "인제대학교"],
  sch: ["순천향대", "순천향대학교"],
  donga: ["동아대", "동아대학교"],
  pknu: ["부경대", "부경대학교"],
  yu: ["영남대", "영남대학교"],
  kmu: ["계명대", "계명대학교"],
  chosun: ["조선대", "조선대학교"],
  wku: ["원광대", "원광대학교"],
  "dhu-kr": ["대구한의대", "대구한의대학교"],
  dju: ["대전대", "대전대학교"],

  // US & Global Flagships
  harvard: ["하버드", "하버드대", "harvard"],
  stanford: ["스탠포드", "스탠퍼드", "스탠포드대", "스탠퍼드대", "stanford"],
  mit: ["mit", "엠아이티", "매사추세츠공대", "매사추세츠 공대"],
  yale: ["예일", "예일대", "yale"],
  princeton: ["프린스턴", "프린스턴대", "princeton"],
  columbia: ["컬럼비아", "콜롬비아", "컬럼비아대", "columbia"],
  upenn: ["유펜", "펜실베이니아", "펜실베니아", "펜대", "와튼", "upenn", "penn", "wharton"],
  cornell: ["코넬", "코넬대", "cornell"],
  brown: ["브라운", "브라운대", "brown"],
  dartmouth: ["다트머스", "다트머스대", "dartmouth"],
  uchicago: ["시카고대", "유시카고", "uchicago"],
  duke: ["듀크", "듀크대", "duke"],
  northwestern: ["노스웨스턴", "노스웨스턴대", "northwestern", "nu"],
  jhu: ["존스홉킨스", "홉킨스", "jhu", "johns hopkins"],
  caltech: ["칼텍", "캘텍", "caltech"],
  "uc-berkeley": ["버클리", "uc버클리", "유씨버클리", "ucb", "berkeley", "uc berkeley", "cal"],
  ucla: ["ucla", "유씨엘에이", "유클라", "엘에이"],
  ucsd: ["ucsd", "샌디에이고", "샌디에고"],
  uci: ["uci", "어바인"],
  ucsb: ["ucsb", "산타바바라"],
  ucd: ["ucd", "uc데이비스", "데이비스"],
  usc: ["usc", "남가주", "남가주대", "유에스씨"],
  nyu: ["nyu", "뉴욕대", "뉴욕대학교"],
  cmu: ["cmu", "카네기멜론", "카네기멜런", "carnegie mellon"],
  umich: ["미시간", "미시간대", "유미시", "umich", "michigan"],
  "ut-austin": ["유티오스틴", "텍사스오스틴", "ut austin", "utaustin"],
  gatech: ["조지아텍", "지텍", "gatech", "georgia tech"],
  uiuc: ["uiuc", "일리노이", "어바나샴페인"],
  uw: ["워싱턴대", "유덥", "udub", "uw"],
  bu: ["보스턴대", "보스턴대학교", "bu", "boston university"],
  oxford: ["옥스포드", "옥스퍼드", "옥스포드대", "oxford"],
  cambridge: ["케임브리지", "캠브리지", "케임브리지대", "cambridge"],
  imperial: ["임페리얼", "임페리얼칼리지", "imperial", "icl"],
  ucl: ["ucl", "유씨엘", "런던대"],
  lse: ["lse", "런던정경대", "런던경제대"],
  edinburgh: ["에든버러", "에딘버러", "edinburgh"],
  kcl: ["kcl", "킹스칼리지", "kings college"],
  utokyo: ["도쿄대", "동경대", "도쿄대학교", "東大", "東京大学", "utokyo", "todai"],
  kyoto: ["교토대", "경도대", "교토대학교", "京大", "京都大学", "kyoto"],
  waseda: ["와세다", "와세다대", "早稲田", "waseda"],
  keio: ["게이오", "게이오대", "慶應", "keio"],
  osaka: ["오사카대", "오사카대학교", "阪大", "大阪大学", "osaka"],
  tohoku: ["도호쿠대", "토호쿠대", "東北大学", "tohoku"],
  hitotsubashi: ["히토쓰바시", "히토츠바시", "一橋", "hitotsubashi"],
  "science-tokyo": ["도쿄공대", "도쿄과학대", "동경공대", "東京科学大学", "東工大", "titech"],
  nagoya: ["나고야대", "名古屋大学", "nagoya"],
  kyushu: ["규슈대", "큐슈대", "九州大学", "kyushu"],
  tsinghua: ["칭화대", "청화대", "칭화대학교", "清华", "tsinghua"],
  peking: ["베이징대", "북경대", "베이징대학교", "北大", "peking", "pku"],
  fudan: ["푸단대", "복단대", "复旦", "fudan"],
  sjtu: ["상하이교통대", "상해교통대", "상교", "上交", "sjtu"],
  zju: ["저장대", "절강대", "浙大", "zju"],
  ustc: ["중과대", "중국과학기술대", "中科大", "ustc"],
  hku: ["홍콩대", "홍콩대학교", "港大", "hku"],
  hkust: ["홍콩과기대", "과기대 홍콩", "港科大", "hkust"],
  cuhk: ["홍콩중문대", "중문대", "港中文", "cuhk"],
  nus: ["싱가포르국립대", "싱가폴국립대", "nus"],
  "ntu-sg": ["난양공대", "남양공대", "ntu"],
  "eth-zurich": ["eth", "취리히공대", "스위스연방공대", "eth zurich"],
  epfl: ["epfl", "로잔공대"],
  tum: ["tum", "뮌헨공대"],
  sorbonne: ["소르본", "소르본대", "sorbonne"],
  polytechnique: ["에콜폴리테크니크", "폴리테크니크", "polytechnique"],
  utoronto: ["토론토대", "토론토대학교", "uoft", "utoronto"],
  waterloo: ["워털루", "워털루대", "waterloo"],
  ubc: ["ubc", "브리티시컬럼비아"],
  mcgill: ["맥길", "맥길대", "mcgill"],
  unimelb: ["멜버른대", "멜번대", "unimelb"],
  usyd: ["시드니대", "시드니대학교", "usyd"],
  "iit-bombay": ["iitb", "iit bombay", "아이아이티 봄베이"],
  "iit-delhi": ["iitd", "iit delhi"],
};

const FLAGSHIP_BOOST_SLUGS = new Set([
  "snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang",
  "cau", "khu", "hufs", "uos", "konkuk", "dongguk", "hongik", "ewha", "sookmyung",
  "gist", "dgist", "unist", "pnu", "knu", "ajou", "inha", "kookmin", "soongsil", "sejong", "dankook",
  "harvard", "stanford", "mit", "yale", "princeton", "columbia", "upenn", "cornell", "brown", "dartmouth",
  "uchicago", "duke", "northwestern", "jhu", "caltech", "uc-berkeley", "ucla", "usc", "nyu", "cmu", "umich",
  "oxford", "cambridge", "imperial", "ucl", "lse", "edinburgh",
  "utokyo", "kyoto", "waseda", "keio", "osaka", "tohoku", "hitotsubashi", "science-tokyo",
  "tsinghua", "peking", "fudan", "sjtu", "zju", "hku", "hkust", "cuhk", "nus", "ntu-sg",
  "eth-zurich", "epfl", "tum", "utoronto", "waterloo", "ubc", "mcgill", "iit-bombay", "iit-delhi",
]);

const DEFAULT_SUGGESTIONS_BY_LANG: Record<string, string[]> = {
  ko: [
    "snu", "yonsei", "korea", "kaist", "postech", "skku", "sogang", "hanyang",
    "cau", "khu", "hufs", "uos", "ewha", "konkuk", "med", "dent", "pharm", "oriental",
  ],
  ja: [
    "utokyo", "kyoto", "waseda", "keio", "osaka", "tohoku", "hitotsubashi", "science-tokyo",
    "nagoya", "kyushu", "harvard", "stanford", "snu", "oxford",
  ],
  zh: [
    "tsinghua", "peking", "fudan", "sjtu", "zju", "ustc", "hku", "cuhk",
    "hkust", "harvard", "stanford", "mit", "utokyo", "snu",
  ],
  en: [
    "harvard", "stanford", "mit", "yale", "princeton", "uc-berkeley", "ucla", "columbia",
    "upenn", "cornell", "oxford", "cambridge", "cmu", "nyu", "snu", "utokyo",
  ],
};

function stripKrUniSuffix(raw: string): string {
  return raw
    .replace(/\([^)]*캠(?:퍼스)?\)/g, "")
    .replace(/대학교$/, "대")
    .replace(/\s+/g, "")
    .trim();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getDefaultUniversitySuggestions<T extends SearchableUniversity>(
  universities: T[],
  lang: Lang | string,
  excludeSlugs?: Set<string>,
  limit = 14
): T[] {
  const bySlug = new Map(universities.map((u) => [u.slug, u]));
  const preferredOrder =
    DEFAULT_SUGGESTIONS_BY_LANG[lang] || DEFAULT_SUGGESTIONS_BY_LANG.en;

  const out: T[] = [];
  const seen = new Set<string>(excludeSlugs ? Array.from(excludeSlugs) : []);

  for (const slug of preferredOrder) {
    if (out.length >= limit) break;
    if (seen.has(slug)) continue;
    const hit = bySlug.get(slug);
    if (hit) {
      seen.add(slug);
      out.push(hit);
    }
  }

  if (out.length < limit) {
    for (const u of universities) {
      if (out.length >= limit) break;
      if (seen.has(u.slug)) continue;
      seen.add(u.slug);
      out.push(u);
    }
  }

  return out;
}

export function searchUniversities<T extends SearchableUniversity>(
  universities: T[],
  rawQuery: string,
  options?: {
    excludeSlug?: string;
    excludeSlugs?: Set<string>;
    lang?: Lang | string;
    limit?: number;
  }
): T[] {
  const limit = options?.limit ?? 15;
  const lang = options?.lang ?? "ko";
  const excludeSet = new Set<string>(options?.excludeSlugs ? Array.from(options.excludeSlugs) : []);
  if (options?.excludeSlug) excludeSet.add(options.excludeSlug);

  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return getDefaultUniversitySuggestions(universities, lang, excludeSet, limit);
  }

  const qCompact = q.replace(/\s+/g, "");
  const qNoSchool = qCompact.replace(/대학교$/, "대");
  const isAsciiShort = /^[a-z0-9-]{1,6}$/.test(q);
  const wordBoundaryRx = isAsciiShort ? new RegExp(`\\b${escapeRegExp(q)}\\b`, "i") : null;

  const scored: Array<{ u: T; score: number }> = [];

  for (let i = 0; i < universities.length; i++) {
    const u = universities[i];
    if (excludeSet.has(u.slug)) continue;

    const isTrack = TRACK_GROUP_SLUGS.has(u.slug);
    const slugLow = u.slug.toLowerCase();
    const koLow = (u.name.ko || "").toLowerCase();
    const koCompact = koLow.replace(/\s+/g, "");
    const koStripped = stripKrUniSuffix(koLow);
    const enLow = (u.name.en || "").toLowerCase();
    const zhLow = (u.name.zh || "").toLowerCase();
    const jaLow = (u.name.ja || "").toLowerCase();
    const shortLow = (u.shortName || "").toLowerCase();
    const aliases = UNIVERSITY_SEARCH_ALIASES[u.slug] || [];

    let score = 0;

    // Tier 0: Exact slug / alias / official name match
    let exactAlias = false;
    let prefixAlias = false;
    let containsAlias = false;
    for (let a = 0; a < aliases.length; a++) {
      const al = aliases[a].toLowerCase();
      const alCompact = al.replace(/\s+/g, "");
      if (al === q || alCompact === qCompact || alCompact === qNoSchool) {
        exactAlias = true;
        break;
      }
      if (al.startsWith(q) || alCompact.startsWith(qCompact)) {
        prefixAlias = true;
      } else if (qCompact.length >= 2 && (al.includes(q) || alCompact.includes(qCompact))) {
        containsAlias = true;
      }
    }

    if (
      slugLow === q ||
      slugLow === qCompact ||
      exactAlias ||
      koLow === q ||
      koCompact === qCompact ||
      koStripped === qCompact ||
      koStripped === qNoSchool ||
      enLow === q ||
      shortLow === q ||
      zhLow === q ||
      jaLow === q
    ) {
      // If user explicitly typed a track keyword ("의대", "치대", "약대", "로스쿨", "mba"), rank the track #1!
      score = isTrack && exactAlias ? 1400 : 1250;
    } else if (
      koLow.startsWith(q) ||
      koCompact.startsWith(qCompact) ||
      koStripped.startsWith(qCompact) ||
      koStripped.startsWith(qNoSchool) ||
      enLow.startsWith(q) ||
      shortLow.startsWith(q) ||
      zhLow.startsWith(q) ||
      jaLow.startsWith(q) ||
      slugLow.startsWith(qCompact)
    ) {
      score = 920;
    } else if (prefixAlias) {
      score = 860;
    } else if (wordBoundaryRx && (wordBoundaryRx.test(enLow) || wordBoundaryRx.test(shortLow))) {
      score = 720;
    } else if (
      koLow.includes(q) ||
      koCompact.includes(qCompact) ||
      koStripped.includes(qNoSchool) ||
      enLow.includes(q) ||
      shortLow.includes(q) ||
      zhLow.includes(q) ||
      jaLow.includes(q) ||
      slugLow.includes(qCompact)
    ) {
      score = 560;
    } else if (containsAlias) {
      score = 480;
    } else {
      const cityLow = (u.city || "").toLowerCase();
      const countryLow = (u.country || "").toLowerCase();
      if (cityLow.includes(q) || countryLow.includes(q)) {
        // Never let track descriptions/cities (e.g. dentgrad "서울대·부산대 치전원") outrank real schools!
        score = isTrack ? 40 : 140;
      }
    }

    if (score === 0) continue;

    // Preference tie-breakers:
    // 1. Flagship universities get a clear tie-break boost over obscure regional/foreign colleges
    if (FLAGSHIP_BOOST_SLUGS.has(u.slug)) score += 65;
    // 2. Yield rate (capped at +45)
    score += Math.min(45, (u.yieldRate || 0) * 0.45);
    // 3. Language-region affinity
    if (lang === "ko" && u.countryCode === "KR") score += 28;
    else if (lang === "ja" && u.countryCode === "JP") score += 28;
    else if (lang === "zh" && (u.countryCode === "CN" || u.countryCode === "HK" || u.countryCode === "TW")) score += 28;
    // 4. Slightly prefer shorter canonical names (e.g. "서강대학교" over longer campus/sub-names)
    const primaryLen = lang === "ko" ? koLow.length : enLow.length;
    score += Math.max(0, 18 - primaryLen * 0.35);

    scored.push({ u, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.u);
}
