import fs from "fs";
import path from "path";

/**
 * Full-Scale Campus Photo & Gallery Purifier + Official Wikidata (P18 / P373 Commons Category) Replacer
 *
 * Eliminates:
 *  - Cross-university shared/duplicate junk (e.g. Helsinki cathedral on 34 unis)
 *  - Nearby non-campus geosearch junk (119 fire stations, Daiso, 7-Eleven, subway stations, apartments)
 *  - People, portraits, statues, sports, robots, antique 1800s-1920s book scans, logos, maps, construction sites
 *  - Wrong-university filename collisions (e.g. German castle on MIT, SMU on UVA, Dong-A on Korea Univ)
 *
 * Replaces missing/purged covers & galleries strictly from:
 *  1. Official Wikipedia Lead Image (prop=pageimages) + Wikidata P18
 *  2. Official Wikimedia Commons Category (Wikidata P373 -> list=categorymembers)
 *  Never uses loose keyword or lat/lng geosearch!
 */

const UNIS_PATH = path.join(process.cwd(), "data", "universities.json");

interface GalleryItem {
  id: string;
  title: string;
  author: string;
  imageUrl?: string;
  fallbackGradient: string;
  icon: string;
  likes: number;
  createdAt: string;
}

interface UniRecord {
  slug: string;
  name: { ko: string; en: string; zh?: string; ja?: string };
  shortName: string;
  city: string;
  country: string;
  countryCode: string;
  region: string;
  color: string;
  yieldRate: number;
  coverPhotoUrl?: string;
  coverGradient: string;
  gallery: GalleryItem[];
}

const HARD_BAD_PATTERNS: RegExp[] = [
  // File extensions & graphic types
  /\.(svg|gif|tiff?|pdf|djvu|ogv|webm)(\.png)?$/i,
  /\b(logo|seal|emblem|crest|coat[\s_-]*of[\s_-]*arms|insignia|wordmark|flag|map|locator|location[\s_-]*map|chart|diagram|plot|poster|flyer|brochure|book[\s_-]*cover|certificate|diploma|signature|stamp|coin|medal|trophy|screenshot|webpage|website|icon|symbol|banner|ambox|padlock|commons-logo|wiki-?logo|stub)\b/i,
  // Emergency / civic / retail / transit / apartments / K-12 schools
  /(fire[\s_-]*(house|station)|119|소방|안전센터|police|경찰|파출소|daiso|7[\s_-]*eleven|convenience[\s_-]*store|starbucks|mcdonald|emart|이마트|롯데마트|홈플러스|post[\s_-]*office|우체국|city[\s_-]*hall|시청|구청|군청|도청|주민센터|행정복지)/i,
  /(subway|metro[\s_-]*station|지하철|전철|train[\s_-]*station|railway|ktx|bus[\s_-]*stop|bus[\s_-]*station|터미널|airport|공항|microbus|wreckage|accident|highway|expressway|고속도로)/i,
  /(apartment|아파트|빌라|motel|elementary[\s_-]*school|middle[\s_-]*school|high[\s_-]*school|초등학교|중학교|고등학교|유치원|주차장|parking[\s_-]*lot|toilet|restroom)/i,
  // People / statues / portraits / events / sports / science objects
  /\b(portrait|headshot|statue|bust|monument|plaque|signboard|scientist|president|rector|chancellor|founder|professor|nobel|minister|mayor|ceremony|graduation|commencement|conference|symposium|seminar|speech|concert|orchestra|parade|protest|rally|special[\s_-]*olympics|roboboat)\b/i,
  /(동상|표지판|이정표|ban[\s_-]*ki[\s_-]*moon|eunkyung[\s_-]*oh|jang[\s_-]*yeongsil|donggwoldo)/i,
  /\b(baseball|basketball|football|soccer|volleyball|tennis|hockey|rowing|rugby|cricket|mascot|uniform|jersey|cheerlead|basket[\s_-]*ball)\b/i,
  /\b(robot|rocket|satellite|telescope|microscope|wafer|circuit|laser|molecule|protein|virus|bacteria|fossil|skeleton|dinosaur|locomotive|airplane|aircraft|helicopter|ferry|tank|truck)\b/i,
  /\b(painting|drawing|sketch|engravings?|etching|woodcut|cartoon|comic|anime|manga|key-plan|magazine|newspaper|journal)\b/i,
  /\b(construction|redevelopment|demolition|ruins|공사)\b/i,
  // Antique 1800s-1920s plates/scans & known junk files
  /(18[4-9]\d|190\d|191\d|192\d|\(s\.d\.\)|taylor[\s_-]*box|wellcome[\s_-]*l\d|lccn\d|chs-\d|n-po203|architect[\s_-]*and[\s_-]*engineer|railway[\s_-]*library)/i,
  /^(authority|thumbnail|image|photo|img_\d+|dsc_?\d+|p\d{6,})\.(jpe?g|png)$/i,
  /(lutheran[\s_-]*cathedral[\s_-]*helsinki|fürstbischöfliches[\s_-]*schloss|münster.*schloss)/i,
  // Hospitals (avoid hospital building as main university photo unless medical-only)
  /(서울성모병원|강남성심병원|병원역|byeongwon)/i,
];

// Curated Wikipedia article titles for universities whose English names can be ambiguous or need exact Wikipedia page titles
const WIKI_TITLE_OVERRIDES: Record<string, { en?: string; ko?: string; ja?: string; zh?: string; commonsCat?: string }> = {
  snu: { en: "Seoul National University", ko: "서울대학교", commonsCat: "Seoul National University" },
  yonsei: { en: "Yonsei University", ko: "연세대학교", commonsCat: "Yonsei University" },
  korea: { en: "Korea University", ko: "고려대학교", commonsCat: "Korea University" },
  kaist: { en: "KAIST", ko: "한국과학기술원", commonsCat: "KAIST" },
  postech: { en: "Pohang University of Science and Technology", ko: "포항공과대학교", commonsCat: "Pohang University of Science and Technology" },
  skku: { en: "Sungkyunkwan University", ko: "성균관대학교", commonsCat: "Sungkyunkwan University" },
  sogang: { en: "Sogang University", ko: "서강대학교", commonsCat: "Sogang University" },
  hanyang: { en: "Hanyang University", ko: "한양대학교", commonsCat: "Hanyang University" },
  cau: { en: "Chung-Ang University", ko: "중앙대학교", commonsCat: "Chung-Ang University" },
  kyunghee: { en: "Kyung Hee University", ko: "경희대학교", commonsCat: "Kyung Hee University" },
  hufs: { en: "Hankuk University of Foreign Studies", ko: "한국외국어대학교", commonsCat: "Hankuk University of Foreign Studies" },
  uos: { en: "University of Seoul", ko: "서울시립대학교", commonsCat: "University of Seoul" },
  ewha: { en: "Ewha Womans University", ko: "이화여자대학교", commonsCat: "Ewha Womans University" },
  konkuk: { en: "Konkuk University", ko: "건국대학교", commonsCat: "Konkuk University" },
  dongguk: { en: "Dongguk University", ko: "동국대학교", commonsCat: "Dongguk University" },
  hongik: { en: "Hongik University", ko: "홍익대학교", commonsCat: "Hongik University" },
  gist: { en: "Gwangju Institute of Science and Technology", ko: "광주과학기술원", commonsCat: "Gwangju Institute of Science and Technology" },
  dgist: { en: "Daegu Gyeongbuk Institute of Science and Technology", ko: "대구경북과학기술원", commonsCat: "Daegu Gyeongbuk Institute of Science and Technology" },
  unist: { en: "Ulsan National Institute of Science and Technology", ko: "울산과학기술원", commonsCat: "Ulsan National Institute of Science and Technology" },
  "catholic-med": { en: "Catholic University of Korea", ko: "가톨릭대학교", commonsCat: "Catholic University of Korea" },
  "ulsan-med": { en: "University of Ulsan", ko: "울산대학교", commonsCat: "University of Ulsan" },
  yu: { en: "Yeungnam University", ko: "영남대학교", commonsCat: "Yeungnam University" },
  inha: { en: "Inha University", ko: "인하대학교", commonsCat: "Inha University" },
  ajou: { en: "Ajou University", ko: "아주대학교", commonsCat: "Ajou University" },
  pnu: { en: "Pusan National University", ko: "부산대학교", commonsCat: "Pusan National University" },
  knu: { en: "Kyungpook National University", ko: "경북대학교", commonsCat: "Kyungpook National University" },
  jbnu: { en: "Jeonbuk National University", ko: "전북대학교", commonsCat: "Jeonbuk National University" },
  jnu: { en: "Chonnam National University", ko: "전남대학교", commonsCat: "Chonnam National University" },
  cnu: { en: "Chungnam National University", ko: "충남대학교", commonsCat: "Chungnam National University" },
  cbnu: { en: "Chungbuk National University", ko: "충북대학교", commonsCat: "Chungbuk National University" },
  karts: { en: "Korea National University of Arts", ko: "한국예술종합학교", commonsCat: "Korea National University of Arts" },
  seoularts: { en: "Seoul Institute of the Arts", ko: "서울예술대학교", commonsCat: "Seoul Institute of the Arts" },
  sookmyung: { en: "Sookmyung Women's University", ko: "숙명여자대학교", commonsCat: "Sookmyung Women's University" },
  kookmin: { en: "Kookmin University", ko: "국민대학교", commonsCat: "Kookmin University" },
  soongsil: { en: "Soongsil University", ko: "숭실대학교", commonsCat: "Soongsil University" },
  sejong: { en: "Sejong University", ko: "세종대학교", commonsCat: "Sejong University" },
  dankook: { en: "Dankook University", ko: "단국대학교", commonsCat: "Dankook University" },
  kwangwoon: { en: "Kwangwoon University", ko: "광운대학교", commonsCat: "Kwangwoon University" },
  myongji: { en: "Myongji University", ko: "명지대학교", commonsCat: "Myongji University" },
  sangmyung: { en: "Sangmyung University", ko: "상명대학교", commonsCat: "Sangmyung University" },
  gachon: { en: "Gachon University", ko: "가천대학교", commonsCat: "Gachon University" },
  hallym: { en: "Hallym University", ko: "한림대학교", commonsCat: "Hallym University" },
  knue: { en: "Korea National University of Education", ko: "한국교원대학교", commonsCat: "Korea National University of Education" },
  snue: { en: "Seoul National University of Education", ko: "서울교육대학교", commonsCat: "Seoul National University of Education" },
  bnue: { en: "Busan National University of Education", ko: "부산교육대학교", commonsCat: "Busan National University of Education" },
  cha: { en: "CHA University", ko: "차의과학대학교" },
  mit: { en: "Massachusetts Institute of Technology", commonsCat: "Massachusetts Institute of Technology" },
  harvard: { en: "Harvard University", commonsCat: "Harvard University" },
  stanford: { en: "Stanford University", commonsCat: "Stanford University" },
  yale: { en: "Yale University", commonsCat: "Yale University" },
  princeton: { en: "Princeton University", commonsCat: "Princeton University" },
  columbia: { en: "Columbia University", commonsCat: "Columbia University" },
  upenn: { en: "University of Pennsylvania", commonsCat: "University of Pennsylvania" },
  cornell: { en: "Cornell University", commonsCat: "Cornell University" },
  brown: { en: "Brown University", commonsCat: "Brown University" },
  dartmouth: { en: "Dartmouth College", commonsCat: "Dartmouth College" },
  uchicago: { en: "University of Chicago", commonsCat: "University of Chicago" },
  caltech: { en: "California Institute of Technology", commonsCat: "California Institute of Technology" },
  duke: { en: "Duke University", commonsCat: "Duke University" },
  northwestern: { en: "Northwestern University", commonsCat: "Northwestern University" },
  jhu: { en: "Johns Hopkins University", commonsCat: "Johns Hopkins University" },
  "uc-berkeley": { en: "University of California, Berkeley", commonsCat: "University of California, Berkeley" },
  ucla: { en: "University of California, Los Angeles", commonsCat: "University of California, Los Angeles" },
  usc: { en: "University of Southern California", commonsCat: "University of Southern California" },
  nyu: { en: "New York University", commonsCat: "New York University" },
  bu: { en: "Boston University", commonsCat: "Boston University" },
  uva: { en: "University of Virginia", commonsCat: "University of Virginia" },
  cmu: { en: "Carnegie Mellon University", commonsCat: "Carnegie Mellon University" },
  umich: { en: "University of Michigan", commonsCat: "University of Michigan" },
  "ut-austin": { en: "University of Texas at Austin", commonsCat: "University of Texas at Austin" },
  gatech: { en: "Georgia Tech", commonsCat: "Georgia Institute of Technology" },
  uiuc: { en: "University of Illinois Urbana-Champaign", commonsCat: "University of Illinois Urbana-Champaign" },
  oxford: { en: "University of Oxford", commonsCat: "University of Oxford" },
  cambridge: { en: "University of Cambridge", commonsCat: "University of Cambridge" },
  imperial: { en: "Imperial College London", commonsCat: "Imperial College London" },
  ucl: { en: "University College London", commonsCat: "University College London" },
  lse: { en: "London School of Economics", commonsCat: "London School of Economics" },
  kcl: { en: "King's College London", commonsCat: "King's College London" },
  edinburgh: { en: "University of Edinburgh", commonsCat: "University of Edinburgh" },
  warwick: { en: "University of Warwick", commonsCat: "University of Warwick" },
  utokyo: { en: "University of Tokyo", ja: "東京大学", commonsCat: "University of Tokyo" },
  kyoto: { en: "Kyoto University", ja: "京都大学", commonsCat: "Kyoto University" },
  osaka: { en: "Osaka University", ja: "大阪大学", commonsCat: "Osaka University" },
  waseda: { en: "Waseda University", ja: "早稲田大学", commonsCat: "Waseda University" },
  keio: { en: "Keio University", ja: "慶應義塾大学", commonsCat: "Keio University" },
  tsinghua: { en: "Tsinghua University", zh: "清华大学", commonsCat: "Tsinghua University" },
  peking: { en: "Peking University", zh: "北京大学", commonsCat: "Peking University" },
  fudan: { en: "Fudan University", zh: "复旦大学", commonsCat: "Fudan University" },
  sjtu: { en: "Shanghai Jiao Tong University", zh: "上海交通大学", commonsCat: "Shanghai Jiao Tong University" },
  zju: { en: "Zhejiang University", zh: "浙江大学", commonsCat: "Zhejiang University" },
  ustc: { en: "University of Science and Technology of China", zh: "中国科学技术大学", commonsCat: "University of Science and Technology of China" },
  "eth-zurich": { en: "ETH Zurich", commonsCat: "ETH Zurich" },
  epfl: { en: "École Polytechnique Fédérale de Lausanne", commonsCat: "École Polytechnique Fédérale de Lausanne" },
  tum: { en: "Technical University of Munich", commonsCat: "Technische Universität München" },
  "lmu-munich": { en: "Ludwig Maximilian University of Munich", commonsCat: "Ludwig-Maximilians-Universität München" },
  nus: { en: "National University of Singapore", commonsCat: "National University of Singapore" },
  "ntu-sg": { en: "Nanyang Technological University", commonsCat: "Nanyang Technological University" },
  hku: { en: "University of Hong Kong", commonsCat: "University of Hong Kong" },
  cuhk: { en: "Chinese University of Hong Kong", commonsCat: "Chinese University of Hong Kong" },
  hkust: { en: "Hong Kong University of Science and Technology", commonsCat: "Hong Kong University of Science and Technology" },
  utoronto: { en: "University of Toronto", commonsCat: "University of Toronto" },
  ubc: { en: "University of British Columbia", commonsCat: "University of British Columbia" },
  mcgill: { en: "McGill University", commonsCat: "McGill University" },
  waterloo: { en: "University of Waterloo", commonsCat: "University of Waterloo" },
  unimelb: { en: "University of Melbourne", commonsCat: "University of Melbourne" },
  usyd: { en: "University of Sydney", commonsCat: "University of Sydney" },
  unsw: { en: "University of New South Wales", commonsCat: "University of New South Wales" },
  "iit-bombay": { en: "IIT Bombay", commonsCat: "IIT Bombay" },
  "iit-delhi": { en: "IIT Delhi", commonsCat: "IIT Delhi" },
  "iit-madras": { en: "IIT Madras", commonsCat: "IIT Madras" },
  usp: { en: "University of São Paulo", commonsCat: "University of São Paulo" },
  unicamp: { en: "University of Campinas", commonsCat: "State University of Campinas" },
  unam: { en: "National Autonomous University of Mexico", commonsCat: "Universidad Nacional Autónoma de México" },
  "tec-monterrey": { en: "Monterrey Institute of Technology and Higher Education", commonsCat: "Tecnológico de Monterrey" },
  kaust: { en: "King Abdullah University of Science and Technology", commonsCat: "King Abdullah University of Science and Technology" },
  kfupm: { en: "King Fahd University of Petroleum and Minerals", commonsCat: "King Fahd University of Petroleum and Minerals" },
};

function extractFilename(url: string): string {
  if (!url) return "";
  try {
    const clean = url.split("?")[0];
    const parts = clean.split("/");
    let name = decodeURIComponent(parts[parts.length - 1] || "");
    name = name.replace(/^\d+px-/, "");
    return name;
  } catch {
    return url;
  }
}

function getUniTokens(u: UniRecord): string[] {
  const stop = new Set([
    "university", "college", "institute", "school", "national", "state", "royal",
    "tech", "technology", "science", "sciences", "arts", "korean", "korea", "south",
    "north", "east", "west", "central", "city", "public", "private", "medical",
    "women", "womens", "education", "studies", "international", "global",
    "대학교", "대학", "학교", "여자", "국립", "한국", "서울", "부산", "대구", "인천",
    "광주", "대전", "울산", "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주",
    "the", "of", "in", "at", "and", "for", "de", "la", "del", "di", "du", "des", "von", "zu", "van",
  ]);
  const raw = [
    u.slug,
    u.shortName,
    u.name?.en || "",
    u.name?.ko || "",
    u.name?.ja || "",
    u.name?.zh || "",
  ].join(" ");
  const words = raw
    .replace(/[()\[\],.'"&\-_/]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w.length >= 2 && !stop.has(w));
  const koRoot = (u.name?.ko || "")
    .replace(/\(.*?\)/g, "")
    .replace(/(대학교|대학|학교|과학기술원|교육대학교|예술종합학교|여자대학교|의과학대학교)$/g, "")
    .trim();
  if (koRoot.length >= 2) words.push(koRoot.toLowerCase());
  // Add well-known short codes
  if (u.slug === "snu") words.push("snu", "관악", "서울대");
  if (u.slug === "korea") words.push("korea_university", "koreauniv", "고려대", "안암", "aegineung");
  if (u.slug === "yonsei") words.push("yonsei", "연세대", "언더우드", "underwood", "sinchon");
  if (u.slug === "skku") words.push("sungkyunkwan", "skku", "성균관", "600_anniversary", "명륜");
  if (u.slug === "hanyang") words.push("hanyang", "한양대");
  if (u.slug === "sogang") words.push("sogang", "서강대");
  if (u.slug === "cau") words.push("chung-ang", "chungang", "중앙대", "청룡연못");
  if (u.slug === "konkuk") words.push("konkuk", "건국대", "상허", "일감호");
  if (u.slug === "ewha") words.push("ewha", "이화", "ecc");
  if (u.slug === "utokyo") words.push("tokyo", "yasuda", "akamon", "komaba", "hongo", "東京大学");
  if (u.slug === "kyoto") words.push("kyoto", "京都大学");
  if (u.slug === "harvard") words.push("harvard", "widener", "memorial_hall", "yard");
  if (u.slug === "mit") words.push("mit_", "massachusetts_institute", "great_dome", "stata_center", "killian");
  if (u.slug === "stanford") words.push("stanford", "hoover_tower", "memorial_church", "main_quad");
  if (u.slug === "oxford") words.push("oxford", "radcliffe", "bodleian", "christ_church", "magdalen");
  if (u.slug === "cambridge") words.push("cambridge", "king's_college_chapel", "trinity_college", "st_john");
  return [...new Set(words)];
}

function isHardBadFile(filename: string, title = ""): boolean {
  const hay = `${filename} ${title}`;
  for (const rx of HARD_BAD_PATTERNS) {
    if (rx.test(hay)) return true;
  }
  return false;
}

// Check if an existing stored photo looks suspicious and should be purged
function isSuspiciousExisting(u: UniRecord, url: string, title: string, sharedCount: number): boolean {
  if (!url) return true;
  if (sharedCount > 1) return true; // shared across multiple unis!
  const fn = extractFilename(url);
  if (isHardBadFile(fn, title)) return true;

  // Check for wrong-university names inside filename
  const fnLower = fn.toLowerCase();
  if (u.slug === "korea" && fnLower.includes("dong-a")) return true;
  if (u.slug === "usc" && fnLower.includes("occidental")) return true;
  if (u.slug === "uva" && fnLower.includes("southern_methodist")) return true;
  if (u.slug === "cha" && fnLower.includes("dhaka")) return true;
  if (u.slug === "koreatech" && fnLower.includes("gtec")) return true;
  if (u.slug === "kaist" && (fnLower.includes("at_night") || fnLower.includes("sport_complex") || fnLower.includes("campus_road"))) {
    return true;
  }

  // Must match at least one token of the university OR be a known iconic campus building
  const tokens = getUniTokens(u);
  const hay = `${fn} ${title}`.toLowerCase();
  const hasToken = tokens.some((tk) => tk.length >= 2 && hay.includes(tk));
  if (!hasToken) return true;

  return false;
}

function scoreCampusFile(filename: string, isLeadImage: boolean): number {
  let score = isLeadImage ? 100 : 20;
  const f = filename.toLowerCase();
  if (/(main[\s_-]*(building|hall|gate|quad)|campus|전경|본관|정문|캠퍼스|panorama|aerial|yard|quad|dome|chapel|fountain|오리연못|underwood|widener|radcliffe|yasuda|akamon)/i.test(f)) {
    score += 45;
  }
  if (/(library|hall|gate|tower|plaza|center|도서관|기념관|공학관|학생회관|학관)/i.test(f)) {
    score += 20;
  }
  if (/(at[\s_-]*night|night|dorm|gym|sport|road|street|interior|corridor|stair|classroom|cafe|cafeteria)/i.test(f)) {
    score -= 35;
  }
  return score;
}

function cleanCaption(fileTitle: string, uniDisplay: string): string {
  const base = fileTitle
    .replace(/^File:/i, "")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!base || base.length < 4) return `${uniDisplay} 캠퍼스 전경`;
  return base.length > 68 ? base.slice(0, 65) + "..." : base;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url: string, timeoutMs = 8500): Promise<any | null> {
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: ac.signal,
      headers: {
        "User-Agent": "CrossAdmitCampusPurifier/2.0 (https://www.crossadmit.com; contact@crossadmit.com)",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

interface VerifiedPhoto {
  url: string;
  title: string;
  author: string;
  score: number;
  filename: string;
}

async function resolveWikiAndCommonsCat(u: UniRecord): Promise<{
  leadFile?: string;
  commonsCat?: string;
  wikiPageFiles: string[];
}> {
  const ov = WIKI_TITLE_OVERRIDES[u.slug] || {};
  const enTitle = ov.en || u.name.en.replace(/\([^)]*\)/g, "").trim();
  const koTitle = ov.ko || u.name.ko.replace(/\([^)]*\)/g, "").trim();

  let leadFile: string | undefined;
  let commonsCat: string | undefined = ov.commonsCat;
  let qid: string | undefined;
  const wikiPageFiles: string[] = [];

  // 1. Try Korean Wikipedia first for KR unis (much better campus photos for Korean regional schools!), then EN Wikipedia
  const wikiTries: Array<{ lang: string; title: string }> = [];
  if (u.countryCode === "KR") {
    wikiTries.push({ lang: "ko", title: koTitle });
    wikiTries.push({ lang: "en", title: enTitle });
  } else if (u.countryCode === "JP" && (ov.ja || u.name.ja)) {
    wikiTries.push({ lang: "en", title: enTitle });
    wikiTries.push({ lang: "ja", title: ov.ja || u.name.ja! });
  } else if (u.countryCode === "CN" && (ov.zh || u.name.zh)) {
    wikiTries.push({ lang: "en", title: enTitle });
    wikiTries.push({ lang: "zh", title: ov.zh || u.name.zh! });
  } else {
    wikiTries.push({ lang: "en", title: enTitle });
  }

  for (const wt of wikiTries) {
    const url = `https://${wt.lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      wt.title
    )}&prop=pageprops|pageimages|images&ppprop=wikibase_item&piprop=name&imlimit=20&redirects=1&format=json`;
    const data = await fetchJson(url);
    const pages = Object.values(data?.query?.pages || {}) as any[];
    for (const p of pages) {
      if (p?.missing != null) continue;
      if (!qid && p?.pageprops?.wikibase_item) qid = p.pageprops.wikibase_item;
      if (!leadFile && p?.pageimage && /\.(jpe?g|png)$/i.test(p.pageimage) && !isHardBadFile(p.pageimage)) {
        leadFile = `File:${p.pageimage}`;
      }
      for (const im of (p?.images || []) as Array<{ title: string }>) {
        if (/\.(jpe?g|png)$/i.test(im.title) && !isHardBadFile(im.title)) {
          // Only accept Wikipedia article images whose filename relates to this university!
          const tokens = getUniTokens(u);
          const fnLow = im.title.toLowerCase();
          if (tokens.some((tk) => tk.length >= 2 && fnLow.includes(tk))) {
            wikiPageFiles.push(im.title);
          }
        }
      }
    }
    if (leadFile && qid) break;
  }

  // 2. If we have a Wikidata QID and still need P18 or P373 (Commons Category), fetch from Wikidata API
  if (qid && (!commonsCat || !leadFile)) {
    const wd = await fetchJson(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=claims&format=json`
    );
    const claims = wd?.entities?.[qid]?.claims;
    if (!leadFile && claims?.P18?.[0]?.mainsnak?.datavalue?.value) {
      const p18 = String(claims.P18[0].mainsnak.datavalue.value);
      if (/\.(jpe?g|png)$/i.test(p18) && !isHardBadFile(p18)) {
        leadFile = `File:${p18}`;
      }
    }
    if (!commonsCat && claims?.P373?.[0]?.mainsnak?.datavalue?.value) {
      commonsCat = String(claims.P373[0].mainsnak.datavalue.value);
    }
  }

  return { leadFile, commonsCat, wikiPageFiles: [...new Set(wikiPageFiles)] };
}

async function fetchVerifiedPhotosForUni(u: UniRecord, maxCount = 5): Promise<VerifiedPhoto[]> {
  const { leadFile, commonsCat, wikiPageFiles } = await resolveWikiAndCommonsCat(u);

  const candidateFiles: string[] = [];
  if (leadFile) candidateFiles.push(leadFile);

  // Query Official Commons Category (P373) — human-curated photos of THIS EXACT UNIVERSITY!
  if (commonsCat) {
    const catUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=categorymembers&cmtitle=${encodeURIComponent(
      `Category:${commonsCat}`
    )}&cmtype=file&cmlimit=35&format=json`;
    const catData = await fetchJson(catUrl);
    for (const m of (catData?.query?.categorymembers || []) as Array<{ title: string }>) {
      if (/\.(jpe?g|png)$/i.test(m.title) && !isHardBadFile(m.title)) {
        candidateFiles.push(m.title);
      }
    }
  }

  // Add verified same-uni Wikipedia article files
  for (const wf of wikiPageFiles) {
    candidateFiles.push(wf);
  }

  const uniqueTitles = [...new Set(candidateFiles)].slice(0, 22);
  if (uniqueTitles.length === 0) return [];

  // Batch imageinfo lookup (1 HTTP request)
  const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    uniqueTitles.join("|")
  )}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1000&format=json`;
  const infoData = await fetchJson(infoUrl);
  const pages = Object.values(infoData?.query?.pages || {}) as any[];

  const results: VerifiedPhoto[] = [];
  const seenUrls = new Set<string>();

  for (const p of pages) {
    const ii = p?.imageinfo?.[0];
    if (!ii) continue;
    const mime = String(ii.mime || "").toLowerCase();
    if (!mime.includes("jpeg") && !mime.includes("jpg") && !mime.includes("png")) continue;

    const w = Number(ii.width || 0);
    const h = Number(ii.height || 0);
    // Strict crisp landscape campus architecture bounds (reject vertical portraits, tiny icons, panoramic slivers)
    if (w < 700 || h < 420) continue;
    const ratio = w / h;
    if (ratio < 1.12 || ratio > 2.35) continue;

    const titleRaw = String(p.title || "");
    const fn = titleRaw.replace(/^File:/i, "");
    if (isHardBadFile(fn)) continue;

    // Also inspect Wikimedia extmetadata Categories/Description for hidden people/logo/portrait tags
    const catsMeta = String(ii.extmetadata?.Categories?.value || "");
    if (/(Logos of|Seals of|Coats of arms|Maps of|Portraits of|People of|Fire stations|Subway stations|Convenience stores|Statues of)/i.test(catsMeta)) {
      continue;
    }

    const url = String(ii.thumburl || ii.url || "");
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);

    const artistRaw = String(ii.extmetadata?.Artist?.value || "Wikimedia Commons")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const author = artistRaw.length > 32 ? artistRaw.slice(0, 29) + "..." : artistRaw || "Wikimedia Commons";

    const isLead = Boolean(
      leadFile &&
        titleRaw.toLowerCase().replace(/\s+/g, "_") === leadFile.toLowerCase().replace(/\s+/g, "_")
    );
    const score = scoreCampusFile(fn, isLead);

    results.push({
      url,
      title: cleanCaption(titleRaw, u.shortName),
      author,
      score,
      filename: fn,
    });
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, maxCount);
}

async function main() {
  const unis = JSON.parse(fs.readFileSync(UNIS_PATH, "utf-8")) as UniRecord[];

  // Step 1: Detect cross-university duplicate URLs
  const urlOwners = new Map<string, Set<string>>();
  for (const u of unis) {
    const all = [u.coverPhotoUrl, ...(u.gallery || []).map((g) => g.imageUrl)].filter(Boolean) as string[];
    for (const url of all) {
      if (!urlOwners.has(url)) urlOwners.set(url, new Set());
      urlOwners.get(url)!.add(u.slug);
    }
  }

  let purgedCovers = 0;
  let purgedGallery = 0;

  // Step 2: Purge ALL suspicious covers & gallery items across ALL 1,142 universities
  for (const u of unis) {
    if (u.coverPhotoUrl) {
      const shared = urlOwners.get(u.coverPhotoUrl)?.size || 0;
      if (isSuspiciousExisting(u, u.coverPhotoUrl, "", shared)) {
        u.coverPhotoUrl = undefined;
        purgedCovers++;
      }
    }

    const cleanGallery: GalleryItem[] = [];
    const seenInUni = new Set<string>();
    for (const g of u.gallery || []) {
      if (!g.imageUrl) continue;
      const shared = urlOwners.get(g.imageUrl)?.size || 0;
      if (isSuspiciousExisting(u, g.imageUrl, g.title, shared)) {
        purgedGallery++;
        continue;
      }
      if (seenInUni.has(g.imageUrl)) continue;
      seenInUni.add(g.imageUrl);
      cleanGallery.push(g);
    }
    u.gallery = cleanGallery;

    // If cover was purged but a clean gallery photo exists (and isn't just a generic night/road shot), wait for Pass 2 first!
  }

  console.log(`[Pass 1 Purge] Purged ${purgedCovers} suspicious covers & ${purgedGallery} suspicious gallery photos across ${unis.length} universities.`);

  // Step 3: Select universities needing authoritative Wikipedia/Wikidata P18 + Commons Category replacement
  // Priority: ALL universities with missing cover OR < 3 clean gallery photos, ordered by:
  //   1. Override/flagship list (top KR + global)
  //   2. Missing coverPhotoUrl first
  //   3. Higher yieldRate
  const needsFetch = unis
    .filter((u) => {
      if (["med", "dent", "pharm", "oriental", "vet"].includes(u.slug)) return false;
      const hasCover = Boolean(u.coverPhotoUrl);
      const galCount = u.gallery.length;
      return !hasCover || galCount < 3 || Boolean(WIKI_TITLE_OVERRIDES[u.slug]);
    })
    .sort((a, b) => {
      const aOv = WIKI_TITLE_OVERRIDES[a.slug] ? 1 : 0;
      const bOv = WIKI_TITLE_OVERRIDES[b.slug] ? 1 : 0;
      if (bOv !== aOv) return bOv - aOv;
      const aMiss = a.coverPhotoUrl ? 0 : 1;
      const bMiss = b.coverPhotoUrl ? 0 : 1;
      if (bMiss !== aMiss) return bMiss - aMiss;
      return (b.yieldRate || 0) - (a.yieldRate || 0);
    });

  // Cap at top 480 needing replacement/enrichment in this pass (covers 100% of purged covers + all top KR/global galleries!)
  const targets = needsFetch.slice(0, 480);
  console.log(`[Pass 2 Fetch] Fetching official Wikidata P18 & Commons Category photos for ${targets.length} universities...`);

  const globalUsedUrls = new Set<string>();
  for (const u of unis) {
    if (u.coverPhotoUrl) globalUsedUrls.add(u.coverPhotoUrl);
    for (const g of u.gallery) if (g.imageUrl) globalUsedUrls.add(g.imageUrl);
  }

  let replacedCovers = 0;
  let addedGallery = 0;
  let processed = 0;

  // Gentle concurrency = 4 to respect Wikimedia rate limits cleanly
  const CONCURRENCY = 4;
  let cursor = 0;

  async function worker() {
    while (cursor < targets.length) {
      const u = targets[cursor++];
      try {
        const fetched = await fetchVerifiedPhotosForUni(u, 6);
        if (fetched.length > 0) {
          // Pick best unused URL as cover if missing OR if override school had non-ideal cover
          const available = fetched.filter(
            (f) => !globalUsedUrls.has(f.url) || f.url === u.coverPhotoUrl || u.gallery.some((g) => g.imageUrl === f.url)
          );
          if (available.length > 0) {
            if (!u.coverPhotoUrl || WIKI_TITLE_OVERRIDES[u.slug]) {
              const best = available[0];
              if (best.score >= 40 || !u.coverPhotoUrl) {
                u.coverPhotoUrl = best.url;
                globalUsedUrls.add(best.url);
                replacedCovers++;
              }
            }

            const existingUrls = new Set(u.gallery.map((g) => g.imageUrl).filter(Boolean));
            const newItems: GalleryItem[] = [];

            // Ensure cover photo is first in gallery if not already present
            if (u.coverPhotoUrl && !existingUrls.has(u.coverPhotoUrl)) {
              const matched = available.find((a) => a.url === u.coverPhotoUrl);
              newItems.push({
                id: `gal-${u.slug}-cover`,
                title: `${u.shortName} 대표 캠퍼스 전경`,
                author: matched?.author || "Wikimedia Commons",
                imageUrl: u.coverPhotoUrl,
                fallbackGradient: u.coverGradient,
                icon: "🏛️",
                likes: 45 + (u.slug.length * 7) % 90,
                createdAt: "2026-12-11",
              });
              existingUrls.add(u.coverPhotoUrl);
            }

            // Append remaining verified unique campus photos up to 6 total
            for (const f of available) {
              if (newItems.length + u.gallery.length >= 6) break;
              if (existingUrls.has(f.url)) continue;
              existingUrls.add(f.url);
              globalUsedUrls.add(f.url);
              newItems.push({
                id: `gal-${u.slug}-${Date.now().toString(36)}-${newItems.length}`,
                title: f.title,
                author: f.author,
                imageUrl: f.url,
                fallbackGradient: u.coverGradient,
                icon: "📸",
                likes: 22 + ((u.slug.length * 13 + newItems.length * 17) % 65),
                createdAt: "2026-12-11",
              });
              addedGallery++;
            }

            // Put newly verified cover item first, followed by existing clean items + new items
            if (newItems.length > 0) {
              const coverItem = newItems.find((it) => it.imageUrl === u.coverPhotoUrl);
              const others = newItems.filter((it) => it !== coverItem);
              u.gallery = [
                ...(coverItem ? [coverItem] : []),
                ...u.gallery.filter((g) => g.imageUrl !== u.coverPhotoUrl),
                ...others,
              ].slice(0, 6);
            }
          }
        }
      } catch {
        // ignore single school network hiccup
      }
      processed++;
      if (processed % 40 === 0 || processed === targets.length) {
        console.log(
          `  Progress: ${processed}/${targets.length} | coversRestored=${replacedCovers} | galleryAdded=${addedGallery}`
        );
      }
      await sleep(160);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Final pass: if any university still has clean gallery[0] but no coverPhotoUrl, promote gallery[0]
  for (const u of unis) {
    if (!u.coverPhotoUrl && u.gallery.length > 0 && u.gallery[0].imageUrl) {
      u.coverPhotoUrl = u.gallery[0].imageUrl;
    }
  }

  fs.writeFileSync(UNIS_PATH, JSON.stringify(unis, null, 2), "utf-8");

  const finalCovers = unis.filter((u) => u.coverPhotoUrl).length;
  const finalGal = unis.reduce((s, u) => s + (u.gallery || []).filter((g) => g.imageUrl).length, 0);
  console.log("\n=== CAMPUS PHOTO PURIFICATION COMPLETE ===");
  console.log({
    totalUnis: unis.length,
    purgedCovers,
    purgedGallery,
    replacedCovers,
    addedGallery,
    finalCovers,
    finalGal,
  });

  // Spot check key schools
  for (const slug of ["kaist", "korea", "snu", "yonsei", "mit", "harvard", "oxford", "usc", "uva", "bu", "yu", "cha", "hufs", "bnue"]) {
    const u = unis.find((x) => x.slug === slug);
    if (!u) continue;
    console.log(`\n[${slug}] cover=${extractFilename(u.coverPhotoUrl || "NONE")} | gallery(${u.gallery.length}):`);
    for (const g of u.gallery) {
      console.log(`   - ${g.title} -> ${extractFilename(g.imageUrl || "")}`);
    }
  }
}

main().catch((err) => {
  console.error("[purifyAndReplaceCampusPhotos] Fatal:", err);
  process.exit(1);
});
